'use strict';
// 개발 규칙 핵심(Task 5 → v2): 요청 게시판 카드 · 개발 칸 · 시간 개발 · 배포
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Dev = G.Dev, Fan = G.Fan;
const NOW = new Date(2026, 11, 2, 12).getTime();

const world = (lv = 1) => {
  const w = G.Save.newWorld(3, NOW);
  w.dev = Dev.newState();
  w.dev.stats.peak = 1e9;   // 요청(ask)은 다 온 상태(템포 1차)
  w.dev.nodes['spd.clock'] = lv;
  return w;
};
// 표 값(봇이 맞춘다): 시험은 표에서 읽는다
const N0 = Dev.CFG.need[0], N1 = Dev.CFG.need[1], STEP = Dev.CFG.needStep, R = Dev.CFG.devRate;
const acts = (w, key, n) => { for (let i = 0; i < n; i++) Fan.act(w.fan, key, 1, NOW); };
// 가족 값을 잠깐 바꿔 fn을 돌린다
const withFam = (over, fn) => {
  const orig = Dev.fam;
  Dev.fam = (d, k) => (k in over ? over[k] : orig(d, k));
  try { fn(); } finally { Dev.fam = orig; }
};
// 진행을 sec초 채운다(창이 돌 때) · 배포 대기를 모두 배포 → 사건 목록
const runFor = (w, sec, running = true) => { const ev = []; for (let i = 0; i < sec; i++) ev.push(...Dev.tick(w, 1, NOW + i * 1000, running)); return ev; };
const shipAll = w => { const ev = []; for (const id of [...w.dev.ready]) ev.push(...Dev.ship(w, id, NOW).ev); return ev; };

test('dev_new_state_shape', () => {
  const d = Dev.newState();
  assert.strictEqual(d.v, 2);
  assert.strictEqual(d.rating, 4);
  assert.strictEqual(d.slots.length, 1);
  assert.strictEqual(d.slots[0].p, null);
  assert.strictEqual(d.nodes['core.laptop'], 1);
  assert.strictEqual(d.ui.tab, 'board');
  assert.strictEqual(d.career.ch, 1);
  assert.deepStrictEqual([...d.ready], []);
  // 21개 + gameSpeed 모두 개발표가 있다
  for (const f of G.MP.FEATURES) if (f.id !== 'master') {
    assert.ok(Dev.PROJ[f.id], 'PROJ ' + f.id);
    assert.strictEqual(Dev.PROJ[f.id].need, f.tier, 'need = tier ' + f.id);
  }
  assert.strictEqual(Object.keys(Dev.PROJ).length, G.MP.FEATURES.length - 1);
  for (const id in Dev.PROJ) assert.strictEqual(Dev.PROJ[id].acts, undefined, '판타지 행동 표 없음 ' + id);
  for (const id in Dev.PROJ) if (Dev.PROJ[id].gate) assert.ok(Dev.PROJ[id].gate in Fan.UNLOCK, id + ' gate');
});

test('dev_first_card_game_speed', () => {
  const w = world(1);
  const c = Dev.card(w, 'gameSpeed');
  assert.strictEqual(c.state, 'open');
  assert.strictEqual(c.need, N0);
  assert.strictEqual(c.pts, 0);
  const w0 = world(0), c0 = Dev.card(w0, 'gameSpeed');
  assert.strictEqual(c0.state, 'gated');
  assert.strictEqual(c0.why.key, 'dev.gate.spdNode');
  assert.strictEqual(Dev.assign(w0, 0, 'gameSpeed').ok, false);
});

test('dev_time_completes_speed', () => {
  const w = world(1);
  assert.ok(Dev.assign(w, 0, 'gameSpeed').ok);
  assert.strictEqual(Dev.card(w, 'gameSpeed').state, 'dev');
  const ev = runFor(w, Math.ceil(N0 / R));
  assert.deepStrictEqual(P(ev.filter(e => e.type === 'devReady').map(e => [e.id, e.step])), [['gameSpeed', 1]]);
  const done = shipAll(w).filter(e => e.type === 'devDone');
  assert.strictEqual(done.length, 1);
  assert.strictEqual(done[0].id, 'gameSpeed');
  assert.strictEqual(done[0].step, 1);
  assert.strictEqual(w.mp2.owned.gameSpeed, 'dev');
  assert.strictEqual(w.dev.slots[0].p, null, '다음 단계는 spd.clock Lv2 필요 → 칸 비움');
  const c = Dev.card(w, 'gameSpeed');
  assert.strictEqual(c.state, 'gated');
  assert.strictEqual(c.why.key, 'dev.gate.spdNode');
  assert.strictEqual(c.need, Math.round(N0 * STEP));
  assert.strictEqual(w.dev.stats.done, 1);
});

