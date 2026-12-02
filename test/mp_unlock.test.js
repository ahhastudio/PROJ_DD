'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const NOW = new Date(2026, 11, 2, 12).getTime();
const mkw = (best = '2-12') => { const fan = G.Fan.newGame(1, NOW); fan.best = best; const mp2 = G.MP.newState(); mp2.srcId = 'pal'; return { fan, mp2 }; };
const run = (w, min, running = true, now = 0) => { const ev = []; for (let i = 0; i < min; i++) ev.push(...G.MP.tick(w, 60, now + i * 60000, running)); return ev; };
const pts = w => w.mp2.src.pal.pts;
const SRC = G.MP.SOURCES;

test('mp_unlock_records_source', () => {
  const mp = G.MP.newState();
  assert.ok(!G.MP.owned(mp, 'godMode'));
  assert.strictEqual(G.MP.unlock(mp, 'godMode', 'test'), true);
  assert.ok(G.MP.owned(mp, 'godMode')); assert.strictEqual(mp.owned.godMode, 'test');
  assert.strictEqual(G.MP.unlock(mp, 'godMode', 'test'), false);
  G.MP.unlock(mp, 'gold', 'a-very-long-source-name');
  assert.ok(mp.owned.gold.length <= 16);
  assert.strictEqual(mp.caps.gold, 0); assert.strictEqual(mp.values.gold, 1.5);
  G.MP.unlock(mp, 'vipEdit', 't'); assert.strictEqual(mp.values.vipEdit, 0);
  assert.ok(G.MP.raise(mp, 'gold', 't')); assert.strictEqual(mp.caps.gold, 1);
  assert.strictEqual(mp.stepSrc['gold:1'], 't');
});
test('mp_owned_survives_source_removal', () => {
  const w = mkw('9-1'); w.mp2.src.pal = { pts: 1e5, frac: 0, ch: 9, awaken: 0, spire10: 0, best: '9-1', stuckSec: 0, init: 1 };
  assert.ok(G.MP.acquire(w, 'godMode', 0).ok);
  G.MP.SOURCES = {};
  try {
    assert.ok(G.MP.owned(w.mp2, 'godMode'));
    assert.ok(G.MP.toggle(w.mp2, 'master', 0)); assert.ok(G.MP.toggle(w.mp2, 'godMode', 0));
    assert.ok(G.MP.mods(w.mp2, 0).flag('godMode'));
    assert.strictEqual(G.MP.acquire(w, 'ssr100', 0).why.key, 'mp.why.noSource');
    assert.strictEqual(G.MP.tick(w, 1, 0, true).length, 0);
  } finally { G.MP.SOURCES = SRC; }
});
test('mp_fake_source_pluggable', () => {
  const w = mkw('1-1'); G.MP.tick(w, 1, 0, true);
  const before = pts(w);
  G.MP.addSource({ id: 'free', labelKey: 'x', newState: () => ({}), valid: s => !!s, tick: () => [], offer: () => ({ ok: true, price: { key: 'free', n: 0 } }), pay: () => true });
  try {
    w.mp2.srcId = 'free';
    assert.ok(G.MP.acquire(w, 'godMode', 0).ok);
    assert.strictEqual(w.mp2.owned.godMode, 'free');
    assert.strictEqual(pts(w), before);
  } finally { delete G.MP.SOURCES.free; }
});
test('pal_income_running_only', () => {
  const stages = G.FD.stageList().filter(x => x.ch === 2).map(x => x.id);
  const w = mkw(stages[0]); G.MP.tick(w, 0, 0, true); assert.strictEqual(pts(w), 200);
  for (let i = 0; i < 6; i++) { w.fan.best = stages[i]; run(w, 10); } // best가 바뀌어 막힘 보너스 없음
  assert.strictEqual(pts(w), 260);
  const v = mkw(); G.MP.tick(v, 0, 0, true); run(v, 60, false); assert.strictEqual(pts(v), 200);
});
test('pal_stuck_bonus', () => {
  const w = mkw(); G.MP.tick(w, 0, 0, true); run(w, 20); assert.strictEqual(pts(w), 220);
  run(w, 10); assert.strictEqual(pts(w), 250);
  w.fan.best = '2-12'; // 같은 값
  w.fan.best = '3-1'; const ch = G.Fan.chapterOf(w.fan); assert.ok(ch >= 3);
  const p0 = pts(w); G.MP.tick(w, 0, 0, true); // 장 보너스는 따로
  const p1 = pts(w); run(w, 10); assert.strictEqual(pts(w) - p1, 10, 'best 바뀌면 다시 분당 1');
  assert.ok(p1 >= p0);
});
test('pal_chapter_awaken_spire_bonus', () => {
  const w = mkw('2-12'); G.MP.tick(w, 0, 0, true);
  assert.strictEqual(pts(w), 200, '기준점에는 보너스 없음');
  w.fan.best = '3-1';
  let ev = G.MP.tick(w, 0, 0, false);
  assert.strictEqual(pts(w), 500); assert.deepStrictEqual(P(ev.map(e => [e.type, e.why, e.n])), [['palGain', 'ch', 300]]);
  w.fan.total.awaken = 2; G.MP.tick(w, 0, 0, false); assert.strictEqual(pts(w), 560);
  w.fan.spire.main = 9; G.MP.tick(w, 0, 0, false); assert.strictEqual(pts(w), 560);
  w.fan.spire.main = 21; G.MP.tick(w, 0, 0, false); assert.strictEqual(pts(w), 860);
});
test('pal_tier_gate_and_price', () => {
  const w = mkw('2-12'); G.MP.tick(w, 0, 0, true);
  const src = G.MP.source(w.mp2), st = w.mp2.src.pal, F = G.MP.feat;
  const o = src.offer(w, st, F('godMode'), null);
  assert.ok(!o.ok); assert.strictEqual(o.why.key, 'mp.why.chapter'); assert.strictEqual(o.why.vars.ch, 9);
  const g = src.offer(w, st, F('gold'), null); assert.ok(g.ok); assert.strictEqual(g.price.n, 200);
  const s2 = src.offer(w, st, F('gold'), 2); assert.ok(!s2.ok); assert.strictEqual(s2.why.vars.ch, 3);
  w.fan.best = '3-1';
  const s3 = src.offer(w, st, F('gold'), 2); assert.ok(s3.ok); assert.strictEqual(s3.price.n, 240);
  assert.ok(G.MP.acquire(w, 'gold', 0).ok); assert.strictEqual(st.pts, 0);
  assert.strictEqual(G.MP.acquireStep(w, 'gold', 0).why.key, 'mp.why.afford');
  st.pts = 240; assert.ok(G.MP.acquireStep(w, 'gold', 0).ok);
  assert.strictEqual(w.mp2.caps.gold, 1); assert.strictEqual(st.pts, 0); assert.strictEqual(w.mp2.stepSrc['gold:1'], 'pal');
});
test('mp_dev_all_not_saved', () => {
  const mp = G.MP.newState();
  G.MP.devAll = true;
  try {
    for (const f of G.MP.FEATURES) assert.ok(G.MP.owned(mp, f.id));
    assert.strictEqual(G.MP.capOf(mp, 'gold'), 5);
    assert.deepStrictEqual(P(Object.keys(JSON.parse(JSON.stringify(mp)).owned)), ['master']);
    assert.ok(G.MP.toggle(mp, 'godMode', 0));
    assert.strictEqual(G.MP.setValue(mp, 'gold', 20), 20);
  } finally { G.MP.devAll = false; }
  assert.ok(!G.MP.owned(mp, 'godMode'));
});
