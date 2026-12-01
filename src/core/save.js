'use strict';
// 저장 · 불러오기. 깨지거나 버전이 다른 저장은 .bak으로 보관하고 새로 시작한다.
G.Save = G.Save || {};
(() => {
  const S = G.Save;
  S.KEY = 'tidle.save.v1';
  S.V = 1;

  S.newWorld = seed => {
    if (seed == null) seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    return { v: S.V, xiu: G.Xiu.newState(seed), tr: G.TR.newState(), wm: {}, lang: G.lang || 'zh' };
  };

  S.serialize = w => JSON.stringify({ v: S.V, savedAt: Date.now(), xiu: w.xiu, tr: w.tr, wm: w.wm || {}, lang: w.lang });

  // 새로 생긴 필드는 기본값으로 채운다 (한 단계 깊이까지)
  const withDefaults = (def, got) => {
    const out = Object.assign({}, def, got);
    for (const k in def) {
      const d = def[k];
      if (d && typeof d === 'object' && !Array.isArray(d) && got[k] && typeof got[k] === 'object') out[k] = Object.assign({}, d, got[k]);
    }
    return out;
  };

  S.deserialize = str => {
    let o;
    try { o = JSON.parse(str); } catch (e) { return null; }
    if (!o || o.v !== S.V || !o.xiu || !o.tr) return null;
    if (typeof o.xiu.realm !== 'number' || typeof o.xiu.seed !== 'number' || !o.xiu.roots) return null;
    return {
      v: S.V,
      xiu: withDefaults(G.Xiu.newState(o.xiu.seed), o.xiu),
      tr: withDefaults(G.TR.newState(), o.tr),
      wm: o.wm || {},
      lang: o.lang || 'zh',
    };
  };

  S.load = storage => {
    let raw = null;
    try { raw = storage.getItem(S.KEY); } catch (e) { raw = null; }
    if (raw == null) return S.newWorld();
    const w = S.deserialize(raw);
    if (w) return w;
    try { storage.setItem(S.KEY + '.bak', raw); } catch (e) { /* 저장소가 꽉 찼으면 포기 */ }
    return S.newWorld();
  };

  S.save = (storage, w) => {
    try { storage.setItem(S.KEY, S.serialize(w)); return true; } catch (e) { return false; }
  };
})();
