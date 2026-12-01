'use strict';
// 수선 창 장면 — "살아 있는 정지화" (docs/art_list.md §0-1).
// 배경 3층(먼 · 중간 · 가까운) + 흐르는 안개 + 숨쉬는 주인공 + 빨려 드는 영기 + 연출 상태(번쩍임 · 흔들림 · 뇌운 · 번개 · 채도).
// 그림 파일(bg_<장면>_far/mid/near, char_realm_N, fx_*)이 있으면 그것을, 없으면 수묵풍 자리표시를 코드로 그린다.
G.XiuScene = G.XiuScene || {};
(() => {
  const S = G.XiuScene;
  // 경지 → 장면
  S.sceneOf = realm => (realm <= 1 ? 'cave' : realm <= 3 ? 'mountain' : realm <= 7 ? 'clouds' : 'storm');
  // 경지별 기운 색 (자리표시 주인공)
  const AURA = ['#cfe3e6', '#9cc6d6', '#e3c46a', '#d9e2ef', '#f2f2f2', '#b9b4e8', '#f0dca0', '#ffffff', '#c8b8ff', '#fff3c4'];
  const PAL = {
    cave:     { sky: ['#cfc8b8', '#9a9384'], far: '#6f6a5f', mid: '#4b473f', near: '#211f1b', mist: 'rgba(235,230,218,0.35)' },
    mountain: { sky: ['#e9e4d6', '#c4c9c2'], far: '#8e9a95', mid: '#56635d', near: '#2b302c', mist: 'rgba(245,243,236,0.45)' },
    clouds:   { sky: ['#f3eee0', '#d9d3bf'], far: '#b5ae99', mid: '#857f6c', near: '#f5f1e6', mist: 'rgba(255,253,246,0.55)' },
    storm:    { sky: ['#3b3846', '#1d1b24'], far: '#2a2833', mid: '#16151b', near: '#0b0a0e', mist: 'rgba(120,110,150,0.25)' },
  };

  // 시드 난수로 능선을 만든다 (자리표시 산)
  const ridge = (ctx, w, h, rng, baseY, amp, color, rough) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h);
    let y = baseY;
    for (let x = 0; x <= w; x += 6) {
      y += (rng.next() - 0.5) * rough; y = y * 0.92 + baseY * 0.08;
      const peak = Math.sin(x / w * Math.PI * (2 + rng.next() * 0.02)) * amp;
      ctx.lineTo(x, y - Math.abs(peak));
    }
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  };
  const softGlow = (ctx, x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  // 한 장면의 세 층을 오프스크린 캔버스에 그려 둔다 (크기가 바뀔 때만 다시)
  const paintLayers = (scene, w, h) => {
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const far = mk(), mid = mk(), near = mk(), P = PAL[scene], rng = G.rng(scene.length * 97 + 13);
    let c = far.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, P.sky[0]); g.addColorStop(1, P.sky[1]);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (scene === 'storm') { for (let i = 0; i < 6; i++) softGlow(c, rng.next() * w, rng.next() * h * 0.4, 120 + rng.next() * 160, 'rgba(140,110,200,0.18)'); }
    else softGlow(c, w * 0.72, h * 0.22, h * 0.35, 'rgba(255,250,235,0.55)');
    c.globalAlpha = 0.55; ridge(c, w, h, rng, h * 0.55, h * 0.18, P.far, 10);
    c.globalAlpha = 0.8; ridge(c, w, h, rng, h * 0.68, h * 0.12, P.far, 14); c.globalAlpha = 1;
    c = mid.getContext('2d');
    if (scene === 'cave') {                      // 동굴: 바닥과 좌선대
      c.fillStyle = P.mid; c.beginPath(); c.ellipse(w / 2, h * 0.92, w * 0.62, h * 0.18, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#5e594f'; c.beginPath(); c.ellipse(w / 2, h * 0.82, w * 0.13, h * 0.035, 0, 0, Math.PI * 2); c.fill();
      softGlow(c, w * 0.2, h * 0.86, 60, 'rgba(120,200,190,0.35)');   // 영천
    } else if (scene === 'clouds') {
      c.fillStyle = '#d9d2bd'; c.fillRect(w * 0.32, h * 0.8, w * 0.36, h * 0.05);
      for (const px of [0.35, 0.65]) { c.fillStyle = '#b8b09a'; c.fillRect(w * px - 6, h * 0.6, 12, h * 0.2); }
    } else {
      ridge(c, w, h, rng, h * 0.86, h * 0.08, P.mid, 6);
    }
    c = near.getContext('2d');
    c.fillStyle = P.near;
    if (scene === 'clouds') {                    // 앞쪽 구름 둑
      for (let i = 0; i < 14; i++) { c.globalAlpha = 0.9; c.beginPath(); c.arc((i / 13) * w, h * (0.98 + rng.next() * 0.04), 50 + rng.next() * 60, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
    } else {                                     // 좌우 바위 · 가지 틀
      c.beginPath(); c.moveTo(0, 0); c.lineTo(w * 0.12, 0); c.quadraticCurveTo(w * 0.05, h * 0.5, w * 0.1, h); c.lineTo(0, h); c.fill();
      c.beginPath(); c.moveTo(w, 0); c.lineTo(w * 0.9, 0); c.quadraticCurveTo(w * 0.96, h * 0.55, w * 0.88, h); c.lineTo(w, h); c.fill();
      if (scene === 'mountain') { c.lineWidth = 7; c.strokeStyle = P.near; c.beginPath(); c.moveTo(w, h * 0.12); c.quadraticCurveTo(w * 0.8, h * 0.1, w * 0.7, h * 0.2); c.stroke(); }
    }
    return { far, mid, near };
  };

  // 자리표시 주인공: 좌선 실루엣
  const drawCultivator = (c, x, y, s, realm, alpha) => {
    c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha = alpha;
    c.fillStyle = '#26231f';
    c.beginPath(); c.ellipse(0, 0, 46, 14, 0, 0, Math.PI * 2); c.fill();                // 무릎
    c.beginPath(); c.moveTo(-26, -2); c.quadraticCurveTo(-20, -58, 0, -62); c.quadraticCurveTo(20, -58, 26, -2); c.fill();  // 몸
    c.beginPath(); c.arc(0, -76, 13, 0, Math.PI * 2); c.fill();                         // 머리
    c.fillRect(-3, -96, 6, 9);                                                           // 상투
    if (realm === 2) softGlow(c, 0, -20, 16, 'rgba(255,215,90,0.9)');                    // 금단
    if (realm >= 3) { c.globalAlpha = alpha * 0.5; c.beginPath(); c.arc(0, -118, 6, 0, Math.PI * 2); c.fill(); c.globalAlpha = alpha; } // 원영
    c.restore();
  };

  S.create = host => {
    const canvas = document.createElement('canvas');
    canvas.className = 'xiu-canvas';
    host.appendChild(canvas);
    const st = {
      canvas, scene: null, layers: null, w: 0, h: 0, realm: 0, t0: performance.now(),
      parts: [], petals: [], bolts: [],
      fx: { flash: 0, shake: 0, storm: 0, desat: 0, charge: 0, glitch: 0 },
    };
    return st;
  };

  const resize = st => {
    const r = st.canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(80, Math.round(r.width * dpr)), h = Math.max(60, Math.round(r.height * dpr));
    if (w !== st.w || h !== st.h) { st.w = w; st.h = h; st.canvas.width = w; st.canvas.height = h; st.layers = null; }
  };

  const layerImg = (scene, which) => G.Assets.img(`bg_${scene}_${which}`);

  S.frame = (st, now, xs) => {
    resize(st);
    const sceneKey = st.fx.storm > 0.5 ? 'storm' : S.sceneOf(xs.realm);
    if (sceneKey !== st.scene || !st.layers) { st.scene = sceneKey; st.layers = paintLayers(sceneKey, st.w, st.h); }
    const c = st.canvas.getContext('2d'), w = st.w, h = st.h, t = (now - st.t0) / 1000, fx = st.fx;
    c.save();
    if (fx.shake > 0) c.translate((Math.random() - 0.5) * fx.shake * w * 0.03, (Math.random() - 0.5) * fx.shake * h * 0.03);
    // 층마다 다른 속도로 아주 느리게 흔들린다 (깊이감)
    const draw = (which, amp, speed) => {
      const im = layerImg(st.scene, which), dx = Math.sin(t * speed) * amp * w, dy = Math.cos(t * speed * 0.7) * amp * 0.3 * h;
      const src = im || st.layers[which];
      c.drawImage(src, dx - amp * w, dy, w * (1 + amp * 2), h);
    };
    draw('far', 0.004, 0.12);
    // 안개 띠
    const mist = G.Assets.img('fx_mist');
    for (let i = 0; i < 3; i++) {
      const y = h * (0.45 + i * 0.12), off = ((t * (8 + i * 5)) % (w * 1.5)) - w * 0.25;
      if (mist) { c.globalAlpha = 0.5; c.drawImage(mist, off - w, y - h * 0.08, w * 1.6, h * 0.2); c.globalAlpha = 1; }
      else { c.fillStyle = PAL[st.scene].mist; c.beginPath(); c.ellipse(off, y, w * 0.45, h * 0.05, 0, 0, Math.PI * 2); c.fill(); }
    }
    draw('mid', 0.008, 0.18);
    // 주인공: 숨쉬기 (scale 1.00↔1.015, 4초) + 기운
    const cx = w / 2, cy = h * 0.8, breathe = 1 + 0.0075 * (1 + Math.sin(t * Math.PI / 2));
    const aura = AURA[Math.min(xs.realm, AURA.length - 1)];
    const glow = 0.25 + 0.15 * Math.sin(t * 2.1) + fx.charge * 0.8;
    softGlow(c, cx, cy - h * 0.12, h * (0.16 + fx.charge * 0.25), hexA(aura, Math.min(0.9, glow)));
    const ci = G.Assets.img('char_realm_' + Math.min(8, xs.realm));
    if (ci) { const sz = h * 0.42 * breathe; c.drawImage(ci, cx - sz / 2, cy - sz * 0.92, sz, sz); }
    else drawCultivator(c, cx, cy, (h / 420) * breathe, xs.realm, 1);
    // 영기 알갱이: 바깥에서 주인공에게 빨려 든다 (수련 속도에 따라 많아짐)
    const want = Math.min(60, 8 + Math.round(xs.flow * 40) + Math.round(fx.charge * 40));
    while (st.parts.length < want) st.parts.push(spawn(w, h, cx, cy - h * 0.12));
    const pi = G.Assets.img('fx_qi_particle');
    st.parts = st.parts.filter(p => {
      p.k += p.v * (1 + fx.charge * 3) * 0.016;
      if (p.k >= 1) return false;
      const e = p.k * p.k, x = p.x + (p.tx - p.x) * e + Math.sin(p.k * 6 + p.ph) * 12 * (1 - p.k), y = p.y + (p.ty - p.y) * e;
      c.globalAlpha = Math.sin(p.k * Math.PI) * 0.9;
      if (pi) c.drawImage(pi, x - 6, y - 6, 12, 12); else { c.fillStyle = aura; c.beginPath(); c.arc(x, y, 2.2 * (h / 420), 0, Math.PI * 2); c.fill(); }
      return true;
    });
    c.globalAlpha = 1;
    // 꽃잎 (가끔)
    if (st.scene !== 'storm' && Math.random() < 0.01 && st.petals.length < 6) st.petals.push({ x: Math.random() * w, y: -10, vx: -0.3 - Math.random() * 0.5, vy: 0.6 + Math.random() * 0.5, r: Math.random() * 6 });
    c.fillStyle = 'rgba(214,150,160,0.8)';
    st.petals = st.petals.filter(p => { p.x += p.vx * (h / 420); p.y += p.vy * (h / 420); p.r += 0.03; c.beginPath(); c.ellipse(p.x, p.y, 4, 2, p.r, 0, Math.PI * 2); c.fill(); return p.y < h + 10; });
    draw('near', 0.012, 0.24);
    // ── 연출 상태 ──
    if (fx.storm > 0) {                                 // 뇌운: 화면 위쪽부터 어두워짐
      const tc = G.Assets.img('fx_trib_cloud');
      const g = c.createLinearGradient(0, 0, 0, h * 0.7); g.addColorStop(0, `rgba(20,16,32,${0.85 * fx.storm})`); g.addColorStop(1, 'rgba(20,16,32,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      if (tc) { c.globalAlpha = fx.storm; c.drawImage(tc, 0, 0, w, h * 0.35); c.globalAlpha = 1; }
    }
    st.bolts = st.bolts.filter(b => {                  // 번개
      b.life -= 0.016;
      if (b.life <= 0) return false;
      const li = G.Assets.img('fx_lightning');
      c.globalAlpha = Math.min(1, b.life * 4);
      if (li) c.drawImage(li, b.x - w * 0.06, 0, w * 0.12, cy - h * 0.1);
      else { c.strokeStyle = '#efe9ff'; c.lineWidth = 3 * (h / 420); c.shadowColor = '#b9a0ff'; c.shadowBlur = 20; c.beginPath(); b.path.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h))); c.stroke(); c.shadowBlur = 0; }
      c.globalAlpha = 1;
      return true;
    });
    if (fx.flash > 0) { c.fillStyle = `rgba(255,252,240,${fx.flash})`; c.fillRect(0, 0, w, h); }
    c.restore();
    st.canvas.style.filter = fx.desat > 0 ? `grayscale(${fx.desat}) brightness(${1 - fx.desat * 0.25})` : '';
    // 연출 값은 저절로 사그라든다
    fx.flash = Math.max(0, fx.flash - 0.035); fx.shake = Math.max(0, fx.shake - 0.04); fx.desat = Math.max(0, fx.desat - 0.004);
  };

  const spawn = (w, h, tx, ty) => {
    const a = Math.random() * Math.PI * 2, r = Math.max(w, h) * (0.35 + Math.random() * 0.3);
    return { x: tx + Math.cos(a) * r, y: ty + Math.sin(a) * r * 0.6, tx, ty, k: Math.random() * 0.3, v: 0.25 + Math.random() * 0.35, ph: Math.random() * 6 };
  };
  const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

  // 번개 한 줄기 추가 (x: 0~1)
  S.bolt = (st, x) => {
    const path = [[x, 0]]; let px = x;
    for (let y = 0.08; y < 0.62; y += 0.07) { px += (Math.random() - 0.5) * 0.06; path.push([px, y]); }
    st.bolts.push({ x: x * st.w, path, life: 0.35 });
    st.fx.flash = Math.max(st.fx.flash, 0.55); st.fx.shake = Math.max(st.fx.shake, 0.7);
  };
})();
