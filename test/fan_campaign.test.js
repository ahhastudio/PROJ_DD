'use strict';
// 판타지 캠페인 · 보급함 · 긴급 보급 · 하루 초기화 · 해금 (Task 5)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan || {};
const H = 3600;
const MODS = (o = {}, flags = []) => ({ mul: k => (k in o ? o[k] : 1), flag: k => flags.includes(k) });

test('next_stage_boundaries', () => {
  assert.equal(Fan.nextStage('1-15'), '2-1');
  assert.equal(Fan.nextStage('20-45'), null);
  assert.equal(Fan.nextStage('1-1'), '1-2');
  assert.equal(Fan.nextStage('9-99'), null);
});

test('first_clear_only', () => {
  const f = Fan.newState(1);
  const a = Fan.clearStage(f, '1-1');
  assert.ok(a.rewards.gold > 0);
  assert.equal(f.cur.gold, a.rewards.gold);
  assert.equal(f.best, '1-1');
  const g = f.cur.gold;
  const b = Fan.clearStage(f, '1-1');
  assert.equal(b.rewards, null); assert.deepEqual(P(b.unlocks), []);
  assert.equal(f.cur.gold, g);
  const boss = Fan.clearStage(f, '1-15');
  assert.ok(boss.rewards.dia > 0);
});

test('unlock_on_clear', () => {
  const f = Fan.newState(1);
  assert.ok(!f.unlocked.recruit);
  Fan.clearStage(f, '1-14');
  assert.ok(!f.unlocked.recruit);
  const r = Fan.clearStage(f, '1-15');
  assert.ok(f.unlocked.recruit && f.unlocked.awaken);
  assert.ok(r.unlocks.includes('recruit'));
  assert.deepEqual(P(Fan.UNLOCK), P(Object.assign({}, Fan.UNLOCK)));
  assert.equal(Fan.UNLOCK.rush, '3-25'); assert.equal(Fan.UNLOCK.focus, '4-10'); assert.equal(Fan.UNLOCK.autoUlt, '2-1');
  assert.equal(Fan.chapterOf(f), 1);
});

test('supply_cap_16h', () => {
  const f = Fan.newState(1); f.best = '1-12'; f.supplyAt = 1000;
  const p = Fan.supplyPending(f, 1000 + 20 * H * 1000, Fan.NO_MODS);
  assert.equal(p.sec, 16 * H);
  const q = Fan.supplyPending(f, 1000 + 16 * H * 1000, Fan.NO_MODS);
  assert.equal(p.gold, q.gold);
});

test('supply_uncap_flag', () => {
  const f = Fan.newState(1); f.best = '1-12'; f.supplyAt = 1000;
  const p = Fan.supplyPending(f, 1000 + 20 * H * 1000, MODS({}, ['idleUncap']));
  assert.equal(p.sec, 20 * H);
  assert.equal(Fan.supplyPending(f, 1000 + 20 * H * 1000, Fan.NO_MODS).sec, 16 * H);
  const base = Fan.supplyPending(f, 1000 + 20 * H * 1000, Fan.NO_MODS);
  assert.ok(p.gold > base.gold);
  const m = Fan.supplyPending(f, 1000 + 2 * H * 1000, MODS({ idle: 2, gold: 1.5 }));
  const n = Fan.supplyPending(f, 1000 + 2 * H * 1000, Fan.NO_MODS);
  assert.ok(Math.abs(m.gold - n.gold * 3) <= 2);
  assert.ok(Math.abs(m.xp - n.xp * 2) <= 2);
});

test('supply_clock_backwards', () => {
  const f = Fan.newState(1); f.best = '1-12'; f.supplyAt = 5000000;
  const p = Fan.supplyPending(f, 4000000, Fan.NO_MODS);
  assert.equal(p.sec, 0); assert.equal(p.gold, 0); assert.equal(p.gear, 0);
  Fan.claimSupply(f, 4000000, Fan.NO_MODS);
  assert.equal(f.supplyAt, 4000000); assert.equal(f.cur.gold, 0);
});

