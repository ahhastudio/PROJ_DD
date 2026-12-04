'use strict';
// 책상 장면(2026-12-04 책상 구도 설계서)의 DOM 없는 규칙 — 시험 대상. 그림은 src/desktop/desk.js · css/desk.css.
//   G.Usb   핸드폰 USB 연결: 새 게임은 빠져 있고(main.js가 Usb.newGame), 칸이 없는 옛 저장 · 봇 세계는 꽂혀 있다고 본다.
//           트레이너가 「붙어 있음」 = USB 연결 AND 게임이 돎(G.Clock.fanRunning) → G.Usb.attached(w).
//   G.DeskRule.look(stage)        개발 도구 사양 단계 0~8(Dev.ENV_STAGES) → 책상 위 물건 모양 4가지(old · lcd · wide · top)
//   G.DeskRule.switchesOpen(dev)  열린 키보드 축(G.Keys.SWITCHES 순서) — 소품 걸음 · 사양 단계로 하나씩. 보이는 것 · 소리만(경제 영향 없음)
//   G.Flow  첫 실행 흐름(2026-12-04 사용자 요청 「핸드폰에서 시작 → 튜토리얼 → 결제 팝업이 뜨면 → 컴퓨터로 연결」):
//           phone(핸드폰 게임만, PC는 꺼져 있음) → offer(구매 팝업이 뜸 — 바로 카메라가 책상으로) → pc(모니터가 켜지고 USB → IDE 칸 1의 결제 우회 → 배포 → 그 뒤 브라우저).
//           칸이 없는 옛 저장 · 봇 세계는 pc(바로 지금처럼).
G.Usb = G.Usb || {};
G.DeskRule = G.DeskRule || {};
G.Flow = G.Flow || {};
(() => {
  const U = G.Usb, R = G.DeskRule;
  // 저장 정리: 칸이 없으면(옛 저장) 꽂힘. on만 본다
  //   ever = 직접 꽂은 적이 있다(업적 ACH_USB_FIRST) — true일 때만 남긴다
  U.clean = o => { const r = { on: !(o && typeof o === 'object' && o.on === false) }; if (o && typeof o === 'object' && o.ever === true) r.ever = true; return r; };
  U.newGame = w => { if (w) w.usb = { on: false }; return w; };
  U.on = w => !(w && w.usb && w.usb.on === false);
  // 꽂기 · 빼기: 바뀌었으면 true
  U.plug = w => { if (!w || U.on(w)) return false; w.usb = { on: true, ever: true }; return true; };
  U.unplug = w => { if (!w || !U.on(w)) return false; w.usb = w.usb && w.usb.ever === true ? { on: false, ever: true } : { on: false }; return true; };
  // ── 첫 실행 흐름 ── w.flow = { st, web? }. 저장에 남는다
  //   web:false = 새 게임 — 브라우저(요청 게시판)는 첫 작업(결제 우회)을 배포한 뒤에 나온다. 칸이 없으면(옛 저장) 늘 보인다
  const FL = G.Flow;
  FL.STAGES = ['phone', 'offer', 'pc'];
  FL.clean = o => {
    const ok = o && typeof o === 'object', r = { st: ok && FL.STAGES.includes(o.st) ? o.st : 'pc' };
    if (ok && o.web === false) r.web = false;
    return r;
  };
  FL.newGame = w => { if (w) w.flow = { st: 'phone', web: false }; return w; };
  FL.stage = w => (w && w.flow && FL.STAGES.includes(w.flow.st) ? w.flow.st : 'pc');
  FL.pc = w => FL.stage(w) === 'pc';            // 모니터 · 카메라 단추 · USB를 쓸 수 있다
  FL.unlocked = w => FL.stage(w) !== 'phone';   // 구매 팝업이 떠서 PC 쪽이 열렸다(offer · pc)
  const keepWeb = (w, st) => { w.flow = w.flow && w.flow.web === false ? { st, web: false } : { st }; };
  // 핸드폰에 구매 팝업이 떴다: 핸드폰 단계면 offer로(바로 카메라가 책상으로 — 누르거나 실패할 필요 없음, 대사 없음). 바뀌었으면 true
  FL.onOffer = w => { if (FL.stage(w) !== 'phone') return false; keepWeb(w, 'offer'); return true; };
  // 카메라가 책상에 닿고 모니터가 켜짐: pc로. 핸드폰 단계에서 바로 넘어가지는 않는다
  FL.toPc = w => { if (FL.stage(w) !== 'offer') return false; keepWeb(w, 'pc'); return true; };
  FL.skip = w => { if (w) w.flow = { st: 'pc' }; return w; };
  // 결제 우회를 이미 시작했나(배포 · 개발 칸 · 배포 대기)
  FL.payStarted = w => !!((w && w.mp2 && w.mp2.owned && w.mp2.owned.payBypass) || (w && w.dev && ((w.dev.slots || []).some(s => s && s.p === 'payBypass') || (w.dev.ready || []).includes('payBypass'))));
  // 첫 작업: USB를 처음 꽂으면 결제 우회를 IDE 칸 1에 바로 올린다(브라우저를 거치지 않음). 올렸으면 true
  FL.firstJob = w => {
    const D = G.Dev, dev = w && w.dev;
    if (!D || !D.PROJ || !D.PROJ.payBypass || !dev || !Array.isArray(dev.slots) || !dev.slots[0] || dev.slots[0].p != null || FL.payStarted(w)) return false;
    const c = D.card(w, 'payBypass');
    if (!c || c.state !== 'open') return false;
    return D.assign(w, 0, 'payBypass').ok;
  };
  // 브라우저 앱이 보이나: 옛 저장은 늘, 새 게임은 결제 우회를 배포한 뒤(그때 web 칸을 지운다)
  FL.webOpen = w => {
    if (!(w && w.flow && w.flow.web === false)) return true;
    if (w.mp2 && w.mp2.owned && w.mp2.owned.payBypass) { delete w.flow.web; return true; }
    return false;
  };
  U.attached = w => U.on(w) && !!(G.Clock && G.Clock.fanRunning ? G.Clock.fanRunning(w) : true);

  // 사양 단계 → 물리 모양: 0 낡은 PC(작은 4:3 LCD · 베이지 멤브레인) · 1~4 와이드 LCD · 5~7 와이드 + 기계식 · 8 최고 사양(RGB)
  R.LOOKS = ['old', 'lcd', 'wide', 'top'];
  R.LOOK_OF = [0, 1, 1, 1, 1, 2, 2, 2, 3];
  R.lookIdx = stage => {
    const s = typeof stage === 'number' && isFinite(stage) ? Math.max(0, Math.min(R.LOOK_OF.length - 1, Math.floor(stage))) : 0;
    return R.LOOK_OF[s];
  };
  R.look = stage => R.LOOKS[R.lookIdx(stage)];

  // 키보드 축이 열리는 자리: gear = 그 소품이 책상에 놓이면(Dev.ENV 걸음), stage = 그 사양 단계에 닿으면. 순서 = G.Keys.SWITCHES
  R.SWITCH_OPEN = [
    { id: 'membrane' },
    { id: 'red', gear: 'mousepad' },
    { id: 'black', gear: 'hub' },
    { id: 'brown', gear: 'keycaps' },
    { id: 'blue', gear: 'speakers' },
    { id: 'white', gear: 'lightbar' },
    { id: 'silent', gear: 'deskmat' },
    { id: 'ec', gear: 'capture' },
    { id: 'thock', stage: 8 },
    { id: 'typewriter', gear: 'mechkbd' },
  ];
  const stepsOf = dev => (dev && Number.isInteger(dev.env) && dev.env >= 0 ? dev.env : 0);
  const stageOf = dev => (G.Dev && G.Dev.envStage ? G.Dev.envStage(dev) : 0);
  const gearIdx = id => (G.Dev && G.Dev.ENV ? G.Dev.ENV.findIndex(e => e.id === id) : -1);
  R.switchOk = (dev, id) => {
    const o = R.SWITCH_OPEN.find(x => x.id === id);
    if (!o) return false;
    if (o.gear) { const i = gearIdx(o.gear); return i >= 0 && stepsOf(dev) > i; }
    if (o.stage != null) return stageOf(dev) >= o.stage;
    return true;
  };
  R.switchesOpen = dev => R.SWITCH_OPEN.filter(o => R.switchOk(dev, o.id)).map(o => o.id);
  // 고른 축이 아직 안 열렸으면(저장을 옮겼거나 고친 값) 열린 것 중 마지막
  R.switchNow = (dev, want) => { const L = R.switchesOpen(dev); return L.includes(want) ? want : L[L.length - 1]; };
})();
