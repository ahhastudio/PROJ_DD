'use strict';
// VIP 표 · 가짜 결제 소품 (Stage 2 Task 6)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan;
const at = (d, h = 0) => new Date(2026, 11, d, h).getTime();
const NOW = at(2, 12);

test('vip_zero_legit', () => {
  const f = Fan.newGame(1, NOW);
  assert.equal(Fan.vipLevel(f), 0);
  const p = Fan.vipPerks(f);
  assert.deepEqual(P({ s: p.supplyH, r: p.rushExtra, x: p.speed3 }), { s: 0, r: 0, x: false });
  assert.equal(Fan.VIP.length, 16);
  for (let i = 1; i < 16; i++) assert.ok(Fan.VIP[i].exp > Fan.VIP[i - 1].exp);
  // 1단계 값 그대로: 상한 12시간 · 긴급 보급 무료 1 + 유료 3
  f.supplyAt = NOW - 30 * 3600 * 1000;
  assert.equal(Fan.supplyPending(f, NOW).sec, 12 * 3600);
  f.unlocked.rush = true;
  const costs = [];
  for (let i = 0; i < 4; i++) { costs.push(Fan.rushCost(f, NOW)); f.daily.rush = i + 1; }
  assert.deepEqual(costs, [0, 50, 80, 100]);
  assert.equal(Fan.rushCost(f, NOW), null);
  // 속도 3은 혜택 없이는 안 된다
  f.auto.speed = 3; assert.equal(Fan.speedMul(f), 2);
  f.auto.speed = 2; assert.equal(Fan.speedMul(f), 2);
  // mods 매개변수는 자리만 있다
  assert.equal(Fan.vipLevel(f, Fan.NO_MODS), 0);
});

test('vip_perks_affect_supply_and_rush', () => {
  const f = Fan.newGame(1, NOW);
  f.vip.exp = Fan.VIP[15].exp;
  assert.equal(Fan.vipLevel(f), 15);
  const p = Fan.vipPerks(f);
  assert.equal(p.supplyH, 12); assert.equal(p.rushExtra, 3); assert.ok(p.speed3);
  f.supplyAt = NOW - 100 * 3600 * 1000;
  assert.equal(Fan.supplyPending(f, NOW).sec, 24 * 3600);
  f.unlocked.rush = true;
  let n = 0;
  while (Fan.rushCost(f, NOW) != null) { f.daily.rush = ++n; assert.ok(n < 20); }
  assert.equal(n, 7);
  f.auto.speed = 3; assert.equal(Fan.speedMul(f), 3);
  // 중간 등급: 경계
  const g = Fan.newGame(1, NOW);
  g.vip.exp = Fan.VIP[1].exp; assert.equal(Fan.vipLevel(g), 1); assert.equal(Fan.vipPerks(g).supplyH, 2);
  g.vip.exp = Fan.VIP[1].exp - 1; assert.equal(Fan.vipLevel(g), 0);
});

test('offer_trigger_limit_and_mute', () => {
  const f = Fan.newGame(1, NOW);
  assert.ok(Fan.OFFERS.length >= 5);
  for (const o of Fan.OFFERS) { assert.ok(o.krw > 0 && o.usd > 0); assert.ok(G.LANG.ko['fan.offer.' + o.id] && G.LANG.en['fan.offer.' + o.id]); }
  const got = [];
  for (let i = 0; i < 5; i++) got.push(Fan.offerTrigger(f, ['lose', 'chapter', 'awakenShort'][i % 3], NOW));
  assert.ok(got.slice(0, 3).every(x => Fan.OFFERS.some(o => o.id === x)));
  assert.deepEqual(got.slice(3), [null, null]);                      // 하루 3번
  assert.equal(Fan.offerTrigger(f, 'lose', at(3, 9)) != null, true);   // 다음 날 다시
  assert.equal(Fan.offerTrigger(f, 'nope', at(3, 9)), null);          // 모르는 사건
  // 상품별 끄기
  const g = Fan.newGame(1, NOW);
  const first = Fan.offerTrigger(g, 'lose', NOW);
  Fan.offerMute(g, first);
  for (let i = 0; i < 2; i++) assert.notEqual(Fan.offerTrigger(g, 'lose', at(4, 9 + i)), first);
  // 전체 끄기
  const h = Fan.newGame(1, NOW);
  Fan.offerMute(h, null);
  assert.equal(h.vip.mute, true);
  assert.equal(Fan.offerTrigger(h, 'lose', NOW), null);
});

