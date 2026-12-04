'use strict';
// 다중 실행기 작은 창 — 방치 용사단을 여러 개 띄운 앱 플레이어 같은 작은 창(칸 1~7). 칸 = 진행 바(v2: 시간 개발), 진짜 게임은 돌리지 않는다.
//   안: 칸 번호 · 맡은 기능 · 그 묶음 장면(캔버스, 코드로 그림, 꾸밈) · 진행 막대 · 남은 시간.
//   비어 있으면 「맡길 기능 고르기」 → 게시판 카드 목록 팝업 → 클릭으로 배정(G.Dev.assign).
//   그림은 시계 프레임 렌더(WM.renderAll)에서만 그린다 — 창마다 rAF를 만들지 않는다.
G.DevInst = G.DevInst || {};
(() => {
  const I = G.DevInst, h = (...a) => G.h(...a);
  const Dev = () => G.Dev;
  I.MAX = 7;
  I.ids = () => Array.from({ length: I.MAX }, (_, k) => 'devinst' + (k + 1));
  const GRPS = ['pay', 'spd', 'res', 'idle', 'fight', 'luck', 'show', 'duel', 'skip', 'quest', 's3'];
  // 묶음별 화면 색(어두운 게임 화면 + 강조색)
  const TINT = { pay: ['#16261f', '#3ddc97'], spd: ['#2b2340', '#f2c94c'], res: ['#2a2a1a', '#ffd34d'], idle: ['#1d2b24', '#7be0a0'], fight: ['#2d1c22', '#ff6b6b'], luck: ['#241d33', '#c89bff'],
    show: ['#2e2416', '#ffb84d'], duel: ['#1c2333', '#66a6ff'], skip: ['#24191c', '#ff8a5c'], quest: ['#22261a', '#d8e07a'], s3: ['#1a2629', '#4fd1e8'] };
  const st = {};   // 창 번호 → { el, cv, sig }
  const world = () => I.world || G.WM.world;

  // 칸 수가 늘면 아직 한 번도 안 연 작은 창을 연다(닫은 창은 그대로 — 칸은 창과 상관없이 돈다)
  I.sync = w => {
    if (!w || !w.dev || !Array.isArray(w.dev.slots) || !G.WM.root) return 0;
    let opened = 0;
    const n = Math.min(w.dev.slots.length - 1, I.MAX), vw = G.WM.root.clientWidth, vh = G.WM.root.clientHeight;
    for (let i = 1; i <= n; i++) {
      const id = 'devinst' + i;
      if (!w.wm.wins[id]) { G.WM.openApp(id); opened++; }
    }
    // 새 창이 생기면, 플레이어가 옮기지 않은(옛 기본 자리 그대로인) 작은 창은 새 띠 자리로 다시 늘어놓는다
    if (opened) for (let i = 1; i <= n; i++) {
      const r = w.wm.wins['devinst' + i];
      if (!r) continue;
      let home = false;
      for (let k = 1; k <= I.MAX && !home; k++) { const o = G.WM.layoutInst(i, k, vw, vh); home = o.x === r.x && o.y === r.y; }
      if (home) Object.assign(r, G.WM.layoutInst(i, n, vw, vh));
    }
    if (opened) G.WM.sync();
    return opened;
  };
  I.show = i => { const id = 'devinst' + i, w = world(); if (w && w.wm.wins[id] && w.wm.wins[id].open) { G.WM.focus(w.wm, id); G.WM.sync(); } else G.WM.openApp(id); };

  // ── 고르기 팝업(게시판 카드 목록) ──
  I.closePick = () => { if (I.pop) { I.pop.remove(); I.pop = null; document.removeEventListener('pointerdown', I.outside, true); } };
  I.outside = e => { if (I.pop && !I.pop.contains(e.target)) I.closePick(); };
  I.pick = i => {
    const w = world();
    if (!w || !w.dev) return;
    I.closePick();
    const dev = w.dev, cur = dev.slots[i] && dev.slots[i].p;
    const rows = [];
    for (const g of GRPS) {
      const ids = Object.keys(Dev().PROJ).filter(id => Dev().PROJ[id].grp === g);
      if (!ids.length) continue;
      rows.push(h('div.dvi-pg', { text: G.t('dev.board.grp.' + g) }));
      for (const id of ids) {
        const c = Dev().card(w, id), at = dev.slots.findIndex(s => s && s.p === id);
        const sub = c.state === 'gated' ? G.t(c.why.key, c.why.vars) : at >= 0 ? G.t('dev.inst.inSlot', { n: at + 1 }) : G.t('dev.card.st.' + c.state);
        rows.push(h('button.dvi-pr.st-' + c.state + (at === i ? '.cur' : ''), {
          disabled: c.state !== 'open', title: sub,
          onclick: () => { I.closePick(); I.assign(i, id); },
        }, h('b', { text: G.t('mp.f.' + id) }), h('small', { text: sub })));
      }
    }
    const win = w.wm.wins['devinst' + i] || { x: 200, y: 200, w: 240, h: 170 };
    const root = G.WM.root, rw = root.clientWidth, rh = root.clientHeight, pw = 270, ph = Math.min(360, rh - 16);
    const pop = I.pop = h('div.dvi-pop', { style: { left: G.clamp(win.x, 8, rw - pw - 8) + 'px', top: G.clamp(win.y + 30 - ph, 8, rh - ph - 8) + 'px', width: pw + 'px', height: ph + 'px' } },
      h('div.dvi-ph', null, h('span', { text: G.t('dev.inst.pickTitle', { n: i + 1 }) }), h('button.dvi-px', { 'aria-label': 'close', onclick: () => I.closePick() }, '×')),
      h('div.dvi-pl', null, ...rows),
      cur ? h('button.dvi-pclear', { onclick: () => { I.closePick(); I.assign(i, null); } }, G.t('dev.inst.clear')) : null);
    root.append(pop);
    setTimeout(() => document.addEventListener('pointerdown', I.outside, true), 0);
  };
  I.assign = (i, id) => {
    const w = world(), r = Dev().assign(w, i, id);
    if (!r.ok) G.Desktop.toast(G.t(r.why.key, r.why.vars), 'bad');
    else if (id) { G.Desktop.toast(G.t('dev.toast.assign', { name: G.t('mp.f.' + id), n: i + 1 }), 'unlock'); G.Sfx && G.Sfx.play('click'); }
    if (G.Desktop.save) G.Desktop.save();
    if (G.DevView) G.DevView.sig = null;
    for (const k in st) st[k].sig = null;
    G.WM.renderAll();
  };

  // ── 창 ──
  const mount = (i, body, w) => {
    I.world = w;
    const win = body.closest('.win');
    if (win) win.classList.add('win-inst');
    const S = st[i] = { sig: null };
    S.head = h('div.dvn-head');
    S.cv = h('canvas.dvn-cv', { width: 240, height: 92 });
    S.cta = h('button.dvn-cta', { onclick: () => I.pick(i) });
    S.foot = h('div.dvn-foot', null, h('div.dvn-bar', null, S.fill = h('i')), S.nums = h('span.dvn-nums'));
    S.el = h('div.dvn', null, S.head, h('div.dvn-scr', null, S.cv, S.cta), S.foot);
    body.append(S.el);
    render(i, w);
  };
  const slotInfo = (w, i) => {
    const dev = w.dev, s = dev && dev.slots[i], id = s && s.p, nx = id && Dev().next(w, id);
    if (!nx) return { id: null };
    const gate = Dev().gated(w, id, nx.step);
    // v2: 칸 = 진행 바. 개발 속도는 시간으로만(게임 창이 돌거나 메모리 로거가 있을 때)
    const run = !!(G.Clock && (G.Clock.attached ? G.Clock.attached(w) : G.Clock.fanRunning(w))), rate = gate ? 0 : Dev().slotRate(w, i, id) * Dev().runMul(w, run);
    return { id, nx, gate, pts: (dev.prog && dev.prog[nx.key]) || 0, rate, on: rate > 0 };
  };
  const render = (i, w) => {
    const S = st[i];
    if (!S || !w.dev) return;
    if (i >= w.dev.slots.length) { G.WM.close(w.wm, 'devinst' + i); G.WM.sync(); return; }
    const o = slotInfo(w, i);
    const sig = [G.lang, o.id, o.nx && o.nx.key, !!o.gate, o.on].join('|');
    if (sig !== S.sig) {
      S.sig = sig;
      S.el.className = 'dvn' + (o.id ? ' g-' + Dev().PROJ[o.id].grp : ' empty') + (o.gate ? ' stall' : '');
      S.head.replaceChildren(
        h('span.dvn-no', { text: '#' + (i + 1) }),
        h('button.dvn-name', { title: G.t('dev.inst.pick'), onclick: () => I.pick(i) }, o.id ? G.t('mp.f.' + o.id) : G.t('dev.slot.qEmpty')),
        ...(o.id ? [h('span.dvn-tag' + (o.on ? '.mac' : ''), { text: o.on ? '● ' + G.t('dev.inst.run') : G.t('dev.inst.stop') })] : []));
      S.cta.hidden = !!o.id;
      S.cta.textContent = '+ ' + G.t('dev.inst.pick');
      S.foot.hidden = !o.id;
    }
    if (o.id) {
      S.fill.style.width = Math.min(100, o.pts / o.nx.need * 100).toFixed(1) + '%';
      S.nums.textContent = o.gate ? '⚠ ' + G.t(o.gate.key, o.gate.vars) : G.fmt(Math.floor(o.pts)) + '/' + G.fmt(o.nx.need) + ' · ' + (o.on ? G.DevView.fmt.eta(Math.max(0, o.nx.need - o.pts) / o.rate) : G.t('dev.slot.stop'));
    }
    draw(S.cv, o, i);
  };

  // ── 장면(코드로 그림). f = 시계 프레임 번호(250ms마다), 창마다 위상을 어긋나게 ──
  const draw = (cv, o, i) => {
    const c = cv.getContext && cv.getContext('2d');
    if (!c) return;
    const W = cv.width, H = cv.height, f = (Math.floor(Date.now() / 250) % 1e6) + i * 3;   // 작은 수로(비트 연산이 넘치지 않게)
    const grp = o.id ? Dev().PROJ[o.id].grp : null, [bg, ac] = grp ? TINT[grp] || TINT.res : ['#15171c', '#59606d'];
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, bg); g.addColorStop(1, '#0c0d10');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (!o.id) { noise(c, W, H, f); return; }
    c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(0, H - 18, W, 1);
    const run = !o.gate && o.on;
    (SCENE[grp] || SCENE.fight)(c, W, H, run ? f : 0, ac);
    // 위 HUD: 빌드 중 표시
    c.font = 'bold 9px ui-monospace, monospace'; c.textBaseline = 'top';
    c.fillStyle = o.on ? (f % 2 ? '#5fd38d' : '#2a6b45') : '#7a2a2a';
    c.beginPath(); c.arc(9, 9, 3, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.75)';
    c.fillText(o.on ? 'BUILD' : 'IDLE', 16, 5);
    c.textAlign = 'right'; c.fillText('x' + (1 + ((f >> 2) % 3)) + '.0', W - 6, 5); c.textAlign = 'left';
    if (!run) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, 0, W, H); c.fillStyle = '#f5b84b'; c.textAlign = 'center'; c.fillText('PAUSED', W / 2, H / 2 - 5); c.textAlign = 'left'; }
    // 주사선
    c.fillStyle = 'rgba(0,0,0,.18)';
    for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
  };
  const noise = (c, W, H, f) => {
    let s = f * 7919;
    for (let k = 0; k < 220; k++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      c.fillStyle = 'rgba(255,255,255,' + ((s % 100) / 600) + ')';
      c.fillRect(s % W, (s >> 8) % H, 2, 2);
    }
    c.fillStyle = 'rgba(255,255,255,.35)'; c.font = 'bold 10px ui-monospace, monospace'; c.textAlign = 'center'; c.textBaseline = 'top';
    c.fillText(G.t('dev.inst.nosig'), W / 2, 10); c.textAlign = 'left';
  };
  // 작은 용사(네모 몸 + 머리 + 칼)
  const hero = (c, x, y, ac, swing) => {
    c.fillStyle = '#f1d3b0'; c.fillRect(x + 3, y - 22, 8, 8);
    c.fillStyle = '#3d6fd8'; c.fillRect(x + 1, y - 14, 12, 10);
    c.fillStyle = '#2a2f3a'; c.fillRect(x + 2, y - 4, 4, 4); c.fillRect(x + 8, y - 4, 4, 4);
    c.strokeStyle = '#dfe6f0'; c.lineWidth = 2; c.beginPath();
    if (swing) { c.moveTo(x + 13, y - 12); c.lineTo(x + 26, y - 20); } else { c.moveTo(x + 13, y - 10); c.lineTo(x + 16, y - 24); }
    c.stroke();
  };
  const blob = (c, x, y, col, hit, bob) => {
    c.fillStyle = hit ? '#ffffff' : col;
    c.beginPath(); c.ellipse(x, y - 8 - bob, 13, 10 + bob, 0, 0, 7); c.fill();
    c.fillStyle = '#111'; c.fillRect(x - 5, y - 12 - bob, 3, 3); c.fillRect(x + 3, y - 12 - bob, 3, 3);
  };
  const txt = (c, s, x, y, col, size) => { c.fillStyle = col; c.font = 'bold ' + (size || 10) + 'px ui-monospace, monospace'; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); };
  const GY = 74;   // 땅
  const SCENE = {
    fight: (c, W, H, f, ac) => {
      const ph = f % 4;
      hero(c, 60 + (ph === 1 ? 10 : 0), GY, ac, ph === 1);
      blob(c, 160, GY, '#7bd389', ph === 1, ph % 2);
      if (ph === 1) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(140, GY - 14, 18, -1.2, 0.6); c.stroke(); }
      if (ph >= 1) txt(c, '-' + (120 + (f * 37) % 880), 150, GY - 26 - ph * 5, ac, 11);
      c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(140, 20, 44, 4); c.fillStyle = ac; c.fillRect(140, 20, 44 - (f * 6) % 44, 4);
    },
    idle: (c, W, H, f, ac) => {
      const open = f % 2;
      c.fillStyle = '#8a5a2b'; c.fillRect(100, GY - 22, 40, 22);
      c.fillStyle = '#b07a3e'; c.fillRect(98, GY - 30 - (open ? 8 : 0), 44, 9);
      c.fillStyle = '#ffd34d'; c.fillRect(117, GY - 16, 6, 6);
      for (let k = 0; k < 5; k++) {
        const t = (f + k * 2) % 8, x = 104 + k * 8 + (k % 2 ? t : -t);
        txt(c, k % 2 ? '◆' : '●', x, GY - 30 - t * 5, k % 2 ? '#8be9ff' : ac, 9);
      }
      txt(c, '+' + (10 + f % 90), 150, GY - 34, ac);
      hero(c, 40, GY, ac, false);
    },
    res: (c, W, H, f, ac) => {
      const n = 1 + f % 8;
      for (let k = 0; k < n; k++) { c.fillStyle = k % 2 ? '#e8b923' : ac; c.fillRect(120, GY - 5 - k * 5, 22, 4); }
      txt(c, '+G', 148, GY - 8 - n * 5, ac);
      hero(c, 50, GY - (f % 4 === 0 ? 4 : 0), ac, false);
      if (f % 4 < 2) txt(c, 'LV↑', 44, GY - 30, '#7be0a0');
      txt(c, 'Lv ' + (10 + (f >> 2) % 90), 180, 30, 'rgba(255,255,255,.6)', 9);
    },
    luck: (c, W, H, f, ac) => {
      for (let k = 0; k < 3; k++) {
        const a = ((f + k * 3) % 8) / 8 * Math.PI * 2, s = Math.cos(a), cx = 70 + k * 50, w = Math.abs(s) * 18;
        c.fillStyle = s >= 0 ? '#3a2d55' : (k === 1 ? '#ffd34d' : ac);
        c.fillRect(cx - w, GY - 52, w * 2, 44);
        if (s < 0 && w > 8) txt(c, k === 1 ? 'SSR' : 'R', cx - (k === 1 ? 9 : 3), GY - 26, '#1a1426', 10);
        else if (w > 6) { c.strokeStyle = ac; c.lineWidth = 1; c.strokeRect(cx - w + 3, GY - 49, w * 2 - 6, 38); }
      }
    },
    show: (c, W, H, f, ac) => {
      const b = f % 2 ? 3 : 0;
      c.fillStyle = ac; c.beginPath(); c.moveTo(96, GY - 20 - b); c.lineTo(102, GY - 42 - b); c.lineTo(112, GY - 28 - b); c.lineTo(120, GY - 46 - b);
      c.lineTo(128, GY - 28 - b); c.lineTo(138, GY - 42 - b); c.lineTo(144, GY - 20 - b); c.closePath(); c.fill();
      txt(c, 'VIP ' + (1 + (f >> 1) % 15), 100, GY - 6, '#fff', 11);
      for (let k = 0; k < 4; k++) { const t = (f + k * 3) % 9; txt(c, '$', 60 + k * 36, GY - 10 - t * 5, k % 2 ? '#7be0a0' : ac, 12); }
    },
    duel: (c, W, H, f, ac) => {
      const ph = f % 4, near = ph === 2 ? 14 : 0;
      hero(c, 60 + near, GY, ac, ph === 2);
      c.save(); c.translate(190 - near, 0); c.scale(-1, 1); hero(c, 0, GY, ac, ph === 2); c.restore();
      if (ph === 2) { c.fillStyle = '#fff'; c.beginPath(); c.arc(120, GY - 20, 7, 0, 7); c.fill(); }
      txt(c, 'VS', 110, 34, ph % 2 ? ac : 'rgba(255,255,255,.4)', 12);
      txt(c, 'W ' + (f >> 2) % 999, 186, 30, 'rgba(255,255,255,.55)', 9);
    },
    skip: (c, W, H, f, ac) => {
      const ph = f % 4;
      c.fillStyle = '#5b2a3a'; c.fillRect(140, GY - 50, 36, 50); c.fillStyle = '#ff5d5d'; c.fillRect(148, GY - 42, 6, 6); c.fillRect(162, GY - 42, 6, 6);
      if (ph < 2) hero(c, 70, GY, ac, ph === 1); else { c.fillStyle = '#3d6fd8'; c.fillRect(66, GY - 8, 22, 8); }
      if (ph >= 2) txt(c, ph === 2 ? 'LOSE' : 'RETRY', 64, 38, ac, 11);
      txt(c, '×' + (1 + (f >> 2) % 99), 190, 30, 'rgba(255,255,255,.55)', 9);
    },
    quest: (c, W, H, f, ac) => {
      for (let k = 0; k < 4; k++) {
        const x = 46 + k * 42, done = (f >> 1) % 5 > k;
        c.fillStyle = '#e9dcb0'; c.fillRect(x, GY - 46, 30, 36);
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 5, GY - 38, 20, 2); c.fillRect(x + 5, GY - 32, 16, 2);
        if (done) txt(c, '✓', x + 9, GY - 16, '#2f8a4c', 14);
      }
    },
    s3: (c, W, H, f, ac) => {
      const icons = ['▲', '●', '■', '◆', '♦', '✦'];
      c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(20, GY - 8, W - 40, 8);
      for (let k = 0; k < 6; k++) {
        const x = 20 + ((k * 40 + f * 8) % (W - 40));
        txt(c, icons[k], x, GY - 12, k % 2 ? ac : '#e8e8e8', 14);
      }
      hero(c, 110, GY - 18, ac, f % 2 === 1);
    },
    pay: (c, W, H, f, ac) => {   // 결제 우회: 가격표가 ₩0으로 깨진다
      txt(c, f % 4 < 2 ? '₩4,900' : '₩0', 120, GY - 24, f % 4 < 2 ? 'rgba(255,255,255,.5)' : ac, 16);
      c.strokeStyle = ac; c.lineWidth = 2; c.beginPath(); c.moveTo(80, GY - 30); c.lineTo(160, GY - 20); c.stroke();
    },
    spd: (c, W, H, f, ac) => {
      c.strokeStyle = ac; c.lineWidth = 2; c.beginPath(); c.arc(120, GY - 28, 22, 0, 7); c.stroke();
      const a = f * 0.9;
      c.beginPath(); c.moveTo(120, GY - 28); c.lineTo(120 + Math.cos(a) * 17, GY - 28 + Math.sin(a) * 17); c.stroke();
      txt(c, '▶▶', 160, GY - 24, f % 2 ? ac : 'rgba(255,255,255,.4)', 12);
    },
  };

  I.app = i => ({
    id: 'devinst' + i, group: 'devinst', icon: 'desk_fantasy', glyph: '⚔',
    title: () => G.t('dev.inst.title', { n: i + 1 }),
    rect: (vw, vh) => { const w = world(), n = w && w.dev ? Math.min(I.MAX, w.dev.slots.length - 1) : I.MAX; return G.WM.layoutInst(i, n, vw, vh); },
    mount: (body, w) => mount(i, body, w), render: w => render(i, w), relabel: w => { if (st[i]) st[i].sig = null; render(i, w); },
    onClose: () => { if (I.pop) I.closePick(); },
  });
})();
