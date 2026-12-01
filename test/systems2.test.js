'use strict';
// 상용 수선 게임 참고 시스템: 법보 제련 · 비경 보스 · 천기첨 (docs/research/03_xianxia_commercial.md)
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, mk, mkTR } = require('./helpers');
const G = loadAll();
const { NO, FLAGS, MUL, newS } = mk(G);
const zhuji = () => { const s = newS(); s.realm = 1; s.minor = 0; s.stones = 1e9; s.mats = { ore: 999 }; G.Xiu.checkUnlocks(s, []); return s; };

// ── 법보 제련 ──
test('refine chance table falls from 100% to 10%, pity +5 per failure', () => {
  const s = zhuji(); s.artifacts.push('faqi_low');
  assert.equal(G.Refine.chance(s, 'faqi_low', NO), 1);
  s.refine = { faqi_low: 11 }; assert.equal(G.Refine.chance(s, 'faqi_low', NO).toFixed(2), '0.10');
  s.refinePity = { faqi_low: 2 }; assert.equal(G.Refine.chance(s, 'faqi_low', NO).toFixed(2), '0.20');
  assert.equal(G.Refine.chance(s, 'faqi_low', FLAGS('refine100')), 1);
});
test('refining succeeds, raises power, costs stones and ore', () => {
  const s = zhuji(); s.artifacts.push('faqi_low'); const p0 = G.Xiu.artPower(s, 'faqi_low'), st0 = s.stones, ore0 = s.mats.ore;
  const r = G.Refine.refine(s, 'faqi_low', NO, { next: () => 0 });
  assert.equal(r.ok, true); assert.equal(s.refine.faqi_low, 1); assert.ok(G.Xiu.artPower(s, 'faqi_low') > p0);
  assert.ok(s.stones < st0 && s.mats.ore < ore0);
});
test('failure below +6 keeps level; from +6 drops one; from +9 may damage; noDrop prevents both', () => {
  const s = zhuji(); s.artifacts.push('faqi_low');
  s.refine = { faqi_low: 4 }; G.Refine.refine(s, 'faqi_low', NO, { next: () => 0.999 }); assert.equal(s.refine.faqi_low, 4);
  s.refine = { faqi_low: 7 }; G.Refine.refine(s, 'faqi_low', NO, { next: () => 0.999 }); assert.equal(s.refine.faqi_low, 6);
  s.refine = { faqi_low: 10 }; const seq = [0.999, 0.0]; G.Refine.refine(s, 'faqi_low', NO, { next: () => seq.shift() });
  assert.equal(s.damaged.faqi_low, true); assert.ok(G.Xiu.artPower(s, 'faqi_low') < G.D.ARTIFACTS.faqi_low.power * (1 + 0.1 * 9));
  s.refine = { faqi_low: 10 }; s.damaged = {}; G.Refine.refine(s, 'faqi_low', FLAGS('noDrop'), { next: () => 0.999 });
  assert.equal(s.refine.faqi_low, 10); assert.ok(!s.damaged.faqi_low);
});
test('cannot refine without materials or beyond +12; repair clears damage', () => {
  const s = zhuji(); s.artifacts.push('faqi_low'); s.mats = { ore: 0 };
  assert.equal(G.Refine.refine(s, 'faqi_low', NO, { next: () => 0 }), null);
  s.mats.ore = 99; s.refine = { faqi_low: 12 }; assert.equal(G.Refine.refine(s, 'faqi_low', NO, { next: () => 0 }), null);
  s.damaged = { faqi_low: true }; assert.equal(G.Refine.repair(s, 'faqi_low'), true); assert.ok(!s.damaged.faqi_low);
});

