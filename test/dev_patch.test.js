'use strict';
// 패치(Task 12): 기능 고장 · 수리 · 패치 대응 가지
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Dev = G.Dev, MP = G.MP;
const NOW = new Date(2026, 11, 2, 12).getTime();
const world = (nodes, stage) => {
  const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState();
  Object.assign(w.dev.nodes, nodes || {});
  w.dev.stage = stage == null ? 1 : stage; w.dev.seed = 12345;
  return w;
};
const own = (w, ...ids) => { for (const id of ids) MP.unlock(w.mp2, id, 'dev'); };
const goldCaps3 = w => { own(w, 'gold'); while ((w.mp2.caps.gold || 0) < 3) MP.raise(w.mp2, 'gold', 'dev', NOW, w); };
const dueSec = w => { const d = w.dev; d.t.online = 100000; d.patch.nextAt = 1; };
const forceBreak = (w, id) => { own(w, id); return MP.breakFeat(w.mp2, id); };

test('patch_break_repair_keeps_caps', () => {
  const w = world();
  goldCaps3(w);
  w.mp2.on.master = true; w.mp2.on.gold = true; MP.setValue(w.mp2, 'gold', MP.feat('gold').steps[3]);
  assert.ok(MP.mods(w.mp2, NOW).mul('gold') > 1);
  assert.ok(MP.breakFeat(w.mp2, 'gold'));
  assert.strictEqual(MP.mods(w.mp2, NOW).mul('gold'), 1);
  assert.strictEqual(MP.toggle(w.mp2, 'gold', NOW, w), false);
  assert.strictEqual(w.mp2.caps.gold, 3);
  assert.ok(w.mp2.owned.gold);
  assert.ok(MP.fixFeat(w.mp2, 'gold'));
  assert.ok(MP.toggle(w.mp2, 'gold', NOW, w));
  MP.setValue(w.mp2, 'gold', MP.feat('gold').steps[3]);
  assert.strictEqual(MP.mods(w.mp2, NOW).mul('gold'), MP.feat('gold').steps[3]);
});

test('patch_tick_breaks_owned_on_online_time', () => {
  const w = world({}, 1);
  own(w, 'gold');
  Dev.patchTick(w, 1);
  assert.ok(w.dev.patch.nextAt > 0);
  assert.ok(w.dev.patch.nextAt <= w.dev.t.online + Dev.CFG.patchMin[1] * 60 + 1);
  assert.strictEqual(w.dev.patch.n, 0);
  w.dev.t.online = w.dev.patch.nextAt;
  const ev = Dev.patchTick(w, 0);
  assert.strictEqual(w.dev.patch.n, 1);
  assert.strictEqual(ev.find(e => e.type === 'devPatch').ids.join(), 'gold');
  assert.ok(w.mp2.broken.gold);
  assert.strictEqual(w.dev.flags.firstPatch, true);
  assert.ok(w.dev.inbox.length >= 1);
  assert.ok(w.dev.patch.nextAt > w.dev.t.online);
});

test('patch_stage0_no_patch', () => {
  const w = world({}, 0); own(w, 'gold');
  for (let i = 0; i < 100; i++) Dev.tick(w, 600, NOW, true);
  assert.strictEqual(w.dev.patch.n, 0);
  assert.deepStrictEqual(P(w.mp2.broken), {});
});

test('patch_repair_progress_survives_repatch', () => {
  const w = world({}, 2);
  own(w, 'gold', 'xp');
  forceBreak(w, 'gold');
  const c = Dev.card(w, 'gold');
  assert.ok(c.fix);
  w.dev.prog['fix:gold'] = c.need * 0.6;
  dueSec(w);
  Dev.patchTick(w, 0);
  assert.ok(Math.abs(w.dev.prog['fix:gold'] - c.need * 0.6) < 1e-9);
});

test('patch_repair_completes_via_slot', () => {
  const w = world({}, 2);
  goldCaps3(w);
  MP.breakFeat(w.mp2, 'gold');
  assert.ok(Dev.assign(w, 0, 'gold').ok);
  const nx = Dev.next(w, 'gold');
  assert.strictEqual(nx.key, 'fix:gold');
  w.dev.prog['fix:gold'] = nx.need - 0.5;
  w.dev.nodes['ana.postit'] = 1;
  let ev = [];
  for (let i = 0; i < 20 && MP.isBroken(w.mp2, 'gold'); i++) ev.push(...Dev.tick(w, 1, NOW, true));
  assert.ok(!MP.isBroken(w.mp2, 'gold'));
  assert.ok(ev.some(e => e.type === 'devFixed' && e.id === 'gold'));
  assert.strictEqual(w.mp2.caps.gold, 3, 'caps kept, no new step bought');
  assert.strictEqual(w.dev.prog['fix:gold'], undefined);
});

test('patch_fix_cheaper', () => {
  const w = world({}, 2);
  goldCaps3(w);
  const first = Dev.needOf('gold', 4);
  MP.breakFeat(w.mp2, 'gold');
  const nx = Dev.next(w, 'gold');
  assert.ok(nx.need < first);
  assert.strictEqual(nx.need, Math.round(first * Dev.CFG.fixMul));
  // pt.ahead는 ×0.1
  w.dev.nodes['pt.ahead'] = 1;
  assert.strictEqual(Dev.next(w, 'gold').need, Math.round(first * Dev.CFG.fixMul * 0.1));
});

