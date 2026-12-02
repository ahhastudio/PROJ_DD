'use strict';
// 원정 수첩 · 모드 상점 (Stage 3 Task 9)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD;
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const MON = at(2026, 12, 7);   // 월요일
const mk = (now = MON) => {
  const f = Fan.newGame(1, now);
  f.best = '10-5'; Fan.syncUnlocks(f);
  return f;
};
const claimTask = (f, id, now) => {
  const t = [].concat(Fan.TASKS.d, Fan.TASKS.w).find(x => x.id === id);
  Fan.count(f, t.key, t.need, now);
  return Fan.taskClaim(f, id, now);
};

test('journal_data', () => {
  const J = Fan.JOURNAL;
  assert.equal(J.days, 28); assert.equal(J.levels, 30); assert.equal(J.xpPer, 100);
  assert.equal(J.free.length, 30); assert.equal(J.prem.length, 30);
  let dia = 0;
  J.free.forEach((r, i) => { if (r.dia) { assert.equal((i + 1) % 5, 0); assert.equal(r.dia, 30); dia += r.dia; } });
  assert.equal(dia, 180);
  for (const r of J.prem) assert.equal(r.dia, undefined);
  for (const lv of [10, 20, 30]) assert.ok(J.free[lv - 1].flyer > 0);
  for (const r of J.free.concat(J.prem)) for (const k in r) assert.ok(FD.CURRENCIES.includes(k));
  for (const lang of ['ko', 'en', 'zh']) for (const k of ['fan.jn.title', 'fan.mail.journalEnd.t', 'fan.mail.journalEnd.b', 'fan.ms.title']) assert.ok(G.LANG[lang][k], lang + k);
});

test('journal_xp_from_tasks', () => {
  const f = mk();
  Fan.count(f, 'claimSupply', 2, MON);   // 다 했지만 받지 않음
  assert.equal(Fan.journalState(f, MON).xp, 0);
  const r = claimTask(f, 'd_win', MON);
  assert.equal(r.pts, 20);
  assert.equal(f.journal.xp, 20);
  claimTask(f, 'd_quest', MON);
  assert.equal(f.journal.xp, 35);
  assert.equal(Fan.taskClaim(f, 'd_quest', MON), null);   // 두 번 받아도 점수 한 번
  assert.equal(f.journal.xp, 35);
  assert.equal(Fan.journalLevel(f, MON), 0);
});

test('journal_xp_locked_before_unlock', () => {
  const f = Fan.newGame(1, MON);
  assert.ok(!f.unlocked.journal);
  assert.equal(Fan.journalXp(f, 500, MON), 0);
  assert.equal(Fan.journalState(f, MON).xp, 0);
  f.best = '2-1'; Fan.syncUnlocks(f);
  assert.ok(f.unlocked.journal);
  assert.equal(Fan.journalXp(f, 500, MON), 500);
});

test('journal_claim_free_only', () => {
  const f = mk();
  Fan.journalXp(f, 500, MON);
  assert.equal(Fan.journalLevel(f, MON), 5);
  const dia0 = f.cur.dia;
  assert.equal(Fan.journalClaim(f, 6, MON), null);   // 아직 레벨 모자람
  const r = Fan.journalClaim(f, 5, MON);
  assert.ok(r);
  assert.equal(f.cur.dia, dia0 + 30);
  assert.equal(Fan.journalClaim(f, 5, MON), null);   // 두 번 안 됨
  assert.equal(Fan.journalClaim(f, 5, MON, null, 'prem'), null);   // 프리미엄 칸은 닫힘
  assert.equal(f.cur.dia, dia0 + 30);
  assert.equal(f.journal.prem[5], undefined);
  // 모두 받기: 무료 줄만
  const all = Fan.journalClaimAll(f, MON);
  assert.equal(all.count, 4);
  assert.equal(Fan.journalClaimAll(f, MON).count, 0);
  assert.deepEqual(P(f.journal.prem), {});
  // mods 깃발이 열면 프리미엄 칸이 받아진다(트레이너 자리)
  const flag = { mul: () => 1, flag: k => k === 'journalPremium' };
  assert.ok(Fan.journalClaim(f, 5, MON, flag, 'prem'));
  assert.equal(f.journal.prem[5], true);
  const g = mk(); Fan.journalXp(g, 500, MON); g.journal.premium = true;
  assert.ok(Fan.journalClaim(g, 3, MON, null, 'prem'));
});

