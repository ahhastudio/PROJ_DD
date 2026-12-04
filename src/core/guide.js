'use strict';
// 튜토리얼: 단계마다 할 일과 가리킬 화면 요소. 조건을 채우면 다음 단계로. (화면 쪽은 desktop/guide_view.js)
G.Guide = G.Guide || {};
(() => {
  const U = G.Guide;
  const open = (w, id) => !!(w.wm && w.wm.wins && w.wm.wins[id] && w.wm.wins[id].open);
  const lv = (w, id) => (w.dev && w.dev.nodes && w.dev.nodes[id]) | 0;
  // 숨긴 앱(출시 바탕화면에서 안 보이는 수선 · 풍령야영)의 옛 단계는 건너뛴다. Desktop이 없으면(시험) 숨긴 것이 없다.
  U.hiddenApp = id => !!(id && G.Desktop && G.Desktop.isHidden && G.Desktop.isHidden(id));
  const payTried = w => !!(w.fan && w.fan.vip && w.fan.vip.fakeN >= 1);
  const payStarted = w => !!((w.mp2 && w.mp2.owned && w.mp2.owned.payBypass) || (w.dev && ((w.dev.slots || []).some(s => s && s.p === 'payBypass') || (w.dev.ready || []).includes('payBypass'))));
  U.STEPS = [
    // 1) USB 꽂기 → 개발 도구 열기 → 첫 배속 노드 사기 → 배속 카드 배정 → ModPal에서 배속 켜기 (모두 클릭만)
    // 책상 장면(2026-12-04): 핸드폰을 USB로 꽂는 것이 첫 단계(트레이너가 게임에 붙는 순간). 칸이 없는 옛 저장은 꽂힘 → 넘어간다
    { id: 'plugUsb', target: '.dk-usb-btn', done: w => !G.Usb || G.Usb.on(w) },
    // 결제 우회(2026-12-04 설계서): 판타지 구매 팝업이 한 번 실패한 뒤(wait) 개발 도구로 이끈다 → 첫 카드 「결제 우회」(배포하면 저절로 켜진다)
    { id: 'openDev', target: '.di-devtools', wait: w => payTried(w) || open(w, 'devtools'), done: w => open(w, 'devtools') || lv(w, 'spd.clock') >= 1 },
    { id: 'assignPay', target: w => (w.dev && w.dev.ui && w.dev.ui.tab === 'tree' ? '.dv-tabs .dv-tab:not(.on)' : '.dvb-card[data-id="payBypass"]'), done: w => payStarted(w) },
    { id: 'buyClock', target: '.dvm-node[data-id="spd.clock"]', done: w => lv(w, 'spd.clock') >= 1 },
    { id: 'assignSpeed', target: w => (w.dev && w.dev.ui && (w.dev.ui.tab === 'tree' || w.dev.ui.side === 'files') ? '.dv-actbar .dv-ab:nth-child(2)' : '.dvb-card[data-id="gameSpeed"]'), done: w => !!(w.dev && w.dev.slots && w.dev.slots.some(s => s && s.p === 'gameSpeed')) || !!(w.mp2 && w.mp2.on && w.mp2.on.gameSpeed) },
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
