'use strict';
// 다국어: G.LANG[lang][key] 표에서 찾고, {name} 자리에 vars를 넣는다. 없는 키는 키 그대로.
G.LANG = G.LANG || {};
G.lang = 'ko';
(() => {
  const warned = {};
  G.setLang = l => { if (G.LANG[l]) G.lang = l; };
  G.t = (key, vars) => {
    const tbl = G.LANG[G.lang] || {};
    let s = tbl[key];
    if (s == null) {
      if (!warned[key]) { warned[key] = 1; if (typeof console !== 'undefined') console.warn('[i18n] missing', G.lang, key); }
      return key;
    }
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return s;
  };
})();
