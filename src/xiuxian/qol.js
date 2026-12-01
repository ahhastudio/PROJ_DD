'use strict';
// 한 번에 하기 (DOM 없음): 모두 복용 · 수량 구매 · 일괄 판매 · 연단 진행
G.QoL = G.QoL || {};
(() => {
  const X = G.Xiu, D = G.D, Q = G.QoL;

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
    const o = G.Market.list(s).find(x => x.id === offerId);
    if (!o || o.kind === 'tech' || o.kind === 'art' || o.rare || o.auction) return o && n >= 1 && G.Market.buy(s, offerId) ? 1 : 0;
    let k = 0; const max = Math.min(n, 9999);
    while (k < max && G.Market.buyOffer(s, o)) k++;
    return k;
  };

  // ── 일괄 판매: 고른 단방에 필요 없는 요핵 · 영초를 전부 판다 ──
  // 지금 경지에서 쓸 수 있는(단약 阶 ≤ 경지+2) 어느 단방에도 안 쓰이는 요핵 · 영초만 판다
  Q.junk = s => {
    const keep = new Set();
    for (const r of D.RECIPES) if (D.PILLS[r.pill].tier <= s.realm + 2) { Object.keys(r.herbs).forEach(k => keep.add(k)); Object.keys(r.cores).forEach(k => keep.add(k)); }
    const out = [];
    for (const id in s.cores) if (!keep.has(id) && s.cores[id] > 0) out.push([id, s.cores[id]]);
    for (const id in s.herbs) if (!keep.has(id) && s.herbs[id] > 0) out.push([id, s.herbs[id]]);
    return out;
  };
  Q.sellJunk = s => Q.junk(s).reduce((got, [id, n]) => got + G.Market.sell(s, id, n), 0);

  // ── 연단 진행 ──
  Q.craft = s => {
    const r = D.RECIPES.find(x => x.id === s.recipe);
    const pct = Math.round(Math.min(1, (s.craftProgress || 0) / X.CRAFT_DAYS) * 100);
    const etaDays = s.alloc.alchemy > 0 ? Math.ceil((X.CRAFT_DAYS - (s.craftProgress || 0)) / s.alloc.alchemy) : Infinity;
    return { pct, etaDays, ready: !!(r && Q.hasMats(s, r)), recipe: r };
  };
})();
