'use strict';
// 결투장 데이터 — 가짜 이름 단어(30 × 30, 글은 lang의 fan.du.na.* · fan.du.nb.*) · 서버 수 · 주간 순위 보상 표. DOM 없음.
//   보상에 다이아는 없다(메달 · 골드 · 가루). 순위 표는 [그 순위 이내, 보상] 오름차순.
G.FD = G.FD || {};
(() => {
  const FD = G.FD;
  FD.DUEL_WORDS = { a: 30, b: 30 };
  FD.DUEL_SERVERS = 30;
  FD.DUEL_RANKS = [
    [1, { medal: 600, gold: 60000, dust: 300 }],
    [3, { medal: 450, gold: 45000, dust: 220 }],
    [10, { medal: 320, gold: 32000, dust: 150 }],
    [30, { medal: 200, gold: 20000, dust: 80 }],
    [60, { medal: 120, gold: 12000, dust: 30 }],
    [Infinity, { medal: 80, gold: 8000 }],
  ];
  const keys = [];
  for (let i = 0; i < FD.DUEL_WORDS.a; i++) keys.push('fan.du.na.' + i);
  for (let i = 0; i < FD.DUEL_WORDS.b; i++) keys.push('fan.du.nb.' + i);
  FD.addTextKeys(keys);
})();
