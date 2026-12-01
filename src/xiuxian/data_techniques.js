'use strict';
// 공법 — docs/lore/02_roots_techniques.md §2. 등급 순위 r: 0 = 무품 기초 토납법, 1~12 = 黄下 … 天上.
G.D = G.D || {};
(() => {
  const GRADES = ['yellow', 'mystic', 'earth', 'heaven'], SUBS = ['low', 'mid', 'high'];
  const ELEMS = ['metal', 'wood', 'water', 'fire', 'earth', 'none'];
  // 대품계별 수련 상한 (마지막으로 오를 수 있는 소경지). 天阶 = 상한 없음
  const CAP = { yellow: { realm: 1, minor: 3 }, mystic: { realm: 2, minor: 3 }, earth: { realm: 3, minor: 3 }, heaven: null };
  const T = [{ id: 'basic', r: 0, grade: 'none', sub: null, element: 'none', speed: 0.7, cap: { realm: 0, minor: 6 }, source: 'start', nameKey: 'tech.basic' }];
  GRADES.forEach((g, gi) => SUBS.forEach((s, si) => ELEMS.forEach(e => {
    const r = gi * 3 + si + 1;
    T.push({ id: `${g}_${s}_${e}`, r, grade: g, sub: s, element: e, speed: 1 + 0.25 * r, cap: CAP[g],
      source: g === 'yellow' ? 'market' : 'event', nameKey: `tech.${g}_${s}_${e}` });
  })));
  G.D.TECHS = T;
  G.D.TECH_GRADES = GRADES; G.D.TECH_SUBS = SUBS; G.D.TECH_ELEMS = ELEMS;
  // 공법 값: 방시 黄阶 가격 (하품영석)
  G.D.TECH_PRICE = { yellow_low: 300, yellow_mid: 900, yellow_high: 2500, mystic_low: 20000, mystic_mid: 50000, mystic_high: 120000, earth_low: 6e5, earth_mid: 1.5e6, earth_high: 4e6, heaven_low: 5e7, heaven_mid: 1.5e8, heaven_high: 4e8 };
  G.D.tech = id => T.find(t => t.id === id);
})();
