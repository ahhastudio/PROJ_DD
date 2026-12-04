'use strict';
// 창 관리자. 위쪽은 DOM 없는 상태 모델(시험 대상), 아래쪽은 그 상태를 DOM 창으로 그리는 부분.
G.WM = G.WM || {};
(() => {
  const W = G.WM;
  const DEF = { x: 80, y: 60, w: 520, h: 420 };

  // ── 상태 모델 ── wins: { id: {x, y, w, h, open, min, z, max?} } — max = 최대화(창 영역을 꽉 채움, x · y · w · h는 되돌릴 자리로 남는다)
  W.newState = () => ({ wins: {}, topZ: 0 });
  // 처음 여는 창을 최대화로 열까(main.js가 정한다 — 책상 장면의 개발 도구 IDE). 기본은 아니오
  W.maxDefault = () => false;
  W.open = (s, id, rect) => {
    const fresh = !s.wins[id];
    const w = s.wins[id] || (s.wins[id] = Object.assign({ open: false, min: false, z: 0 }, DEF, rect || {}));
    if (fresh && W.maxDefault(id)) w.max = true;
    w.open = true; w.min = false; w.z = ++s.topZ;
    return w;
  };
  W.maximize = (s, id, on) => {
    const w = s.wins[id]; if (!w) return;
    if (on == null ? !w.max : on) w.max = true; else delete w.max;
  };
  // 책상 장면 첫 실행(새 게임 · 옛 저장 모두 한 번): 개발 도구가 모니터의 큰 화면 — 최대화로 바꿔 둔다. 그 뒤 되돌리면 그대로
  W.deskMaxOnce = s => {
    if (!s || !s.wins || s.deskMax) return false;
    s.deskMax = true;
    if (s.wins.devtools) s.wins.devtools.max = true;
    return true;
  };
  W.close = (s, id) => { if (s.wins[id]) s.wins[id].open = false; };
  W.minimize = (s, id) => { if (s.wins[id]) s.wins[id].min = true; };
  W.focus = (s, id) => { if (s.wins[id]) { s.wins[id].z = ++s.topZ; s.wins[id].min = false; } };
  // 제목줄이 화면 밖으로 완전히 나가지 않게: x ∈ [−w+80, viewW−80], y ∈ [0, viewH−40]
  W.move = (s, id, x, y, viewW, viewH) => {
    const w = s.wins[id]; if (!w) return;
    w.x = G.clamp(Math.round(x), -w.w + 80, viewW - 80);
    w.y = G.clamp(Math.round(y), 0, viewH - 40);
  };
  // 기본 배치(처음 열 때만 쓴다, 그 뒤는 저장된 자리). vw · vh = 창 영역(작업 표시줄 뺀 크기).
  //   왼쪽 아이콘 줄 → 게임(세로) → 오른쪽 영역에 개발 도구 · ModPal.
  //   넓으면(오른쪽 영역 ≥ 1360) 둘을 나란히. 좁으면 계단식: ModPal은 오른쪽 위, 개발 도구는 한 줄(38px) 아래 왼쪽에 —
  //   어느 창이 앞에 와도 두 제목줄과 몸통 일부가 보인다(ModPal 제목줄은 개발 도구 위, 개발 도구 제목줄 왼쪽은 ModPal 왼쪽).
  W.LEFT = 104; W.GAP = 8; W.TITLE = 30;
  //   작은 화면(가로 1100 아래 — 사양 업그레이드 첫 단계의 작은 모니터 안): 개발 도구를 줄이지 않고 게임 창 오른쪽 일부를 덮는다(눌러서 앞으로).
  W.layout = (vw, vh) => {
    vw = Math.max(640, vw || 1280); vh = Math.max(500, vh || 676);
    const g = W.GAP, H = vh - g * 2;
    if (vw < 1100) {
      const fh = Math.min(720, H), fw = G.clamp(Math.round(fh * 0.6), 320, 380);
      const dx = W.LEFT + 150, mw = Math.min(520, vw - W.LEFT - g * 2 - 120);
      return { fantasy: { x: W.LEFT, y: g, w: fw, h: fh },
        devtools: { x: dx, y: g + W.TITLE + 8, w: vw - dx - g, h: H - W.TITLE - 8 },
        modpal: { x: vw - g - mw, y: g, w: mw, h: Math.min(Math.round(H * 0.64), 480) } };
    }
    const fh = Math.min(720, H), fw = G.clamp(Math.min(Math.round(fh * 0.6), Math.round((vw - W.LEFT) * 0.34)), 360, 420);
    const fantasy = { x: W.LEFT, y: g, w: fw, h: fh };
    const dx = fantasy.x + fw + g, avail = vw - dx - g;
    if (avail >= 1360) {
      let mw = G.clamp(Math.round(avail * 0.4), 540, 880);
      const dw = Math.min(1240, avail - mw - g);
      mw = Math.min(880, avail - dw - g);
      return { fantasy, devtools: { x: dx, y: g, w: dw, h: H }, modpal: { x: dx + dw + g, y: g, w: mw, h: Math.min(H, 900) } };
    }
    const off = Math.round(avail * 0.18), peek = Math.max(96, Math.round(avail * 0.14));
    const modpal = { x: dx + off, y: g, w: avail - off, h: Math.min(Math.round(H * 0.64), 520) };
    const devtools = { x: dx, y: g + W.TITLE + 8, w: avail - peek, h: H - W.TITLE - 8 };
    return { fantasy, devtools, modpal };
  };
  // 작은 게임 창(다중 실행기 칸 i = 1..n): 240×170. 바탕화면 아래쪽 띠에 계단식으로 —
  //   게임 창은 덮지 않고(큰 화면은 게임 창 아래 빈 곳부터, 작은 화면은 게임 창 오른쪽부터), 개발 도구 · ModPal은 아래 170px 남짓만 가린다.
  //   다 안 들어가면 겹쳐(오른쪽이 위) 조금씩 올라간다.
  W.INST = { w: 240, h: 170 };
  W.layoutInst = (i, n, vw, vh) => {
    vw = Math.max(900, vw || 1280); vh = Math.max(500, vh || 676);
    const g = W.GAP, f = W.layout(vw, vh).fantasy, iw = W.INST.w, ih = W.INST.h;
    // 게임 창 아래가 비어 있으면(큰 화면) 띠를 게임 창 왼쪽 끝부터 — 아니면 게임 창 오른쪽부터
    const below = f.y + f.h + g <= vh - g - ih - 60, x0 = below ? f.x : f.x + f.w + g, avail = vw - g - x0;
    n = Math.max(1, Math.min(7, n | 0)); i = G.clamp(i | 0, 1, n);
    const step = n > 1 ? Math.min(iw + g, Math.floor((avail - iw) / (n - 1))) : 0;
    const rise = step < iw + g ? 10 : 0;
    return { x: x0 + (i - 1) * step, y: vh - g - ih - (i - 1) * rise, w: iw, h: ih };
  };
  W.rectOf = (app, vw, vh) => (typeof app.rect === 'function' ? app.rect(vw, vh) : app.rect);
  // 창 하나를 보기 안으로(이미 들어가면 그대로) — 새 객체
  W.fitRect = (r, vw, vh) => {
    const w = Math.min(r.w, vw), h = Math.min(r.h, vh);
    let x = r.x, y = r.y;
    if (x + w > vw) x = Math.max(0, vw - w);
    if (y + h > vh) y = Math.max(0, vh - h);
    return { x, y: Math.max(0, y), w, h };
  };
  // 바탕화면 크기가 바뀔 때(사양 업그레이드로 화면이 커짐 · 화면 효과 끄기): 처음 자리 그대로인 창은 새 크기의 처음 자리로,
  //   옮긴 창은 비율대로 늘리고 줄인다(되돌려도 거의 제자리). defOld · defNew = { id: 처음 자리 }(맞춘 값)
  const okSize = v => v && v.w > 0 && v.h > 0;
  const same = (a, b) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
  W.rescale = (s, from, to, defOld, defNew) => {
    if (!s || !s.wins || !okSize(from) || !okSize(to) || (from.w === to.w && from.h === to.h)) return;
    const rx = to.w / from.w, ry = to.h / from.h;
    for (const id in s.wins) {
      const w = s.wins[id], d0 = defOld && defOld[id], d1 = defNew && defNew[id];
      const r = d0 && d1 && same(w, d0) ? d1
        : W.fitRect({ x: Math.round(w.x * rx), y: Math.round(w.y * ry), w: Math.round(w.w * rx), h: Math.round(w.h * ry) }, to.w, to.h);
      Object.assign(w, { x: r.x, y: r.y, w: r.w, h: r.h });
    }
  };

  W.top = s => {
    let best = null, z = -1;
    for (const id in s.wins) { const w = s.wins[id]; if (w.open && !w.min && !w.ext && w.z > z) { z = w.z; best = id; } }   // ext = 창이 아닌 앱(책상 장면의 핸드폰 게임)
    return best;
  };

  // ── DOM ── (브라우저에서만)
  // 좁은 화면(휴대폰): 창 하나가 화면을 꽉 채우고, 작업 표시줄로 전환한다
  W.isMobile = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 760px)').matches;
  // app: { id, titleKey | title(), icon, rect, mount(bodyEl, world), render(world), onClose? }
  W.apps = {};
  W.els = {};
  W.suffix = {};   // 창 제목 뒤 붙임 { id: ' (…)' } — 화면 전용, 상태 모델 밖이라 저장 안 됨
  W.register = app => { W.apps[app.id] = app; };

  W.mountDOM = (root, world, onChange) => {
    W.root = root; W.world = world; W.onChange = onChange || (() => {});
    if (typeof matchMedia !== 'undefined') matchMedia('(max-width: 760px)').addEventListener('change', () => W.sync());
    for (const id in world.wm.wins) if (world.wm.wins[id].open && W.apps[id]) W.ensureEl(id);
    W.sync();
  };

  W.ensureEl = id => {
    if (W.els[id]) return W.els[id];
    const app = W.apps[id], st = W.world.wm;
    const el = document.createElement('section');
    el.className = 'win win-' + id;
    el.innerHTML = `<header class="win-title"><span class="win-icon"></span><span class="win-name"></span>
      <span class="win-btns"><button class="wb-min" aria-label="minimize">_</button><button class="wb-max" aria-label="maximize">□</button><button class="wb-x" aria-label="close">×</button></span></header>
      <div class="win-body"></div>`;
    W.root.appendChild(el);
    W.els[id] = el;
    const head = el.querySelector('.win-title');
    el.addEventListener('pointerdown', () => { W.focus(st, id); W.sync(); }, true);
    el.querySelector('.wb-min').onclick = e => { e.stopPropagation(); W.minimize(st, id); W.sync(); W.onChange(); };
    const toggleMax = () => { W.maximize(st, id); W.focus(st, id); W.sync(); W.onChange(); };
    el.querySelector('.wb-max').onclick = e => { e.stopPropagation(); toggleMax(); };
    head.addEventListener('dblclick', e => { if (!e.target.closest('button') && !W.isMobile()) toggleMax(); });
    el.querySelector('.wb-x').onclick = e => { e.stopPropagation(); W.close(st, id); if (app.onClose) app.onClose(W.world); W.sync(); W.onChange(); };
    // 제목줄 끌기
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || W.isMobile()) return;
      // 화면 배율(책상 장면 앉은 시점의 3D 모니터 안): 손가락이 움직인 만큼 창이 따라오게 나눈다(평평하면 1)
      const k = G.uiScale ? G.uiScale(W.root) : 1;
      const w = st.wins[id];
      let sx = e.clientX / k - w.x, sy = e.clientY / k - w.y, maxed = !!w.max;
      head.setPointerCapture(e.pointerId);
      // 자리(상태)와 그림이 함께 바로 바뀐다(사양 단계로 끊지 않음, 2026-12-04)
      const mv = ev => {
        if (maxed) {   // 최대화된 창을 끌면 되돌린 크기로 손가락 아래에 붙어 따라온다(보통 바탕화면처럼)
          if (Math.abs(ev.clientX - e.clientX) + Math.abs(ev.clientY - e.clientY) < 6 * k) return;
          const vw = W.root.clientWidth || w.w, px = e.clientX / k;
          sx = Math.round(w.w * G.clamp(px / vw, 0, 1)); sy = Math.min(sy, 20);
          W.maximize(st, id, false); maxed = false; W.place(id);
        }
        W.move(st, id, ev.clientX / k - sx, ev.clientY / k - sy, W.root.clientWidth, W.root.clientHeight); W.place(id);
      };
      const up = () => { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); W.place(id); W.onChange(); };
      head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up);
    });
    app.mount(el.querySelector('.win-body'), W.world);
    return el;
  };

  W.place = id => {
    const el = W.els[id], w = W.world.wm.wins[id];
    if (!el || !w) return;
    const mx = !!w.max && !W.isMobile();
    if (mx) { el.style.left = el.style.top = '0px'; el.style.width = el.style.height = '100%'; }
    else { el.style.left = w.x + 'px'; el.style.top = w.y + 'px'; el.style.width = w.w + 'px'; el.style.height = w.h + 'px'; }
    el.style.zIndex = 10 + w.z;
    el.classList.toggle('max', mx);
    const mb = el.querySelector('.wb-max'); if (mb) mb.setAttribute('aria-label', mx ? 'restore' : 'maximize');
    el.hidden = !w.open || w.min || (W.isMobile() && W.top(W.world.wm) !== id);
    el.classList.toggle('active', W.top(W.world.wm) === id);
  };

  W.openApp = id => {
    // 책상 장면: 방치 용사단은 핸드폰 — 아이콘 · 안내 단추는 핸드폰 초점으로. 핸드폰을 보다가 PC 앱을 열면 모니터로
    if (G.Desk && G.Desk.on) {
      if (id === 'fantasy') { G.Desk.focus('phone'); return; }
      if (G.Desk.mode === 'phone') G.Desk.focus('monitor');
    }
    const app = W.apps[id]; if (!app) return;
    // 첫 실행 안내 토스트는 창이 열리면 치운다(출석 팝업을 가리지 않게)
    document.querySelectorAll('.toast[data-key^="app.hint"]').forEach(t => t.remove());
    const vw = W.root.clientWidth, vh = W.root.clientHeight, r = W.rectOf(app, vw, vh);
    W.open(W.world.wm, id, r && vw > 0 && vh > 0 ? W.fitRect(r, vw, vh) : r);
    W.ensureEl(id); W.sync(); W.onChange();
    W.popIn(W.els[id]);
  };
  // 창 열림 연출(.win-in, css/desktop.css): 사양이 낮으면 수수하고, 높으면 빠르고 화려하다(fx-2 · fx-3)
  W.popIn = el => {
    if (!el || el.hidden) return;
    el.classList.remove('win-in'); void el.offsetWidth; el.classList.add('win-in');
    const off = e => { if (e && e.target !== el) return; el.classList.remove('win-in'); el.removeEventListener('animationend', off); };
    el.addEventListener('animationend', off); setTimeout(off, 900);
  };

  W.sync = () => {
    for (const id in W.els) {
      const app = W.apps[id], el = W.els[id];
      el.querySelector('.win-name').textContent = (app.title ? app.title(W.world) : G.t(app.titleKey)) + (W.suffix[id] || '');
      el.querySelector('.win-icon').replaceChildren(G.Assets ? G.Assets.iconEl(app.icon, app.glyph) : '');
      W.place(id);
    }
  };

  W.renderAll = () => {
    for (const id in W.els) {
      const w = W.world.wm.wins[id];
      if (w && w.open && W.apps[id].render) W.apps[id].render(W.world);   // 최소화돼도 상태는 갱신(게임은 계속 돈다)
    }
  };
})();
