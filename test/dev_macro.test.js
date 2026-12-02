'use strict';
// 매크로 · 다중 실행기(Task 13): 동시 개발 칸과 작은 게임 창 — 게임을 진짜로 누르지 않고 분석만 「돌린 셈」 올린다
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Dev = G.Dev, Fan = G.Fan;
const NOW = new Date(2026, 11, 2, 12).getTime();
const GRPS = ['battle', 'supply', 'gold', 'recruit', 'bounty', 'pay', 'duel', 'lose', 'chores'];
// 기준 손 분석/초: 손에 쥔 플레이어가 한 칸에 넣는 분석(포스트잇 몇 레벨 · 전투 · 레벨업 손질)을 넉넉히 잡은 값
const HAND_PER_S = 1.0;

const world = nodes => {
  const w = G.Save.newWorld(3, NOW);
  w.dev = Dev.newState();
  Object.assign(w.dev.nodes, nodes || {});
  return w;
};
const unlockAll = w => { for (const k in Fan.UNLOCK) w.fan.unlocked[k] = true; };
const progOf = (w, id) => { const nx = Dev.next(w, id); return (nx && w.dev.prog[nx.key]) || 0; };

test('macro_table_shape', () => {
  const want = { battle: 'fight', supply: 'idle', gold: 'res', recruit: 'luck', bounty: 'quest', pay: 'show', duel: 'duel', lose: 'skip', chores: 's3' };
  assert.deepStrictEqual(Object.keys(Dev.MACRO).sort(), GRPS.slice().sort());
  for (const g of GRPS) {
    const M = Dev.MACRO[g];
    assert.strictEqual(M.node, 'ana.m.' + g);
    assert.strictEqual(M.grp, want[g]);
    assert.ok(Dev.NODE[M.node], M.node);
    const keys = Object.keys(M.acts);
    assert.ok(keys.length > 0, g);
    for (const k of keys) assert.ok(M.acts[k] > 0 && isFinite(M.acts[k]), g + ' ' + k);
    // 짝 묶음의 기능 중 하나라도 그 행동 점수를 받는다
    const ids = Object.keys(Dev.PROJ).filter(id => Dev.PROJ[id].grp === want[g]);
    for (const k of keys) assert.ok(ids.some(id => Dev.PROJ[id].acts[k]), g + ' act ' + k + ' feeds its group');
  }
  // A 가지는 더 이상 'soon'이 아니다: 진짜 조건(later)이 cond로 옮겨졌다
  for (const n of Dev.NODES) if (/^ana\.(m\.|multi|intern)/.test(n.id)) {
    assert.notStrictEqual(n.cond, 'soon', n.id);
    assert.ok(!('later' in n), n.id);
  }
  assert.strictEqual(Dev.NODE['ana.m.duel'].cond, 'act:duel');
  assert.strictEqual(Dev.NODE['ana.m.battle'].cond, null);
});

test('macro_no_fan_write', () => {
  const nodes = { 'ana.postit': 5, 'ana.logger': 1, 'ana.multi': 3, 'ana.intern': 1 };
  for (const g of GRPS) nodes['ana.m.' + g] = 5;
  const w = world(nodes);
  unlockAll(w);
  Dev.tick(w, 0, NOW, true);
  assert.strictEqual(w.dev.slots.length, 8);
  const ids = ['enemyHp', 'idle', 'gold', 'ssr100', 'questRush', 'vipEdit', 'duelWin', 'stageSkip'];
  ids.forEach((id, i) => assert.ok(Dev.assign(w, i, id).ok, id));
  const before = JSON.stringify(w.fan);
  let t = NOW;
  for (let i = 0; i < 360; i++) { t += 10000; Dev.tick(w, 10, t, true); }
  assert.strictEqual(JSON.stringify(w.fan), before, 'fan untouched (currency · counts · quests · journal xp)');
  assert.ok(w.dev.stats.auto > 0);
  assert.ok(w.dev.stats.done > 0, 'macros ship features');
});

test('macro_gate_by_unlock', () => {
  const w = world({ 'ana.logger': 1, 'ana.m.battle': 1, 'ana.m.gold': 1, 'ana.m.duel': 1 });
  w.fan.unlocked.duel = false;
  w.dev.slots[0].p = 'duelWin';
  for (let i = 0; i < 10; i++) Dev.tick(w, 10, NOW, false);
  assert.strictEqual(progOf(w, 'duelWin'), 0);
  assert.strictEqual(Dev.macroRate(w, 'duelWin'), 0);
  w.fan.unlocked.duel = true;
  for (let i = 0; i < 10; i++) Dev.tick(w, 10, NOW, false);
  assert.ok(progOf(w, 'duelWin') > 0);
  assert.ok(Dev.macroRate(w, 'duelWin') > 0);
  // 묶음 안 행동별로도: 잡일 매크로의 사냥은 사냥이 열려야
  const v = world({ 'ana.m.chores': 1 });
  v.fan.unlocked.delve = true;
  const r0 = Dev.macroRate(v, 'modeCoin');
  assert.ok(r0 > 0);
  v.fan.unlocked.hunt = true;
  assert.ok(Dev.macroRate(v, 'modeCoin') > r0, 'hunt adds once unlocked');
});

