'use strict';
// 출시판 업적(src/core/ach.js · ach_view.js) — DOM 없음. 조건마다 꾸민 상태로 열리는지, 새 게임엔 아무것도 없는지, Steam API 이름이 겹치지 않는지
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const A = G.Ach, FD = G.FD;
const NOW = new Date(2026, 11, 4, 12).getTime();
const world = () => G.Save.newWorld(1, NOW);
const lastStageOf = ch => { const L = FD.stageList(); let id = null; for (const s of L) if (s.ch === ch) id = s.id; return id; };
const ownAll = (w, cat) => { for (const f of G.MP.FEATURES) if (f.kind !== 'master' && (cat == null || f.cat === cat)) w.mp2.owned[f.id] = 'dev'; };

// id → 그 업적만 열리게 꾸미는 함수
const CRAFT = {
  firstShip: w => { w.dev.stats.done = 1; },
  firstFix: w => { w.dev.stats.fixed = 1; },
  firstCrash: w => { w.mp2.crashes = 1; },
  users1k: w => { w.dev.users = 1000; },
  users10k: w => { w.dev.users = 1e4; },
  users100k: w => { w.dev.users = 1e5; },
  users1m: w => { w.dev.users = 1e6; },
  users10m: w => { w.dev.users = 1e7; },
  users100m: w => { w.dev.users = 99999999.99999842; },   // 봇 끝 값(목표에 점점 다가가기만 한다)
  income100: w => { G.Dev.income = () => 100; },
  income10k: w => { G.Dev.income = () => 1e4; },
  income100k: w => { G.Dev.income = () => 1e5; },
  partFirst: w => { w.dev.parts = 1; },
  partsAll: w => { w.dev.parts = G.Dev.PARTS.length; },
  mpGroup: w => ownAll(w, 'luck'),
  mpAll: w => ownAll(w, null),
  mpEdge: w => { w.mp2.gauge = 95; A.check(w, NOW); w.mp2.gauge = 30; },
  autoAll: w => { w.mp2.on.master = true; for (const id of Object.values(G.FanAuto.FEAT)) { w.mp2.owned[id] = 'dev'; w.mp2.on[id] = true; } },
  fanSSR: w => { const h = FD.HEROES.find(x => x.rarity === 'ssr'); w.fan.heroes[h.id] = Object.assign({}, Object.values(w.fan.heroes)[0]); },
  fanCh5: w => { w.fan.best = lastStageOf(5); },
  fanCh10: w => { w.fan.best = lastStageOf(10); },
  fanCh20: w => { w.fan.best = lastStageOf(20); },
  ending: w => { w.dev.ended = true; },
  payFail5: w => { for (let i = 0; i < 5; i++) G.Fan.fakePurchase(w.fan, 'growth'); },
  offerMute: w => { G.Fan.offerMute(w.fan, 'growth'); },
  usbFirst: w => { G.Usb.newGame(w); G.Usb.plug(w); },
  payBypass: w => { assert.ok(G.Fan.purchase(w.fan, 'growth', { flag: k => k === 'payBypass', mul: () => 1 }, NOW).ok); },
};
// 함께 열리는 게 당연한 것(낮은 문턱 · 상위 조건)
const ALSO = {
  users10k: ['users1k'], users100k: ['users1k', 'users10k'], users1m: ['users1k', 'users10k', 'users100k'],
  users10m: ['users1k', 'users10k', 'users100k', 'users1m'], users100m: ['users1k', 'users10k', 'users100k', 'users1m', 'users10m'],
  income10k: ['income100'], income100k: ['income100', 'income10k'], partsAll: ['partFirst'], mpAll: ['mpGroup'],
  fanCh10: ['fanCh5'], fanCh20: ['fanCh5', 'fanCh10'], autoAll: ['mpGroup'],
};

