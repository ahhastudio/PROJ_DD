'use strict';
// 개발 규칙 핵심(Task 5): 요청 게시판 카드 · 개발 칸 · 분석 · 자동 배포
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Dev = G.Dev, Fan = G.Fan;
const NOW = new Date(2026, 11, 2, 12).getTime();

const world = (lv = 1) => {
  const w = G.Save.newWorld(3, NOW);
  w.dev = Dev.newState();
  w.dev.nodes['spd.clock'] = lv;
  return w;
};
// 표 값(Task 16 봇이 맞춘다): 시험은 표에서 읽는다
const N0 = Dev.CFG.need[0], N1 = Dev.CFG.need[1], STEP = Dev.CFG.needStep, PT = (id, k) => Dev.PROJ[id].acts[k];
const acts = (w, key, n) => { for (let i = 0; i < n; i++) Fan.act(w.fan, key, 1, NOW); };
// 가족 값을 잠깐 바꿔 fn을 돌린다
const withFam = (over, fn) => {
  const orig = Dev.fam;
  Dev.fam = (d, k) => (k in over ? over[k] : orig(d, k));
  try { fn(); } finally { Dev.fam = orig; }
};

test('dev_new_state_shape', () => {
  const d = Dev.newState();
  assert.strictEqual(d.v, 1);
  assert.strictEqual(d.rating, 4);
  assert.strictEqual(d.slots.length, 1);
  assert.strictEqual(d.slots[0].p, null);
  assert.strictEqual(d.nodes['core.laptop'], 1);
  assert.strictEqual(d.ui.tab, 'board');
  assert.strictEqual(d.career.ch, 1);
  // 21개 + gameSpeed 모두 개발표가 있다
  for (const f of G.MP.FEATURES) if (f.id !== 'master') {
    assert.ok(Dev.PROJ[f.id], 'PROJ ' + f.id);
    assert.strictEqual(Dev.PROJ[f.id].need, f.tier, 'need = tier ' + f.id);
  }
  assert.strictEqual(Object.keys(Dev.PROJ).length, G.MP.FEATURES.length - 1);
  for (const id in Dev.PROJ) for (const k in Dev.PROJ[id].acts) if (k !== 'idleSec') assert.ok(Fan.ACT_KEYS.includes(k), id + ' act ' + k);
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

test('dev_idle_completes_speed', () => {
  const w = world(1);
  assert.ok(Dev.assign(w, 0, 'gameSpeed').ok);
  assert.strictEqual(Dev.card(w, 'gameSpeed').state, 'dev');
  const ev = [];
  for (let i = 0; i < N0; i++) ev.push(...Dev.tick(w, 1, NOW + i * 1000, true));
  const done = ev.filter(e => e.type === 'devDone');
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

test('dev_acts_route_by_feature', () => {
  const w = world();
  assert.ok(Dev.assign(w, 0, 'gold').ok);
  acts(w, 'levelUp', 10);
  acts(w, 'recruit', 5);
  Dev.tick(w, 0, NOW, false);
  const g10 = 10 * PT('gold', 'levelUp');
  assert.strictEqual(Dev.card(w, 'gold').pts, g10);
  assert.strictEqual(w.dev.stats.hand, g10);
  // 수신함은 한 번 꺼내면 비었다
  Dev.tick(w, 0, NOW, false);
  assert.strictEqual(Dev.card(w, 'gold').pts, g10);
  // 칸이 비어 있던 동안의 행동은 버려진다(다른 세계 팬은 섞이지 않는다)
  const w2 = world();
  acts(w2, 'levelUp', 3);
  Dev.tick(w, 0, NOW, false);
  assert.strictEqual(Dev.card(w, 'gold').pts, g10);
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
  acts(w, 'levelUp', 40);
  Dev.tick(w, 0, NOW, false);
  assert.strictEqual(Dev.card(w, 'gold').pts, 40 * PT('gold', 'levelUp'));
  assert.ok(Dev.assign(w, 0, 'xp').ok);
  assert.strictEqual(Dev.card(w, 'gold').state, 'open');
  assert.ok(Dev.assign(w, 0, 'gold').ok);
  assert.strictEqual(Dev.card(w, 'gold').pts, 40 * PT('gold', 'levelUp'));
});

test('dev_same_feature_one_slot', () => {
  const w = world();
  w.dev.nodes['ana.multi'] = 1; Dev.syncSlots(w.dev);
  assert.ok(Dev.assign(w, 0, 'gold').ok);
  const r = Dev.assign(w, 1, 'gold');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.why.key, 'dev.why.busy');
  assert.ok(Dev.assign(w, 1, 'xp').ok);
  // 손 행동은 칸 0(진짜 게임 창)만 받는다 — 칸 1은 작은 창(Task 13)
  acts(w, 'levelUp', 2);
  Dev.tick(w, 0, NOW, false);
  assert.strictEqual(Dev.card(w, 'gold').pts, 2 * PT('gold', 'levelUp'));
  assert.strictEqual(Dev.card(w, 'xp').pts, 0);
  assert.strictEqual(Dev.assign(w, 5, 'idle').ok, false);
});

test('dev_wall_bonus', () => {
  const w = world();
  Dev.assign(w, 0, 'stageSkip');
  acts(w, 'bossLose', 1);
  withFam({ 'ana.wall': 2 }, () => Dev.tick(w, 0, NOW, false));
  assert.strictEqual(Dev.card(w, 'stageSkip').pts, 2 * PT('stageSkip', 'bossLose'));
});

test('dev_step_raise', () => {
  const w = world();
  Dev.assign(w, 0, 'gold');
  assert.strictEqual(Dev.card(w, 'gold').need, N1);
  w.dev.prog['gold:1'] = N1 - 1;
  acts(w, 'goldEarn', 1);
  const ev = Dev.tick(w, 0, NOW, false);
  assert.deepStrictEqual(P(ev.filter(e => e.type === 'devDone').map(e => [e.id, e.step])), [['gold', 1]]);
  assert.strictEqual(w.mp2.owned.gold, 'dev');
  assert.strictEqual(w.dev.slots[0].p, 'gold', '같은 기능 다음 단계로 이어 간다');
  const c = Dev.card(w, 'gold');
  assert.strictEqual(c.need, Math.round(N1 * STEP));
  assert.deepStrictEqual(P(Dev.next(w, 'gold')), { key: 'gold:2', step: 2, need: Math.round(N1 * STEP) });
  w.dev.prog['gold:2'] = c.need - 1;
  acts(w, 'goldEarn', 1);
  const ev2 = Dev.tick(w, 0, NOW, false);
  assert.deepStrictEqual(P(ev2.filter(e => e.type === 'devDone').map(e => e.step)), [2]);
  assert.strictEqual(w.mp2.caps.gold, 1);
});

test('dev_done_card_and_toggle_single_step', () => {
  const w = world();
  w.fan.unlocked.duel = true;
  Dev.assign(w, 0, 'duelTop');
  w.dev.prog['duelTop:1'] = Dev.card(w, 'duelTop').need - 1;
  acts(w, 'duel', 1);
  Dev.tick(w, 0, NOW, false);
  assert.strictEqual(w.mp2.owned.duelTop, 'dev');
  assert.strictEqual(Dev.next(w, 'duelTop'), null);
  assert.strictEqual(Dev.card(w, 'duelTop').state, 'done');
  assert.strictEqual(w.dev.slots[0].p, null);
  assert.strictEqual(Dev.assign(w, 0, 'duelTop').why.key, 'dev.why.done');
});

test('dev_idle_and_logger', () => {
  const w = world();
  Dev.assign(w, 0, 'gold');
  Dev.tick(w, 100, NOW, true);
  assert.strictEqual(Dev.card(w, 'gold').pts, 100 * Dev.CFG.idleRate);
  const i100 = 100 * Dev.CFG.idleRate;
  assert.ok(Math.abs(w.dev.stats.auto - i100) < 1e-9);
  Dev.tick(w, 100, NOW, false);
  assert.strictEqual(Dev.card(w, 'gold').pts, i100, '로거 없이 닫힌 창은 0');
  withFam({ logger: true }, () => Dev.tick(w, 100, NOW, false));
  assert.ok(Math.abs(Dev.card(w, 'gold').pts - (i100 + 100 * Dev.CFG.idleRate * Dev.CFG.closedMul)) < 1e-9);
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
  // 완성되면 대기열 앞이 칸으로 온다
  Dev.assign(w, 0, 'idleUncap');
  w.dev.prog['idleUncap:1'] = Dev.card(w, 'idleUncap').need - 1;
  acts(w, 'claimSupply', 1);
  Dev.tick(w, 0, NOW, false);
  assert.strictEqual(w.dev.slots[0].p, 'xp');
  assert.strictEqual(w.dev.queue.length, 0);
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

// I3: 공짜로 되풀이되는 행동(가짜 충전 · VIP 화면 · 수첩 열기)은 행동 키마다 분당 예산 → 연타로 vipEdit · whale을 몇 분 만에 끝내지 못한다
test('dev_cheap_acts_budget_per_minute', () => {
  const w = world();
  assert.ok(Dev.assign(w, 0, 'vipEdit').ok);
  const per = PT('vipEdit', 'fakePay'), need = Dev.next(w, 'vipEdit').need, cap = Dev.CFG.actCap.fakePay;
  acts(w, 'fakePay', 100);                       // 한 순간에 100번
  Dev.tick(w, 0, NOW, true);
  const got = w.dev.prog['vipEdit:1'] || 0;
  assert.ok(got <= cap * per + 1e-9, 'burst capped: ' + got);
  assert.ok(got >= per, 'first click still counts');
  // 5분 동안 1초마다 가짜 충전 + VIP 화면: 끝나지 않는다
  for (let s = 0; s < 300; s++) { acts(w, 'fakePay', 1); acts(w, 'vipView', 1); Dev.tick(w, 1, NOW, true); }
  assert.ok(!w.mp2.owned.vipEdit, 'vipEdit not done by 5 min of spam: ' + w.dev.prog['vipEdit:1'] + '/' + need);
  // 분당 한 번(사람 · 봇의 보통 클릭)은 다 쳐 준다
  const w2 = world();
  assert.ok(Dev.assign(w2, 0, 'vipEdit').ok);
  for (let m = 0; m < 5; m++) { acts(w2, 'fakePay', 1); for (let s = 0; s < 60; s++) Dev.tick(w2, 1, NOW, true); }
  const idle = 5 * 60 * Dev.CFG.idleRate;
  assert.ok(Math.abs(w2.dev.prog['vipEdit:1'] - (5 * per + idle)) < 1e-6, 'one click a minute is fully counted: ' + w2.dev.prog['vipEdit:1']);
});
