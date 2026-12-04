'use strict';
// ModPal 효과별 장면(전투 캔버스): 무적 = 초록 튕김 불꽃 + 「무효」, 골드 · 경험치 = 동전 · 별 분수가 위쪽 재화로 날아감,
// 배속 = 잔상 · 흐름선 · 빨리 흐르는 구름, 적 체력 감소 = RGB 갈라짐 · 반투명 깜빡 · 죽을 때 조각으로 깨짐.
// 규칙은 건드리지 않고 FX.now()(mods에서 읽은 값)만 본다. 파티클은 장면마다 FX.CAP(120)개까지.
// view_battle.js가 부른다: onEv(사건) · paintBg(배경 뒤) · drawUnit(유닛 그림) · paintFx(맨 위).
G.FanModFx = G.FanModFx || {};
(() => {
  const FX = G.FanModFx, GREEN = '#3ddc97';
  const S0 = Sc => Sc.mfx || (Sc.mfx = { q: [], parts: [], imm: {}, immT: {} });

  // ── 사건 → 할 일 줄(자리는 그릴 때 안다) ──
  FX.onEv = (Sc, bt, e, at) => {
    const st = FX.now();
    if (e.t === 'hit' && st.god) {
      const d = bt.units.find(u => u.key === e.dst), s = bt.units.find(u => u.key === e.src);
      if (d && d.side === 'a' && (!s || s.side !== 'a')) S0(Sc).q.push({ k: 'imm', key: d.key, at, from: s ? s.key : null });
    } else if (e.t === 'die' && (st.gold || st.xp || st.enemyHp)) {
      const d = bt.units.find(u => u.key === e.who);
      if (d && d.side !== 'a') S0(Sc).q.push({ k: 'kill', key: d.key, at, gold: st.gold, xp: st.xp, eh: st.enemyHp });
    }
  };

  // ── 색 입힌 사본(같은 그림이면 다시 쓰기): RGB 갈라짐 · 잔상 ──
  const tints = { r: new WeakMap(), c: new WeakMap(), g: new WeakMap() };
  const COL = { r: 'rgb(255,40,110)', c: 'rgb(0,220,255)', g: 'rgb(110,255,190)' };
  const tint = (img, c) => {
    let cv = tints[c].get(img);
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const x = cv.getContext('2d');
    x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = COL[c]; x.fillRect(0, 0, cv.width, cv.height);
    tints[c].set(img, cv);
    return cv;
  };
  const blit = (g, im, x, top, iw, ih, flip) => {
    if (!flip) { g.drawImage(im, x - iw / 2, top, iw, ih); return; }
    g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(im, -iw / 2, top, iw, ih); g.restore();
  };

  // 유닛 그리기: 효과가 없으면 false(원래대로 그린다)
  FX.drawUnit = (g, img, u, x, top, iw, ih, flip, dir, size, dpr, now, lunge) => {
    const st = FX.now(), eh = st.enemyHp && u.side !== 'a' && u.alive;
    if (st.enemyHp && u.side !== 'a' && !u.alive) return true;   // 깨져 흩어졌으니 시체는 그리지 않는다
    if (!st.speed && !eh) return false;
    const calm = FX.calm(), t = now / 1000;
    // 배속: 뒤쪽으로 초록 잔상 2~3개(배속이 클수록 진하고 길게, 달려들 때 더 길게)
    if (st.speed && u.alive) {
      const sf = FX.speedFx(st.speed), gh = tint(img, 'g'), run = 1 + Math.min(2, Math.abs(lunge) / (size * 0.08));
      for (let i = sf.trails; i >= 1; i--) {
        g.globalAlpha = (calm ? 0.12 : 0.34) * sf.k * (1 - (i - 1) / (sf.trails + 0.5));
        blit(g, gh, x - dir * size * (0.09 + sf.k * 0.06) * i * run, top, iw, ih, flip);
      }
      g.globalAlpha = 1;
    }
    if (!eh) { blit(g, img, x, top, iw, ih, flip); return true; }
    // 적 체력 감소: 가끔(약 20%) RGB로 갈라지고 가로 조각이 어긋나며 반투명하게 깜빡
    const ph = (t * 0.8 + u.i * 0.37) % 1, glitch = !calm && ph < 0.2, step = Math.floor(t * 18);
    if (glitch) {
      const off = (3 + (step % 3) * 2) * dpr;
      g.globalAlpha = 0.7; blit(g, tint(img, 'r'), x - off, top, iw, ih, flip); blit(g, tint(img, 'c'), x + off, top, iw, ih, flip);
      g.globalAlpha = step % 2 ? 0.45 : 0.8;
      if (flip) blit(g, img, x, top, iw, ih, flip);
      else {
        // 가로 띠 3개로 잘라 서로 다르게 민다
        const n = 3;
        for (let k = 0; k < n; k++) {
          const sy = img.height * k / n, sh = img.height / n, sx = (((step * 7 + k * 13 + u.i) % 5) - 2) * 3 * dpr;
          g.drawImage(img, 0, sy, img.width, sh, x - iw / 2 + sx, top + ih * k / n, iw, ih / n);
        }
      }
      g.globalAlpha = 1;
    } else {
      g.globalAlpha = calm ? 0.8 : 0.72 + 0.2 * Math.sin(t * 7 + u.i);
      blit(g, img, x, top, iw, ih, flip);
      g.globalAlpha = 1;
    }
    return true;
  };

  // ── 배경: 배속이면 구름이 배속만큼 빨리 흘러간다 ──
  FX.paintBg = (g, W, H, dpr, now) => {
    const st = FX.now(); if (!st.speed) return;
    const t = now / 1000, v = W * 0.035 * st.speed * (FX.calm() ? 0.3 : 1), sk = W / 420;
    g.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 4; i++) {
      const span = W * 1.4, x = W * 1.2 - ((t * v * (0.7 + i * 0.15) + i * span / 4) % span), y = H * (0.06 + (i % 3) * 0.07);
      for (const [dx, r] of [[0, 12], [15, 16], [32, 11], [46, 8]]) { g.beginPath(); g.arc(x + dx * sk, y, r * sk, 0, 7); g.fill(); }
      // 구름 뒤 꼬리(빠르다는 느낌)
      g.fillRect(x + 50 * sk, y - 2 * sk, 40 * sk * Math.min(3, st.speed / 2), 3 * sk);
    }
  };

  // ── 파티클 만들기 ──
  const R = (a, b) => a + Math.random() * (b - a);
  const topTarget = (cv, which, dpr) => {
    // 위쪽 재화 칸(골드 0 · 경험치 1)의 가운데를 캔버스 좌표로. 못 찾으면 캔버스 위쪽 가운데
    const V = G.FanView, el = V && V.root && V.root.querySelectorAll('.fan-top .fan-cur')[which];
    if (!el || !cv.getBoundingClientRect) return { x: cv.width / 2, y: -20 * dpr, el: null };
    const a = cv.getBoundingClientRect(), b = el.getBoundingClientRect(), k = G.uiScale ? G.uiScale(cv) : 1;   // 책상 장면 핸드폰 배율
    return { x: (b.left + b.width / 2 - a.left) / k * dpr, y: (b.top + b.height / 2 - a.top) / k * dpr, el };
  };
  const roll = (el, delay) => {
    if (!el) return;
    setTimeout(() => { el.classList.remove('mod-roll'); void el.offsetWidth; el.classList.add('mod-roll'); clearTimeout(el._rollT); el._rollT = setTimeout(() => el.classList.remove('mod-roll'), 800); }, delay);
  };
  const spawn = (M, Sc, cv, it, u, x, y, size, dpr, now, bt) => {
    const P = M.parts, calm = FX.calm(), cut = n => (calm ? Math.ceil(n / 3) : n);
    if (it.k === 'imm') {
      // 무적: 맞은 자리(앞쪽)에 초록 불꽃이 튕기고 「무효」 글씨(한 유닛에 0.35초에 한 번)
      if (now - (M.imm[u.key] || -1e9) < 350) return;
      M.imm[u.key] = now;
      const cx = x + size * 0.18, cy = y - size * 0.5;
      const n = FX.room(P.length, cut(9));
      for (let i = 0; i < n; i++) { const an = R(-1.3, 1.3) + (i % 2 ? 0 : Math.PI * 0.08), sp = R(0.5, 1.1) * size * 2.2; P.push({ k: 'spark', t0: now, life: R(260, 420), x0: cx, y0: cy, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, gr: 0 }); }
      if (P.length < FX.CAP) P.push({ k: 'ring', t0: now, life: 320, x0: cx, y0: cy, r: size * 0.32 });
      // 글씨는 머리 위(피해 숫자와 겹치지 않게), 한 유닛에 0.8초에 한 번
      if (now - (M.immT[u.key] || -1e9) > 800 && P.length < FX.CAP) { M.immT[u.key] = now; P.push({ k: 'txt', t0: now, life: 750, x0: x + size * 0.05, y0: y - size * 1.12, text: G.t('fan.mod.immune') }); }
      return;
    }
    // 적이 죽음
    const cy = y - size * 0.45;
    if (it.eh) {
      // 적 체력 감소: 그림이 4×4 조각으로 깨져 흩어진다(조각 가장자리 RGB)
      const heroish = !G.FD.MONSTERS[u.ref] && !G.FD.BOSSES[u.ref] && !!G.FD.HERO[u.ref];
      const img = heroish ? null : G.FanArt.monster(u.ref, 'hit', 0, Math.round(size * 1.1));
      const N = 4, n = FX.room(P.length, cut(N * N));
      if (img) {
        const iw = img.width, ih = img.height, top = y - ih * 0.95;
        for (let i = 0; i < n; i++) {
          const gx = i % N, gy = Math.floor(i / N), px = x - iw / 2 + (gx + 0.5) * iw / N, py = top + (gy + 0.5) * ih / N;
          P.push({ k: 'piece', t0: now, life: R(650, 900), x0: px, y0: py, vx: (px - x) * R(3, 6) + R(-40, 40) * dpr, vy: (py - cy) * R(2, 4) - R(60, 180) * dpr, gr: 900 * dpr,
            rot: 0, vr: R(-8, 8), img, sx: gx * iw / N, sy: gy * ih / N, sw: iw / N, sh: ih / N });
        }
      } else for (let i = 0; i < n; i++) P.push({ k: 'shard', t0: now, life: R(500, 800), x0: x + R(-.3, .3) * size, y0: cy + R(-.3, .3) * size, vx: R(-1, 1) * size * 3, vy: R(-1.2, .2) * size * 3, gr: 900 * dpr, rot: R(0, 6), vr: R(-10, 10), c: ['#ff2870', '#00dcff', GREEN][i % 3], s: R(4, 9) * dpr });
      P.push({ k: 'flash', t0: now, life: 220, x0: x, y0: cy, r: size * 0.6 });
    }
    // 골드 · 경험치 ×N: 동전 · 별이 분수처럼 튀었다가 위쪽 재화 칸으로 날아간다(배율에 비례, 상한)
    for (const [kind, mul, which] of [['coin', it.gold, 0], ['star', it.xp, 1]]) {
      if (!mul) continue;
      const n = FX.room(P.length, cut(FX.burstCount(mul)));
      if (!n) continue;
      const tg = topTarget(cv, which, dpr);
      let first = 1e9;
      for (let i = 0; i < n; i++) {
        const t1 = R(380, 620), fly = R(380, 520);
        first = Math.min(first, t1 + fly);
        P.push({ k: kind, t0: now + i * 12, life: t1 + fly, t1, x0: x + R(-.1, .1) * size, y0: cy, vx: R(-1, 1) * size * 1.6, vy: -R(1.6, 2.6) * size * 1.4, gr: size * 7, tx: tg.x + R(-6, 6) * dpr, ty: tg.y, rot: R(0, 6), vr: R(-9, 9) });
      }
      roll(tg.el, first);
    }
  };

  // ── 맨 위: 할 일 처리 → 파티클 움직이기 · 그리기 → 배속 흐름선 ──
  FX.paintFx = (Sc, cv, g, bt, W, H, size, dpr, now, xy) => {
    const st = FX.now(), M = Sc.mfx;
    if (M && M.q.length) {
      const keep = [];
      for (const it of M.q) {
        if (now < it.at) { keep.push(it); continue; }
        if (now - it.at > 1500) continue;   // 창이 숨겨졌던 사이 쌓인 것은 버린다
        const u = bt.units.find(v => v.key === it.key); if (!u) continue;
        const [x, y] = xy(u, W, H);
        spawn(M, Sc, cv, it, u, x, y, size, dpr, now, bt);
      }
      M.q = keep;
    }
    if (M && M.parts.length) {
      M.parts = M.parts.filter(p => now - p.t0 < p.life);
      for (const p of M.parts) drawPart(g, p, now, dpr, size);
      g.globalAlpha = 1;
    }
    // 배속: 장면 위 가로 흐름선(배속이 클수록 많고 진하게)
    if (st.speed && !FX.calm()) {
      const sf = FX.speedFx(st.speed), t = now / 1000, n = Math.round(6 + sf.k * 10);
      g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const y = H * (0.12 + ((i * 0.618) % 1) * 0.8), len = W * (0.08 + (i % 4) * 0.04) * (0.6 + sf.k);
        const sp = W * (0.9 + (i % 3) * 0.4) * (0.5 + st.speed / 4), x = W + len - ((t * sp + i * 131.7 * dpr) % (W + len * 2));
        const gr = g.createLinearGradient(x, 0, x + len, 0);
        gr.addColorStop(0, 'rgba(230,255,245,' + (0.75 * sf.k) + ')'); gr.addColorStop(1, 'rgba(61,220,151,0)');
        g.strokeStyle = gr; g.lineWidth = (i % 3 ? 1.5 : 2.5) * dpr;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y); g.stroke();
      }
    }
  };

  const star = (g, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); };
  const drawPart = (g, p, now, dpr, size) => {
    const ms = now - p.t0; if (ms < 0) return;
    const s = ms / 1000, k = ms / p.life;
    if (p.k === 'txt') {
      const px = Math.round(12 * dpr * (k < 0.15 ? 1.5 - k * 3.3 : 1));
      g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      g.font = '900 ' + px + 'px ui-monospace, Consolas, monospace'; g.textAlign = 'center'; g.lineJoin = 'round';
      g.lineWidth = 3.5 * dpr; g.strokeStyle = '#04140d'; g.strokeText(p.text, p.x0, p.y0 - k * 14 * dpr);
      g.fillStyle = '#b8ffdf'; g.fillText(p.text, p.x0, p.y0 - k * 14 * dpr);
      return;
    }
    if (p.k === 'ring' || p.k === 'flash') {
      g.globalAlpha = 1 - k;
      if (p.k === 'ring') { g.strokeStyle = GREEN; g.lineWidth = 3 * dpr; g.beginPath(); g.arc(p.x0, p.y0, p.r * (0.4 + k), 0, 7); g.stroke(); }
      else { const gr = g.createRadialGradient(p.x0, p.y0, 0, p.x0, p.y0, p.r); gr.addColorStop(0, 'rgba(220,255,240,.9)'); gr.addColorStop(1, 'rgba(61,220,151,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x0, p.y0, p.r * (0.6 + k * 0.6), 0, 7); g.fill(); }
      return;
    }
    let x = p.x0 + p.vx * s, y = p.y0 + p.vy * s + 0.5 * p.gr * s * s;
    if (p.k === 'spark') {
      g.globalAlpha = 1 - k; g.strokeStyle = k < 0.3 ? '#eafff5' : GREEN; g.lineWidth = 2.5 * dpr;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx * 0.05, y - p.vy * 0.05); g.stroke();
      return;
    }
    if (p.k === 'coin' || p.k === 'star') {
      // 튀어 오름(t1까지) → 재화 칸으로 빨려 감
      if (ms > p.t1) {
        const t1 = p.t1 / 1000, ax = p.x0 + p.vx * t1, ay = p.y0 + p.vy * t1 + 0.5 * p.gr * t1 * t1;
        const f = Math.min(1, (ms - p.t1) / (p.life - p.t1)), e = f * f * (3 - 2 * f);
        x = ax + (p.tx - ax) * e; y = ay + (p.ty - ay) * e;
      }
      const r = (p.k === 'coin' ? 6 : 7) * dpr * (ms > p.t1 ? 1 - 0.4 * ((ms - p.t1) / (p.life - p.t1)) : 1);
      g.globalAlpha = 1;
      g.save(); g.translate(x, y); g.rotate(p.rot + p.vr * s);
      if (p.k === 'coin') {
        g.scale(Math.max(0.25, Math.abs(Math.cos(s * 9 + p.rot))), 1);
        g.fillStyle = '#b8860b'; g.beginPath(); g.arc(0, 0, r + 1.2 * dpr, 0, 7); g.fill();
        g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
        g.fillStyle = '#fff6b8'; g.fillRect(-r * 0.2, -r * 0.6, r * 0.4, r * 1.2);
      } else {
        g.fillStyle = '#1c6b4a'; star(g, r + 1.5 * dpr); g.fill();
        g.fillStyle = '#b8ffdf'; star(g, r); g.fill();
      }
      g.restore();
      return;
    }
    // 조각 · 파편
    g.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1;
    g.save(); g.translate(x, y); g.rotate(p.rot + p.vr * s);
    if (p.k === 'piece') {
      const w = p.sw, h = p.sh;
      g.globalAlpha *= 0.6; g.drawImage(tint(p.img, 'r'), p.sx, p.sy, w, h, -w / 2 - 2 * dpr, -h / 2, w, h); g.drawImage(tint(p.img, 'c'), p.sx, p.sy, w, h, -w / 2 + 2 * dpr, -h / 2, w, h);
      g.globalAlpha /= 0.6; g.drawImage(p.img, p.sx, p.sy, w, h, -w / 2, -h / 2, w, h);
      g.strokeStyle = 'rgba(61,220,151,.8)'; g.lineWidth = 1 * dpr; g.strokeRect(-w / 2, -h / 2, w, h);
    } else { g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); }
    g.restore();
  };
})();