test('journal_fake_buy_fails', () => {
  const f = mk();
  Fan.journalXp(f, 700, MON);
  const before = JSON.stringify(f);
  const offer = Fan.OFFERS.find(o => o.id === 'journal');
  assert.ok(offer);
  assert.ok(G.LANG.ko['fan.offer.journal'] && G.LANG.en['fan.offer.d.journal']);
  const r = Fan.journalBuy(f);
  assert.equal(r.ok, false);
  assert.ok(r.err);
  // fakePurchase는 오류 문구 돌림용 fakeN만 올린다 — 수첩 · 재화는 그대로
  const a = JSON.parse(before), b = JSON.parse(JSON.stringify(f));
  assert.equal(b.vip.fakeN, a.vip.fakeN + 1);
  b.vip.fakeN = a.vip.fakeN;
  assert.deepEqual(b, a);
  assert.equal(f.journal.premium, false);
});

test('journal_season_roll_mails_unclaimed', () => {
  const f = mk();
  const s0 = Fan.journalSeason(MON);
  assert.equal(typeof s0, 'string');
  Fan.journalXp(f, 1000, MON);   // 레벨 10, 아무것도 안 받음
  assert.equal(f.journal.season, s0);
  Fan.journalClaim(f, 1, MON);
  const mails0 = Fan.mailList(f).length;
  const later = MON + 28 * 86400000;
  assert.ok(Fan.journalSeason(later) > s0);
  assert.equal(Fan.journalSeason(MON + 27 * 86400000 + 0) >= s0, true);
  Fan.journalXp(f, 10, later);   // 시즌이 앞으로 바뀜
  const ml = Fan.mailList(f);
  assert.equal(ml.length, mails0 + 1);
  const m = ml[0];
  assert.equal(m.key, 'journalEnd');
  let exp = {};
  for (let lv = 2; lv <= 10; lv++) for (const k in Fan.JOURNAL.free[lv - 1]) exp[k] = (exp[k] || 0) + Fan.JOURNAL.free[lv - 1][k];
  assert.deepEqual(P(m.rewards), exp);
  assert.equal(f.journal.xp, 10);   // 초기화 뒤 새 시즌 점수
  assert.deepEqual(P(f.journal.free), {});
  assert.equal(f.journal.season, Fan.journalSeason(later));
  // 시계를 되돌리면 그대로
  const snap = JSON.stringify(f);
  Fan.journalXp(f, 0, MON); Fan.journalState(f, MON);
  assert.equal(JSON.stringify(f), snap);
  // 같은 시즌 안에서는 우편이 더 안 간다
  Fan.journalState(f, later + 5 * 86400000);
  assert.equal(Fan.mailList(f).length, mails0 + 1);
  // 받을 게 없던 시즌은 우편 없음
  const g = mk(); Fan.journalState(g, MON);
  const n = Fan.mailList(g).length;
  Fan.journalState(g, later + 86400000 * 30);
  assert.equal(Fan.mailList(g).length, n);
});

test('modeshop_data', () => {
  const M = Fan.MODE_SHOP;
  assert.deepEqual(Object.keys(M), ['delve', 'hunt', 'duel']);
  assert.deepEqual([M.delve.cur, M.hunt.cur, M.duel.cur], ['coin', 'trophy', 'medal']);
  assert.deepEqual(M.delve.items.map(i => [i.id, i.price, i.week]), [['ess1', 150, 4], ['ess2', 250, 3], ['ess3', 400, 2], ['charm', 300, 2], ['badge', 200, 2], ['dust', 100, 5]]);
  assert.deepEqual(M.hunt.items.map(i => [i.id, i.price, i.week]), [['treat', 100, 10], ['egg', 1200, 1], ['stone', 80, 5], ['ess1', 200, 2]]);
  assert.deepEqual(M.duel.items.map(i => [i.id, i.price, i.week]), [['flyer', 400, 2], ['gear', 150, 3], ['treat', 120, 5], ['ess2', 300, 2]]);
  assert.deepEqual(P(M.delve.items[0].give), { ess1: 5 });
  assert.deepEqual(P(M.hunt.items[2].give), { stone: 100 });
  for (const lang of ['ko', 'en', 'zh']) for (const m in M) for (const it of M[m].items) assert.ok(G.LANG[lang]['fan.ms.item.' + it.id], lang + it.id);
});

