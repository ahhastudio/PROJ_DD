'use strict';
// 경지 표 — docs/lore/01_realms.md [기준값]. baseBreak · trib · demon은 그 경지로 "들어갈 때" 값.
G.D = G.D || {};
(() => {
  const LAYERS = ['layer1','layer2','layer3','layer4','layer5','layer6','layer7','layer8','layer9','peak'];
  const FOUR = ['early','mid','late','peak'];
  const R = (id, minors, life, power, baseBreak, trib, demon) =>
    ({ id, nameKey: 'realm.' + id, minors: minors.map(m => 'minor.' + m), life, power, baseBreak, trib, demon, need: [] });
  G.D.REALMS = [
    R('lianqi',   LAYERS, 120,      1,   0.95, 0,  false),
    R('zhuji',    FOUR,   200,      1e1, 0.20, 0,  false),
    R('jindan',   FOUR,   500,      1e2, 0.15, 27, false),
    R('yuanying', FOUR,   1000,     1e3, 0.10, 27, true),
    R('huashen',  FOUR,   2000,     1e4, 0.05, 54, true),
    R('lianxu',   FOUR,   5000,     1e5, 0.05, 54, true),
    R('heti',     FOUR,   10000,    1e6, 0.04, 54, true),
    R('dacheng',  FOUR,   30000,    1e7, 0.03, 54, true),
    R('dujie',    FOUR,   30000,    1e8, 0.03, 54, true),
    R('feisheng', [],     Infinity, 1e9, 0.03, 81, true),
  ];
  // 소경지 하나를 채우는 수위: 첫 칸 NEED0, 소경지마다 ×MINOR_K, 대경지가 바뀌면 추가로 ×MAJOR_K (Task 11에서 조정)
  G.D.NEED0 = 100; G.D.MINOR_K = 1.6; G.D.MAJOR_K = 4;
  G.D.buildNeeds = () => {
    let v = G.D.NEED0;
    G.D.STAGES = [];
    G.D.REALMS.forEach((r, ri) => {
      if (ri > 0) v *= G.D.MAJOR_K;
      r.need = r.minors.map((m, mi) => { const n = Math.round(v); G.D.STAGES.push({ realm: ri, minor: mi }); v *= G.D.MINOR_K; return n; });
    });
  };
  G.D.buildNeeds();
  G.D.stageIndex = (realm, minor) => G.D.STAGES.findIndex(s => s.realm === realm && s.minor === minor);
})();
