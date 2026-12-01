'use strict';
// 장비 — 4칸 · 품질 6단 · 별 0~5 · 세트. 유형(str · agi · int) 전용이고, 위 두 품질은 진영 각인이 붙는다.
(() => {
  const FD = G.FD;
  FD.GEAR = {
    SLOTS: ['weapon', 'head', 'chest', 'boots'],
    // mul = 기본 능력치 배율. faction = 진영 각인(맞는 진영이 끼면 +factionBonus)
    QUALITY: [
      { id: 'plain',    mul: 1 },
      { id: 'sturdy',   mul: 1.6 },
      { id: 'fine',     mul: 2.5 },
      { id: 'master',   mul: 4 },
      { id: 'arcane',   mul: 6.5, faction: true },
      { id: 'arcane_p', mul: 9,   faction: true },
    ],
    // 칸별 1단 품질 기본 능력치
    SLOT_STAT: {
      weapon: { atk: 24 },
      head:   { hp: 180, def: 4 },
      chest:  { hp: 260, def: 8 },
      boots:  { hp: 120, spd: 4 },
    },
    // 유형별 기울기(판금은 튼튼, 가죽은 빠름, 천은 날카로움)
    TYPE_STAT: {
      str: { hp: 1.15, atk: 0.95, def: 1.2, spd: 1 },
      agi: { hp: 1,    atk: 1.05, def: 0.9, spd: 1.25 },
      int: { hp: 0.9,  atk: 1.12, def: 0.85, spd: 1 },
    },
    MAX_STAR: 5,
    STAR_MUL: 0.12,      // 별 하나에 기본 능력치 +12%
    factionBonus: 0.3,   // 진영 각인 일치 +30%
    // 별 star(1~5)로 올리는 비용. q = 품질 인덱스 또는 id. 범위 밖이면 null
    starCost(q, star) {
      const qi = typeof q === 'number' ? q : this.QUALITY.findIndex(x => x.id === q);
      if (qi < 0 || qi >= this.QUALITY.length || !(star >= 1 && star <= this.MAX_STAR)) return null;
      return { stone: (qi + 1) * 10 * star, gold: 500 * (qi + 1) * star * star };
    },
    // 세트: 같은 세트 2개 · 4개 보너스(비율). 우리 것으로 지은 네 벌.
    SETS: [
      { id: 'pilgrim',  two: { hp: 0.08 },  four: { hp: 0.10, def: 0.10 } },
      { id: 'duelist',  two: { atk: 0.08 }, four: { atk: 0.08, crit: 0.10 } },
      { id: 'tinker',   two: { spd: 0.06 }, four: { spd: 0.06, energy: 200 } },
      { id: 'bulwark',  two: { def: 0.10 }, four: { def: 0.10, guard: 0.10 } },
    ],
    // 장 → 품질 가중치(방치 상자 · 보스 드롭용 시작값)
    dropWeights(ch) {
      const c = Math.max(1, ch);
      return [Math.max(5, 60 - c * 3), 30, 8 + c, 2 + c * 0.6, c >= 6 ? c * 0.25 : 0, c >= 12 ? c * 0.08 : 0];
    },
  };
  const GR = FD.GEAR;
  FD.addTextKeys(GR.SLOTS.map(s => 'fan.slot.' + s));
  FD.addTextKeys(GR.QUALITY.map(q => 'fan.q.' + q.id));
  FD.addTextKeys(GR.SETS.map(s => 'fan.set.' + s.id));
  FD.addTextKeys(FD.TYPES.flatMap(t => GR.SLOTS.map(s => `fan.gear.${t}.${s}`)));
})();
