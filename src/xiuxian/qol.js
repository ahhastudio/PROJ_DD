'use strict';
// 편의 시스템 (DOM 없음): 빨간 점 조건 · 자동 돌파 · 모두 복용 · 수량 구매 · 일괄 판매 · 분해 · 소탕 · 연단 진행
G.Dots = G.Dots || {};
G.QoL = G.QoL || {};
(() => {
  const X = G.Xiu, D = G.D, Q = G.QoL, Dt = G.Dots;
  const techValue = (s, id) => { const t = D.tech(id); return (t.cap ? t.cap.realm * 100 + t.cap.minor : 9999) * 1000 + t.speed * X.affinity(s.roots, t); };

  // ── 빨간 점: 할 수 있는 일이 생긴 탭 ──
  Dt.compute = w => {
    const s = w.xiu, m = G.TR ? G.TR.mods(w.tr, Date.now()) : X.NO_MODS;
    const cap = D.tech(s.tech).cap, blocked = s.bottleneck && cap && cap.realm < s.realm + 1;
    const freeSlot = s.equipped.length < D.EQUIP_SLOTS[Math.min(s.realm, D.EQUIP_SLOTS.length - 1)];
    const unequipped = s.artifacts.some(id => !s.equipped.includes(id) && id !== s.natal);
    const better = s.techs.some(id => id !== s.tech && techValue(s, id) > techValue(s, s.tech));
    const affordableBetter = X.unlocked(s, 'market') && G.Market.list(s).some(o => o.kind === 'tech' && !s.techs.includes(o.item) && o.price <= s.stones && techValue(s, o.item) > techValue(s, s.tech) && (s.capped || blocked));
    return {
      cultivate: !!(s.bottleneck && !s.ascended && !blocked) || (s.pending && s.pending.length > 0),
      alchemy: X.unlocked(s, 'alchemy') && s.alloc.alchemy === 0 && D.RECIPES.some(r => Q.hasMats(s, r)),
      bag: X.unlocked(s, 'artifact') && freeSlot && unequipped,
      refine: X.unlocked(s, 'artifact') && G.Refine && [...new Set(s.artifacts)].some(id => G.Refine.can(s, id) && G.Refine.chance(s, id, m) >= 0.5),
      tech: better,
      market: affordableBetter,
      secret: X.unlocked(s, 'secret') && (s.keys || 0) >= D.KEYS.MAX,
      lottery: false,
      info: false,
      codex: Object.keys(w.ach || {}).length > (w.achSeen || 0),
    };
  };
  Dt.GROUPS = { cult: ['cultivate', 'alchemy'], gear: ['bag', 'refine', 'tech'], out: ['market', 'secret', 'lottery'], rec: ['info', 'codex'] };
  Dt.groups = d => { const g = {}; for (const k in Dt.GROUPS) g[k] = Dt.GROUPS[k].some(t => d[t]); return g; };

  // ── 자동 돌파: 확률이 기준 이상이면 가진 돌파단(최대 2)을 넣고 시도. 심마는 모두 놓친 것으로 친다 ──
  X.hooks.push((s, d, mods, events) => {
    const a = s.auto; if (!a || !a.break || !s.bottleneck || s.ascended) return;
    const target = s.realm + 1, cap = D.tech(s.tech).cap;
    if (cap && cap.realm < target) return;
    const pills = Object.keys(s.pills).filter(id => s.pills[id] > 0 && D.PILLS[id] && D.PILLS[id].breakFor === target);
    const use = pills.flatMap(id => Array(Math.min(2, s.pills[id])).fill(id)).slice(0, 2);
    const demons = D.REALMS[target].demon ? 4 : 0;
    if (s.tribRetry !== target && X.breakChance(s, mods, { pills: use, demonsMissed: demons }) < (a.breakMin == null ? 0.5 : a.breakMin)) return;
    const att = X.startBreak(s, mods, use);
    if (!att || att.blocked) return;
    const rng = G.rng((s.rs + 13) >>> 0);
    const r = X.resolveBreak(s, att, mods, rng, att.demons);
    s.rs = rng.state();
    for (const e of r.events) events.push(e);
  });

  Q.hasMats = (s, r) => Object.entries(r.herbs).every(([k, n]) => (s.herbs[k] || 0) >= n) && Object.entries(r.cores).every(([k, n]) => (s.cores[k] || 0) >= n);

  // ── 모두 복용: 효과가 없거나 단독이 차면 멈춘다 ──
  Q.takeAll = (s, id, mods) => {
    let n = 0, gained = 0;
    while ((s.pills[id] || 0) > 0 && n < 999) {
      const r = X.takePill(s, id, mods);
      if (!r.gained || r.refused) break;
      n++; gained += r.gained;
      if (mods.flag('pillsInfinite') && n >= 20) break;
    }
    return { n, gained };
  };

  // ── 수량 구매 (공법 · 법보는 1개씩) ──
  Q.buyN = (s, offerId, n) => {
    let k = 0;
    while (k < n && k < 9999 && G.Market.buy(s, offerId)) k++;
    return k;
  };

  // ── 일괄 판매: 고른 단방에 필요 없는 요핵 · 영초를 전부 판다 ──
  Q.sellJunk = s => {
    const r = D.RECIPES.find(x => x.id === s.recipe) || { herbs: {}, cores: {} };
    let got = 0;
    for (const id in s.cores) if (!r.cores[id] && s.cores[id] > 0) got += G.Market.sell(s, id, s.cores[id]);
    for (const id in s.herbs) if (!r.herbs[id] && s.herbs[id] > 0) got += G.Market.sell(s, id, s.herbs[id]);
    return got;
  };

  // ── 분해: 쓰지 않는(장착 · 본명 아닌) 법보 하나 → 정철 ──
  Q.unused = (s, id) => s.artifacts.filter(x => x === id).length - s.equipped.filter(x => x === id).length - (s.natal === id ? 1 : 0);
  Q.dismantleOre = id => Math.max(2, Math.round(Math.sqrt((D.ARTIFACTS[id].price || 2e5) / 10)));
  Q.dismantle = (s, id) => {
    if (Q.unused(s, id) <= 0) return false;
    s.artifacts.splice(s.artifacts.lastIndexOf(id), 1);
    s.mats = s.mats || {}; s.mats.ore = (s.mats.ore || 0) + Q.dismantleOre(id);
    return true;
  };

  // ── 소탕: 승률 90% 이상이면 비경령을 모두 써서 연출 없이 ──
  Q.canSweep = (s, id, mods) => (s.keys || 0) > 0 && G.Secret.chance(s, id, mods) >= 0.9;
  Q.sweep = (s, id, mods, rng) => {
    if (!Q.canSweep(s, id, mods)) return null;
    const out = [];
    while ((s.keys || 0) > 0) out.push(G.Secret.fight(s, id, mods, rng));
    return out;
  };

  // ── 연단 진행 ──
  Q.craft = s => {
    const r = D.RECIPES.find(x => x.id === s.recipe);
    const pct = Math.round(Math.min(1, (s.craftProgress || 0) / X.CRAFT_DAYS) * 100);
    const etaDays = s.alloc.alchemy > 0 ? Math.ceil((X.CRAFT_DAYS - (s.craftProgress || 0)) / s.alloc.alchemy) : Infinity;
    return { pct, etaDays, ready: !!(r && Q.hasMats(s, r)), recipe: r };
  };
})();
