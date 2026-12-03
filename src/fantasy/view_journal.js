'use strict';
// 원정 수첩 화면: 레벨 · 점수 막대 · 시즌 남은 날, 30줄(무료 줄 · 자물쇠 걸린 프리미엄 줄), 모두 받기, 「프리미엄 열기」→ 가짜 결제 오류.
// 규칙은 journal.js(journalState · journalLevel · journalClaim · journalClaimAll · journalClaimable · journalDaysLeft). 진짜 결제는 없다.
G.FanJournalView = G.FanJournalView || {};
(() => {
  const JV = G.FanJournalView, h = G.h, A = G.FanAdv, Fan = G.Fan;
  const mods = V => G.Clock.fanMods(V.world, Date.now());
  const modsOf = () => (G.FanView.world ? G.Clock.fanMods(G.FanView.world, Date.now()) : null);

  JV.mount = (V, host) => {
    JV.head = h('div');
    JV.body = h('div.fan-scroll.fan-jnbody');
    host.append(JV.head, JV.body);
  };
  JV.enter = V => Fan.act(V.world.fan, 'journalOpen', 1, G.FanView.gnow());   // 분석 사건(읽기 전용)
  JV.dot = (fan, now) => Fan.journalClaimable(fan, now, modsOf()) > 0;
  JV.info = (fan, now) => G.t('fan.jn.lv', { n: Fan.journalLevel(fan, now) }) + ' · ' + G.t('fan.jn.season', { n: Fan.journalDaysLeft(now) });

  const claimAll = V => {
    const fan = V.world.fan, r = Fan.journalClaimAll(fan, G.FanView.gnow(), mods(V));
    if (!r.count) return;
    G.FanView.autoMark('journal');
    G.Sfx && G.Sfx.play('coin');
    G.FanMisc.gain(V, r.rewards, G.t('fan.jn.gotN', { n: r.count }));
    A.forget(); V.dirty();
  };

  JV.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow(), m = mods(V);
    const j = Fan.journalState(fan, now), L = Fan.journalLevel(fan, now), n = Fan.journalClaimable(fan, now, m);
    const premOpen = !!(j.premium || (m && m.flag && m.flag('journalPremium')));
    V.rebuild(JV.head, JSON.stringify([G.lang, n]), () => A.head(V, G.t('fan.jn.title'),
      n ? h('button.fan-btn.g.sm', { onclick: () => claimAll(V) }, G.t('fan.jn.claimAll'), h('span.fan-qn', null, String(n))) : null));
    const sig = JSON.stringify([G.lang, j, premOpen, Fan.journalDaysLeft(now)]);
    V.rebuild(JV.body, sig, () => body(V, fan, j, L, premOpen, now));
  };

  // 보상 칸 하나: 아이콘 + 수(여러 개면 나란히)
  const rewardIcons = (V, rw) => Object.keys(rw).map(k => h('span.ri', { title: G.t('fan.cur.' + k) }, V.icon(V.CUR_ICON[k]), h('b', null, V.fmt(rw[k]))));

  const body = (V, fan, j, L, premOpen, now) => {
    const J = Fan.JOURNAL, max = L >= J.levels;
    const into = max ? J.xpPer : j.xp - L * J.xpPer;
    const cell = (track, lv) => {
      const rw = J[track][lv - 1], got = !!j[track][lv], reach = lv <= L, lock = track === 'prem' && !premOpen;
      const st = got ? '.got' : lock ? '.lock' : reach ? '.ready' : '';
      return h('button.fan-jncell.' + track + st, { onclick: () => {
        if (got) return;
        if (lock) { V.toast(G.t('fan.jn.locked')); return; }
        if (!reach) { V.toast(G.t('fan.jn.need', { n: lv })); return; }
        const r = Fan.journalClaim(fan, lv, G.FanView.gnow(), mods(V), track);
        if (!r) return;
        G.FanView.autoMark('journal');
        G.Sfx && G.Sfx.play('coin');
        G.FanMisc.gain(V, r.rewards, G.t('fan.jn.got', { n: lv }));
        A.forget(); V.dirty();
      } }, ...rewardIcons(V, rw), got ? h('span.ck', null, '✓') : lock ? h('span.lk', null, V.icon('lock')) : null);
    };
    return [
      h('div.fan-card.fan-jntop', null,
        h('div.fan-row', null,
          h('div.fan-jnlv', null, h('span', null, 'Lv'), h('b', null, String(L))),
          h('div.grow', null,
            h('div.fan-prog' + (max ? '.full' : ''), null, h('i', { style: { width: (100 * into / J.xpPer) + '%' } }), h('em', null, max ? G.t('fan.jn.maxLv') : into + ' / ' + J.xpPer)),
            h('div.fan-sub', null, V.icon('clock'), ' ', G.t('fan.jn.season', { n: Fan.journalDaysLeft(now) })))),
        h('div.fan-sub', null, G.t('fan.jn.xpHint'))),
      premOpen ? null : h('div.fan-card.fan-jnprem', null,
        h('div.fan-row', null, h('span.lkbig', null, V.icon('lock')),
          h('div.grow', null, h('b', null, G.t('fan.jn.prem')), h('div.fan-sub', null, G.t('fan.jn.locked'))),
          h('button.fan-btn.y.sm', { onclick: () => G.FanShopView.fail(V, 'journal') }, G.t('fan.jn.buy')))),
      h('div.fan-jnhead', null, h('span', null, ''), h('span', null, G.t('fan.jn.free')), h('span', null, G.t('fan.jn.prem'))),
      h('div.fan-jnrows', null, ...Array.from({ length: J.levels }, (_, i) => i + 1).map(lv =>
        h('div.fan-jnrow' + (lv <= L ? '.reach' : '') + (lv % 5 === 0 ? '.big' : ''), null,
          h('span.lv', null, String(lv)), cell('free', lv), cell('prem', lv)))),
      h('div.fan-sub.hint', null, G.t('fan.jn.hint')),
    ];
  };

  A.register('journal', JV);
})();
