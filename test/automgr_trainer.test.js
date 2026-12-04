'use strict';
// 2026-12-03 설계서(automgr-trainer-tap): 자동 관리 = ModPal 기능 4개 · 두드려 개발 가속(×2) · 개발 도구 「내 PC」 칩
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, P, ORDER } = require('./helpers');
const G = loadAll();
const Dev = G.Dev, MP = G.MP;
const NOW = new Date(2026, 11, 3, 12).getTime();
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const AUTO = ['autoClaim', 'autoOps', 'autoGrow', 'autoSide'];

// ── 1. 트레이너 기능 4개 ──
test('auto_feats_are_modpal_toggles_in_auto_cat', () => {
  assert.ok(MP.CATS.includes('auto'));
  for (const id of AUTO) {
    const f = MP.feat(id);
    assert.ok(f, id);
    assert.strictEqual(f.kind, 'toggle', id);
    assert.strictEqual(f.cat, 'auto', id);
    assert.ok(Dev.PROJ[id], 'dev project ' + id);
    assert.strictEqual(Dev.PROJ[id].grp, 'auto', id);
    for (const l of ['ko', 'en', 'zh']) for (const k of [f.labelKey, f.descKey, 'mp.cat.auto', 'dev.board.grp.auto']) assert.ok(G.LANG[l][k], l + ' ' + k);
  }
  assert.deepStrictEqual(P(MP.inCat('auto').map(f => f.id)), AUTO);
});

test('auto_feats_spread_by_request_gate', () => {
  // 한꺼번에 오지 않게: 요청(최고 사용자 수) 순서 받기 → 운영 → 성장 → 곁 콘텐츠
  const ask = AUTO.map(id => Dev.PROJ[id].ask);
  for (const a of ask) assert.ok(a > 0, 'ask ' + ask);
  for (let i = 1; i < ask.length; i++) assert.ok(ask[i] > ask[i - 1], 'ask order ' + ask);
  assert.strictEqual(Dev.PROJ.autoOps.gate, 'recruit');
  assert.strictEqual(Dev.PROJ.autoSide.gate, 'spire');
});

test('auto_feat_needs_dev_and_ship', () => {
  const w = G.Save.newWorld(3, NOW);
  assert.strictEqual(MP.owned(w.mp2, 'autoClaim'), false);
  const o = MP.offer(w, 'autoClaim', null);
  assert.strictEqual(o.ok, false);
  assert.strictEqual(o.why.key, 'mp.why.develop');
  w.dev.stats.peak = Dev.PROJ.autoClaim.ask;
  assert.strictEqual(Dev.card(w, 'autoClaim').state, 'open');
  assert.ok(Dev.assign(w, 0, 'autoClaim').ok);
  for (let i = 0; i < 4000 && !w.dev.ready.includes('autoClaim'); i++) Dev.tick(w, 1, NOW + i * 1000, true);
  assert.ok(Dev.ship(w, 'autoClaim', NOW).ok);
  assert.strictEqual(MP.owned(w.mp2, 'autoClaim'), true);
  // 켜면 mods 깃발, 패치로 깨지면 빠진다
  w.mp2.on.master = true;
  MP.toggle(w.mp2, 'autoClaim', NOW, w);
  assert.strictEqual(MP.mods(w.mp2, NOW).flag('autoClaim'), true);
  MP.breakFeat(w.mp2, 'autoClaim');
  assert.strictEqual(MP.mods(w.mp2, NOW).flag('autoClaim'), false);
});

test('fantasy_screen_has_no_auto_manager', () => {
  const html = read('index.html');
  assert.ok(!html.includes('src/fantasy/view_automgr.js'), 'old game screen not loaded');
  assert.ok(!fs.existsSync(path.join(ROOT, 'src/fantasy/view_automgr.js')), 'old game screen removed');
  assert.ok(!/autoMgr/.test(read('src/fantasy/view_adv.js')), 'no adventure card');
  for (const f of fs.readdirSync(path.join(ROOT, 'src/fantasy'))) assert.ok(!/autoMark/.test(read('src/fantasy/' + f)), 'no first-use marks in ' + f);
  // ModPal 쪽 화면 파일은 index.html · 시험 순서 둘 다에
  assert.ok(html.includes('src/modpal/view_auto.js'));
  assert.ok(ORDER.includes('src/modpal/view_auto.js'));
});

// ── 2. 두드려 개발 가속 ──
const devWorld = () => {
  const w = G.Save.newWorld(3, NOW);
  w.dev.stats.peak = 1e9;
  w.dev.nodes['spd.clock'] = 1;
  w.dev.slots[0].p = 'gameSpeed';
  return w;
};
const progOf = w => w.dev.prog['gameSpeed:1'] || 0;