test('dev_fantasy_actions_do_not_progress', () => {
  const w = world();
  assert.ok(Dev.assign(w, 0, 'gold').ok);
  acts(w, 'levelUp', 10); acts(w, 'goldEarn', 50);
  Dev.tick(w, 0, NOW, true);
  assert.strictEqual(Dev.card(w, 'gold').pts, 0, '행동은 개발에 쓰지 않는다');
  Dev.tick(w, 10, NOW, true);
  assert.ok(Math.abs(Dev.card(w, 'gold').pts - 10 * R) < 1e-9);
  assert.ok(Math.abs(w.dev.stats.dev - 10 * R) < 1e-9);
});

test('dev_gate_by_unlock', () => {
  const w = world();
  w.fan.unlocked.duel = false;
  const c = Dev.card(w, 'duelWin');
  assert.strictEqual(c.state, 'gated');
  assert.strictEqual(c.why.key, 'dev.gate.duel');
  const r = Dev.assign(w, 0, 'duelWin');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.why.key, 'dev.gate.duel');
  assert.strictEqual(w.dev.slots[0].p, null);
  w.fan.unlocked.duel = true;
  assert.strictEqual(Dev.card(w, 'duelWin').state, 'open');
  assert.ok(Dev.assign(w, 0, 'duelWin').ok);
});

test('dev_switch_keeps_progress', () => {
  const w = world();
  Dev.assign(w, 0, 'gold');
  Dev.tick(w, 40, NOW, true);
  assert.strictEqual(Dev.card(w, 'gold').pts, 40 * R);
  assert.ok(Dev.assign(w, 0, 'xp').ok);
  assert.strictEqual(Dev.card(w, 'gold').state, 'open');
  assert.ok(Dev.assign(w, 0, 'gold').ok);
  assert.strictEqual(Dev.card(w, 'gold').pts, 40 * R);
});

test('dev_same_feature_one_slot', () => {
  const w = world();
  w.dev.nodes['ana.multi'] = 1; Dev.syncSlots(w.dev);
  assert.ok(Dev.assign(w, 0, 'gold').ok);
  const r = Dev.assign(w, 1, 'gold');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.why.key, 'dev.why.busy');
  assert.ok(Dev.assign(w, 1, 'xp').ok);
  // 칸마다 같은 시간 개발(집중 모드가 없으면 같은 속도)
  Dev.tick(w, 5, NOW, true);
  assert.strictEqual(Dev.card(w, 'gold').pts, 5 * R);
  assert.strictEqual(Dev.card(w, 'xp').pts, 5 * R);
  assert.strictEqual(Dev.assign(w, 5, 'idle').ok, false);
});

test('dev_step_raise', () => {
  const w = world();
  Dev.assign(w, 0, 'gold');
  assert.strictEqual(Dev.card(w, 'gold').need, N1);
  w.dev.prog['gold:1'] = N1 - 0.5;
  Dev.tick(w, 1, NOW, true);
  const ev = shipAll(w);
  assert.deepStrictEqual(P(ev.filter(e => e.type === 'devDone').map(e => [e.id, e.step])), [['gold', 1]]);
  assert.strictEqual(w.mp2.owned.gold, 'dev');
  assert.strictEqual(w.dev.slots[0].p, 'gold', '배포하면 같은 기능 다음 단계로 이어 간다');
  const c = Dev.card(w, 'gold');
  assert.strictEqual(c.need, Math.round(N1 * STEP));
  assert.deepStrictEqual(P(Dev.next(w, 'gold')), { key: 'gold:2', step: 2, need: Math.round(N1 * STEP) });
  w.dev.prog['gold:2'] = c.need - 0.5;
  Dev.tick(w, 1, NOW, true);
  const ev2 = shipAll(w);
  assert.deepStrictEqual(P(ev2.filter(e => e.type === 'devDone').map(e => e.step)), [2]);
  assert.strictEqual(w.mp2.caps.gold, 1);
});

