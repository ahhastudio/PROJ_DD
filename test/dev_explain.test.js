'use strict';
// 노드 설명(explain.js): 「사면 무엇이 달라지나」 — 효과 글 키 · 지금 세계 기준 전 → 후 숫자 · 반짝일 화면 자리
const test = require('node:test'), assert = require('node:assert');
const { load, P, ORDER } = require('./helpers');
const G = load(ORDER.concat(['src/desktop/wm.js', 'src/dev/view_tree.js', 'src/dev/view.js']));
const Dev = G.Dev;
const NOW = new Date(2026, 11, 2, 12).getTime();
const world = () => { const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState(); return w; };
const row = (x, k) => x.live.find(r => r.k === k);
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, msg + ': ' + a + ' vs ' + b);

test('explain_hand_multiplier_shows_dev_speed_and_eta', () => {
  const w = world();
  w.dev.nodes['spd.clock'] = 1;
  w.dev.slots[0].p = 'gameSpeed';
  w.dev.prog['gameSpeed:1'] = 70;
  const x = Dev.explain(w, 'ana.postit');
  assert.strictEqual(x.what.key, 'dev.x.ana.postit');
  assert.strictEqual(x.what.vars.v, 50);
  assert.strictEqual(x.next, 1);
  G.setLang('ko');
  assert.strictEqual(G.DevView.fmt.explain(x).what, '개발 속도 +50%');
  // 손 · 행동 · 벽 줄은 없다: 개발 속도와 남은 시간만
  assert.deepStrictEqual(P(x.live.map(r => r.k)), ['ana', 'eta']);
  const ana = row(x, 'ana');
  close(ana.now, 1, 'ana now'); close(ana.after, 1.5, 'ana after');
  // 남은 200 → 1/초면 200초, 1.5/초면 133초
  const eta = row(x, 'eta');
  close(eta.now, 200, 'eta now'); close(eta.after, 200 / 1.5, 'eta after');
  // 원래 세계는 그대로
  assert.strictEqual(w.dev.nodes['ana.postit'], undefined);
});

test('explain_hand_uses_measured_speed_for_play_share', () => {
  const w = world();
  w.dev.slots[0].p = 'xp';   // 자원 카드: 직접 플레이로만 쌓인다(계산 몫 = 방치 0.05)
  w.dev.prog['xp:1'] = 0;
  assert.deepStrictEqual(P(Dev.explain(w, 'ana.postit').live), [], 'no measured speed: nothing to scale');
  const x = Dev.explain(w, 'ana.postit', 2.05);   // 잰 속도 2.05 = 방치 0.05 + 직접 2
  const ana = row(x, 'ana');
  close(ana.now, 2.05, 'now'); close(ana.after, 0.05 + 2 * 1.5, 'after');
  const eta = row(x, 'eta'), need = Dev.next(w, 'xp').need;
  close(eta.now, need / 2.05, 'eta now'); close(eta.after, need / 3.05, 'eta after');
  // 막힘 감지기: 막힘 행동이 없는 카드면 속도는 그대로
  assert.ok(!row(Dev.explain(w, 'ana.stuck', 2.05), 'ana'));
  w.dev.slots[0].p = 'stageSkip';
  const st = row(Dev.explain(w, 'ana.stuck', 2.05), 'ana');
  close(st.after, 0.05 + 2 * 2, 'wall card doubles play share');
});

test('explain_users_and_price_translate_to_money', () => {
  const w = world();
  G.MP.unlock(w.mp2, 'gameSpeed', 'dev');
  G.MP.unlock(w.mp2, 'gold', 'dev');
  w.dev.users = 500;
  const b = Dev.explain(w, 'us.button');
  assert.strictEqual(b.what.vars.v, 30);
  const t = row(b, 'usersT');
  assert.ok(t.after > t.now && Math.abs(t.after / t.now - 1.3) < 1e-9, 'users target ×1.3');
  assert.ok(!row(b, 'money'), 'users.mul does not change income until users arrive');
  const r = Dev.explain(w, 'us.ramen');
  const m = row(r, 'money');
  close(m.now, 500 * Dev.CFG.price0, 'money now'); close(m.after, 500 * Dev.CFG.price0 * 1.25, 'money after');
  assert.ok(row(r, 'price'));
});

