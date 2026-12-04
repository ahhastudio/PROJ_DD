'use strict';
// 심층 탐사 표 — 칸 가중치 · 보상 · 축복 24종. DOM 없음. 규칙은 delve.js.
G.FD = G.FD || {};
(() => {
  const FD = G.FD;

  // rows = 층마다 줄 수(마지막 줄은 보스 한 칸), pw = 층마다 적 전투력 / 판 시작 전투력(상위 5명), elite · boss = 배율
  // spring = 샘(산 영웅 hp + · 에너지 +), revive = 부활 칸 hp, afterWin = 이긴 뒤 산 영웅 hp +
  // coin = 칸 보상 탐사 주화(boss는 층마다), ess = 층 보스 애장 정수, charmElite = 정예 부적 확률(Task 6에서 씀)
  // merchant = 상인 값(탐사 주화): 축복 1개 · 전원 회복
  FD.DELVE = {
    rows: [5, 6, 7, 8], lanes: 3, pw: [0.5, 0.55, 0.6, 0.7], elite: 1.3, boss: 1.5, windowDays: 3,
    kinds: { fight: 46, elite: 12, merchant: 8, spring: 12, revive: 6, boon: 10, helper: 6 },
    spring: { hp: 0.35, energy: 300 }, revive: { hp: 1 }, afterWin: 0.1,
    coin: { fight: 12, elite: 30, boss: [80, 120, 160, 240] },
    ess: [{ ess1: 14 }, { ess1: 10, ess2: 8 }, { ess1: 6, ess2: 10, ess3: 5 }, { ess2: 6, ess3: 10 }],
    charmElite: 0.12, helpersMax: 2, boonOffer: 4, merchant: { boon: 80, heal: 40 },
  };
  FD.DELVE_HEAL = 0.3;   // 상인 전원 회복 +비율

  // 축복: 판에서만 쓰는 버프. eff = 효과 어휘(G.Fan.EFF_KEYS) + 탐사 전용 3종(전투 밖에서 읽음)
  //   afterWin = 이긴 뒤 hp + 더하기, coinP = 탐사 주화 +비율, springP = 샘 hp + 더하기
  //   only = 그 진영 · 역할 영웅에게만(spec.mod로 들어간다)
  FD.BOON_EXTRA = ['afterWin', 'coinP', 'springP'];
  FD.BOON_RARE_W = { 1: 6, 2: 3, 3: 1 };   // 고를 때 무게
  FD.BOONS = [
    { id: 'ember_vow', rare: 1, eff: { atk: 0.08 } },
    { id: 'iron_psalm', rare: 1, eff: { def: 0.12 } },
    { id: 'tidal_hymn', rare: 1, eff: { hp: 0.10 } },
    { id: 'swift_reel', rare: 1, eff: { spd: 0.06 } },
    { id: 'keen_eye', rare: 1, eff: { crit: 0.05 } },
    { id: 'spark_cup', rare: 1, eff: { energy: 150 } },
    { id: 'mend_salve', rare: 1, eff: { healIn: 0.15 } },
    { id: 'hearth_rest', rare: 1, eff: { afterWin: 0.05 } },
    { id: 'lucky_purse', rare: 1, eff: { coinP: 0.25 } },
    { id: 'spring_map', rare: 1, eff: { springP: 0.15 } },
    { id: 'bulwark_rune', rare: 2, eff: { shield: 0.12 } },
    { id: 'leech_fang', rare: 2, eff: { steal: 0.06 } },
    { id: 'war_drum', rare: 2, eff: { atk: 0.12, spd: 0.04 } },
    { id: 'stone_skin', rare: 2, eff: { def: 0.18, hp: 0.08 } },
    { id: 'tide_oath', rare: 2, eff: { atk: 0.18, hp: 0.10 }, only: { faction: 'tide' } },
    { id: 'cog_oath', rare: 2, eff: { atk: 0.18, hp: 0.10 }, only: { faction: 'cog' } },
    { id: 'dune_oath', rare: 2, eff: { atk: 0.18, hp: 0.10 }, only: { faction: 'dune' } },
    { id: 'frost_oath', rare: 2, eff: { atk: 0.18, hp: 0.10 }, only: { faction: 'frost' } },
    { id: 'dawn_chorus', rare: 3, eff: { atk: 0.15, hp: 0.15, energy: 200 } },
    { id: 'warden_vigil', rare: 3, eff: { shield: 0.25, def: 0.20 }, only: { role: 'tank' } },
    { id: 'hunter_sign', rare: 3, eff: { crit: 0.15, atk: 0.15 }, only: { role: 'ranger' } },
    { id: 'sage_cinder', rare: 3, eff: { energy: 350, atk: 0.10 }, only: { role: 'mage' } },
    { id: 'blade_creed', rare: 3, eff: { atk: 0.18, steal: 0.06 }, only: { role: 'warrior' } },
    { id: 'kind_lantern', rare: 3, eff: { healIn: 0.20, hp: 0.15 }, only: { role: 'support' } },
  ];
  FD.BOON = {};
  for (const b of FD.BOONS) FD.BOON[b.id] = b;
  FD.addTextKeys(FD.BOONS.map(b => 'fan.boon.' + b.id));
})();
