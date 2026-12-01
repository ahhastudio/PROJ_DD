'use strict';
// 저장 · 불러오기. 깨지거나 버전이 다른 저장은 .bak으로 보관하고 새로 시작한다.
G.Save = G.Save || {};
(() => {
  const S = G.Save;
  S.KEY = 'tidle.save.v1';
  S.V = 1;

  S.newWorld = seed => {
    if (seed == null) seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    return { v: S.V, xiu: G.Xiu.newState(seed), tr: G.TR.newState(), wm: {}, lang: G.lang || 'ko', ach: {}, seen: {}, tut: 0, settings: S.defaultSettings() };
  };

  S.defaultSettings = () => ({ sound: true, bgm: true, volume: 0.6, particles: true });
  S.serialize = w => JSON.stringify({ v: S.V, savedAt: Date.now(), xiu: w.xiu, tr: w.tr, wm: w.wm || {}, lang: w.lang, ach: w.ach || {}, seen: w.seen || {}, tut: w.tut || 0, settings: w.settings || S.defaultSettings(), help: w.help || {}, achSeen: w.achSeen || 0 });

  // 새로 생긴 필드는 기본값으로 채운다 (한 단계 깊이까지)
  const withDefaults = (def, got) => {
    const out = Object.assign({}, def, got);
    for (const k in def) {
      const d = def[k];
      if (d && typeof d === 'object' && !Array.isArray(d) && got[k] && typeof got[k] === 'object') out[k] = Object.assign({}, d, got[k]);
    }
    return out;
  };

  const isObj = x => x != null && typeof x === 'object' && !Array.isArray(x);
  const OBJ_X = ['roots', 'herbs', 'cores', 'pills', 'tolerance', 'debuff', 'alloc', 'skill', 'acc', 'stats', 'seenEv', 'mats', 'refine', 'refinePity', 'damaged', 'auto'];
  const ARR_X = ['artifacts', 'equipped', 'techs', 'log', 'pending'];
  const OBJ_T = ['owned', 'on', 'values', 'caps'];
  const valid = w => {
    const x = w.xiu, t = w.tr, D = G.D;
    if (!Number.isInteger(x.realm) || x.realm < 0 || x.realm >= D.REALMS.length) return false;
    const nMin = D.REALMS[x.realm].minors.length;
    if (!Number.isInteger(x.minor) || x.minor < 0 || (nMin > 0 && x.minor >= nMin) || (nMin === 0 && x.minor !== 0)) return false;
    if (!D.tech(x.tech)) return false;
    if (!OBJ_X.every(k => isObj(x[k])) || !ARR_X.every(k => Array.isArray(x[k]))) return false;
    for (const k of ['day', 'xiuwei', 'stones', 'toxin', 'injury', 'mpEarned']) if (!Number.isFinite(x[k])) return false;
    if (!OBJ_T.every(k => isObj(t[k])) || !Number.isFinite(t.mp) || !Number.isFinite(t.risk)) return false;
    return true;
  };

  S.deserialize = str => {
    let o;
    try { o = JSON.parse(str); } catch (e) { return null; }
    if (!o || o.v !== S.V || !o.xiu || !o.tr) return null;
    if (typeof o.xiu.seed !== 'number' || !isObj(o.xiu.roots)) return null;
    const w = {
      v: S.V,
      xiu: withDefaults(G.Xiu.newState(o.xiu.seed), o.xiu),
      tr: withDefaults(G.TR.newState(), o.tr),
      wm: isObj(o.wm) ? o.wm : {},
      lang: typeof o.lang === 'string' ? o.lang : 'ko',
      ach: isObj(o.ach) ? o.ach : {}, seen: isObj(o.seen) ? o.seen : {}, tut: Number.isInteger(o.tut) ? o.tut : 0,
      settings: Object.assign(S.defaultSettings(), isObj(o.settings) ? o.settings : {}),
      help: isObj(o.help) ? o.help : {}, achSeen: Number.isInteger(o.achSeen) ? o.achSeen : 0,
      savedAt: Number.isFinite(o.savedAt) ? o.savedAt : null,
    };
    if (!valid(w)) return null;
    // 정리: 진행 중 표시 지우기, 없는 기연 버리기, 중복 법보는 정철로
    const x = w.xiu;
    x.breaking = 0;
    x.pending = x.pending.filter(p => p && G.D.EVENTS.some(e => e.id === p.id));
    for (const k in x.seenEv) if (!G.D.EVENTS.some(e => e.id === k)) delete x.seenEv[k];
    const uniq = [];
    for (const id of x.artifacts) { if (!G.D.ARTIFACTS[id]) continue; if (uniq.includes(id)) x.mats.ore = (x.mats.ore || 0) + G.Refine.dismantleOre(id); else uniq.push(id); }
    x.artifacts = uniq; x.equipped = [...new Set(x.equipped.filter(id => uniq.includes(id)))];
    // 마지막 확인: 한 조각 돌려 보고 터지면 깨진 저장으로 본다
    try { G.Clock.step(JSON.parse(JSON.stringify(w)), G.Clock.SLICE_MS, 0); } catch (e) { return null; }
    return w;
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

  S.suspended = false;   // 불러오기 · 처음부터 직전엔 저장하지 않는다 (새로 고침 때의 자동 저장이 덮어쓰지 않게)
  S.save = (storage, w) => {
    if (S.suspended) return false;
    try { storage.setItem(S.KEY, S.serialize(w)); return true; } catch (e) { return false; }
  };
})();
