'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const NO = () => G.Xiu.NO_MODS;

test('roots grade from values', () => {
  assert.equal(G.Xiu.rootGrade({ metal: 80, wood: 0, water: 0, fire: 0, earth: 0 }).n, 1);
  assert.equal(G.Xiu.rootGrade({ metal: 80, wood: 0, water: 0, fire: 0, earth: 0 }).mul, 3);
  assert.equal(G.Xiu.rootGrade({ metal: 40, wood: 40, water: 40, fire: 40, earth: 40 }).mul, 0.25);
  assert.equal(G.Xiu.rootGrade({ metal: 40, wood: 0, water: 40, fire: 0, earth: 0 }).mul, 2.2);  // 금생수: 상생 쌍
});
test('same seed, same start roots; seeds differ', () => {
  assert.deepEqual(P(G.Xiu.newState(7).roots), P(G.Xiu.newState(7).roots));
  const grades = new Set(); for (let s = 0; s < 200; s++) grades.add(G.Xiu.rootGrade(G.Xiu.newState(s).roots).n);
  assert.ok(grades.has(5) && grades.has(4) && grades.has(3));
});
test('cultivating raises minor stages and earns MP', () => {
  const s = G.Xiu.newState(1); s.roots = { metal: 90, wood: 0, water: 0, fire: 0, earth: 0, variant: null };
  const ev = G.Xiu.tick(s, 2000, NO());
  assert.ok(s.minor > 0 && s.mpEarned > 0);
  assert.ok(ev.some(e => e.type === 'minor'));
});
test('stops at bottleneck at 炼气大圆满', () => {
  const s = G.Xiu.newState(1); s.tech = 'yellow_low_metal'; s.roots.metal = 100;
  G.Xiu.tick(s, 1e6, NO());
  assert.equal(s.realm, 0); assert.equal(s.minor, 9); assert.equal(s.bottleneck, true);
});
test('basic technique caps at 炼气 7층', () => {
  const s = G.Xiu.newState(1); s.roots.metal = 100;
  const ev = G.Xiu.tick(s, 1e6, NO());
  assert.ok(s.minor <= 6); assert.ok(ev.some(e => e.type === 'tech_cap'));
  assert.equal(ev.filter(e => e.type === 'tech_cap').length, 1);
});
test('trainer multiplier speeds cultivation', () => {
  const a = G.Xiu.newState(3), b = G.Xiu.newState(3);
  G.Xiu.tick(a, 100, NO());
  G.Xiu.tick(b, 100, { mul: k => (k === 'xiuwei' ? 5 : 1), flag: () => false });
  assert.ok(b.minor * 1e6 + b.xiuwei > a.minor * 1e6 + a.xiuwei);
});
test('affinity: same element beats conquering element', () => {
  const s = G.Xiu.newState(1); s.roots = { metal: 100, wood: 0, water: 0, fire: 0, earth: 0, variant: null };
  s.tech = 'yellow_low_metal'; const same = G.Xiu.rate(s, NO());
  s.tech = 'yellow_low_wood';  const conquered = G.Xiu.rate(s, NO());   // 금극목
  assert.ok(same > conquered * 5);
});
test('lifespan reaching zero does not kill', () => {
  const s = G.Xiu.newState(1); G.Xiu.tick(s, 365 * 500, NO());
  assert.ok(G.Xiu.lifeLeft(s) <= 0); assert.equal(s.dead, undefined);
});
test('huge single tick is fast and finite', () => {
  const s = G.Xiu.newState(2); const t0 = Date.now(); G.Xiu.tick(s, 1e7, NO());
  assert.ok(Date.now() - t0 < 500); assert.ok(Number.isFinite(s.xiuwei) && s.xiuwei >= 0);
});
test('higher realm cultivates faster (realm rate multiplier)', () => {
  const s = G.Xiu.newState(1); const r0 = G.Xiu.rate(s, NO()); s.realm = 2;
  assert.ok(Math.abs(G.Xiu.rate(s, NO()) / r0 - Math.pow(G.Xiu.REALM_RATE_K, 2)) < 1e-9);
});
