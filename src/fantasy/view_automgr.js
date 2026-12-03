'use strict';
// 「자동 관리」 화면(모험 탭 맨 앞 카드): 묶음별 스위치 · 항목별 스위치 · 기록(최근 30건, 받은 보상 포함).
// 항목은 처음 한 번 직접 하면 열린다(화면 손잡이가 V.autoMark → 여기 unlockPop). 규칙은 automgr.js(G.FanAuto).
// 곁 모드 카드의 「자동 · 오늘 …」 한 줄도 여기(AV.cardLine).
G.FanAutoView = G.FanAutoView || {};
(() => {
  const AV = G.FanAutoView, h = G.h, A = G.FanAdv, FA = G.FanAuto;
  const S = { fresh: 0 };

  const itemName = it => G.t('fan.am.it.' + it);
  // 항목이 한 일: 「+3층」 · 「5통」(n 글이 없는 항목은 빈칸)
  const nText = (it, n) => (n > 0 && G.LANG[G.lang] && G.LANG[G.lang]['fan.am.n.' + it] ? G.t('fan.am.n.' + it, { n: G.Fan.fmt(n) }) : '');

  // 새로 열린 항목 팝업(처음 한 번 직접 했을 때)
  AV.unlockPop = (V, it) => {
    let close = null;
    const box = h('div.fan-amunlock', null,
      h('div.fan-amico', null, V.icon('auto')),
      h('b.fan-amt', null, G.t('fan.am.unlockT')),
      h('p', null, G.t('fan.am.unlockB', { name: itemName(it) })),
      h('p.fan-sub', null, G.t('fan.am.unlockS')),
      h('div.fan-btns', null,
        h('button.fan-btn.b', { onclick: () => { close(); A.open(V, 'autoMgr'); } }, G.t('fan.am.open')),
        h('button.fan-btn.y', { onclick: () => close() }, G.t('fan.am.ok'))));
    close = V.modal(box, { cls: 'am' });
  };

  // 곁 모드 카드(모험 목록)의 작은 한 줄. 카드 id → 항목
  AV.CARD_ITEM = { spire: 'spire', spireFaction: 'spire', delve: 'delve', duel: 'duel', puzzle: 'puzzle', hunt: 'hunt', modeShop: 'modeShop' };
  AV.cardLine = (fan, cardId, now) => {
    const it = AV.CARD_ITEM[cardId];
    if (!it || !FA.avail(fan, it)) return null;
    if (!FA.seen(fan, it)) return G.t('fan.am.cardFirst');
    if (!FA.isOn(fan, it) || !FA.groupOn(fan, FA.GROUP_OF[it])) return G.t('fan.am.cardOff');
    const n = FA.todayN(fan, it, now), x = nText(it, n);
    return x ? G.t('fan.am.today', { x }) : G.t('fan.am.todayNone');
  };

  AV.dot = fan => !!(fan.autoMgr && fan.autoMgr.unread > 0);
  AV.info = fan => (AV.dot(fan) ? G.t('fan.am.newN', { n: fan.autoMgr.unread }) : null);

  AV.mount = (V, host) => {
    S.head = h('div');
    S.body = h('div.fan-scroll.fan-ambody');
    host.append(S.head, S.body);
  };
  // 들어오면 새 기록을 읽은 것으로(이번 화면에서는 새 기록을 강조)
  AV.enter = V => { const fan = V.world.fan; S.fresh = (fan.autoMgr && fan.autoMgr.unread) || 0; FA.readLog(fan); A.forget(); };

  const sw = (on, onclick, label) => h('button.fan-sw' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': String(!!on), onclick },
    h('span.kn'), h('span.lb', null, label || G.t(on ? 'fan.am.on' : 'fan.am.off')));

  AV.render = (V, w) => {
    const fan = w.fan;
    V.rebuild(S.head, G.lang, () => A.head(V, G.t('fan.am.title')));
    const m = fan.autoMgr || FA.newState();
    const sig = JSON.stringify([G.lang, m.seen, m.on, m.grp, m.log.length && m.log[0].t, m.log.length, S.fresh, fan.unlocked]);
    V.rebuild(S.body, sig, () => body(V, fan, m));
  };

  const toggle = (V, fn) => { fn(); V.dirty(); };
  const body = (V, fan, m) => [
    h('div.fan-sub.fan-amsub', null, G.t('fan.am.sub')),
    ...FA.GROUPS.map(g => {
      const anySeen = g.items.some(it => FA.seen(fan, it)), gOn = FA.groupOn(fan, g.id);
      return h('div.fan-card.fan-amgrp' + (gOn ? '' : '.off'), null,
        h('div.fan-row.fan-amgh', null, h('b', null, G.t('fan.am.grp.' + g.id)), h('span.grow'),
          anySeen ? sw(gOn, () => toggle(V, () => FA.setGroup(fan, g.id, !gOn)), G.t('fan.am.all')) : null),
        ...g.items.map(it => {
          const avail = FA.avail(fan, it), seen = FA.seen(fan, it), on = FA.isOn(fan, it);
          const right = !avail ? h('span.fan-amst.lock', null, V.icon('lock'), G.Fan.UNLOCK[FA.UNLOCK_KEY[it]] ? V.lockMsg(FA.UNLOCK_KEY[it]) : G.t('fan.am.locked'))
            : !seen ? h('span.fan-amst', null, G.t('fan.am.first'))
              : sw(on, () => toggle(V, () => FA.setOn(fan, it, !on)));
          return h('div.fan-row.fan-amit' + (avail && seen ? '' : '.dim'), null, h('span.nm', null, itemName(it)), h('span.grow'), right);
        }));
    }),
    h('div.fan-card.fan-amlog', null,
      h('div.fan-row.fan-amgh', null, h('b', null, G.t('fan.am.log'))),
      m.log.length ? h('div.fan-amrows', null, ...m.log.map((e, i) => logRow(V, e, i < S.fresh))) : h('div.fan-sub', null, G.t('fan.am.empty'))),
  ];

  const hhmm = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()); };
  const logRow = (V, e, fresh) => {
    const x = nText(e.it, e.n);
    const heroes = e.h && e.h.length ? G.t('fan.am.newHero', { names: e.h.map(V.shortName).join(', ') }) : '';
    const gains = Object.keys(e.g).filter(k => V.CUR_ICON[k]).map(k => h('span.fan-amg' + (e.g[k] < 0 ? '.neg' : ''), null,
      V.icon(V.CUR_ICON[k]), (e.g[k] > 0 ? '+' : '−') + V.fmt(Math.abs(e.g[k]))));
    return h('div.fan-amrow' + (fresh ? '.new' : ''), null,
      h('span.tm', null, hhmm(e.t)),
      h('span.tx', null, h('b', null, itemName(e.it)), x ? ' ' + x : '', heroes ? h('span.hr', null, ' · ' + heroes) : null),
      gains.length ? h('span.gs', null, ...gains) : null);
  };

  A.register('autoMgr', AV);
})();
