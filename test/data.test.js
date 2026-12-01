'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load, P } = require('./load');
const DATA = ['src/core/ns.js','src/core/i18n.js','src/lang/zh.js','src/lang/ko.js','src/lang/en.js',
  'src/xiuxian/data_realms.js','src/xiuxian/data_roots.js','src/xiuxian/data_techniques.js',
  'src/xiuxian/data_items.js','src/xiuxian/data_events.js'];
const G = load(DATA);

test('realm ladder', () => {
  assert.deepEqual(P(G.D.REALMS.map(r => r.id)), ['lianqi','zhuji','jindan','yuanying','huashen','lianxu','heti','dacheng','dujie','feisheng']);
  assert.equal(G.D.REALMS[0].minors.length, 10);
  assert.ok(G.D.REALMS.slice(1, 9).every(r => r.minors.length === 4));
  assert.deepEqual(P(G.D.REALMS.map(r => r.trib)), [0,0,27,27,54,54,54,54,54,81]);
  assert.deepEqual(P(G.D.REALMS.map(r => r.demon)), [false,false,false,true,true,true,true,true,true,true]);
  assert.deepEqual(P(G.D.REALMS.slice(0, 5).map(r => r.life)), [120,200,500,1000,2000]);
});
test('every realm need is increasing along the stage ladder', () => {
  const all = G.D.STAGES.map(s => G.D.REALMS[s.realm].need[s.minor]);
  assert.ok(all.length === 10 + 8 * 4);
  for (let i = 1; i < all.length; i++) assert.ok(all[i] > all[i - 1], 'stage ' + i);
});
test('roots table', () => {
  assert.deepEqual(P(G.D.ROOTS.grades.map(g => g.mul)), [3, 2, 1, 0.5, 0.25]);
  assert.deepEqual(P(G.D.ROOTS.grades.map(g => g.breakBonus)), [0.10, 0.05, 0, -0.05, -0.10]);
});
test('techniques: ids, speed, caps', () => {
  const t = id => G.D.TECHS.find(x => x.id === id);
  assert.equal(t('basic').speed, 0.7);
  assert.equal(t('yellow_low_metal').speed, 1.25);
  assert.equal(t('heaven_high_fire').speed, 4);
  assert.deepEqual(P(t('basic').cap), { realm: 0, minor: 6 });
  assert.deepEqual(P(t('yellow_mid_wood').cap), { realm: 1, minor: 3 });
  assert.deepEqual(P(t('mystic_low_none').cap), { realm: 2, minor: 3 });
  assert.equal(t('heaven_low_water').cap, null);
  assert.ok(G.D.TECHS.length >= 12);
});
test('items exist with the ids other modules use', () => {
  for (const id of ['zhujidan','ningyuandan','huayingdan','huashendan','juqi','peiyuan','jiedu','yanshou','liaoshang'])
    assert.ok(G.D.PILLS[id], id);
  assert.equal(G.D.PILLS.zhujidan.breakFor, 1); assert.equal(G.D.PILLS.zhujidan.effect, 0.30);
  assert.equal(G.D.PRICES.zhujidan, 5000);
  for (const id of ['faqi_low','faqi_top','fabao_low','lingbao_low']) assert.ok(G.D.ARTIFACTS[id], id);
  assert.equal(G.D.STONE_RATE, 100);
});
test('30 events', () => { assert.equal(G.D.EVENTS.length, 30); });
test('banned terms absent in all languages', () => {
  const blob = JSON.stringify([G.LANG, G.D]);
  for (const w of ['结丹期','古宝','通天灵宝','玄天之宝','降尘丹','掌天瓶','乱星海','血色禁地','风灵月影','十三层','十三層'])
    assert.ok(!blob.includes(w), w);
});
test('every key used by data exists in zh, ko, en', () => {
  const keys = G.D.allTextKeys();
  assert.ok(keys.length > 80);
  for (const k of keys) for (const l of ['zh','ko','en']) assert.ok(G.LANG[l][k], `${l}:${k}`);
});
test('t falls back to key and fills vars', () => {
  G.setLang('ko'); assert.equal(G.t('no.such.key'), 'no.such.key');
  G.setLang('zh'); assert.equal(G.t('realm.jindan'), '金丹');
});
test('break-pill recipes use cores obtainable in the realm before the breakthrough', () => {
  for (const r of G.D.RECIPES) {
    const p = G.D.PILLS[r.pill]; if (p.kind !== 'break') continue;
    for (const c of Object.keys(r.cores)) assert.ok(G.D.CORES[c].tier <= p.breakFor, `${r.id} needs ${c}`);
  }
});
test('ko and en strings contain no Chinese characters', () => {
  for (const l of ['ko', 'en']) for (const [k, v] of Object.entries(G.LANG[l]))
    assert.ok(!/[一-鿿]/.test(v), `${l}:${k} = ${v}`);
});
