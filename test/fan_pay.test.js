'use strict';
// 결제 우회(2026-12-04 설계서): 꺼짐 → 농담 오류 · 켜짐 → 상품 지급 · 패치로 깨짐 → 오류 · 개발 도구 첫 카드 · 배포하면 켜짐 · ₩0 가격 도우미
const test = require('node:test');
const assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, Dev = G.Dev, MP = G.MP;
const NOW = new Date(2026, 11, 2, 12).getTime();
const ON = { mul: () => 1, flag: k => k === 'payBypass' };

test('pay_off_fails', () => {
  const f = Fan.newGame(1, NOW), cur = JSON.stringify(f.cur);
  for (const id of ['monthly', 'limitedHero', 'journal', 'topup']) {
    const r = Fan.purchase(f, id, Fan.NO_MODS, NOW);
    assert.strictEqual(r.ok, false);
    assert.ok(/^fan\.offer\.err\./.test(r.err), r.err);
  }
  assert.strictEqual(JSON.stringify(f.cur), cur, '꺼져 있으면 아무것도 안 준다');
  assert.strictEqual(f.vip.fakeN, 4);
  assert.ok(!f.journal.premium);
  assert.strictEqual(Fan.payOn(Fan.NO_MODS), false);
});

test('pay_on_grants', () => {
  const f = Fan.newGame(1, NOW);
  const dia = f.cur.dia;
  const r = Fan.purchase(f, 'firstx2', ON, NOW);
  assert.ok(r.ok && r.price === 0);
  assert.strictEqual(f.cur.dia, dia + Fan.PAY_GIVE.firstx2.cur.dia);
  // 같은 상품은 다시 뜰 때까지 한 번
  const again = Fan.purchase(f, 'firstx2', ON, NOW);
  assert.strictEqual(again.ok, false);
  assert.strictEqual(again.err, 'fan.pay.have');
  Fan.payReopen(f, 'firstx2');
  assert.ok(Fan.purchase(f, 'firstx2', ON, NOW).ok, '다시 뜨면 다시 산다');
  // 한정 영웅: 아직 없는 SSR 한 명
  const hid = Fan.payHero(f);
  assert.ok(hid && !f.heroes[hid] && G.FD.HERO[hid].rarity === 'ssr');
  const rh = Fan.purchase(f, 'limitedHero', ON, NOW);
  assert.ok(rh.ok && rh.give.hero.id === hid && f.heroes[hid]);
  // 수첩 프리미엄: 줄이 열린다(한 번)
  assert.ok(Fan.purchase(f, 'journal', ON, NOW).ok);
  assert.strictEqual(Fan.journalState(f, NOW).premium, true);
  assert.strictEqual(Fan.purchase(f, 'journal', ON, NOW).err, 'fan.pay.have');
  // 충전: 충전 포인트 → 정석 VIP 등급이 오른다, 하루 한 번
  const lv0 = Fan.vipLevel(f);
  assert.ok(Fan.purchase(f, 'topup', ON, NOW).ok);
  assert.ok(Fan.vipLevel(f) > lv0);
  assert.strictEqual(Fan.purchase(f, 'topup', ON, NOW).err, 'fan.pay.today');
  assert.ok(Fan.purchase(f, 'topup', ON, NOW + 86400000).ok, '다음 날 또');
  // 모든 상품에 내용 · 글이 있다
  for (const o of Fan.OFFERS) {
    assert.ok(Fan.PAY_GIVE[o.id], 'PAY_GIVE ' + o.id);
    for (const l of ['ko', 'en', 'zh']) assert.ok(G.LANG[l]['fan.offer.' + o.id] && G.LANG[l]['fan.offer.d.' + o.id], l + ' ' + o.id);
  }
});

test('pay_offer_trigger_reopens', () => {
  const f = Fan.newGame(1, NOW);
  const id = Fan.offerTrigger(f, 'lose', NOW);
  assert.ok(Fan.purchase(f, id, ON, NOW).ok);
  assert.strictEqual(Fan.purchase(f, id, ON, NOW).ok, false);
  // 같은 상품이 다시 뜰 때까지 사건을 돌린다(하루 3번 상한 → 다음 날)
  let t = NOW, again = null;
  for (let i = 0; i < 20 && again !== id; i++) { t += 86400000 / 3; again = Fan.offerTrigger(f, 'lose', t); }
  assert.strictEqual(again, id);
  assert.ok(Fan.purchase(f, id, ON, t).ok);
});

test('pay_broken_fails', () => {
  const w = G.Save.newWorld(1, NOW), mp = w.mp2;
  MP.unlock(mp, 'payBypass', 'dev');
  assert.ok(Fan.payOn(MP.mods(mp, NOW)), '배포 직후 켜져 있다');
  assert.ok(MP.breakFeat(mp, 'payBypass'));
  const md = MP.mods(mp, NOW);
  assert.strictEqual(Fan.payOn(md), false);
  const r = Fan.purchase(w.fan, 'monthly', md, NOW);
  assert.strictEqual(r.ok, false);
  assert.ok(/^fan\.offer\.err\./.test(r.err));
  // 끄면 실패
  MP.fixFeat(mp, 'payBypass');
  assert.strictEqual(Fan.payOn(MP.mods(mp, NOW)), false, '고치면 꺼진 채로 돌아온다');
  MP.toggle(mp, 'payBypass', NOW, w);
  assert.ok(Fan.payOn(MP.mods(mp, NOW)));
});

