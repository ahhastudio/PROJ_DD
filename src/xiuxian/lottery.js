'use strict';
// 천기첨(天机签): 게임 속 영석으로만 뽑는다(실제 돈 없음). 5등급, 50번 안에 극품 이상 보장, 10연뽑은 9번 값.
G.Lottery = G.Lottery || {};
(() => {
  const L = G.Lottery, X = G.Xiu, D = G.D;
  L.RATES = D.LOTTERY.RATES;
  L.cost = (s, n) => Math.round(D.LOTTERY.COST * D.REALMS[Math.min(s.realm, 8)].power * (n >= 10 ? 9 * (n / 10) : n));
  // 등급별 상품 (경지에 맞춰)
  const prize = (s, tier, rng) => {
    const r = Math.min(s.realm, 8), pillTier = r + 1;
    const xiuPills = Object.values(D.PILLS).filter(p => p.kind === 'xiuwei' && p.tier <= pillTier).map(p => p.id);
    const brk = Object.values(D.PILLS).find(p => p.breakFor === r + 1);
    const pick = a => (rng.pick ? rng.pick(a) : a[0]);
    if (tier === 0) return pick([{ kind: 'mat', item: 'ore', n: 2 + r }, { kind: 'herb', item: r >= 1 ? 'herb_1000' : 'herb_100', n: 1 }, { kind: 'pill', item: pick(xiuPills) || 'juqi', n: 2 }]);
    if (tier === 1) return pick([{ kind: 'mat', item: 'ore', n: 6 + r * 2 }, { kind: 'pill', item: 'liaoshang', n: 3 }, { kind: 'herb', item: r >= 2 ? 'herb_10000' : 'herb_1000', n: 1 }]);
    if (tier === 2) return pick([brk ? { kind: 'pill', item: brk.id, n: 1 } : { kind: 'mat', item: 'ore', n: 20 }, { kind: 'art', item: r >= 2 ? 'fabao_low' : 'faqi_high', n: 1 }, { kind: 'tech', item: 'yellow', n: 1 }]);
    if (tier === 3) return pick([{ kind: 'tech', item: 'mystic', n: 1 }, { kind: 'art', item: r >= 1 ? 'fabao_mid' : 'faqi_top', n: 1 }, brk ? { kind: 'pill', item: brk.id, n: 2 } : { kind: 'pill', item: 'yanshou', n: 1 }]);
    return pick([{ kind: 'tech', item: r >= 3 ? 'heaven' : 'earth', n: 1 }, { kind: 'art', item: r >= 3 ? 'lingbao_low' : 'fabao_top', n: 1 }]);
  };
  const give = (s, g, rng) => {
    if (g.kind === 'mat') { s.mats = s.mats || {}; s.mats[g.item] = (s.mats[g.item] || 0) + g.n; }
    else if (g.kind === 'herb') s.herbs[g.item] = (s.herbs[g.item] || 0) + g.n;
    else if (g.kind === 'pill') s.pills[g.item] = (s.pills[g.item] || 0) + g.n;
    else if (g.kind === 'art') { const r = X.giveArtifact(s, g.item); if (r.converted) return { kind: 'mat', item: 'ore', n: r.ore }; }
    else if (g.kind === 'tech') {
      const pool = D.TECHS.filter(t => t.grade === g.item && !s.techs.includes(t.id));
      if (!pool.length) { s.mats.ore = (s.mats.ore || 0) + 30; return { kind: 'mat', item: 'ore', n: 30 }; }   // 다 가진 등급이면 정철로
      const t = rng.pick ? rng.pick(pool) : pool[0]; s.techs.push(t.id); return { kind: 'tech', item: t.id, n: 1 };
    }
    return g;
  };
  const rollTier = rng => { let u = rng.next(), acc = 0; for (const r of L.RATES) { acc += r.p; if (u < acc) return r.tier; } return 0; };

  // 돌려주는 값: null(영석 부족 · 잠김) 또는 [{ tier, kind, item, n }]
  L.pull = (s, n, mods, rng) => {
    if (!X.unlocked(s, 'market')) return null;
    const c = L.cost(s, n); if (s.stones < c) return null;
    s.stones -= c; s.mats = s.mats || {};
    const out = [];
    for (let i = 0; i < n; i++) {
      s.pity = (s.pity || 0) + 1;
      let tier = mods.flag('gacha100') ? Math.max(D.LOTTERY.PITY_TIER, rollTier(rng)) : rollTier(rng);
      if (s.pity >= D.LOTTERY.PITY && tier < D.LOTTERY.PITY_TIER) tier = D.LOTTERY.PITY_TIER;
      if (tier >= D.LOTTERY.PITY_TIER) s.pity = 0;
      const g = give(s, prize(s, tier, rng), rng);
      out.push(Object.assign({ tier }, g));
    }
    const events = []; X.log(s, events, 'lottery', 'log.lottery', { n, best: Math.max(...out.map(o => o.tier)) });
    return out;
  };
})();
