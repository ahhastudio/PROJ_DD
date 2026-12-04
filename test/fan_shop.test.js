'use strict';
// 상점 · 우편 (Stage 2 Task 5)
const test = require('node:test');
const assert = require('node:assert');
const BT = require('./banned_terms');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD;
const at = (d, h = 0, m = 0) => new Date(2026, 11, d, h, m).getTime();
const NOW = at(2, 12);
const names = l => l.map(x => x.id).join(',');

test('shop_rotates_8h', () => {
  const f = Fan.newGame(7, NOW);
  const a = Fan.shopList(f, at(2, 8, 0));
  assert.equal(a.length, 8);
  assert.equal(names(Fan.shopList(f, at(2, 15, 59))), names(a));   // 같은 창
  const b = Fan.shopList(f, at(2, 16, 0));
  assert.notEqual(JSON.stringify(P(b)), JSON.stringify(P(a)));   // 창이 바뀌면 새로
  // 같은 시드 · 같은 창이면 같은 결과, fan.rs와 무관
  const g = Fan.newGame(7, NOW); g.rs = 12345;
  assert.equal(JSON.stringify(P(Fan.shopList(g, at(2, 8, 0)))), JSON.stringify(P(a)));
  // 가격은 골드 또는 다이아 하나
  for (const s of a) { const k = Object.keys(s.price); assert.equal(k.length, 1); assert.ok(k[0] === 'gold' || k[0] === 'dia'); }
  assert.ok(a.some(s => s.gear) && a.some(s => s.give && s.give.flyer));
});

test('shop_buy_once', () => {
  const f = Fan.newGame(1, NOW);
  f.cur.gold = 1e6; f.cur.dia = 1e4;
  const l = Fan.shopList(f, NOW);
  const gi = l.findIndex(s => s.gear), n0 = f.gearInv.length;
  const r = Fan.shopBuy(f, gi, NOW);
  assert.ok(r);
  assert.equal(f.gearInv.length, n0 + 1);
  assert.equal(f.gearInv[n0].uid, f.nextUid);
  assert.equal(Fan.shopBuy(f, gi, NOW), null);   // 같은 칸 두 번 안 됨
  assert.equal(f.total.shopBuy, 1);
  assert.ok(Fan.shopList(f, NOW)[gi].bought);
  // 돈이 모자라면 실패하고 안 줄어든다
  const h = Fan.newGame(1, NOW);
  assert.equal(Fan.shopBuy(h, 0, NOW), null);
  assert.equal(Fan.shopBuy(h, 9, NOW), null);
  assert.equal(Fan.shopBuy(h, -1, NOW), null);
  // 새 창이면 다시 살 수 있다
  assert.ok(Fan.shopBuy(f, gi, at(2, 16)));
  // 값을 치르고 물건을 받는다
  const k = Fan.newGame(1, NOW); k.cur.gold = 1e6; k.cur.dia = 1e4;
  const it = Fan.shopList(k, NOW).find(s => s.give && s.price.gold);
  const before = Object.assign({}, k.cur);
  Fan.shopBuy(k, it.slot, NOW);
  for (const c in it.give) assert.equal(k.cur[c], before[c] + it.give[c] - (it.price[c] || 0));
  assert.equal(k.cur.gold, before.gold - it.price.gold);
});

test('shop_refresh_free_then_dia', () => {
  const f = Fan.newGame(3, NOW);
  f.cur.dia = 1000;
  const l0 = JSON.stringify(P(Fan.shopList(f, NOW)));
  const r1 = Fan.shopRefresh(f, NOW);
  assert.ok(r1 && r1.free && f.cur.dia === 1000);
  assert.notEqual(JSON.stringify(P(Fan.shopList(f, NOW))), l0);
  const r2 = Fan.shopRefresh(f, NOW);
  assert.ok(r2 && !r2.free && r2.cost > 0);
  assert.equal(f.cur.dia, 1000 - r2.cost);
  const r3 = Fan.shopRefresh(f, NOW);
  assert.ok(r3.cost > r2.cost);   // 오를수록 비싸다
  f.cur.dia = 0;
  assert.equal(Fan.shopRefresh(f, NOW), null);
  // 새로 고치면 산 칸 표시가 풀린다
  f.cur.gold = 1e6; f.cur.dia = 1e4;
  Fan.shopBuy(f, 0, NOW); Fan.shopRefresh(f, NOW);
  assert.ok(!Fan.shopList(f, NOW)[0].bought);
  // 다음 날 무료 1회가 돌아온다 (시계가 뒤로 가도 되돌아가지 않는다)
  const d = f.cur.dia;
  assert.ok(Fan.shopRefresh(f, at(3, 1)).free && f.cur.dia === d);
  assert.ok(!Fan.shopRefresh(f, at(2, 20)).free);
});

