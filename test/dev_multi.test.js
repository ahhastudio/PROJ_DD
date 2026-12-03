'use strict';
// 다중 실행기(Task 13 → v2): 동시 개발 칸 1 → 2 · 4 · 8. 칸 = 진행 바(시간 개발, 판타지 행동과 상관없음)
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Dev = G.Dev;
const NOW = new Date(2026, 11, 2, 12).getTime();

const world = nodes => {
  const w = G.Save.newWorld(3, NOW);
  w.dev = Dev.newState();
  w.dev.stats.peak = 1e9;   // 요청(ask)은 다 온 상태(템포 1차)
  Object.assign(w.dev.nodes, nodes || {});
  return w;
};
const progOf = (w, id) => { const nx = Dev.next(w, id); return (nx && w.dev.prog[nx.key]) || 0; };

test('multi_slots_parallel', () => {
  const w = world({ 'ana.logger': 1, 'ana.multi': 2 });
  assert.strictEqual(Dev.slotCount(w.dev), 4);
  Dev.tick(w, 0, NOW, true);
  assert.strictEqual(w.dev.slots.length, 4);
  const ids = ['gold', 'idle', 'enemyHp', 'stageSkip'];
  ids.forEach((id, i) => assert.ok(Dev.assign(w, i, id).ok, id));
  const r = Dev.assign(w, 1, 'gold');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.why.key, 'dev.why.busy');
  assert.deepStrictEqual(P(w.dev.slots.map(s => s.p)), ids);
  for (let i = 0; i < 10; i++) Dev.tick(w, 1, NOW, true);
  // 칸마다 같은 시간 개발 — 작은 창이라고 느리지 않다
  for (const id of ids) assert.ok(Math.abs(progOf(w, id) - 10 * Dev.slotRate(w, ids.indexOf(id), id)) < 1e-9, id);
  assert.strictEqual(Dev.slotRate(w, 1, 'idle'), Dev.slotRate(w, 0, 'idle'), '집중 모드 없으면 칸 1 = 칸 2');
  // 칸은 줄지 않는다 · 8칸 끝
  w.dev.nodes['ana.multi'] = 3; Dev.tick(w, 0, NOW, true);
  assert.strictEqual(w.dev.slots.length, 8);
  assert.deepStrictEqual(P(w.dev.slots.slice(0, 4).map(s => s.p)), ids);
  // 노드를 사면 그 자리에서 칸이 생긴다
  const b = world({ 'ana.postit': 1, 'ana.logger': 1, 'ana.focus': 1 });
  b.dev.money = 1e9;
  assert.ok(Dev.buy(b, 'ana.multi').ok);
  assert.strictEqual(b.dev.slots.length, 2);
});

test('save_compat_slots', () => {
  const raw = w => JSON.parse(G.Save.serialize(w));
  const load = o => G.Save.deserialize(JSON.stringify(o), NOW + 1000);
  for (const bad of [d => { d.slots = Array.from({ length: 9 }, () => ({ p: null })); },
    d => { d.slots = [{ p: 'gold' }, { p: 'gold' }]; },
    d => { d.slots = [{ p: 'gold' }, { p: 42 }]; },
    d => { d.slots = [{ p: 'gold' }, null]; }]) {
    const w = world({ 'ana.logger': 1, 'ana.multi': 1 });
    w.xiu.stones = 4321; w.dev.money = 99;
    const o = raw(w); bad(o.dev);
    const back = load(o);
    assert.deepStrictEqual(P(back.dev), P(Dev.newState()));
    assert.strictEqual(back.xiu.stones, 4321);
    assert.deepStrictEqual(P(back.fan.cur), P(w.fan.cur));
  }
  // 바른 4칸 저장은 그대로
  const w = world({ 'ana.logger': 1, 'ana.multi': 2 });
  Dev.tick(w, 0, NOW, true);
  Dev.assign(w, 2, 'gold');
  const back = load(raw(w));
  assert.deepStrictEqual(P(back.dev.slots.map(s => s.p)), [null, null, 'gold', null]);
});

test('inst_view_keys_in_all_langs', () => {
  const fs = require('fs'), path = require('path');
  const src = ['src/dev/view_inst.js', 'src/dev/view.js', 'src/desktop/desktop.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  const keys = new Set([...src.matchAll(/G\.t\('(dev\.(?:inst|slot|toast)\.[\w.]+)'/g)].map(m => m[1]));
  for (const k of ['dev.inst.title', 'dev.inst.pick', 'dev.inst.group', 'dev.inst.run', 'dev.slot.ship', 'dev.toast.multi', 'dev.toast.ready']) assert.ok(keys.has(k), k);
  for (const k of keys) for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang][k], lang + ' ' + k);
});
