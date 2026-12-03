'use strict';
// 결투장 화면: 내 순위 · rating · 오늘 남은 판 · 상대 3명(가짜 서버 · 이름 · 진형 전투력) · 새로고침 · 방어 진형 · 기록(공격 · 방어) · 순위표 10명.
//   상대 · 순위표 · 서버 이름은 모두 가짜(duel.js). 상대 목록(duelOpponents)은 값비싸서 열쇠(날 · 새로고침 · 진형 · rating · 언어)가 바뀔 때만 다시 만든다.
// 버림 규칙: 결투는 시작할 때 이미 패배로 적힌다 → 떠나거나 다른 모드에 밀리면 그대로 패배.
G.FanDuelView = G.FanDuelView || {};
(() => {
  const DU = G.FanDuelView, h = G.h, FD = G.FD, Fan = G.Fan, A = G.FanAdv, Side = G.FanSide;
  const S = { mode: 'list', bt: null, result: null };
  DU.S = S;
  const fanOf = V => V.world.fan;
  const mods = V => G.Clock.fanMods(V.world, Date.now());
  const D = () => Fan.DUEL;
  const leftOf = fan => Math.max(0, D().daily - (fan.duel ? fan.duel.used : 0));

  // 상대 목록 캐시(같은 열쇠면 그대로)
  let oppC = { key: null, v: [] };
  const oppKey = (fan, now) => JSON.stringify([G.lang, Fan.dayKey(now), fan.duel && fan.duel.refresh, fan.duel && fan.duel.rating, fan.team, Fan.teamPower(fan)]);
  DU.opponents = (fan, now = G.FanView.gnow()) => {
    Fan.duelRoll(fan, now);
    const k = oppKey(fan, now);
    if (oppC.key !== k) oppC = { key: k, v: Fan.duelOpponents(fan, now) };
    return oppC.v;
  };
  // 순위표도 언어 · 날 · rating이 같으면 그대로
  let boardC = { key: null, v: null };
  DU.board = (fan, now = G.FanView.gnow()) => {
    Fan.duelRoll(fan, now);
    const w = G.FanView.world, md = w ? G.Clock.fanMods(w, Date.now()) : undefined, k = JSON.stringify([G.lang, Fan.dayKey(now), fan.duel && fan.duel.rating, !!(md && md.flag('duelTop'))]);
    if (boardC.key !== k) boardC = { key: k, v: Fan.duelBoard(fan, now, md) };
    return boardC.v;
  };

  DU.dot = (fan, now) => { if (!fan.unlocked.duel) return false; Fan.duelRoll(fan, now); return leftOf(fan) > 0; };
  DU.info = (fan, now) => { const b = DU.board(fan, now); return G.t('fan.du.infoRank', { r: b.rank, n: leftOf(fan) }); };

  const reset = () => { Object.assign(S, { mode: 'list', bt: null, result: null }); if (S.side) S.side.stop(); };
  Side.register('duel', (V, fan, bt) => { Fan.duelQuit(fan, bt, G.FanView.gnow()); reset(); });   // 시작할 때 이미 진 것으로 적혔다 → 닫기만(그만두기 사건만)
  DU.enter = () => {};
  DU.beforeLeave = (V, proceed) => {
    if (!(S.side && S.side.live())) return true;
    Side.confirm(V, G.t('fan.du.leaveQ'), G.t('fan.side.rule.duel'), G.t('fan.du.leave'), proceed, true);
    return false;
  };
  DU.leave = V => {
    const fan = fanOf(V), live = Fan.sideLive(fan);
    if (live && live.mode === 'duel' && S.bt && live.bt === S.bt) { Fan.duelQuit(fan, S.bt, G.FanView.gnow()); Fan.sideClose(fan); }
    reset();
  };

  const challenge = (V, k) => Side.guard(V, 'duel', () => {
    const fan = fanOf(V), now = G.FanView.gnow();
    const opp = DU.opponents(fan, now)[k];
    const bt = Fan.duelBattle(fan, k, null, now, mods(V));
    if (!bt) { V.toast(G.t(leftOf(fan) <= 0 ? 'fan.du.noLeft' : 'fan.du.noTeam')); return; }
    bt.opts.autoUlt = !!(fan.auto.ult && fan.unlocked.autoUlt);
    Object.assign(S, { mode: 'fight', bt, result: null, opp: opp || bt.duel.opp });
    S.side.run(bt, { onEnd: () => onEnd(V) });
    A.forget(); V.dirty();
  });
  const onEnd = V => {
    if (!S.bt || S.result) return;
    const res = Fan.duelFinish(fanOf(V), S.bt, G.FanView.gnow(), mods(V));
    if (res) G.FanView.autoMark('duel');
    S.result = { win: !!(res && res.win), res };
    A.forget();
    G.Sfx && G.Sfx.play(S.result.win ? 'unlock' : 'minor');
    V.dirty();
  };

  DU.mount = (V, host) => {
    S.head = h('div');
    S.side = Side.mount(V, { visible: () => Side.visible(V, 'duel'), sky: 1 });
    S.body = h('div.fan-scroll.fan-spbody');
    host.append(S.head, S.side.sceneEl, S.side.pt, S.body);
  };

  DU.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow();
    if (S.mode === 'fight' && S.bt && !S.result) { const live = Fan.sideLive(fan); if (!live || live.bt !== S.bt) reset(); }
    Fan.duelRoll(fan, now);
    const inFight = S.mode === 'fight' && !!S.bt;
    S.side.sceneEl.hidden = !inFight; S.side.pt.hidden = !inFight;
    V.rebuild(S.head, JSON.stringify([G.lang, inFight]), () => A.head(V, G.t('fan.adv.duel'),
      h('span.fan-cost', { title: G.t('fan.cur.medal') }, V.icon('medal'), V.fmt(fan.cur.medal || 0)), inFight ? null : A.shopBtn(V, 'duel')));
    if (inFight) {
      const r = S.result, opp = S.bt.duel.opp;
      V.rebuild(S.side.over, JSON.stringify([G.lang, opp.name, G.Fan.speedMul(fan, G.Clock.fanMods(V.world, Date.now()))]), () => [
        h('div.sn', null, h('b', null, G.t('fan.du.vs')), opp.name), Side.speedBtn(V, fan)]);
      if (r && r.res) S.side.showEnd(r.win, h('div.rw', null, h('span.fan-cost', null, (r.res.dRating >= 0 ? '+' : '') + r.res.dRating),
        h('span.fan-cost', null, V.icon('medal'), '+' + r.res.medal)), JSON.stringify(r.res));
      V.rebuild(S.body, JSON.stringify([G.lang, !!r, r && r.res]), () => fightBody(V, fan), 'fight');
      return;
    }
    const d = fan.duel || Fan.newDuel();
    const sig = JSON.stringify([G.lang, d, oppKey(fan, now), fan.cur.medal, V.partsTick, Math.floor(now / 60000), !!mods(V).flag('duelTop')]);
    V.rebuild(S.body, sig, () => listView(V, fan, now), 'list');
  };

  const rankReward = rank => { for (const [lim, r] of D().ranks) if (rank <= lim) return r; return D().ranks[D().ranks.length - 1][1]; };
  const ago = (V, at, now) => {
    const m = Math.max(0, Math.floor((now - at) / 60000));
    return m < 1 ? G.t('fan.du.now') : m < 60 ? G.t('fan.du.minAgo', { n: m }) : m < 1440 ? G.t('fan.du.hAgo', { n: Math.floor(m / 60) }) : G.t('fan.du.dAgo', { n: Math.floor(m / 1440) });
  };

  const listView = (V, fan, now) => {
    const d = fan.duel || Fan.newDuel(), b = DU.board(fan, now), left = leftOf(fan);
    const opps = DU.opponents(fan, now), myPow = Fan.teamPower(fan);
    const def = d.def.some(Boolean);
    return [
      h('div.fan-card.fan-dutop', null,
        h('div.cell' + (b.fake ? '.fake' : ''), null, h('span', null, G.t('fan.du.rank')), h('b', null, '#' + b.rank, b.fake ? ' ★' : ''),
          b.fake ? h('small.fan-dureal', null, G.t('fan.du.realRank', { r: b.realRank })) : null),
        h('div.cell', null, h('span', null, G.t('fan.du.rating')), h('b', null, String(d.rating))),
        h('div.cell', null, h('span', null, G.t('fan.du.left')), h('b', null, left + '/' + D().daily)),
        h('div.wk.fan-sub', null, G.t('fan.du.weekly'), ' ', Side.rewardRow(V, rankReward(Fan.duelRewardRank(b))))),
      h('div.fan-card', null,
        h('div.fan-h', null, V.icon('duel'), G.t('fan.du.opps'), h('span.grow'),
          h('button.fan-btn.b.sm', { onclick: () => { if (Fan.duelRefresh(fan, G.FanView.gnow())) V.dirty(); } }, G.t('fan.du.refresh'))),
        opps.length ? h('div.fan-duopps', null, ...opps.map((o, k) => h('div.fan-duopp', null,
          h('div.who', null, h('span.srv', null, 'S' + o.server), h('b', null, o.name.replace(/^\[S\d+\]\s*/, '')), h('span.grow'), h('span.rt', null, String(o.rating))),
          h('div.row', null, Side.miniTeam(V, o.team.map(t => t.id), 30), h('span.grow'),
            h('span.pw' + (o.power > myPow ? '.hi' : '.lo'), null, '⚡' + V.fmt(o.power)),
            h('button.fan-btn.y.sm', { disabled: left <= 0, onclick: () => challenge(V, k) }, G.t('fan.du.fight'))))))
          : h('div.fan-empty', null, G.t('fan.du.noTeam')),
        h('div.fan-sub', null, G.t('fan.du.myPow', { p: V.fmt(myPow) }))),
      h('div.fan-card', null,
        h('div.fan-h', null, V.icon('shield'), G.t('fan.du.defense'), h('span.grow'),
          h('button.fan-btn.b.sm', { onclick: () => editDef(V) }, G.t('fan.du.setDef'))),
        def ? Side.miniTeam(V, d.def, 36) : h('div.fan-sub', null, G.t('fan.du.noDef')),
        h('div.fan-sub', null, G.t('fan.du.defHint'))),
      h('div.fan-card', null,
        h('div.fan-h', null, V.icon('board'), G.t('fan.du.log')),
        d.log.length ? h('div.fan-dulog', null, ...d.log.slice().reverse().map(e => h('div.' + (e.win ? 'w' : 'l'), null,
          h('span.k', null, G.t(e.kind === 'atk' ? 'fan.du.atk' : 'fan.du.def')),
          h('b', null, G.t(e.win ? 'fan.du.win' : 'fan.du.lose')),
          h('span.d', null, (e.d >= 0 ? '+' : '') + e.d),
          h('span.grow'), h('span.t', null, ago(V, e.at, now))))) : h('div.fan-sub', null, G.t('fan.du.noLog'))),
      h('div.fan-card', null,
        h('div.fan-h', null, V.icon('crown'), G.t('fan.du.board')),
        h('div.fan-duboard', null, ...b.top.map((x, i) => h('div' + (x.me ? '.me' : '') + (x.me && b.fake ? '.fake' : ''), null,
          h('b.n', null, x.me && b.fake ? '★' : String(i + 1)), h('span.nm', null, x.me ? G.t('fan.du.me') : x.name),
          x.me && b.fake ? h('small.fan-dureal', null, G.t('fan.du.realRank', { r: b.realRank })) : null, h('span.grow'), h('span.rt', null, String(x.rating))))),
        b.rank > 10 ? h('div.fan-duboard', null, h('div.me', null, h('b.n', null, String(b.rank)), h('span.nm', null, G.t('fan.du.me')), h('span.grow'), h('span.rt', null, String(d.rating)))) : null,
        h('div.fan-sub', null, G.t('fan.du.fake')))];
  };

  const editDef = V => {
    const fan = fanOf(V), d = fan.duel || Fan.newDuel();
    const own = Object.keys(fan.heroes).filter(id => FD.HERO[id]).sort((a, b) => Fan.power(fan, b) - Fan.power(fan, a) || (a < b ? -1 : 1));
    Side.teamModal(V, G.t('fan.du.defense'), {
      cands: own.map(id => ({ id, hero: id, sub: '⚡' + V.fmt(Fan.power(fan, id)) })),
      team: d.def.some(Boolean) ? d.def : fan.team, hint: G.t('fan.du.defHint'),
      onSave: team => { if (!Fan.duelSetDefense(fan, team)) { V.toast(G.t('fan.du.defBad')); return false; } V.dirty(); return true; },
    });
  };

  const fightBody = (V, fan) => {
    const r = S.result;
    if (!r) return [h('div.fan-card.fan-spfight', null,
      h('div.fan-h', null, V.icon('duel'), G.t('fan.du.fighting')),
      h('div.fan-sub', null, G.t('fan.du.fightHint')))];
    const res = r.res || { dRating: 0, medal: 0 };
    return [h('div.fan-card.fan-spres' + (r.win ? '.won' : '.lost'), null,
      h('div.fan-h', null, r.win ? V.icon('star') : V.icon('shield'), G.t(r.win ? 'fan.du.won' : 'fan.du.lost')),
      h('div.fan-sprw', null, h('span.fan-cost', null, G.t('fan.du.rating'), ' ', (res.dRating >= 0 ? '+' : '') + res.dRating),
        h('span.fan-cost', null, V.icon('medal'), '+' + res.medal)),
      h('div.fan-btns', null, h('button.fan-btn.y', { onclick: () => { reset(); V.dirty(); } }, G.t('fan.du.back'))))];
  };

  A.register('duel', DU);
})();
