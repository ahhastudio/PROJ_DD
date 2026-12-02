'use strict';
// 개발 출처(Task 6): PAL 자리 교체
const test = require('node:test'), assert = require('node:assert');
const { loadAll, load, P, ORDER } = require('./helpers');
const G = loadAll();
const NOW = new Date(2026, 11, 2, 12).getTime();

test('dev_source_is_default', () => {
  const w = G.Save.newWorld(3, NOW);
  assert.strictEqual(w.mp2.srcId, 'dev');
  w.dev = G.Dev.newState(); w.dev.money = 1e6;
  const r = G.MP.acquire(w, 'gold', NOW);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.why.key, 'mp.why.develop');
  assert.strictEqual(w.dev.money, 1e6);
  assert.ok(!w.mp2.owned.gold);
  assert.deepStrictEqual(P(G.MP.wallet(w)), { key: 'money', n: 1e6 });
  assert.ok(G.LANG.ko['mp.why.develop'] && G.LANG.en['mp.why.develop'] && G.LANG.ko['mp.src.dev']);
});

test('dev_source_migrates_pal', () => {
  const w = G.Save.newWorld(3, NOW);
  w.mp2.srcId = 'pal'; w.mp2.owned.gold = 'pal'; w.mp2.caps.gold = 0; w.mp2.values.gold = G.MP.feat('gold').steps[0];
  w.mp2.src.pal = G.MP.SOURCES.pal.newState();
  const back = G.Save.deserialize(G.Save.serialize(w), NOW + 1000);
  assert.strictEqual(back.mp2.srcId, 'dev');
  assert.strictEqual(back.mp2.owned.gold, 'pal');
  assert.ok(G.MP.owned(back.mp2, 'gold'));
  assert.ok('pal' in back.mp2.src, 'pal slot stays, ignored');
  back.mp2.on.master = true;
  assert.ok(G.MP.toggle(back.mp2, 'gold', NOW + 1000));
  assert.strictEqual(back.mp2.on.gold, true);
});

test('dev_works_without_pal', () => {
  const G2 = load(ORDER.filter(f => f !== 'src/modpal/source_pal.js'));
  assert.ok(!G2.MP.SOURCES.pal);
  const w = G2.Save.newWorld(3, NOW);
  w.dev = G2.Dev.newState(); w.dev.nodes['spd.clock'] = 1;
  assert.strictEqual(w.mp2.srcId, 'dev');
  assert.ok(G2.Dev.assign(w, 0, 'gold').ok);
  for (let i = 0; i < 30; i++) G2.Fan.act(w.fan, 'x', 1, NOW);
  assert.doesNotThrow(() => G2.MP.tick(w, 1, NOW, true));
  w.dev.prog['gold:1'] = 1e9;
  G2.MP.tick(w, 1, NOW, true);
  assert.deepStrictEqual([...w.dev.ready], ['gold'], 'finished → ready to deploy');
  assert.ok(G2.Dev.ship(w, 'gold', NOW).ok);
  assert.ok(w.mp2.owned.gold, 'deployed feature unlocked through the dev core');
  assert.strictEqual(w.mp2.owned.gold, 'dev');
  const w2 = G2.Save.newWorld(3, NOW);
  delete w2.dev;
  assert.doesNotThrow(() => G2.MP.tick(w2, 1, NOW, true), 'no world.dev: nothing happens');
  assert.strictEqual(w2.dev, undefined);
});

test('mp_load_bad_source_slot_only', () => {
  const orig = G.MP.SOURCES.dev;
  G.MP.SOURCES.dev = Object.assign({}, orig, { tick: (w, st) => { if (st.bad) throw new Error('bad'); } });
  try {
    const w = G.Save.newWorld(3, NOW);
    G.MP.unlock(w.mp2, 'gold', 'dev');
    w.mp2.src.dev = { v: 1, bad: true };
    const back = G.Save.deserialize(G.Save.serialize(w), NOW + 1000);
    assert.deepStrictEqual(P(back.mp2.src.dev), { v: 1 });
    assert.ok(back.mp2.owned.gold, 'owned kept');
    assert.strictEqual(back.mp2.srcId, 'dev');
  } finally { G.MP.SOURCES.dev = orig; }
});