// ── 비경 보스 ──
test('9 bosses, one per realm tier, with visible drop tables', () => {
  assert.equal(G.Secret.BOSSES.length, 9);
  for (const b of G.Secret.BOSSES) { assert.ok(b.drops.length >= 3); assert.ok(b.drops.every(d => d.p > 0 && d.p <= 1)); }
});
test('win chance follows combat power; oneHit forces win; keys are spent and regenerate', () => {
  const s = zhuji(); const b = G.Secret.BOSSES[1];
  const c = G.Secret.chance(s, b.id, NO); assert.ok(c > 0 && c < 1);
  assert.equal(G.Secret.chance(s, b.id, FLAGS('oneHit')), 1);
  assert.equal(s.keys, 3); G.Secret.fight(s, b.id, NO, G.rng(1)); assert.equal(s.keys, 2);
  G.Xiu.tick(s, 31, NO); assert.equal(s.keys, 3);
});
test('dropMul multiplies drop chances (capped at 100%)', () => {
  const s = zhuji(); const b = G.Secret.BOSSES[1];
  const d0 = G.Secret.dropChances(b, NO), d1 = G.Secret.dropChances(b, MUL('drop', 5));
  assert.ok(d1.every((p, i) => p >= d0[i] && p <= 1)); assert.ok(d1.some((p, i) => p > d0[i]));
});
test('a won fight gives drops into the inventory; a lost fight gives an injury', () => {
  const s = zhuji(); const b = G.Secret.BOSSES[1];
  const r = G.Secret.fight(s, b.id, FLAGS('oneHit'), { next: () => 0 });
  assert.equal(r.win, true); assert.ok(r.drops.length >= 3);
  const t = zhuji(); const big = G.Secret.BOSSES[8]; t.keys = 3;
  const r2 = G.Secret.fight(t, big.id, NO, { next: () => 0.999 }); assert.equal(r2.win, false); assert.ok(t.injury > 0);
  assert.equal(G.Secret.fight(t, big.id, NO, G.rng(1)).win === undefined, false);
});
test('no fight without keys', () => { const s = zhuji(); s.keys = 0; assert.equal(G.Secret.fight(s, G.Secret.BOSSES[0].id, NO, G.rng(1)), null); });

// ── 천기첨 ──
test('lottery rates sum to 1 and ten-pull costs 9', () => {
  const sum = G.Lottery.RATES.reduce((a, r) => a + r.p, 0); assert.ok(Math.abs(sum - 1) < 1e-9);
  const s = zhuji(); assert.equal(G.Lottery.cost(s, 10), G.Lottery.cost(s, 1) * 9);
});
test('pity guarantees epic or better within 50 pulls', () => {
  const s = zhuji(); s.pity = 0;
  const res = G.Lottery.pull(s, 50, NO, { next: () => 0.0001, int: () => 0, pick: a => a[0] });   // 매번 최하 등급이 나오는 운
  assert.ok(res.some(r => r.tier >= 3)); 
});
test('gacha100 makes every pull epic or better; not enough stones → null', () => {
  const s = zhuji(); const res = G.Lottery.pull(s, 10, FLAGS('gacha100'), G.rng(2));
  assert.ok(res.every(r => r.tier >= 3));
  const p = zhuji(); p.stones = 0; assert.equal(G.Lottery.pull(p, 1, NO, G.rng(1)), null);
});
test('lottery prizes land in the inventory', () => {
  const s = zhuji(); const before = JSON.stringify([s.pills, s.herbs, s.artifacts, s.techs, s.mats]);
  G.Lottery.pull(s, 10, NO, G.rng(5)); assert.notEqual(JSON.stringify([s.pills, s.herbs, s.artifacts, s.techs, s.mats]), before);
});

// ── 트레이너 새 기능 ──
test('new trainer features exist with hotkeys and realm gates', () => {
  for (const id of ['refine100', 'noDrop', 'dropMul', 'oneHit', 'gacha100']) assert.ok(G.TR.FEATURES.find(f => f.id === id), id);
  const tr = G.TR.newState(); tr.mp = 1e9;
  assert.equal(G.TR.buy(tr, 'oneHit', 1), false); assert.equal(G.TR.buy(tr, 'oneHit', 2), true);
  for (const l of ['zh', 'ko', 'en']) for (const f of G.TR.FEATURES) assert.ok(G.LANG[l][f.labelKey], l + f.labelKey);
});
