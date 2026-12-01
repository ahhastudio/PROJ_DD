'use strict';
// 기연 30개 — docs/lore/03_pills_artifacts_market.md §4.4 (범용 클리셰).
// effect: stones(× 경지 power) · herb · core(+阶) · xiuwei(현재 소경지 need 비율) · tech(대품계, 그 등급 무작위 공법) ·
//         pill · artifact · injury(일) · toxin · root(무작위 속성 +값) · ambush(영석 −비율)
G.D = G.D || {};
(() => {
  const E = (n, weight, minRealm, effect) => ({ id: 'ev' + n, weight, minRealm, effect, textKey: 'ev.' + n });
  G.D.EVENTS = [
    E(1, 2, 0, { tech: 'mystic', injury: 10 }),
    E(2, 6, 0, { artifact: 'faqi_mid' }),
    E(3, 4, 0, { stones: 300, pill: 'juqi', pillN: 5 }),
    E(4, 4, 0, { xiuwei: 0.4 }),
    E(5, 5, 0, { core: 1 }),
    E(6, 5, 0, { stones: 200 }),
    E(7, 2, 1, { herb: 'herb_1000', herbN: 2, core: 1 }),
    E(8, 4, 0, { herb: 'herb_1000', herbN: 1, injury: 5 }),
    E(9, 3, 1, { stones: 800 }),
    E(10, 2, 0, { xiuwei: 0.8 }),
    E(11, 4, 0, { xiuwei: 0.6 }),
    E(12, 2, 1, { artifact: 'faqi_top', ambush: 0.2 }),
    E(13, 1, 2, { tech: 'earth' }),
    E(14, 3, 0, { herb: 'herb_100', herbN: 4 }),
    E(15, 4, 1, { stones: 600, injury: 15 }),
    E(16, 4, 0, { herb: 'herb_1000', herbN: 1 }),
    E(17, 6, 0, { stones: 120 }),
    E(18, 2, 0, { root: 5 }),
    E(19, 2, 1, { herb: 'herb_10000', herbN: 1, injury: 10 }),
    E(20, 2, 1, { tech: 'mystic' }),
    E(21, 4, 0, { toxin: 20, root: 3 }),
    E(22, 3, 1, { core: 2, injury: 20 }),
    E(23, 5, 0, { ambush: 0.1 }),
    E(24, 4, 0, { stones: 400, injury: 5 }),
    E(25, 3, 3, { xiuwei: -0.2 }),
    E(26, 3, 0, { stones: 1500 }),
    E(27, 3, 0, { xiuwei: 0.3 }),
    E(28, 1, 2, { artifact: 'fabao_mid', injury: 25 }),
    E(29, 4, 0, { gamble: true }),
    E(30, 2, 3, { xiuwei: 1.0 }),
  ];
})();

// 데이터가 쓰는 모든 글자 키 (시험이 세 언어 모두에 있는지 확인)
G.D.allTextKeys = () => {
  const k = new Set();
  for (const r of G.D.REALMS) { k.add(r.nameKey); r.minors.forEach(m => k.add(m)); }
  for (const g of G.D.ROOTS.grades) k.add(g.key);
  for (const v in G.D.ROOTS.variants) k.add(G.D.ROOTS.variants[v]);
  for (const e of G.D.ROOTS.elements) k.add('elem.' + e);
  for (const t of G.D.TECHS) k.add(t.nameKey);
  for (const g of G.D.TECH_GRADES) k.add('grade.' + g);
  for (const s of G.D.TECH_SUBS) k.add('sub.' + s);
  for (const tbl of [G.D.PILLS, G.D.HERBS, G.D.CORES, G.D.ARTIFACTS]) for (const id in tbl) k.add(tbl[id].nameKey);
  for (const e of G.D.EVENTS) k.add(e.textKey);
  for (const l of G.D.LOG_KEYS) k.add(l);
  for (const sys of ['train', 'market', 'alchemy', 'artifact', 'auction']) k.add('sys.' + sys);
  return [...k];
};
G.D.LOG_KEYS = ['log.minor', 'log.layer_fail', 'log.bottleneck', 'log.tech_cap', 'log.break_ok', 'log.fail_simple', 'log.fail_regress',
  'log.fail_root', 'log.fail_qi', 'log.trib_ok', 'log.trib_fail', 'log.ascend', 'log.craft_ok', 'log.craft_fail', 'log.craft_boom',
  'log.injury', 'log.gamble_win', 'log.gamble_lose', 'log.ambush', 'log.detected', 'log.unlock'];
