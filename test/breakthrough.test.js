'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, mk } = require('./helpers');
const G = loadAll();
const { NO, FLAGS, atBottleneck } = mk(G);

test('base chance for 炼气→筑基 with 五灵根 and no pill', () => {
  const s = atBottleneck(0, { roots: 'five' });
  assert.equal(G.Xiu.breakChance(s, NO, { pills: [], demonsMissed: 0 }).toFixed(2), '0.10');
});
test('筑基丹 adds 0.30, third pill adds nothing, wrong-realm pill adds nothing', () => {
  const s = atBottleneck(0, { roots: 'three' });
  assert.equal(G.Xiu.breakChance(s, NO, { pills: ['zhujidan', 'zhujidan', 'zhujidan'], demonsMissed: 0 }).toFixed(2), '0.80');
  assert.equal(G.Xiu.breakChance(s, NO, { pills: ['ningyuandan'], demonsMissed: 0 }).toFixed(2), '0.20');
});
test('chance is clamped to 0.95 and break100 forces 1', () => {
  const s = atBottleneck(0, { roots: 'heaven' });
  assert.equal(G.Xiu.breakChance(s, NO, { pills: ['zhujidan', 'zhujidan'], demonsMissed: 0 }).toFixed(2), '0.90');
  const old = G.D.REALMS[1].baseBreak; G.D.REALMS[1].baseBreak = 0.5;
  try { assert.equal(G.Xiu.breakChance(s, NO, { pills: ['zhujidan', 'zhujidan'], demonsMissed: 0 }), 0.95); }
  finally { G.D.REALMS[1].baseBreak = old; }
  s.toxin = 60; assert.equal(G.Xiu.breakChance(s, NO, { pills: [], demonsMissed: 9 }), 0.01);
  assert.equal(G.Xiu.breakChance(s, FLAGS('break100'), { pills: [], demonsMissed: 0 }), 1);
});
test('missed heart demons and heavy toxin lower the chance', () => {
  const s = atBottleneck(3, { roots: 'heaven' });
  const base = G.Xiu.breakChance(s, NO, { pills: [], demonsMissed: 0 });
  assert.equal((base - G.Xiu.breakChance(s, NO, { pills: [], demonsMissed: 1 })).toFixed(2), '0.10');
  s.toxin = 60; assert.ok(G.Xiu.breakChance(s, NO, { pills: [], demonsMissed: 0 }) < base);
});
test('jindan entry has 27 bolts, no demons; yuanying has demons', () => {
  assert.equal(G.Xiu.startBreak(atBottleneck(1), NO, []).bolts, 27);
  assert.equal(G.Xiu.startBreak(atBottleneck(1), NO, []).demons, 0);
  assert.ok(G.Xiu.startBreak(atBottleneck(2), NO, []).demons >= 3);
});
test('startBreak consumes held pills unless pillsInfinite; needs bottleneck', () => {
  const s = atBottleneck(0); s.pills.zhujidan = 3;
  G.Xiu.startBreak(s, NO, ['zhujidan', 'zhujidan', 'zhujidan']); assert.equal(s.pills.zhujidan, 1);
  const t = atBottleneck(0); t.pills.zhujidan = 1;
  G.Xiu.startBreak(t, FLAGS('pillsInfinite'), ['zhujidan']); assert.equal(t.pills.zhujidan, 1);
  const u = atBottleneck(0); u.bottleneck = false; assert.equal(G.Xiu.startBreak(u, NO, []), null);
});
test('technique cap blocks breaking into a higher realm', () => {
  const s = atBottleneck(1); s.tech = 'yellow_low_metal';
  assert.equal(G.Xiu.startBreak(s, NO, []).blocked, 'tech');
});
test('trib100 always survives all bolts', () => {
  const s = atBottleneck(7);
  const m = FLAGS('break100', 'trib100');
  const r = G.Xiu.resolveBreak(s, G.Xiu.startBreak(s, m, []), m, G.rng(1), 0);
  assert.equal(r.ok, true); assert.equal(r.boltsSurvived, 54); assert.equal(s.realm, 8); assert.equal(s.minor, 0);
});
test('failure never kills and keeps realm', () => {
  const keys = new Set();
  for (let seed = 0; seed < 300; seed++) {
    const s = atBottleneck(3); const a = G.Xiu.startBreak(s, NO, []);
    const r = G.Xiu.resolveBreak(s, a, NO, G.rng(seed), 5);
    if (!r.ok) { assert.equal(s.realm, 3); assert.equal(s.dead, undefined); keys.add(r.failKey); }
  }
  for (const k of keys) assert.ok(['fail_simple', 'fail_regress', 'fail_root', 'fail_qi'].includes(k), k);
  assert.ok(keys.has('fail_simple') && keys.has('fail_regress'));
});
test('dujie success ascends', () => {
  const s = atBottleneck(8); const m = FLAGS('break100', 'trib100');
  const r = G.Xiu.resolveBreak(s, G.Xiu.startBreak(s, m, []), m, G.rng(1), 0);
  assert.equal(r.boltsSurvived, 81); assert.equal(s.ascended, true); assert.equal(s.realm, 9);
});