test('patch_no_fan_write', () => {
  const w = world({}, 2);
  own(w, 'gold', 'xp');
  const before = JSON.stringify(w.fan), mailBefore = JSON.stringify(w.fan.mail);
  dueSec(w);
  Dev.patchTick(w, 0);
  assert.ok(Object.keys(w.mp2.broken).length > 0);
  Dev.assign(w, 0, Object.keys(w.mp2.broken)[0]);
  for (let i = 0; i < 50; i++) Dev.tick(w, 5, NOW, true);
  assert.strictEqual(JSON.stringify(w.fan.mail), mailBefore);
  assert.strictEqual(JSON.stringify(w.fan), before);
});

test('patch_online_time_only', () => {
  const w = world({}, 1);
  own(w, 'gold');
  Dev.patchTick(w, 1);
  const n0 = w.dev.patch.n, on0 = w.dev.t.online;
  Dev.offline(w, 10 * 3600 * 1000);
  assert.strictEqual(w.dev.patch.n, n0);
  assert.strictEqual(w.dev.t.online, on0);
});

test('patch_seeded_deterministic', () => {
  const run = () => { const w = world({}, 3); own(w, 'gold', 'xp', 'godMode', 'shards'); dueSec(w); Dev.patchTick(w, 0); return Object.keys(w.mp2.broken).sort().join(); };
  const a = run();
  assert.strictEqual(a.split(',').length, Dev.CFG.patchBreak[3]);
  assert.strictEqual(run(), a);
});

test('patch_scan_lowers_chance_no_rounding', () => {
  // pt.scan = patch.break 0.9: 확률이라 작은 개수에서도 사라지지 않는다
  let broken = 0, trials = 400;
  for (let i = 0; i < trials; i++) {
    const w = world({ 'pt.scan': 1 }, 1); w.dev.seed = 1000 + i; own(w, 'gold'); dueSec(w); Dev.patchTick(w, 0);
    broken += Object.keys(w.mp2.broken).length;
  }
  assert.ok(broken > trials * 0.8 && broken < trials, 'broken ' + broken);
});

test('patch_notice_mail', () => {
  const w = world({ 'pt.notice': 1 }, 1);
  own(w, 'gold');
  Dev.patchTick(w, 1);
  w.dev.t.online = w.dev.patch.nextAt - 590;
  const ev = Dev.patchTick(w, 0);
  assert.ok(w.dev.inbox.some(m => m.k === 'dev.mail.notice'));
  assert.ok(w.dev.patch.warned);
  const n = w.dev.inbox.length;
  Dev.patchTick(w, 1);
  assert.strictEqual(w.dev.inbox.length, n, 'only once');
  assert.ok(ev.some(e => e.type === 'devPatchWarn'));
  const w2 = world({}, 1); own(w2, 'gold');
  Dev.patchTick(w2, 1); w2.dev.t.online = w2.dev.patch.nextAt - 590; Dev.patchTick(w2, 0);
  assert.ok(!w2.dev.inbox.some(m => m.k === 'dev.mail.notice'), 'no notice without pt.notice');
});

test('patch_repairfirst_queue_front', () => {
  const w = world({ 'ana.queue': 1, 'pt.repairfirst': 1 }, 1);
  own(w, 'gold');
  const other = Object.keys(Dev.PROJ).find(id => id !== 'gold' && id !== 'gameSpeed');
  w.dev.slots[0].p = other; w.dev.queue = [];
  assert.ok(Dev.enqueue(w, 'xp').ok || w.dev.queue.length === 0);
  dueSec(w);
  Dev.patchTick(w, 0);
  assert.strictEqual(w.dev.queue[0], 'gold');
});

test('patch_autofix_idle_incl_offline', () => {
  const w = world({ 'pt.autofix': 2 }, 2);
  Dev.FAMS['fix.idle'] = 'add';
  own(w, 'gold'); forceBreak(w, 'gold');
  const orig = Dev.fam;
  Dev.fam = (d, k) => (k === 'fix.idle' ? 2 : orig(d, k));
  try {
    Dev.patchTick(w, 10);
    assert.ok(Math.abs(w.dev.prog['fix:gold'] - 2 * Dev.CFG.idleRate * 10) < 1e-9);
    Dev.offline(w, 3600 * 1000);
    assert.ok(!MP.isBroken(w.mp2, 'gold'), 'fixed offline within cap');
  } finally { Dev.fam = orig; }
});

