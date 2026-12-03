'use strict';
// 전술 시험 화면: 장별 목록(열림 · 깸) → 문제 하나: 적(전투력으로 — 문제 적은 레벨이 영웅보다 훨씬 높게 적혀 헷갈린다) ·
//   후보 영웅 고르기 → 5칸 배치 → 도전, 자동 궁극기 스위치, 실패하면 「다시」. 규칙은 puzzle.js, 전투는 view_side.js.
// 버림 규칙: 시험 전투는 버려도 잃는 게 없다(그냥 닫힘).
G.FanPuzzleView = G.FanPuzzleView || {};
(() => {
  const PV = G.FanPuzzleView, h = G.h, FD = G.FD, Fan = G.Fan, A = G.FanAdv, Side = G.FanSide;
  const S = { page: null, teams: {}, auto: true, mode: 'setup', bt: null, result: null };
  PV.S = S;
  const fanOf = V => V.world.fan;

  PV.dot = fan => !!fan.unlocked.puzzle && Fan.puzzleList(fan).some(p => p.open && !p.done);
  PV.info = fan => { const l = Fan.puzzleList(fan); return G.t('fan.pz.solved', { n: l.filter(p => p.done).length, all: l.length }); };

  const reset = () => { Object.assign(S, { mode: 'setup', bt: null, result: null }); if (S.side) S.side.stop(); };
  Side.register('puzzle', () => reset());
  PV.enter = () => { if (!S.bt) S.page = null; };
  PV.leave = V => {
    const live = Fan.sideLive(fanOf(V));
    if (live && live.mode === 'puzzle') Fan.sideClose(fanOf(V));
    reset(); S.page = null;
  };

  const heroPow = h0 => FD.powerOf(Fan.baseStats(h0.id, h0.lv, h0.tier));
  const foePow = e => FD.powerOf(FD.monsterStats(e.mon, e.lv, e.tier));
  const teamOf = pz => S.teams[pz.id] || (S.teams[pz.id] = [null, null, null, null, null]);

  const go = (V, pz) => Side.guard(V, 'puzzle', () => {
    const fan = fanOf(V), team = teamOf(pz);
    if (!team.some(Boolean)) { V.toast(G.t('fan.pz.needHero')); return; }
    const bt = Fan.puzzleBattle(fan, pz.id, team, { auto: S.auto });
    if (!bt) { V.toast(G.t('fan.pz.cant')); return; }
    Object.assign(S, { mode: 'fight', bt, result: null });
    S.side.run(bt, { onEnd: () => onEnd(V, pz) });
    V.dirty();
  });
  const onEnd = (V, pz) => {
    if (!S.bt || S.result) return;
    const fan = fanOf(V), win = G.FB.over(S.bt) === 'win';
    const res = win ? Fan.puzzleWin(fan, pz.id, S.bt, G.FanView.gnow()) : null;
    if (res) G.FanView.autoMark('puzzle');
    const live = Fan.sideLive(fan);
    if (live && live.bt === S.bt) Fan.sideClose(fan);
    S.result = { win, res };
    A.forget();
    G.Sfx && G.Sfx.play(win ? 'unlock' : 'minor');
    V.dirty();
  };

  PV.mount = (V, host) => {
    S.head = h('div');
    S.side = Side.mount(V, { visible: () => Side.visible(V, 'puzzle'), sky: 3 });
    S.body = h('div.fan-scroll.fan-spbody');
    host.append(S.head, S.side.sceneEl, S.side.pt, S.body);
  };
  const head = (V, title) => h('div.fan-advhead', null,
    h('button.fan-btn.b.sm', { onclick: () => {
      if (S.page && !S.bt) { S.page = null; V.dirty(); return; }
      A.back(V);
    } }, V.icon('back')), h('b', null, title), h('span.grow'));

  PV.render = (V, w) => {
    const fan = w.fan;
    if (S.mode === 'fight' && S.bt && !S.result) { const live = Fan.sideLive(fan); if (!live || live.bt !== S.bt) reset(); }
    const pz = S.page && FD.PUZZLE[S.page];
    if (S.page && (!pz || !Fan.puzzleOpen(fan, S.page))) { S.page = null; reset(); }
    const inFight = S.mode === 'fight' && !!S.bt;
    S.side.sceneEl.hidden = !inFight; S.side.pt.hidden = !inFight;
    const title = pz ? G.t('fan.pz.' + pz.id) : G.t('fan.adv.puzzle');
    V.rebuild(S.head, JSON.stringify([G.lang, title, !!S.page, inFight]), () => head(V, title));
    if (inFight) {
      const r = S.result;
      V.rebuild(S.side.over, JSON.stringify([G.lang, pz.id, G.Fan.speedMul(fan, G.Clock.fanMods(V.world, Date.now()))]), () => [
        h('div.sn', null, h('b', null, G.t('fan.ui.chN', { n: pz.ch })), G.t('fan.pz.' + pz.id)), Side.speedBtn(V, fan)]);
      if (r) S.side.showEnd(r.win, r.res ? Side.rewardRow(V, r.res.rewards, 'rw') : null, JSON.stringify(r.res && r.res.rewards));
      V.rebuild(S.body, JSON.stringify([G.lang, pz.id, !!r, r && r.win]), () => fightBody(V, fan, pz), 'fight');
      return;
    }
    if (pz) V.rebuild(S.body, JSON.stringify([G.lang, pz.id, teamOf(pz), S.auto, fan.puzzle, V.partsTick]), () => detail(V, fan, pz), 'pz');
    else V.rebuild(S.body, JSON.stringify([G.lang, Fan.puzzleList(fan), fan.best]), () => list(V, fan), 'list');
  };

  // ── 장별 목록 ──
  const list = (V, fan) => {
    const l = Fan.puzzleList(fan), chs = [];
    for (const p of l) if (!chs.includes(p.ch)) chs.push(p.ch);
    return [h('div.fan-sub.hint', null, G.t('fan.pz.about')),
      ...chs.map(ch => {
        const ps = l.filter(p => p.ch === ch), open = ps.some(p => p.open);
        return h('div.fan-card.fan-pzch' + (open ? '' : '.lock'), null,
          h('div.fan-h', null, h('span.fan-sptag', null, G.t('fan.ui.chN', { n: ch })), G.t('fan.ch.' + ch), h('span.grow'),
            open ? h('span.fan-sub', null, ps.filter(p => p.done).length + '/' + ps.length) : h('span.fan-sub', null, V.icon('lock'), G.t('fan.ui.lockAt', { stage: ch + '-40' }))),
          h('div.fan-pzrow', null, ...ps.map(p => h('button.fan-pzbtn' + (p.done ? '.done' : '') + (p.open ? '' : '.lock'), {
            onclick: () => { if (!p.open) { V.toast(G.t('fan.ui.lockAt', { stage: ch + '-40' })); return; } S.page = p.id; reset(); V.dirty(); },
          }, h('b', null, p.open ? G.t('fan.pz.' + p.id) : '???'),
          h('span', null, p.done ? '✓ ' + G.t('fan.pz.done') : p.open ? G.t('fan.pz.new') : '')))));
      })];
  };

  // ── 문제 하나 ──
  const detail = (V, fan, pz) => {
    const done = !!(fan.puzzle && fan.puzzle.done && fan.puzzle.done[pz.id] === true);
    const team = teamOf(pz), by = {};
    for (const x of pz.heroes) by[x.id] = x;
    const fp = Math.round(pz.foes.reduce((a, e) => a + foePow(e), 0));
    const tp = Math.round(team.reduce((a, id) => a + (id && by[id] ? heroPow(by[id]) : 0), 0));
    let ready = false;
    const ed = Side.teamEditor(V, {
      cands: pz.heroes.map(x => ({ id: x.id, hero: x.id, sub: '⚡' + V.fmt(Math.round(heroPow(x))) })), team,
      onChange: t => { S.teams[pz.id] = t; if (ready) V.dirty(); },
    });
    ready = true;
    return [
      h('div.fan-card.fan-pzinfo', null,
        h('div.fan-sub', null, G.t('fan.pz.' + pz.id + '.d')),
        done ? h('div.fan-sub.ms', null, '✓ ', G.t('fan.pz.solvedOnce')) : h('div.fan-pzrw', null, h('span.fan-sub', null, G.t('fan.pz.first')), Side.rewardRow(V, pz.reward))),
      h('div.fan-card', null,
        h('div.fan-h', null, V.icon('battle'), G.t('fan.pz.foes'), h('span.grow'), h('span.fan-sub', null, '⚡' + V.fmt(fp))),
        h('div.fan-spmons.fan-pzfoes', null, ...pz.foes.map(e => h('div.m' + (e.tier === 'boss' ? '.boss' : ''), { title: G.t('fan.mon.' + e.mon) },
          Side.monCv(e.mon, e.tier === 'boss' ? 50 : 38), h('span', null, '⚡' + V.fmt(Math.round(foePow(e)))))))),
      h('div.fan-card', null,
        h('div.fan-h', null, V.icon('heroes'), G.t('fan.pz.team'), h('span.grow'), h('span.fan-sub', null, '⚡' + V.fmt(tp))),
        h('div.fan-sub', null, G.t('fan.pz.teamHint')),
        h('div.fan-sub.fan-pztip', null, G.t('fan.pz.formTip')),
        ed.el),
      h('div.fan-card.fan-pzgo', null,
        h('div.fan-pzauto', null,
          h('button.fan-tog' + (S.auto ? '.on' : ''), { onclick: () => { S.auto = !S.auto; V.dirty(); } }, G.t('fan.pz.autoUlt'), ' ', G.t(S.auto ? 'fan.ui.on' : 'fan.ui.off')),
          h('span.fan-sub', null, G.t(pz.auto ? 'fan.pz.autoOk' : 'fan.pz.autoNo'))),
        h('button.fan-btn.y.wide', { disabled: !team.some(Boolean), onclick: () => go(V, pz) }, V.icon('battle'), G.t('fan.pz.go')))];
  };

  // ── 싸우는 중 · 끝난 뒤 ──
  const fightBody = (V, fan, pz) => {
    const r = S.result;
    if (!r) return [h('div.fan-card.fan-spfight', null,
      h('div.fan-h', null, V.icon('battle'), G.t('fan.pz.fighting')),
      h('div.fan-sub', null, G.t(S.auto ? 'fan.pz.fightAuto' : 'fan.pz.fightHand')),
      h('div.fan-btns', null, h('button.fan-btn.r.sm', { onclick: () => { const live = Fan.sideLive(fan); if (live && live.bt === S.bt) Fan.sideClose(fan); reset(); V.dirty(); } }, G.t('fan.sp.giveUp'))))];
    return [h('div.fan-card.fan-spres' + (r.win ? '.won' : '.lost'), null,
      h('div.fan-h', null, r.win ? V.icon('star') : V.icon('shield'), G.t(r.win ? 'fan.pz.won' : 'fan.pz.lost')),
      r.win ? (r.res && r.res.first ? Side.rewardRow(V, r.res.rewards) : h('div.fan-sub', null, G.t('fan.pz.again'))) : h('div.fan-sub', null, G.t('fan.pz.lostHint')),
      h('div.fan-btns', null,
        h('button.fan-btn.b', { onclick: () => { reset(); if (r.win) S.page = null; V.dirty(); } }, G.t(r.win ? 'fan.pz.toList' : 'fan.pz.edit')),
        !r.win ? h('button.fan-btn.y', { onclick: () => { reset(); go(V, pz); } }, G.t('fan.pz.retry')) : null))];
  };

  A.register('puzzle', PV);
})();
