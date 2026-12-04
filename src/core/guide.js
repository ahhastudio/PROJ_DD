'use strict';
// 튜토리얼: 단계마다 할 일과 가리킬 화면 요소. 조건을 채우면 다음 단계로. (화면 쪽은 desktop/guide_view.js)
G.Guide = G.Guide || {};
(() => {
  const U = G.Guide;
  const open = (w, id) => !!(w.wm && w.wm.wins && w.wm.wins[id] && w.wm.wins[id].open);
  const lv = (w, id) => (w.dev && w.dev.nodes && w.dev.nodes[id]) | 0;
  // 숨긴 앱(출시 바탕화면에서 안 보이는 수선 · 풍령야영)의 옛 단계는 건너뛴다. Desktop이 없으면(시험) 숨긴 것이 없다.
  U.hiddenApp = id => !!(id && G.Desktop && G.Desktop.isHidden && G.Desktop.isHidden(id));
  // 맨 앞 창(DOM 없는 시험에서는 WM이 없을 수 있다)
  const topOf = w => (G.WM && G.WM.top && w.wm && w.wm.wins ? G.WM.top(w.wm) : null);
  const readyPay = w => !!(w.dev && (w.dev.ready || []).includes('payBypass'));
  const speedStarted = w => !!(w.dev && w.dev.slots && w.dev.slots.some(s => s && s.p === 'gameSpeed')) || !!(w.mp2 && w.mp2.on && w.mp2.on.gameSpeed);
  U.STEPS = [
    // 1) USB 꽂기 → (첫 작업 결제 우회가 IDE 칸 1에 저절로) 배포 → 브라우저(요청 게시판) 열기 → 첫 배속 노드 사기 → 배속 「개발 시작」 → ModPal에서 배속 켜기 (모두 클릭만)
    // 책상 장면(2026-12-04): 핸드폰을 USB로 꽂는 것이 첫 단계(트레이너가 게임에 붙는 순간). 칸이 없는 옛 저장은 꽂힘 → 넘어간다
    //   첫 실행 흐름: 핸드폰 단계(결제 실패 → 카메라가 책상으로 가기 전)에는 기다린다
    { id: 'plugUsb', target: '.dk-usb-btn', wait: w => !G.Flow || G.Flow.pc(w), done: w => !G.Usb || G.Usb.on(w) },
    // 첫 작업은 IDE에서 바로(2026-12-04 사용자 요청): 칸 1에서 결제 우회가 쳐진다(두드리면 빨라짐) → 다 되면 「배포」
    { id: 'shipPay', target: w => (!open(w, 'devtools') || topOf(w) !== 'devtools' ? '.taskbar .tk-devtools' : readyPay(w) ? '.dvs-ready .dvs-ship' : '.dvs-slot[data-slot="0"]'),
      done: w => !!(w.mp2 && w.mp2.owned && w.mp2.owned.payBypass) || lv(w, 'spd.clock') >= 1 },
    // 그다음 작업부터 브라우저(요청 게시판): 개발 도구가 열려 있으면(최대화로 아이콘을 덮음) 작업 표시줄 단추를 가리킨다
    { id: 'openWeb', target: w => (open(w, 'devtools') ? '.taskbar .tk-browser' : '.di-browser'),
      done: w => open(w, 'browser') || lv(w, 'spd.clock') >= 1 || speedStarted(w) },
    { id: 'buyClock', target: w => (topOf(w) === 'devtools' ? '.dvm-node[data-id="spd.clock"]' : '.taskbar .tk-devtools'), done: w => lv(w, 'spd.clock') >= 1 },
    { id: 'assignSpeed', target: w => (topOf(w) === 'browser' ? '.wb-post[data-id="gameSpeed"] .wb-go' : '.taskbar .tk-browser'), done: w => speedStarted(w) },
    { id: 'turnOnSpeed', target: w => (open(w, 'modpal') ? '.mp-card[data-id="gameSpeed"]' : '.di-modpal'), done: w => !!(w.mp2 && w.mp2.on && w.mp2.on.gameSpeed) },
    // 2) 옛 수선 · 풍령야영 단계 — 숨긴 앱이면 건너뛴다
    { id: 'firstLayer', app: 'xiuxian', target: '.xiu-bar', done: w => w.xiu.minor >= 1 || w.xiu.realm >= 1 },
    { id: 'setTrain', app: 'xiuxian', target: '.alloc', done: w => w.xiu.alloc.train > 0 || w.xiu.realm >= 1 },
    { id: 'openTrainer', app: 'trainer', target: '.di-trainer', done: w => open(w, 'trainer') },
    { id: 'buyFeature', app: 'trainer', target: '.tr-row .tr-buy', done: w => Object.keys(w.tr.owned).length >= 2 },
    { id: 'turnOn', app: 'trainer', target: '.tr-row.master', done: w => !!w.tr.on.master && Object.keys(w.tr.on).some(k => k !== 'master' && w.tr.on[k]) },
    { id: 'buyTech', app: 'xiuxian', target: '.xiu-tabs', done: w => w.xiu.techs.length >= 2 },
    { id: 'breakthrough', app: 'xiuxian', target: '.break-go', done: w => w.xiu.realm >= 1 },
  ].map(s => Object.assign(s, { key: 'guide.' + s.id }));
  U.step = w => U.STEPS[w.tut || 0] || null;
  U.update = w => { w.tut = w.tut || 0; while (U.step(w) && (U.hiddenApp(U.step(w).app) || U.step(w).done(w))) w.tut++; return U.step(w); };
  // 기다리는 단계(wait가 아직 거짓): 넘기지는 않고 말풍선만 숨긴다
  U.waiting = w => { const s = U.step(w); return !!(s && s.wait && !s.wait(w)); };
  U.skip = w => { w.tut = U.STEPS.length; };
  // 판타지 첫 실행 튜토리얼이 판타지 창에서 도는 동안은 바탕화면 안내를 숨긴다(끝나면 이어서). 창을 닫으면 다시 보인다
  U.paused = w => !!(G.FanTut && G.FanTut.blocksGuide(w.fanTut) && open(w, 'fantasy'));
})();
