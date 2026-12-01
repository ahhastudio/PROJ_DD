'use strict';
// 아이템 상세 카드: 아이콘 · 이름(품질 색) · 부제 · 설명 글 · 효과 줄 · 버튼. 수선 창 위에 뜨고, 바깥을 누르면 닫힌다.
G.ItemCard = G.ItemCard || {};
(() => {
  const C = G.ItemCard, h = G.h;
  C.close = () => { if (C.el) { C.el.remove(); C.el = null; } };
  // info: G.ItemInfo.describe(...) 결과 · icon: 요소 · actions: [{label, onclick, disabled}]
  C.open = (host, info, icon, actions) => {
    C.close();
    const card = h('div.card.' + info.rarity, { role: 'dialog', 'aria-label': info.name },
      h('div.card-head', null, h('div.card-icon', null, icon), h('div', null, h('div.card-name', { text: info.name }), h('div.card-sub', { text: info.subtitle }))),
      h('p.card-flavor', { text: info.flavor }),
      h('ul.card-eff', null, ...info.effects.map(e => h('li', { text: e }))),
      actions && actions.length ? h('div.card-acts', null, ...actions.map(a => h('button', { disabled: a.disabled, onclick: () => { a.onclick(); C.close(); } }, a.label))) : null,
      h('button.card-x', { 'aria-label': 'close', onclick: C.close }, '×'));
    C.el = h('div.card-back', { onpointerdown: e => { if (e.target === C.el) C.close(); } }, card);
    host.append(C.el);
  };
  // 경지 카드 (머리 표시의 경지 이름을 누르면)
  C.openRealm = (host, s) => {
    const r = Math.min(s.realm, G.D.REALMS.length - 1);
    C.open(host, {
      name: G.Xiu.stageText(s.realm, s.minor), subtitle: G.t('eff.realmLife', { n: isFinite(G.D.REALMS[r].life) ? G.D.REALMS[r].life : '∞' }), rarity: 'q' + Math.min(5, Math.ceil(r / 2)),
      flavor: G.ItemInfo.realmDesc(r), effects: [r + 1 < G.D.REALMS.length ? G.t('ui.breakTo', { realm: G.t(G.D.REALMS[r + 1].nameKey) }) + ' · ' + G.ItemInfo.realmDesc(r + 1) : G.t('log.ascend')],
    }, G.h('span.ico.ico-ph', { text: '境' }), []);
  };
})();