test('supply_claim_pays', () => {
  const f = Fan.newState(1); f.best = '2-10'; f.supplyAt = 1000;
  const now = 1000 + 3 * H * 1000;
  const p = Fan.supplyPending(f, now, Fan.NO_MODS);
  assert.ok(p.gold > 0 && p.xp > 0);
  Fan.claimSupply(f, now, Fan.NO_MODS);
  assert.equal(f.cur.gold, p.gold); assert.equal(f.supplyAt, now);
  assert.equal(Fan.supplyPending(f, now, Fan.NO_MODS).gold, 0);
  const r1 = Fan.supplyRate(Object.assign(Fan.newState(1), { best: '1-1' }));
  assert.ok(Fan.supplyRate(f).gold > r1.gold);
});

test('rush_costs', () => {
  const f = Fan.newState(1); f.best = '3-24'; f.supplyAt = 1; f.cur.dia = 1000;
  const t = new Date(2026, 5, 1, 12).getTime();
  assert.equal(Fan.rush(f, t).ok, false);
  f.best = '3-25'; f.unlocked.rush = true;
  const costs = [];
  for (let i = 0; i < 3; i++) { const r = Fan.rush(f, t); assert.ok(r.ok); costs.push(r.cost); }
  assert.deepEqual(costs, [0, 60, 120]);
  assert.equal(f.cur.dia, 1000 - 180);
  // 하루 1 무료 + 2 유료가 끝: 4번째는 실패, 다이아 그대로, rushCost는 null
  const gold = f.cur.gold, fourth = Fan.rush(f, t);
  assert.equal(fourth.ok, false); assert.equal(fourth.exhausted, true);
  assert.equal(Fan.rushCost(f, t), null);
  assert.equal(f.cur.dia, 1000 - 180); assert.equal(f.cur.gold, gold);
  assert.equal(Fan.rushCost(f, t + 24 * 3600 * 1000), 0);   // 다음 날 다시 무료
  assert.ok(f.cur.gold > 0);
  const poor = Fan.newState(1); poor.best = '3-25'; poor.unlocked.rush = true; poor.cur.dia = 0;
  Fan.rush(poor, t);
  const bad = Fan.rush(poor, t);
  assert.equal(bad.ok, false); assert.equal(bad.cost, 60); assert.equal(poor.cur.dia, 0);
});

test('daily_reset_midnight', () => {
  const f = Fan.newState(1); f.best = '3-25'; f.unlocked.rush = true; f.cur.dia = 1000;
  const late = new Date(2026, 5, 1, 23, 59).getTime(), early = new Date(2026, 5, 2, 0, 1).getTime();
  assert.equal(Fan.dayKey(late), '2026-06-01'); assert.equal(Fan.dayKey(early), '2026-06-02');
  assert.equal(Fan.rush(f, late).cost, 0);
  assert.equal(Fan.rush(f, late).cost, 60);
  assert.equal(Fan.rush(f, early).cost, 0);
  assert.equal(Fan.rollDay(f, early), false);
  assert.equal(f.day, '2026-06-02');
});

test('rush_applies_mods', () => {
  const t = new Date(2026, 5, 1, 12).getTime();
  const mk = () => { const f = Fan.newState(1); f.best = '3-25'; f.unlocked.rush = true; return f; };
  const a = mk(), b = mk();
  const base = Fan.rush(a, t).gain, m = Fan.rush(b, t, MODS({ idle: 2, gold: 1.5, xp: 2 })).gain;
  assert.ok(Math.abs(m.gold - base.gold * 3) <= 2);
  assert.ok(Math.abs(m.xp - base.xp * 4) <= 2);
  assert.equal(m.sec, 3 * H);
});

test('rush_cost_rolls_day', () => {
  const f = Fan.newState(1); f.best = '3-25'; f.unlocked.rush = true; f.cur.dia = 1000;
  const late = new Date(2026, 5, 1, 23, 59).getTime(), early = new Date(2026, 5, 2, 0, 1).getTime();
  Fan.rush(f, late);
  assert.equal(Fan.rushCost(f, late), 60);
  assert.equal(Fan.rushCost(f, early), 0);
});

test('supply_new_state_zero', () => {
  const f = Fan.newState(1);
  assert.equal(f.supplyAt, 0);
  assert.equal(Fan.supplyPending(f, Date.now(), Fan.NO_MODS).sec, 0);
});
