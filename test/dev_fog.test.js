'use strict';
// 도구 트리 안개: 산 노드 · 지금 살 수 있는(돈만 모자란) 노드 · 바로 다음(선행은 갖췄고 조건만 남은) 노드는 또렷이,
//   그 한 걸음 너머는 흐린 「?」, 더 먼 노드는 그리지 않는다. 휴대폰 목록(가지별 묶음)도 같은 규칙.
const test = require('node:test'), assert = require('node:assert');
const { load, ORDER } = require('./helpers');
const G = load(ORDER.concat(['src/desktop/wm.js', 'src/dev/view_tree.js', 'src/dev/view.js']));
const Dev = G.Dev, M = G.DevMap;
const NOW = new Date(2026, 11, 2, 12).getTime();
const world = () => { const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState(); return w; };
const views = w => { const o = {}; for (const n of Dev.NODES) o[n.id] = Dev.nodeView(w, n.id); return o; };
const ids = (f, kind) => Object.keys(f).filter(k => f[k] === kind).sort().join(',');
const parents = n => (n.pre || []).map(r => (typeof r === 'string' ? r : r.id)).filter(Boolean);

test('fog_new_game_shows_reachable_and_one_step_beyond', () => {
  const w = world(), f = M.fog(views(w));
  // 또렷이: 노트북 · 공짜 · 돈 모자란 첫 노드 · 조건만 남은 노드(첫 튕김 · 첫 패치 · 엔딩)
  for (const id of ['core.laptop', 'spd.clock', 'ana.postit', 'us.button', 'us.ramen', 'qa.trycatch', 'pt.diff', 'core.nextgame']) assert.strictEqual(f[id], 'full', id);
  // 한 걸음 너머(부모가 살 수 있는 노드) = 「?」
  for (const id of ['spd.auto', 'spd.smooth', 'ana.logger', 'ana.stuck', 'us.vault', 'us.hype', 'us.vote', 'us.pro']) assert.strictEqual(f[id], 'fog', id);
  // 더 먼 노드 · 조건이 남은 노드의 자식은 그리지 않는다
  for (const id of ['ana.logbuf', 'ana.multi', 'qa.restart', 'pt.tracer', 'us.thatapp', 'spd.stable']) assert.strictEqual(f[id], undefined, id);
});

test('fog_lifts_as_nodes_are_bought', () => {
  const w = world();
  w.dev.nodes['ana.postit'] = 1;
  let f = M.fog(views(w));
  assert.strictEqual(f['ana.logger'], 'full');
  assert.strictEqual(f['ana.logbuf'], 'fog');
  assert.strictEqual(f['ana.queue'], undefined);
  w.dev.nodes['ana.logger'] = 1; w.dev.nodes['ana.logbuf'] = 1;
  f = M.fog(views(w));
  assert.strictEqual(f['ana.queue'], 'full');
  assert.strictEqual(f['ana.pattern'], 'full');
  assert.strictEqual(f['ana.dict'], 'fog');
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
    for (const n of Dev.NODES) {
      const k = f[n.id];
      if (reach(n.id)) assert.strictEqual(k, 'full', 'reachable is full: ' + n.id);
      if (k === 'fog') assert.ok(parents(n).some(reach), 'fog only one step past reachable: ' + n.id);
      if (k === undefined) assert.ok(!parents(n).some(reach), 'hidden node has no reachable parent: ' + n.id);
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
  assert.strictEqual(g.map(x => x.br).join(','), 'C,S,A,Q,P,U');
  const S = g.find(x => x.br === 'S');
  assert.strictEqual(S.ids.join(','), 'spd.clock');
  assert.strictEqual(S.fog, 2, 'spd.auto · spd.smooth collapse into a count');
  // 살 수 있는 노드가 먼저
  const U = g.find(x => x.br === 'U');
  assert.strictEqual(U.ids[0], 'us.button');
  // 가지 거르기: 그 가지만
  assert.strictEqual(M.listGroups(v, f, 'A').map(x => x.br).join(','), 'A');
});
