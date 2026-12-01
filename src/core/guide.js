'use strict';
// 튜토리얼: 단계마다 할 일과 가리킬 화면 요소. 조건을 채우면 다음 단계로. (화면 쪽은 desktop/guide_view.js)
G.Guide = G.Guide || {};
(() => {
  const U = G.Guide;
  const open = (w, id) => !!(w.wm && w.wm.wins && w.wm.wins[id] && w.wm.wins[id].open);
  U.STEPS = [
    // 어느 게임 창(수선 · 판타지)이든 열면 끝 — 판타지만 하는 사람에게 안내가 계속 남지 않게
    { id: 'openGame', target: '.desk-icon:nth-child(1)', done: w => open(w, 'xiuxian') || open(w, 'fantasy') },
    { id: 'firstLayer', target: '.xiu-bar', done: w => w.xiu.minor >= 1 || w.xiu.realm >= 1 },
    { id: 'setTrain', target: '.alloc', done: w => w.xiu.alloc.train > 0 || w.xiu.realm >= 1 },
    { id: 'openTrainer', target: '.desk-icon:nth-child(2)', done: w => open(w, 'trainer') },
    { id: 'buyFeature', target: '.tr-row .tr-buy', done: w => Object.keys(w.tr.owned).length >= 2 },
    { id: 'turnOn', target: '.tr-row.master', done: w => !!w.tr.on.master && Object.keys(w.tr.on).some(k => k !== 'master' && w.tr.on[k]) },
    { id: 'buyTech', target: '.xiu-tabs', done: w => w.xiu.techs.length >= 2 },
    { id: 'breakthrough', target: '.break-go', done: w => w.xiu.realm >= 1 },
  ].map(s => Object.assign(s, { key: 'guide.' + s.id }));
  U.step = w => U.STEPS[w.tut || 0] || null;
  U.update = w => { w.tut = w.tut || 0; while (U.step(w) && U.step(w).done(w)) w.tut++; return U.step(w); };
  U.skip = w => { w.tut = U.STEPS.length; };
})();
