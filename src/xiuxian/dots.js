'use strict';
// 빨간 점(小红点): 할 수 있는 일이 생긴 탭을 계산한다 (DOM 없음, 화면은 view.js가 그린다)
G.Dots = G.Dots || {};
(() => {
  const X = G.Xiu, D = G.D, Dt = G.Dots;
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
      alchemy: X.unlocked(s, 'alchemy') && s.alloc.alchemy === 0 && D.RECIPES.some(r => G.QoL.hasMats(s, r)),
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

})();
