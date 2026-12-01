'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load, P } = require('./load');
const G = load(['src/core/ns.js']);

test('rng is deterministic', () => {
  const a = G.rng(42), b = G.rng(42);
  assert.deepEqual([a.next(), a.next()], [b.next(), b.next()]);
  const r = G.rng(1); for (let i = 0; i < 100; i++) { const v = r.int(2, 5); assert.ok(v >= 2 && v <= 5); }
});
test('fmt units', () => {
  assert.equal(G.fmt(9999, 'zh'), '9999');
  assert.equal(G.fmt(12345, 'zh'), '1.23万');
  assert.equal(G.fmt(1.5e8, 'zh'), '1.50亿');
  assert.equal(G.fmt(12345, 'ko'), '1.23만');
  assert.equal(G.fmt(12345, 'en'), '12.3K');
  assert.ok(!/NaN|undefined/.test(G.fmt(3e17, 'zh')));
  assert.ok(!/NaN|undefined/.test(G.fmt(3e40, 'en')));
});
test('clamp', () => { assert.equal(G.clamp(5, 1, 3), 3); assert.equal(G.clamp(NaN, 1, 3), 1); });