test('modeshop_weekly_limit', () => {
  const f = mk(); f.cur.coin = 100000;
  for (let i = 0; i < 4; i++) assert.equal(Fan.modeShopBuy(f, 'delve', 'ess1', MON), true);
  const c = f.cur.coin;
  assert.equal(Fan.modeShopBuy(f, 'delve', 'ess1', MON), false);
  assert.equal(f.cur.coin, c);
  assert.equal(f.cur.ess1, 20);
  assert.equal(f.modeShop.bought['delve.ess1'], 4);
  assert.equal(Fan.count && f.total.shopBuy, 4);
  // 같은 주 일요일 밤까지는 그대로, 월요일 0시 뒤 다시
  assert.equal(Fan.modeShopBuy(f, 'delve', 'ess1', at(2026, 12, 13, 23)), false);
  const nextMon = at(2026, 12, 14, 0);
  const l = Fan.modeShopList(f, 'delve', nextMon).find(i => i.id === 'ess1');
  assert.equal(l.left, 4);
  assert.equal(Fan.modeShopBuy(f, 'delve', 'ess1', nextMon), true);
  // 시계가 뒤로 가도 비우지 않는다
  assert.equal(f.modeShop.bought['delve.ess1'], 1);
  Fan.modeShopList(f, 'delve', MON);
  assert.equal(f.modeShop.bought['delve.ess1'], 1);
});

test('modeshop_own_currency', () => {
  const f = mk(); f.cur.medal = 399; f.cur.coin = 99999; f.cur.trophy = 99999; f.cur.gold = 99999; f.cur.dia = 99999;
  const before = JSON.stringify(f.cur);
  assert.equal(Fan.modeShopBuy(f, 'duel', 'flyer', MON), false);
  assert.equal(JSON.stringify(f.cur), before);
  f.cur.medal = 400;
  assert.equal(Fan.modeShopBuy(f, 'duel', 'flyer', MON), true);
  assert.equal(f.cur.medal, 0); assert.equal(f.cur.coin, 99999); assert.equal(f.cur.trophy, 99999); assert.equal(f.cur.dia, 99999);
  assert.equal(Fan.modeShopBuy(f, 'nope', 'flyer', MON), false);
  assert.equal(Fan.modeShopBuy(f, 'duel', 'ess1', MON), false);   // 그 상점에 없는 칸
});

test('modeshop_locked_mode', () => {
  const f = Fan.newGame(1, MON); f.cur.coin = 9999;
  assert.equal(Fan.modeShopBuy(f, 'delve', 'dust', MON), false);
  assert.equal(f.cur.coin, 9999);
  f.unlocked.delve = true;
  assert.equal(Fan.modeShopBuy(f, 'delve', 'dust', MON), true);
  assert.equal(f.cur.dust >= 50, true);
});

test('modeshop_special_items', () => {
  const f = mk(); f.cur.coin = 99999; f.cur.trophy = 99999; f.cur.medal = 99999;
  // 부적
  assert.equal(Fan.modeShopBuy(f, 'delve', 'charm', MON), true);
  assert.equal(f.charms.inv.length, 1);
  // 알: 동반수 하나, 다 가지면 거절하고 재화 그대로
  for (let w = 0; w < 4; w++) assert.equal(Fan.modeShopBuy(f, 'hunt', 'egg', at(2026, 12, 7 + 7 * w)), true);
  assert.equal(Object.keys(f.familiar.own).length, 4);
  const t = f.cur.trophy;
  assert.equal(Fan.modeShopBuy(f, 'hunt', 'egg', at(2026, 12, 7 + 7 * 4)), false);
  assert.equal(f.cur.trophy, t);
  assert.equal(Fan.modeShopList(f, 'hunt', at(2026, 12, 7 + 7 * 4)).find(i => i.id === 'egg').avail, false);
  // 장비: 같은 상태 · 같은 주면 같은 장비(fan.rs 무관)
  const g1 = mk(), g2 = mk(); g1.cur.medal = g2.cur.medal = 9999; g2.rs = 12345;
  Fan.modeShopBuy(g1, 'duel', 'gear', MON); Fan.modeShopBuy(g2, 'duel', 'gear', MON);
  assert.equal(g1.gearInv.length, 1);
  assert.deepEqual(P(g1.gearInv[0]), P(g2.gearInv[0]));
  assert.equal(g1.rs, 1);
});

