'use strict';
// 영근 — docs/lore/02_roots_techniques.md §1. 오행 값 0~100, 값 ≥ THRESH 인 속성 수로 등급.
G.D = G.D || {};
G.D.ROOTS = {
  elements: ['metal', 'wood', 'water', 'fire', 'earth'],
  THRESH: 30,
  // gen[a] = a를 낳는 오행(상생), over[a] = a를 이기는 오행(상극)
  gen:  { fire: 'wood', earth: 'fire', metal: 'earth', water: 'metal', wood: 'water' },
  over: { earth: 'wood', water: 'earth', fire: 'water', metal: 'fire', wood: 'metal' },
  grades: [
    { n: 1, key: 'root.heaven', mul: 3,    breakBonus: 0.10 },
    { n: 2, key: 'root.double', mul: 2,    breakBonus: 0.05 },
    { n: 3, key: 'root.triple', mul: 1,    breakBonus: 0 },
    { n: 4, key: 'root.quad',   mul: 0.5,  breakBonus: -0.05 },
    { n: 5, key: 'root.five',   mul: 0.25, breakBonus: -0.10 },
  ],
  DOUBLE_GEN: 2.2, DOUBLE_OVER: 1.8,          // 쌍영근: 상생 쌍 / 상극 쌍
  variants: { thunder: 'root.v.thunder', ice: 'root.v.ice', wind: 'root.v.wind' },
  VARIANT_MUL: 2.75, VARIANT_BREAK: 0.08,
  // 시작 무작위 가중치 (등급 n → %), 변이 0.5%
  startWeights: [{ n: 5, w: 40 }, { n: 4, w: 30 }, { n: 3, w: 20 }, { n: 2, w: 8 }, { n: 1, w: 1.5 }, { n: 'variant', w: 0.5 }],
};