test('shop_clock_back_keeps_window', () => {
  const f = Fan.newGame(3, NOW);
  f.cur.gold = 1e6; f.cur.dia = 1e4;
  Fan.shopList(f, at(2, 17));
  Fan.shopBuy(f, 0, at(2, 17));
  assert.ok(Fan.shopList(f, at(2, 9))[0].bought);   // 앞선 창이 남아 있다
});

test('mail_claim_once', () => {
  const f = Fan.newGame(1, NOW);
  const m = Fan.mailSend(f, { key: 'welcome', vars: { n: 1 }, rewards: { dia: 30, gold: 500 }, now: NOW });
  const g0 = f.cur.gold, d0 = f.cur.dia;
  const r = Fan.mailClaim(f, m.id);
  assert.deepEqual(P(r.rewards), { dia: 30, gold: 500 });
  assert.equal(f.cur.dia, d0 + 30); assert.equal(f.cur.gold, g0 + 500);
  assert.equal(Fan.mailClaim(f, m.id), null);
  assert.equal(f.cur.dia, d0 + 30);
  const mm = Fan.mailList(f).find(x => x.id === m.id);
  assert.ok(mm.read && mm.claimed);
  assert.equal(Fan.mailClaim(f, 99999), null);
  // 삭제: 읽고 받은 것만
  const u = Fan.mailSend(f, { key: 'maint', rewards: { dia: 5 }, now: NOW });
  assert.equal(Fan.mailDelete(f, u.id), false);
  const n = Fan.mailSend(f, { key: 'maint', now: NOW });   // 보상 없는 우편
  assert.equal(Fan.mailDelete(f, n.id), false);   // 안 읽음
  Fan.mailRead(f, n.id);
  assert.equal(Fan.mailDelete(f, n.id), true);
  assert.equal(Fan.mailDelete(f, m.id), true);
});

test('mail_claim_all', () => {
  const f = Fan.newGame(1, NOW);
  const base = Fan.mailList(f).length;
  Fan.mailSend(f, { key: 'a', rewards: { dia: 10 }, now: NOW });
  Fan.mailSend(f, { key: 'b', rewards: { gold: 100, dia: 5 }, now: NOW });
  const plain = Fan.mailSend(f, { key: 'c', now: NOW });
  const d0 = f.cur.dia;
  const r = Fan.mailClaimAll(f);
  assert.equal(r.count >= 3, true);   // 환영 우편 포함
  assert.equal(f.cur.dia - d0, 15 + (r.rewards.dia - 15));
  assert.ok(Fan.mailList(f).every(m => !Object.keys(m.rewards).length || m.claimed));
  assert.ok(!Fan.mailList(f).find(m => m.id === plain.id).read);   // 보상 없는 우편은 안 건드린다
  assert.equal(Fan.mailClaimAll(f).count, 0);
});

test('mail_cap_100', () => {
  const f = Fan.newGame(1, NOW);
  f.mail.list = []; 
  const first = Fan.mailSend(f, { key: 'x', rewards: { gold: 1 }, now: NOW });
  Fan.mailClaim(f, first.id);
  for (let i = 0; i < 150; i++) Fan.mailSend(f, { key: 'y', rewards: i % 2 ? { gold: 1 } : null, now: NOW + i });
  assert.equal(f.mail.list.length, 100);
  assert.ok(!f.mail.list.some(m => m.id === first.id));   // 받은 오래된 것부터 지운다
  // 안 받은 보상 우편은 되도록 남는다
  const unclaimed = f.mail.list.filter(m => Object.keys(m.rewards).length && !m.claimed).length;
  assert.ok(unclaimed >= 50);
  // 모두 안 받은 보상이어도 100을 넘지 않고, 밀려난 보상은 지급된다
  const h = Fan.newGame(1, NOW); h.mail.list = [];
  for (let i = 0; i < 100; i++) Fan.mailSend(h, { key: 'z', rewards: { gold: 10 }, now: NOW });
  const g0 = h.cur.gold;
  Fan.mailSend(h, { key: 'z', rewards: { gold: 10 }, now: NOW });
  assert.equal(h.mail.list.length, 100);
  assert.equal(h.cur.gold, g0 + 10);
});

