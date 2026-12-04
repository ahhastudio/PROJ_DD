'use strict';
// 개발 도구 v2(2026-12-03 설계서): 시간 개발 · 자동화 단계 · 배포 클릭 / 자동 배포 · 예상 수익 · 노드 약 100개 · 옛 저장 옮기기.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, ORDER } = require('./helpers');
const G = loadAll();
const Dev = G.Dev, MP = G.MP;
const NOW = new Date(2026, 11, 3, 12).getTime();

// 2026-12-04: 이 파일은 시간 개발 규칙만 본다 — 시험 중 매출로 큰 부품이 나와 개발량이 ×10 되지 않게 걸음 문턱을 멀리 둔다(이 G에서만)
for (const e of G.Dev.ENV) e.at *= 1e12;
const world = () => { const w = G.Save.newWorld(1, NOW); w.wm = { wins: { fantasy: { open: true } } }; return w; };
const give = (w, nodes) => { for (const k in nodes) w.dev.nodes[k] = nodes[k]; };
const run = (w, sec, running) => { const ev = []; for (let i = 0; i < sec; i++) ev.push(...Dev.tick(w, 1, NOW + i * 1000, running)); return ev; };
const owned = (w, ...ids) => { for (const id of ids) MP.unlock(w.mp2, id, 'dev'); };

test('v2_progress_is_time_not_fantasy_actions', () => {
  const a = world(), b = world();
  for (const w of [a, b]) { give(w, { 'spd.clock': 1 }); owned(w, 'gameSpeed'); Dev.assign(w, 0, 'gold'); }
  // b만 판타지 행동을 잔뜩 한다 — 개발 진행은 같아야 한다
  for (let i = 0; i < 200; i++) G.Fan.act(b.fan, 'battle', 5, NOW);
  G.Fan.act(b.fan, 'bossLose', 50, NOW);
  run(a, 30, true); run(b, 30, true);
  assert.strictEqual(a.dev.prog['gold:1'], b.dev.prog['gold:1']);
  assert.ok(Math.abs(a.dev.prog['gold:1'] - 30 * Dev.CFG.devRate) < 1e-6, String(a.dev.prog['gold:1']));
  assert.strictEqual(Dev.MACRO, undefined, '매크로 표는 없다');
  assert.strictEqual(Dev.macroRate, undefined);
  assert.strictEqual(Dev.CFG.actCap, undefined);
  assert.ok(!fs.existsSync(path.join(__dirname, '..', 'src/dev/macro.js')));
  assert.ok(!ORDER.includes('src/dev/macro.js'));
});

test('v2_automation_stages_window_logger_intern', () => {
  const w = world();
  give(w, { 'spd.clock': 1 }); owned(w, 'gameSpeed'); Dev.assign(w, 0, 'gold');
  run(w, 10, false);
  assert.strictEqual(w.dev.prog['gold:1'] || 0, 0, '로거 전: 창이 안 돌면 0');
  run(w, 10, true);
  assert.ok(w.dev.prog['gold:1'] > 9.9, '창이 돌면 진행');
  give(w, { 'ana.postit': 1, 'ana.logger': 1 });
  const p0 = w.dev.prog['gold:1'];
  run(w, 10, false);
  assert.ok(w.dev.prog['gold:1'] - p0 > 9.9 * Dev.fam(w.dev, 'dev.speed'), '로거 뒤: 창을 꺼도 같은 속도');
  // 오프라인: 인턴 전엔 offlineDevMul(0), 인턴 뒤엔 100% · 상한 devOffH + 야간 빌드
  const p1 = w.dev.prog['gold:1'];
  const r0 = Dev.offline(w, 2 * 3600000, NOW);
  assert.strictEqual(r0.devSec, 0);
  assert.strictEqual(w.dev.prog['gold:1'], p1, '인턴 전 오프라인 개발 0');
  give(w, { 'ana.intern': 1 });
  const r1 = Dev.offline(w, 5 * 3600000, NOW);
  assert.strictEqual(r1.devSec, Dev.CFG.devOffH * 3600);
  give(w, { 'ana.night': 3, 'ana.storage': 5, 'ana.remote': 5 });   // 큰 노드 + 작은 노드 = +3시간
  assert.strictEqual(Dev.offline(w, 9 * 3600000, NOW).devSec, (Dev.CFG.devOffH + 3) * 3600, '야간 빌드 +3시간(쪼갠 합)');
});

