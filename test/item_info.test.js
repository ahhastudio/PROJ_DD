'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, mk } = require('./helpers');
const G = loadAll();
const { newS } = mk(G);
const ALL = () => [
  ...Object.keys(G.D.PILLS).map(id => ['pill', id]), ...Object.keys(G.D.HERBS).map(id => ['herb', id]),
  ...Object.keys(G.D.CORES).map(id => ['core', id]), ...Object.keys(G.D.ARTIFACTS).map(id => ['art', id]),
  ...G.D.TECHS.map(t => ['tech', t.id]),
];

test('every item has a flavor description in zh, ko, en', () => {
  for (const l of ['zh', 'ko', 'en']) {
    G.setLang(l);
    for (const [k, id] of ALL()) {
      const info = G.ItemInfo.describe(k, id, newS());
      assert.ok(info.flavor && !/^desc\./.test(info.flavor), `${l} ${k}:${id} flavor`);
      assert.ok(info.effects.length >= 1, `${l} ${k}:${id} effects`);
      assert.ok(info.effects.every(e => typeof e === 'string' && !/\{|\bundefined\b|NaN/.test(e)), `${l} ${k}:${id} ${info.effects}`);
    }
  }
  G.setLang('ko');
});
test('rarity classes follow quality colors', () => {
  const r = (k, id) => G.ItemInfo.describe(k, id, newS()).rarity;
  assert.equal(r('tech', 'basic'), 'q0'); assert.equal(r('tech', 'yellow_low_metal'), 'q1');
  assert.equal(r('tech', 'mystic_low_metal'), 'q3'); assert.equal(r('tech', 'heaven_high_metal'), 'q5');
  assert.equal(r('art', 'faqi_low'), 'q1'); assert.equal(r('art', 'fabao_top'), 'q4');
});
test('break pill effect names the realm and the bonus', () => {
  G.setLang('ko');
  const e = G.ItemInfo.describe('pill', 'zhujidan', newS()).effects.join(' ');
  assert.ok(e.includes('축기') && e.includes('30'), e);
});
test('pill effect shows current tolerance', () => {
  G.setLang('en'); const s = newS(); s.tolerance.juqi = 2;
  const e = G.ItemInfo.describe('pill', 'juqi', s).effects.join(' ');
  assert.ok(e.includes('64%'), e); G.setLang('ko');
});
test('technique effect shows affinity with my roots and its cap', () => {
  G.setLang('ko'); const s = newS(); s.roots = { metal: 100, wood: 0, water: 0, fire: 0, earth: 0, variant: null };
  const e = G.ItemInfo.describe('tech', 'yellow_low_metal', s).effects.join(' ');
  assert.ok(e.includes('×1.30') && e.includes('축기'), e);
});
test('realms have a description', () => {
  for (const l of ['zh', 'ko', 'en']) { G.setLang(l); for (let r = 0; r < G.D.REALMS.length; r++) assert.ok(!/^desc\./.test(G.ItemInfo.realmDesc(r)), `${l}:${r}`); }
  G.setLang('ko');
});
