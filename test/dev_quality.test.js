'use strict';
// 품질 가지(Task 11): 튕김 조율 · 과열 자동 차단 · 별점 · Q 노드 켜기
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Dev = G.Dev, MP = G.MP;
const NOW = new Date(2026, 11, 2, 12).getTime();
const world = nodes => {
  const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState();
  Object.assign(w.dev.nodes, nodes || {});
  return w;
};
const own = (w, ...ids) => { for (const id of ids) MP.unlock(w.mp2, id, 'dev'); };
const arm = (w, ...ids) => { w.mp2.on.master = true; for (const id of ids) w.mp2.on[id] = true; };
const secsToCrash = w => {
  for (let i = 1; i <= 2000; i++) { if (MP.tick(w, 1, NOW, true).some(e => e.type === 'mpCrash')) return i; }
  return -1;
};

test('quality_tune_absent_same', () => {
  const w = G.Save.newWorld(3, NOW);
  w.mp2.srcId = 'pal';
  assert.deepStrictEqual(P(MP.cfgOf(w)), P(MP.CFG));
  own(w, 'godMode'); arm(w, 'godMode');
  assert.strictEqual(secsToCrash(w), 334);
  assert.strictEqual(w.mp2.haltUntil, NOW + 60000);
  // dev 출처도 노드가 없으면 같은 값
  const d = world();
  assert.deepStrictEqual(P(MP.cfgOf(d)), P(MP.CFG));
});

test('quality_trycatch_slows_gauge', () => {
  const w = world({ 'qa.trycatch': 3, 'qa.fan': 3 });   // 큰 노드 + 작은 노드 = 옛 큰 노드 전체
  own(w, 'godMode'); arm(w, 'godMode');
  const n = secsToCrash(w);
  assert.ok(n >= 476 && n <= 478, 'crash at ' + n);
});

test('quality_restart_halt', () => {
  const w = world({ 'qa.trycatch': 1, 'qa.restart': 2, 'qa.timer': 4 });
  own(w, 'godMode'); arm(w, 'godMode'); w.mp2.gauge = 99.9;
  const ev = MP.tick(w, 1, NOW, true);
  assert.ok(ev.some(e => e.type === 'mpCrash'));
  assert.strictEqual(w.mp2.haltUntil, NOW + 20000);
  const w1 = world({ 'qa.restart': 1 });
  assert.strictEqual(MP.cfgOf(w1).haltMs, 48000);
});

test('quality_throttle_cycle', () => {
  const w = world({ 'qa.throttle': 1 });
  own(w, 'godMode', 'ultInstant', 'gold'); arm(w, 'godMode', 'gold');   // ultInstant: 플레이어가 끈 채
  w.mp2.gauge = 70;
  const ev = MP.tick(w, 0.1, NOW, true);
  assert.deepStrictEqual(P(ev.filter(e => e.type === 'mpThrottle')), [{ type: 'mpThrottle', id: 'godMode', on: false }]);
  assert.ok(!w.mp2.on.godMode && w.mp2.on.gold);
  let back = [];
  for (let i = 0; i < 40 && !w.mp2.on.godMode; i++) back = MP.tick(w, 1, NOW, true);
  assert.ok(w.mp2.gauge < 40, 'gauge ' + w.mp2.gauge);
  assert.ok(w.mp2.on.godMode, 'turned back on');
  assert.ok(back.some(e => e.type === 'mpThrottle' && e.id === 'godMode' && e.on === true));
  assert.ok(!w.mp2.on.ultInstant, 'player-off stays off');
  // 노드 없으면 차단 없음
  const n = world(); own(n, 'godMode'); arm(n, 'godMode'); n.mp2.gauge = 70;
  assert.ok(!MP.tick(n, 0.1, NOW, true).some(e => e.type === 'mpThrottle') && n.mp2.on.godMode);
});

test('quality_throttle_player_toggle_clears', () => {
  const w = world({ 'qa.throttle': 1 });
  own(w, 'godMode'); arm(w, 'godMode'); w.mp2.gauge = 70;
  MP.tick(w, 0.1, NOW, true);
  assert.ok(!w.mp2.on.godMode);
  MP.toggle(w.mp2, 'godMode', NOW); MP.toggle(w.mp2, 'godMode', NOW);   // 플레이어가 켰다 껐다
  assert.ok(!w.mp2.on.godMode);
  w.mp2.gauge = 10;
  MP.tick(w, 1, NOW, true);
  assert.ok(!w.mp2.on.godMode, 'player decision wins');
});