test('v2_offline_dev_completes_and_refills_from_queue', () => {
  const w = world();
  give(w, { 'spd.clock': 1, 'ana.postit': 1, 'ana.logger': 1, 'ana.logbuf': 1, 'ana.queue': 1, 'ana.intern': 1, 'ana.deploy': 1 });
  owned(w, 'gameSpeed');
  Dev.assign(w, 0, 'gold'); Dev.enqueue(w, 'xp');
  const r = Dev.offline(w, 3600000, NOW);
  assert.ok(r.done.includes('gold') && w.mp2.owned.gold, '오프라인에 완성 · 자동 배포');
  assert.ok(w.mp2.owned.xp || w.dev.slots[0].p === 'xp' || w.dev.slots[0].p === 'gold', '대기열이 이어받는다');
  assert.ok(r.pts > 0);
});

test('v2_deploy_click_then_auto_deploy', () => {
  const w = world();
  give(w, { 'spd.clock': 1 }); owned(w, 'gameSpeed');
  Dev.assign(w, 0, 'gold');
  const ev = run(w, Dev.next(w, 'gold').need + 1, true);
  assert.ok(ev.some(e => e.type === 'devReady' && e.id === 'gold'));
  assert.ok(!ev.some(e => e.type === 'devDone'), '자동 배포 전엔 완성 = 배포 대기');
  assert.ok(!w.mp2.owned.gold);
  assert.strictEqual(Dev.card(w, 'gold').state, 'ready');
  assert.strictEqual(Dev.assign(w, 0, 'gold').ok, false);
  const r = Dev.ship(w, 'gold', NOW);
  assert.ok(r.ok && r.ev.some(e => e.type === 'devDone' && e.id === 'gold'));
  assert.ok(w.mp2.owned.gold);
  assert.deepStrictEqual([...w.dev.fresh], ['gold'], 'ModPal 카드가 빛난다');
  assert.strictEqual(w.dev.slots[0].p, 'gold', '빈 칸에 다음 단계가 이어진다');
  assert.strictEqual(Dev.ship(w, 'gold', NOW).ok, false, '두 번은 안 된다');
  // 자동 배포
  give(w, { 'ana.postit': 1, 'ana.logger': 1, 'ana.focus': 1, 'ana.deploy': 1 });
  const ev2 = run(w, Math.ceil(Dev.etaOf(w, 'gold')) + 1, true);
  assert.ok(ev2.some(e => e.type === 'devDone' && e.id === 'gold' && e.step === 2), JSON.stringify(ev2.map(e => e.type)));
  assert.strictEqual(w.mp2.caps.gold, 1);
});

test('v2_card_forecast_users_money_eta', () => {
  const w = world();
  give(w, { 'spd.clock': 1 }); owned(w, 'gameSpeed');
  w.dev.users = Dev.usersTarget(w);
  const f = Dev.forecast(w, 'gold');
  assert.ok(f && f.sec > 0 && f.users > 0 && f.money > 0, JSON.stringify(f));
  assert.ok(Math.abs(f.sec - Dev.next(w, 'gold').need / Dev.CFG.devRate) < 1e-6, '개발 시간 = 필요량 / 속도');
  // 사용자 +X = 한 개 더 출시했을 때 목표 사용자의 차이
  const t0 = Dev.usersTarget(w);
  owned(w, 'gold');
  assert.ok(Math.abs(Dev.usersTarget(w) - t0 - f.users) < 1e-6);
  assert.ok(Math.abs(f.money - f.users * Dev.unitPrice(w)) < 1e-9);
  // 단계 올리기 · 상한
  const g = Dev.forecast(w, 'gold');
  assert.ok(g.users > 0, '다음 단계도 사용자가 는다');
  w.dev.nodes['us.button'] = 0;
  const cap = Dev.CFG.usersCap;
  Dev.CFG.usersCap = Dev.usersTarget(w);
  try { assert.strictEqual(Dev.forecast(w, 'xp').users, 0, '상한이면 +0'); assert.ok(Dev.forecast(w, 'xp').capped); }
  finally { Dev.CFG.usersCap = cap; }
  assert.strictEqual(Dev.forecast(w, 'gameSpeed') && Dev.forecast(w, 'nope'), null);
});

