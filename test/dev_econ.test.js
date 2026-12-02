'use strict';
// 수익 · 사용자 · 별점 · 오프라인 수입 (Task 7)
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const Dev = G.Dev;
const NOW = new Date(2026, 11, 2, 12).getTime();
const world = () => { const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState(); return w; };
const withFam = (over, fn) => {
  const orig = Dev.fam;
  Dev.fam = (d, k) => (k in over ? over[k] : orig(d, k));
  try { fn(); } finally { Dev.fam = orig; }
};

test('econ_income_users_price', () => {
  const w = world();
  G.MP.unlock(w.mp2, 'gold', 'dev');
  w.mp2.caps.gold = 0;
  const aim = Dev.CFG.ratingAim; Dev.CFG.ratingAim = 4.0;   // 별점 회복을 막아 4.0(ratingF 0.85)에 고정
  try { for (let i = 0; i < 400; i++) Dev.tick(w, 10, NOW, false); } finally { Dev.CFG.ratingAim = aim; }
  const want = 40 * 0.85 * 0.01;
  assert.ok(Math.abs(Dev.income(w) - want) / want < 0.01, 'income ' + Dev.income(w));
  assert.ok(w.dev.money > 0 && w.dev.stats.earned === w.dev.money);
});

test('econ_crash_hits_rating', () => {
  const w = world();
  w.mp2.crashes = 2;
  const ev = Dev.tick(w, 0, NOW, false);
  assert.ok(Math.abs(w.dev.rating - 3.7) < 1e-9, 'rating ' + w.dev.rating);
  assert.strictEqual(w.dev.flags.firstCrash, true);
  assert.ok(ev.some(e => e.type === 'devRating' && e.d >= 0.1));
  Dev.tick(w, 0, NOW, false);
  assert.ok(Math.abs(w.dev.rating - 3.7) < 1e-9, 'no double hit');
});

test('econ_rating_recovers', () => {
  const w = world();
  w.dev.rating = 3.0;
  for (let i = 0; i < 600; i++) Dev.tick(w, 1, NOW, false);
  assert.ok(Math.abs(w.dev.rating - 3.2) < 1e-6, 'rating ' + w.dev.rating);
  w.dev.rating = 4.49;
  for (let i = 0; i < 6000; i++) Dev.tick(w, 1, NOW, false);
  assert.ok(w.dev.rating <= 4.5 + 1e-9 && w.dev.rating > 4.49);
});

test('econ_offline_cap', () => {
  const w = world();
  w.dev.users = 100;   // 100 × 0.01 = 1/초
  assert.ok(Math.abs(Dev.income(w) - 1) < 1e-9);
  const r = Dev.offline(w, 5 * 3600000);
  assert.ok(Math.abs(r.money - 7200) < 1e-6 && Math.abs(w.dev.money - 7200) < 1e-6);
  assert.strictEqual(r.sec, 7200);
  assert.strictEqual(w.dev.users, 100, 'users unchanged');
  assert.strictEqual(Dev.offline(w, -3600000), null);
  assert.strictEqual(Dev.offline(w, 30000), null);
  assert.strictEqual(Dev.offline(w, NaN), null);
  withFam({ 'offline.h': 4 }, () => assert.strictEqual(Dev.offline(w, 9 * 3600000).sec, 6 * 3600));
});

test('econ_offline_logger_only', () => {
  const w = world();
  w.dev.nodes['spd.clock'] = 1;
  assert.ok(Dev.assign(w, 0, 'gameSpeed').ok);
  const r0 = Dev.offline(w, 3600000);
  assert.strictEqual(r0.pts, 0);
  assert.ok(!w.dev.prog['gameSpeed:1']);
  withFam({ logger: true }, () => {
    const r1 = Dev.offline(w, 3600000);
    assert.ok(r1.pts > 0 && w.dev.prog['gameSpeed:1'] > 0);
    const need = Dev.next(w, 'gameSpeed').need;
    Dev.offline(w, 7200000); Dev.offline(w, 7200000);
    assert.ok(w.dev.prog['gameSpeed:1'] <= need + 1e-9, 'stops at need');
    assert.ok(!w.mp2.owned.gameSpeed, 'no completion offline');
  });
});
