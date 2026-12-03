'use strict';
// 도구 트리 안개: 산 노드 · 지금 살 수 있는(돈만 모자란) 노드 · 바로 다음(선행은 갖췄고 조건만 남은) 노드는 또렷이,
//   그 두 걸음 너머까지는 흐린 「?」, 더 먼 노드는 그리지 않는다. 휴대폰 목록(가지별 묶음)도 같은 규칙.
const test = require('node:test'), assert = require('node:assert');
const { load, ORDER } = require('./helpers');
const G = load(ORDER.concat(['src/desktop/wm.js', 'src/dev/view_tree.js', 'src/dev/view.js']));
const Dev = G.Dev, M = G.DevMap;
const NOW = new Date(2026, 11, 2, 12).getTime();
const world = () => { const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState(); return w; };
const views = w => { const o = {}; for (const n of Dev.NODES) o[n.id] = Dev.nodeView(w, n.id); return o; };
const ids = (f, kind) => Object.keys(f).filter(k => f[k] === kind).sort().join(',');
const parents = n => (n.pre || []).map(r => (typeof r === 'string' ? r : r.id)).filter(Boolean);

test('fog_new_game_shows_reachable_and_two_steps_beyond', () => {
  const w = world(), f = M.fog(views(w));
  // 또렷이: 노트북 · 공짜 · 돈 모자란 첫 노드 · 조건만 남은 노드(첫 튕김 · 첫 패치 · 엔딩)
  for (const id of ['core.laptop', 'spd.clock', 'ana.postit', 'us.button', 'us.ramen', 'qa.trycatch', 'pt.diff', 'core.nextgame']) assert.strictEqual(f[id], 'full', id);
  // 한 걸음 너머(부모가 살 수 있는 노드) = 「?」
  for (const id of ['spd.auto', 'spd.smooth', 'ana.logger', 'ana.stuck', 'us.vault', 'us.hype', 'us.vote', 'us.pro']) assert.strictEqual(f[id], 'fog', id);
  // 두 걸음 너머(부모가 「?」) = 「?」
  for (const id of ['spd.stable', 'ana.logbuf', 'ana.focus', 'us.lifetime', 'us.howto', 'us.lang1']) assert.strictEqual(f[id], 'fog', id);
  // 더 먼 노드 · 조건이 남은 노드의 자식은 그리지 않는다
  for (const id of ['ana.queue', 'ana.multi', 'qa.restart', 'pt.tracer', 'us.thatapp', 'ana.deploy']) assert.strictEqual(f[id], undefined, id);
});

test('fog_reaches_two_steps', () => {
  // 노트북만 산 새 세계: spd.clock(살 수 있음) → spd.smooth · spd.auto(한 걸음) → spd.stable(두 걸음) — 그 너머는 없다
  const w = world(), f = M.fog(views(w));
  assert.strictEqual(f['core.laptop'], 'full');
  assert.strictEqual(f['spd.clock'], 'full');
  assert.strictEqual(f['spd.smooth'], 'fog');
  assert.strictEqual(f['spd.auto'], 'fog');
  assert.strictEqual(f['spd.stable'], 'fog');
  const step = {};   // 닿는 노드에서 몇 걸음인가(pre 사슬)
  const v = views(w), reach = id => v[id].lv > 0 || v[id].state === 'buyable' || v[id].state === 'poor';
  for (const n of Dev.NODES) if (reach(n.id)) step[n.id] = 0;
  for (let k = 1; k <= 4; k++) for (const n of Dev.NODES) if (step[n.id] == null && parents(n).some(p => step[p] === k - 1)) step[n.id] = k;
  for (const n of Dev.NODES) if (step[n.id] >= 3 && f[n.id] !== 'full') assert.strictEqual(f[n.id], undefined, 'three steps is hidden: ' + n.id);
  assert.ok(Dev.NODES.some(n => step[n.id] === 3), 'there is a third step to hide');
});