test('patch_broken_lowers_rating_and_users', () => {
  const a = world(), b = world();
  own(a, 'gold', 'xp'); own(b, 'gold', 'xp');
  forceBreak(b, 'gold');
  assert.ok(Dev.usersTarget(b) < Dev.usersTarget(a));
  a.dev.rating = 4.5; b.dev.rating = 4.5;
  Dev.econTick(a, 60); Dev.econTick(b, 60);
  assert.ok(b.dev.rating < a.dev.rating, b.dev.rating + ' vs ' + a.dev.rating);
  assert.ok(Math.abs((4.5 - b.dev.rating) - Dev.CFG.brokenHitMin) < 1e-9);
  // patch.rating(pt.skipupdate)는 깎임을 줄인다
  const c = world({ 'pt.skipupdate': 2 }); own(c, 'gold', 'xp'); forceBreak(c, 'gold'); c.dev.rating = 4.5;
  Dev.econTick(c, 60);
  assert.ok(4.5 - c.dev.rating < 4.5 - b.dev.rating);
  // patch.loss(pt.hotfix)는 이탈을 줄인다
  const d = world({ 'pt.hotfix': 2 }); own(d, 'gold', 'xp'); forceBreak(d, 'gold');
  assert.ok(Dev.usersTarget(d) > Dev.usersTarget(b));
});

test('patch_p_nodes_active', () => {
  for (const n of Dev.NODES) if (n.br === 'P') { assert.notStrictEqual(n.cond, 'soon', n.id); assert.ok(!('later' in n), n.id); }
  assert.strictEqual(Dev.NODE['pt.diff'].cond, 'firstPatch');
});

test('save_compat_broken', () => {
  const w = G.Save.newWorld(3, NOW);
  own(w, 'gold');
  const clean = JSON.parse(G.Save.serialize(w));
  for (const bad of [{ gold: true, nope: true }, { gold: 'yes' }, { xp: true }, { master: true }, [], 5]) {
    const o = JSON.parse(JSON.stringify(clean)); o.mp2.broken = bad;
    const back = G.Save.deserialize(JSON.stringify(o), NOW);
    assert.deepStrictEqual(P(back.mp2.broken), {}, JSON.stringify(bad));
    assert.ok(back.mp2.owned.gold, 'owned kept');
  }
  const o = JSON.parse(JSON.stringify(clean)); o.mp2.broken = { gold: true }; o.mp2.on = { gold: true };
  const back = G.Save.deserialize(JSON.stringify(o), NOW);
  assert.deepStrictEqual(P(back.mp2.broken), { gold: true });
  assert.ok(!back.mp2.on.gold);
  const old = JSON.parse(JSON.stringify(clean)); delete old.mp2.broken; delete old.dev.patch; delete old.dev.seed;
  const b2 = G.Save.deserialize(JSON.stringify(old), NOW);
  assert.deepStrictEqual(P(b2.mp2.broken), {});
  assert.deepStrictEqual(P(b2.dev.patch), { nextAt: 0, n: 0, warned: false });
  assert.ok(b2.mp2.owned.gold);
});

// I1: 자동 배치는 그 카드가 제 속도로 도는 칸에. gameSpeed(손 몫)는 작은 창에서 ~80배 느리다 → 칸 0
test('patch_repairfirst_gamespeed_goes_to_main_slot', () => {
  const w = world({ 'ana.multi': 1, 'pt.repairfirst': 1, 'spd.clock': 7 }, 1);
  Dev.syncSlots(w.dev);
  assert.strictEqual(w.dev.slots.length, 2);
  own(w, 'gameSpeed');
  w.mp2.caps.gameSpeed = 3;
  w.dev.slots[0].p = 'gold'; w.dev.slots[1].p = null;
  // 패치가 gameSpeed만 깨뜨리게: 소유 기능이 gameSpeed 하나, 깨짐 확률 1
  const orig = Dev.fam;
  Dev.fam = (d, k) => (k === 'patch.break' ? 1 : orig(d, k));
  try { dueSec(w); Dev.patchTick(w, 0); } finally { Dev.fam = orig; }
  assert.ok(MP.isBroken(w.mp2, 'gameSpeed'));
  assert.strictEqual(w.dev.slots[0].p, 'gameSpeed', 'repair in main slot');
  assert.strictEqual(w.dev.slots[1].p, 'gold', 'displaced card keeps running in the mini slot');
  // 칸 0에서 실제로 손 속도(≥ 1/s × ana.hand)로 돈다
  const r = Dev.idleRate(w, 0, 'gameSpeed', true);
  assert.ok(r[0] + r[1] >= 1);
});

test('dev_place_prefers_best_rate_slot', () => {
  const w = world({ 'ana.multi': 2, 'spd.clock': 7 }, 1);
  Dev.syncSlots(w.dev);
  // 칸 0이 비면 늘 칸 0
  assert.strictEqual(Dev.place(w, 'gold'), 0);
  // 보통 카드: 칸 0이 차 있으면 첫 빈 작은 창
  assert.strictEqual(Dev.place(w, 'xp'), 1);
  // gameSpeed: 칸 0의 카드를 빈 작은 창으로 옮기고 칸 0에
  assert.strictEqual(Dev.place(w, 'gameSpeed'), 0);
  assert.deepStrictEqual(P(w.dev.slots.map(s => s.p)), ['gameSpeed', 'xp', 'gold', null]);
  // 빈 칸이 없으면 -1
  w.dev.slots[3].p = 'idle';
  assert.strictEqual(Dev.place(w, 'enemyHp'), -1);
});