test('macro_rate_level', () => {
  const run = lv => {
    const w = world({ 'ana.m.battle': lv });   // logger 없음 · 창 닫힘 → 방치 0, 매크로만
    w.dev.slots[0].p = 'enemyHp';
    for (let i = 0; i < 30; i++) Dev.tick(w, 2, NOW, false);
    return progOf(w, 'enemyHp');
  };
  const a = run(1), b = run(3);
  assert.ok(a > 0);
  assert.ok(Math.abs(b / a - 3) < 1e-9, 'ratio ' + b / a);
  // 공식: Σ 분당 횟수/60 × 행동 점수 × 레벨
  const M = Dev.MACRO.battle.acts, PA = Dev.PROJ.enemyHp.acts;
  let per = 0;
  for (const k in M) per += M[k] / 60 * (PA[k] || 0);
  assert.ok(Math.abs(a - per * 60) < 1e-9, a + ' vs ' + per * 60);
  // 다른 묶음의 기능에는 0
  const w = world({ 'ana.m.battle': 3 });
  assert.strictEqual(Dev.macroRate(w, 'gold'), 0);
  // 인턴: ×2 그리고 손 보너스가 곱해진다
  const x = world({ 'ana.m.battle': 1, 'ana.postit': 2 });
  const r1 = Dev.macroRate(x, 'enemyHp');
  x.dev.nodes['ana.intern'] = 1;
  assert.ok(Math.abs(Dev.macroRate(x, 'enemyHp') / r1 - 2 * 2) < 1e-9);
});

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
  for (const id of ids) assert.ok(progOf(w, id) > 0, id);
  // 칸 1+ 작은 창 = 방치 × closedMul (손 분석 없음)
  const idle = Dev.CFG.idleRate * Dev.fam(w.dev, 'ana.idle');
  assert.ok(Math.abs(progOf(w, 'idle') - idle * Dev.CFG.closedMul * 10) < 1e-9);
  assert.ok(Math.abs(progOf(w, 'gold') - idle * 10) < 1e-9);
  // 손 행동은 칸 0의 기능에만: gold(칸 0)와 xp(칸 1)는 같은 행동(levelUp)을 받는다
  w.dev.slots[1].p = null;
  assert.ok(Dev.assign(w, 1, 'xp').ok);
  const g0 = progOf(w, 'gold'), x0 = progOf(w, 'xp');
  for (let i = 0; i < 5; i++) Fan.act(w.fan, 'levelUp', 1, NOW);
  Dev.tick(w, 0, NOW, true);
  assert.ok(progOf(w, 'gold') > g0);
  assert.strictEqual(progOf(w, 'xp'), x0);
  // 칸은 줄지 않는다 · 8칸 끝
  w.dev.nodes['ana.multi'] = 3; Dev.tick(w, 0, NOW, true);
  assert.strictEqual(w.dev.slots.length, 8);
  assert.deepStrictEqual(P(w.dev.slots.slice(0, 4).map(s => s.p)), ['gold', 'xp', 'enemyHp', 'stageSkip']);
  // 노드를 사면 그 자리에서 칸이 생긴다
  const b = world({ 'ana.postit': 1, 'ana.logger': 1, 'ana.m.battle': 1, 'ana.m.supply': 1 });
  b.dev.money = 1e9;
  assert.ok(Dev.buy(b, 'ana.multi').ok);
  assert.strictEqual(b.dev.slots.length, 2);
});

test('multi_auto_overtakes_hand', () => {
  const w = world({ 'ana.postit': 1, 'ana.logger': 1, 'ana.m.battle': 3, 'ana.m.supply': 3, 'ana.m.gold': 3, 'ana.multi': 1 });
  Dev.tick(w, 0, NOW, true);
  assert.ok(Dev.assign(w, 0, 'enemyHp').ok);
  assert.ok(Dev.assign(w, 1, 'idle').ok);
  const a0 = w.dev.stats.auto;
  for (let i = 0; i < 60; i++) Dev.tick(w, 1, NOW, true);
  const perS = (w.dev.stats.auto - a0) / 60;
  assert.ok(perS > HAND_PER_S, 'auto/s ' + perS);
  // 통계 줄의 자동 분석/초도 매크로를 담는다
  const st = Dev.statsLine(w);
  assert.ok(Math.abs(st.ana.total - perS) < 1e-6, st.ana.total + ' vs ' + perS);
});

test('macro_runs_closed_and_offline_capped', () => {
  const w = world({ 'ana.m.battle': 2 });   // logger 없음
  w.dev.slots[0].p = 'enemyHp';
  Dev.tick(w, 10, NOW, false);
  assert.ok(progOf(w, 'enemyHp') > 0, 'macro runs while the game window is closed');
  const p0 = progOf(w, 'enemyHp');
  const r = Dev.offline(w, 600000);
  assert.ok(Math.abs(progOf(w, 'enemyHp') - p0 - Dev.macroRate(w, 'enemyHp') * 600) < 1e-6);
  assert.ok(r.pts > 0);
  // 아주 오래 비워도 완성 직전까지만
  Dev.offline(w, 1e9);
  const nx = Dev.next(w, 'enemyHp');
  assert.ok(w.dev.prog[nx.key] <= nx.need);
  assert.strictEqual(w.dev.stats.done, 0);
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
  for (const k of ['dev.inst.title', 'dev.inst.pick', 'dev.inst.group', 'dev.slot.mini', 'dev.toast.multi']) assert.ok(keys.has(k), k);
  for (const k of keys) for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang][k], lang + ' ' + k);
});
