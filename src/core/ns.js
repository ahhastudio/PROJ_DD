'use strict';
// 전역 이름공간 G와 공용 유틸 (난수 · 수 표기 · 자르기)
var G = globalThis.G || (globalThis.G = {});

G.clamp = (v, lo, hi) => (Number.isNaN(v) || v == null) ? lo : Math.min(hi, Math.max(lo, v));

// 시드 난수 (mulberry32)
G.rng = seed => {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const r = {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: arr => arr[Math.floor(next() * arr.length)],
    weighted(arr, wfn) {
      const tot = arr.reduce((s, x) => s + wfn(x), 0);
      let k = next() * tot;
      for (const x of arr) { k -= wfn(x); if (k < 0) return x; }
      return arr[arr.length - 1];
    },
    state: () => a,
  };
  return r;
};

// 끝자리 0을 지운 짧은 표기(사람 수 · 배율): 1000.00만 → 1000만 · 1.50억 → 1.5억 · 10.0M → 10M
G.fmtS = (n, lang) => G.fmt(n, lang).replace(/(\.\d*?)0+(?=[^\d.]*$)/, '$1').replace(/\.(?=[^\d.]*$)/, '');
// 큰 수 표기: zh 万/亿/万亿, ko 만/억/조, en K/M/B/T. 아주 큰 수(1경 · 1000T 이상)는 지수 표기.
G.fmt = (n, lang) => {
  lang = lang || G.lang || 'zh';
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '0';
  const neg = n < 0 ? '-' : ''; n = Math.abs(n);
  if (n < 1e4) return neg + (Number.isInteger(n) ? String(n) : n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0));
  // 반올림하면 다음 단위가 되는 값(예: 999,950 → 1000K)은 다음 단위로 올린다
  if (lang === 'en') {
    const u = [[1e3, 'K'], [1e6, 'M'], [1e9, 'B'], [1e12, 'T']];
    for (const [v, s] of u) {
      const x = n / v;
      if (x < 999.5) return neg + (x < 10 ? x.toFixed(2) : x < 100 ? x.toFixed(1) : x.toFixed(0)) + s;
    }
    return neg + n.toExponential(2);
  }
  const [wan, yi, zhao] = lang === 'ko' ? ['만', '억', '조'] : ['万', '亿', '万亿'];
  if (n / 1e4 < 9999.995) return neg + (n / 1e4).toFixed(2) + wan;
  if (n / 1e8 < 9999.995) return neg + (n / 1e8).toFixed(2) + yi;
  if (n / 1e12 < 9999.995) return neg + (n / 1e12).toFixed(2) + zhao;
  return neg + n.toExponential(2);
};