test('dev_done_card_and_toggle_single_step', () => {
  const w = world();
  w.fan.unlocked.duel = true;
  Dev.assign(w, 0, 'duelTop');
  w.dev.prog['duelTop:1'] = Dev.card(w, 'duelTop').need - 0.5;
  Dev.tick(w, 1, NOW, true);
  shipAll(w);
  assert.strictEqual(w.mp2.owned.duelTop, 'dev');
  assert.strictEqual(Dev.next(w, 'duelTop'), null);
  assert.strictEqual(Dev.card(w, 'duelTop').state, 'done');
  assert.strictEqual(w.dev.slots[0].p, null);
  assert.strictEqual(Dev.assign(w, 0, 'duelTop').why.key, 'dev.why.done');
});

test('dev_window_and_logger', () => {
  const w = world();
  Dev.assign(w, 0, 'gold');
  Dev.tick(w, 100, NOW, true);
  assert.strictEqual(Dev.card(w, 'gold').pts, 100 * R);
  Dev.tick(w, 100, NOW, false);
  assert.strictEqual(Dev.card(w, 'gold').pts, 100 * R, '로거 없이 닫힌 창은 0');
  withFam({ logger: true }, () => Dev.tick(w, 100, NOW, false));
  assert.ok(Math.abs(Dev.card(w, 'gold').pts - 200 * R) < 1e-9, '로거 뒤엔 창을 꺼도 같은 속도');
});

test('dev_queue_phase1_rejected', () => {
  const w = world();
  const r = Dev.enqueue(w, 'gold');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.why.key, 'dev.why.noQueue');
  withFam({ queue: 1 }, () => {
    assert.ok(Dev.enqueue(w, 'xp').ok);
    assert.strictEqual(Dev.enqueue(w, 'gold').why.key, 'dev.why.queueFull');
  });
  assert.deepStrictEqual([...w.dev.queue], ['xp']);
  // 완성되면(배포 대기로 가고) 대기열 앞이 칸으로 온다
  Dev.assign(w, 0, 'idleUncap');
  w.dev.prog['idleUncap:1'] = Dev.card(w, 'idleUncap').need - 0.5;
  Dev.tick(w, 1, NOW, true);
  assert.strictEqual(w.dev.slots[0].p, 'xp');
  assert.strictEqual(w.dev.queue.length, 0);
  assert.deepStrictEqual([...w.dev.ready], ['idleUncap']);
  withFam({ queue: 1 }, () => { Dev.enqueue(w, 'gold'); });
  assert.ok(Dev.dequeue(w, 0).ok);
  assert.strictEqual(w.dev.queue.length, 0);
});

test('dev_req_joke', () => {
  const w = world();
  w.dev.users = 1000;
  assert.strictEqual(Dev.card(w, 'gold').req, Math.round(1000 * Dev.PROJ.gold.users * 0.1) + 12);
});

test('dev_no_dev_state_noop_and_fan_untouched', () => {
  const w = G.Save.newWorld(3, NOW);
  const before = JSON.stringify(w.fan), mp = JSON.stringify(w.mp2);
  acts(w, 'levelUp', 5);
  assert.deepStrictEqual(P(Dev.tick(w, 10, NOW, true)), []);
  const w2 = world();
  Dev.assign(w2, 0, 'gold');
  const f2 = JSON.stringify(w2.fan);
  acts(w2, 'levelUp', 5);
  Dev.tick(w2, 10, NOW, true);
  assert.strictEqual(JSON.stringify(w.fan), before);
  assert.strictEqual(JSON.stringify(w.mp2), mp);
  assert.strictEqual(JSON.stringify(w2.fan), f2, '메타는 팬 상태를 쓰지 않는다');
});

test('dev_text_keys_ko_en', () => {
  const keys = new Set();
  const src = fs.readFileSync(path.join(__dirname, '..', 'src/dev/dev.js'), 'utf8');
  for (const m of src.matchAll(/'(dev\.(?:why|gate)\.[A-Za-z]+)'/g)) keys.add(m[1]);
  for (const id in Dev.PROJ) if (Dev.PROJ[id].gate) keys.add('dev.gate.' + Dev.PROJ[id].gate);
  assert.ok(keys.size >= 8);
  for (const k of keys) {
    for (const l of ['ko', 'en', 'zh']) assert.ok(G.LANG[l][k], l + ' missing ' + k);
    assert.strictEqual(G.LANG.zh[k], G.LANG.en[k]);
  }
});