test('welcome_mail_on_new_game', () => {
  const f = Fan.newGame(1, NOW);
  const l = Fan.mailList(f);
  assert.equal(l.length, 1);
  assert.equal(l[0].key, 'welcome');
  assert.ok(Object.keys(l[0].rewards).length > 0);
  assert.ok(!l[0].read && !l[0].claimed);
  assert.equal(l[0].at, NOW);
});

test('fake_notice_at_5_1_once', () => {
  const f = Fan.newGame(1, NOW);
  const i51 = FD.stageIndex('5-1'), L = FD.stageList();
  const kinds = () => Fan.mailList(f).filter(m => m.key === 'maint').length;
  for (let i = 0; i < i51; i++) Fan.clearStage(f, L[i].id, NOW);
  assert.equal(kinds(), 0);
  Fan.clearStage(f, '5-1', NOW);
  assert.equal(kinds(), 1);
  Fan.clearStage(f, '5-1', NOW);   // 이미 깬 곳
  Fan.clearStage(f, L[i51 + 1].id, NOW);
  assert.equal(kinds(), 1);
  const m = Fan.mailList(f).find(x => x.key === 'maint');
  assert.ok(Object.keys(m.rewards).length > 0);
});

test('mail_texts_ko_en_zh', () => {
  const keys = ['fan.shop.title', 'fan.mail.title'];
  for (const n of Fan.NOTICES) keys.push('fan.mail.' + n.key + '.t', 'fan.mail.' + n.key + '.b');
  for (const id of Fan.SHOP.kinds) keys.push('fan.shop.' + id);
  for (const lang of ['ko', 'en', 'zh']) assert.deepEqual(keys.filter(k => !G.LANG[lang][k]), [], lang);
  // 금지어는 해시로만(test/banned_terms.js) — 다른 게임 고유 용어 11개 + 'idle'
  const bad = ['3.528d829bd4dd5110', '6.e3677635d58ff95e', '6.34a7065a2e12eb81', '7.0f9d030be8b90597', '7.60a0f78b507f6249', '9.d9e15dc426dd9979',
    '6.721152d9d7ea07f8', '11.1a4fd7346a750f02', '8.cfee7c93184525ae', '9.0cbb043abe19b54d', '8.4b20b1dbf49b1077', '4.4fb62348858c2f6f'];
  for (const k of keys) assert.deepStrictEqual(BT.findSub(G.LANG.en[k], bad), [], k);
});

test('save_compat_shop_mail', () => {
  const fan = Fan.newGame(1, NOW);
  fan.cur.dia = 1000;
  Fan.shopList(fan, NOW); Fan.shopBuy(fan, 0, NOW);
  assert.ok(fan.shop && fan.mail);
  const xs = G.Xiu.newState(1);
  const ser = x => G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: x });
  const old = JSON.parse(JSON.stringify(fan));
  delete old.shop; delete old.mail; old.best = '1-3';
  const s = G.Save.deserialize(ser(old), NOW);
  assert.equal(s.fan.best, '1-3');
  assert.deepEqual(P(s.fan.mail.list), []); assert.equal(s.fan.mail.nextId, 1);
  assert.equal(s.fan.shop.win, '');
  // 정상 저장은 그대로
  const ok = G.Save.deserialize(ser(JSON.parse(JSON.stringify(fan))), NOW);
  assert.equal(ok.fan.mail.list.length, 1);
  assert.equal(ok.fan.shop.bought[0], true);
  // 깨진 새 칸은 판타지만 새로 (xiuxian은 그대로)
  const bads = [f => { f.mail.list = [{ id: 'x' }]; }, f => { f.mail.nextId = 0; }, f => { f.shop.bought = { 0: 5 }; }, f => { f.shop.rerolls = -1; },
    f => { f.mail.list[0].rewards = { gold: -5 }; }, f => { f.mail.list[0].claimed = 'yes'; }, f => { f.shop.ch = 0; }];
  for (const mut of bads) {
    const b = JSON.parse(JSON.stringify(fan)); b.best = '1-3'; mut(b);
    const w = G.Save.deserialize(ser(b), NOW);
    assert.ok(w, 'xiu 유지'); assert.equal(w.xiu.xiuwei, xs.xiuwei);
    assert.equal(w.fan.best, '0-0');
  }
});

