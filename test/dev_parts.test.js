'use strict';
// 뻥튀기 경제 · PC 부품 구매(2026-12-04 설계서): 큰 부품 = 돈으로 사는 개발 속도 ×10, 본편 플레이어 수 단계(6만 → 1억), 노드 시대 값, 옛 저장(DOM 없음)
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const Dev = G.Dev;
const NOW = new Date(2026, 11, 4, 12).getTime();
const world = () => { const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState(); return w; };
const PART = id => Dev.ENV.findIndex(e => e.id === id);

test('parts_table_order_and_prices', () => {
  assert.deepStrictEqual(Dev.PARTS.map(e => e.id), Dev.ENV_STAGES.slice(1));
  let p = 0;
  for (const e of Dev.PARTS) { assert.ok(e.price > p, 'prices rise ' + e.id); p = e.price; }
  assert.strictEqual(Dev.PART_MUL, 10);
  // 플레이어 수: 출시 6만 → 글로벌 히트 1억, 문턱 · 수 모두 오름차순
  assert.strictEqual(Dev.PB[0].n, 60000);
  assert.strictEqual(Dev.PB[Dev.PB.length - 1].n, 100000000);
  for (let i = 1; i < Dev.PB.length; i++) { assert.ok(Dev.PB[i].at > Dev.PB[i - 1].at); assert.ok(Dev.PB[i].n > Dev.PB[i - 1].n); }
});

test('part_buy_needs_release_money_and_order', () => {
  const w = world();
  let nx = Dev.partNext(w);
  assert.strictEqual(nx.id, 'lcd'); assert.strictEqual(nx.open, false);
  w.dev.money = 1e15;
  assert.strictEqual(Dev.buyPart(w).ok, false, '아직 안 나옴');
  assert.strictEqual(Dev.buyPart(w).why.key, 'dev.why.partSoon');
  // 매출로 LCD가 나오면 살 수 있다(나오기만 해서는 아무것도 바뀌지 않는다) → 사면 개발 속도 ×10
  w.dev.stats.earned = Dev.ENV[PART('lcd')].at;
  const ev = Dev.envTick(w);
  assert.ok(ev.some(e => e.type === 'devPartOpen' && e.id === 'lcd'));
  assert.strictEqual(Dev.devMul(w.dev), 1);
  w.dev.money = Dev.PARTS[0].price - 1;
  assert.strictEqual(Dev.buyPart(w).why.key, 'dev.why.poor');
  w.dev.money = Dev.PARTS[0].price + 5;
  const r = Dev.buyPart(w);
  assert.ok(r.ok); assert.deepStrictEqual({ ...r.ev }, { type: 'devEnv', id: 'lcd', i: 0, big: true, stage: 1 });
  assert.strictEqual(w.dev.money, 5);
  assert.strictEqual(Dev.devMul(w.dev), 10);
  assert.strictEqual(Dev.envStage(w.dev), 1, '화면 단계 = 산 부품');
  assert.strictEqual(Dev.partNext(w).id, 'ram', '다음 것 하나만');
  // 다 나오고 다 사면 null
  w.dev.stats.earned = 1e15; Dev.envTick(w); w.dev.money = 1e15;
  for (let i = 1; i < Dev.PARTS.length; i++) assert.ok(Dev.buyPart(w).ok);
  assert.strictEqual(Dev.partNext(w), null);
  assert.strictEqual(Dev.buyPart(w).ok, false);
  assert.strictEqual(Dev.devMul(w.dev), 1e8);
});

