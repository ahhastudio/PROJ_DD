'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, NOW = new Date(2026, 11, 2, 12).getTime();
const stg = i => FD.stageList()[i].id;
const mk = (bestI, own = ['shards', 'stageSkip', 'questRush']) => {
  const fan = Fan.newGame(5, NOW);
  if (bestI >= 0) { fan.best = stg(bestI); Fan.syncUnlocks(fan); }
  fan.stage = stg(bestI + 1);
  const mp = G.MP.newState(); mp.on.master = true;
  for (const id of own) mp.owned[id] = 'base';
  return { fan, mp2: mp };
};

test('mp_skip_frontier_only', () => {
  const fan = Fan.newGame(5, NOW);
  fan.best = '1-3'; fan.stage = '1-4';
  const gold = fan.cur.gold, exp = Fan.clearReward('1-4').gold;
  const r = Fan.skipStage(fan, NOW);
  assert.ok(r); assert.strictEqual(fan.best, '1-4'); assert.strictEqual(fan.stage, '1-5');
  assert.strictEqual(fan.cur.gold - gold, exp);
  assert.strictEqual(Fan.battle(fan), null);
  fan.stage = '1-2';
  assert.strictEqual(Fan.skipStage(fan, NOW), null);
  const g2 = fan.cur.gold; fan.stage = '1-6'; // 앞이 아님(best 1-4 → 앞은 1-5)
  assert.strictEqual(Fan.skipStage(fan, NOW), null); assert.strictEqual(fan.cur.gold, g2);
  const L = FD.stageList(), last = L[L.length - 1].id;
  fan.best = last; fan.stage = last;
  assert.strictEqual(Fan.skipStage(fan, NOW), null);
});
test('mp_skip_unlocks', () => {
  const fan = Fan.newGame(5, NOW), i = FD.stageIndex(Fan.UNLOCK.recruit);
  fan.best = stg(i - 1); fan.stage = stg(i);
  assert.ok(!fan.unlocked.recruit);
  const r = Fan.skipStage(fan, NOW);
  assert.ok(r.unlocks.includes('recruit')); assert.ok(fan.unlocked.recruit);
});
test('mp_skip_last_stage_ending', () => {
  const L = FD.stageList(), n = L.length, fan = Fan.newGame(5, NOW);
  fan.best = L[n - 2].id; fan.stage = L[n - 1].id;
  assert.ok(Fan.skipStage(fan, NOW)); assert.strictEqual(fan.stage, L[n - 1].id);
  assert.strictEqual(fan.best, L[n - 1].id);
  assert.strictEqual(Fan.skipStage(fan, NOW), null);
});
test('mp_shards_add', () => {
  const w = mk(0), id = Object.keys(w.fan.heroes)[0], c = w.fan.heroes[id].copies;
  w.fan; Object.assign(w, {});
  const r = G.MP.act(w, 'shards', id, NOW);
  assert.ok(r.ok); assert.strictEqual(w.fan.heroes[id].copies, c + 10);
  assert.strictEqual(w.mp2.gauge, 15);
  const w2 = mk(0), none = FD.HEROES.find(h => !w2.fan.heroes[h.id]).id;
  const r2 = G.MP.act(w2, 'shards', none, NOW);
  assert.ok(!r2.ok); assert.strictEqual(w2.mp2.gauge, 0); assert.ok(!w2.fan.heroes[none]);
});
test('mp_quest_rush', () => {
  const w = mk(0); w.fan.unlocked.quests = true; Fan.starter(w.fan, 5);   // 옛 출발(동료 다섯)과 같은 수
  FD.HEROES.filter(h => h.rarity === 'ssr').slice(0, 12).forEach(h => Fan.addCopy(w.fan, h.id));
  for (const id in w.fan.heroes) w.fan.heroes[id].lv = 50;
  Fan.questRoll(w.fan, NOW);
  const solo = w.fan.quests.list.filter(q => !q.team);
  const started = [];
  for (const q of solo) { const ids = Fan.questAuto(w.fan, q.id); if (ids && started.length < 2 && Fan.questStart(w.fan, q.id, ids, NOW)) started.push(q); }
  assert.strictEqual(started.length, 2);
  const idle = w.fan.quests.list.filter(q => q.startedAt == null);
  assert.ok(idle.length > 0);
  const r = G.MP.act(w, 'questRush', null, NOW);
  assert.ok(r.ok); assert.strictEqual(w.mp2.gauge, 10);
  for (const q of started) assert.ok(Fan.questDone(q, NOW));
  for (const q of idle) assert.strictEqual(q.startedAt, null);
  const g = w.mp2.gauge;
  for (const q of started) Fan.questClaim(w.fan, q.id, NOW);
  const r2 = G.MP.act(w, 'questRush', null, NOW);
  assert.ok(!r2.ok); assert.strictEqual(r2.why.key, 'mp.why.noQuest'); assert.strictEqual(w.mp2.gauge, g);
});
test('mp_act_lump_can_crash', () => {
  const w = mk(3); w.mp2.gauge = 80;
  const g = w.fan.cur.gold, r = G.MP.act(w, 'stageSkip', null, NOW);
  assert.ok(r.ok); assert.strictEqual(w.fan.best, stg(4)); assert.ok(w.fan.cur.gold > g);
  assert.strictEqual(w.mp2.haltUntil, NOW + 60000); assert.strictEqual(w.mp2.crashes, 1);
  assert.ok(r.events && r.events.some(e => e.type === 'mpCrash'));
  assert.ok(!G.MP.act(w, 'stageSkip', null, NOW + 1000).ok, 'halted');
});
test('mp_act_needs_master_and_game', () => {
  let w = mk(3); w.mp2.on.master = false;
  assert.ok(!G.MP.act(w, 'stageSkip', null, NOW).ok); assert.strictEqual(w.fan.best, stg(3));
  w = mk(3); w.wm = { wins: { fantasy: { open: false } } };
  assert.ok(!G.MP.act(w, 'stageSkip', null, NOW).ok); assert.strictEqual(w.fan.best, stg(3));
  w = mk(3); w.mp2.haltUntil = NOW + 5000;
  assert.ok(!G.MP.act(w, 'stageSkip', null, NOW).ok);
  w = mk(3, []);
  assert.ok(!G.MP.act(w, 'stageSkip', null, NOW).ok);
  w = mk(3); assert.ok(!G.MP.act(w, 'gold', null, NOW).ok);
  w = mk(3); w.wm = { wins: { fantasy: { open: true } } };
  assert.ok(G.MP.act(w, 'stageSkip', null, NOW).ok);
});
