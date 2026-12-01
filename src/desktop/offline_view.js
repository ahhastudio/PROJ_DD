'use strict';
// 오프라인 정산 창: "폐관하는 동안 …"
G.OfflineView = G.OfflineView || {};
(() => {
  const h = G.h;
  G.OfflineView.show = (root, r) => {
    const hrs = Math.floor(r.seconds / 3600), min = Math.floor((r.seconds % 3600) / 60);
    const lines = [
      G.t('off.time', { h: hrs, m: min }),
      G.t('off.stage', { a: G.Xiu.stageText(r.before.realm, r.before.minor), b: G.Xiu.stageText(r.after.realm, r.after.minor) }),
      G.t('off.stones', { n: G.fmt(Math.max(0, r.after.stones - r.before.stones)) }),
      G.t('off.mp', { n: G.fmt(Math.round(r.mp)) }),
    ];
    const back = h('div.modal-back', null, h('div.modal.offline', null,
      h('div.off-title', { text: G.t('off.title') }), h('p.off-sub', { text: G.t('off.sub') }),
      h('ul', null, ...lines.map(l => h('li', { text: l }))),
      h('button', { onclick: () => back.remove() }, G.t('ui.ok'))));
    root.append(back);
  };
})();
