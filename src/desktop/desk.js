'use strict';
// 책상 장면(2026-12-04 책상 구도 설계서 · 시험 화면 .superpowers/preview/desk를 옮김): 방 안 책상을 2.5D(CSS 3D)로 그리고
//   모니터 화면 = 진짜 PC 바탕화면(#desktop: 아이콘 · 작업 표시줄 · 개발 도구 · ModPal 창), 핸드폰 화면 = 진짜 방치 용사단(G.FanView),
//   키보드 = 개발 도구가 한 글자 칠 때마다 그 키가 눌림(G.Keys 타건음), USB 케이블 = 트레이너가 게임에 붙는 순간(G.Usb).
//
// 카메라: 처음 게임이면 방에 들어와 앉는 장면(건너뛰기) → 앉은 시점(핸드폰 + 모니터가 화면 폭 90% 넘게) · 핸드폰 · 모니터 초점.
//   초점에 닿으면 3D를 내려놓는다(.dk-flat): 그 기기를 position:fixed + 2D scale로 같은 자리에 — 글이 또렷하고 누르기가 정확하다.
//   화면 속 내용(바탕화면 · 게임)의 크기(I)는 초점 시점에서 1:1 픽셀이 되게 고른다 → 평평한 초점에서 지금까지와 똑같이 동작.
//   좁은 화면(<700px): 모니터 초점은 바탕화면을 화면 전체(세로)로 띄운다(.dk-hostonly), 처음엔 핸드폰 초점.
// 누르기: 앉은 시점에서도 화면 속 단추 · 창은 그대로 눌린다(브라우저가 3D 변환을 지나 맞춘다). 기기 테두리나 빈 곳을 누르면 그 기기로 초점.
//   좌표를 직접 쓰는 곳(창 끌기 · 튜토리얼 구멍 등)은 G.uiScale(el)로 화면 배율을 나눈다.
// DOM 없는 규칙(USB · 모양 · 축 열림)은 src/core/desk_rules.js. 봇 · 시험은 이 파일을 안 쓴다.
G.Desk = G.Desk || {};
(() => {
  const D = G.Desk;
  D.on = false;
  const P = 1150, START = { x: 760, y: -80, z: 2560, yaw: 5, pitch: -15 };
  const RM = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r) => (r || D.root).querySelector(s);
  const t = (k, v) => G.t(k, v);
  let K = 1, CAMH = 900, VW = 1280, VH = 720;
  let cam = { x: 800, y: 450, z: 1500, yaw: 0, pitch: 0 }, camFrom = null, camTo = null, camT0 = 0, camDur = 0, intro = null;
  D.mode = 'seated'; D.flat = false;
  const E = {};

  // 화면 배율(좌표 → 요소 안 px): 평평한 초점에서는 1, 앉은 시점 · 이동 중에는 대략값. 3D가 아닌 바탕(봇 · 시험)에서는 1
  G.uiScale = el => {
    if (!el || !el.getBoundingClientRect || !el.offsetWidth) return 1;
    const s = el.getBoundingClientRect().width / el.offsetWidth;
    return s > 0.01 && isFinite(s) ? s : 1;
  };
  D.narrow = () => VW < 700;
  D.calm = () => RM() || !!(G.Desktop && G.Desktop.fxOff && G.Desktop.fxOff());
  // 핸드폰(방치 용사단) 연출 단계 0~3 — 방치 용사단 화면 코드는 사양 단계를 직접 읽지 않고 이것만 본다(규칙은 G.Spec.phoneFx).
  //   책상 장면: 핸드폰은 PC와 다른 기기 → 처음부터 최상. ?nodesk: 게임이 PC 창이라 PC 단계 fx를 따른다.
  //   움직임 줄이기 · 「화면 효과 끄기」는 사용자 선택이라 어디서든 0.
  D.isPhone = () => !!D.on;
  D.phoneFx = () => {
    const S = G.Spec, st = G.Desktop && G.Desktop.specShown != null ? G.Desktop.specShown : 0;
    const pc = S && G.Desktop && G.Desktop.el ? S.look(st).fx : 3;   // 바탕화면이 없으면(봇 · 시험) 최상
    return S ? S.phoneFx(D.isPhone(), pc, D.calm()) : (D.calm() ? 0 : 3);
  };

  const ROOM = `
<div class="dk-cam"><div class="dk-world">
  <div class="dk-floor"></div><div class="dk-floor mid"></div><div class="dk-floor near"></div><div class="dk-rug"></div><div class="dk-wallup"></div>
  <div class="dk-wall">
    <div class="dk-poster"><i></i><b>LEVEL UP</b></div>
    <div class="dk-curtain l"></div><div class="dk-window"><div class="stars"></div><div class="moon"></div><div class="city"></div></div><div class="dk-curtain r"></div>
    <div class="dk-wnote" data-t="desk.note.d30" style="left:2190px;top:1250px;transform:rotate(-5deg)"></div>
    <div class="dk-wnote" data-t="desk.note.bugs" style="left:2210px;top:1400px;transform:rotate(4deg);background:var(--note2)"></div>
    <div class="dk-shelf"></div><div class="dk-books"></div>
    <svg class="dk-plant" viewBox="0 0 90 120" aria-hidden="true"><path d="M45 70C30 50 10 50 4 30c20 0 34 14 41 36M45 70c8-24 22-40 40-44-2 22-20 32-40 44M45 68c-6-26 0-44 6-60 10 20 6 40-6 60" fill="var(--leaf)"/><path d="M22 70h46l-6 50H28z" fill="var(--pot)"/></svg>
  </div>
  <div class="dk-leg l"></div><div class="dk-leg r"></div><div class="dk-desk back"></div><div class="dk-desk front"></div><div class="dk-apron"></div>
  <div class="dk-mat"></div><div class="dk-foot"></div>
  <svg class="dk-lamp" viewBox="0 0 240 400" aria-hidden="true"><defs><radialGradient id="dkLg" cx=".3" cy=".25" r=".7"><stop offset="0" stop-color="var(--lamp-desk)"/><stop offset="1" stop-color="transparent"/></radialGradient></defs><path d="M60 150 L-60 400 L170 400 Z" fill="url(#dkLg)" opacity=".8"/><ellipse cx="170" cy="392" rx="58" ry="10" fill="var(--stand)"/><path d="M170 388 L150 230 L60 120" stroke="var(--stand-hi)" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="150" cy="230" r="8" fill="var(--stand)"/><path d="M30 92 L104 118 L84 172 L10 146 Z" fill="var(--stand-hi)"/><path d="M84 172 L10 146" stroke="var(--cream)" stroke-width="6" stroke-linecap="round"/><ellipse cx="47" cy="160" rx="30" ry="9" transform="rotate(20 47 160)" fill="var(--cream)" opacity=".8"/></svg>
  <div class="dk-neck"></div><div class="dk-lightbar"></div><div class="dk-pstand"></div>
  <section class="dk-phone"><div class="dk-pscreen"><div class="dk-fan"></div><div class="dk-notch"></div>
    <div class="dk-ptoast" role="status" aria-live="polite"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v14"/><path d="M8 6l4-4 4 4"/><path d="M6 10v3a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3"/><circle cx="12" cy="20" r="2"/></svg><div><b></b><span></span></div></div>
  </div><div class="dk-pslot"></div></section>
  <section class="dk-monitor"><div class="dk-bezel"><div class="dk-screen"></div>
    <div class="dk-mnote a" data-t="desk.note.patch"></div><div class="dk-mnote b" data-t="desk.note.usb"></div><div class="dk-chinled"></div><div class="dk-knobs"><i></i><i></i></div></div></section>
  <section class="dk-kbd" aria-hidden="true"><div class="dk-keys"></div></section>
  <div class="dk-mouse"></div>
  <svg class="dk-mug" viewBox="0 0 96 96" aria-hidden="true"><path d="M30 18c-6-8 6-12 0-20M46 18c-6-8 6-12 0-20" stroke="rgba(255,255,255,.25)" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M66 40h8a12 12 0 0 1 0 24h-8" stroke="var(--mug-d)" stroke-width="7" fill="none"/><rect x="10" y="26" width="58" height="66" rx="10" fill="var(--mug)"/><ellipse cx="39" cy="28" rx="29" ry="7" fill="var(--mug-d)"/><ellipse cx="39" cy="29" rx="24" ry="5" fill="var(--coffee)"/><rect x="18" y="50" width="20" height="20" rx="4" fill="var(--accent)" opacity=".8"/></svg>
  <div class="dk-deskglow"></div>
  <svg class="dk-cable" viewBox="0 0 1600 900" preserveAspectRatio="none">
    <rect class="dk-port" width="10" height="24" rx="2" fill="var(--port)"/><circle class="dk-portled" r="3"/>
    <path class="cs"/><path class="c"/>
    <g class="dk-plug" tabindex="0" role="button"><circle class="ring" r="34" cx="14" cy="0"/><rect x="-8" y="-5" width="10" height="10" rx="3" fill="var(--plug)" opacity=".85"/><rect x="0" y="-9" width="22" height="18" rx="4" fill="var(--plug)"/><rect x="22" y="-5.5" width="10" height="11" rx="1.5" fill="var(--plug-metal)"/></g>
  </svg>
</div></div>
<div class="dk-chair" aria-hidden="true">
  <svg class="back" viewBox="0 0 400 300"><rect x="40" y="10" width="320" height="300" rx="80" fill="var(--chair)"/><rect x="62" y="30" width="276" height="270" rx="66" fill="var(--chair-hi)"/><rect x="140" y="0" width="120" height="40" rx="20" fill="var(--chair)"/></svg>
  <svg class="arm l" viewBox="0 0 300 160"><path d="M0 160 L0 60 Q0 20 60 18 L260 30 Q300 34 296 70 L280 160 Z" fill="var(--chair)"/><path d="M20 70 Q24 40 70 40 L250 50" stroke="var(--chair-hi)" stroke-width="14" fill="none" stroke-linecap="round"/></svg>
  <svg class="arm r" viewBox="0 0 300 160"><path d="M0 160 L0 60 Q0 20 60 18 L260 30 Q300 34 296 70 L280 160 Z" fill="var(--chair)"/><path d="M20 70 Q24 40 70 40 L250 50" stroke="var(--chair-hi)" stroke-width="14" fill="none" stroke-linecap="round"/></svg>
</div>
<div class="dk-introcap" hidden></div>
<div class="dk-hud">
  <div class="dk-hud-cam" role="group"><button class="dk-btn" data-cam="phone"></button><button class="dk-btn" data-cam="monitor"></button><button class="dk-btn" data-cam="seated"></button></div>
  <div class="dk-hud-tr"><button class="dk-btn dk-skip" hidden></button></div>
  <div class="dk-hud-usb"><button class="dk-btn dk-usb-btn"></button><p class="dk-usbtip"></p></div>
</div>`;

  // ── 세우기 ── desktopEl(#desktop)을 모니터 화면 안으로 옮긴다(아직 아무것도 안 그린 때). 핸드폰 화면 안에 게임 자리(.dk-fan)
  D.mount = (world, save, opts) => {
    D.world = world; D.save = save || (() => {});
    const root = document.createElement('div');
    root.id = 'desk';
    root.innerHTML = ROOM;
    document.body.prepend(root);
    D.root = root;
    Object.assign(E, { cam: $('.dk-cam'), world: $('.dk-world'), phone: $('.dk-phone'), pscreen: $('.dk-pscreen'), fan: $('.dk-fan'), monitor: $('.dk-monitor'), screen: $('.dk-screen'),
      kbd: $('.dk-kbd'), keys: $('.dk-keys'), cable: $('.dk-cable'), cp: $('.dk-cable path.c'), cs: $('.dk-cable path.cs'), plug: $('.dk-plug'), port: $('.dk-port'), portled: $('.dk-portled'),
      toast: $('.dk-ptoast'), introcap: $('.dk-introcap'), skip: $('.dk-skip'), usbBtn: $('.dk-usb-btn'), usbTip: $('.dk-usbtip'), hudCam: $('.dk-hud-cam'),
      chairBack: $('.dk-chair .back'), armL: $('.dk-chair .arm.l'), armR: $('.dk-chair .arm.r') });
    const dt = document.getElementById('desktop');
    E.screen.append(dt);
    E.desktop = dt;
    D.on = true;
    buildKeys();
    D.relabel();
    wire();
    D.setLook(G.Desktop && G.Desktop.specShown != null ? G.Desktop.specShown : stageNow(), false);
    D.layout();
    setCable(G.Usb.on(world) ? 'in' : 'dangle');
    D.syncUsb();
    D.syncFlow();
    // 첫 실행 흐름 핸드폰 단계: 핸드폰 초점에서 시작(걸어 들어오는 장면 없음 · 모니터는 꺼짐 · 카메라 단추 숨김)
    if (D.pre()) { cam = Object.assign({}, target('seated')); D.focus('phone', true); if (G.Flow.stage(world) === 'offer') setTimeout(() => D.wake(true), 0); }   // 팝업이 뜬 직후 껐다 켰으면 바로 책상으로
    else if (opts && opts.intro && !RM()) startIntro();
    else { cam = Object.assign({}, target('seated')); if (D.narrow()) D.focus('phone', true); }
    addEventListener('resize', () => { clearTimeout(D.rt); D.rt = setTimeout(() => D.layout(), 60); });
    requestAnimationFrame(frame);
    return { desktop: dt, fan: E.fan };
  };

  D.relabel = () => {
    if (!D.root) return;
    for (const el of D.root.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
    for (const b of E.hudCam.children) b.textContent = t('desk.cam.' + b.dataset.cam);
    E.skip.textContent = t('desk.skip');
    E.introcap.textContent = t('desk.intro');
    E.plug.setAttribute('aria-label', t('desk.plug'));
    D.root.setAttribute('aria-label', t('desk.label'));
    D.syncUsb();
  };

  const stageNow = () => { const v = G.Desktop && G.Desktop.envNow ? G.Desktop.envNow() : null; return v ? v.stage : 0; };

  // ── 크기 · 자리 ──
  const box = el => ({ l: el.offsetLeft, t: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2 });
  const screenBox = () => {
    const m = box(E.monitor), bz = E.screen.offsetParent === E.monitor ? { l: 0, t: 0 } : { l: E.screen.parentElement.offsetLeft, t: E.screen.parentElement.offsetTop };
    const l = m.l + bz.l + E.screen.offsetLeft, t = m.t + bz.t + E.screen.offsetTop, w = E.screen.offsetWidth, h = E.screen.offsetHeight;
    return { l, t, w, h, x: l + w / 2, y: t + h / 2 };
  };
  const safeTop = () => 44 / K;   // 위 단추 줄(세계 px)
  // 카메라 목표: { x, y, z, yaw, pitch } (z = P / 배율)
  const target = mode => {
    if (mode === 'phone' || mode === 'monitor') {
      // 모니터는 화면(베젤 안)을 맞춘다 — 두꺼운 베젤 때문에 바탕화면이 작아지지 않게. 핸드폰은 몸체째
      const b = mode === 'phone' ? box(E.phone) : screenBox(), top = safeTop(), H = CAMH - top - (mode === 'phone' ? 10 / K : 12 / K);
      const s = mode === 'phone' ? Math.min(0.97 * H / b.h, 0.92 * 1600 / b.w) : Math.min(H / b.h, 0.97 * 1600 / b.w);
      const yc = top + H / 2;
      return { x: b.x, y: b.y - (yc - CAMH / 2) / s, z: P / s, yaw: 0, pitch: 0 };
    }
    // 앉은 시점: 핸드폰 + 모니터가 화면 폭의 90% 넘게(사용자 요청). 위아래가 모자라면 높이에 맞춘다
    const ph = box(E.phone), mo = box(E.monitor);
    const L = Math.min(ph.l, mo.l), R = Math.max(ph.l + ph.w, mo.l + mo.w), T = Math.min(ph.t, mo.t), B = Math.max(ph.t + ph.h, mo.t + mo.h);
    const s = Math.min(0.93 * CAMH / (B - T), 0.965 * 1600 / (R - L));
    // 위아래가 남으면(폭에 맞춘 때) 위쪽 단추 줄 아래에 붙여 남는 높이를 아래로 — 모니터 밑 키보드가 더 보이게
    const slack = Math.max(0, CAMH / s - (B - T)), down = Math.max((B - T) * 0.03, Math.min((B - T) * 0.3, slack / 2 - 40 / K / s));   // 세로로 긴 화면에서 책상 밑까지 내려가지 않게
    return { x: (L + R) / 2, y: (T + B) / 2 + down, z: P / s, yaw: 0, pitch: 0 };
  };
  D.target = target;
  const sOf = c => P / c.z;
  const PBAR = 16;   // 핸드폰 위 상태 줄(노치 자리) — 게임은 그 아래

  // 화면 속 내용 크기: 초점 시점에서 1:1이 되는 크기(최소 폭: 바탕화면 760 · 게임 360). 좁은 화면 모니터는 화면 전체(세로)
  const sizes = () => {
    const sw = E.screen.clientWidth, sh = E.screen.clientHeight, pw = E.pscreen.clientWidth, ph = E.pscreen.clientHeight - PBAR;
    let dw, dh;
    if (D.narrow()) { dw = VW; dh = VH - 44; }
    else { const rw = sw * K * sOf(target('monitor')); dw = Math.max(760, Math.round(rw)); dh = Math.round(dw * sh / sw); }
    const rp = pw * K * sOf(target('phone')), fw = Math.max(360, Math.round(rp)), fh = Math.round(fw * ph / pw);
    return { sw, sh, dw, dh, pw, ph, fw, fh };
  };
  // 내용 놓기(3D 안): 화면에 맞춰 줄이고 가운데
  const placeContent = () => {
    const z = D.sz;
    const c = Math.min(z.sw / z.dw, z.sh / z.dh), ox = (z.sw - z.dw * c) / 2, oy = (z.sh - z.dh * c) / 2;
    Object.assign(E.desktop.style, { width: z.dw + 'px', height: z.dh + 'px', left: ox + 'px', top: oy + 'px', transform: 'scale(' + c + ')' });
    const pc = z.pw / z.fw;
    Object.assign(E.fan.style, { top: PBAR + 'px', width: z.fw + 'px', height: z.fh + 'px', transform: 'scale(' + pc + ')' });
  };
  D.screenSize = () => (D.sz ? { w: D.sz.dw, h: D.sz.dh } : null);

  D.layout = () => {
    VW = innerWidth; VH = innerHeight;
    K = VW / 1600; CAMH = VH / K;
    E.cam.style.height = CAMH + 'px';
    E.cam.style.transform = 'scale(' + K + ')';
    E.world.style.top = ((CAMH - 900) / 2) + 'px';
    D.root.classList.toggle('dk-narrow', D.narrow());
    if (D.flat) setFlat(false);
    const old = D.sz;
    D.sz = sizes();
    placeContent();
    placeCable();
    if (!old || old.dw !== D.sz.dw || old.dh !== D.sz.dh) { if (G.Desktop && G.Desktop.el) G.Desktop.setFrame(G.Desktop.specShown, false); }
    if (!intro) {
      if (camTo) camTo = Object.assign({}, target(D.mode));   // 움직이는 중이면 새 목표로(모양이 바뀌어 자리가 달라졌다)
      else cam = Object.assign({}, target(D.mode));
    }
    if (D.mode !== 'seated' && !intro && !camTo) setFlat(true);
  };

  // ── 모양(사양 단계) ── G.Desktop.applySpec이 부른다
  D.setLook = (stage, anim) => {
    if (!D.on) return;
    const look = G.DeskRule.look(stage);
    const changed = E.world.dataset.look !== look;
    E.world.dataset.look = look;
    E.world.dataset.stage = String(stage);
    if (!changed) return;
    if (D.sz) {
      requestAnimationFrame(() => {
        D.layout();
        if (anim && !D.calm()) swap([E.monitor, E.kbd, $('.dk-neck'), $('.dk-foot'), $('.dk-mat'), $('.dk-mouse'), $('.dk-lightbar')]);
      });
    }
  };
  let swapId = 0;
  const swap = els => {
    if (D.flat) return;
    const id = ++swapId, t0 = performance.now();
    const step = now => {
      if (id !== swapId) return;
      const p = Math.min(1, (now - t0) / 480), e = 1 - Math.pow(1 - p, 3);
      for (const el of els) if (el) { el.style.translate = '0 ' + ((1 - e) * -140) + 'px'; el.style.scale = String(0.9 + 0.1 * e); }
      if (p < 1 && !D.flat) requestAnimationFrame(step); else for (const el of els) if (el) { el.style.translate = ''; el.style.scale = ''; }
    };
    requestAnimationFrame(step);
  };

  // ── 평평한 초점 ──
  const setFlat = on => {
    D.flat = on;
    D.root.classList.toggle('dk-flat', on);
    for (const el of [E.phone, E.monitor]) { el.classList.remove('dk-fixed', 'dk-hostonly'); el.style.left = el.style.top = el.style.transform = ''; }
    if (!on) { placeContent(); return; }
    const c = target(D.mode), s = sOf(c);
    if (D.mode === 'monitor' && D.narrow()) {
      E.monitor.classList.add('dk-hostonly');
      Object.assign(E.desktop.style, { left: '0px', top: '44px', width: D.sz.dw + 'px', height: D.sz.dh + 'px' });
      return;
    }
    const el = D.mode === 'phone' ? E.phone : E.monitor, b = box(el);
    el.classList.add('dk-fixed');
    el.style.left = (K * (800 + (b.l - c.x) * s)) + 'px';
    el.style.top = (K * (CAMH / 2 + (b.t - c.y) * s)) + 'px';
    el.style.transform = 'scale(' + (K * s) + ')';
  };

  // ── 카메라 ──
  const ease = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const moveCam = (to, dur) => {
    if (RM() || dur <= 0) { cam = Object.assign({}, to); camTo = null; arrived(); return; }
    camFrom = Object.assign({}, cam); camTo = Object.assign({}, to); camT0 = performance.now(); camDur = dur;
  };
  const arrived = () => { if (D.mode !== 'seated' && !intro) setFlat(true); };
  // 첫 실행 흐름(G.Flow): pc 단계 전에는 핸드폰만 — 모니터 · 자리로 초점은 막는다
  D.pre = () => !!(G.Flow && D.world && !G.Flow.pc(D.world));
  D.syncFlow = () => {
    if (!D.root || !D.world) return;
    D.root.classList.toggle('dk-pre', D.pre());
  };
  // offer → pc(구매 팝업이 뜨면 저절로, 대사 없음): 핸드폰에서 책상으로 돌아앉는 짧은 이동 → 모니터가 켜진다
  //   (바탕화면 + 최대화된 개발 도구의 「기기를 연결하세요」 덮개). 움직임 줄이기 · 화면 효과 끄기면 바로
  D.wake = instant => {
    const w = D.world;
    if (!w || !G.Flow || !G.Flow.toPc(w)) return false;
    D.save();
    const fast = instant || D.calm();
    D.syncFlow();
    D.root.classList.toggle('dk-waking', !fast);
    clearTimeout(D.wakeT); D.wakeT = setTimeout(() => D.root.classList.remove('dk-waking'), fast ? 0 : 2400);
    D.focus('monitor', fast, 1500);
    if (G.WM && G.WM.apps && G.WM.apps.devtools) setTimeout(() => { G.WM.openApp('devtools'); if (G.GuideView) G.GuideView.render(w); }, fast ? 0 : 400);
    if (G.GuideView) G.GuideView.render(w);
    return true;
  };
  D.focus = (mode, instant, dur) => {
    if (!D.on) return;
    if (mode !== 'phone' && D.pre()) mode = 'phone';
    if (intro) endIntro(true);
    if (D.flat) setFlat(false);
    D.mode = mode;
    E.world.classList.toggle('dk-focus-phone', mode === 'phone');
    E.world.classList.toggle('dk-focus-monitor', mode === 'monitor');
    D.root.classList.toggle('dk-focus-any', mode !== 'seated');
    for (const b of E.hudCam.children) b.classList.toggle('on', b.dataset.cam === mode);
    moveCam(target(mode), instant ? 0 : dur != null ? dur : D.calm() ? 260 : 680);
    if (G.FanView && G.FanView.render && D.world) setTimeout(() => G.FanView.render(D.world), 0);
  };
  const OCC = () => [['.dk-floor.near', 2400], ['.dk-floor.mid', 1300], ['.dk-floor', 300], ['.dk-rug', 1250], ['.dk-desk.front', 1000], ['.dk-apron', 1000], ['.dk-leg.l', 950], ['.dk-leg.r', 950],
    ['.dk-kbd', 440], ['.dk-mat', 470], ['.dk-mouse', 380], ['.dk-mug', 175]].map(([q, z]) => [D.root.querySelector(q), z]);
  let occ = null, lastTf = '';
  const occlude = () => { occ = occ || OCC(); for (const [el, z] of occ) { const v = cam.z > z + 60 ? '' : 'none'; if (el.style.display !== v) el.style.display = v; } };
  const camFrame = now => {
    if (intro) {
      const p = Math.min(1, Math.max(0, (now - intro.t0) / intro.dur)), e = ease(p), T = target(D.narrow() ? 'phone' : 'seated');
      for (const k in cam) cam[k] = START[k] + (T[k] - START[k]) * e;
      cam.y += Math.sin(p * Math.PI * 6) * 14 * (1 - p) * Math.min(1, p * 4);
      cam.yaw += Math.sin(p * Math.PI * 3) * 0.8 * (1 - p);
      if (p > 0.72 && !intro.creak) { intro.creak = 1; if (G.Sfx) G.Sfx.play('click'); }
      if (p >= 1) { endIntro(false); if (D.narrow()) D.focus('phone', true); }
    } else if (camTo) {
      const p = Math.min(1, (now - camT0) / camDur), e = ease(p);
      for (const k in cam) cam[k] = camFrom[k] + (camTo[k] - camFrom[k]) * e;
      if (p >= 1) { camTo = null; arrived(); }
    }
    // 의자: 서 있을 땐 등받이, 앉으면 팔걸이(평평한 초점에서도 — 첫 실행 핸드폰 단계는 처음부터 평평하다)
    const sz = target('seated').z, s = Math.max(0, Math.min(1, (cam.z - sz) / (START.z - sz)));
    const cb = `translateX(-50%) translateY(${(1 - s) * 105}%) scale(${0.8 + s * 0.35})`;
    if (E.chairBack.style.transform !== cb) { E.chairBack.style.transform = cb; E.chairBack.style.opacity = String(Math.min(1, s * 3)); }
    const armOff = D.mode === 'seated' && !D.narrow() ? Math.min(1, s * 4) * 100 : 100;
    E.armL.style.transform = `translateY(${armOff}%)`; E.armR.style.transform = `translateY(${armOff}%) scaleX(-1)`;
    if (D.flat) return;
    const tf = `translateZ(${P}px) rotateX(${cam.pitch}deg) rotateY(${cam.yaw}deg) translate3d(${-(cam.x - 800)}px,${-(cam.y - 450)}px,${-cam.z}px)`;
    if (tf !== lastTf) { E.world.style.transform = tf; lastTf = tf; }
    occlude();
  };
  const startIntro = () => {
    D.mode = 'seated';
    cam = Object.assign({}, START); camTo = null;
    intro = { t0: performance.now() + 250, dur: 3600, creak: 0 };
    E.skip.hidden = false; E.introcap.hidden = false;
  };
  const endIntro = jump => {
    if (!intro) return;
    intro = null; E.skip.hidden = true; E.introcap.hidden = true;
    lastTf = '';
    if (jump) cam = Object.assign({}, target('seated'));
  };
  D.skipIntro = () => { if (!intro) return; endIntro(false); if (D.narrow()) D.focus('phone'); else moveCam(target('seated'), 450); };
  D.inIntro = () => !!intro;
  D.playIntro = () => { if (D.flat) setFlat(false); D.focus('seated', true); startIntro(); };   // 다시 보기(시험 · 스크린샷)

  // ── 프레임 ──
  const frame = now => {
    camFrame(now);
    typeTick(now);
    requestAnimationFrame(frame);
  };
  // 시계 틱마다(main.js): 축 · 연결 상태
  D.render = w => {
    if (!D.on) return;
    D.root.classList.toggle('dk-calm', D.calm());
    const sw = G.Keys && G.DeskRule ? G.DeskRule.switchNow(w.dev, G.Keys.current()) : 'membrane';
    if (E.kbd.dataset.sw !== sw) E.kbd.dataset.sw = sw;
    D.syncFlow();
  };
  D.phoneShown = () => !(typeof document !== 'undefined' && document.hidden) && !(D.mode === 'monitor' && D.narrow() && (D.flat || camTo));

  // ── 누르기 ── 앉은 시점: 화면 속 누를 거리(단추 · 창 · 입력)는 그대로, 테두리 · 빈 곳은 그 기기로 초점
  const interactive = (el, stop) => {
    for (let n = el; n && n !== stop; n = n.parentElement) {
      if (n.matches && n.matches('button, a, input, select, textarea, label, [role=button], [tabindex], .win, .desk-icon, .taskbar, .menubar, .startmenu, .guide, .toasts, .desk-env, canvas')) return true;
      if (typeof n.onclick === 'function') return true;
    }
    return false;
  };
  const wire = () => {
    E.phone.addEventListener('click', e => { if (D.mode !== 'phone' && !interactive(e.target, E.phone)) D.focus('phone'); });
    E.monitor.addEventListener('click', e => { if (D.mode !== 'monitor' && !interactive(e.target, E.monitor)) D.focus('monitor'); });
    for (const b of E.hudCam.children) b.addEventListener('click', () => D.focus(b.dataset.cam));
    E.skip.addEventListener('click', () => D.skipIntro());
    E.usbBtn.addEventListener('click', () => { if (G.Usb.on(D.world)) D.disconnect(); else D.connect(); });
    addEventListener('keydown', e => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
      if (intro) D.skipIntro(); else if (D.pre()) return; else if (D.mode !== 'seated' && !document.querySelector('.fan-modal, .fan-mask, .dv-modal')) D.focus(D.narrow() ? 'phone' : 'seated');
    });
    // 케이블 끌기
    let drag = false;
    E.plug.addEventListener('pointerdown', e => { if (G.Usb.on(D.world) || anim) return; e.preventDefault(); e.stopPropagation(); E.plug.setPointerCapture(e.pointerId); drag = true; });
    E.plug.addEventListener('pointermove', e => {
      if (!drag) return;
      const p = toSvg(e), x = Math.max(20, Math.min(1580, p.x)), y = Math.max(20, Math.min(880, p.y));
      if (nearPort(e)) { setPath(bez(CB.end.x, CB.end.y)); placePlug(CB.end.x, CB.end.y, 0); } else { setPath(bez(x, y)); placePlug(x, y, 0); }
    });
    const endDrag = e => { if (!drag) return; drag = false; if (nearPort(e)) { setCable('in'); D.connect(true); } else setCable('dangle'); };
    E.plug.addEventListener('pointerup', endDrag); E.plug.addEventListener('pointercancel', endDrag);
    E.plug.addEventListener('click', e => e.stopPropagation());
    E.plug.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); D.connect(); } });
  };

  // ── USB ──
  const CB = { a: { x: 174, y: 644 }, port: { x: 322, y: 600 }, end: { x: 290, y: 612 } };
  const placeCable = () => {
    const ph = box(E.phone), mo = box(E.monitor);
    CB.a = { x: ph.x, y: ph.t + ph.h - 6 };
    CB.port = { x: mo.l - 8, y: mo.t + mo.h - 110 };
    CB.end = { x: CB.port.x - 32, y: CB.port.y + 12 };
    E.port.setAttribute('x', CB.port.x); E.port.setAttribute('y', CB.port.y);
    E.portled.setAttribute('cx', CB.port.x + 5); E.portled.setAttribute('cy', CB.port.y + 34);
    if (!anim) setCable(G.Usb.on(D.world) ? 'in' : 'dangle');
  };
  const bez = (x, y) => `M${CB.a.x},${CB.a.y} C${CB.a.x},${CB.a.y + 150} ${x - 110},${y} ${x},${y}`;
  const setPath = d => { E.cp.setAttribute('d', d); E.cs.setAttribute('d', d); };
  const placePlug = (x, y, ang) => E.plug.setAttribute('transform', `translate(${x},${y}) rotate(${ang * 180 / Math.PI})`);
  const setCable = mode => {
    for (const p of [E.cp, E.cs]) { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }
    const a = CB.a;
    if (mode === 'dangle') { const ex = a.x + 92, ey = Math.min(700, a.y + 52); setPath(`M${a.x},${a.y} C${a.x},${a.y + 46} ${ex - 50},${ey + 6} ${ex},${ey}`); placePlug(ex, ey, -0.12); }   // 받침 옆 책상 위에 놓인 플러그(보이게)
    else { setPath(bez(CB.end.x, CB.end.y)); placePlug(CB.end.x, CB.end.y, 0); }
  };
  const toSvg = e => { const r = E.cable.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 1600, y: (e.clientY - r.top) / r.height * 900 }; };
  const nearPort = e => { const r = E.port.getBoundingClientRect(); return Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < Math.max(36, 70 * K); };
  let anim = null;
  const animateIn = done => {
    if (RM() || D.calm() || D.flat) { setCable('in'); done(); return; }
    setPath(bez(CB.end.x - 8, CB.end.y));
    const len = E.cp.getTotalLength();
    E.cp.style.strokeDasharray = E.cs.style.strokeDasharray = len;
    const t0 = performance.now(), dur = 1000;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), e = ease(p), L = len * e;
      E.cp.style.strokeDashoffset = E.cs.style.strokeDashoffset = len - L;
      const a = E.cp.getPointAtLength(L), b = E.cp.getPointAtLength(Math.max(0, L - 4));
      placePlug(a.x, a.y, Math.atan2(a.y - b.y, a.x - b.x) || 0);
      if (p < 1) anim = requestAnimationFrame(step); else { anim = null; setCable('in'); done(); }
    };
    anim = requestAnimationFrame(step);
  };
  // 꽂기(끌어다 꽂기 · 단추 · 플러그에서 Enter): 연결 순간 — 찰칵 · 핸드폰 알림 · 트레이너가 게임에 붙는다
  D.connect = dragged => {
    const w = D.world;
    if (!w || G.Usb.on(w) || anim || D.pre()) return false;
    const fin = () => {
      if (!G.Usb.plug(w)) return;
      // 첫 작업: 결제 우회를 IDE 칸 1에 바로 올린다(첫 실행 흐름 — 브라우저는 배포 뒤에)
      if (G.Flow) G.Flow.firstJob(w);
      if (G.Sfx) G.Sfx.play('buy');
      if (G.Keys && G.Keys.press) G.Keys.press('Enter');
      toast(t('desk.toast.usb'), t('desk.toast.usbD'));
      D.syncUsb();
      D.save();
      if (G.DevView) { G.DevView.sig = null; if (G.DevView.render && G.DevView.el) G.DevView.render(w); }
      if (G.GuideView) G.GuideView.render(w);
      if (G.WM && G.WM.renderAll) G.WM.renderAll();
    };
    if (dragged) fin(); else animateIn(fin);
    return true;
  };
  D.disconnect = () => {
    const w = D.world;
    if (!w || !G.Usb.unplug(w)) return false;
    setCable('dangle'); D.syncUsb(); D.save();
    toast(t('desk.toast.off'), '');
    if (G.DevView) { G.DevView.sig = null; if (G.DevView.render && G.DevView.el) G.DevView.render(w); }
    if (G.WM && G.WM.renderAll) G.WM.renderAll();
    return true;
  };
  D.syncUsb = () => {
    if (!D.root || !D.world) return;
    const on = G.Usb.on(D.world);
    E.world.classList.toggle('dk-conn', on);
    D.root.classList.toggle('dk-usb-on', on);
    E.usbBtn.textContent = t(on ? 'desk.usb.off' : 'desk.usb.on');
    E.usbBtn.classList.toggle('primary', !on);
    E.usbTip.hidden = on;
    E.usbTip.textContent = t('desk.usb.tip');
  };
  let toastTm = null;
  const toast = (a, b) => {
    E.toast.querySelector('b').textContent = a; E.toast.querySelector('span').textContent = b;
    E.toast.classList.add('show'); clearTimeout(toastTm);
    toastTm = setTimeout(() => E.toast.classList.remove('show'), 2600);
  };

  // ── 키보드 ──
  const HAN = { q: 'ㅂ', w: 'ㅈ', e: 'ㄷ', r: 'ㄱ', t: 'ㅅ', y: 'ㅛ', u: 'ㅕ', i: 'ㅑ', o: 'ㅐ', p: 'ㅔ', a: 'ㅁ', s: 'ㄴ', d: 'ㅇ', f: 'ㄹ', g: 'ㅎ', h: 'ㅗ', j: 'ㅓ', k: 'ㅏ', l: 'ㅣ', z: 'ㅋ', x: 'ㅌ', c: 'ㅊ', v: 'ㅍ', b: 'ㅠ', n: 'ㅜ', m: 'ㅡ' };
  const Rw = s => s.split(' ').map(c => [c.toUpperCase(), 1, c]);
  const ROWS = [
    [['Esc', 1, 'esc'], [0, 1], ['F1'], ['F2'], ['F3'], ['F4'], [0, 0.5], ['F5'], ['F6'], ['F7'], ['F8'], [0, 0.5], ['F9'], ['F10'], ['F11'], ['F12'], [0, 0.5], ['PrtSc'], ['ScrLk'], ['Pause']],
    [['`', 1, '`'], ...Rw('1 2 3 4 5 6 7 8 9 0'), ['-', 1, '-'], ['=', 1, '='], ['Bksp', 2, 'bksp'], [0, 0.5], ['Ins'], ['Home'], ['PgUp']],
    [['Tab', 1.5, 'tab'], ...Rw('q w e r t y u i o p'), ['[', 1, '['], [']', 1, ']'], ['\\', 1.5, '\\'], [0, 0.5], ['Del'], ['End'], ['PgDn']],
    [['Caps', 1.75, 'caps'], ...Rw('a s d f g h j k l'), [';', 1, ';'], ["'", 1, "'"], ['Enter', 2.25, 'enter']],
    [['Shift', 2.25, 'shift'], ...Rw('z x c v b n m'), [',', 1, ','], ['.', 1, '.'], ['/', 1, '/'], ['Shift', 2.75, 'shiftR'], [0, 1.5], ['↑', 1, 'up']],
    [['Ctrl', 1.25, 'ctrl'], ['◆', 1.25, 'meta'], ['Alt', 1.25, 'alt'], ['', 6.25, ' '], ['한/영', 1.25, 'han'], ['Fn', 1.25, 'fn'], ['한자', 1.25, 'hanja'], ['Ctrl', 1.25, 'ctrlR'], [0, 0.5], ['←', 1, 'left'], ['↓', 1, 'down'], ['→', 1, 'right']],
  ];
  const KW = 18.5, KH = 6.3, keyEl = {}, letters = [];
  const buildKeys = () => {
    let html = '';
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    ROWS.forEach((row, ri) => {
      let x = 0; const y = ri === 0 ? 0 : 1.3 + (ri - 1);
      for (const k of row) {
        const w = k[1] == null ? 1 : k[1];
        if (k[0] === 0) { x += w; continue; }
        const id = k[2] == null ? k[0] : k[2], sub = HAN[id] ? '<em>' + HAN[id] + '</em>' : '';
        html += `<div class="dk-key" data-k="${esc(id)}" style="left:${x / KW * 100}%;top:${y / KH * 100}%;width:${w / KW * 100}%;height:${(ri === 0 ? 0.95 : 1) / KH * 100}%;--h:${Math.round(x / KW * 320)}"><i>${esc(k[0])}${sub}</i></div>`;
        x += w;
      }
    });
    E.keys.innerHTML = html;
    for (const el of E.keys.querySelectorAll('.dk-key')) { keyEl[el.dataset.k] = el; if (/^[a-z]$/.test(el.dataset.k)) letters.push(el.dataset.k); }
  };
  const SHIFTED = { '!': '1', '@': '2', '#': '3', $: '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', _: '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/', '~': '`' };
  const CHO = 'rRseEfaqQtTdwWczxvg';
  // 글자 → 누를 키들(DOM 없음 — 시험 가능)
  D.keyFor = ch => {
    if (ch === '\n' || ch === 'Enter') return ['enter'];
    if (ch === ' ') return [' '];
    if (/^[a-z0-9`\-=[\]\\;',./]$/.test(ch)) return [ch];
    if (/^[A-Z]$/.test(ch)) return [ch.toLowerCase(), 'shift'];
    if (SHIFTED[ch]) return [SHIFTED[ch], 'shift'];
    const c = ch.charCodeAt(0);
    if (c >= 0xAC00 && c <= 0xD7A3) { const k = CHO[Math.floor((c - 0xAC00) / 588)]; return k === k.toUpperCase() ? [k.toLowerCase(), 'shift'] : [k]; }
    return [letters[(c * 7) % Math.max(1, letters.length)] || 'f'];
  };
  const timers = {};
  const pressVis = id => {
    const el = keyEl[id]; if (!el) return;
    el.classList.remove('dn'); void el.offsetWidth; el.classList.add('dn');
    clearTimeout(timers[id]); timers[id] = setTimeout(() => el.classList.remove('dn'), 110);
  };
  // 한 글자 치기: 키 눌림 + 타건음(G.Keys.press)
  D.strike = ch => {
    if (!D.on) return;
    for (const k of D.keyFor(ch)) pressVis(k);
    if (G.Keys && G.Keys.press) G.Keys.press(ch === '\n' ? 'Enter' : ch);
  };
  // 개발 코드가 친 글자들(view_code.js가 부른다): 고르게 흘려 친다(시계 틱에 몰려 와도). 너무 밀리면 오래된 것을 버린다
  const queue = [];
  let nextAt = 0;
  D.type = str => {
    if (!D.on || !str) return;
    for (const ch of str) queue.push(ch);
    if (queue.length > 40) queue.splice(0, queue.length - 40);
  };
  const typeTick = now => {
    if (!queue.length || now < nextAt) return;
    D.strike(queue.shift());
    const gap = Math.max(16, Math.min(70, 600 / (queue.length + 6)));
    nextAt = now + gap;
  };

  // 시험 · 스크린샷용 손잡이
  D.still = () => { D.root.classList.add('dk-still'); };
  D.cam = () => Object.assign({}, cam);
})();
