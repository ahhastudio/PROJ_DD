'use strict';
// 개발 도구 — 시작값 표와 기능별 개발표. DOM 없음. 수치는 시작값(Task 16 봇이 맞춘다).
G.Dev = G.Dev || {};
G.Dev.CFG = {
  idleRate: 0.25, closedMul: 0.25, price0: 0.01, usersPerFeat: 40, usersEase: 120, usersCap: 2000,
  rating0: 4.0, ratingAim: 4.5, crashHit: 0.15, brokenHitMin: 0.05, recoverMin: 0.02,
  offlineH: 2, queueMax: 3,
  need: [180, 300, 900, 2400, 6000], needStep: 1.8, fixMul: 0.4,
  nodeCost: [0, 60, 500, 3e3, 2e4, 1.2e5, 6e5, 3e6], nodeCostMul: 1.15,
  stageUsers: [0, 500, 3000, 15000, 60000, 200000],
  patchMin: [0, 45, 35, 30, 25, 20], patchBreak: [0, 1, 2, 2, 3, 3], eventMin: [12, 20],
};
// 벽 행동: 가족 ana.wall이 곱해진다(막힐수록 빨리 만들어진다, 설계서 5-2)
G.Dev.WALL = { bossLose: true, fakePay: true };
// G.Dev.PROJ[featureId] = { grp, acts:{actKey: 점수}, gate: null | fan.unlocked 키, need: 묶음 단계(0~4 = ModPal tier), users: 가중 }
//   idleSec는 행동 키가 아니다 — gameSpeed 칸은 판타지가 도는 동안 초당 1(× ana.hand)을 받는다.
{
  const G1 = {
    spd: { acts: { idleSec: 1 }, ids: ['gameSpeed'] },
    res: { acts: { levelUp: 3, goldEarn: 1, goldSpend: 2 }, ids: ['gold', 'xp'] },
    idle: { acts: { claimSupply: 20, rush: 25 }, ids: ['idle', 'idleUncap'] },   // rush는 그 행동이 열려야 생길 뿐, 카드는 막지 않는다
    fight: { acts: { battle: 2, ult: 1 }, ids: ['enemyHp', 'godMode', 'ultInstant', 'battleSpeed'] },
    luck: { acts: { recruit: 15, awaken: 40 }, ids: ['ssr100', 'shards'], gate: 'recruit' },
    show: { acts: { vipView: 10, fakePay: 30 }, ids: ['vipEdit', 'whale'] },
    duel: { acts: { duel: 20 }, ids: ['duelWin', 'duelTop'], gate: 'duel' },
    skip: { acts: { bossLose: 60 }, ids: ['stageSkip'] },
    quest: { acts: { questSend: 10, quest: 10 }, ids: ['questRush'], gate: 'quests' },
  };
  const S3 = {
    huntDmg: { acts: { hunt: 30 }, gate: 'hunt' },
    modeCoin: { acts: { delve: 15, hunt: 15, duel: 10 }, gate: 'delve' },
    ksCost: { acts: { ksUp: 20 }, gate: 'keepsake' },
    feedCost: { acts: { feed: 15 }, gate: 'familiar' },
    journalPremium: { acts: { journalOpen: 10 }, gate: 'journal' },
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