test('ach_list_shape_and_unique_api_names', () => {
  assert.ok(A.LIST.length >= 20 && A.LIST.length <= 27, 'count ' + A.LIST.length);
  const ids = A.LIST.map(a => a.id), apis = A.LIST.map(a => a.api);
  assert.equal(new Set(ids).size, ids.length, 'ids unique');
  assert.equal(new Set(apis).size, apis.length, 'API names unique');
  for (const a of A.LIST) {
    assert.match(a.api, /^ACH_[A-Z0-9_]+$/, a.api);
    assert.equal(typeof a.hidden, 'boolean');
    assert.equal(A.API[a.api], a.id);
    assert.ok(!A.XIU.some(x => x.id === a.id), 'release id clashes with legacy id: ' + a.id);
  }
  assert.ok(A.LIST.some(a => a.hidden), 'some hidden');
  assert.deepStrictEqual(Object.keys(CRAFT).sort(), P(ids).sort(), 'every achievement has a crafted test');
});

test('ach_lang_text_in_ko_en_zh', () => {
  const keys = ['ach.title', 'ach.count', 'ach.hidden', 'ach.hiddenD', 'ach.toast', 'ach.toastN'];
  for (const a of A.LIST) keys.push(a.key, a.key + '.d');
  for (const l of ['ko', 'en', 'zh']) for (const k of keys) assert.ok(G.LANG[l][k], l + ':' + k);
  for (const k of keys) assert.equal(G.LANG.zh[k], G.LANG.en[k], 'zh copies en: ' + k);
});

test('ach_new_game_unlocks_nothing', () => {
  const w = world();
  assert.deepStrictEqual(P(A.check(w, NOW).map(a => a.id)), []);
  assert.deepStrictEqual(P(A.check(w, NOW + 60000).map(a => a.id)), []);
  assert.equal(A.doneCount(w), 0);
});

for (const id of Object.keys(CRAFT)) {
  test('ach_unlocks_' + id, () => {
    const income = G.Dev.income;
    try {
      const w = world();
      assert.ok(!A.BY[id].test(w, { edge: false }), id + ' must be locked on a new game');
      CRAFT[id](w);
      const got = P(A.check(w, NOW).map(a => a.id));
      assert.ok(got.includes(id), id + ' got ' + got);
      const also = (ALSO[id] || []).concat(['users1m', 'users10m', 'users100m'].includes(id) ? ['income100', 'income10k', 'income100k'] : []);   // 사용자가 많으면 수입(사용자 × 단가)도 따라온다
      const extra = got.filter(x => x !== id && !also.includes(x));
      assert.deepStrictEqual(extra, [], id + ' unlocked extra');
      assert.equal(w.ach[id], NOW);
      assert.equal(A.check(w, NOW + 1000).length, 0, 'only once');
    } finally { G.Dev.income = income; }
  });
}

test('ach_edge_needs_cool_down_without_crash', () => {
  const w = world();
  w.mp2.gauge = 92; A.check(w, NOW);
  w.mp2.crashes = 1; w.mp2.gauge = 0;   // 튕겨서 내려온 것은 아니다
  assert.ok(!A.check(w, NOW).some(a => a.id === 'mpEdge'));
  w.mp2.gauge = 60; A.check(w, NOW);    // 90 아래 · 50 위 — 아직
  w.mp2.gauge = 91; A.check(w, NOW);
  w.mp2.gauge = 60; assert.ok(!A.check(w, NOW).some(a => a.id === 'mpEdge'));
  w.mp2.gauge = 40; assert.ok(A.check(w, NOW).some(a => a.id === 'mpEdge'));
});

test('ach_auto_all_needs_master_and_no_broken', () => {
  const w = world();
  for (const id of Object.values(G.FanAuto.FEAT)) { w.mp2.owned[id] = 'dev'; w.mp2.on[id] = true; }
  assert.ok(!A.BY.autoAll.test(w));
  w.mp2.on.master = true; w.mp2.broken.autoOps = true;
  assert.ok(!A.BY.autoAll.test(w));
  delete w.mp2.broken.autoOps;
  assert.ok(A.BY.autoAll.test(w));
});

