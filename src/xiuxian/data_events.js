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
  // 선택지 기연 (spec: 상용 수준 시스템). choices[i] = { key, p(성공 확률, 없으면 항상), win, lose }. safe = 자동 선택(60일 안에 고르지 않으면)
  // 효과 칸은 applyEffect와 같다 + lossFrac(영석 −비율) · gainFrac(영석 +비율)
  const C = (n, safe, choices) => { const e = G.D.EVENTS.find(x => x.id === 'ev' + n); e.safe = safe; e.choices = choices.map((c, i) => Object.assign({ key: `ev.${n}.c${i}` }, c)); };
  C(6, 1, [{ p: 0.7, win: { stones: 300 }, lose: { ambush: 0.2, injury: 10 } }, {}, { p: 0.7, win: { stones: 500 }, lose: { injury: 15 } }]);
  C(8, 1, [{ p: 0.6, win: { herb: 'herb_1000', herbN: 2 }, lose: { injury: 20 } }, {}, { p: 0.4, win: { herb: 'herb_1000', herbN: 1 }, lose: {} }]);
  C(12, 1, [{ win: { lossFrac: 0.3, artifact: 'faqi_top' } }, {}]);
  C(15, 1, [{ p: 0.65, win: { stones: 600 }, lose: { injury: 25 } }, { win: { lossFrac: 0.1 } }]);
  C(19, 1, [{ p: 0.7, win: { herb: 'herb_10000', herbN: 1, injury: 10 }, lose: { injury: 20 } }, {}]);
  C(20, 1, [{ p: 0.6, win: { tech: 'mystic' }, lose: { injury: 15 } }, {}]);
  C(23, 0, [{ win: { lossFrac: 0.1 } }, { p: 0.5, win: { stones: 200 }, lose: { injury: 15, lossFrac: 0.1 } }]);
  C(24, 0, [{ win: { herb: 'herb_1000', herbN: 1, stones: 200 } }, { p: 0.5, win: { herb: 'herb_1000', herbN: 3 }, lose: { injury: 20 } }]);
  C(28, 1, [{ p: 0.5, win: { artifact: 'fabao_mid', injury: 25 }, lose: { injury: 30 } }, {}]);
  C(29, 2, [{ p: 0.5, win: { gainFrac: 0.15 }, lose: { lossFrac: 0.1 } }, { p: 0.35, win: { gainFrac: 0.8 }, lose: { lossFrac: 0.4 } }, {}]);
  for (const e of G.D.EVENTS) if (e.choices) delete e.effect.gamble;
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
  for (const e of G.D.EVENTS) { k.add(e.textKey); if (e.choices) e.choices.forEach(c => k.add(c.key)); }
  for (const r of ['res.win', 'res.lose', 'res.done']) k.add(r);
  for (const l of G.D.LOG_KEYS) k.add(l);
  for (const sys of ['train', 'market', 'secret', 'alchemy', 'artifact', 'auction']) k.add('sys.' + sys);
  if (G.D.BOSSES) for (const b of G.D.BOSSES) { k.add(b.nameKey); k.add(b.descKey); }
  if (G.D.MATS) for (const id in G.D.MATS) { k.add(G.D.MATS[id].nameKey); k.add('desc.mat.' + id); }
  for (const l of ['log.refine_ok', 'log.refine_fail', 'log.refine_drop', 'log.refine_dmg', 'log.boss_win', 'log.boss_lose', 'log.lottery']) k.add(l);
  return [...k];
};
G.D.LOG_KEYS = ['log.minor', 'log.layer_fail', 'log.bottleneck', 'log.tech_cap', 'log.break_ok', 'log.fail_simple', 'log.fail_regress',
  'log.fail_root', 'log.fail_qi', 'log.trib_ok', 'log.trib_fail', 'log.ascend', 'log.craft_ok', 'log.craft_fail', 'log.craft_boom',
  'log.injury', 'log.gamble_win', 'log.gamble_lose', 'log.ambush', 'log.detected', 'log.unlock'];
