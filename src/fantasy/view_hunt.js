'use strict';
// 거대 마수 사냥 화면: 이번 주 마수 큰 그림 · 남은 시간 · 오늘 남은 횟수 · 피해 막대(단계 문턱 눈금) · 이번 주 최고 · 단계 보상표.
//   90초 동안 넣은 피해가 곧 결과다. 싸우는 중에는 장면 위에 남은 시간 · 피해 막대를 띄운다.
// 규칙은 hunt.js(시드는 모듈이 정한다 → huntBattle(fan, null)). 새로 고침 뒤 pending이 남아 있으면 「이어서 싸우기」(huntResume, 횟수 안 씀).
// 버림 규칙: 화면을 떠나거나 다른 모드 전투에 밀리면 「그만하고 받기」 — 지금까지 넣은 피해로 끝낸다.
G.FanHuntView = G.FanHuntView || {};
(() => {
  const HV = G.FanHuntView, h = G.h, FD = G.FD, Fan = G.Fan, A = G.FanAdv, Side = G.FanSide;
  const S = { mode: 'info', bt: null, result: null };
  HV.S = S;
  const fanOf = V => V.world.fan;
  const mods = V => G.Clock.fanMods(V.world, Date.now());
  const H = () => Fan.HUNT;
  const pendingOf = fan => { const x = fan.hunt; return !!(x && x.pending && x.pending.week === x.week && x.boss); };

  HV.dot = (fan, now) => !!fan.unlocked.hunt && (Fan.huntInfo(fan, now).left > 0 || pendingOf(fan));
  HV.info = (fan, now) => G.t('fan.hu.infoLeft', { n: Fan.huntInfo(fan, now).left, all: H().daily });

  const reset = () => { Object.assign(S, { mode: 'info', bt: null, result: null }); if (S.side) S.side.stop(); };
  // 다른 모드에 밀리거나 화면을 떠나면: 지금까지 피해로 끝내고 받는다
  const cashOut = (V, fan, bt) => {
    const res = Fan.huntFinish(fan, bt, G.FanView.gnow(), mods(V));
    if (res) G.FanView.autoMark('hunt');
    if (res) V.toast(G.t('fan.hu.cashed', { dmg: V.fmt(res.dmg), t: res.tier }));
    reset(); A.forget();
  };
  Side.register('hunt', (V, fan, bt) => cashOut(V, fan, bt));
  HV.enter = () => {};
  HV.beforeLeave = (V, proceed) => {
    if (!(S.side && S.side.live())) return true;
    Side.confirm(V, G.t('fan.hu.leaveQ'), G.t('fan.side.rule.hunt'), G.t('fan.hu.stop'), proceed);
    return false;
  };
  HV.leave = V => {
    if (S.side && S.side.live() && S.bt) { cashOut(V, fanOf(V), S.bt); return; }
    reset();
  };

  const startWith = (V, make) => Side.guard(V, 'hunt', () => {
    const fan = fanOf(V), bt = make(fan);
    if (!bt) { V.toast(G.t(Fan.huntInfo(fan, G.FanView.gnow()).left <= 0 ? 'fan.hu.noLeft' : 'fan.hu.noTeam')); V.dirty(); return; }
    bt.opts.autoUlt = !!(fan.auto.ult && fan.unlocked.autoUlt);
    Object.assign(S, { mode: 'fight', bt, result: null });
    S.side.run(bt, { onEnd: () => onEnd(V) });
    A.forget(); V.dirty();
  });
  const start = V => startWith(V, fan => Fan.huntBattle(fan, null, G.FanView.gnow(), mods(V)));
  const resume = V => startWith(V, fan => Fan.huntResume(fan, G.FanView.gnow(), mods(V)));
  const onEnd = V => {
    if (!S.bt || S.result) return;
    const res = Fan.huntFinish(fanOf(V), S.bt, G.FanView.gnow(), mods(V));
    if (res) G.FanView.autoMark('hunt');
    S.result = { res };
    A.forget();
    G.Sfx && G.Sfx.play(res && res.tier > 0 ? 'unlock' : 'minor');
    V.dirty();
  };
  const stop = V => Side.confirm(V, G.t('fan.hu.stopQ'), G.t('fan.hu.stopD'), G.t('fan.hu.stop'), () => onEnd(V));

  // 피해 막대: 0 ~ 마지막 문턱(75%)을 꽉 채운 폭으로, 단계 문턱 눈금
  const dmgBar = (V, dmg, max, cls) => {
    const T = H().tiers, top = T[T.length - 1], k = max > 0 ? Math.min(1, dmg / max / top) : 0;
    return h('div.fan-hubar' + (cls ? '.' + cls : ''), null,
      h('i', { style: { width: (100 * k) + '%' } }),
      ...T.map((t, i) => h('span.tk' + (max > 0 && dmg + 1e-9 >= t * max ? '.on' : ''), { style: { left: (100 * t / top) + '%' } }, h('em', null, String(i + 1)))));
  };
  const tierOf = (dmg, max) => { let t = 0; H().tiers.forEach((x, i) => { if (dmg + 1e-9 >= x * max) t = i + 1; }); return t; };

  HV.mount = (V, host) => {
    S.head = h('div');
    S.side = Side.mount(V, { visible: () => Side.visible(V, 'hunt'), sky: 2, onFrame: ctl => frame(V, ctl) });
    S.body = h('div.fan-scroll.fan-spbody');
    host.append(S.head, S.side.sceneEl, S.side.pt, S.body);
  };
  // 매 프레임: 장면 위 남은 시간 · 피해 막대
  const frame = (V, ctl) => {
    const bt = ctl.bt, el = ctl.over.querySelector('.fan-hulive');
    if (!bt || !bt.hunt || !el) return;
    const max = bt._huMax || (bt._huMax = FD.monsterStats(bt.hunt.boss, bt.hunt.lv, 'boss').hp * H().hpMul), dmg = Math.min(max, G.FB.damageDealt(bt));
    const left = Math.max(0, (G.FB.K.LIMIT - bt.tick) / 10);
    el.querySelector('.tm').textContent = G.t('fan.ui.sec', { n: Math.ceil(left) });
    el.querySelector('.dm').textContent = V.fmt(Math.round(dmg)) + ' · ' + G.t('fan.hu.tierN', { n: tierOf(dmg, max) });
    const T = H().tiers;
    el.querySelector('.fan-hubar > i').style.width = (100 * Math.min(1, dmg / max / T[T.length - 1])) + '%';
    el.querySelectorAll('.fan-hubar .tk').forEach((tk, i) => tk.classList.toggle('on', dmg + 1e-9 >= T[i] * max));
  };

  HV.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow();
    if (S.mode === 'fight' && S.bt && !S.result) { const live = Fan.sideLive(fan); if (!live || live.bt !== S.bt) reset(); }
    const info = Fan.huntInfo(fan, now);
    const inFight = S.mode === 'fight' && !!S.bt;
    S.side.sceneEl.hidden = !inFight; S.side.pt.hidden = !inFight;
    V.rebuild(S.head, JSON.stringify([G.lang, inFight]), () => A.head(V, G.t('fan.adv.hunt'),
      h('span.fan-cost', { title: G.t('fan.cur.trophy') }, V.icon('trophy'), V.fmt(fan.cur.trophy || 0)), inFight ? null : A.shopBtn(V, 'hunt')));
    if (inFight) {
      const r = S.result, boss = S.bt.hunt.boss;
      V.rebuild(S.side.over, JSON.stringify([G.lang, boss, G.Fan.speedMul(fan, G.Clock.fanMods(V.world, Date.now()))]), () => [
        h('div.fan-hulive', null, h('div.sn', null, h('b.tm', null, G.t('fan.ui.sec', { n: Math.round(G.FB.K.LIMIT / 10) })), G.t('fan.mon.' + boss)), h('div.dm'), dmgBar(V, 0, 1, 'sm')),
        Side.speedBtn(V, fan)]);
      if (r && r.res) S.side.showEnd(r.res.tier > 0, h('div.rw', null, h('span.fan-cost', null, V.icon('battle'), V.fmt(r.res.dmg))), String(r.res.dmg), G.t('fan.hu.tierN', { n: r.res.tier }));
      V.rebuild(S.body, JSON.stringify([G.lang, !!r, r && r.res && r.res.dmg]), () => fightBody(V, fan, info), 'fight');
      return;
    }
    const sig = JSON.stringify([G.lang, fan.hunt, info.left, Math.floor((info.resetAt - now) / 60000), Fan.teamPower(fan), pendingOf(fan), V.partsTick]);
    V.rebuild(S.body, sig, () => infoView(V, fan, info, now), 'info');
  };

  const infoView = (V, fan, info, now) => {
    if (!info.boss) return [h('div.fan-empty', null, G.t('fan.hu.none'))];
    const pend = pendingOf(fan) && !Fan.sideLive(fan), team = fan.team.filter(Boolean);
    const bossPow = Math.round(FD.powerOf(FD.monsterStats(info.boss, info.lv, 'boss')));
    return [
      h('div.fan-card.fan-hustage', null,
        h('div.art', null, Side.monCv(info.boss, 150)),
        h('div.meta', null,
          h('b.nm', null, G.t('fan.mon.' + info.boss)),
          h('span', null, V.icon('heart'), G.t('fan.hu.hp'), ' ', h('b', null, V.fmt(info.maxHp))),
          h('span', null, V.icon('battle'), G.t('fan.hu.pow'), ' ', h('b', null, '⚡' + V.fmt(bossPow))),
          h('span', null, V.icon('clock'), G.t('fan.hu.reset', { t: A.hm((info.resetAt - now) / 1000) })),
          h('span.left', null, G.t('fan.hu.left'), ' ', h('b', null, info.left + '/' + H().daily)))),
      h('div.fan-card', null,
        h('div.fan-h', null, V.icon('crown'), G.t('fan.hu.best'), h('span.grow'),
          h('span.fan-sub', null, V.fmt(info.best.dmg) + ' · ' + G.t('fan.hu.tierN', { n: info.best.tier }))),
        dmgBar(V, info.best.dmg, info.maxHp),
        h('div.fan-sub', null, G.t('fan.hu.barHint'))),
      h('div.fan-card.fan-hugo', null,
        h('div.fan-sub', null, G.t('fan.hu.teamNote', { p: V.fmt(Fan.teamPower(fan)) })),
        pend ? h('button.fan-btn.y.wide', { onclick: () => resume(V) }, V.icon('battle'), G.t('fan.hu.resume'))
          : h('button.fan-btn.y.wide', { disabled: info.left <= 0 || !team.length, onclick: () => start(V) }, V.icon('battle'),
            G.t(info.left > 0 ? 'fan.hu.go' : 'fan.hu.noLeft')),
        pend ? h('div.fan-sub', null, G.t('fan.hu.resumeHint')) : null),
      h('div.fan-card', null,
        h('div.fan-h', null, V.icon('trophy'), G.t('fan.hu.table')),
        h('div.fan-hutable', null, ...H().tiers.map((t, i) => h('div' + (info.best.tier > i ? '.got' : ''), null,
          h('b', null, G.t('fan.hu.tierN', { n: i + 1 })), h('span', null, Math.round(t * 100) + '%'),
          h('span.fan-cost', null, V.icon('trophy'), V.fmt(H().reward.trophy[i]))))),
        h('div.fan-sub', null, G.t('fan.hu.tableHint')))];
  };

  const fightBody = (V, fan, info) => {
    const r = S.result;
    if (!r) return [h('div.fan-card.fan-spfight', null,
      h('div.fan-h', null, V.icon('battle'), G.t('fan.hu.fighting')),
      h('div.fan-sub', null, G.t('fan.hu.fightHint')),
      h('div.fan-btns', null, h('button.fan-btn.r.sm', { onclick: () => stop(V) }, G.t('fan.hu.stop'))))];
    const res = r.res || { dmg: 0, tier: 0, rewards: {} };
    return [h('div.fan-card.fan-spres' + (res.tier > 0 ? '.won' : '.lost'), null,
      h('div.fan-h', null, V.icon('trophy'), G.t('fan.hu.done', { dmg: V.fmt(res.dmg), n: res.tier })),
      dmgBar(V, res.dmg, info.maxHp),
      res.tier > 0 ? Side.rewardRow(V, res.rewards) : h('div.fan-sub', null, G.t('fan.hu.zero')),
      res.dmg >= info.best.dmg && res.dmg > 0 ? h('div.fan-sub.ms', null, G.t('fan.hu.newBest')) : null,
      h('div.fan-btns', null, h('button.fan-btn.y', { onclick: () => { reset(); V.dirty(); } }, G.t('fan.hu.back'))))];
  };

  A.register('hunt', HV);
})();
