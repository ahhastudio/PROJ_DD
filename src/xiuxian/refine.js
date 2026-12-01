'use strict';
// 법보 제련: +0~+12. 실패 시 +6부터 한 단계 하락, +9부터 가끔 손상(위력 50%, 수리 가능). 실패마다 다음 확률 +5%p.
G.Refine = G.Refine || {};
(() => {
  const R = G.Refine, X = G.Xiu, D = G.D, T = () => D.REFINE;
  R.level = (s, id) => (s.refine && s.refine[id]) || 0;
  R.chance = (s, id, mods) => {
    if (mods.flag('refine100')) return 1;
    const L = R.level(s, id); if (L >= T().MAX) return 0;
    return G.clamp(T().CHANCE[L + 1] + T().PITY * ((s.refinePity && s.refinePity[id]) || 0), 0, 1);
  };
  R.cost = (s, id) => { const L = R.level(s, id), a = D.ARTIFACTS[id]; return { stones: Math.round(Math.max(50, a.price || 2000) * 0.1 * Math.pow(L + 1, 1.5)), ore: L + 1 }; };
  R.can = (s, id) => {
    if (!X.unlocked(s, 'artifact') || !s.artifacts.includes(id) || R.level(s, id) >= T().MAX) return false;
    const c = R.cost(s, id); return s.stones >= c.stones && ((s.mats && s.mats.ore) || 0) >= c.ore;
  };
  // 돌려주는 값: null(못 함) 또는 { ok, level, dropped, damaged }
  R.refine = (s, id, mods, rng) => {
    if (!R.can(s, id)) return null;
    const c = R.cost(s, id), chance = R.chance(s, id, mods);
    s.stones -= c.stones; s.mats.ore -= c.ore;
    s.refine = s.refine || {}; s.refinePity = s.refinePity || {}; s.damaged = s.damaged || {};
    const L = R.level(s, id), events = [];
    if (rng.next() < chance) {
      s.refine[id] = L + 1; s.refinePity[id] = 0;
      X.log(s, events, 'refine_ok', 'log.refine_ok', { art: id, n: L + 1 });
      return { ok: true, level: L + 1, dropped: false, damaged: false };
    }
    s.refinePity[id] = (s.refinePity[id] || 0) + 1;
    let dropped = false, damaged = false;
    if (!mods.flag('noDrop')) {
      if (L >= T().DROP_FROM) { s.refine[id] = L - 1; dropped = true; }
      if (L >= T().DAMAGE_FROM && rng.next() < T().DAMAGE_P) { s.damaged[id] = true; damaged = true; }
    }
    X.log(s, events, 'refine_fail', damaged ? 'log.refine_dmg' : dropped ? 'log.refine_drop' : 'log.refine_fail', { art: id, n: R.level(s, id) });
    return { ok: false, level: R.level(s, id), dropped, damaged };
  };
  R.repairCost = (s, id) => Math.round(Math.max(50, D.ARTIFACTS[id].price || 2000) * 0.5);
  R.repair = (s, id) => {
    if (!s.damaged || !s.damaged[id] || s.stones < R.repairCost(s, id)) return false;
    s.stones -= R.repairCost(s, id); delete s.damaged[id]; return true;
  };
  // 위력 배율 (market.js의 artPower가 곱한다)
  R.mult = (s, id) => (1 + T().PER_LEVEL * R.level(s, id)) * (s.damaged && s.damaged[id] ? 0.5 : 1);
})();
