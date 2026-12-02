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

test('mp_game_speed_mods', () => {
  const f = G.MP.feat('gameSpeed');
  assert.strictEqual(G.MP.FEATURES[1].id, 'gameSpeed', '기능표 master 다음');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(f.steps)), [1.25, 1.5, 2, 3, 4, 6, 8]);
  assert.strictEqual(f.hotkey, 'Alt+Shift+Z');
  const mp = G.MP.newState();
  assert.ok(G.MP.unlock(mp, 'gameSpeed', 't'));
  on(mp, 'master'); on(mp, 'gameSpeed');
  assert.strictEqual(G.MP.mods(mp, 0).mul('gameSpeed'), 1.25);
  mp.caps.gameSpeed = 3; assert.strictEqual(G.MP.setValue(mp, 'gameSpeed', 3), 3);
  assert.strictEqual(G.MP.mods(mp, 0).mul('gameSpeed'), 3);
  assert.strictEqual(G.Clock.gameMul({ mp2: mp, fan: {} }, 0), 3);
  on(mp, 'gameSpeed');
  assert.strictEqual(G.MP.mods(mp, 0).mul('gameSpeed'), 1);
  assert.ok(G.t('mp.f.gameSpeed') !== 'mp.f.gameSpeed' && G.t('mp.f.gameSpeed.d') !== 'mp.f.gameSpeed.d');
});
test('mp_raise_while_on_lumps', () => {
  const mp = G.MP.newState();
  G.MP.unlock(mp, 'gameSpeed', 't'); mp.caps.gameSpeed = 4; G.MP.setValue(mp, 'gameSpeed', 4);   // 단계 ×4
  on(mp, 'master'); on(mp, 'gameSpeed');
  mp.gauge = 0;
  assert.ok(G.MP.raise(mp, 'gameSpeed', 't'));            // ×6 단계 열림: 새 단계 위험 .02 × 30
  assert.ok(Math.abs(mp.gauge - 0.02 * 30) < 1e-9, 'gauge ' + mp.gauge);
  // 꺼져 있으면 덩어리 없음
  const m2 = G.MP.newState(); G.MP.unlock(m2, 'gameSpeed', 't'); on(m2, 'master');
  assert.ok(G.MP.raise(m2, 'gameSpeed', 't')); assert.strictEqual(m2.gauge, 0);
});
