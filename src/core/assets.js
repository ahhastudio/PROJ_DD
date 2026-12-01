'use strict';
// 그림 불러오기: assets/img/<name>.png (docs/art_list.md의 파일 이름). 없으면 null → 화면은 자리표시로 그린다.
G.Assets = G.Assets || {};
(() => {
  const A = G.Assets, cache = {}, waiters = [];
  A.BASE = 'assets/img/';
  A.onLoad = fn => waiters.push(fn);
  A.img = name => {
    if (cache[name] === undefined) {
      cache[name] = null;
      const im = new Image();
      im.onload = () => { cache[name] = im; waiters.forEach(f => f(name)); };
      im.onerror = () => { cache[name] = false; };
      im.src = A.BASE + name + '.png';
    }
    return cache[name] || null;
  };
  // 아이템: icon_<id> → 없으면 icon_<종류>
  A.itemIcon = (id, kind) => A.img('icon_' + id) || A.img('icon_' + kind);
  // 작은 아이콘 요소: 그림이 있으면 그림, 없으면 글자 자리표시
  A.iconEl = (name, glyph) => {
    const im = name && A.img(name);
    if (im) { const e = im.cloneNode(); e.className = 'ico'; return e; }
    return G.h('span.ico.ico-ph', { text: glyph || '·' });
  };
})();
