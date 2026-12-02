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
  // 작업 표시줄 가운데 빈 곳(작업 단추 오른쪽 ~ 알림 영역 왼쪽)에 붙인다 — 어느 창의 제목줄 · 단추도 가리지 않게
  V.reflow = () => {
    const D = G.Desktop, last = D && D.el && D.el.tasks.lastElementChild;
    if (V.el) V.el.style.left = G.WM.isMobile() ? '' : Math.max(48, last ? Math.round(last.getBoundingClientRect().right) + 12 : 48) + 'px';
  };
  V.render = w => {
    if (!V.el) return;
    const step = G.Guide.update(w);
    document.querySelectorAll('.guide-target').forEach(e => e.classList.remove('guide-target'));
    V.el.hidden = !step;
    if (!step) return;
    V.reflow();
    V.el.querySelector('.guide-text').textContent = G.t(step.key);
    V.el.querySelector('.guide-skip').textContent = G.t('guide.skip');
    const t = document.querySelector(typeof step.target === 'function' ? step.target(w) : step.target);
    if (t && t.offsetParent !== null) t.classList.add('guide-target');
  };
})();