test('explain_offline_queue_slots_and_flags', () => {
  const w = world();
  const v = Dev.explain(w, 'us.vault');
  assert.strictEqual(v.what.vars.v, 30, '30 minutes');
  const o = row(v, 'offH');
  close(o.now, 1, 'off now'); close(o.after, 1.5, 'off after');
  const q = Dev.explain(w, 'ana.queue');
  assert.deepStrictEqual(P(q.live.map(r => [r.k, r.now, r.after])), [['queue', 0, 1]]);
  assert.deepStrictEqual(P(q.ui), ['queue']);
  w.dev.nodes['ana.multi'] = 1;
  const mu = Dev.explain(w, 'ana.multi');
  assert.deepStrictEqual(P(mu.live.map(r => [r.k, r.now, r.after])), [['slots', 2, 4]]);
  assert.strictEqual(mu.what.vars.v, 2); assert.strictEqual(mu.what.vars.n, 4);
  assert.deepStrictEqual(P(mu.ui), ['slots', 'inst']);
  // 로거: 창을 닫았을 때 분석 0 → 방치 × closedMul (방치 배율도 +1이라 ×2)
  const lg = Dev.explain(w, 'ana.logger');
  const c = row(lg, 'closed');
  close(c.now, 0, 'closed now'); close(c.after, Dev.CFG.idleRate * 2 * Dev.CFG.closedMul, 'closed after');
  assert.strictEqual(lg.what.vars.m, Dev.CFG.closedMul);
  // 클럭 조작: 다음 배속 값
  const ck = Dev.explain(w, 'spd.clock');
  assert.strictEqual(ck.what.vars.x, G.MP.feat('gameSpeed').steps[0]);
  assert.deepStrictEqual(P(ck.ui), ['card:gameSpeed']);
});

test('explain_macro_and_need_cut', () => {
  const w = world();
  w.dev.nodes['ana.logger'] = 1;
  w.dev.slots[0].p = 'enemyHp';   // 전투 묶음
  const x = Dev.explain(w, 'ana.m.battle');
  assert.strictEqual(x.what.key, 'dev.x.macro');
  assert.strictEqual(x.what.vars.grp, 'fight');
  assert.ok(x.what.vars.v > 100, 'macro Lv1 speeds the card up a lot: ' + x.what.vars.v);
  const m = row(x, 'ana');
  close(m.after - m.now, (4.5 / 60 * 4 + 2.25 / 60 * 2), 'macro Lv1 rate');
  close(x.what.vars.v, Math.round((4.5 / 60 * 4 + 2.25 / 60 * 2) / (Dev.CFG.idleRate * 2) * 100), 'percent of the card speed');
  assert.deepStrictEqual(P(x.ui), ['slot:fight']);
  const n = Dev.explain(w, 'ana.pattern');
  assert.strictEqual(n.what.vars.v, 11, 'need −10% = speed +11%');
  const r = row(n, 'eta'), need = Dev.needOf('enemyHp', 1), rate = Dev.CFG.idleRate * 2;
  close(r.now, need / rate, 'eta now'); close(r.after, Math.round(need * 0.9) / rate, 'eta after');
});

test('explain_every_node_has_text_and_finite_numbers', () => {
  const w = world();
  G.MP.unlock(w.mp2, 'gameSpeed', 'dev');
  w.dev.users = 100;
  for (const n of Dev.NODES) {
    const x = Dev.explain(w, n.id);
    for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang][x.what.key], lang + ' ' + x.what.key);
    for (const r of x.live) {
      for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang]['dev.live.' + r.k], lang + ' dev.live.' + r.k);
      for (const v of [r.now, r.after]) assert.ok(v == null || isFinite(v), n.id + ' ' + r.k);
    }
    // 화면 글로 바꿔도 깨지지 않는다
    for (const lang of ['ko', 'en']) {
      G.setLang(lang);
      const t = G.DevView.fmt.explain(x);
      assert.ok(t.what && !/\{|undefined|NaN/.test(t.what), lang + ' ' + n.id + ' ' + t.what);
      for (const l of t.live) assert.ok(!/\{|undefined|NaN/.test(l.label + l.now + l.after), lang + ' ' + n.id + ' ' + JSON.stringify(l));
    }
  }
  G.setLang('ko');
});

test('snap_status_numbers', () => {
  const w = world();
  w.dev.users = 200;
  const s = Dev.snap(w);
  assert.deepStrictEqual(Object.keys(s).sort(), ['ana', 'money', 'offH', 'usersT']);
  close(s.money, 200 * Dev.CFG.price0, 'money');
  close(s.offH, Dev.CFG.offlineH, 'offH');
  // 빌드 줄 글: 이름 · 레벨 · 효과
  G.setLang('ko');
  const line = G.DevView.fmt.buildLine('us.ramen', 1, Dev.explain(w, 'us.ramen'));
  assert.ok(line.includes(G.t('dev.n.us.ramen')) && !/\{/.test(line), line);
});

test('status_pops_only_for_changed_numbers', () => {
  G.setLang('ko');
  const F = G.DevView.fmt;
  const a = { ana: 1, money: 0.5, usersT: 400, offH: 1 };
  assert.deepStrictEqual(P(F.pops(a, a)), []);
  const p = F.pops(a, { ana: 1.5, money: 0.5, usersT: 520, offH: 1.5 });
  assert.deepStrictEqual(P(p.map(x => x.k)), ['ana', 'users', 'offline']);
  assert.ok(p[0].txt.includes('1 → 1.5'), p[0].txt);
  assert.ok(p[2].txt.includes('1시간') && p[2].txt.includes('1시간 30분'), p[2].txt);
  // 빌드 줄은 수익 숫자를 먼저 보여 준다
  const w = world();
  w.dev.users = 300;
  const line = F.buildLine('us.ramen', 1, Dev.explain(w, 'us.ramen'));
  assert.ok(line.includes(G.t('dev.live.money')), line);
});
