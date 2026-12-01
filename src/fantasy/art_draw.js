'use strict';
// 판타지 그림 도우미 — 굵은 어두운 외곽선 + 평평한 색 (LAYERLAB 2D Minimal 결, PROJ_I dragon.js 방식).
// 부위마다 외곽선(두 배 굵기 선)을 먼저 긋고 그 위를 채운다 → 겹친 부위 사이에도 선이 남는다.
// DOM이 없으면(노드 시험) 캔버스를 만들지 않는다: 자료(HERO_LOOKS · MONSTERS)만 쓸 수 있다.
G.FanArt = G.FanArt || {};
(() => {
  const A = G.FanArt;
  const D = A.draw = {};
  D.OL = '#24181e';                 // 외곽선 색
  D.hasDOM = typeof document !== 'undefined' && !!document.createElement;
  D.canvas = (w, h) => {
    if (!D.hasDOM) return null;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  };

  // 지금 그리는 곳 · 선 굵기(단위 좌표 기준)
  let X = null, LW = 2.2;
  D.begin = (ctx, lw) => { X = ctx; LW = lw || 2.2; X.lineJoin = 'round'; X.lineCap = 'round'; };
  D.ctx = () => X;
  D.lw = () => LW;

  // 부위: path()로 경로를 만들고 외곽선 → 채우기
  D.part = (path, fill, opt) => {
    X.beginPath(); path(); if (!(opt && opt.open)) X.closePath();
    X.strokeStyle = (opt && opt.ol) || D.OL; X.lineWidth = LW * 2 * ((opt && opt.k) || 1); X.stroke();
    if (fill) { X.fillStyle = fill; X.fill(); }
  };
  // 외곽선 없이 칠만 (눈 하이라이트 · 무늬)
  D.fill = (path, fill) => { X.beginPath(); path(); X.fillStyle = fill; X.fill(); };
  // 선 하나 (입 · 주름)
  D.line = (pts, k, col) => {
    X.beginPath(); X.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) X.lineTo(pts[i][0], pts[i][1]);
    X.strokeStyle = col || D.OL; X.lineWidth = LW * (k || 1); X.stroke();
  };
  D.poly = pts => () => { X.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) X.lineTo(pts[i][0], pts[i][1]); };
  D.ell = (x, y, rx, ry, rot) => () => X.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
  D.circ = (x, y, r) => () => X.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
  // 둥근 네모
  D.rrect = (x, y, w, h, r) => () => {
    r = Math.min(r, w / 2, h / 2);
    X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r);
    X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r);
  };
  // 굵기가 줄어드는 관(다리 · 꼬리 · 팔): 등뼈 점 + 반지름 → 한 덩어리 윤곽
  D.tube = (P, R) => {
    const L = [], Rt = [], n = P.length;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      L.push([P[i][0] + nx * R[i], P[i][1] + ny * R[i]]); Rt.push([P[i][0] - nx * R[i], P[i][1] - ny * R[i]]);
    }
    return () => {
      X.moveTo(L[0][0], L[0][1]); for (const p of L) X.lineTo(p[0], p[1]);
      const e = P[n - 1], a1 = Math.atan2(L[n - 1][1] - e[1], L[n - 1][0] - e[0]); X.arc(e[0], e[1], R[n - 1], a1, a1 + Math.PI, true);
      for (let i = n - 1; i >= 0; i--) X.lineTo(Rt[i][0], Rt[i][1]);
      const s = P[0], a0 = Math.atan2(Rt[0][1] - s[1], Rt[0][0] - s[0]); X.arc(s[0], s[1], R[0], a0, a0 + Math.PI, true);
    };
  };
  D.rot = (p, o, a) => { const c = Math.cos(a), s = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };
  D.add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
  D.lerp = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

  // 색: 밝게 · 어둡게 (k > 0 밝게, < 0 어둡게)
  const hex = c => { const h = c.replace('#', ''); const v = parseInt(h.length === 3 ? h.replace(/./g, x => x + x) : h, 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
  const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  D.shade = (c, k) => toHex(hex(c).map(v => (k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  D.mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  D.rgb = hex;

  // 문자열 해시 (같은 이름은 늘 같은 값)
  D.hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  // 캔버스 전체에 흰 번쩍임(맞기) — 그린 곳에만
  D.flash = (ctx, a) => {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
  };
  // 쓰러짐: 회색으로 바래게
  D.fade = (ctx, a) => {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(70,64,80,' + a + ')'; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
  };

  // 크기 제한이 있는 캐시 (그림 캔버스)
  D.cache = (max) => {
    const m = new Map();
    return {
      get: k => { const v = m.get(k); if (v) { m.delete(k); m.set(k, v); } return v; },
      set: (k, v) => { m.set(k, v); if (m.size > max) m.delete(m.keys().next().value); return v; },
      clear: () => m.clear(),
      get size() { return m.size; },
    };
  };
})();
