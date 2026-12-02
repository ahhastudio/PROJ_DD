'use strict';
// 저장 칸 world.dev (Task 9)
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const NOW = new Date(2026, 11, 2, 12).getTime();
const roundtrip = (w, now = NOW + 1000) => G.Save.deserialize(G.Save.serialize(w), now);
const raw = w => JSON.parse(G.Save.serialize(w));
const load = o => G.Save.deserialize(JSON.stringify(o), NOW + 1000);

test('save_dev_new_world_has_dev', () => {
  const w = G.Save.newWorld(3, NOW);
  assert.deepStrictEqual(P(w.dev), P(G.Dev.newState()));
  assert.ok(raw(w).dev);
});

test('save_dev_missing', () => {
  const w = G.Save.newWorld(3, NOW);
  w.xiu.stones = 777; w.fan.cur.gold += 5;
  const o = raw(w); delete o.dev;
  const back = load(o);
  assert.deepStrictEqual(P(back.dev), P(G.Dev.newState()));
  assert.strictEqual(back.xiu.stones, 777);
  assert.deepStrictEqual(P(back.mp2.owned), P(w.mp2.owned));
});

test('save_dev_broken_only_dev', () => {
  for (const bad of [d => { d.money = 'x'; }, d => { d.rating = 9; }, d => { d.slots = [{ p: 'zzz' }]; }, d => { d.users = -1; }, d => { d.queue = ['gold', 'gold', 'gold', 'gold']; }]) {
    const w = G.Save.newWorld(3, NOW);
    w.xiu.stones = 555;
    G.MP.unlock(w.mp2, 'gold', 'dev'); G.MP.unlock(w.mp2, 'xp', 'pal');
    w.dev.money = 1234;
    const o = raw(w); bad(o.dev);
    const back = load(o);
    assert.deepStrictEqual(P(back.dev), P(G.Dev.newState()));
    assert.deepStrictEqual(P(back.mp2.owned), P(w.mp2.owned));
    assert.strictEqual(back.xiu.stones, 555);
    assert.deepStrictEqual(P(back.fan.cur), P(w.fan.cur));
  }
});

test('save_dev_cleans_unknown', () => {
  const w = G.Save.newWorld(3, NOW);
  const o = raw(w);
  o.dev.nodes['zzz.none'] = 1; o.dev.nodes['ana.postit'] = 99; delete o.dev.nodes['core.laptop'];
  o.dev.prog['nofeat:1'] = 5; o.dev.prog['gold:1'] = 5;
  const back = load(o);
  assert.ok(!('zzz.none' in back.dev.nodes));
  assert.strictEqual(back.dev.nodes['ana.postit'], G.Dev.NODE['ana.postit'].max);
  assert.strictEqual(back.dev.nodes['core.laptop'], 1);
  assert.ok(!('nofeat:1' in back.dev.prog));
  assert.strictEqual(back.dev.prog['gold:1'], 5);
});

test('save_dev_roundtrip', () => {
  const w = G.Save.newWorld(3, NOW);
  Object.assign(w.dev, { money: 321.5, users: 40, rating: 4.2, stage: 1 });
  w.dev.nodes['ana.postit'] = 2; w.dev.prog['gold:1'] = 12; w.dev.queue = ['xp'];
  const back = roundtrip(w);
  assert.deepStrictEqual(P(back.dev), P(w.dev));
});

test('save_dev_dryrun_throw', () => {
  const w = G.Save.newWorld(3, NOW);
  w.dev.money = 50; w.dev.flags.boom = true;
  const orig = G.Dev.tick;
  G.Dev.tick = (ww, ...r) => { if (ww.dev && ww.dev.flags && ww.dev.flags.boom) throw new Error('boom'); return orig(ww, ...r); };
  try {
    const back = roundtrip(w);
    assert.ok(back, 'save still loads');
    assert.deepStrictEqual(P(back.dev), P(G.Dev.newState()));
    G.Clock.step(back, G.Clock.SLICE_MS, 0);   // 시계 계속
  } finally { G.Dev.tick = orig; }
});