test('part_release_never_slows_and_buy_speeds_up', () => {
  const w = world();
  G.MP.unlock(w.mp2, 'gameSpeed', 'dev');
  w.dev.slots[0].p = 'gold';
  Dev.tick(w, 1, NOW, true);   // 진행이 들어가는 순간 개발량 배율이 고정된다
  const n0 = Dev.next(w, 'gold').need, r0 = Dev.slotRate(w, 0, 'gold'), p0 = w.dev.prog['gold:1'];
  assert.ok(p0 > 0 && w.dev.nlock['gold:1'] > 0);
  // 부품이 나와도(매출이 크게 늘어도) 진행 중 카드 개발량 · 속도 · 진행은 그대로 — 느려지는 것은 없다
  w.dev.stats.earned = Dev.ENV[PART('ram')].at * 10; Dev.envTick(w);
  assert.ok(Dev.partNext(w).open);
  assert.strictEqual(Dev.next(w, 'gold').need, n0);
  assert.strictEqual(Dev.slotRate(w, 0, 'gold'), r0);
  assert.strictEqual(w.dev.prog['gold:1'], p0);
  // 새로 시작하는 카드만 곡선만큼 크다(누적 매출 — 부품과 상관없다)
  assert.ok(Dev.next(w, 'xp').need > Dev.needOf('xp', 1) * 1.5);
  assert.strictEqual(Dev.next(w, 'xp').need, Math.round(Dev.needOf('xp', 1) * Dev.needCurve(w.dev.stats.earned)));
  // 사면 지금 카드부터 바로 ×10 — 남은 시간이 1/10
  const eta0 = Dev.etaOf(w, 'gold');
  w.dev.money = 1e9; assert.ok(Dev.buyPart(w).ok);
  assert.ok(Math.abs(Dev.slotRate(w, 0, 'gold') - r0 * 10) < 1e-9);
  assert.ok(Math.abs(Dev.etaOf(w, 'gold') - eta0 / 10) < 1e-6, '남은 시간 1/10');
  assert.ok(Math.abs(Dev.statsLine(w).dev.speed - Dev.CFG.devRate * Dev.fam(w.dev, 'dev.speed') * 10) < 1e-9, '통계 줄 개발 속도도');
  // 두드리기 ×2와 곱으로 겹친다(tick 진행량)
  const p1 = w.dev.prog['gold:1'];
  Dev.tap(w, NOW); Dev.tick(w, 1, NOW + 100, true);
  assert.ok(Math.abs(w.dev.prog['gold:1'] - p1 - Dev.slotRate(w, 0, 'gold') * 2) < 1e-6, 'tap ×2 × 부품 ×10');
  // 다 되면 고정이 풀린다
  w.dev.prog['gold:1'] = n0 - 1e-6; Dev.tick(w, 1, NOW + 200, true);
  assert.ok(!('gold:1' in w.dev.nlock));
});

test('need_curve_monotone_from_one', () => {
  assert.strictEqual(Dev.needCurve(0), 1);
  let prev = 1;
  for (let e = 1; e < 1e10; e *= 3) { const m = Dev.needCurve(e); assert.ok(m >= prev - 1e-9, 'monotone at ' + e); prev = m; }
  assert.ok(Dev.needCurve(1e12) >= 1e7, '끝에는 수천만 배(개발 속도 수억/초와 짝)');
});