test('modeshop_no_dia_loop', () => {
  for (const m in Fan.MODE_SHOP) for (const it of Fan.MODE_SHOP[m].items) {
    assert.equal(it.give && it.give.dia, undefined, m + it.id);
    assert.ok(it.price > 0 && Number.isInteger(it.week));
  }
  const f = mk(); f.cur.coin = f.cur.trophy = f.cur.medal = 1e6; f.cur.dia = 0;
  for (let w = 0; w < 5; w++) for (const m in Fan.MODE_SHOP) for (const it of Fan.MODE_SHOP[m].items) for (let i = 0; i < 12; i++) Fan.modeShopBuy(f, m, it.id, at(2026, 12, 7 + 7 * w));
  assert.equal(f.cur.dia, 0);
});

test('save_compat_journal_shop', () => {
  const f = mk();
  const defJ = { season: '', xp: 0, free: {}, prem: {}, premium: false }, defS = { week: '', bought: {} };
  assert.deepEqual(P(Fan.newGame(1, MON).journal), defJ);
  assert.deepEqual(P(Fan.newGame(1, MON).modeShop), defS);
  const old = JSON.parse(JSON.stringify(f)); delete old.journal; delete old.modeShop; old.cur.gold = 4321;
  const xs = G.Xiu.newState(1); xs.xiuwei = 888;
  const ser = fan => G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan });
  const s = G.Save.deserialize(ser(old), MON);
  assert.ok(s);
  assert.deepEqual(P(s.fan.journal), defJ); assert.deepEqual(P(s.fan.modeShop), defS);
  assert.equal(s.fan.cur.gold, 4321); assert.equal(s.xiu.xiuwei, 888);
  const badJ = [{ xp: -1 }, { xp: 1.5 }, { season: 3 }, { free: { 0: true } }, { free: { 31: true } }, { prem: { 2: 'x' } }, { premium: 'y' }, 'x', null];
  for (const bad of badJ) {
    const b = JSON.parse(JSON.stringify(f)); b.journal = (bad && typeof bad === 'object') ? Object.assign({}, defJ, bad) : bad; b.cur.gold = 999;
    const s2 = G.Save.deserialize(ser(b), MON);
    assert.ok(s2, JSON.stringify(bad));
    assert.deepEqual(P(s2.fan.journal), defJ, JSON.stringify(bad));
    assert.equal(s2.fan.cur.gold, 999); assert.equal(s2.xiu.xiuwei, 888);
  }
  const badS = [{ week: 3 }, { bought: { 'delve.ess1': -1 } }, { bought: { 'delve.zzz': 1 } }, { bought: { 'delve.ess1': 99 } }, { bought: [] }, 'x', null];
  for (const bad of badS) {
    const b = JSON.parse(JSON.stringify(f)); b.modeShop = (bad && typeof bad === 'object') ? Object.assign({}, defS, bad) : bad; b.cur.gold = 999;
    const s2 = G.Save.deserialize(ser(b), MON);
    assert.ok(s2, JSON.stringify(bad));
    assert.deepEqual(P(s2.fan.modeShop), defS, JSON.stringify(bad));
    assert.equal(s2.fan.cur.gold, 999);
  }
  const g = JSON.parse(JSON.stringify(f));
  g.journal = { season: '2026-12-01', xp: 1234, free: { 5: true }, prem: {}, premium: false };
  g.modeShop = { week: '2026-12-07', bought: { 'delve.ess1': 2 } };
  const s3 = G.Save.deserialize(ser(g), MON);
  assert.deepEqual(P(s3.fan.journal), g.journal); assert.deepEqual(P(s3.fan.modeShop), g.modeShop);
});

test('modeshop_charm_full_bag_refused', () => {
  const f = mk(); f.cur.coin = 5000;
  for (let i = 0; i < Fan.CHARM.bag; i++) assert.ok(Fan.charmGain(f));
  const before = JSON.stringify(f.cur), inv = f.charms.inv.length;
  assert.equal(Fan.modeShopList(f, 'delve', MON).find(i => i.id === 'charm').avail, false);
  assert.equal(Fan.modeShopBuy(f, 'delve', 'charm', MON), false);
  assert.equal(JSON.stringify(f.cur), before);
  assert.equal(f.charms.inv.length, inv);
  assert.equal(f.modeShop.bought['delve.charm'] || 0, 0);
});
