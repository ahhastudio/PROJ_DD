'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const own = (mp, ...ids) => { for (const id of ids) { mp.owned[id] = 'base'; const f = G.MP.FEATURES.find(x => x.id === id); if (f.steps) mp.caps[id] = f.steps.length - 1; } return mp; };
const on = (mp, id) => { assert.ok(G.MP.toggle(mp, id, 0)); };
const world = mp => ({ mp2: mp });

test('overload_rise_decay_crash', () => {
  const cfg = G.MP.CFG, st = { gauge: 0, haltUntil: 0, crashes: 0 };
  assert.strictEqual(G.Overload.step(st, 1, 100, 1000, cfg), 'crash');
  assert.strictEqual(st.haltUntil, 61000); assert.strictEqual(st.crashes, 1);
  assert.ok(G.Overload.halted(st, 1000)); assert.ok(!G.Overload.halted(st, 61000));
  assert.strictEqual(G.Overload.step(st, 5, 10, 2000, cfg), null);
  assert.strictEqual(st.gauge, 80);
  G.Overload.step(st, 0, 1000, 2000, cfg); assert.strictEqual(st.gauge, 0);
  assert.strictEqual(G.Overload.bump(st, 100, 70000, cfg), 'crash');
});
test('mp_mods_off_is_no_mods', () => {
  const mp = G.MP.newState();
  assert.strictEqual(G.MP.mods(mp, 0), G.Fan.NO_MODS);
  assert.strictEqual(G.MP.mods(null, 0), G.Fan.NO_MODS);
  own(mp, 'gold'); on(mp, 'gold');
  assert.strictEqual(G.MP.mods(mp, 0), G.Fan.NO_MODS, 'master off');
  on(mp, 'master');
  assert.notStrictEqual(G.MP.mods(mp, 0), G.Fan.NO_MODS);
  mp.haltUntil = 5000;
  assert.strictEqual(G.MP.mods(mp, 0), G.Fan.NO_MODS, 'halted');
});
test('mp_value_steps_only', () => {
  const mp = G.MP.newState(); own(mp, 'gold', 'enemyHp'); mp.caps.gold = 1;
  assert.strictEqual(G.MP.setValue(mp, 'gold', 5), 2);
  assert.strictEqual(G.MP.setValue(mp, 'gold', 'abc'), 2);
  assert.strictEqual(G.MP.setValue(mp, 'gold', 1.5), 1.5);
  mp.caps.enemyHp = 2; G.MP.setValue(mp, 'enemyHp', 0.5);
  on(mp, 'master'); on(mp, 'enemyHp'); on(mp, 'gold');
  const m = G.MP.mods(mp, 0);
  assert.strictEqual(m.mul('enemyHp'), 0.5); assert.ok(m.mul('enemyHp') < 1);
  assert.strictEqual(m.mul('gold'), 1.5); assert.strictEqual(m.mul('xp'), 1);
});
test('mp_edit_vip_clamp', () => {
  const mp = G.MP.newState(); own(mp, 'vipEdit');
  assert.strictEqual(G.MP.setValue(mp, 'vipEdit', 20), 15);
  assert.strictEqual(G.MP.setValue(mp, 'vipEdit', -3), 0);
  G.MP.setValue(mp, 'vipEdit', 7);
  on(mp, 'master'); on(mp, 'vipEdit');
  const m = G.MP.mods(mp, 0);
  assert.ok(m.flag('vipEdit')); assert.strictEqual(m.mul('vipEditLv'), 7);
  assert.ok(Math.abs(G.MP.rate(mp) - 0.028) < 1e-9);
});
test('mp_crash_turns_off_keeps_owned', () => {
  const mp = G.MP.newState(); own(mp, 'godMode'); on(mp, 'master'); on(mp, 'godMode');
  const w = world(mp);
  const ev = G.MP.tick(w, 334, 1000, true);
  assert.strictEqual(ev.filter(e => e.type === 'mpCrash').length, 1);
  assert.ok(!mp.on.godMode); assert.ok(mp.on.master); assert.ok(mp.owned.godMode);
  assert.ok(!G.MP.toggle(mp, 'godMode', 1000 + 59000));
  assert.ok(G.MP.halted(mp, 1000 + 59000));
  assert.ok(G.MP.toggle(mp, 'godMode', 1000 + 60000));
});
test('mp_gauge_only_when_running', () => {
  const mp = G.MP.newState(); own(mp, 'godMode'); on(mp, 'master'); on(mp, 'godMode');
  G.MP.tick(world(mp), 10, 0, false); assert.strictEqual(mp.gauge, 0);
  G.MP.tick(world(mp), 10, 0, true); assert.ok(Math.abs(mp.gauge - 3) < 1e-9);
});
test('mp_hotkeys_unique', () => {
  const keys = G.MP.FEATURES.filter(f => f.hotkey).map(f => f.hotkey);
  const letters = keys.map(k => { const m = /^Alt\+Shift\+([A-Z])$/.exec(k); assert.ok(m, k); return m[1]; });
  assert.strictEqual(new Set(letters).size, letters.length);
  for (const L of letters) {
    const e = { code: 'Key' + L, altKey: true, shiftKey: true, ctrlKey: false, metaKey: false };
    assert.ok(G.MP.matchHotkey(e)); assert.strictEqual(G.TR.matchHotkey(e), null);
  }
  assert.strictEqual(G.MP.matchHotkey({ code: 'KeyM', altKey: true, shiftKey: false }), null);
  assert.strictEqual(G.MP.matchHotkey({ code: 'KeyM', altKey: true, shiftKey: true }), 'master');
});