test('player_base_stage_scales_users_and_keeps_usage', () => {
  const w = world();
  for (const id of ['gold', 'xp', 'idle', 'gameSpeed']) { G.MP.unlock(w.mp2, id, 'dev'); w.mp2.caps[id] = 2; }
  const t0 = Dev.usersTarget(w), c0 = Dev.usersCapOf(w);
  assert.strictEqual(Dev.basePlayersOf(w), 60000);
  w.dev.stats.earned = Dev.PB[3].at;
  const ev = Dev.envTick(w);
  assert.deepStrictEqual([...ev.filter(e => e.type === 'devPb').map(e => e.stage)], [1, 2, 3]);
  const k = Dev.PB[3].n / 60000;
  assert.strictEqual(Dev.basePlayersOf(w), Dev.PB[3].n);
  assert.ok(Math.abs(Dev.usersTarget(w) - t0 * k) < 1e-6, '기능당 사용자도 같은 배율');
  assert.ok(Math.abs(Dev.usersCapOf(w) - c0 * k) < 1e-6, '상한도');
  // 사용률 · 사용률 단계 문턱은 비율로 그대로
  w.dev.users = Dev.PB[3].n * 0.3;
  assert.ok(Math.abs(Dev.usage(w) - 0.3) < 1e-9);
  assert.strictEqual(Dev.stageOf(w), 2);
  // 요청 문턱(ask)도 같은 배율 — 화면 글의 수도
  const why = Dev.gated(w, 'huntDmg', 1);
  if (why && why.key === 'dev.gate.ask') assert.strictEqual(why.vars.n, Dev.PROJ.huntDmg.ask * k);
  // 새 플레이어 단계는 「새로운 것」 큰 순간(한 번만), 세 언어 글
  const it = Dev.novOf(w, ev.find(e => e.type === 'devPb'));
  assert.strictEqual(it.kind, 'pb'); assert.strictEqual(it.big, true);
  for (const lang of ['ko', 'en', 'zh']) {
    G.setLang(lang);
    for (let s = 1; s < Dev.PB.length; s++) {
      const t = Dev.novText(w, { kind: 'pb', stage: s, n: Dev.PB[s].n, big: true });
      assert.ok(t.title && t.hint && !/\{|dev\./.test(t.title + t.hint), lang + ' pb' + s);
    }
    const p = Dev.novText(w, { kind: 'part', id: 'gpu' }), b = Dev.novText(w, { kind: 'env', id: 'gpu', big: true });
    assert.ok(p.title && p.hint && b.hint && !/\{|dev\./.test(p.title + p.hint + b.title + b.hint), lang + ' part');
    for (const k2 of ['dev.part.next', 'dev.part.buy', 'dev.part.mul', 'dev.part.soon', 'dev.part.done', 'dev.part.speed', 'dev.why.partSoon']) assert.ok(G.LANG[lang][k2], lang + ' ' + k2);
  }
  G.setLang('ko');
});

test('node_cost_era_inflation', () => {
  const C = Dev.CFG;
  assert.strictEqual(C.nodeInf.length, 8);
  for (let i = 1; i < C.nodeInf.length; i++) assert.ok(C.nodeInf[i] >= C.nodeInf[i - 1]);
  // 작은 곁 노드는 부모 시대, 대장 노드는 제 단계
  assert.strictEqual(Dev.nodeEra('spd.cable'), Dev.nodeEra('spd.smooth'));
  assert.strictEqual(Dev.nodeEra('us.thatapp'), 7);
  assert.strictEqual(Dev.nodeEra('ana.logger'), 0, '첫 자동화는 옛 값');
  const d = Dev.newState();
  assert.strictEqual(Dev.cost(d, 'us.thatapp'), Math.round(420000 * C.nodeInf[7]));
  assert.strictEqual(Dev.cost(d, 'ana.logger'), 30);
});

test('old_save_reached_bigs_count_as_bought', () => {
  const w = world();
  G.MP.unlock(w.mp2, 'gameSpeed', 'dev');
  const o = JSON.parse(G.Save.serialize(w));
  const gpu = PART('gpu');
  o.dev.env = gpu + 1; delete o.dev.parts; delete o.dev.pb; delete o.dev.nlock;
  o.dev.stats.earned = 5000; o.dev.prog = { 'gold:1': 100 };
  const w2 = G.Save.deserialize(JSON.stringify(o), NOW);
  assert.strictEqual(w2.dev.env, gpu + 1);
  assert.strictEqual(w2.dev.parts, 4, '닿은 큰 단계(lcd · ram · cpu · gpu) = 산 것');
  assert.strictEqual(w2.dev.prog['gold:1'], 100, '진행은 그대로');
  assert.strictEqual(w2.dev.nlock['gold:1'], 1, '옛 진행 카드는 배율 1로 고정(막대 비율 그대로)');
  assert.strictEqual(w2.dev.pb, Dev.pbOf(5000));
  // 새 저장은 그대로 오간다
  const w3 = G.Save.deserialize(G.Save.serialize(w2), NOW);
  assert.strictEqual(w3.dev.parts, 4); assert.strictEqual(w3.dev.prog['gold:1'], 100); assert.strictEqual(w3.dev.nlock['gold:1'], 1); assert.strictEqual(w3.dev.pb, w2.dev.pb);
  // 깨진 값: 산 수가 나온 수보다 크면 자른다
  const o2 = JSON.parse(G.Save.serialize(w2)); o2.dev.parts = 8; o2.dev.pb = 'x';
  const w4 = G.Save.deserialize(JSON.stringify(o2), NOW);
  assert.strictEqual(w4.dev.parts, 4); assert.strictEqual(w4.dev.pb, Dev.pbOf(5000));
});

test('fmt_big_units', () => {
  assert.strictEqual(G.fmt(1.5e8, 'ko'), '1.50억');
  assert.strictEqual(G.fmt(3.2e12, 'ko'), '3.20조');
  assert.strictEqual(G.fmt(3.2e12, 'en'), '3.20T');
  assert.strictEqual(G.fmt(4.5e9, 'en'), '4.50B');
  assert.strictEqual(G.fmt(1e8, 'en'), '100M');
  assert.strictEqual(G.fmt(9.9999e11, 'ko'), '9999.90억');
});
