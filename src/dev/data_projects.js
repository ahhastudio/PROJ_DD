'use strict';
// 개발 도구 — 수치 표와 기능별 개발표. DOM 없음. 수치는 봇(tools/devbot.js)으로 맞춘 값(v2 설계서 「측정」).
G.Dev = G.Dev || {};
G.Dev.CFG = {
  // 개발 = 시간(v2): 칸마다 devRate × 배율(진행/초). 오프라인은 밤샘 인턴 전엔 offlineDevMul, 상한 devOffH + 야간 빌드
  devRate: 1.1, offlineDevMul: 0,   // 템포 1차: 1 → 1.1(기능을 늦게 펼친 만큼 전체를 당겨 엔딩 5:18)
  devOffH: 1, autofixRate: 0.25,
  price0: 0.0008, usersPerFeat: 400, usersEase: 120, usersCap: 20000,
  rating0: 4.0, ratingAim: 4.5, crashHit: 0.15, brokenHitMin: 0.01, recoverMin: 0.02,
  offlineH: 1, queueMax: 3,
  need: [270, 450, 945, 2520, 6300], needStep: 1.8, fixMul: 0.4,
  nodeCost: [0, 150, 2000, 6300, 35000, 52500, 77000, 560000], nodeCostMul: 1.15,
  // 뻥튀기 경제(2026-12-04 설계서): 노드 시대(tree.js Dev.nodeEra 0~7)별 값 배율 = 그 무렵 본편 플레이어 배율(수입이 그만큼 커진다)
  nodeInf: [1, 2.5, 5, 16.7, 50, 167, 500, 1667],
  // 개발량 곡선(dev.js Dev.needCurve): [누적 매출, 기능 개발량 배율] — 카드를 시작할 때 고정. 부품(개발 속도 ×10씩)과 따로 커져서
  //   부품을 산 직후엔 카드가 확 빨리 끝나고, 다음 부품 무렵엔 카드가 커져 느긋해진다. 문턱 = 봇이 k번째 부품을 살 무렵의 누적 매출(나오는 매출 + 값),
  //   값 10^(k − 0.05)(그때 개발 속도 배율 10^k와 거의 맞음) · 문턱 사이는 매출에 선형(needShape 1 — 매출은 시간에 기하급수라 문턱 바로 뒤엔 천천히 커진다)
  needCurve: [[9, 8.91], [795, 89.1], [18100, 891], [2619000, 8910], [19350000, 89100], [47910000, 891000], [119820000, 8910000], [774900000, 89100000]], needShape: 1,
  // 본편(방치 용사단) 출시 플레이어 수 — 트레이너 사용자는 본편 플레이어 수를 넘지 못한다. 사용률 = users / 본편 플레이어, ≥ usageDone이면 100%(엔딩).
  //   2026-12-04: 본편 플레이어는 누적 매출로 6만 → 1억까지 커진다(env.js Dev.PB). 아래 사용자 수(usersPerFeat · usersCap · stageUsers · 요청 ask)는 6만 기준 — 그 배율만큼 곱한다
  basePlayers: 60000, usageDone: 0.995,
  stageUsers: [0, 3000, 15000, 30000, 45000, 60000],   // = 사용률 0 · 5 · 25 · 50 · 75 · 100%
  patchMin: [0, 35, 35, 30, 25, 20], patchBreak: [0, 1, 2, 2, 3, 3], eventMin: [12, 20],
  soloBreak: 0.15,   // 결제 우회(solo 기능)가 패치마다 따로 깨질 확률 배율(× patch.break)
  // 2026-12-03 엔딩 시간 확정: 봇 엔딩 7:43 → 5:27(사람 ≈ 봇 × 1.3~1.5 = 6~8시간). need[2~4] · nodeCost[3~7] ×0.7(T7 ×0.62), 첫 패치 45 → 35분
  eventFirst: 8,   // 템포 1차: 첫 사건은 첫 배포 8분 뒤(그 뒤는 eventMin 사이 무작위)
  highTier: 3,   // 막힘 감지기(dev.high)가 빨라지게 하는 「높은 단계」 기능 = 묶음 단계(tier) 이상
};
// G.Dev.PROJ[featureId] = { grp, gate: null | fan.unlocked 키, need: 묶음 단계(0~4 = ModPal tier), users: 가중 }
//   grp = 게시판 묶음(코드 재사용 노드가 「같은 묶음」으로 본다). 개발은 시간으로만 진행한다 — 판타지 행동과 상관없다(v2 설계서).
{
  const G1 = {
    pay: ['payBypass'],   // 결제 우회(2026-12-04 설계서): 게시판 맨 앞 첫 카드 — 「게임 배속」은 두 번째
    spd: ['gameSpeed'], res: ['gold', 'xp'], idle: ['idle', 'idleUncap'], fight: ['enemyHp', 'godMode', 'ultInstant', 'battleSpeed'],
    luck: ['ssr100', 'shards'], show: ['vipEdit', 'whale'], duel: ['duelWin', 'duelTop'], skip: ['stageSkip'], quest: ['questRush'],
    s3: ['huntDmg', 'modeCoin', 'ksCost', 'feedCost', 'journalPremium'],
    auto: ['autoClaim', 'autoOps', 'autoGrow', 'autoSide'],   // 자동 관리(2026-12-03 설계서): 받기 → 운영 → 성장 → 곁 콘텐츠
  };
  // 그 기능을 판타지에서 쓸 수 있어야(화면이 열려야) 개발할 수 있다 — 쓸 데 없는 기능을 먼저 만들지 않게
  const GATE = { ssr100: 'recruit', shards: 'recruit', duelWin: 'duel', duelTop: 'duel', questRush: 'quests',
    huntDmg: 'hunt', modeCoin: 'delve', ksCost: 'keepsake', feedCost: 'familiar', journalPremium: 'journal', autoOps: 'recruit', autoSide: 'spire' };
  const USERS = [1, 1, 1.5, 2, 3];   // 묶음 단계(tier)별 사용자 가중
  // 묶음 단계 = ModPal 기능표의 tier(시험이 같음을 확인). ModPal 없이 로드돼도 깨지지 않게 여기 적어 둔다
  const TIER = { payBypass: 0, gameSpeed: 0, gold: 1, xp: 1, idle: 1, idleUncap: 2, battleSpeed: 1, questRush: 1, enemyHp: 2, godMode: 4, ultInstant: 3, stageSkip: 4,
    huntDmg: 3, ssr100: 3, shards: 2, modeCoin: 2, ksCost: 3, feedCost: 3, journalPremium: 3, vipEdit: 2, duelWin: 4, duelTop: 2, whale: 2,
    autoClaim: 1, autoOps: 2, autoGrow: 2, autoSide: 2 };
  // 요청(ask): 최고 사용자 수가 이만큼 모여야 첫 개발 요청이 온다 — 템포 설계서 「배치」(새로운 것이 한꺼번에 몰리지 않게 펼친다)
  //   2026-12-03 봇으로 맞춘 값: 앞쪽(1:00~2:00)에 몰리던 기능 첫 배포를 2:10~4:10으로 옮긴다
  const ASK = { autoClaim: 6000, autoOps: 14000, autoGrow: 24000, autoSide: 36000, huntDmg: 10000, modeCoin: 20000, stageSkip: 21000, duelTop: 27000, duelWin: 33000, feedCost: 41000, enemyHp: 46000, ksCost: 52000, godMode: 59500 };
  // 개발량 배율: 결제 우회는 첫 맛보기라 짧게(배속 첫 단계의 절반) — 첫 자동화(메모리 로거) 시각이 밀리지 않게
  //   (0.12 ≈ 30초: 끝나면 다음 요청이 같은 칸에 이어 붙어 배속 첫 배포 시각이 그대로다 — 봇으로 맞춘 값)
  const NEED_MUL = { payBypass: 0.12 };
  // 이어 붙이기(then): 다 만들어 칸이 비면 이 카드가 열려 있을 때 그 칸에 바로 올린다(대기열 · 같은 기능 다음 단계가 먼저)
  const THEN = { payBypass: 'gameSpeed' };
  const P = {};
  // 자동 관리(편의 매크로)는 사용자를 절반만 끈다 — 봇으로 맞춘 값(1이면 배속 단계를 밀어내 엔딩 5:12 · 큰 순간 공백 43분)
  //   결제 우회: 첫 작업(첫 실행 흐름 — IDE에서 바로 개발 · 배포)이라 배포하면 첫 사용자 · 첫 수입이 생긴다(1 = 게임 배속과 같은 가중). 1차 값 — 템포는 끝에 맞춘다(2026-12-04)
  const USERS_OVR = { payBypass: 1, autoClaim: 0.5, autoOps: 0.5, autoGrow: 0.5, autoSide: 0.5 };
  for (const g in G1) for (const id of G1[g]) { const t = TIER[id]; P[id] = { grp: g, gate: GATE[id] || null, need: t, users: USERS_OVR[id] != null ? USERS_OVR[id] : USERS[t], ask: ASK[id] || 0 }; if (NEED_MUL[id]) P[id].needMul = NEED_MUL[id]; if (THEN[id]) P[id].then = THEN[id]; }
  G.Dev.PROJ = P;
}