test('rollDay_forward_only', () => {
  const f = Fan.newGame(1, at(5, 12));
  Fan.rollDay(f, at(5, 12));
  f.daily.rush = 2;
  assert.equal(Fan.rollDay(f, at(4, 23)), false);   // 시계가 뒤로
  assert.equal(f.daily.rush, 2);
  assert.equal(Fan.rollDay(f, at(5, 13)), false);
  assert.equal(f.daily.rush, 2);
  assert.equal(Fan.rollDay(f, at(6, 0, 1)), true);
  assert.deepEqual(P(f.daily), {});
  // 옛 저장(day가 숫자 0)에서도 처음 한 번은 구른다
  const g = Fan.newGame(1, NOW); g.day = 0; g.daily.rush = 1;
  assert.equal(Fan.rollDay(g, NOW), true);
});

test('shop_flyer_priced_near_recruit', () => {
  const f = Fan.newGame(2, NOW);
  for (let w = 0; w < 30; w++) {
    const l = Fan.shopList(f, at(2 + Math.floor(w / 3), (w % 3) * 8));
    const fl = l.filter(s => s.give && s.give.flyer);
    assert.equal(fl.length, 1);
    assert.ok(fl[0].price.dia / fl[0].give.flyer >= 0.85 * Fan.RECRUIT.dia);
  }
  // 새로고침으로도 전단이 싸지지 않는다
  f.cur.dia = 1e5;
  for (let i = 0; i < 20; i++) {
    Fan.shopRefresh(f, NOW);
    for (const s of Fan.shopList(f, NOW)) if (s.give && s.give.flyer) assert.ok(s.price.dia / s.give.flyer >= 0.85 * Fan.RECRUIT.dia);
  }
});

test('weekly_chest_by_mail', () => {
  const f = Fan.newGame(1, NOW);
  const wt = Fan.TASKS.w[0];
  Fan.count(f, wt.key, wt.need, NOW); Fan.taskClaim(f, wt.id, NOW);
  const g0 = f.cur.gold, n0 = Fan.mailList(f).length;
  const r = Fan.taskChest(f, 'w', 20, NOW);
  assert.ok(r && r.mailed);
  assert.equal(f.cur.gold, g0);   // 바로 지급 안 함
  const m = Fan.mailList(f)[0];
  assert.equal(Fan.mailList(f).length, n0 + 1);
  assert.equal(m.key, 'weekly');
  assert.deepEqual(P(m.rewards), P(r.rewards));
  assert.ok(Fan.mailClaim(f, m.id));
  assert.equal(f.cur.gold, g0 + r.rewards.gold);
  // 일일 상자는 바로
  const d = Fan.newGame(1, NOW), dt = Fan.TASKS.d[1];
  Fan.count(d, dt.key, dt.need, NOW); Fan.taskClaim(d, dt.id, NOW);
  const gd = d.cur.gold, md = Fan.mailList(d).length;
  assert.ok(Fan.taskChest(d, 'd', 20, NOW));
  assert.equal(d.cur.gold, gd + 3000); assert.equal(Fan.mailList(d).length, md);
});

test('shop_slots_cached', () => {
  const f = Fan.newGame(1, NOW);
  assert.strictEqual(Fan.shopList(f, NOW)[4].gear.q, Fan.shopList(f, NOW)[4].gear.q);
  const a = Fan.shopList(f, NOW);
  Fan.shopRefresh(f, NOW);
  assert.notEqual(JSON.stringify(P(Fan.shopList(f, NOW))), JSON.stringify(P(a)));
});