test('tap_doubles_dev_for_3s_no_stacking', () => {
  assert.strictEqual(Dev.TAP_MS, 3000);
  assert.strictEqual(Dev.TAP_MUL, 2);
  const w = devWorld();
  assert.strictEqual(Dev.tapMul(w, NOW), 1);
  assert.ok(Dev.tap(w, NOW));
  assert.strictEqual(Dev.tapMul(w, NOW), 2);
  assert.strictEqual(Dev.tapMul(w, NOW + 2999), 2);
  assert.strictEqual(Dev.tapMul(w, NOW + 3000), 1);
  assert.ok(Dev.tapLeft(w, NOW + 1000) > 1.9 && Dev.tapLeft(w, NOW + 1000) <= 2);
  // 연타해도 ×2를 넘지 않고, 3초가 다시 시작될 뿐
  for (let i = 0; i < 20; i++) Dev.tap(w, NOW + 2000);
  assert.strictEqual(Dev.tapMul(w, NOW + 2000), 2);
  assert.strictEqual(Dev.tapMul(w, NOW + 4999), 2);
  assert.strictEqual(Dev.tapMul(w, NOW + 5000), 1);
  assert.strictEqual(Dev.tap(null, NOW), false);
});

test('tap_speeds_dev_progress_only', () => {
  const a = devWorld(), b = devWorld();
  a.dev.users = b.dev.users = 500;
  Dev.tap(b, NOW);
  Dev.tick(a, 1, NOW + 500, true);
  Dev.tick(b, 1, NOW + 500, true);
  assert.ok(Math.abs(progOf(b) - 2 * progOf(a)) < 1e-9, progOf(a) + ' vs ' + progOf(b));
  assert.strictEqual(b.dev.money, a.dev.money);     // 수입 · 사용자는 그대로
  assert.strictEqual(b.dev.users, a.dev.users);
  assert.strictEqual(b.dev.t.online, a.dev.t.online);
  // 3초가 지나면 ×1
  const p0 = progOf(b), q0 = progOf(a);
  Dev.tick(a, 1, NOW + 4000, true);
  Dev.tick(b, 1, NOW + 4000, true);
  assert.ok(Math.abs((progOf(b) - p0) - (progOf(a) - q0)) < 1e-9);
});

test('tap_not_offline_not_saved_no_run_when_stopped', () => {
  const w = devWorld();
  Dev.tap(w, NOW);
  const s = G.Save.serialize(w);
  assert.ok(!/tap/i.test(JSON.stringify(JSON.parse(s).dev)), 'nothing about taps in the save');
  // 개발이 멈춰 있으면(창 닫힘 · 로거 없음) 두드려도 0
  Dev.tick(w, 1, NOW + 100, false);
  assert.strictEqual(progOf(w), 0);
  // 오프라인 개발은 두드림을 모른다
  const a = devWorld(), b = devWorld();
  a.dev.nodes['ana.intern'] = 1; b.dev.nodes['ana.intern'] = 1;
  Dev.tap(b, NOW);
  Dev.offlineDev(a, 60, NOW);
  Dev.offlineDev(b, 60, NOW);
  assert.strictEqual(progOf(a), progOf(b));
});

test('devbot_never_taps', () => {
  assert.ok(!/Dev\.tap\b/.test(read('tools/devbot.js')));
});

// ── 3. 내 PC 칩 ──
test('spec_chip_text', () => {
  const c = G.Spec.chip(2, false);
  assert.strictEqual(c.stageKey, 'dev.env.' + Dev.ENV_STAGES[2]);
  assert.strictEqual(c.fps, G.Spec.LOOKS[2].label);
  assert.strictEqual(c.cls, 'mid');   // 처음부터 60 FPS(2026-12-04: 낡은 PC도 끊기지 않는다)
  assert.strictEqual(G.Spec.chip(8, false).cls, 'hi');
  assert.strictEqual(G.Spec.chip(99, false).stageKey, 'dev.env.' + Dev.ENV_STAGES[G.Spec.N - 1]);
  assert.strictEqual(G.Spec.chip(3, true).fps, 0);    // 화면 효과 끄기 = FPS 숨김
  for (const l of ['ko', 'en', 'zh']) for (const k of ['dev.chip.pc', 'dev.chip.open', 'dev.tap.hint', 'dev.tap.badge']) assert.ok(G.LANG[l][k], l + ' ' + k);
});
