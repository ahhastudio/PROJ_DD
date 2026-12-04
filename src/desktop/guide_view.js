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
  // 안내 띠 자리
  V.reflow = () => {
    // 테마마다 CSS가 자리를 정한다(타일: 작업 표시줄 위 왼쪽 · 도크: 독 위 가운데)
    if (V.el) V.el.style.left = '';
  };
  V.render = w => {
    if (!V.el) return;
    const step = G.Guide.update(w);
    document.querySelectorAll('.guide-target').forEach(e => e.classList.remove('guide-target'));
    // 판타지 첫 실행 튜토리얼이 도는 동안은 숨는다(끝나면 이어서 개발 도구 쪽으로)
    V.el.hidden = !step || G.Guide.paused(w) || G.Guide.waiting(w);
    if (V.el.hidden) return;
    V.reflow();
    V.el.querySelector('.guide-text').textContent = G.t(step.key);
    V.el.querySelector('.guide-skip').textContent = G.t('guide.skip');
    const t = document.querySelector(typeof step.target === 'function' ? step.target(w) : step.target);
    if (t && t.offsetParent !== null) t.classList.add('guide-target');
  };
})();