test('v2_node_effects_focus_high_reuse', () => {
  const w = world();
  give(w, { 'spd.clock': 1 }); owned(w, 'gameSpeed');
  const base = Dev.slotRate(w, 0, 'gold');
  give(w, { 'ana.postit': 5, 'ana.logger': 1, 'ana.logbuf': 5 });
  assert.ok(Math.abs(Dev.slotRate(w, 0, 'gold') / base - (1 + 0.2 * 3 + 0.05 * 2 + 0.05 * 5)) < 1e-9, '포스트잇 +20%×3 · +5%×2 · 램 +5%');
  give(w, { 'ana.focus': 2, 'ana.chair': 2 });
  assert.ok(Math.abs(Dev.slotRate(w, 0, 'gold') / Dev.slotRate(w, 1, 'gold') - 2) < 1e-9, '헤드폰 +30%/Lv · 의자 +20%/Lv: 첫 칸만');
  give(w, { 'ana.stuck': 1, 'ana.qna': 1, 'ana.coffee': 1 });
  assert.ok(Math.abs(Dev.slotRate(w, 1, 'godMode') / Dev.slotRate(w, 1, 'gold') - 1.3) < 1e-9, '높은 단계 기능 +15% + 10% + 5%');
  const n0 = Dev.next(w, 'xp').need;
  give(w, { 'ana.reuse': 1 });
  assert.strictEqual(Dev.next(w, 'xp').need, n0, '같은 묶음에 배포한 것이 없으면 그대로');
  owned(w, 'gold');
  assert.strictEqual(Dev.next(w, 'xp').need, Math.round(n0 * 0.9), '같은 묶음 두 번째부터 −10%(유료 코드 조각 Lv1)');
});

test('v2_tree_about_100_nodes_no_fantasy_action_nodes', () => {
  assert.ok(Dev.NODES.length >= 95 && Dev.NODES.length <= 115, 'nodes ' + Dev.NODES.length);
  const by = br => Dev.NODES.filter(n => n.br === br).length;
  assert.strictEqual([by('C'), by('S'), by('A'), by('Q'), by('P'), by('U')].join(','), '2,8,27,20,16,30');   // A +3: 두드리기 가속 노드(2026-12-04 polish)
  for (const id of ['spd.auto', 'spd.stable', 'ana.night', 'ana.focus', 'ana.reuse', 'ana.deploy']) assert.ok(Dev.NODE[id], id);
  assert.ok(!Dev.NODES.some(n => /^ana\.m\./.test(n.id)), '매크로 노드 없음');
  for (const k in Dev.FAMS) assert.ok(!/^ana\.(hand|idle|wall|macro)/.test(k), '판타지 행동 가족 없음: ' + k);
  for (const n of Dev.NODES) assert.ok(!(n.cond || '').startsWith('act:'), n.id);
  for (const L of ['ko', 'en', 'zh']) for (const n of Dev.NODES) {
    assert.ok(G.LANG[L]['dev.n.' + n.id], L + ' name ' + n.id);
    assert.ok(G.LANG[L]['dev.n.' + n.id + '.d'], L + ' joke ' + n.id);
    assert.ok(G.LANG[L]['dev.x.' + n.id], L + ' effect ' + n.id);
  }
});

