'use strict';
// 전투 장면 배경 · 진형 — 그리기만(규칙 · 수치와 무관). view_battle.js(캠페인 전투 탭) · view_side.js(첨탑 등 곁 전투)가 부른다.
//   장(1~20) → 테마(초원 · 숲 · 고개 · 동굴 · 협곡 · 해안 · 습지 · 폐허 · 화산 · 시계탑 · 사막 · 설원 · 고물 · 밤숲 · 포자굴 · 뼈 음악당 · 악마 장터 · 폭풍 · 성)
//   층: 하늘(¼ 해상도 캐시) → 구름(흐름) → 먼 층 → 중간 층(살짝 흔들림) → 땅(원근 · 결) │ 유닛 │ 앞 소품 → 떠다니는 입자(잎 · 포자 · 눈 · 불티 · 먼지)
//   Bg.level(): 0 = 고정 그림 한 장(낡은 PC · 「화면 효과 끄기」 · 움직임 줄이기) · 1 = 구름 · 입자 조금 · 2 = 전부
//   Bg.slot(pos, side, W, H) → { x, y, d } 발 자리 · 원근 배율(앞줄 2 · 뒷줄 3 엇갈림 — 겹치지 않게). DOM 없이도 부를 수 있다(시험).
G.FanBattleBg = G.FanBattleBg || {};
(() => {
  const Bg = G.FanBattleBg;

  // ── 진형: 뒷줄 2 · 3 · 4는 위 · 가운데 · 아래, 앞줄 0 · 1은 그 사이(엇갈림) ──
  Bg.HZ = 0.42;                      // 지평선(장면 높이 비율)
  Bg.ROWS = { 0: [0, 0.625], 1: [0, 0.815], 2: [1, 0.53], 3: [1, 0.72], 4: [1, 0.91] };
  Bg.unitSize = (W, H) => Math.round(Math.min(H * 0.21, W * 0.185));
  Bg.slot = (pos, side, W, H) => {
    const r = Bg.ROWS[pos] || Bg.ROWS[0], size = Bg.unitSize(W, H);
    const span = Math.min(W * 0.5, size * 6.5), off = (r[0] ? 0.75 : 0.25) * span;
    const x = side === 'a' ? W / 2 - off : W / 2 + off;
    return { x, y: r[1] * H, d: 0.86 + 0.14 * (r[1] - 0.53) / 0.38 };
  };

  // ── 테마 ──
  // sky: 위 → 지평선 색 · far/mid/ground/fg/pt: 그리기 종류 · C: 색
  const T = {
    meadow: { sky: ['#4fb8f7', '#a8e2ff', '#e8f8ff'], sun: 1, far: 'hills', farC: ['#a7d9b4', '#7dc58d'], mid: 'roundtree', midC: ['#3f9a4e', '#62bd5a', '#6b4a2e'], mid2: 'bush', ground: 'grass', gC: ['#9bdc72', '#5aa944', '#4a9339'], fg: 'grass', fgC: ['#3d8a3a', '#56a84a'], pt: 'petal', ptC: ['#ffffff', '#ffd1e6'] },
    forest: { sky: ['#5ec0e6', '#c9efe4', '#eefbf2'], sun: 1, far: 'pines', farC: ['#7fb59a', '#5a9a7a'], mid: 'bigtree', midC: ['#2c7442', '#409c52', '#5a3d26'], mid2: 'bush', ground: 'path', gC: ['#79c25e', '#428d3f', '#367a35'], pathC: ['#d8b67a', '#b48c55'], fg: 'fern', fgC: ['#2e7a3a', '#47a04c'], pt: 'leaf', ptC: ['#9be15d', '#f2c14e', '#e98a3c'] },
    pass: { sky: ['#5d9fe6', '#bcd6f6', '#eef4fc'], sun: 1, far: 'mountains', farC: ['#9aabcf', '#7387ad'], snowcap: 1, mid: 'pine', midC: ['#2d6a4f', '#3d8460', '#4b3424'], mid2: 'rock', mid2C: ['#8a8478', '#aaa396', '#6f8a5a'], ground: 'dirt', gC: ['#c8b386', '#a08a5f', '#8a7450'], fg: 'rock', fgC: ['#7d7468', '#a39a8c'], pt: 'leaf', ptC: ['#d9a548', '#b8732e'] },
    cave: { cave: 1, sky: ['#17132a', '#2c2446', '#4a3c66'], far: 'cave', farC: ['#3a3054', '#261f3c'], mid: 'crystal', midC: ['#7ad7ff', '#b48cff', '#3a3054'], mid2: 'spike', mid2C: ['#4a3e66', '#5e5280'], ground: 'rock', gC: ['#5e5274', '#40365a', '#342b4a'], fg: 'stalag', fgC: ['#2a2240', '#3e3458'], pt: 'mote', ptC: ['#c9b6ff', '#8fe3ff'] },
    canyon: { sky: ['#f08d55', '#ffc98f', '#fff0d8'], sun: 1, far: 'mesa', farC: ['#e09a6c', '#c4714a'], mid: 'web', midC: ['#a85a3a', '#c97a52', '#f4f0ff'], mid2: 'rock', mid2C: ['#b86a44', '#d88a5e', '#9a5a3a'], ground: 'dirt', gC: ['#e0a878', '#c07e52', '#a86a42'], fg: 'rock', fgC: ['#8e4f33', '#b46a45'], pt: 'dust', ptC: ['#ffe0b8'] },
    coast: { sky: ['#4cc0f7', '#a9e6ff', '#effcff'], sun: 1, far: 'sea', farC: ['#2b94d0', '#7fd2ee'], mid: 'palm', midC: ['#2f8f4c', '#4cb35c', '#8a6038'], wreck: 1, ground: 'sand', gC: ['#f7e3ac', '#ead08f', '#dcbc78'], fg: 'shell', fgC: ['#c9a878', '#fff1dc'], pt: 'sparkle', ptC: ['#ffffff'] },
    swamp: { sky: ['#6e9a86', '#b9d4b4', '#dfeccd'], far: 'deadtrees', farC: ['#93b39a', '#76997f'], mid: 'mushroom', midC: ['#c2477a', '#8e5fc9', '#f3e6d0'], mid2: 'bush', mid2C: ['#4f7a45', '#6a9a55'], ground: 'swamp', gC: ['#7aa45c', '#557d43', '#456a37'], fg: 'reed', fgC: ['#3f6b35', '#5d8a43'], pt: 'spore', ptC: ['#d8ff8a', '#ffffff'] },
    ruins: { sky: ['#b8a88f', '#e2d4b8', '#f6eedc'], sun: 1, far: 'skyline', farC: ['#b9ab94', '#9a8b74'], mid: 'pillar', midC: ['#cbbfa8', '#a3967e', '#7a6f5c'], ground: 'stone', gC: ['#c9bca2', '#a59779', '#8f8268'], fg: 'crate', fgC: ['#8a6a44', '#b08856'], pt: 'dust', ptC: ['#fff6e0'] },
    volcano: { sky: ['#2a0f1c', '#7a2a2a', '#e0703e'], far: 'volcano', farC: ['#4a2430', '#33161f'], mid: 'basalt', midC: ['#2b1a22', '#ff8a3a', '#40262e'], mid2: 'spike', mid2C: ['#3a2228', '#4e2e34'], ground: 'lava', gC: ['#5a3a3a', '#3e2628', '#2e1c1e'], fg: 'basalt', fgC: ['#22141a', '#ff7a30'], pt: 'ember', ptC: ['#ffb347', '#ff6a2a'] },
    tidal: { sky: ['#62b4e8', '#c2e4f6', '#fdf3e2'], sun: 1, far: 'sea', farC: ['#5fa9cf', '#a7dcec'], mid: 'rock', midC: ['#7c8a8e', '#a5b3b4', '#4f6a5a'], ground: 'wet', gC: ['#d9c9a0', '#bfae84', '#a8986f'], fg: 'shell', fgC: ['#9c8a66', '#ffe8e0'], pt: 'sparkle', ptC: ['#ffffff'] },
    tower: { sky: ['#5a4a8a', '#e08a7a', '#ffd9a8'], sun: 2, far: 'clocktower', farC: ['#6a5a86', '#4e4270'], mid: 'pillar', midC: ['#b7a6b8', '#8d7c94', '#5f526e'], ground: 'stone', gC: ['#b8a3a8', '#8f7b86', '#76646e'], fg: 'gear', fgC: ['#8a7a5a', '#c4ab6e'], pt: 'dust', ptC: ['#ffe8c8'] },
    desert: { sky: ['#48a8ee', '#bfe0f5', '#fff3d6'], sun: 1, far: 'dunes', farC: ['#f0cd8a', '#e2b46e'], mid: 'cactus', midC: ['#4e9a4a', '#6dba5e', '#3d7a3c'], mid2: 'rock', mid2C: ['#d8a868', '#ecc488', '#c89a5a'], ground: 'sand', gC: ['#f6d796', '#e8bf74', '#d9aa5e'], fg: 'skull', fgC: ['#c79a5a', '#fff4e0'], pt: 'sand', ptC: ['#fff0c8'] },
    snow: { sky: ['#8fc4f0', '#d4eafc', '#f6fbff'], sun: 1, far: 'icecliff', farC: ['#b8d8f0', '#8fbbe0'], mid: 'snowpine', midC: ['#2f6a5a', '#3f8a72', '#ffffff'], ground: 'snow', gC: ['#f4f9ff', '#d8e8f6', '#c4d8ee'], fg: 'drift', fgC: ['#e8f2fc', '#ffffff'], pt: 'snow', ptC: ['#ffffff'] },
    junk: { sky: ['#8a6a58', '#d4a982', '#f2d8b4'], sun: 2, far: 'junk', farC: ['#9e8070', '#7e6252'], mid: 'gear', midC: ['#8c7a68', '#b39a7a', '#5e5044'], ground: 'dirt', gC: ['#a8907a', '#85705c', '#6e5c4a'], fg: 'crate', fgC: ['#6e5a44', '#9a7c58'], pt: 'dust', ptC: ['#f0d8b8'] },
    nightwood: { night: 1, sky: ['#0b1230', '#1e2c5a', '#3a4a7a'], moon: 1, far: 'pines', farC: ['#2a3a62', '#1e2c50'], mid: 'bigtree', midC: ['#1a3a3a', '#24504a', '#2a1e22'], ground: 'path', gC: ['#2e5a4a', '#1e4038', '#18342e'], pathC: ['#5a5470', '#46405a'], fg: 'fern', fgC: ['#0f2a26', '#1a3e36'], pt: 'firefly', ptC: ['#e8ff8a', '#a8ffd8'] },
    sporecave: { cave: 1, sky: ['#0e1a22', '#173040', '#245066'], far: 'cave', farC: ['#1e3a48', '#132a36'], mid: 'glowshroom', midC: ['#46e0c8', '#c88aff', '#d8f0e8'], mid2: 'spike', mid2C: ['#1e3e4a', '#2a5262'], ground: 'rock', gC: ['#2e5058', '#1f3c44', '#183038'], fg: 'shroom', fgC: ['#1a3038', '#46e0c8'], pt: 'spore', ptC: ['#8affe6', '#e0b0ff'] },
    bonehall: { cave: 1, sky: ['#1e1430', '#3a2650', '#5a3e70'], far: 'hall', farC: ['#4a3664', '#33244a'], mid: 'tomb', midC: ['#cfc4d8', '#9a8eaa', '#6a5e7a'], ground: 'stone', gC: ['#5e4c72', '#46385a', '#382c4a'], fg: 'bones', fgC: ['#e8e0d0', '#b8ae9c'], pt: 'wisp', ptC: ['#b8f0ff', '#e0c8ff'] },
    market: { night: 1, sky: ['#1a0a1e', '#5a1a32', '#c0444a'], moon: 2, far: 'tents', farC: ['#4a1e36', '#341428'], mid: 'lantern', midC: ['#3a1e2a', '#ffb24a', '#8a2a3a'], ground: 'stone', gC: ['#6a3a42', '#4e2a32', '#3e2028'], fg: 'crate', fgC: ['#3e2228', '#6a3a32'], pt: 'ember', ptC: ['#ffcf5a', '#ff7a3a'] },
    storm: { sky: ['#3e4a66', '#7a88a4', '#b8c2d4'], far: 'mountains', farC: ['#6a7896', '#505e7c'], snowcap: 1, mid: 'snowpine', midC: ['#24504a', '#2f6a5e', '#e8f0f8'], ground: 'snow', gC: ['#dfe8f2', '#bccbdc', '#a8b8cc'], fg: 'drift', fgC: ['#c8d6e6', '#eef4fa'], pt: 'blizzard', ptC: ['#ffffff'] },
    castle: { sky: ['#62b0ff', '#bfe0ff', '#ffeef6'], sun: 1, far: 'castle', farC: ['#b9c4e6', '#9aa6d0'], mid: 'banner', midC: ['#3f8a4e', '#5aae5e', '#e0485a'], mid2: 'bush', ground: 'stone', gC: ['#d8d0c4', '#b4aa9a', '#9a907e'], fg: 'hedge', fgC: ['#3a7e45', '#55a35a'], pt: 'petal', ptC: ['#ffffff', '#ffd6e8'] },
    spire: { sky: ['#2e2a6a', '#7a5ab8', '#e8b0d8'], moon: 1, far: 'spire', farC: ['#5a4a8a', '#43376e'], mid: 'pillar', midC: ['#c4b8e0', '#9488b8', '#655a8a'], ground: 'stone', gC: ['#9a8cc0', '#776aa0', '#62568a'], fg: 'crystal', fgC: ['#3a3060', '#b48cff'], pt: 'mote', ptC: ['#ffffff', '#d8c8ff'], clouds: 'low' },
  };
  Bg.THEMES = T;
  Bg.CH = [null, 'meadow', 'forest', 'pass', 'cave', 'canyon', 'coast', 'swamp', 'ruins', 'volcano', 'tidal',
    'tower', 'desert', 'snow', 'junk', 'nightwood', 'sporecave', 'bonehall', 'market', 'storm', 'castle'];
  // ch: 장 번호(1~20, 넘으면 돈다) 또는 테마 이름
  Bg.themeId = ch => (typeof ch === 'string' && T[ch] ? ch : Bg.CH[((Math.max(1, Math.floor(+ch) || 1) - 1) % 20) + 1]);

  // 움직임 단계: 핸드폰 연출(G.Desk.phoneFx 0~3 — 책상 장면이면 PC 단계와 상관없이 최상, ?nodesk면 PC 단계) · 「화면 효과 끄기」 · 움직임 줄이기
  const calm = () => (G.Desktop && G.Desktop.fxOff && G.Desktop.fxOff()) || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  Bg.level = () => {
    const fx = G.Desk && G.Desk.phoneFx ? G.Desk.phoneFx() : (calm() ? 0 : 3);
    return fx >= 2 ? 2 : fx >= 1 ? 1 : 0;
  };

  // ── 작은 도구 ──
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, t, al) => { const x = hex(a), y = hex(b), m = i => Math.round(x[i] + (y[i] - x[i]) * t); return al == null ? `rgb(${m(0)},${m(1)},${m(2)})` : `rgba(${m(0)},${m(1)},${m(2)},${al})`; };
  const rgba = (c, a) => { const x = hex(c); return `rgba(${x[0]},${x[1]},${x[2]},${a})`; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, 7); g.fill(); };
  const ell = (g, x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 7); g.fill(); };
  const poly = (g, pts) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); };
  // 능선: 여러 사인의 합(seed마다 다름)
  const ridge = (g, W, base, amp, seed, color, bottom, step) => {
    const r = rng(seed), f = [r() * 6, r() * 6, r() * 6];
    g.fillStyle = color; g.beginPath(); g.moveTo(0, bottom);
    for (let x = 0; x <= W + step; x += step) {
      const u = x / W;
      g.lineTo(x, base - amp * (0.55 + 0.25 * Math.sin(u * 5.3 + f[0]) + 0.14 * Math.sin(u * 11.7 + f[1]) + 0.06 * Math.sin(u * 27 + f[2])));
    }
    g.lineTo(W, bottom); g.closePath(); g.fill();
  };
  // 가운데(전투 자리)를 비워 두는 x 자리들
  const sidesX = (r, W, n, clear) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      let x = r() * W;
      if (Math.abs(x - W / 2) < W * clear) x = x < W / 2 ? x - W * clear : x + W * clear;
      out.push(x);
    }
    return out.sort((a, b) => a - b);
  };

  // ── 하늘 ──
  const paintSky = (g, w, h, hz, th) => {
    const s = th.sky, gr = g.createLinearGradient(0, 0, 0, hz);
    gr.addColorStop(0, s[0]); gr.addColorStop(0.6, s[1]); gr.addColorStop(1, s[2]);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (th.cave) {   // 동굴 벽 얼룩
      const r = rng(77);
      for (let i = 0; i < 26; i++) { g.fillStyle = rgba(i % 2 ? '#000000' : '#ffffff', 0.04 + r() * 0.04); ell(g, r() * w, r() * hz, w * (0.05 + r() * 0.12), h * (0.03 + r() * 0.06)); }
      return;
    }
    if (th.night) {
      const r = rng(13);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; circ(g, r() * w, r() * hz * 0.85, (r() < 0.12 ? 1.1 : 0.55) * Math.max(1, w / 140)); }
    }
    const k = w / 100;
    if (th.sun || th.moon) {
      const moon = !!th.moon, sx = w * (th.sun === 2 || th.moon === 2 ? 0.5 : 0.78), sy = hz * (th.sun === 2 ? 0.78 : 0.3), sr = k * (moon ? 6 : 7);
      const gl = g.createRadialGradient(sx, sy, 0, sx, sy, sr * 5);
      gl.addColorStop(0, moon ? 'rgba(230,235,255,.5)' : 'rgba(255,250,210,.85)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl; g.fillRect(0, 0, w, h);
      g.fillStyle = moon ? '#f2f0ff' : '#fffbe0'; circ(g, sx, sy, sr);
      if (moon) { g.fillStyle = 'rgba(160,160,200,.35)'; circ(g, sx - sr * 0.3, sy - sr * 0.2, sr * 0.22); circ(g, sx + sr * 0.35, sy + sr * 0.3, sr * 0.16); }
    }
  };

  // ── 구름 조각(테마 색) ──
  const cloudSprite = (th, k) => {
    const w = 120 * k, h = 50 * k, cv = canvas(w, h), g = cv.getContext('2d');
    const top = th.night ? '#6a78a8' : th.sky[0] === '#2a0f1c' ? '#6a3a3a' : '#ffffff', bot = th.night ? '#3a4878' : mix('#ffffff', th.sky[1], 0.45);
    const gr = g.createLinearGradient(0, h * 0.2, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot);
    g.fillStyle = gr;
    for (const [x, y, r] of [[0.22, 0.66, 0.2], [0.42, 0.48, 0.3], [0.64, 0.56, 0.24], [0.8, 0.7, 0.16], [0.5, 0.74, 0.22]]) circ(g, x * w, y * h, r * h * 1.3);
    g.fillRect(w * 0.2, h * 0.7, w * 0.62, h * 0.24);
    return cv;
  };

  // ── 먼 층 ──
  const FAR = {
    hills: (g, W, H, hz, th, k) => {
      ridge(g, W, hz - H * 0.05, H * 0.16, 3, mix(th.farC[0], th.sky[2], 0.45), hz + 4, 6 * k);
      ridge(g, W, hz + 2, H * 0.09, 9, th.farC[0], hz + 4, 6 * k);
      // 먼 나무 점들
      const r = rng(31); g.fillStyle = mix(th.farC[1], th.sky[2], 0.2);
      for (let i = 0; i < 18; i++) { const x = r() * W, y = hz - H * (0.015 + r() * 0.03); circ(g, x, y, (3 + r() * 3) * k); circ(g, x + 4 * k, y + k, (2.5 + r() * 2) * k); }
    },
    mountains: (g, W, H, hz, th, k) => {
      const r = rng(5);
      for (let layer = 0; layer < 2; layer++) {
        const col = layer ? th.farC[1] : mix(th.farC[0], th.sky[2], 0.35), pts = [0, hz + 4];
        let x = -20 * k;
        const peaks = [];
        while (x < W + 40 * k) {
          const pw = (40 + r() * 50) * k * (layer ? 0.8 : 1.2), ph = H * (layer ? 0.1 + r() * 0.08 : 0.16 + r() * 0.12);
          pts.push(x + pw / 2, hz - ph, x + pw, hz - ph * (0.25 + r() * 0.3));
          peaks.push([x + pw / 2, hz - ph, pw, ph]);
          x += pw * (0.7 + r() * 0.3);
        }
        pts.push(W, hz + 4);
        g.fillStyle = col; poly(g, pts);
        // 그늘진 비탈
        g.fillStyle = 'rgba(30,40,80,.12)';
        for (const [px, py, pw, ph] of peaks) poly(g, [px, py, px + pw * 0.5, py + ph * 0.75, px + pw * 0.1, py + ph]);
        if (th.snowcap && !layer) {
          g.fillStyle = 'rgba(255,255,255,.92)';
          for (const [px, py, pw, ph] of peaks) if (ph > H * 0.17) poly(g, [px, py, px + pw * 0.16, py + ph * 0.22, px + pw * 0.05, py + ph * 0.18, px - pw * 0.04, py + ph * 0.26, px - pw * 0.15, py + ph * 0.2]);
        }
      }
    },
    pines: (g, W, H, hz, th, k) => {
      for (let layer = 0; layer < 2; layer++) {
        const r = rng(11 + layer), col = layer ? th.farC[1] : mix(th.farC[0], th.sky[2], 0.4);
        g.fillStyle = col; g.fillRect(0, hz - H * (layer ? 0.02 : 0.05), W, H * 0.1);
        for (let x = -10 * k; x < W + 10 * k; x += (7 + r() * 6) * k) {
          const th2 = H * (layer ? 0.06 + r() * 0.05 : 0.09 + r() * 0.06), bw = th2 * 0.32, by = hz - H * (layer ? 0.015 : 0.045);
          poly(g, [x, by - th2, x + bw, by, x - bw, by]);
        }
      }
    },
    mesa: (g, W, H, hz, th, k) => {
      ridge(g, W, hz - H * 0.02, H * 0.06, 21, mix(th.farC[0], th.sky[2], 0.5), hz + 4, 8 * k);
      const r = rng(23);
      for (let i = 0; i < 4; i++) {
        const cx = (i + 0.2 + r() * 0.6) * W / 4, w = W * (0.16 + r() * 0.1), h = H * (0.1 + r() * 0.12), top = hz - h;
        g.fillStyle = i % 2 ? th.farC[0] : mix(th.farC[0], th.farC[1], 0.6);
        poly(g, [cx - w / 2, hz + 4, cx - w * 0.38, top, cx + w * 0.4, top, cx + w / 2, hz + 4]);
        g.fillStyle = 'rgba(120,40,20,.18)';
        for (let b = 1; b < 4; b++) g.fillRect(cx - w * (0.38 + b * 0.03), top + h * b / 4, w * (0.78 + b * 0.06), Math.max(1, h * 0.04));
        g.fillStyle = 'rgba(255,230,190,.3)'; g.fillRect(cx - w * 0.38, top, w * 0.78, Math.max(1, h * 0.05));
      }
    },
    sea: (g, W, H, hz, th, k) => {
      const top = hz - H * 0.07, gr = g.createLinearGradient(0, top, 0, hz + 4);
      gr.addColorStop(0, th.farC[0]); gr.addColorStop(1, th.farC[1]);
      g.fillStyle = gr; g.fillRect(0, top, W, hz + 4 - top);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, top, W, Math.max(1, k * 0.8));
      const r = rng(41);
      for (let i = 0; i < 26; i++) { const y = top + (hz - top) * r(); g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.35})`; g.fillRect(r() * W, y, (6 + r() * 14) * k * (0.5 + (y - top) / (hz - top)), Math.max(1, k * 0.7)); }
      // 먼 섬
      g.fillStyle = mix(th.farC[0], th.sky[2], 0.3); ell(g, W * 0.18, top, W * 0.09, H * 0.025);
      if (th.wreck) {   // 난파선 실루엣(먼 바다)
        const x = W * 0.76, y = top + H * 0.012;
        g.fillStyle = 'rgba(40,50,70,.55)';
        poly(g, [x - 22 * k, y - 4 * k, x + 18 * k, y - 8 * k, x + 14 * k, y + 2 * k, x - 18 * k, y + 2 * k]);
        g.fillRect(x - 2 * k, y - 30 * k, 2 * k, 24 * k); g.fillRect(x + 8 * k, y - 22 * k, 1.6 * k, 16 * k);
        poly(g, [x, y - 28 * k, x + 7 * k, y - 18 * k, x, y - 14 * k]);
      }
    },
    dunes: (g, W, H, hz, th, k) => {
      ridge(g, W, hz - H * 0.05, H * 0.08, 61, mix(th.farC[0], th.sky[2], 0.5), hz + 4, 8 * k);
      ridge(g, W, hz - H * 0.01, H * 0.07, 67, mix(th.farC[0], th.farC[1], 0.3), hz + 4, 8 * k);
      ridge(g, W, hz + 3, H * 0.05, 71, th.farC[1], hz + 4, 8 * k);
      // 피라미드 실루엣(작게)
      g.fillStyle = mix(th.farC[1], th.sky[2], 0.45); poly(g, [W * 0.2, hz - H * 0.13, W * 0.28, hz - H * 0.04, W * 0.12, hz - H * 0.04]);
    },
    volcano: (g, W, H, hz, th, k) => {
      const cx = W * 0.68, top = hz - H * 0.3, w = W * 0.5;
      g.fillStyle = th.farC[0]; poly(g, [cx - w / 2, hz + 4, cx - W * 0.06, top, cx + W * 0.06, top, cx + w / 2, hz + 4]);
      const gl = g.createRadialGradient(cx, top, 0, cx, top, W * 0.18); gl.addColorStop(0, 'rgba(255,150,60,.75)'); gl.addColorStop(1, 'rgba(255,90,40,0)');
      g.fillStyle = gl; g.fillRect(cx - W * 0.2, top - W * 0.2, W * 0.4, W * 0.4);
      g.strokeStyle = 'rgba(255,120,40,.85)'; g.lineWidth = 2.5 * k; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - W * 0.02, top + 2); g.quadraticCurveTo(cx - W * 0.05, top + H * 0.1, cx - W * 0.09, top + H * 0.2); g.stroke();
      g.beginPath(); g.moveTo(cx + W * 0.03, top + 2); g.quadraticCurveTo(cx + W * 0.04, top + H * 0.08, cx + W * 0.08, top + H * 0.15); g.stroke();
      g.fillStyle = 'rgba(40,20,30,.55)';
      for (let i = 0; i < 6; i++) circ(g, cx - W * 0.02 + i * W * 0.025, top - H * (0.04 + i * 0.035), (10 + i * 4) * k);
      ridge(g, W, hz + 2, H * 0.08, 81, th.farC[1], hz + 4, 6 * k);
    },
    castle: (g, W, H, hz, th, k) => {
      ridge(g, W, hz + 2, H * 0.06, 91, mix(th.farC[0], '#7fbf7a', 0.5), hz + 4, 8 * k);
      const col = th.farC[0], cx = W * 0.5, base = hz - H * 0.025, u = Math.min(W, H) / 100;
      g.fillStyle = col;
      g.fillRect(cx - 34 * u, base - 14 * u, 68 * u, 14 * u);
      for (let i = 0; i < 9; i++) g.fillRect(cx - 34 * u + i * 8 * u, base - 17 * u, 4 * u, 3 * u);
      const towers = [[-36, 26, 7], [36, 26, 7], [-16, 34, 8], [16, 34, 8], [0, 46, 10]];
      for (const [dx, h, tw] of towers) {
        const x = cx + dx * u;
        g.fillStyle = col; g.fillRect(x - tw / 2 * u, base - h * u, tw * u, h * u);
        g.fillStyle = mix('#e86a8a', th.sky[2], 0.35); poly(g, [x - tw * 0.65 * u, base - h * u, x, base - (h + tw * 1.4) * u, x + tw * 0.65 * u, base - h * u]);
        g.fillStyle = mix('#ffe08a', col, 0.3); g.fillRect(x - 1 * u, base - (h - 6) * u, 2 * u, 3 * u);
        g.strokeStyle = col; g.lineWidth = Math.max(1, 0.5 * u); g.beginPath(); g.moveTo(x, base - (h + tw * 1.4) * u); g.lineTo(x, base - (h + tw * 1.4 + 5) * u); g.stroke();
        g.fillStyle = '#e0485a'; poly(g, [x, base - (h + tw * 1.4 + 5) * u, x + 4 * u, base - (h + tw * 1.4 + 4) * u, x, base - (h + tw * 1.4 + 3) * u]);
      }
      g.fillStyle = mix(col, '#334', 0.25); g.beginPath(); g.arc(cx, base - 4 * u, 4 * u, Math.PI, 0); g.lineTo(cx + 4 * u, base); g.lineTo(cx - 4 * u, base); g.fill();
    },
    spire: (g, W, H, hz, th, k) => {
      // 구름 바다 위로 솟은 첨탑
      const cx = W * 0.5, u = Math.min(W, H) / 100;
      g.fillStyle = th.farC[0]; poly(g, [cx - 9 * u, hz, cx - 6 * u, hz - H * 0.36, cx, hz - H * 0.44, cx + 6 * u, hz - H * 0.36, cx + 9 * u, hz]);
      g.fillStyle = 'rgba(255,220,160,.8)';
      for (let i = 0; i < 6; i++) g.fillRect(cx - u, hz - H * (0.06 + i * 0.05), 2 * u, 2.4 * u);
      const gl = g.createRadialGradient(cx, hz - H * 0.44, 0, cx, hz - H * 0.44, 18 * u); gl.addColorStop(0, 'rgba(255,240,200,.9)'); gl.addColorStop(1, 'rgba(255,200,255,0)');
      g.fillStyle = gl; g.fillRect(cx - 18 * u, hz - H * 0.44 - 18 * u, 36 * u, 36 * u);
      for (let l = 0; l < 3; l++) {
        const r = rng(101 + l); g.fillStyle = mix('#ffffff', th.sky[1], 0.25 + l * 0.2);
        for (let x = -10 * k; x < W + 20 * k; x += (16 + r() * 20) * k) circ(g, x, hz - H * (0.03 - l * 0.015), (10 + r() * 12) * k);
      }
    },
    clocktower: (g, W, H, hz, th, k) => {
      const r = rng(111), u = Math.min(W, H) / 100;
      g.fillStyle = mix(th.farC[0], th.sky[2], 0.35);
      for (let x = 0; x < W; x += (10 + r() * 10) * k) { const h = H * (0.04 + r() * 0.06), w = (8 + r() * 10) * k; g.fillRect(x, hz - h, w, h + 4); poly(g, [x - k, hz - h, x + w / 2, hz - h - w * 0.5, x + w + k, hz - h]); }
      const cx = W * 0.5, base = hz, tw = 16 * u, th2 = H * 0.36;
      g.fillStyle = th.farC[1]; g.fillRect(cx - tw / 2, base - th2, tw, th2 + 4);
      poly(g, [cx - tw * 0.7, base - th2, cx, base - th2 - tw * 1.3, cx + tw * 0.7, base - th2]);
      g.fillStyle = '#f6ecd0'; circ(g, cx, base - th2 + tw * 0.75, tw * 0.38);
      g.strokeStyle = th.farC[1]; g.lineWidth = Math.max(1, u * 0.9); g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, base - th2 + tw * 0.75); g.lineTo(cx, base - th2 + tw * 0.5); g.moveTo(cx, base - th2 + tw * 0.75); g.lineTo(cx + tw * 0.2, base - th2 + tw * 0.85); g.stroke();
      g.fillStyle = 'rgba(255,220,150,.75)';
      for (let i = 0; i < 4; i++) g.fillRect(cx - 1.2 * u, base - th2 * (0.25 + i * 0.15), 2.4 * u, 3.4 * u);
    },
    icecliff: (g, W, H, hz, th, k) => {
      const r = rng(121);
      for (let layer = 0; layer < 2; layer++) {
        const col = layer ? th.farC[1] : mix(th.farC[0], th.sky[2], 0.3);
        let x = -10 * k;
        while (x < W + 20 * k) {
          const w = (30 + r() * 40) * k, h = H * (layer ? 0.08 + r() * 0.08 : 0.15 + r() * 0.12), base = hz + 4;
          const pts = [x, base, x + w * 0.1, base - h * 0.7, x + w * 0.35, base - h, x + w * 0.7, base - h * 0.85, x + w, base - h * 0.4, x + w * 1.05, base];
          g.fillStyle = col; poly(g, pts);
          g.fillStyle = 'rgba(255,255,255,.65)'; poly(g, [x + w * 0.1, base - h * 0.7, x + w * 0.35, base - h, x + w * 0.7, base - h * 0.85, x + w * 0.62, base - h * 0.78, x + w * 0.35, base - h * 0.9, x + w * 0.15, base - h * 0.62]);
          g.fillStyle = 'rgba(60,110,170,.15)'; poly(g, [x + w * 0.35, base - h, x + w * 0.5, base, x + w * 0.25, base]);
          x += w * 0.85;
        }
      }
    },
    cave: (g, W, H, hz, th, k) => {
      // 뒤 벽 능선 + 천장 종유석
      ridge(g, W, hz - H * 0.04, H * 0.14, 131, mix(th.farC[0], th.sky[2], 0.3), hz + 4, 6 * k);
      ridge(g, W, hz + 2, H * 0.07, 137, th.farC[0], hz + 4, 6 * k);
      const r = rng(139); g.fillStyle = th.farC[1];
      g.fillRect(0, 0, W, H * 0.05);
      for (let x = -5 * k; x < W + 10 * k; x += (8 + r() * 14) * k) { const w = (6 + r() * 12) * k, h = H * (0.05 + r() * (r() < 0.25 ? 0.18 : 0.08)); poly(g, [x, 0, x + w, 0, x + w * 0.5, h]); }
      // 먼 빛 틈
      const gl = g.createRadialGradient(W * 0.5, hz - H * 0.08, 0, W * 0.5, hz - H * 0.08, W * 0.4);
      gl.addColorStop(0, rgba(th.mid === 'glowshroom' ? '#46e0c8' : '#b48cff', 0.22)); gl.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gl; g.fillRect(0, 0, W, hz + 4);
    },
    hall: (g, W, H, hz, th, k) => {
      const u = Math.min(W, H) / 100;
      g.fillStyle = th.farC[1]; g.fillRect(0, 0, W, hz + 4);
      // 아치 창 + 기둥
      const n = Math.max(3, Math.round(W / (34 * u)));
      for (let i = 0; i < n; i++) {
        const cx = (i + 0.5) * W / n, ww = W / n * 0.42, top = hz * 0.28, bot = hz - H * 0.06;
        const gl = g.createLinearGradient(0, top, 0, bot); gl.addColorStop(0, 'rgba(180,140,255,.55)'); gl.addColorStop(1, 'rgba(90,60,150,.25)');
        g.fillStyle = gl; g.beginPath(); g.moveTo(cx - ww / 2, bot); g.lineTo(cx - ww / 2, top + ww / 2); g.arc(cx, top + ww / 2, ww / 2, Math.PI, 0); g.lineTo(cx + ww / 2, bot); g.fill();
        g.fillStyle = th.farC[0]; g.fillRect(cx - 0.6 * u, top, 1.2 * u, bot - top); g.fillRect(cx - ww / 2, top + (bot - top) * 0.55, ww, 1.2 * u);
        g.fillStyle = mix(th.farC[0], '#000000', 0.15); g.fillRect(i * W / n - 2.5 * u, 0, 5 * u, hz + 4);
      }
      // 가운데 파이프 오르간
      const cx = W * 0.5, pw = 3.4 * u;
      for (let i = -5; i <= 5; i++) {
        const h = H * (0.12 + (5 - Math.abs(i)) * 0.022), x = cx + i * pw * 1.15;
        const gr = g.createLinearGradient(x - pw / 2, 0, x + pw / 2, 0); gr.addColorStop(0, '#8a7a9a'); gr.addColorStop(0.4, '#e8e0f0'); gr.addColorStop(1, '#6a5a7a');
        g.fillStyle = gr; g.fillRect(x - pw / 2, hz - h, pw, h);
        g.fillStyle = '#2a1e3a'; ell(g, x, hz - h + pw * 0.9, pw * 0.3, pw * 0.18);
      }
      g.fillStyle = mix(th.farC[0], '#000000', 0.3); g.fillRect(0, hz - H * 0.02, W, H * 0.06);
    },
    tents: (g, W, H, hz, th, k) => {
      const r = rng(151);
      ridge(g, W, hz - H * 0.06, H * 0.1, 153, mix(th.farC[1], th.sky[2], 0.25), hz + 4, 8 * k);
      for (let x = -10 * k; x < W; x += (22 + r() * 16) * k) {
        const w = (18 + r() * 14) * k, h = H * (0.06 + r() * 0.05);
        g.fillStyle = th.farC[r() < 0.5 ? 0 : 1]; poly(g, [x, hz + 4, x + w / 2, hz - h, x + w, hz + 4]);
        g.fillStyle = 'rgba(255,180,90,.35)'; poly(g, [x + w * 0.42, hz + 4, x + w / 2, hz - h * 0.4, x + w * 0.58, hz + 4]);
      }
      // 등불 줄
      g.strokeStyle = 'rgba(30,10,20,.6)'; g.lineWidth = Math.max(1, k * 0.6);
      g.beginPath(); for (let x = 0; x <= W; x += 4 * k) g.lineTo(x, hz - H * 0.16 + Math.abs(Math.sin(x / (W / 3) * Math.PI)) * H * 0.04); g.stroke();
      for (let x = W / 14; x < W; x += W / 7) {
        const y = hz - H * 0.16 + Math.abs(Math.sin(x / (W / 3) * Math.PI)) * H * 0.04 + 3 * k;
        const gl = g.createRadialGradient(x, y, 0, x, y, 9 * k); gl.addColorStop(0, 'rgba(255,200,90,.9)'); gl.addColorStop(1, 'rgba(255,120,60,0)');
        g.fillStyle = gl; g.fillRect(x - 9 * k, y - 9 * k, 18 * k, 18 * k);
        g.fillStyle = '#ffd27a'; circ(g, x, y, 2 * k);
      }
    },
    junk: (g, W, H, hz, th, k) => {
      ridge(g, W, hz - H * 0.07, H * 0.16, 161, mix(th.farC[0], th.sky[2], 0.4), hz + 4, 10 * k);
      ridge(g, W, hz, H * 0.08, 163, th.farC[1], hz + 4, 5 * k);
      const r = rng(167), col = mix(th.farC[1], th.sky[2], 0.15);
      g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 2 * k;
      for (let i = 0; i < 7; i++) {
        const x = r() * W, y = hz - H * (0.06 + r() * 0.08), rr = (6 + r() * 8) * k;
        if (i % 2) { circ(g, x, y, rr); for (let t = 0; t < 8; t++) { const a = t * Math.PI / 4; g.fillRect(x + Math.cos(a) * rr - k * 1.5, y + Math.sin(a) * rr - k * 1.5, 3 * k, 3 * k); } }
        else { g.beginPath(); g.moveTo(x, y + rr); g.lineTo(x + rr * (r() - 0.5) * 2, y - rr * 1.6); g.stroke(); }
      }
    },
    skyline: (g, W, H, hz, th, k) => {
      // 무너진 지붕 · 굴뚝
      const r = rng(171);
      g.fillStyle = mix(th.farC[0], th.sky[2], 0.35);
      for (let x = -5 * k; x < W; x += (14 + r() * 12) * k) { const h = H * (0.05 + r() * 0.09), w = (12 + r() * 14) * k; poly(g, [x, hz + 4, x, hz - h, x + w * 0.4, hz - h - w * 0.25 * r(), x + w, hz - h * (0.6 + r() * 0.4), x + w, hz + 4]); }
      g.fillStyle = th.farC[1];
      for (let i = 0; i < 3; i++) { const x = W * (0.15 + i * 0.33 + r() * 0.1), h = H * (0.12 + r() * 0.08); g.fillRect(x, hz - h, 5 * k, h); }
      g.fillStyle = 'rgba(120,110,100,.3)';
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) circ(g, W * (0.15 + i * 0.33) + j * 4 * k + 3 * k, hz - H * (0.22 + j * 0.03), (4 + j * 2) * k);
      ridge(g, W, hz + 2, H * 0.04, 173, th.farC[1], hz + 4, 6 * k);
    },
    deadtrees: (g, W, H, hz, th, k) => {
      ridge(g, W, hz, H * 0.06, 181, mix(th.farC[1], th.sky[2], 0.3), hz + 4, 8 * k);
      const r = rng(183);
      g.strokeStyle = mix(th.farC[1], th.sky[2], 0.35); g.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const x = r() * W, h = H * (0.1 + r() * 0.1), b = hz - H * 0.02;
        g.lineWidth = 2.5 * k; g.beginPath(); g.moveTo(x, b); g.lineTo(x + (r() - 0.5) * 6 * k, b - h); g.stroke();
        g.lineWidth = 1.4 * k;
        for (let j = 0; j < 3; j++) { const y = b - h * (0.45 + j * 0.18), s = j % 2 ? 1 : -1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * h * 0.25, y - h * 0.15); g.stroke(); }
      }
      // 안개 띠
      const gr = g.createLinearGradient(0, hz - H * 0.08, 0, hz + 4); gr.addColorStop(0, 'rgba(230,245,225,0)'); gr.addColorStop(1, 'rgba(230,245,225,.6)');
      g.fillStyle = gr; g.fillRect(0, hz - H * 0.08, W, H * 0.08 + 4);
    },
  };

  // ── 중간 층 소품(지평선 위, 가운데는 비운다) ── d = 원근 배율, x · y = 밑동
  const MID = {
    bush: (g, x, y, s, C) => {
      g.fillStyle = C[0]; circ(g, x - 8 * s, y - 6 * s, 8 * s); circ(g, x + 7 * s, y - 6 * s, 7 * s); circ(g, x, y - 10 * s, 9 * s); g.fillRect(x - 14 * s, y - 6 * s, 27 * s, 6 * s);
      g.fillStyle = C[1]; circ(g, x - 3 * s, y - 13 * s, 5 * s); circ(g, x - 10 * s, y - 9 * s, 3.5 * s);
    },
    spike: (g, x, y, s, C) => {
      for (const [dx, h, w, c] of [[0, 30, 6, 0], [-9, 18, 5, 1], [8, 14, 4.5, 1]]) {
        g.fillStyle = C[c]; poly(g, [x + (dx - w) * s, y, x + (dx - w * 0.2) * s, y - h * s, x + (dx + w * 0.2) * s, y - h * s, x + (dx + w) * s, y]);
        g.fillStyle = 'rgba(255,255,255,.1)'; poly(g, [x + (dx - w) * s, y, x + (dx - w * 0.2) * s, y - h * s, x + dx * s, y - h * s, x + (dx - w * 0.3) * s, y]);
      }
    },
    roundtree: (g, x, y, s, C) => {
      g.fillStyle = C[2]; g.fillRect(x - 2.5 * s, y - 22 * s, 5 * s, 22 * s);
      g.fillStyle = C[0]; circ(g, x, y - 30 * s, 13 * s); circ(g, x - 10 * s, y - 24 * s, 10 * s); circ(g, x + 10 * s, y - 24 * s, 10 * s);
      g.fillStyle = C[1]; circ(g, x - 3 * s, y - 33 * s, 9 * s); circ(g, x - 11 * s, y - 26 * s, 6 * s);
      g.fillStyle = 'rgba(255,255,255,.22)'; circ(g, x - 5 * s, y - 37 * s, 4 * s);
    },
    bigtree: (g, x, y, s, C) => {
      g.fillStyle = C[2]; poly(g, [x - 4 * s, y, x - 2.5 * s, y - 40 * s, x + 2.5 * s, y - 40 * s, x + 4.5 * s, y]);
      g.fillStyle = C[0]; for (const [dx, dy, r] of [[0, -52, 17], [-14, -42, 13], [14, -42, 13], [-8, -62, 11], [9, -60, 12]]) circ(g, x + dx * s, y + dy * s, r * s);
      g.fillStyle = C[1]; for (const [dx, dy, r] of [[-4, -58, 10], [-14, -46, 7], [8, -64, 6]]) circ(g, x + dx * s, y + dy * s, r * s);
    },
    pine: (g, x, y, s, C, snow) => {
      g.fillStyle = C[2]; g.fillRect(x - 2 * s, y - 8 * s, 4 * s, 8 * s);
      for (let i = 0; i < 3; i++) {
        const w = (15 - i * 3.5) * s, by = y - (6 + i * 11) * s, ty = by - 18 * s;
        g.fillStyle = i % 2 ? C[1] : C[0]; poly(g, [x, ty, x + w, by, x - w, by]);
        if (snow) { g.fillStyle = 'rgba(255,255,255,.95)'; poly(g, [x, ty, x + w * 0.45, ty + 8 * s, x + w * 0.1, ty + 6 * s, x - w * 0.2, ty + 8.5 * s, x - w * 0.45, ty + 8 * s]); }
      }
    },
    snowpine: (g, x, y, s, C) => MID.pine(g, x, y, s, C, true),
    rock: (g, x, y, s, C) => {
      g.fillStyle = C[0]; poly(g, [x - 14 * s, y, x - 11 * s, y - 10 * s, x - 3 * s, y - 16 * s, x + 8 * s, y - 13 * s, x + 14 * s, y]);
      g.fillStyle = C[1]; poly(g, [x - 11 * s, y - 10 * s, x - 3 * s, y - 16 * s, x + 2 * s, y - 9 * s, x - 6 * s, y - 6 * s]);
      if (C[2]) { g.fillStyle = C[2]; ell(g, x - 2 * s, y - 1 * s, 12 * s, 2.5 * s); }
    },
    crystal: (g, x, y, s, C) => {
      const gl = g.createRadialGradient(x, y - 12 * s, 0, x, y - 12 * s, 28 * s); gl.addColorStop(0, rgba(C[0], 0.35)); gl.addColorStop(1, rgba(C[0], 0));
      g.fillStyle = gl; g.fillRect(x - 28 * s, y - 40 * s, 56 * s, 56 * s);
      for (const [dx, h, w, a, c] of [[-7, 18, 4, -0.3, 1], [0, 28, 5.5, 0, 0], [7, 16, 4, 0.35, 0], [12, 9, 3, 0.6, 1]]) {
        g.save(); g.translate(x + dx * s, y); g.rotate(a);
        g.fillStyle = C[c]; poly(g, [-w * s, 0, -w * s, -h * s * 0.75, 0, -h * s, w * s, -h * s * 0.75, w * s, 0]);
        g.fillStyle = 'rgba(255,255,255,.45)'; poly(g, [-w * s, -h * s * 0.75, 0, -h * s, 0, 0, -w * s, 0]);
        g.restore();
      }
      g.fillStyle = C[2] || '#333'; ell(g, x + 2 * s, y, 15 * s, 3 * s);
    },
    glowshroom: (g, x, y, s, C) => {
      for (const [dx, h, r, c] of [[0, 22, 11, 0], [-11, 13, 7, 1], [9, 10, 6, 0]]) {
        const cx = x + dx * s, cy = y - h * s;
        const gl = g.createRadialGradient(cx, cy, 0, cx, cy, r * s * 2.4); gl.addColorStop(0, rgba(C[c], 0.4)); gl.addColorStop(1, rgba(C[c], 0));
        g.fillStyle = gl; g.fillRect(cx - r * s * 2.4, cy - r * s * 2.4, r * s * 4.8, r * s * 4.8);
        g.fillStyle = C[2]; g.fillRect(cx - r * 0.2 * s, cy, r * 0.4 * s, h * s);
        g.fillStyle = C[c]; g.beginPath(); g.ellipse(cx, cy, r * s, r * 0.6 * s, 0, Math.PI, 0); g.fill();
        g.fillStyle = 'rgba(255,255,255,.6)'; circ(g, cx - r * 0.35 * s, cy - r * 0.28 * s, r * 0.15 * s);
      }
    },
    mushroom: (g, x, y, s, C) => {
      g.fillStyle = C[2]; poly(g, [x - 4 * s, y, x - 3 * s, y - 26 * s, x + 3 * s, y - 26 * s, x + 5 * s, y]);
      g.fillStyle = C[0]; g.beginPath(); g.ellipse(x, y - 26 * s, 20 * s, 13 * s, 0, Math.PI, 0); g.fill();
      g.fillStyle = 'rgba(0,0,0,.15)'; ell(g, x, y - 26 * s, 20 * s, 2.5 * s);
      g.fillStyle = 'rgba(255,255,255,.85)'; for (const [dx, dy, r] of [[-9, -32, 3], [3, -36, 3.5], [11, -30, 2.4], [-2, -29, 2]]) circ(g, x + dx * s, y + dy * s, r * s);
      g.fillStyle = C[1]; g.fillRect(x + 15 * s, y - 10 * s, 2 * s, 10 * s); g.beginPath(); g.ellipse(x + 16 * s, y - 10 * s, 7 * s, 5 * s, 0, Math.PI, 0); g.fill();
    },
    palm: (g, x, y, s, C) => {
      g.strokeStyle = C[2]; g.lineWidth = 4 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4 * s, y - 24 * s, x + 10 * s, y - 44 * s); g.stroke();
      const tx = x + 10 * s, ty = y - 44 * s;
      for (const [a, l, c] of [[-2.6, 22, 0], [-1.9, 18, 1], [-0.5, 22, 0], [-1.2, 20, 1], [0.2, 18, 1], [-3.1, 16, 1]]) {
        g.fillStyle = C[c]; g.beginPath(); g.moveTo(tx, ty);
        g.quadraticCurveTo(tx + Math.cos(a - 0.3) * l * s, ty + Math.sin(a - 0.3) * l * s, tx + Math.cos(a) * l * s, ty + Math.sin(a) * l * s + 6 * s);
        g.quadraticCurveTo(tx + Math.cos(a + 0.2) * l * 0.6 * s, ty + Math.sin(a + 0.2) * l * 0.6 * s, tx, ty); g.fill();
      }
      g.fillStyle = '#6a4a2a'; circ(g, tx - 2 * s, ty + 3 * s, 2.4 * s); circ(g, tx + 2 * s, ty + 3.5 * s, 2.2 * s);
    },
    pillar: (g, x, y, s, C) => {
      const h = 34 * s, w = 7 * s;
      g.fillStyle = C[1]; g.fillRect(x - w - 2 * s, y - 4 * s, (w + 2 * s) * 2, 4 * s);
      g.fillStyle = C[0]; poly(g, [x - w, y - 4 * s, x - w, y - h, x - w * 0.3, y - h - 4 * s, x + w * 0.4, y - h + 2 * s, x + w, y - h - 2 * s, x + w, y - 4 * s]);
      g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = -1; i <= 1; i++) g.fillRect(x + i * w * 0.55 - 0.6 * s, y - h, 1.2 * s, h - 4 * s);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x - w, y - h, w * 0.4, h - 4 * s);
      g.fillStyle = C[2]; poly(g, [x + 10 * s, y, x + 12 * s, y - 6 * s, x + 20 * s, y - 7 * s, x + 22 * s, y]);
    },
    gear: (g, x, y, s, C) => {
      const r = 15 * s, cy = y - r * 0.55;
      g.fillStyle = C[0];
      for (let t = 0; t < 10; t++) { g.save(); g.translate(x, cy); g.rotate(t * Math.PI / 5 + 0.2); g.fillRect(-2.6 * s, -r - 3.5 * s, 5.2 * s, 5 * s); g.restore(); }
      circ(g, x, cy, r);
      g.fillStyle = C[1]; circ(g, x, cy, r * 0.7);
      g.fillStyle = C[2]; circ(g, x, cy, r * 0.25);
      g.fillStyle = C[2]; ell(g, x, y, r * 1.2, 3 * s);
    },
    cactus: (g, x, y, s, C) => {
      g.fillStyle = C[0];
      const arm = (ax, ay, dir, h) => { g.beginPath(); g.roundRect ? g.roundRect(ax + (dir > 0 ? 0 : -9 * s), ay, 9 * s, 4.5 * s, 2 * s) : g.rect(ax, ay, 9 * s, 4.5 * s); g.fill(); g.beginPath(); g.roundRect ? g.roundRect(ax + dir * 7 * s - 2.2 * s, ay - h, 4.5 * s, h + 4 * s, 2.2 * s) : g.rect(ax, ay - h, 4.5 * s, h); g.fill(); };
      g.beginPath(); g.roundRect ? g.roundRect(x - 3.5 * s, y - 34 * s, 7 * s, 34 * s, 3.5 * s) : g.rect(x - 3.5 * s, y - 34 * s, 7 * s, 34 * s); g.fill();
      arm(x, y - 18 * s, 1, 10 * s); arm(x, y - 13 * s, -1, 7 * s);
      g.fillStyle = C[1]; g.fillRect(x - 1.5 * s, y - 32 * s, 1.4 * s, 30 * s);
      g.fillStyle = 'rgba(120,90,50,.25)'; ell(g, x, y, 10 * s, 2.5 * s);
    },
    basalt: (g, x, y, s, C) => {
      for (const [dx, h, w] of [[-8, 22, 6], [0, 34, 7], [8, 18, 6], [14, 10, 5]]) {
        g.fillStyle = C[0]; poly(g, [x + (dx - w / 2) * s, y, x + (dx - w / 2) * s, y - h * s, x + dx * s, y - (h + 3) * s, x + (dx + w / 2) * s, y - h * s, x + (dx + w / 2) * s, y]);
        g.fillStyle = rgba(C[1], 0.7); g.fillRect(x + (dx + w / 2) * s - 1.2 * s, y - h * s, 1.2 * s, h * s);
      }
    },
    web: (g, x, y, s, C) => {
      g.fillStyle = C[0]; poly(g, [x - 22 * s, y, x - 19 * s, y - 40 * s, x - 14 * s, y - 44 * s, x - 11 * s, y]);
      poly(g, [x + 11 * s, y, x + 14 * s, y - 32 * s, x + 19 * s, y - 34 * s, x + 22 * s, y]);
      g.fillStyle = C[1]; poly(g, [x - 19 * s, y - 40 * s, x - 14 * s, y - 44 * s, x - 15 * s, y - 10 * s]);
      g.strokeStyle = rgba(C[2], 0.75); g.lineWidth = Math.max(0.6, 0.7 * s);
      const cx = x, cy = y - 24 * s, R = 12 * s;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke(); }
      for (let rr = 4; rr <= 12; rr += 4) { g.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 4; g.lineTo(cx + Math.cos(a) * rr * s, cy + Math.sin(a) * rr * s); } g.stroke(); }
      g.beginPath(); g.moveTo(x - 14 * s, y - 40 * s); g.lineTo(cx, cy - R); g.moveTo(x + 14 * s, y - 30 * s); g.lineTo(cx + R, cy); g.stroke();
    },
    tomb: (g, x, y, s, C) => {
      g.fillStyle = C[1]; g.beginPath(); g.moveTo(x - 7 * s, y); g.lineTo(x - 7 * s, y - 16 * s); g.arc(x, y - 16 * s, 7 * s, Math.PI, 0); g.lineTo(x + 7 * s, y); g.fill();
      g.fillStyle = C[0]; g.fillRect(x - 1 * s, y - 20 * s, 2 * s, 10 * s); g.fillRect(x - 4 * s, y - 17 * s, 8 * s, 2 * s);
      g.fillStyle = C[2]; ell(g, x, y, 10 * s, 2.4 * s);
      // 촛대
      g.fillStyle = '#8a7a6a'; g.fillRect(x + 12 * s, y - 14 * s, 1.6 * s, 14 * s); g.fillStyle = '#f4eadc'; g.fillRect(x + 11.2 * s, y - 19 * s, 3.2 * s, 5 * s);
      const gl = g.createRadialGradient(x + 12.8 * s, y - 21 * s, 0, x + 12.8 * s, y - 21 * s, 8 * s); gl.addColorStop(0, 'rgba(200,240,255,.9)'); gl.addColorStop(1, 'rgba(160,200,255,0)');
      g.fillStyle = gl; g.fillRect(x + 4 * s, y - 30 * s, 18 * s, 18 * s);
    },
    lantern: (g, x, y, s, C) => {
      g.fillStyle = C[0]; g.fillRect(x - 1.4 * s, y - 36 * s, 2.8 * s, 36 * s); g.fillRect(x - 1 * s, y - 36 * s, 9 * s, 2 * s);
      const lx = x + 7 * s, ly = y - 30 * s;
      const gl = g.createRadialGradient(lx, ly, 0, lx, ly, 16 * s); gl.addColorStop(0, rgba(C[1], 0.7)); gl.addColorStop(1, rgba(C[1], 0));
      g.fillStyle = gl; g.fillRect(lx - 16 * s, ly - 16 * s, 32 * s, 32 * s);
      g.fillStyle = C[2]; ell(g, lx, ly, 4 * s, 5 * s); g.fillStyle = C[1]; ell(g, lx, ly, 2.4 * s, 3.4 * s);
      // 좌판
      g.fillStyle = C[2]; g.fillRect(x - 18 * s, y - 12 * s, 14 * s, 12 * s);
      g.fillStyle = '#e8b04a'; poly(g, [x - 20 * s, y - 12 * s, x - 2 * s, y - 12 * s, x - 5 * s, y - 18 * s, x - 17 * s, y - 18 * s]);
    },
    banner: (g, x, y, s, C) => {
      g.fillStyle = C[0]; ell(g, x - 10 * s, y - 5 * s, 10 * s, 7 * s); ell(g, x + 9 * s, y - 4 * s, 9 * s, 6 * s);
      g.fillStyle = C[1]; ell(g, x - 12 * s, y - 7 * s, 5 * s, 3 * s);
      g.fillStyle = '#8a7a6a'; g.fillRect(x - 1 * s, y - 44 * s, 2 * s, 40 * s);
      g.fillStyle = C[2]; poly(g, [x + 1 * s, y - 44 * s, x + 15 * s, y - 40 * s, x + 1 * s, y - 34 * s]);
      g.fillStyle = '#ffd24a'; circ(g, x, y - 45 * s, 1.8 * s);
    },
  };

  // ── 땅 ── (y0 = 지평선, 원근: 위로 갈수록 작고 흐리게)
  const persp = (y, hz, H) => 0.25 + 0.75 * (y - hz) / (H - hz);
  const GROUND = {
    grass: (g, W, H, hz, th, k, r) => {
      for (let i = 0; i < 70; i++) { const y = hz + (H - hz) * Math.pow(r(), 0.8), p = persp(y, hz, H); g.fillStyle = rgba(i % 3 ? th.gC[2] : '#ffffff', i % 3 ? 0.22 : 0.08); ell(g, r() * W, y, (18 + r() * 30) * k * p, (4 + r() * 6) * k * p); }
      tufts(g, W, H, hz, k, r, mix(th.gC[2], '#000000', 0.12), 90);
      for (let i = 0; i < 26; i++) { const y = hz + (H - hz) * r(), p = persp(y, hz, H); g.fillStyle = ['#ffffff', '#ffe25a', '#ff9ac8'][i % 3]; circ(g, r() * W, y, 1.6 * k * p); }
    },
    path: (g, W, H, hz, th, k, r) => {
      GROUND.grass(g, W, H, hz, th, k, r);
      // 원근으로 넓어지는 흙길(가로)
      const top = hz + (H - hz) * 0.22, gr = g.createLinearGradient(0, top, 0, H);
      gr.addColorStop(0, th.pathC[0]); gr.addColorStop(1, th.pathC[1]);
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, top + (H - hz) * 0.06);
      g.bezierCurveTo(W * 0.3, top - (H - hz) * 0.04, W * 0.7, top + (H - hz) * 0.08, W, top);
      g.lineTo(W, H - (H - hz) * 0.12); g.bezierCurveTo(W * 0.65, H - (H - hz) * 0.02, W * 0.35, H - (H - hz) * 0.18, 0, H - (H - hz) * 0.06); g.closePath(); g.fill();
      pebbles(g, W, H, top, k, r, 'rgba(90,60,30,.25)', 40);
    },
    dirt: (g, W, H, hz, th, k, r) => {
      for (let i = 0; i < 50; i++) { const y = hz + (H - hz) * r(), p = persp(y, hz, H); g.fillStyle = rgba(i % 2 ? th.gC[2] : '#ffffff', i % 2 ? 0.25 : 0.1); ell(g, r() * W, y, (16 + r() * 26) * k * p, (3 + r() * 5) * k * p); }
      pebbles(g, W, H, hz, k, r, rgba(th.gC[2], 0.7), 70);
      tufts(g, W, H, hz, k, r, 'rgba(90,120,60,.5)', 24);
    },
    sand: (g, W, H, hz, th, k, r) => {
      g.strokeStyle = rgba(th.gC[2], 0.55); g.lineCap = 'round';
      for (let i = 0; i < 40; i++) { const y = hz + (H - hz) * Math.pow(r(), 0.9), p = persp(y, hz, H), x = r() * W, w = (20 + r() * 40) * k * p; g.lineWidth = 1.4 * k * p; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - 4 * k * p, x + w, y); g.stroke(); }
      for (let i = 0; i < 30; i++) { const y = hz + (H - hz) * r(), p = persp(y, hz, H); g.fillStyle = 'rgba(255,255,255,.35)'; circ(g, r() * W, y, 1.2 * k * p); }
    },
    wet: (g, W, H, hz, th, k, r) => {
      GROUND.sand(g, W, H, hz, th, k, r);
      for (let i = 0; i < 14; i++) {
        const y = hz + (H - hz) * (0.1 + r() * 0.9), p = persp(y, hz, H), x = r() * W, rx = (20 + r() * 34) * k * p, ry = (3 + r() * 4) * k * p;
        g.fillStyle = 'rgba(120,190,230,.45)'; ell(g, x, y, rx, ry);
        g.fillStyle = 'rgba(255,255,255,.5)'; ell(g, x - rx * 0.3, y - ry * 0.3, rx * 0.4, ry * 0.25);
      }
    },
    snow: (g, W, H, hz, th, k, r) => {
      for (let i = 0; i < 40; i++) { const y = hz + (H - hz) * r(), p = persp(y, hz, H); g.fillStyle = rgba(i % 2 ? th.gC[2] : '#ffffff', i % 2 ? 0.35 : 0.6); ell(g, r() * W, y, (20 + r() * 34) * k * p, (3 + r() * 5) * k * p); }
      for (let i = 0; i < 40; i++) { const y = hz + (H - hz) * r(), p = persp(y, hz, H); g.fillStyle = 'rgba(160,200,240,.6)'; circ(g, r() * W, y, 1 * k * p); }
    },
    rock: (g, W, H, hz, th, k, r) => {
      for (let i = 0; i < 50; i++) { const y = hz + (H - hz) * r(), p = persp(y, hz, H); g.fillStyle = rgba(i % 2 ? th.gC[2] : '#ffffff', i % 2 ? 0.35 : 0.06); ell(g, r() * W, y, (14 + r() * 26) * k * p, (3 + r() * 5) * k * p); }
      cracks(g, W, H, hz, k, r, 'rgba(0,0,0,.25)', 10);
      pebbles(g, W, H, hz, k, r, rgba(th.gC[2], 0.9), 50);
      for (let i = 0; i < 5; i++) { const y = hz + (H - hz) * (0.2 + r() * 0.8), p = persp(y, hz, H); g.fillStyle = rgba(th.midC ? th.midC[0] : '#88aaff', 0.18); ell(g, r() * W, y, 24 * k * p, 4 * k * p); }
    },
    lava: (g, W, H, hz, th, k, r) => {
      GROUND.rock(g, W, H, hz, th, k, r);
      g.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        let x = r() * W, y = hz + (H - hz) * (0.1 + r() * 0.85); const p = persp(y, hz, H);
        g.strokeStyle = 'rgba(255,110,40,.85)'; g.lineWidth = 2.2 * k * p; g.shadowColor = '#ff6a2a'; g.shadowBlur = 6 * k;
        g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r() - 0.3) * 24 * k * p; y += (r() - 0.5) * 6 * k * p; g.lineTo(x, y); } g.stroke();
      }
      g.shadowBlur = 0;
    },
    stone: (g, W, H, hz, th, k, r) => {
      // 원근 바닥돌: 가로줄은 아래로 갈수록 넓게, 세로줄은 소실점으로
      const vx = W / 2, vy = hz - (H - hz) * 0.9, rows = 9;
      g.strokeStyle = rgba(th.gC[2], 0.7); g.lineWidth = Math.max(1, 1.1 * k);
      let prev = hz;
      for (let i = 1; i <= rows; i++) {
        const y = hz + (H - hz) * Math.pow(i / rows, 1.6);
        g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
        // 줄마다 엇갈린 세로 이음매
        const n = 10, off = i % 2 ? 0.5 : 0;
        for (let j = -n; j <= n; j++) {
          const bx = vx + (j + off) * W * 0.16, x1 = vx + (bx - vx) * (prev - vy) / (H - vy), x2 = vx + (bx - vx) * (y - vy) / (H - vy);
          g.beginPath(); g.moveTo(x1, prev); g.lineTo(x2, y); g.stroke();
        }
        // 몇 장은 색이 다르게
        for (let j = 0; j < 3; j++) { const p = persp(y, hz, H); g.fillStyle = rgba(r() < 0.5 ? '#ffffff' : th.gC[2], 0.12); ell(g, r() * W, (prev + y) / 2, 14 * k * p, (y - prev) * 0.35); }
        prev = y;
      }
      cracks(g, W, H, hz, k, r, 'rgba(0,0,0,.18)', 6);
      tufts(g, W, H, hz, k, r, 'rgba(80,130,60,.45)', 14);
    },
    swamp: (g, W, H, hz, th, k, r) => {
      GROUND.grass(g, W, H, hz, th, k, r);
      for (let i = 0; i < 9; i++) {
        const y = hz + (H - hz) * (0.08 + r() * 0.9), p = persp(y, hz, H), x = r() * W, rx = (26 + r() * 30) * k * p, ry = (4 + r() * 4) * k * p;
        g.fillStyle = 'rgba(60,90,70,.7)'; ell(g, x, y, rx, ry);
        g.fillStyle = 'rgba(180,220,200,.3)'; ell(g, x - rx * 0.25, y - ry * 0.25, rx * 0.45, ry * 0.3);
        g.fillStyle = '#5fae5a'; ell(g, x + rx * 0.4, y, 4 * k * p, 1.8 * k * p);
      }
    },
  };
  function tufts(g, W, H, hz, k, r, col, n) {
    g.strokeStyle = col; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const y = hz + (H - hz) * Math.pow(r(), 0.7), p = persp(y, hz, H), x = r() * W, l = (4 + r() * 4) * k * p;
      g.lineWidth = 1.3 * k * p; g.beginPath();
      g.moveTo(x - l * 0.5, y - l); g.lineTo(x, y); g.lineTo(x + l * 0.5, y - l); g.moveTo(x, y); g.lineTo(x + l * 0.05, y - l * 1.2); g.stroke();
    }
  }
  function pebbles(g, W, H, hz, k, r, col, n) {
    g.fillStyle = col;
    for (let i = 0; i < n; i++) { const y = hz + (H - hz) * r(), p = persp(y, hz, H); ell(g, r() * W, y, (1.5 + r() * 2.5) * k * p, (1 + r() * 1.4) * k * p); }
  }
  function cracks(g, W, H, hz, k, r, col, n) {
    g.strokeStyle = col; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      let x = r() * W, y = hz + (H - hz) * (0.1 + r() * 0.9); const p = persp(y, hz, H);
      g.lineWidth = 1.1 * k * p; g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 3; j++) { x += (r() - 0.5) * 22 * k * p; y += (r() - 0.5) * 5 * k * p; g.lineTo(x, y); }
      g.stroke();
    }
  }

  // ── 앞 소품(아래 구석, 유닛 앞) ──
  const FG = {
    grass: (g, x, y, s, C, dir) => { g.fillStyle = C[0]; for (let i = 0; i < 7; i++) { const bx = x + dir * i * 5 * s, h = (24 + (i * 37 % 17)) * s; poly(g, [bx - 3 * s, y, bx + dir * (6 - i) * s, y - h, bx + 3 * s, y]); } g.fillStyle = C[1]; for (let i = 0; i < 4; i++) { const bx = x + dir * (i * 7 + 2) * s, h = (16 + i * 3) * s; poly(g, [bx - 2 * s, y, bx + dir * 3 * s, y - h, bx + 2 * s, y]); } },
    fern: (g, x, y, s, C, dir) => {
      for (let f = 0; f < 3; f++) {
        const a = -Math.PI / 2 + dir * (0.3 + f * 0.35), l = (40 - f * 6) * s;
        g.fillStyle = C[f % 2];
        for (let i = 1; i < 8; i++) { const t = i / 8, px = x + Math.cos(a) * l * t, py = y + Math.sin(a) * l * t; ell(g, px, py, 7 * s * (1 - t * 0.6), 2.6 * s); }
      }
    },
    rock: (g, x, y, s, C, dir) => { g.fillStyle = C[0]; poly(g, [x - dir * 4 * s, y + 2 * s, x + dir * 2 * s, y - 20 * s, x + dir * 20 * s, y - 26 * s, x + dir * 38 * s, y - 10 * s, x + dir * 44 * s, y + 2 * s]); g.fillStyle = C[1]; poly(g, [x + dir * 2 * s, y - 20 * s, x + dir * 20 * s, y - 26 * s, x + dir * 22 * s, y - 14 * s, x + dir * 8 * s, y - 10 * s]); },
    stalag: (g, x, y, s, C, dir) => { for (const [dx, h, w, c] of [[0, 46, 9, 0], [14, 28, 7, 1], [-6, 20, 6, 1]]) { g.fillStyle = C[c]; poly(g, [x + dir * (dx - w) * s, y + 2 * s, x + dir * dx * s, y - h * s, x + dir * (dx + w) * s, y + 2 * s]); } },
    shell: (g, x, y, s, C, dir) => { g.fillStyle = C[0]; g.beginPath(); g.ellipse(x + dir * 12 * s, y - 2 * s, 12 * s, 9 * s, 0, Math.PI, 0); g.fill(); g.strokeStyle = C[1]; g.lineWidth = 1.2 * s; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + dir * 12 * s, y - 2 * s); g.lineTo(x + dir * (12 + i * 5) * s, y - 10 * s); g.stroke(); } g.fillStyle = '#ff9a8a'; poly(g, [x + dir * 30 * s, y, x + dir * 34 * s, y - 8 * s, x + dir * 38 * s, y]); },
    reed: (g, x, y, s, C, dir) => { g.strokeStyle = C[0]; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const bx = x + dir * i * 5 * s, h = (30 + (i * 23 % 14)) * s; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(bx, y); g.quadraticCurveTo(bx + dir * 3 * s, y - h * 0.6, bx + dir * 6 * s, y - h); g.stroke(); if (i % 2) { g.fillStyle = '#7a5a3a'; ell(g, bx + dir * 5 * s, y - h + 4 * s, 2.2 * s, 6 * s); } } },
    crate: (g, x, y, s, C, dir) => { const bx = x + dir * 2 * s, w = 26 * s; g.fillStyle = C[0]; g.fillRect(dir > 0 ? bx : bx - w, y - w, w, w); g.strokeStyle = C[1]; g.lineWidth = 2.4 * s; g.strokeRect(dir > 0 ? bx : bx - w, y - w, w, w); g.beginPath(); g.moveTo(bx, y - w); g.lineTo(bx + dir * w, y); g.stroke(); },
    basalt: (g, x, y, s, C, dir) => { for (const [dx, h, w] of [[0, 40, 8], [12, 26, 7], [22, 14, 6]]) { g.fillStyle = C[0]; poly(g, [x + dir * (dx - w) * s, y + 2 * s, x + dir * (dx - w) * s, y - h * s, x + dir * dx * s, y - (h + 4) * s, x + dir * (dx + w) * s, y - h * s, x + dir * (dx + w) * s, y + 2 * s]); g.fillStyle = rgba(C[1], 0.8); g.fillRect(x + dir * (dx + w) * s - (dir > 0 ? 1.5 * s : 0), y - h * s, 1.5 * s, h * s); } },
    gear: (g, x, y, s, C, dir) => { MID.gear(g, x + dir * 14 * s, y + 6 * s, s * 1.4, [C[0], C[1], '#3a3028']); },
    skull: (g, x, y, s, C, dir) => { g.fillStyle = C[0]; ell(g, x + dir * 14 * s, y, 22 * s, 5 * s); g.fillStyle = C[1]; circ(g, x + dir * 14 * s, y - 8 * s, 7 * s); g.fillRect(x + dir * 14 * s - 4 * s, y - 4 * s, 8 * s, 5 * s); g.fillStyle = '#4a3a2a'; circ(g, x + dir * 14 * s - 2.6 * s, y - 8.5 * s, 1.8 * s); circ(g, x + dir * 14 * s + 2.6 * s, y - 8.5 * s, 1.8 * s); },
    drift: (g, x, y, s, C, dir) => { g.fillStyle = C[0]; ell(g, x + dir * 10 * s, y, 34 * s, 12 * s); g.fillStyle = C[1]; ell(g, x + dir * 6 * s, y - 3 * s, 22 * s, 7 * s); g.fillStyle = '#9fc4e6'; for (let i = 0; i < 3; i++) poly(g, [x + dir * (24 + i * 6) * s, y - 10 * s, x + dir * (27 + i * 6) * s, y - (26 + i * 4) * s, x + dir * (30 + i * 6) * s, y - 10 * s]); },
    shroom: (g, x, y, s, C, dir) => MID.glowshroom(g, x + dir * 14 * s, y + 2 * s, s * 1.3, [C[1], '#c88aff', '#d8f0e8']),
    bones: (g, x, y, s, C, dir) => { g.fillStyle = C[1]; ell(g, x + dir * 14 * s, y, 24 * s, 5 * s); g.strokeStyle = C[0]; g.lineWidth = 3 * s; g.lineCap = 'round'; for (const [a, b, c, d] of [[2, -4, 22, -10], [8, -12, 26, -2], [0, -14, 16, -16]]) { g.beginPath(); g.moveTo(x + dir * a * s, y + b * s); g.lineTo(x + dir * c * s, y + d * s); g.stroke(); } g.fillStyle = C[0]; circ(g, x + dir * 30 * s, y - 8 * s, 6 * s); },
    hedge: (g, x, y, s, C, dir) => { g.fillStyle = C[0]; for (let i = 0; i < 4; i++) circ(g, x + dir * i * 11 * s, y - 8 * s - (i % 2) * 4 * s, 12 * s); g.fillStyle = C[1]; for (let i = 0; i < 3; i++) circ(g, x + dir * (i * 11 + 3) * s, y - 14 * s, 6 * s); g.fillStyle = '#ff7aa8'; for (let i = 0; i < 4; i++) circ(g, x + dir * (i * 9 + 4) * s, y - 12 * s - (i % 2) * 6 * s, 2 * s); },
    crystal: (g, x, y, s, C, dir) => MID.crystal(g, x + dir * 12 * s, y + 2 * s, s * 1.3, [C[1], '#7ad7ff', C[0]]),
  };

  // ── 떠다니는 입자(상태 없음: 시간 · 번호로 자리를 정한다) ──
  const PT = {
    petal: { n: 14, fall: 1, sp: 0.05, sway: 0.04, size: 2.4, shape: 'leaf' },
    leaf: { n: 12, fall: 1, sp: 0.06, sway: 0.05, size: 3.2, shape: 'leaf' },
    snow: { n: 30, fall: 1, sp: 0.08, sway: 0.02, size: 1.8, shape: 'dot' },
    blizzard: { n: 36, fall: 1, sp: 0.2, sway: 0.01, wind: 0.22, size: 1.7, shape: 'dot' },
    ember: { n: 18, fall: -1, sp: 0.07, sway: 0.03, size: 1.8, shape: 'glow' },
    spore: { n: 16, fall: -1, sp: 0.025, sway: 0.03, size: 1.8, shape: 'glow' },
    mote: { n: 14, fall: -1, sp: 0.015, sway: 0.03, size: 1.5, shape: 'glow' },
    wisp: { n: 8, fall: -1, sp: 0.03, sway: 0.05, size: 3, shape: 'glow' },
    firefly: { n: 14, fall: 0, sp: 0.02, sway: 0.06, size: 1.8, shape: 'glow', blink: 1 },
    dust: { n: 14, fall: 0, sp: 0.02, sway: 0.03, wind: 0.025, size: 1.4, shape: 'dot', alpha: 0.5 },
    sand: { n: 18, fall: 0, sp: 0.01, sway: 0.01, wind: 0.09, size: 1.2, shape: 'dot', alpha: 0.6 },
    sparkle: { n: 10, fall: 0, sp: 0, sway: 0, size: 2.4, shape: 'star', blink: 1, low: 1 },
  };
  const paintParticles = (g, W, H, hz, th, t, k, lv) => {
    const P = PT[th.pt]; if (!P) return;
    const n = Math.round(P.n * (lv >= 2 ? 1 : 0.5)), C = th.ptC;
    for (let i = 0; i < n; i++) {
      const a = (i * 0.618034) % 1, b = (i * 0.414214 + 0.3) % 1, c = (i * 0.732051) % 1;
      const sp = P.sp * (0.6 + c * 0.8);
      let x = a + Math.sin(t * (0.6 + c) + i) * P.sway + t * (P.wind || 0) * (0.7 + c * 0.6);
      let y = P.low ? hz / H + 0.04 + b * (0.96 - hz / H) : b + t * sp * P.fall;
      x = ((x % 1) + 1) % 1; y = ((y % 1.1) + 1.1) % 1.1 - 0.05;
      if (P.fall === 0 && !P.low) y = b + Math.sin(t * 0.5 + i * 2) * 0.03;
      const px = x * W, py = y * H, sz = P.size * k * (0.7 + c * 0.6);
      let al = P.alpha || 0.9;
      if (P.blink) al *= Math.max(0, Math.sin(t * (1.2 + c * 1.5) + i * 1.7));
      if (al <= 0.02) continue;
      g.globalAlpha = al;
      const col = C[i % C.length];
      if (P.shape === 'glow') {
        const gl = g.createRadialGradient(px, py, 0, px, py, sz * 3); gl.addColorStop(0, col); gl.addColorStop(1, rgba(col, 0));
        g.fillStyle = gl; g.fillRect(px - sz * 3, py - sz * 3, sz * 6, sz * 6);
      } else if (P.shape === 'leaf') {
        g.fillStyle = col; g.save(); g.translate(px, py); g.rotate(t * (1 + c) + i); g.beginPath(); g.ellipse(0, 0, sz * 1.4, sz * 0.6, 0, 0, 7); g.fill(); g.restore();
      } else if (P.shape === 'star') {
        g.fillStyle = col; poly(g, [px, py - sz * 1.6, px + sz * 0.35, py - sz * 0.35, px + sz * 1.6, py, px + sz * 0.35, py + sz * 0.35, px, py + sz * 1.6, px - sz * 0.35, py + sz * 0.35, px - sz * 1.6, py, px - sz * 0.35, py - sz * 0.35]);
      } else { g.fillStyle = col; circ(g, px, py, sz); }
    }
    g.globalAlpha = 1;
  };

  // ── 층 만들기(캐시) ──
  const cache = new Map();   // 장면이 둘(캠페인 · 곁 전투) + 창 크기 → 몇 개만
  const build = (W, H, id) => {
    const th = T[id], hz = Math.round(H * Bg.HZ), k = Math.min(W, H * 1.1) / 400, pad = Math.ceil(W * 0.03);
    const L = { th, hz, k, pad };
    // 하늘: ¼ 해상도(그라데이션이라 늘려도 티 안 남)
    L.sky = canvas(W / 4, hz / 4 + 2); paintSky(L.sky.getContext('2d'), L.sky.width, L.sky.height, hz / 4, th);
    L.cloud = th.cave ? null : cloudSprite(th, k);
    // 먼 층
    L.far = canvas(W, hz + 6); FAR[th.far](L.far.getContext('2d'), W, H, hz, th, k);
    // 중간 층(흔들림 여유 pad)
    L.mid = canvas(W + pad * 2, hz + H * 0.04);
    {
      const g = L.mid.getContext('2d'), r = rng(id.length * 131 + 7), xs = sidesX(r, W, Math.max(4, Math.round(W / (70 * k))), 0.1);
      g.translate(pad, 0);
      for (const x of xs) {
        const y = hz + H * 0.004 + r() * H * 0.025, s = k * (0.85 + r() * 0.5);
        if (th.wreck && x > W * 0.85) continue;
        const two = th.mid2 && r() < 0.42;
        MID[two ? th.mid2 : th.mid](g, x, y, two ? s * 0.9 : s, two ? th.mid2C || th.midC : th.midC);
      }
    }
    // 땅
    L.ground = canvas(W, H - hz + 2);
    {
      const g = L.ground.getContext('2d'), gh = H - hz;
      g.translate(0, -hz);
      const gr = g.createLinearGradient(0, hz, 0, H); gr.addColorStop(0, mix(th.gC[0], th.sky[2], 0.25)); gr.addColorStop(0.35, th.gC[0]); gr.addColorStop(1, th.gC[1]);
      g.fillStyle = gr; g.fillRect(0, hz, W, gh + 2);
      GROUND[th.ground](g, W, H, hz, th, k, rng(id.length * 17 + 3));
      // 지평선 안개 · 아래 그늘(무대 느낌)
      const fog = g.createLinearGradient(0, hz, 0, hz + gh * 0.18); fog.addColorStop(0, rgba(th.sky[2], th.cave ? 0.25 : 0.55)); fog.addColorStop(1, rgba(th.sky[2], 0));
      g.fillStyle = fog; g.fillRect(0, hz, W, gh * 0.18);
      const vg = g.createRadialGradient(W / 2, hz + gh * 0.55, Math.min(W, gh) * 0.35, W / 2, hz + gh * 0.55, Math.max(W, gh) * 0.85);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, th.cave || th.night ? 'rgba(0,0,0,.4)' : 'rgba(20,30,60,.18)');
      g.fillStyle = vg; g.fillRect(0, hz, W, gh + 2);
      if (th.cave || th.night) {   // 어두운 테마: 싸움 자리에 은은한 빛 웅덩이
        const lp = g.createRadialGradient(W / 2, hz + gh * 0.55, 0, W / 2, hz + gh * 0.55, Math.max(W, gh) * 0.6);
        lp.addColorStop(0, 'rgba(255,240,220,.16)'); lp.addColorStop(1, 'rgba(255,240,220,0)');
        g.fillStyle = lp; g.fillRect(0, hz, W, gh + 2);
      }
    }
    // 앞 소품(왼쪽 아래 · 오른쪽 아래 구석, 반쯤 화면 밖)
    L.fgH = Math.ceil(H * 0.2);
    L.fg = canvas(W + pad * 2, L.fgH);
    {
      const g = L.fg.getContext('2d'), s = k * 1.05;
      g.translate(pad, 0);
      FG[th.fg](g, -6 * k, L.fgH, s, th.fgC, 1);
      FG[th.fg](g, W + 6 * k, L.fgH, s, th.fgC, -1);
    }
    return L;
  };
  const layers = (W, H, ch) => {
    const id = Bg.themeId(ch), key = W + 'x' + H + ':' + id;
    let L = cache.get(key);
    if (!L) {
      L = build(W, H, id);
      if (cache.size >= 4) cache.delete(cache.keys().next().value);
      cache.set(key, L);
    }
    return L;
  };
  // 고정 그림(움직임 0단계): 층을 한 장으로
  const still = (L, W, H) => {
    if (L.still) return L.still;
    const cv = canvas(W, H), g = cv.getContext('2d');
    paintBackLayers(g, L, W, H, 0, 0);
    return (L.still = cv);
  };
  const paintBackLayers = (g, L, W, H, t, lv) => {
    const { th, hz, pad } = L;
    g.imageSmoothingEnabled = true;
    g.drawImage(L.sky, 0, 0, L.sky.width, L.sky.height, 0, 0, W, hz + 8);
    if (L.cloud) {
      const cw = L.cloud.width, n = th.clouds === 'low' ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const sp = 0.004 + i * 0.0018, x = ((i * 0.37 + 0.1 + t * sp) % 1.3) * (W + cw) - cw;
        const y = th.clouds === 'low' ? hz * (0.55 + (i % 2) * 0.12) : hz * (0.1 + (i % 3) * 0.16), sc = 0.7 + (i % 3) * 0.25;
        g.globalAlpha = th.night ? 0.45 : 0.92; g.drawImage(L.cloud, x, y, cw * sc, L.cloud.height * sc);
      }
      g.globalAlpha = 1;
    }
    g.drawImage(L.far, 0, 0);
    const sway = lv ? Math.sin(t * 2 * Math.PI / 40) * pad * 0.5 : 0;
    g.drawImage(L.mid, -pad + sway, 0);
    g.drawImage(L.ground, 0, hz);
  };

  // 장면 뒤(하늘 → 땅). 유닛 전에 부른다
  Bg.paintBack = (g, W, H, ch, now) => {
    const L = layers(W, H, ch), lv = Bg.level();
    if (!lv) { g.drawImage(still(L, W, H), 0, 0); return; }
    paintBackLayers(g, L, W, H, now / 1000, lv);
  };
  // 장면 앞(구석 소품 → 입자). 유닛 뒤 · 효과 숫자 전에 부른다
  Bg.paintFront = (g, W, H, ch, now) => {
    const L = layers(W, H, ch), lv = Bg.level(), t = now / 1000;
    const sway = lv ? Math.sin(t * 2 * Math.PI / 40) * L.pad : 0;
    g.drawImage(L.fg, -L.pad + sway, H - L.fgH);
    if (lv) paintParticles(g, W, H, L.hz, L.th, t, L.k, lv);
  };
  Bg.clear = () => cache.clear();
})();
