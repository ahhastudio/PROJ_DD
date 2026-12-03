'use strict';
// 심층 탐사 화면: 층 지도(줄 × 3칸 — 갈 수 있는 칸만 밝게, 지나간 칸은 사라짐) · 진형(체력 · 에너지 · 쓰러짐) · 축복 ·
//   고르기 창(축복 3개 중 1개 · 도우미 · 부활 · 상인 · 샘) · 부활 물약 · 판 버리기(확인).
// 규칙은 delve.js. 전투는 곁 전투 공용 화면(view_side.js). 전투 칸에 들어가면 「전투!」, 전투를 한 번 열었으면(새로 고침 뒤에도)
//   「이어서 싸우기」 — 같은 시드 · 같은 시작 상태로 다시 연다(그 전투가 끝날 때까지 진형 잠금).
// 버림 규칙: 화면을 떠나거나 다른 모드 전투에 밀리면 살아 있는 전투만 닫는다(걸어 둔 칸은 그대로 → 「이어서 싸우기」).
G.FanDelveView = G.FanDelveView || {};
(() => {
  const DV = G.FanDelveView, h = G.h, FD = G.FD, Fan = G.Fan, A = G.FanAdv, Side = G.FanSide;
  const S = { mode: 'map', bt: null, result: null };
  DV.S = S;
  const D = () => Fan.DELVE;
  const KIND_ICON = { fight: 'battle', elite: 'skull', boss: 'crown', merchant: 'coin', spring: 'drop', revive: 'revive', boon: 'star', helper: 'heroes' };
  const KIND_COLOR = { fight: '#e0604a', elite: '#a35ee8', boss: '#ff3b4f', merchant: '#f39a1c', spring: '#3a8ee6', revive: '#34b04a', boon: '#ffb020', helper: '#2fa38a' };
  const RARE_COLOR = { 1: '#6fa0d0', 2: '#b06be0', 3: '#ffb020' };

  const fanOf = V => V.world.fan;
  const runOf = fan => (fan.delve ? fan.delve.run : null);
  const mods = V => G.Clock.fanMods(V.world, Date.now());
  const heroOf = id => (typeof id === 'string' && id.startsWith('h:') ? id.slice(2) : id);
  const hpOf = (R, id) => (typeof R.hp[id] === 'number' ? R.hp[id] : 1);
  const isMember = (fan, R, id) => (id.startsWith('h:') ? R.helpers.some(x => 'h:' + x.id === id) : !!(fan.heroes[id] && FD.HERO[id]));
  const deadOf = (fan, R) => Object.keys(R.hp).filter(id => R.hp[id] === 0 && isMember(fan, R, id)).sort();
  const locked = R => !!(R.fight && R.fight.started);
  const memberPower = (fan, R, id) => {
    if (id.startsWith('h:')) { const x = R.helpers.find(y => 'h:' + y.id === id); return x ? FD.powerOf(Fan.baseStats(x.id, x.lv, x.tier)) : 0; }
    return fan.heroes[id] ? Fan.power(fan, id) : 0;
  };
  // 다음 48시간 창이 열리는 때(지금 창 열쇠 + 2일, 현지 자정)
  const nextAt = now => { const [y, m, d] = Fan.delveKey(now).split('-').map(Number); return new Date(y, m - 1, d + 2).getTime(); };
  DV.canStart = (fan, now) => !!fan.unlocked.delve && Fan.delveKey(now) > (fan.delve ? fan.delve.key : '');

  // 모험 카드 빨간 점: 새 판을 열 수 있거나, 골라야 할 것이 남았거나, 걸어 둔 전투가 있으면
  DV.dot = (fan, now) => {
    if (!fan.unlocked.delve) return false;
    Fan.delveRoll(fan, now);
    const R = runOf(fan);
    if (!R) return DV.canStart(fan, now);
    return !R.done && !!(R.offer || R.helperOffer || R.revivePick || R.fight);
  };
  DV.info = (fan, now) => {
    Fan.delveRoll(fan, now);
    const R = runOf(fan);
    if (R && !R.done) return G.t('fan.dv.infoRun', { n: R.floor + 1 });
    if (DV.canStart(fan, now)) return G.t('fan.dv.infoNew');
    return G.t('fan.dv.infoNext', { t: A.hm((nextAt(now) - now) / 1000) });
  };

  // ── 곁 전투 ──
  const reset = () => { Object.assign(S, { mode: 'map', bt: null, result: null }); if (S.side) S.side.stop(); };
  Side.register('delve', () => reset());   // 걸어 둔 칸(run.fight)은 그대로 — 다시 열면 「이어서 싸우기」
  DV.enter = () => {};
  DV.leave = V => {
    if (S.side && S.side.live()) { Fan.sideClose(fanOf(V)); V.toast(G.t('fan.dv.paused')); }
    reset();
  };

  const fight = V => Side.guard(V, 'delve', () => {
    const fan = fanOf(V), now = G.FanView.gnow();
    const bt = Fan.delveBattle(fan, now, mods(V));
    if (!bt) { V.toast(G.t('fan.dv.noFighter')); V.dirty(); return; }
    bt.opts.autoUlt = !!(fan.auto.ult && fan.unlocked.autoUlt);
    Object.assign(S, { mode: 'fight', bt, result: null });
    S.side.run(bt, { onEnd: () => onEnd(V) });
    V.dirty();
  });
  const onEnd = V => {
    if (!S.bt || S.result) return;
    const fan = fanOf(V), res = Fan.delveFinish(fan, S.bt, G.FanView.gnow(), mods(V));
    if (res) G.FanView.autoMark('delve');
    S.result = { win: !!(res && res.win), res };
    A.forget();
    G.Sfx && G.Sfx.play(S.result.win ? 'unlock' : 'minor');
    V.dirty();
  };
  const retreat = V => Side.confirm(V, G.t('fan.dv.retreatQ'), G.t('fan.dv.retreatD'), G.t('fan.dv.retreat'), () => {
    if (!S.bt || S.result) return;
    onEnd(V);
  }, true);

  DV.mount = (V, host) => {
    S.head = h('div');
    S.side = Side.mount(V, { visible: () => Side.visible(V, 'delve'), sky: 4 });
    S.body = h('div.fan-scroll.fan-spbody.fan-dvbody');
    host.append(S.head, S.side.sceneEl, S.side.pt, S.body);
  };

  DV.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow();
    // 다른 곳(다른 모드 전투 시작)에서 닫힌 전투면 정리
    if (S.mode === 'fight' && S.bt && !S.result) { const live = Fan.sideLive(fan); if (!live || live.bt !== S.bt) reset(); }
    Fan.delveRoll(fan, now);
    const R = runOf(fan), inFight = S.mode === 'fight' && !!S.bt;
    S.side.sceneEl.hidden = !inFight; S.side.pt.hidden = !inFight;
    V.rebuild(S.head, JSON.stringify([G.lang, inFight]), () => A.head(V, G.t('fan.adv.delve'),
      h('span.fan-cost', { title: G.t('fan.cur.coin') }, V.icon('coin'), V.fmt(fan.cur.coin || 0)), inFight ? null : A.shopBtn(V, 'delve')));
    if (inFight) {
      const b = S.bt.delve, r = S.result;
      V.rebuild(S.side.over, JSON.stringify([G.lang, b.floor, b.kind, G.Fan.speedMul(fan, G.Clock.fanMods(V.world, Date.now()))]), () => [
        h('div.sn', null, h('b', null, G.t('fan.dv.floorN', { n: b.floor + 1 })), G.t('fan.dv.k.' + b.kind)),
        Side.speedBtn(V, fan)]);
      if (r) S.side.showEnd(r.win, r.res ? Side.rewardRow(V, r.res.rewards, 'rw') : null, JSON.stringify(r.res && r.res.rewards));
      V.rebuild(S.body, JSON.stringify([G.lang, !!r, r && r.win, R && R.done, R && R.floor]), () => fightBody(V, fan, R), 'fight');
      return;
    }
    const sig = JSON.stringify([G.lang, fan.delve, fan.cur.coin, DV.canStart(fan, now), Math.floor((nextAt(now) - now) / 60000), V.partsTick, R ? R.team.map(id => id && memberPower(fan, R, id)) : 0]);
    V.rebuild(S.body, sig, () => (R ? runView(V, fan, R, now) : startView(V, fan, now)), R ? 'run' : 'start');
  };

  // ── 판이 없을 때 ──
  const startView = (V, fan, now) => {
    const d = fan.delve || Fan.newDelve(), can = DV.canStart(fan, now);
    return [h('div.fan-card.fan-dvstart', null,
      h('div.fan-mh', null, V.icon('delve', 'big'), h('div', null, h('b', null, G.t('fan.adv.delve')), h('div.fan-sub', null, G.t('fan.dv.about')))),
      h('div.fan-dvstat', null,
        h('span', null, G.t('fan.dv.best'), h('b', null, G.t('fan.dv.floorN', { n: d.bestFloor }))),
        h('span', null, G.t('fan.dv.runs'), h('b', null, String(d.runs)))),
      can ? h('button.fan-btn.y.wide', { onclick: () => {
        const R = Fan.delveStart(fan, G.FanView.gnow());
        if (!R) { V.toast(G.t('fan.dv.noTeam')); return; }
        A.forget(); V.dirty();
      } }, V.icon('delve'), G.t('fan.dv.start'))
        : h('div.fan-sub.fan-dvwait', null, V.icon('clock'), G.t('fan.dv.nextIn', { t: A.hm((nextAt(now) - now) / 1000) }))),
    h('div.fan-sub.hint', null, G.t('fan.dv.hint'))];
  };

  // ── 판 진행 중 ──
  const runView = (V, fan, R, now) => {
    if (R.done) return [h('div.fan-card.fan-spres.won', null,
      h('div.fan-h', null, V.icon('crown'), G.t('fan.dv.allClear')),
      h('div.fan-sub', null, G.t('fan.dv.nextIn', { t: A.hm((nextAt(now) - now) / 1000) }))), boonCard(V, R)];
    return [floorBar(V, fan, R), teamCard(V, fan, R), actionCard(V, fan, R), mapCard(V, fan, R), boonCard(V, R),
      h('div.fan-btns.fan-dvquit', null, h('button.fan-btn.r.sm', { onclick: () => quit(V) }, G.t('fan.dv.quit')))].filter(Boolean);
  };

  const quit = V => Side.confirm(V, G.t('fan.dv.quitQ'), G.t('fan.dv.quitD'), G.t('fan.dv.quit'), () => {
    const fan = fanOf(V), live = Fan.sideLive(fan);
    if (live && live.mode === 'delve') Fan.sideClose(fan);
    reset();
    Fan.delveQuit(fan); A.forget(); V.dirty();
  }, true);

  const floorBar = (V, fan, R) => h('div.fan-dvfloors', null,
    ...D().rows.map((_, f) => h('span' + (f < R.floor ? '.done' : f === R.floor ? '.on' : ''), null, f < R.floor ? '✓ ' : '', G.t('fan.dv.floorN', { n: f + 1 }))),
    h('span.grow'),
    h('button.fan-dvpot', { disabled: !(R.revive > 0) || locked(R) || !deadOf(fan, R).length, title: G.t('fan.dv.potionT'), onclick: () => potion(V) },
      V.icon('potion'), '×' + R.revive));

  // 진형: 영웅별 체력 · 에너지 막대 · 쓰러짐
  const teamCard = (V, fan, R) => {
    const pw = R.team.reduce((a, id) => a + (id && hpOf(R, id) > 0 ? memberPower(fan, R, id) : 0), 0);
    return h('div.fan-card.fan-dvteam', null,
      h('div.fan-h', null, V.icon('heroes'), G.t('fan.dv.team'), h('span.fan-sub', null, '⚡' + V.fmt(pw)), h('span.grow'),
        h('button.fan-btn.b.sm', { disabled: locked(R), onclick: () => editTeam(V) }, locked(R) ? V.icon('lock') : null, G.t('fan.dv.edit'))),
      h('div.fan-dvslots', null, ...R.team.map(id => {
        if (!id) return h('div.fan-dvslot.vac', null, h('span.plus', null, '+'));
        const hp = hpOf(R, id), en = Math.min(1, (R.en[id] || 0) / G.FB.K.E_MAX), dead = hp <= 0;
        return h('div.fan-dvslot' + (dead ? '.dead' : ''), { title: V.heroName(heroOf(id)) },
          V.portrait(heroOf(id), 46),
          id.startsWith('h:') ? h('span.tag', null, G.t('fan.dv.helper')) : null,
          dead ? h('span.x', null, G.t('fan.dv.down')) : null,
          h('span.hp', null, h('i', { style: { width: (100 * hp) + '%' } })),
          h('span.en', null, h('i', { style: { width: (100 * en) + '%' } })));
      })),
      locked(R) ? h('div.fan-sub', null, V.icon('lock'), G.t('fan.dv.lockHint')) : null);
  };
  const editTeam = V => {
    const fan = fanOf(V), R = runOf(fan);
    if (!R || locked(R)) return;
    const own = Object.keys(fan.heroes).filter(id => FD.HERO[id]).sort((a, b) => Fan.power(fan, b) - Fan.power(fan, a) || (a < b ? -1 : 1));
    const cands = R.helpers.map(x => 'h:' + x.id).concat(own).map(id => {
      const hp = hpOf(R, id);
      return { id, hero: heroOf(id), off: hp <= 0, sub: hp <= 0 ? G.t('fan.dv.down') : (id.startsWith('h:') ? G.t('fan.dv.helper') + ' ' : '') + Math.round(hp * 100) + '%' };
    });
    Side.teamModal(V, G.t('fan.dv.team'), { cands, team: R.team, hint: G.t('fan.dv.teamHint'), onSave: team => {
      if (!Fan.delveSetTeam(fan, team)) { V.toast(G.t('fan.dv.teamBad')); return false; }
      V.dirty(); return true;
    } });
  };

  // 지금 해야 할 일: 걸어 둔 전투 · 고르기 · 상인
  const actionCard = (V, fan, R) => {
    if (R.fight) return fightCard(V, fan, R);
    const out = [];
    if (R.offer) out.push(h('button.fan-btn.y', { onclick: () => boonPick(V) }, V.icon('star'), G.t('fan.dv.pickBoon')));
    if (R.helperOffer) out.push(h('button.fan-btn.y', { onclick: () => helperPick(V) }, V.icon('heroes'), G.t('fan.dv.pickHelper')));
    if (R.revivePick) out.push(h('button.fan-btn.g', { onclick: () => revivePick(V) }, V.icon('revive'), G.t('fan.dv.pickRevive')));
    const cell = R.r >= 0 ? R.grid[R.r][R.c] : null;
    if (cell && cell.k === 'merchant') out.push(h('button.fan-btn.y', { onclick: () => merchant(V) }, V.icon('coin'), G.t('fan.dv.k.merchant')));
    if (!out.length) return null;
    return h('div.fan-card.fan-dvact', null, h('div.fan-h', null, V.icon(KIND_ICON[cell ? cell.k : 'boon']), G.t('fan.dv.choose')), h('div.fan-btns', null, ...out),
      h('div.fan-sub', null, G.t('fan.dv.skipHint')));
  };

  const fightCard = (V, fan, R) => {
    const { r, c } = R.fight, cell = R.grid[r][c];
    const es = Fan.delveEnemies(fan, R.floor, r, c, cell.k) || [];
    const fh = Array.isArray(cell.foeHp) ? cell.foeHp : null;
    const alive = es.filter((e, i) => !(fh && typeof fh[i] === 'number' && fh[i] <= 0));
    const foePow = Math.round(alive.reduce((a, e) => a + FD.powerOf(FD.monsterStats(e.mon, e.lv, e.tier)), 0));
    const myPow = Math.round(R.team.reduce((a, id) => a + (id && hpOf(R, id) > 0 ? memberPower(fan, R, id) : 0), 0));
    const anyAlive = R.team.some(id => id && hpOf(R, id) > 0 && isMember(fan, R, id));
    const seen = [], mons = alive.filter(e => (seen.includes(e.mon) ? false : seen.push(e.mon)));
    const started = !!R.fight.started;
    // 싸울 영웅이 없으면(delveBattle이 null) 고칠 길을 알려 준다: 산 영웅을 진형에 · 부활 물약 · 그도 없으면 판 버리기
    const stuck = !anyAlive;
    const benchAlive = stuck && R.helpers.map(x => 'h:' + x.id).concat(Object.keys(fan.heroes).filter(id => FD.HERO[id])).some(id => hpOf(R, id) > 0);
    const why = !stuck ? null : benchAlive && !locked(R) ? 'fan.dv.stuckTeam' : R.revive > 0 && !locked(R) ? 'fan.dv.stuckPotion' : 'fan.dv.stuck';
    return h('div.fan-card.fan-dvfight', { style: { '--kc': KIND_COLOR[cell.k] } },
      h('div.fan-h', null, V.icon(KIND_ICON[cell.k]), G.t('fan.dv.k.' + cell.k), fh ? h('span.fan-sptag', null, G.t('fan.dv.again')) : null),
      h('div.fan-spmons', null, ...mons.slice(0, 5).map(e => {
        const n = alive.filter(x => x.mon === e.mon).length;
        return h('div.m' + (e.tier === 'boss' ? '.boss' : ''), { title: G.t('fan.mon.' + e.mon) }, Side.monCv(e.mon, e.tier === 'boss' ? 54 : 40), h('span', null, n > 1 ? '×' + n : ''));
      })),
      h('div.fan-sppow' + (myPow >= foePow ? '.ok' : '.low'), null,
        h('span', null, G.t('fan.dv.foePow'), h('b', null, '⚡' + V.fmt(foePow))),
        h('span', null, G.t('fan.sp.yours'), h('b', null, '⚡' + V.fmt(myPow)))),
      why ? h('div.fan-dvwarn', null, G.t(why)) : null,
      h('div.fan-btns', null,
        why === 'fan.dv.stuckTeam' ? h('button.fan-btn.b', { onclick: () => editTeam(V) }, G.t('fan.dv.edit')) : null,
        why === 'fan.dv.stuckPotion' ? h('button.fan-btn.g', { onclick: () => potion(V) }, V.icon('potion'), G.t('fan.dv.potion')) : null,
        why === 'fan.dv.stuck' ? h('button.fan-btn.r', { onclick: () => quit(V) }, G.t('fan.dv.quit')) : null,
        h('button.fan-btn.y.wide', { disabled: stuck, onclick: () => fight(V) }, V.icon('battle'), G.t(started ? 'fan.dv.resume' : 'fan.dv.fight'))),
      started ? h('div.fan-sub', null, G.t('fan.dv.resumeHint')) : null);
  };

  // 층 지도: 위가 보스, 아래가 첫 줄. 갈 수 있는 칸만 밝게(눌러 이동), 지나간 칸은 사라진다
  const mapCard = (V, fan, R) => {
    const moves = Fan.delveMoves(fan), can = (r, c) => moves.some(m => m.r === r && m.c === c);
    const rows = [];
    for (let r = R.grid.length - 1; r >= 0; r--) {
      rows.push(h('div.fan-dvrow', null, ...R.grid[r].map((x, c) => {
        if (!x) return h('span.fan-dvcell.none');
        const here = R.r === r && R.c === c, fightHere = R.fight && R.fight.r === r && R.fight.c === c, go = can(r, c);
        const st = here ? '.here' : fightHere ? '.target' : go ? '.go' : x.gone ? '.gone' : '.far';
        return h('button.fan-dvcell' + st + (x.k === 'boss' ? '.boss' : ''), {
          style: { '--kc': KIND_COLOR[x.k] }, disabled: !go, title: G.t('fan.dv.k.' + x.k),
          onclick: () => move(V, c),
        }, x.gone && !here ? null : V.icon(KIND_ICON[x.k]), here ? h('span.me', null, G.t('fan.dv.here')) : null,
        x.foeHp && !x.gone ? h('span.hurt') : null);
      })));
    }
    return h('div.fan-card.fan-dvmap', null,
      h('div.fan-h', null, V.icon('map'), G.t('fan.dv.floorN', { n: R.floor + 1 }), h('span.grow'),
        h('span.fan-sub', null, moves.length ? G.t('fan.dv.pickCell') : R.fight ? G.t('fan.dv.fightFirst') : '')),
      h('div.fan-dvgrid', null, ...rows, h('div.fan-dvrow.origin', null, h('span.fan-dvcell.none'),
        h('span.fan-dvcell.origin' + (R.r < 0 ? '.here' : ''), null, R.r < 0 ? h('span.me', null, G.t('fan.dv.here')) : '▲'), h('span.fan-dvcell.none'))),
      h('div.fan-dvlegend', null, ...Object.keys(KIND_ICON).map(k => h('span', { style: { '--kc': KIND_COLOR[k] } }, V.icon(KIND_ICON[k]), G.t('fan.dv.k.' + k)))));
  };

  const move = (V, c) => {
    const fan = fanOf(V), res = Fan.delveMove(fan, c, G.FanView.gnow());
    if (!res) { V.dirty(); return; }
    A.forget(); V.dirty();
    if (res.kind === 'boon') { if (res.offer && res.offer.length) boonPick(V); else V.toast(G.t('fan.dv.noBoon')); }
    else if (res.kind === 'helper') { if (res.offer && res.offer.length) helperPick(V); else V.toast(G.t('fan.dv.noHelper')); }
    else if (res.kind === 'revive') { if (res.dead && res.dead.length) revivePick(V); else V.toast(G.t('fan.dv.noDead')); }
    else if (res.kind === 'spring') springPop(V);
    else if (res.kind === 'merchant') merchant(V);
  };

  // ── 축복 ──
  const effText = b => {
    const parts = Object.keys(b.eff).map(k => {
      const v = b.eff[k], pct = k !== 'energy';
      return G.t('fan.dv.eff.' + k, { v: pct ? Math.round(v * 100) + '%' : String(v) });
    });
    const only = b.only ? ' (' + G.t('fan.dv.only', { who: b.only.faction ? G.t('fan.fac.' + b.only.faction) : G.t('fan.role.' + b.only.role) }) + ')' : '';
    return parts.join(' · ') + only;
  };
  DV.effText = effText;
  const boonEl = (id, onclick) => {
    const b = FD.BOON[id];
    return h(onclick ? 'button.fan-boon.pick' : 'div.fan-boon', { style: { '--rc': RARE_COLOR[b.rare] }, onclick },
      h('b', null, G.t('fan.boon.' + id)), h('span', null, effText(b)), h('em', null, '★'.repeat(b.rare)));
  };
  const boonCard = (V, R) => h('div.fan-card.fan-dvboons', null,
    h('div.fan-h', null, V.icon('star'), G.t('fan.dv.boons'), h('span.fan-sub', null, String(R.boons.length))),
    R.boons.length ? h('div.fan-boonlist', null, ...R.boons.map(id => boonEl(id))) : h('div.fan-sub', null, G.t('fan.dv.noBoons')));

  const boonPick = V => {
    const fan = fanOf(V), R = runOf(fan);
    if (!R || !R.offer) return;
    const close = V.modal(h('div.fan-dvpick', null,
      h('div.fan-mh', null, V.icon('star', 'big'), h('div', null, h('b', null, G.t('fan.dv.pickBoon')), h('div.fan-sub', null, G.t('fan.dv.pickBoonD')))),
      h('div.fan-boonpick', null, ...R.offer.map((id, i) => boonEl(id, () => {
        if (Fan.delvePickBoon(fan, i)) { V.toast(G.t('fan.dv.gotBoon', { name: G.t('fan.boon.' + id) })); close(); V.dirty(); }
      }))),
      h('div.fan-btns', null, h('button.fan-btn.b.sm', { onclick: () => close() }, G.t('fan.dv.later')))));
  };
  const helperPick = V => {
    const fan = fanOf(V), R = runOf(fan);
    if (!R || !R.helperOffer) return;
    const close = V.modal(h('div.fan-dvpick', null,
      h('div.fan-mh', null, V.icon('heroes', 'big'), h('div', null, h('b', null, G.t('fan.dv.pickHelper')), h('div.fan-sub', null, G.t('fan.dv.pickHelperD', { n: D().helpersMax })))),
      h('div.fan-dvhelpers', null, ...R.helperOffer.map((id, i) => h('button.fan-tcand', {
        style: { '--fc': FD.FACTION_META[FD.HERO[id].faction].color }, disabled: locked(R),
        onclick: () => { if (Fan.delvePickHelper(fan, i)) { V.toast(G.t('fan.dv.gotHelper', { name: V.shortName(id) })); close(); V.dirty(); } else V.toast(G.t('fan.dv.cant')); },
      }, V.portrait(id, 52), h('span.nm', null, V.shortName(id)), h('span.sb', null, G.t('fan.role.' + FD.HERO[id].role))))),
      h('div.fan-btns', null, h('button.fan-btn.b.sm', { onclick: () => close() }, G.t('fan.dv.later')))));
  };
  const deadPicker = (V, title, desc, icon, pickFn) => {
    const fan = fanOf(V), R = runOf(fan);
    const dead = deadOf(fan, R);
    const close = V.modal(h('div.fan-dvpick', null,
      h('div.fan-mh', null, V.icon(icon, 'big'), h('div', null, h('b', null, title), h('div.fan-sub', null, desc))),
      dead.length ? h('div.fan-dvhelpers', null, ...dead.map(id => h('button.fan-tcand', {
        style: { '--fc': FD.FACTION_META[FD.HERO[heroOf(id)].faction].color },
        onclick: () => { if (pickFn(fan, id)) { V.toast(G.t('fan.dv.revived', { name: V.shortName(heroOf(id)) })); close(); V.dirty(); } else V.toast(G.t('fan.dv.cant')); },
      }, V.portrait(heroOf(id), 52), h('span.nm', null, V.shortName(heroOf(id)))))) : h('div.fan-empty', null, G.t('fan.dv.noDead')),
      h('div.fan-btns', null, h('button.fan-btn.b.sm', { onclick: () => close() }, G.t('fan.dv.later')))));
  };
  const revivePick = V => deadPicker(V, G.t('fan.dv.pickRevive'), G.t('fan.dv.pickReviveD'), 'revive', Fan.delvePickRevive);
  const potion = V => {
    const R = runOf(fanOf(V));
    if (!R || locked(R)) return;
    deadPicker(V, G.t('fan.dv.potion'), G.t('fan.dv.potionD', { n: R.revive }), 'potion', Fan.delveRevive);
  };
  const springPop = V => {
    const sp = D().spring;
    const close = V.modal(h('div.fan-gain', null,
      h('div.fan-mh', null, V.icon('drop', 'big'), h('b', null, G.t('fan.dv.k.spring'))),
      h('div.fan-sub', null, G.t('fan.dv.springD', { hp: Math.round(sp.hp * 100), en: sp.energy })),
      h('button.fan-btn.y.wide', { onclick: () => close() }, G.t('fan.ui.ok'))), { cls: 'pop' });
  };
  const merchant = V => {
    const fan = fanOf(V), M = D().merchant;
    const buy = what => {
      const r = Fan.delveBuy(fan, what);
      if (!r) { V.toast(G.t('fan.dv.noCoin')); return; }
      close();
      V.toast(r.boon ? G.t('fan.dv.gotBoon', { name: G.t('fan.boon.' + r.boon) }) : G.t('fan.dv.healed', { n: Math.round(r.heal * 100) }));
      V.dirty();
    };
    const close = V.modal(h('div.fan-dvpick', null,
      h('div.fan-mh', null, V.icon('coin', 'big'), h('div', null, h('b', null, G.t('fan.dv.k.merchant')), h('div.fan-sub', null, G.t('fan.dv.merchantD')))),
      h('div.fan-dvshop', null,
        h('button.fan-btn.y', { onclick: () => buy('boon') }, V.icon('star'), G.t('fan.dv.buyBoon'), V.cost(fan, 'coin', M.boon)),
        h('button.fan-btn.g', { onclick: () => buy('heal') }, V.icon('heart'), G.t('fan.dv.buyHeal', { n: Math.round(FD.DELVE_HEAL * 100) }), V.cost(fan, 'coin', M.heal))),
      h('div.fan-sub', null, G.t('fan.dv.have'), ' ', V.fmt(fan.cur.coin || 0)),
      h('div.fan-btns', null, h('button.fan-btn.b.sm', { onclick: () => close() }, G.t('fan.dv.later')))));
  };

  // ── 싸우는 중 · 끝난 뒤 ──
  const fightBody = (V, fan, R) => {
    const r = S.result, b = S.bt.delve;
    if (!r) return [h('div.fan-card.fan-spfight', null,
      h('div.fan-h', null, V.icon('battle'), G.t('fan.dv.fighting', { n: b.floor + 1, k: G.t('fan.dv.k.' + b.kind) })),
      h('div.fan-sub', null, G.t('fan.sp.fightHint')),
      h('div.fan-btns', null, h('button.fan-btn.r.sm', { onclick: () => retreat(V) }, G.t('fan.dv.retreat'))))];
    const res = r.res || {};
    const charm = res.charm;
    return [h('div.fan-card.fan-spres' + (r.win ? '.won' : '.lost'), null,
      h('div.fan-h', null, r.win ? V.icon('star') : V.icon('shield'), G.t(r.win ? (b.kind === 'boss' ? 'fan.dv.bossDown' : 'fan.dv.won') : 'fan.dv.lost', { n: b.floor + 1 })),
      r.win ? Side.rewardRow(V, res.rewards || {}) : h('div.fan-sub', null, G.t('fan.dv.lostHint')),
      charm ? h('div.fan-sub.ms', null, charm.uid ? G.t('fan.dv.gotCharm', { name: G.t('fan.cm.' + charm.id) }) : G.t('fan.dv.charmFull', { n: charm.coin })) : null,
      r.win && res.done ? h('div.fan-sub.ms', null, G.t('fan.dv.allClear')) : null,
      r.win && b.kind === 'boss' && !res.done ? h('div.fan-sub.ms', null, G.t('fan.dv.nextFloor', { n: b.floor + 2 })) : null,
      h('div.fan-btns', null, h('button.fan-btn.y', { onclick: () => { reset(); V.dirty(); } }, G.t('fan.dv.toMap'))))];
  };

  A.register('delve', DV);
})();