test('fake_purchase_always_fails_no_state_change', () => {
  const f = Fan.newGame(1, NOW);
  f.cur.dia = 77; f.cur.gold = 5;
  const curBefore = JSON.stringify(P(f.cur)), expBefore = f.vip.exp;
  const errs = new Set();
  for (let i = 0; i < 12; i++) {
    const r = Fan.fakePurchase(f, Fan.OFFERS[i % Fan.OFFERS.length].id);
    assert.equal(r.ok, false);
    assert.match(r.err, /^fan\.offer\.err\./);
    for (const l of ['ko', 'en', 'zh']) assert.ok(G.LANG[l][r.err], r.err);
    errs.add(r.err);
  }
  assert.ok(errs.size >= 5);
  assert.equal(JSON.stringify(P(f.cur)), curBefore);
  assert.equal(f.vip.exp, expBefore);
  assert.equal(Fan.vipLevel(f), 0);
  assert.equal(Fan.fakePurchase(f, 'zzz').ok, false);
});

test('save_compat_vip', () => {
  const S = G.Save;
  const w = S.newWorld(3, NOW);
  const world = w || { v: S.V };
  // 옛 저장(vip 없음) → 기본값
  const raw = JSON.parse(S.serialize(world));
  delete raw.fan.vip;
  const o = S.deserialize(JSON.stringify(raw), NOW);
  assert.ok(o); assert.equal(o.fan.vip.exp, 0); assert.equal(o.fan.vip.mute, false);
  // 깨진 vip → 판타지 칸만 새로, 수선은 그대로
  const bad = JSON.parse(S.serialize(world));
  bad.fan.vip.exp = 'x'; bad.xiu.xiuwei = 123;
  const o2 = S.deserialize(JSON.stringify(bad), NOW);
  assert.ok(o2); assert.equal(o2.fan.vip.exp, 0); assert.equal(o2.xiu.xiuwei, 123);
  // 정상 값은 유지
  const ok = JSON.parse(S.serialize(world));
  ok.fan.vip.exp = 500; ok.fan.vip.mute = true;
  const o3 = S.deserialize(JSON.stringify(ok), NOW);
  assert.equal(o3.fan.vip.exp, 500); assert.equal(o3.fan.vip.mute, true);
  assert.equal(S.validFan(Object.assign(Fan.newGame(1, NOW), { vip: { exp: -1 } })), false);
});

// ── ModPal 훅 (Task 4) ──
const MM = (flags, muls) => ({ flag: k => !!(flags || {})[k], mul: k => (muls && k in muls ? muls[k] : 1) });

test('vip_edit_level_and_perks', () => {
  const f = Fan.newGame(1, NOW);
  const m = MM({ vipEdit: true }, { vipEditLv: 12 });
  assert.equal(Fan.vipLevel(f, m), 12);
  f.supplyAt = NOW - 100 * 3600 * 1000;
  assert.equal(Fan.supplyPending(f, NOW, m).sec, 24 * 3600);
  f.unlocked.rush = true;
  const n0 = (() => { let n = 0; for (let i = 0; i < 20; i++) { f.daily.rush = i; if (Fan.rushCost(f, NOW, m) == null) break; n++; } return n; })();
  const n1 = (() => { let n = 0; for (let i = 0; i < 20; i++) { f.daily.rush = i; if (Fan.rushCost(f, NOW) == null) break; n++; } return n; })();
  assert.equal(n0, n1 + 3);
  assert.equal(Fan.vipLevel(f, MM({ vipEdit: true }, { vipEditLv: 99 })), 15);
  assert.equal(Fan.vipLevel(f, MM({ vipEdit: true }, { vipEditLv: -3 })), 0);
  assert.equal(Fan.vipLevel(f, MM({ vipEdit: true }, { vipEditLv: 4.6 })), 5);
});