test('pay_first_card', () => {
  const ids = Object.keys(Dev.PROJ);
  assert.strictEqual(ids[0], 'payBypass', '게시판 첫 카드');
  assert.strictEqual(ids[1], 'gameSpeed', '배속은 두 번째');
  assert.strictEqual(Dev.PROJ.payBypass.need, MP.feat('payBypass').tier, '묶음 단계 = ModPal tier');
  const w = G.Save.newWorld(1, NOW);
  assert.strictEqual(Dev.card(w, 'payBypass').state, 'open', '처음부터 열려 있다(노드 · 판타지 화면 필요 없음)');
  assert.strictEqual(Dev.card(w, 'gameSpeed').state, 'gated');
  const f = MP.feat('payBypass');
  assert.ok(f.kind === 'toggle' && f.startOn && f.hotkey == null);
  for (const l of ['ko', 'en', 'zh']) for (const k of ['mp.f.payBypass', 'mp.f.payBypass.d', 'dev.board.grp.pay', 'dev.hint.pay', 'guide.assignPay']) assert.ok(G.LANG[l][k], l + ':' + k);
});

test('pay_deploy_turns_on', () => {
  const w = G.Save.newWorld(1, NOW);
  assert.ok(!w.mp2.on.master);
  assert.ok(Dev.assign(w, 0, 'payBypass').ok);
  let t = NOW;
  for (let i = 0; i < 120 && !w.dev.ready.includes('payBypass'); i++) { t += 1000; Dev.tick(w, 1, t, true); }
  assert.ok(w.dev.ready.includes('payBypass'), '짧게 끝난다');
  assert.ok(t - NOW <= 60000, '1분 안: ' + (t - NOW));
  const r = Dev.ship(w, 'payBypass', t);
  assert.ok(r.ok);
  assert.ok(w.mp2.on.payBypass && w.mp2.on.master, '배포하면 켜진 채로(마스터도)');
  assert.ok(Fan.payOn(MP.mods(w.mp2, t)));
  // 첫 실행 흐름(2026-12-04): 결제 우회가 첫 작업 — 배포하면 첫 사용자 · 첫 수입이 생긴다(「배포해서 돈 버는 걸로」)
  for (let i = 0; i < 60; i++) { t += 1000; Dev.tick(w, 1, t, true); }
  assert.ok(w.dev.users > 0 && Dev.income(w) > 0, '첫 사용자 · 첫 수입: ' + w.dev.users + ' · ' + Dev.income(w));
});

test('pay_then_chain', () => {
  // 결제 우회가 끝나 칸이 비면 열린 「게임 배속」이 이어 붙는다
  const w = G.Save.newWorld(1, NOW);
  Dev.buy(w, 'spd.clock');
  Dev.assign(w, 0, 'payBypass');
  let t = NOW;
  for (let i = 0; i < 120 && !w.dev.ready.includes('payBypass'); i++) { t += 1000; Dev.tick(w, 1, t, true); }
  assert.strictEqual(w.dev.slots[0].p, 'gameSpeed');
});

test('pay_price_helper_zero', () => {
  assert.deepStrictEqual(Object.assign({}, Fan.payPrice('monthly', true)), { krw: 0, usd: 0 });
  const o = Fan.OFFERS.find(x => x.id === 'monthly');
  assert.deepStrictEqual(Object.assign({}, Fan.payPrice('monthly', false)), { krw: o.krw, usd: o.usd });
  assert.strictEqual(Fan.payPrice('nope', true), null);
});

test('pay_patch_solo', () => {
  // 결제 우회는 다른 기능 뽑기와 섞이지 않는다: 그것만 가진 세계에서도 패치 미리 보기가 다른 기능을 그대로 고른다
  const mk = withPay => {
    const w = G.Save.newWorld(3, NOW);
    for (const id of ['gold', 'xp', 'idle', 'battleSpeed']) MP.unlock(w.mp2, id, 'dev');
    if (withPay) MP.unlock(w.mp2, 'payBypass', 'dev');
    w.dev.stage = 2; w.dev.patch = { nextAt: 10, n: 0, warned: false }; w.dev.nodes['pt.diff'] = 1;
    return w;
  };
  const a = Dev.patchPreview(mk(false)), b = Dev.patchPreview(mk(true));
  assert.ok(a && a.ids.length);
  assert.deepStrictEqual(b.ids.filter(id => id !== 'payBypass'), a.ids);
});

test('pay_guide_waits_for_offer', () => {
  const w = G.Save.newWorld(1, NOW);
  w.wm = { wins: { fantasy: { open: true } }, topZ: 0 };
  // 첫 실행 흐름(G.Flow): 구매 팝업이 뜨기 전(핸드폰 단계)에는 USB 안내가 숨는다 → 팝업이 뜨면 PC로
  G.Usb.newGame(w); G.Flow.newGame(w);
  assert.strictEqual(G.Guide.update(w).id, 'plugUsb');
  assert.strictEqual(G.Guide.waiting(w), true, '구매 팝업 전에는 숨는다');
  G.Flow.onOffer(w); G.Flow.toPc(w);
  assert.strictEqual(G.Guide.waiting(w), false);
  G.Usb.plug(w); G.Flow.firstJob(w);
  assert.strictEqual(G.Guide.update(w).id, 'shipPay');
  w.mp2.owned.payBypass = 1;
  assert.strictEqual(G.Guide.update(w).id, 'openWeb');
});