test('fog_lifts_as_nodes_are_bought', () => {
  const w = world();
  w.dev.nodes['ana.postit'] = 1;
  let f = M.fog(views(w));
  assert.strictEqual(f['ana.logger'], 'full');
  assert.strictEqual(f['ana.logbuf'], 'fog');
  assert.strictEqual(f['ana.queue'], 'fog', 'two steps past ana.logger');
  assert.strictEqual(f['ana.intern'], undefined);
  w.dev.nodes['ana.logger'] = 1; w.dev.nodes['ana.logbuf'] = 1;
  f = M.fog(views(w));
  assert.strictEqual(f['ana.queue'], 'full');
  assert.strictEqual(f['ana.pattern'], 'full');
  assert.strictEqual(f['ana.dict'], 'fog');
  assert.strictEqual(f['ana.reuse'], 'fog', 'two steps');
  // 두 부모 노드: 한쪽 부모(ana.queue)가 살 수 있으면 「?」로 보인다
  assert.strictEqual(f['pt.repairfirst'], 'fog');
});

test('fog_invariants_hold_for_many_states', () => {
  const w = world();
  // 노드를 앞에서부터 하나씩 사 가며 매번 규칙을 확인한다(돈 · 조건은 넉넉히)
  w.dev.money = 1e15; w.dev.flags.firstCrash = true; w.dev.flags.firstPatch = true;
  w.mp2 = w.mp2 || {}; w.mp2.owned = Object.assign(w.mp2.owned || {}, { gameSpeed: true });
  for (let round = 0; round < 60; round++) {
    const v = views(w), f = M.fog(v);
    const reach = id => v[id].lv > 0 || v[id].state === 'buyable' || v[id].state === 'poor';
    const one = id => f[id] === 'fog' && parents(Dev.NODE[id]).some(reach);   // 한 걸음 「?」
    for (const n of Dev.NODES) {
      const k = f[n.id];
      if (reach(n.id)) assert.strictEqual(k, 'full', 'reachable is full: ' + n.id);
      if (k === 'fog') assert.ok(parents(n).some(p => reach(p) || one(p)), 'fog only two steps past reachable: ' + n.id);
      if (k === undefined) assert.ok(!parents(n).some(p => reach(p) || one(p)), 'hidden node has no reachable or one-step parent: ' + n.id);
      if (k === 'full' && !reach(n.id)) assert.ok(parents(n).every(p => v[p].lv > 0), 'next node has all parents: ' + n.id);
    }
    const b = Dev.NODES.find(n => v[n.id].state === 'buyable');
    if (!b) break;
    assert.ok(Dev.buy(w, b.id).ok);
  }
});

test('fog_list_groups_by_branch_and_filters', () => {
  const w = world(), v = views(w), f = M.fog(v);
  const g = M.listGroups(v, f, null);
  assert.strictEqual(g.map(x => x.br).join(','), 'S,A,Q,P,U,C');
  const S = g.find(x => x.br === 'S');
  assert.strictEqual(S.ids.join(','), 'spd.clock');
  assert.strictEqual(S.fog, 5, 'spd.auto · spd.smooth (one step) · spd.stable · spd.cable · spd.paste (two steps) collapse into a count');
  // 「? n개」 합 = 안개 지도의 「?」 수(목록과 지도가 어긋나지 않는다)
  assert.strictEqual(g.reduce((s, x) => s + x.fog, 0), Object.values(f).filter(k => k === 'fog').length);
  assert.strictEqual(g.reduce((s, x) => s + x.ids.length, 0), Object.values(f).filter(k => k === 'full').length);
  // 살 수 있는 노드가 먼저
  const U = g.find(x => x.br === 'U');
  assert.strictEqual(U.ids[0], 'us.button');
  // 가지 거르기: 그 가지만
  assert.strictEqual(M.listGroups(v, f, 'A').map(x => x.br).join(','), 'A');
});