test('vip_edit_no_leak', () => {
  const f = Fan.newGame(1, NOW);
  const m = MM({ vipEdit: true }, { vipEditLv: 12 });
  Fan.vipLevel(f, m); Fan.speedMul(f, m);
  assert.equal(f.vip.exp, 0);
  assert.equal(Fan.vipLevel(f, Fan.NO_MODS), 0);
  f.auto.speed = 3;
  assert.equal(Fan.speedMul(f, m), 3);
  assert.equal(Fan.speedMul(f, Fan.NO_MODS), 2);
  assert.equal(Fan.nextSpeed(f, Fan.NO_MODS), 1);
  assert.equal(f.vip.exp, 0);
});

test('vip_mods_default_same', () => {
  for (const exp of [0, Fan.VIP[4].exp]) {
    const f = Fan.newGame(1, NOW); f.vip.exp = exp; f.auto.speed = 3;
    const lv = exp ? 4 : 0;
    assert.equal(Fan.vipLevel(f), lv);
    assert.equal(Fan.vipLevel(f, Fan.NO_MODS), lv);
    assert.equal(Fan.speedMul(f), exp ? 3 : 2);
    assert.equal(Fan.speedMul(f, Fan.NO_MODS), exp ? 3 : 2);
  }
});

test('claim_supply_uses_vipEdit_and_idleUncap_mods', () => {
  const mk = () => { const f = Fan.newGame(1, NOW); f.supplyAt = NOW - 100 * 3600 * 1000; return f; };
  const base = Fan.claimSupply(mk(), NOW, Fan.NO_MODS).gold;
  const vip = Fan.claimSupply(mk(), NOW, MM({ vipEdit: true }, { vipEditLv: 12 })).gold;
  const unc = Fan.claimSupply(mk(), NOW, MM({ idleUncap: true })).gold;
  assert.ok(vip > base); assert.ok(unc > vip);
  // mods 없이 부르면 이전과 같다
  assert.equal(Fan.claimSupply(mk(), NOW).gold, base);
  // rush는 mods 칸 수를 따른다
  const f = Fan.newGame(1, NOW); f.unlocked.rush = true; Fan.rollDay(f, NOW); f.daily.rush = 4;
  assert.equal(Fan.rushCost(f, NOW), null);
  assert.ok(Fan.rushCost(f, NOW, MM({ vipEdit: true }, { vipEditLv: 12 })) != null);
});

test('show_helpers_whale_and_vip_edited', () => {
  const f = Fan.newGame(1, NOW);
  assert.equal(Fan.whaleOn(MM({ whale: true })), true);
  assert.equal(Fan.whaleOn(MM({})), false);
  assert.equal(Fan.whaleOn(Fan.NO_MODS), false);
  assert.equal(Fan.whaleOn(undefined), false);
  assert.equal(Fan.vipEdited(f, MM({ vipEdit: true }, { vipEditLv: 9 })), true);
  assert.equal(Fan.vipEdited(f, MM({ vipEdit: true }, { vipEditLv: 0 })), false);   // 정석 등급과 같으면 수정 표시 없음
  assert.equal(Fan.vipEdited(f, MM({}, { vipEditLv: 9 })), false);
  assert.equal(Fan.vipEdited(f, Fan.NO_MODS), false);
  // whale은 규칙에 닿지 않는다
  const before = JSON.stringify(f);
  assert.equal(Fan.vipLevel(f, MM({ whale: true })), 0);
  assert.equal(JSON.stringify(f), before);
});
