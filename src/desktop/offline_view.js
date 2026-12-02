'use strict';
// 오프라인 정산 창: 개발 도구 돈 · 개발(r 없어도 뜬다) + 옛 "폐관하는 동안 …" 수선 정산(있을 때만, 같은 창)
G.OfflineView = G.OfflineView || {};
(() => {
  const h = G.h;
  const hm = sec => ({ h: Math.floor(sec / 3600), m: Math.floor((sec % 3600) / 60) });
  // r = G.Offline.apply 결과(없으면 null), dev = G.Dev.offline 결과(없으면 null)
  G.OfflineView.lines = (r, dev) => {
    const lines = [];
    if (dev) {
      const F = G.DevView && G.DevView.fmt;
      lines.push(G.t('off.time', hm(dev.sec)));
      lines.push(G.t('dev.off.money', { n: F ? F.money(dev.money) : '$' + G.fmt(Math.floor(dev.money)) }));
      // v2: 개발은 밤샘 인턴이 있어야 오프라인에도 돈다(그 시간 · 완성 수)
      lines.push(dev.devSec > 0 ? G.t('dev.off.dev', { t: G.t('dev.unit.hm', hm(dev.devSec)) }) : G.t('dev.off.devNone', { name: G.t('dev.n.ana.intern') }));
    }
    if (r) {
      if (!dev) lines.push(G.t('off.time', hm(r.seconds)));
      lines.push(G.t('off.stage', { a: G.Xiu.stageText(r.before.realm, r.before.minor), b: G.Xiu.stageText(r.after.realm, r.after.minor) }),
        G.t('off.stones', { n: G.fmt(Math.max(0, r.after.stones - r.before.stones)) }),
        G.t('off.mp', { n: G.fmt(Math.round(r.mp)) }));
    }
    return lines;
  };
  G.OfflineView.show = (root, r, dev) => {
    if (!r && !dev) return null;
    const back = h('div.modal-back', null, h('div.modal.offline', null,
      h('div.off-title', { text: G.t(dev ? 'dev.off.title' : 'off.title') }), h('p.off-sub', { text: G.t(dev ? 'dev.off.sub' : 'off.sub') }),
      h('ul', null, ...G.OfflineView.lines(r, dev).map(l => h('li', { text: l }))),
      h('button', { onclick: () => back.remove() }, G.t('ui.ok'))));
    root.append(back);
    return back;
  };
})();
