'use strict';
// 최종 검토에서 나온 문제를 재현하는 시험
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, mk, fakeStorage } = require('./helpers');
const G = loadAll();
const { NO, FLAGS, newS, atBottleneck } = mk(G);

test('saves that parse but have bad fields start fresh and keep a .bak', () => {
  const bad = [
    { v: 1, xiu: { realm: 0, seed: 1, roots: {}, alloc: null }, tr: {} },
    { v: 1, xiu: { realm: 99, seed: 1, roots: {} }, tr: {} },
    { v: 1, xiu: { realm: 0, seed: 1, roots: {}, tech: 'zzz' }, tr: {} },
    { v: 1, xiu: { realm: 0, seed: 1, roots: {} }, tr: { on: null } },
    { v: 1, xiu: { realm: 1.5, seed: 1, roots: {} }, tr: {} },
    { v: 1, xiu: { realm: 0, minor: 42, seed: 1, roots: {} }, tr: {} },
    { v: 1, xiu: { realm: 0, seed: 1, roots: {}, artifacts: 'x' }, tr: {} },
  ];
  for (const b of bad) {
    const raw = JSON.stringify(b), st = fakeStorage({ 'tidle.save.v1': raw });
    const w = G.Save.load(st);
    assert.equal(w.xiu.day, 0, raw); assert.equal(st.getItem('tidle.save.v1.bak'), raw, raw);
    assert.doesNotThrow(() => G.Clock.step(w, 1000, 0), raw);
  }
});
test('heavenly root cheat never slows cultivation', () => {
  const s = newS(); s.roots = { metal: 0, wood: 80, water: 60, fire: 0, earth: 0, variant: null };
  s.techs.push('yellow_low_wood'); G.Xiu.setTech(s, 'yellow_low_wood');
  for (const v of [1, 2, 3]) assert.ok(G.Xiu.rate(s, { mul: k => (k === 'rootGrade' ? v : 1), flag: k => k === 'rootGradeOn' }) >= G.Xiu.rate(s, NO));
});
test('a rare market pill can be bought only once per refresh period', () => {
  const s = newS(); s.stones = 1e12; let day = -1;
  for (let d = 0; d < 30 * 2000; d += 30) { s.day = d; if (G.Market.list(s).some(o => o.id === 'pill:zhujidan')) { day = d; break; } }
  assert.ok(day >= 0, 'no zhujidan offer found');
  assert.equal(G.Market.buy(s, 'pill:zhujidan'), true);
  assert.equal(G.Market.buy(s, 'pill:zhujidan'), false);
  assert.ok(!G.Market.list(s).some(o => o.id === 'pill:zhujidan'));
});
test('number format at unit boundaries', () => {
  assert.equal(G.fmt(999950, 'en'), '1.00M');
  assert.equal(G.fmt(999.95e9, 'en'), '1.00T');
  assert.ok(!/e\+\d+[KMBT]/.test(G.fmt(1e15 - 1, 'en')));
  assert.equal(G.fmt(99999999, 'zh'), '1.00亿');
  assert.equal(G.fmt(99999999, 'ko'), '1.00억');
});
test('pills with no effect are not consumed', () => {
  const s = atBottleneck(0); s.pills.juqi = 1; s.pills.liaoshang = 1;
  assert.equal(G.Xiu.takePill(s, 'juqi', NO).gained, 0); assert.equal(s.pills.juqi, 1); assert.equal(s.toxin, 0);
  assert.equal(G.Xiu.takePill(s, 'liaoshang', NO).gained, 0); assert.equal(s.pills.liaoshang, 1);
});
