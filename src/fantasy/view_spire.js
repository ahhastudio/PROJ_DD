'use strict';
// 첨탑 화면: 첨탑 고르기(본 첨탑 · 진영 첨탑 4개) · 층 기둥 · 다음 층 적 미리보기 · 권장 전투력 · 10층 보상 미리보기 · 도전.
// 도전하면 전투 장면(view_battle.js의 B.scene · B.feed · B.paint · B.ptFrame)을 이 화면의 캔버스에 따로 그린다.
//   첨탑 전투는 여기서 requestAnimationFrame으로 실제 시간 × 배속만큼 G.FB.step으로 돌린다(화면이 안 보이면 멈춘다).
//   캠페인 전투는 시계가 따로 계속 돌리고 전투 탭 캔버스에 그린다 — 캔버스 · 연출 상태를 나눠 쓰지 않는다.
// 이기면 G.Fan.spireWin을 딱 한 번 부른다. 규칙(층 · 보상 · 오늘 한도)은 spire.js가 맡는다.
G.FanSpireView = G.FanSpireView || {};
(() => {
  const SV = G.FanSpireView, h = G.h, FD = G.FD, A = G.FanAdv;
  const SKY_CH = 4;   // 첨탑 배경색(장 4의 보랏빛 하늘)
  // 상태: kind = 지금 고른 첨탑, mode = 'tower' | 'fight', bt = 첨탑 전투, result = 끝난 뒤 { win, res }
  const S = { kind: 'main', mode: 'tower', bt: null, result: null, ended: false, last: 0 };
  SV.S = S;

  const fanOf = V => V.world.fan;
  const kindsOf = (fan, arg) => {
    const facs = FD.BASE_FACTIONS;
    if (arg === 'faction') return facs;
    return fan.unlocked.spireFaction ? ['main'].concat(facs) : ['main'];
  };

  SV.enter = (V, arg) => {
    const fan = fanOf(V);
    if (S.mode === 'fight' && S.bt) return;   // 싸우던 중이면 그대로 돌아온다
    if (arg === 'faction') { if (S.kind === 'main') S.kind = FD.BASE_FACTIONS.find(k => G.Fan.spireLeft(fan, k) > 0) || FD.BASE_FACTIONS[0]; }
    else S.kind = 'main';
  };
  SV.leave = V => close(V);
  const close = V => {
    if (S.bt) G.Fan.spireClose(fanOf(V));
    Object.assign(S, { mode: 'tower', bt: null, result: null, ended: false });
  };

  // ── 도전 ──
  const challenge = V => {
    const fan = fanOf(V), now = Date.now();
    const seed = (Math.random() * 4294967296) >>> 0;   // 다시 도전마다 다른 전투(시드는 화면이 정한다)
    const bt = G.Fan.spireBattle(fan, S.kind, seed, now);
    if (!bt) {
      const why = !G.Fan.spireUnlocked(fan, S.kind) ? V.lockMsg(S.kind === 'main' ? 'spire' : 'spireFaction')
        : G.Fan.spireNext(fan, S.kind) == null ? G.t('fan.sp.top') : G.Fan.spireLeft(fan, S.kind, now) <= 0 ? G.t('fan.sp.noLeft') : G.t('fan.sp.noTeam');
      V.toast(why);
      return;
    }
    bt.opts.autoUlt = !!(fan.auto.ult && fan.unlocked.autoUlt);   // 캠페인과 같은 자동 궁극기 설정
    Object.assign(S, { mode: 'fight', bt, result: null, ended: false, last: performance.now() });
    S.scene = G.FanBattleView.scene();
    G.Sfx && G.Sfx.play('minor');
    V.dirty();
  };
  // 전투가 끝났을 때 한 번
  const onEnd = V => {
    if (S.ended || !S.bt) return;
    S.ended = true;
    const fan = fanOf(V), win = G.FB.over(S.bt) === 'win';
    const res = win ? G.Fan.spireWin(fan, S.kind, S.bt, Date.now()) : null;
    S.result = { win, res };
    G.Fan.spireClose(fan);
    A.forget();
    G.Sfx && G.Sfx.play(win ? 'unlock' : 'minor');
    V.dirty();
  };

  const visible = V => {
    const w = V.world, win = w.wm.wins.fantasy;
    if (V.tab !== 'adv' || A.page !== 'spire' || document.hidden || !win || !win.open || win.min) return false;
    return !G.WM.isMobile() || G.WM.top(w.wm) === 'fantasy';
  };

  // ── DOM ──
  SV.mount = (V, host) => {
    S.head = h('div');
    S.cv = h('canvas.fan-cv');
    S.over = h('div.fan-spover');
    S.endEl = h('div.fan-end', { hidden: true });
    S.sceneEl = h('div.fan-scene.fan-spscene', null, S.cv, S.over, S.endEl);
    S.pt = h('div.fan-ptbar');
    S.body = h('div.fan-scroll.fan-spbody');
    host.append(S.head, S.sceneEl, S.pt, S.body);
    const loop = now => {
      if (S.mode === 'fight' && S.bt && visible(V)) {
        const dt = Math.min(0.25, Math.max(0, (now - S.last) / 1000));
        if (!S.bt.result) {
          const fan = fanOf(V), wall = Date.now();
          const evs = G.FB.step(S.bt, dt * G.Fan.speedMul(fan), G.Clock.fanMods(V.world, wall));
          if (evs.length) G.FanBattleView.feed(S.scene, S.bt, evs, Math.min(200, dt * 1000));
        }
        if (S.bt.result && !S.ended) onEnd(V);
        G.FanBattleView.paint(S.scene, S.cv, S.bt, SKY_CH, now);
        G.FanBattleView.ptFrame(V, S.scene, S.pt, S.bt, () => (S.bt && !S.bt.result ? S.bt : null));
      }
      S.last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };

  SV.render = (V, w, host) => {
    const fan = w.fan, now = Date.now();
    const fight = S.mode === 'fight' && S.bt;
    S.sceneEl.hidden = !fight; S.pt.hidden = !fight;
    const kinds = kindsOf(fan, A.arg);
    if (!kinds.includes(S.kind)) S.kind = kinds[0];
    const title = G.t(A.arg === 'faction' ? 'fan.adv.spireFaction' : 'fan.adv.spire');
    V.rebuild(S.head, JSON.stringify([G.lang, title, fight ? 1 : 0]), () => A.head(V, title));
    if (fight) {
      const fl = S.bt.spire.floor, r = S.result;
      V.rebuild(S.over, JSON.stringify([G.lang, S.kind, fl, G.Fan.speedMul(fan)]), () => [
        h('div.sn', null, h('b', null, G.t('fan.sp.floorN', { n: fl })), kindName(S.kind), fl % 10 === 0 ? h('span.tag.boss', null, G.t('fan.ui.boss')) : null),
        h('button.fan-tog.on', { onclick: () => { const nx = G.Fan.speedMul(fan) % 3 + 1; fan.auto.speed = nx === 3 && !G.Fan.vipPerks(fan).speed3 ? 1 : nx; V.dirty(); } }, '×' + G.Fan.speedMul(fan)),
      ]);
      const endKey = r ? (r.win ? 'win' : 'lose') + JSON.stringify(r.res && r.res.rewards) + G.lang : '';
      if (S.endKey !== endKey) {
        S.endKey = endKey;
        S.endEl.hidden = !r;
        S.endEl.className = 'fan-end' + (r ? ' ' + (r.win ? 'win' : 'lose') : '');
        S.endEl.replaceChildren(...(r ? [h('div.big', null, G.t(r.win ? 'fan.ui.win' : 'fan.ui.lose')), r.res ? rewardRow(V, r.res.rewards, 'rw') : null].filter(Boolean) : []));
      }
      V.rebuild(S.body, JSON.stringify([G.lang, S.kind, fl, !!r, r && r.win, G.Fan.spireNext(fan, S.kind), G.Fan.spireLeft(fan, S.kind, now)]), () => fightBody(V, fan, now), 'fight');
      return;
    }
    S.endKey = null;
    const next = G.Fan.spireNext(fan, S.kind);
    const sig = JSON.stringify([G.lang, S.kind, kinds, fan.spire, G.Fan.spireTeamPower(fan, S.kind), G.Fan.spireLeft(fan, S.kind, now), next, fan.unlocked.spireFaction, V.partsTick]);
    V.rebuild(S.body, sig, () => tower(V, fan, kinds, now), 'tower');
  };

  const kindName = k => (k === 'main' ? G.t('fan.sp.main') : G.t('fan.fac.' + k));
  const kindColor = k => (k === 'main' ? '#7b6cf0' : FD.FACTION_META[k].color);
  const REW_ICON = { gold: 'gold', dust: 'dust', dia: 'dia', flyer: 'flyer', gear: 'weapon' };
  const rewardRow = (V, r, cls) => h('div.' + (cls || 'fan-sprw'), null, ...Object.keys(REW_ICON).filter(k => r[k] > 0)
    .map(k => h('span.fan-cost', { title: G.t(k === 'gear' ? 'fan.ui.gearDrop' : 'fan.cur.' + k) }, V.icon(REW_ICON[k]), '+' + V.fmt(r[k]))));

  // 적 그림 한 칸(보스는 크게 그려지니 칸에 맞춰 줄인다)
  const monCv = (mon, size) => {
    const c = h('canvas.fan-mon', { width: size * 2, height: size * 2, style: { width: size + 'px', height: size + 'px' } });
    const src = G.FanArt.monster(mon, 'idle', 0, size * 2);
    if (src) {
      const k = Math.min(size * 2 / src.width, size * 2 / src.height);
      c.getContext('2d').drawImage(src, (size * 2 - src.width * k) / 2, size * 2 - src.height * k, src.width * k, src.height * k);
    }
    return c;
  };

  // ── 층 화면 ──
  const tower = (V, fan, kinds, now) => {
    const kind = S.kind, done = fan.spire ? fan.spire[kind] : 0, next = G.Fan.spireNext(fan, kind);
    const left = G.Fan.spireLeft(fan, kind, now), C = G.Fan.SPIRE;
    // 첨탑 고르기
    const picker = kinds.length > 1 ? h('div.fan-sppick', null, ...kinds.map(k => {
      const lf = k === 'main' ? null : G.Fan.spireLeft(fan, k, now);
      return h('button' + (k === kind ? '.on' : '') + (lf === 0 ? '.spent' : ''), { style: { '--kc': kindColor(k) }, onclick: () => { S.kind = k; V.dirty(); } },
        h('b', null, kindName(k)), h('span', null, k === 'main' ? G.t('fan.adv.floorN', { n: fan.spire ? fan.spire.main : 0 }) : lf + '/' + C.dailyFaction));
    })) : null;
    const lockFac = A.arg !== 'faction' && !fan.unlocked.spireFaction ? h('div.fan-sub.fan-splock', null, V.icon('lock'), G.t('fan.adv.spireFaction') + ' · ' + V.lockMsg('spireFaction')) : null;

    // 층 기둥: 위로 다음 3층 · 지금 도전할 층 · 아래 깬 층 1개
    const floors = [];
    const top = Math.min(C.floors, (next || C.floors) + 3);
    for (let f = top; f >= Math.max(1, (next || C.floors) - 1); f--) {
      const st = f <= done ? 'done' : f === next ? 'next' : 'up';
      floors.push(h('div.fan-flr.' + st + (f % 10 === 0 ? '.ms' : ''), null,
        h('b', null, String(f)), f % 10 === 0 ? V.icon('chest') : f % 5 === 0 ? V.icon('star') : null,
        st === 'done' ? h('span.ck', null, '✓') : st === 'next' ? h('span.here', null, G.t('fan.sp.here')) : null));
    }
    const column = h('div.fan-spcol', { style: { '--kc': kindColor(kind) } }, h('div.cap'), ...floors, h('div.base', null, G.t('fan.sp.cleared', { n: done })));

    if (next == null) return [picker, lockFac, h('div.fan-card.fan-sptower', null, column, h('div.fan-spinfo', null, h('div.fan-h', null, V.icon('crown'), G.t('fan.sp.top'))))];

    const es = G.Fan.spireFloorEnemies(kind, next) || [];
    const rec = G.Fan.spirePower(kind, next), tp = G.Fan.spireTeamPower(fan, kind);
    const team = G.Fan.spireTeam(fan, kind).filter(Boolean);
    const seenMon = [], mons = es.filter(e => (seenMon.includes(e.mon) ? false : seenMon.push(e.mon)));
    const canGo = left > 0 && team.length > 0;
    const info = h('div.fan-spinfo', null,
      h('div.fan-h', null, G.t('fan.sp.floorN', { n: next }), next % 10 === 0 ? h('span.fan-sptag.boss', null, G.t('fan.ui.boss')) : next % 5 === 0 ? h('span.fan-sptag', null, G.t('fan.ui.elite')) : null),
      h('div.fan-spmons', null, ...mons.slice(0, 4).map(e => h('div.m' + (e.tier === 'boss' ? '.boss' : ''), { title: G.t('fan.mon.' + e.mon) },
        monCv(e.mon, e.tier === 'boss' ? 58 : 44), h('span', null, 'Lv' + e.lv + (es.filter(x => x.mon === e.mon).length > 1 ? ' ×' + es.filter(x => x.mon === e.mon).length : ''))))),
      h('div.fan-sppow' + (tp >= rec ? '.ok' : '.low'), null,
        h('span', null, G.t('fan.sp.rec'), h('b', null, '⚡' + V.fmt(rec))),
        h('span', null, G.t('fan.sp.yours'), h('b', null, '⚡' + V.fmt(tp)))),
      h('div.fan-sub', null, G.t('fan.sp.reward')), rewardRow(V, G.Fan.spireReward(next)),
      kind !== 'main' ? h('div.fan-sub', null, G.t('fan.sp.facTeam', { fac: kindName(kind) }) + ' · ' + G.t('fan.sp.left', { n: left, all: C.dailyFaction })) : null,
      h('button.fan-btn.y.wide.fan-spgo', { disabled: !canGo, onclick: () => challenge(V) }, V.icon('battle'), G.t(left > 0 ? 'fan.sp.go' : 'fan.sp.noLeft')),
      !team.length ? h('div.fan-sub', null, G.t('fan.sp.noTeam')) : null);

    // 10층 보상 미리보기
    const ms = G.Fan.spireMilestone(next);
    const msCard = ms ? h('div.fan-card.fan-spms', null,
      h('div.fan-h', null, V.icon('chest'), G.t('fan.sp.ms', { n: ms }), h('span.grow'), h('span.fan-sub', null, G.t('fan.sp.msLeft', { n: ms - done }))),
      h('div.fan-prog', null, h('i', { style: { width: (100 * (10 - (ms - done)) / 10) + '%' } }), h('em', null, (10 - (ms - done)) + '/10')),
      rewardRow(V, G.Fan.spireReward(ms))) : null;

    return [picker, lockFac, h('div.fan-card.fan-sptower', null, column, info), msCard,
      h('div.fan-sub.hint', null, G.t(kind === 'main' ? 'fan.sp.hintMain' : 'fan.sp.hintFac', { n: C.dailyFaction }))];
  };

  // ── 싸우는 중 · 끝난 뒤 아래 줄 ──
  const fightBody = (V, fan, now) => {
    const r = S.result, fl = S.bt.spire.floor;
    if (!r) return [h('div.fan-card.fan-spfight', null,
      h('div.fan-h', null, V.icon('battle'), G.t('fan.sp.fighting', { n: fl })),
      h('div.fan-sub', null, G.t('fan.sp.fightHint')),
      h('div.fan-btns', null, h('button.fan-btn.r.sm', { onclick: () => { close(V); V.dirty(); } }, G.t('fan.sp.giveUp'))))];
    const next = G.Fan.spireNext(fan, S.kind), left = G.Fan.spireLeft(fan, S.kind, now);
    const more = r.win && next != null && left > 0;
    return [h('div.fan-card.fan-spres' + (r.win ? '.won' : '.lost'), null,
      h('div.fan-h', null, r.win ? V.icon('star') : V.icon('shield'), G.t(r.win ? 'fan.sp.cleared1' : 'fan.sp.failed', { n: fl })),
      r.win && r.res ? rewardRow(V, r.res.rewards) : h('div.fan-sub', null, G.t('fan.sp.failHint')),
      r.win && r.res && r.res.rewards.dia ? h('div.fan-sub.ms', null, G.t('fan.sp.msGot', { n: fl })) : null,
      h('div.fan-btns', null,
        h('button.fan-btn.b', { onclick: () => { close(V); V.dirty(); } }, G.t('fan.sp.toTower')),
        more ? h('button.fan-btn.y', { onclick: () => challenge(V) }, G.t('fan.sp.nextFloor', { n: next })) : null,
        !r.win ? h('button.fan-btn.y', { onclick: () => challenge(V) }, G.t('fan.sp.retry')) : null))];
  };

  A.register('spire', SV);
})();
