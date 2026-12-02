'use strict';
// 개발 도구 — 수치 표와 기능별 개발표. DOM 없음. 수치는 Task 16 봇(tools/devbot.js)으로 맞춘 값(메타 설계서 8절).
G.Dev = G.Dev || {};
G.Dev.CFG = {
  idleRate: 0.05, closedMul: 0.25, price0: 0.001, usersPerFeat: 400, usersEase: 120, usersCap: 20000,
  rating0: 4.0, ratingAim: 4.5, crashHit: 0.15, brokenHitMin: 0.01, recoverMin: 0.02,
  offlineH: 1, queueMax: 3,
  need: [270, 450, 1350, 3600, 9000], needStep: 1.8, fixMul: 0.4,
  nodeCost: [0, 150, 2000, 9000, 50000, 75000, 80000, 700000], nodeCostMul: 1.15,
  stageUsers: [0, 3000, 15000, 30000, 45000, 60000],
  patchMin: [0, 45, 35, 30, 25, 20], patchBreak: [0, 1, 2, 2, 3, 3], eventMin: [12, 20],
  // 공짜로 되풀이되는 행동(버튼 · 화면 열기)의 분석 예산: 키마다 최대 actCap[k]번까지 모아 두고 actCapSec마다 1번씩 다시 찬다(연타 방지)
  actCap: { fakePay: 2, vipView: 2, journalOpen: 2 }, actCapSec: 60,
};
// 벽 행동: 가족 ana.wall이 곱해진다(막힐수록 빨리 만들어진다, 설계서 5-2)
G.Dev.WALL = { bossLose: true, fakePay: true };
// G.Dev.PROJ[featureId] = { grp, acts:{actKey: 점수}, gate: null | fan.unlocked 키, need: 묶음 단계(0~4 = ModPal tier), users: 가중 }
//   idleSec는 행동 키가 아니다 — gameSpeed 칸은 판타지가 도는 동안 초당 1(× ana.hand)을 받는다.
{
  const G1 = {
    spd: { acts: { idleSec: 1 }, ids: ['gameSpeed'] },
    res: { acts: { levelUp: 6, goldEarn: 2, goldSpend: 4 }, ids: ['gold', 'xp'] },
    idle: { acts: { claimSupply: 40, rush: 50 }, ids: ['idle', 'idleUncap'] },   // rush는 그 행동이 열려야 생길 뿐, 카드는 막지 않는다
    fight: { acts: { battle: 4, ult: 2 }, ids: ['enemyHp', 'godMode', 'ultInstant', 'battleSpeed'] },
    luck: { acts: { recruit: 30, awaken: 80 }, ids: ['ssr100', 'shards'], gate: 'recruit' },
    show: { acts: { vipView: 20, fakePay: 60 }, ids: ['vipEdit', 'whale'] },
    duel: { acts: { duel: 40 }, ids: ['duelWin', 'duelTop'], gate: 'duel' },
    skip: { acts: { bossLose: 120 }, ids: ['stageSkip'] },
    quest: { acts: { questSend: 20, quest: 20 }, ids: ['questRush'], gate: 'quests' },
  };
  const S3 = {
    huntDmg: { acts: { hunt: 60 }, gate: 'hunt' },
    modeCoin: { acts: { delve: 30, hunt: 30, duel: 20 }, gate: 'delve' },
    ksCost: { acts: { ksUp: 40 }, gate: 'keepsake' },
    feedCost: { acts: { feed: 30 }, gate: 'familiar' },
    journalPremium: { acts: { journalOpen: 20 }, gate: 'journal' },
  };
  const USERS = [1, 1, 1.5, 2, 3];   // 묶음 단계(tier)별 사용자 가중
  // 묶음 단계 = ModPal 기능표의 tier(시험이 같음을 확인). ModPal 없이 로드돼도 깨지지 않게 여기 적어 둔다
  const TIER = { gameSpeed: 0, gold: 1, xp: 1, idle: 1, idleUncap: 2, battleSpeed: 1, questRush: 1, enemyHp: 2, godMode: 4, ultInstant: 3, stageSkip: 4,
    huntDmg: 3, ssr100: 3, shards: 2, modeCoin: 2, ksCost: 3, feedCost: 3, journalPremium: 3, vipEdit: 2, duelWin: 4, duelTop: 2, whale: 2 };
  const tierOf = id => TIER[id];
  const P = {};
  const add = (id, grp, acts, gate) => { const t = tierOf(id); P[id] = { grp, acts: Object.assign({}, acts), gate: gate || null, need: t, users: USERS[t] }; };
  for (const g in G1) for (const id of G1[g].ids) add(id, g, G1[g].acts, G1[g].gate);
  for (const id in S3) add(id, 's3', S3[id].acts, S3[id].gate);
  G.Dev.PROJ = P;
}