test('ach_fix_counter_counts_dev_and_autofix_repairs', () => {
  const w = world();
  w.mp2.owned.gold = 'dev'; G.MP.breakFeat(w.mp2, 'gold');
  w.dev.slots[0].p = 'gold';
  const nx = G.Dev.next(w, 'gold');
  assert.ok(nx.fix);
  w.dev.prog[nx.key] = nx.need - 1e-6;
  G.Dev.tick(w, 1, NOW, true);
  assert.equal(G.MP.isBroken(w.mp2, 'gold'), false);
  assert.equal(w.dev.stats.fixed, 1);
  assert.ok(A.check(w, NOW).some(a => a.id === 'firstFix'));
});

test('ach_old_save_keeps_legacy_and_scores_release', () => {
  const w = world();
  w.ach = { realm1: 3, fail5: 12 };   // 옛 수선 업적(값 = 수선 날짜)
  w.dev.stats.done = 4; w.dev.users = 2000;
  const s = G.Save.serialize(w), back = G.Save.deserialize(s);
  assert.equal(back.ach.realm1, 3);
  const got = P(A.check(back, NOW).map(a => a.id)).sort();
  assert.deepStrictEqual(got, ['firstShip', 'users1k']);
  assert.equal(back.ach.realm1, 3);
  assert.equal(A.xiuDone(back), 2);
  assert.equal(A.doneCount(back), 2);
  const again = G.Save.deserialize(G.Save.serialize(back));
  assert.equal(again.ach.firstShip, NOW);
  assert.equal(A.check(again, NOW).length, 0);
  // 깨진 칸이 있어도 다른 업적 확인은 계속된다
  const bad = world(); bad.dev.stats = null; bad.dev.users = 5000;
  assert.ok(A.check(bad, NOW).some(a => a.id === 'users1k'));
  assert.equal(A.check({}, NOW).length, 0);
});

test('ach_view_rows_veil_hidden_until_done', () => {
  G.setLang('ko');
  const w = world();
  let rows = G.AchView.rows(w);
  assert.equal(rows.length, A.LIST.length);
  const r = rows.find(x => x.id === 'offerMute');
  assert.equal(r.hidden, true); assert.equal(r.done, false);
  assert.equal(r.name, G.t('ach.hidden'));
  G.Fan.offerMute(w.fan, null); A.check(w, NOW);
  rows = G.AchView.rows(w);
  const r2 = rows.find(x => x.id === 'offerMute');
  assert.equal(r2.done, true); assert.equal(r2.name, G.t('ach.r.offerMute')); assert.equal(r2.at, NOW);
  assert.equal(rows.find(x => x.id === 'firstShip').name, G.t('ach.r.firstShip'));   // 숨김 아닌 것은 늘 보인다
  assert.equal(A.steamUnlocked(w).join(), 'ACH_OFFER_MUTE');
});

test('ach_pay_bypass_needs_a_real_bypassed_purchase', () => {
  const w = world();
  for (let i = 0; i < 3; i++) G.Fan.purchase(w.fan, 'growth', { flag: () => false, mul: () => 1 }, NOW);   // 우회 꺼짐 = 농담 오류
  assert.ok(!A.check(w, NOW).some(a => a.id === 'payBypass'));
  assert.equal(A.BY.payBypass.hidden, true);
  assert.equal(A.BY.payBypass.api, 'ACH_PAY_BYPASS');
  assert.ok(G.Fan.purchase(w.fan, 'growth', { flag: k => k === 'payBypass', mul: () => 1 }, NOW).ok);
  assert.ok(A.check(w, NOW).some(a => a.id === 'payBypass'));
});

test('ach_usb_first_only_after_a_real_plug_and_survives_save', () => {
  const old = world();   // 칸 없는 세계(옛 저장 · 봇) = 꽂힘으로 보지만 직접 꽂은 적은 없다
  assert.ok(G.Usb.on(old));
  assert.ok(!A.check(G.Save.deserialize(G.Save.serialize(old)), NOW).some(a => a.id === 'usbFirst'));
  const w = world(); G.Usb.newGame(w);
  assert.ok(!A.BY.usbFirst.test(w));
  G.Usb.plug(w); G.Usb.unplug(w);
  const back = G.Save.deserialize(G.Save.serialize(w));
  assert.equal(G.Usb.on(back), false);
  assert.ok(A.check(back, NOW).some(a => a.id === 'usbFirst'), '뺐다가 불러와도 꽂은 적은 남는다');
});
