'use strict';
// 튜토리얼 화면: 바탕화면 왼쪽 아래 안내 말풍선 + 가리키는 요소에 빛나는 테두리
G.GuideView = G.GuideView || {};
(() => {
  const V = G.GuideView, h = G.h;
  V.mount = (root, w) => {
    V.world = w;
    V.el = h('div.guide', null, h('div.guide-tag', { text: '✦' }), h('p.guide-text'), h('button.guide-skip', { onclick: () => { G.Guide.skip(w); V.render(w); G.Desktop.save(); } }));
    root.append(V.el); V.render(w);
  };
  V.render = w => {
    if (!V.el) return;
    const step = G.Guide.update(w);
    document.querySelectorAll('.guide-target').forEach(e => e.classList.remove('guide-target'));
    // 판타지 창이 맨 위(포커스)면 숨긴다 — 안내는 수선 · 트레이너를 가리키므로 판타지 화면 위엔 가리킬 것이 없다
    const fanTop = !!(w.wm && w.wm.wins && w.wm.wins.fantasy && w.wm.wins.fantasy.open && !w.wm.wins.fantasy.min && G.WM.top(w.wm) === 'fantasy');
    V.el.hidden = !step || fanTop;
    if (!step || fanTop) return;
    V.el.querySelector('.guide-text').textContent = G.t(step.key);
    V.el.querySelector('.guide-skip').textContent = G.t('guide.skip');
    const t = document.querySelector(step.target);
    if (t && t.offsetParent !== null) t.classList.add('guide-target');
  };
})();
