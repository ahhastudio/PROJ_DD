'use strict';
// 애장 무기 — 영웅 전용 +0~30. 실제 각성 단계(h.tier) 6(saga) 이상 영웅만(유대 레벨과 무관). DOM 없음.
//   비용: +k로 올리는 값 = 구간 b = ceil(k/10)의 정수(ess1 · ess2 · ess3), 구간 안 순번 i(1~10) → base + 2 × (i − 1).
//   능력치: 레벨당 공격 · 체력 1%, +30에서 공격 +10% 더. 단계 효과: +10 궁극기 ×1.2 · +20 시작 에너지 250 · +30 궁극기 ×1.4.
//   전투 효과(ks)는 Fan.heroMod(charm.js)가 합쳐 spec.ks로 간다. 능력치 비율은 statsAt이 곱한다.
// 상태: fan.keepsake = { 영웅 id: lv }
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  Fan.KEEPSAKE = {
    minTier: 6, max: 30,
    cost: [{ cur: 'ess1', base: 3 }, { cur: 'ess2', base: 7 }, { cur: 'ess3', base: 11 }],
    perLv: { atk: 0.01, hp: 0.01 },
    at10: { ultMul: 1.2 }, at20: { energy: 250 }, at30: { ultMul: 1.4, atk: 0.10 },
  };

  const K = Fan.KEEPSAKE;
  FD.addTextKeys(['fan.ks.title', 'fan.ks.needTier', 'fan.ks.at.10', 'fan.ks.at.20', 'fan.ks.at.30', 'fan.ks.now', 'fan.ks.up', 'fan.ks.max']);
  Fan.keepsakeLv = (fan, id) => {
    const l = fan && fan.keepsake ? fan.keepsake[id] : 0;
    return Number.isInteger(l) && l > 0 ? Math.min(K.max, l) : 0;
  };
  Fan.keepsakeOpen = (fan, id) => {
    const h = fan.heroes && fan.heroes[id];
    return !!(fan.unlocked && fan.unlocked.keepsake && h && FD.HERO[id] && h.tier >= K.minTier);
  };
  // +lv로 올리는 비용(1~30), 아니면 null
  Fan.keepsakeCost = lv => {
    if (!Number.isInteger(lv) || lv < 1 || lv > K.max) return null;
    const c = K.cost[Math.ceil(lv / 10) - 1], i = ((lv - 1) % 10) + 1;
    return { cur: c.cur, n: c.base + 2 * (i - 1) };
  };
  // 실제로 내는 비용(ksCost 배율 적용) { cur, n } 또는 null — keepsakeUp과 화면이 함께 쓴다
  Fan.keepsakeCostFor = (lv, mods) => {
    const c = Fan.keepsakeCost(lv);
    if (!c) return null;
    const m = mods && mods.mul ? mods.mul('ksCost') : 1;
    return { cur: c.cur, n: Math.max(1, Math.round(c.n * (m > 0 ? m : 1))) };
  };
  Fan.keepsakeUp = (fan, id, mods) => {
    if (!Fan.keepsakeOpen(fan, id)) return false;
    const lv = Fan.keepsakeLv(fan, id), c = Fan.keepsakeCostFor(lv + 1, mods);
    if (!c) return false;
    if (!(fan.cur[c.cur] >= c.n)) return false;
    fan.cur[c.cur] -= c.n;
    if (!fan.keepsake) fan.keepsake = {};
    fan.keepsake[id] = lv + 1;
    if (Fan.act) { Fan.act(fan, 'ksUp', 1); if (c.cur === 'gold') Fan.act(fan, 'goldSpend', 1); }
    return true;
  };
  // 지금 효과 { atk, hp: 비율, ultMul: 배율(1 = 없음), energy: 시작 에너지 }
  Fan.keepsakeEff = (fan, id) => {
    const lv = Fan.keepsakeLv(fan, id);
    const e = { atk: K.perLv.atk * lv, hp: K.perLv.hp * lv, ultMul: 1, energy: 0 };
    if (lv >= 10) e.ultMul = K.at10.ultMul;
    if (lv >= 20) e.energy = K.at20.energy;
    if (lv >= 30) { e.ultMul = K.at30.ultMul; e.atk += K.at30.atk; }
    return e;
  };
  // 전투 ks(없으면 null) — heroMod가 쓴다
  Fan.keepsakeBattle = (fan, id) => {
    const e = Fan.keepsakeEff(fan, id);
    return e.ultMul !== 1 || e.energy ? { ultMul: e.ultMul, energy: e.energy } : null;
  };
  // statsAt이 부른다(능력치 비율)
  Fan.keepsakeStats = (fan, id, s) => {
    if (!Fan.keepsakeLv(fan, id)) return s;
    const e = Fan.keepsakeEff(fan, id);
    s.atk = Math.round(s.atk * (1 + e.atk)); s.hp = Math.round(s.hp * (1 + e.hp));
    return s;
  };
  Fan.newKeepsake = () => ({});
})();
