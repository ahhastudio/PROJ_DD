'use strict';
// 2단계 화면 ②가 쓰는 작은 규칙 도우미 (Stage 2 Task 8)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD;
const at = (d, h = 0, m = 0) => new Date(2026, 11, d, h, m).getTime();
const NOW = at(2, 12);   // 2026-12-02 수요일

test('fmt_compact', () => {
  const cases = [[0, '0', '0'], [999, '999', '999'], [9999, '9999', '9999'], [15000, '1.5만', '15K'], [15999, '1.5만', '15.9K'],
    [123456, '12.3만', '123K'], [1e6, '100만', '1M'], [123456789, '1.2억', '123M'], [-15000, '-1.5만', '-15K'], [1e13, '10조', '10T']];
  for (const [n, ko, en] of cases) { assert.equal(Fan.fmt(n, 'ko'), ko, 'ko ' + n); assert.equal(Fan.fmt(n, 'en'), en, 'en ' + n); }
  assert.equal(Fan.fmt(15000, 'zh'), '1.5万');
  assert.equal(Fan.fmt(12.9, 'ko'), '12');   // 소수는 내린다
  assert.equal(Fan.fmt(Infinity), '∞');
  // 짧다: 아무리 커도 6글자 안팎
  for (let n = 1; n < 1e15; n *= 7.3) assert.ok(Fan.fmt(n, 'ko').length <= 5 && Fan.fmt(n, 'en').length <= 5, n + ' → ' + Fan.fmt(n, 'en'));
  // 수선의 G.fmt는 그대로
  assert.equal(G.fmt(15000, 'ko'), '1.50만');
});

test('next_speed_cycle', () => {
  const f = Fan.newGame(1, NOW);
  f.auto.speed = 1; assert.equal(Fan.nextSpeed(f), 2);
  f.auto.speed = 2; assert.equal(Fan.nextSpeed(f), 1);   // VIP 혜택이 없으면 3을 건너뛴다
  f.vip.exp = Fan.VIP[4].exp;
  f.auto.speed = 2; assert.equal(Fan.nextSpeed(f), 3);
  f.auto.speed = 3; assert.equal(Fan.nextSpeed(f), 1);
});

test('offer_event_and_was_price', () => {
  assert.equal(Fan.offerEvent({ type: 'fanFallback', from: '1-5', to: '1-4' }), 'lose');
  assert.equal(Fan.offerEvent({ type: 'fanLose', stage: '1-5' }), null);
  const L = FD.stageList(), last1 = L.filter(s => s.ch === 1).pop().id;
  assert.equal(Fan.offerEvent({ type: 'fanClear', stage: last1 }), 'chapter');
  assert.equal(Fan.offerEvent({ type: 'fanClear', stage: '1-1' }), null);
  assert.equal(Fan.offerEvent({ type: 'fanClear', stage: L[L.length - 1].id }), null);   // 마지막은 다음 장이 없다
  for (const o of Fan.OFFERS) {
    const w = Fan.offerWas(o.id);
    assert.ok(w.krw > o.krw && w.krw % 1000 === 900, o.id + ' krw ' + w.krw);
    assert.ok(w.usd > o.usd && Math.round(w.usd * 100) % 100 === 99, o.id + ' usd ' + w.usd);
  }
  assert.equal(Fan.offerWas('nope'), null);
});

test('task_claimable_and_reset', () => {
  const f = Fan.newGame(1, NOW);
  assert.equal(Fan.taskClaimable(f, NOW), 0);
  Fan.count(f, 'win', 10, NOW);
  assert.equal(Fan.taskClaimable(f, NOW, 'd'), 1);
  assert.ok(Fan.taskClaim(f, 'd_win', NOW));   // 20점 → 20점 상자
  assert.equal(Fan.taskClaimable(f, NOW, 'd'), 1);
  assert.equal(Fan.taskChestOpened(f, 'd', 20, NOW), false);
  assert.ok(Fan.taskChest(f, 'd', 20, NOW));
  assert.equal(Fan.taskChestOpened(f, 'd', 20, NOW), true);
  assert.equal(Fan.taskClaimable(f, NOW), 0);
  assert.equal(Fan.taskResetAt('d', NOW), at(3));
  assert.equal(Fan.taskResetAt('w', NOW), at(7));   // 다음 월요일
  assert.equal(Fan.taskResetAt('w', at(7, 0, 1)), at(14));
});

test('ach_checkin_shop_mail_helpers', () => {
  const f = Fan.newGame(1, NOW);
  f.total.recruit = 10;
  assert.equal(Fan.achClaimable(f), 1);
  Fan.achClaim(f, 'recruit1');
  assert.equal(Fan.achClaimable(f), 0);
  // 출석: got · nbGot
  let s = Fan.checkinState(f, NOW);
  assert.deepEqual(P([s.got, s.nbGot]), [0, 0]);
  Fan.checkinClaim(f, NOW);
  s = Fan.checkinState(f, NOW);
  assert.deepEqual(P([s.can, s.got, s.nbGot, s.day]), [false, 1, 1, 1]);
  s = Fan.checkinState(f, at(3, 9));
  assert.deepEqual(P([s.can, s.got, s.day]), [true, 1, 2]);
  // 상점 다음 창
  assert.equal(Fan.shopNextAt(NOW), at(2, 16));
  assert.equal(Fan.shopNextAt(at(2, 23, 59)), at(3, 0));
  // 우편
  const base = Fan.mailPending(f);
  Fan.mailSend(f, { key: 'weekly', vars: { n: 20 }, rewards: { dia: 5 }, now: NOW });
  const plain = Fan.mailSend(f, { key: 'patch', rewards: {}, now: NOW });
  assert.equal(Fan.mailPending(f), base + 1);
  assert.ok(Fan.mailUnread(f) >= 2);
  assert.equal(Fan.mailDeleteRead(f), 0);   // 아직 안 읽음
  Fan.mailRead(f, plain.id);
  assert.equal(Fan.mailDeleteRead(f), 1);
  assert.ok(Fan.MAIL_WARN < Fan.MAIL_CAP);
});