test('v2_spd_auto_turns_speed_on_when_game_starts', () => {
  const w = world();
  give(w, { 'spd.clock': 3, 'spd.auto': 1 }); owned(w, 'gameSpeed');
  w.mp2.caps.gameSpeed = 2;
  run(w, 2, false);
  assert.ok(!w.mp2.on.gameSpeed, '게임이 안 돌면 그대로');
  const ev = run(w, 1, true);
  assert.ok(w.mp2.on.master && w.mp2.on.gameSpeed, '게임을 켜면 배속이 켜진다');
  assert.strictEqual(MP.curValue(w.mp2, 'gameSpeed'), 2, '가장 높은 단계');
  assert.ok(ev.some(e => e.type === 'devSpdAuto'));
  MP.toggle(w.mp2, 'gameSpeed', NOW, w);
  run(w, 5, true);
  assert.ok(!w.mp2.on.gameSpeed, '도는 중에 끈 것은 다시 켜지 않는다(켜는 순간만)');
});

test('v2_spd_stable_shortens_halt_while_speed_on', () => {
  const w = world();
  give(w, { 'spd.clock': 3, 'spd.smooth': 1, 'spd.stable': 2, 'spd.battery': 2, 'spd.avr': 2 }); owned(w, 'gameSpeed');
  const t0 = MP.tuneOf(w).haltMs;
  MP.toggle(w.mp2, 'master', NOW, w); MP.toggle(w.mp2, 'gameSpeed', NOW, w);
  assert.strictEqual(MP.tuneOf(w).haltMs, Math.round(t0 * 0.5), '배속 중 튕김 멈춤 −(10+10+5)%/Lv');
});

test('v2_patch_preview_matches_next_patch', () => {
  const w = world();
  owned(w, 'gameSpeed', 'gold', 'xp', 'idle', 'battleSpeed');
  w.dev.stage = 2; w.dev.t.online = 100;
  w.dev.patch = { nextAt: 400, n: 3, warned: false };
  assert.strictEqual(Dev.patchPreview(w), null, '버전 비교기 전엔 없다');
  w.dev.flags.firstPatch = true; w.dev.nodes['pt.diff'] = 1;
  const pv = Dev.patchPreview(w);
  assert.ok(pv && pv.in === 300 && Array.isArray(pv.ids), JSON.stringify(pv));
  const ev = Dev.patchTick(w, 301);
  const hit = ev.find(e => e.type === 'devPatch');
  assert.deepStrictEqual([...hit.ids].sort(), [...pv.ids].sort(), '미리 보기 = 실제 패치');
});

test('v2_risk_table_lists_on_features', () => {
  const w = world();
  owned(w, 'gameSpeed', 'enemyHp', 'godMode');
  MP.toggle(w.mp2, 'master', NOW, w); MP.toggle(w.mp2, 'enemyHp', NOW, w); MP.toggle(w.mp2, 'godMode', NOW, w);
  assert.strictEqual(Dev.riskTable(w), null);
  w.dev.nodes['qa.trycatch'] = 1; w.dev.nodes['qa.throttle'] = 1; w.dev.nodes['qa.stab'] = 1;
  const t = Dev.riskTable(w);
  assert.deepStrictEqual([...t.map(r => r.id)], ['godMode', 'enemyHp']);
  assert.ok(Math.abs(t.reduce((a, r) => a + r.r, 0) - MP.rate(w.mp2, MP.tuneOf(w))) < 1e-9, '합 = 게이지 속도');
});