test('quality_testbot_rating', () => {
  const a = world(); a.mp2.crashes = 1; Dev.tick(a, 0, NOW, false);
  assert.ok(Math.abs(a.dev.rating - 3.85) < 1e-9, 'rating ' + a.dev.rating);
  const b = world({ 'qa.testbot': 3, 'qa.phones': 3, 'qa.pro': 3 }); b.mp2.crashes = 1; Dev.tick(b, 0, NOW, false);
  assert.ok(Math.abs(b.dev.rating - 3.94) < 1e-9, 'rating ' + b.dev.rating);
});

test('quality_beta_and_feature', () => {
  const w = world({ 'qa.beta': 1, 'ana.deploy': 1 });
  w.dev.rating = 3.0;
  w.dev.slots[0].p = 'gold'; w.dev.prog['gold:1'] = Dev.next(w, 'gold').need - Dev.CFG.devRate / 2;
  Dev.tick(w, 1, NOW, true);
  assert.ok(w.mp2.owned.gold);
  assert.ok(Math.abs(w.dev.rating - 3.1) < 0.01, 'beta +0.1 ' + w.dev.rating);
  const f = world({ 'qa.feature': 1 });
  f.dev.rating = 3.0; f.mp2.crashes = 5; Dev.tick(f, 0, NOW, false);
  assert.ok(f.dev.rating >= 3.5 - 1e-9, 'floor ' + f.dev.rating);
  f.mp2.crashes = 9; Dev.tick(f, 0, NOW, false);
  assert.ok(Math.abs(f.dev.rating - 3.5) < 1e-9);
  assert.strictEqual(MP.cfgOf(f).decay, MP.CFG.decay * 2);
});

test('quality_lump_and_spd_risk', () => {
  const w = world({ 'qa.buffer': 2, 'qa.cord': 3, 'qa.breaker': 3 });
  own(w, 'godMode'); w.mp2.on.master = true;
  MP.toggle(w.mp2, 'godMode', NOW, w);
  assert.ok(Math.abs(w.mp2.gauge - 0.3 * 30 * 0.5) < 1e-9, 'lump halved ' + w.mp2.gauge);
  const s = world({ 'spd.clock': 7, 'spd.smooth': 3, 'spd.cable': 3, 'spd.paste': 3 });
  own(s, 'gameSpeed'); for (let i = 0; i < 6; i++) MP.raise(s.mp2, 'gameSpeed', 'dev');
  MP.setValue(s.mp2, 'gameSpeed', 8); arm(s, 'gameSpeed');
  const base = MP.rate(s.mp2);
  assert.ok(base > 0);
  assert.ok(Math.abs(MP.rate(s.mp2, MP.tuneOf(s)) - base * 0.55) < 1e-9);
});

test('quality_raise_crash_event_and_now', () => {
  const w = world();
  own(w, 'gameSpeed'); arm(w, 'gameSpeed');
  MP.setValue(w.mp2, 'gameSpeed', 1.25);
  w.mp2.on.gameSpeed = true;
  for (let i = 0; i < 5; i++) MP.raise(w.mp2, 'gameSpeed', 'dev', NOW, w, []);   // 위험 0 단계까지
  const ev = [];
  w.mp2.gauge = 99.99;
  MP.raise(w.mp2, 'gameSpeed', 'dev', NOW, w, ev);   // 단계 6: 위험 > 0 → 튕김
  assert.ok(ev.some(e => e.type === 'mpCrash'), 'event');
  assert.strictEqual(w.mp2.haltUntil, NOW + 60000, 'uses given now');
});

test('quality_migrated_crashes_not_hit', () => {
  const w = G.Save.newWorld(3, NOW);
  w.mp2.crashes = 4;
  const o = JSON.parse(G.Save.serialize(w)); delete o.dev;
  const back = G.Save.deserialize(JSON.stringify(o), NOW + 1000);
  assert.strictEqual(back.dev.seen.crash, 4);
  Dev.tick(back, 1, NOW, false);
  assert.ok(back.dev.rating >= 4 - 1e-9, 'rating ' + back.dev.rating);
});

test('quality_nodes_active', () => {
  for (const n of Dev.NODES) if (n.br === 'Q' || n.id === 'spd.smooth') {
    assert.notStrictEqual(n.cond, 'soon', n.id);
    assert.ok(!('later' in n), n.id);
  }
  assert.strictEqual(Dev.NODE['qa.trycatch'].cond, 'firstCrash');
});