test('v2_migrate_v1_save_refunds_and_scales', () => {
  const w = world();
  owned(w, 'gameSpeed', 'gold');
  const old = JSON.parse(JSON.stringify(w.dev));
  Object.assign(old, { v: 1, money: 100 });
  delete old.ready; delete old.fresh;
  old.stats = { earned: 5, hand: 30, auto: 20, done: 2, peak: 0 };
  old.nodes = { 'core.laptop': 1, 'spd.clock': 2, 'ana.postit': 3, 'ana.logger': 1, 'ana.m.battle': 2, 'ana.m.chores': 1, 'ana.multi': 1 };
  old.prog = { 'gold:2': 405, 'xp:1': 9999, 'fix:gold': 10 };
  old.slots = [{ p: 'gold' }, { p: null }];
  old.ui = { tab: 'tree', sel: 'ana.m.battle' };
  const raw = JSON.parse(G.Save.serialize(w));
  raw.dev = old;
  const got = G.Save.deserialize(JSON.stringify(raw), NOW);
  assert.ok(got && got.dev, '불러오기 성공');
  const d = got.dev;
  assert.strictEqual(d.v, 2);
  assert.ok(G.Save.validDev(d), '검사 통과');
  assert.strictEqual(d.nodes['ana.m.battle'], undefined);
  assert.strictEqual(d.nodes['ana.postit'], 3, '남은 노드는 그대로');
  const refund = Dev.refundV1('ana.m.battle', 2) + Dev.refundV1('ana.m.chores', 1);
  assert.ok(refund > 0 && Math.abs(d.money - 100 - refund) < 1, '지운 노드 값만큼 돈: ' + d.money);
  const oldNeed = 450 * 1.8;
  assert.ok(Math.abs(d.prog['gold:2'] - (405 / oldNeed) * Dev.needOf('gold', 2)) < 1, '진행은 비율로');
  assert.ok(d.prog['xp:1'] < Dev.needOf('xp', 1), '넘친 진행은 완성 직전까지');
  assert.strictEqual(d.ui.sel, null);
  assert.deepStrictEqual([...d.ready], []);
  assert.strictEqual(d.stats.dev, 50);
});

test('v2_load_never_fails_on_odd_ready_fresh', () => {
  const w = world();
  w.dev.ready = ['gold', 'gold', 'nope', 3];
  w.dev.fresh = 'x';
  const got = G.Save.deserialize(G.Save.serialize(w), NOW);
  assert.deepStrictEqual([...got.dev.ready], ['gold']);
  assert.deepStrictEqual([...got.dev.fresh], []);
  assert.strictEqual(got.dev.nodes['core.laptop'], 1);
});

test('v2_users_rate_matches_econ_tick', () => {
  const w = world();
  owned(w, 'gameSpeed', 'gold');
  w.dev.users = 100;
  const r = Dev.usersRate(w);
  assert.ok(r > 0, String(r));
  const u0 = w.dev.users;
  Dev.econTick(w, 1);
  assert.ok(Math.abs((w.dev.users - u0) - r) / r < 0.02, '1초 증가 ≈ usersRate');
  w.dev.users = Dev.usersTarget(w) + 50;
  assert.ok(Dev.usersRate(w) < 0, '목표 위면 준다');
  assert.strictEqual(Dev.usersRate({}), 0);
});

test('v2_code_effect_helpers', () => {
  const C = G.DevCode;
  assert.ok(C, 'view_code.js loads without DOM');
  const a = C.line('gold', 3), b = C.line('gold', 3);
  assert.strictEqual(a, b, '같은 기능 · 같은 줄이면 같은 코드');
  assert.ok(!/\{[fan]\}/.test(a), a);
  const html = C.html("patch.write(0x4F3A, speed * mul); // note");
  assert.ok(html.includes('c-fn') && html.includes('c-num') && html.includes('c-com'), html);
  assert.ok(!C.html('a<b').includes('<b'), 'escaped');
  assert.strictEqual(C.bar('gold.patch.js', 0.43), '▸ compiling gold.patch.js … [#####-------] 43%');
  assert.strictEqual(C.cps(0, 1), 0, '멈추면 타이핑도 멈춤');
  assert.ok(C.cps(2, 1) > C.cps(1, 1), '개발 속도에 비례');
  // 실제 도구 · 회사 이름이 없는 일반 코드
  for (let k = 0; k < 24; k++) assert.ok(!/cheat\s*engine|wemod|fling|trainer\.com/i.test(C.line('gameSpeed', k)));
  for (const L of ['ko', 'en', 'zh']) for (const k of ['idle', 'run', 'paused', 'ok']) assert.ok(G.LANG[L]['dev.code.' + k], L + k);
});
