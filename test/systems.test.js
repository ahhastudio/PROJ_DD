'use strict';
// 상용 수준 시스템: 선택지 기연 · 전투력 · 오프라인 정산 · 업적/도감 · 튜토리얼 조건
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, mk, P } = require('./helpers');
const G = loadAll();
const { NO, newS } = mk(G);

// ── 선택지 기연 ──
test('at least 10 events have choices; every choice has a text key and a valid shape', () => {
  const ce = G.D.EVENTS.filter(e => e.choices);
  assert.ok(ce.length >= 10);
  for (const e of ce) {
    assert.ok(e.choices.length >= 2 && e.choices.length <= 3, e.id);
    assert.ok(Number.isInteger(e.safe) && e.choices[e.safe], e.id + ' safe');
    for (const c of e.choices) assert.ok(c.key && (c.p == null || (c.p > 0 && c.p <= 1)), e.id);
  }
});
test('a choice event goes to the pending queue instead of resolving', () => {
  const s = newS(); const ev = G.D.EVENTS.find(e => e.choices);
  G.Xiu.applyEvent(s, ev, NO, [], G.rng(1));
  assert.equal(s.pending.length, 1); assert.equal(s.pending[0].id, ev.id);
});
test('resolving a choice applies the win or lose effect and logs a result', () => {
  const s = newS(); s.stones = 1000; const ev = G.D.EVENTS.find(e => e.id === 'ev15');
  G.Xiu.applyEvent(s, ev, NO, [], G.rng(1));
  const r = G.Xiu.resolveChoice(s, 0, 0, NO, { next: () => 0 });   // 0 < p → 성공
  assert.equal(r.win, true); assert.ok(s.stones > 1000); assert.equal(s.pending.length, 0);
  assert.ok(s.log.some(e => e.type === 'choice'));
});
test('pending events auto-resolve with the safe choice after 60 game days; queue max 3', () => {
  const s = newS(); const ev = G.D.EVENTS.find(e => e.choices);
  for (let i = 0; i < 5; i++) G.Xiu.applyEvent(s, ev, NO, [], G.rng(i));
  assert.equal(s.pending.length, 3);
  G.Xiu.tick(s, 61, NO); assert.equal(s.pending.length, 0);
});
test('gamble choice never makes stones negative', () => {
  for (let seed = 0; seed < 50; seed++) {
    const s = newS(); s.stones = 500; const ev = G.D.EVENTS.find(e => e.id === 'ev29');
    G.Xiu.applyEvent(s, ev, NO, [], G.rng(seed)); G.Xiu.resolveChoice(s, 0, 1, NO, G.rng(seed));
    assert.ok(s.stones >= 0);
  }
});
test('effect summary text lists changes', () => {
  G.setLang('ko');
  const t = G.Xiu.effectText({ stones: 1200, injury: 15, herb: 'herb_1000', herbN: 2 });
  assert.ok(t.includes('1200') && t.includes('15') && t.includes('천년 영초'), t);
});

// ── 전투력 ──
test('combat power grows with realm, stage, artifacts and technique', () => {
  const a = newS(); const cp0 = G.Xiu.combatPower(a);
  a.minor = 8; const cp1 = G.Xiu.combatPower(a); assert.ok(cp1 > cp0);
  a.realm = 1; a.minor = 0; const cp2 = G.Xiu.combatPower(a); assert.ok(cp2 > cp1);
  a.artifacts.push('faqi_low'); G.Xiu.equip(a, 'faqi_low'); assert.ok(G.Xiu.combatPower(a) > cp2);
});

// ── 오프라인 정산 ──
test('offline: progresses only if the game was running, capped at 8h, trainer off, returns a summary', () => {
  const w = G.Save.newWorld(3); w.wm = { wins: { xiuxian: { open: true } }, topZ: 1 }; w.tr.on = { master: true };
  const r = G.Offline.apply(w, 20 * 3600 * 1000);
  assert.equal(r.seconds, 8 * 3600); assert.ok(r.after.stage > r.before.stage); assert.ok(w.xiu.day >= 8 * 3600 - 1);
  const w2 = G.Save.newWorld(3); w2.wm = { wins: {}, topZ: 0 };
  assert.equal(G.Offline.apply(w2, 3600 * 1000), null);
  const w3 = G.Save.newWorld(3); w3.wm = { wins: { xiuxian: { open: true } }, topZ: 1 };
  assert.equal(G.Offline.apply(w3, 30 * 1000), null);                 // 1분 미만은 정산 안 함
});

// ── 업적 · 도감 ──
test('legacy cultivation achievements (hidden mode) unlock once, grant MP, and are listed in all languages', () => {
  const w = G.Save.newWorld(1); w.xiu.realm = 1;
  const got = G.Ach.checkXiu(w); assert.ok(got.some(a => a.id === 'realm1'));
  const mp = w.tr.mp; assert.ok(mp > 0); assert.equal(G.Ach.checkXiu(w).length, 0); assert.equal(w.tr.mp, mp);
  for (const l of ['zh', 'ko', 'en']) for (const a of G.Ach.XIU) assert.ok(G.LANG[l][a.key] && G.LANG[l][a.key + '.d'], `${l}:${a.key}`);
  assert.ok(G.Ach.XIU.length >= 20);
  assert.equal(G.Ach.check(w, 1).some(a => a.id === 'realm1'), false);   // 출시판 확인은 수선 업적을 주지 않는다
});
test('codex records items once owned', () => {
  const w = G.Save.newWorld(1); w.xiu.pills.juqi = 1; G.Ach.checkXiu(w);
  assert.equal(G.Codex.seen(w, 'pill', 'juqi'), true); assert.equal(G.Codex.seen(w, 'pill', 'zhujidan'), false);
  w.xiu.pills.juqi = 0; G.Ach.checkXiu(w); assert.equal(G.Codex.seen(w, 'pill', 'juqi'), true);
});

// ── 튜토리얼 조건 ──
test('tutorial advances step by step as conditions are met', () => {
  const w = G.Save.newWorld(1); w.wm = { wins: {}, topZ: 0 }; G.Usb.newGame(w);
  assert.equal(G.Guide.step(w).id, 'plugUsb');   // 책상 장면: 새 게임은 핸드폰이 빠져 있다
  G.Usb.plug(w); G.Flow.firstJob(w); G.Guide.update(w); assert.equal(G.Guide.step(w).id, 'shipPay');   // 첫 작업: 결제 우회가 IDE 칸 1에 저절로 → 배포
  assert.equal(w.dev.slots[0].p, 'payBypass');
  w.mp2.owned.payBypass = 1; G.Guide.update(w); assert.equal(G.Guide.step(w).id, 'openWeb');   // 그다음 작업부터 브라우저(요청 게시판)
  w.wm.wins.browser = { open: true }; G.Guide.update(w); assert.equal(G.Guide.step(w).id, 'buyClock');
  w.dev.nodes['spd.clock'] = 1; G.Guide.update(w); assert.equal(G.Guide.step(w).id, 'assignSpeed');
  w.dev.slots[0].p = 'gameSpeed'; G.Guide.update(w); assert.equal(G.Guide.step(w).id, 'turnOnSpeed');
  w.mp2.on.gameSpeed = true; G.Guide.update(w); assert.equal(G.Guide.step(w).id, 'firstLayer');   // 수선이 안 숨겨진 시험 세계
  w.xiu.minor = 1; G.Guide.update(w); assert.notEqual(G.Guide.step(w).id, 'firstLayer');
  for (const s of G.Guide.STEPS) for (const l of ['zh', 'ko', 'en']) assert.ok(G.LANG[l][s.key], `${l}:${s.key}`);
});
test('tutorial plugUsb: old saves (no usb field) count as connected, a new game waits for the cable', () => {
  const w = G.Save.newWorld(1); w.wm = { wins: {}, topZ: 0 }; G.Guide.update(w);
  assert.notEqual(G.Guide.step(w).id, 'plugUsb');
  const w2 = G.Save.newWorld(1); w2.wm = { wins: {}, topZ: 0 }; G.Usb.newGame(w2); G.Guide.update(w2);
  assert.equal(G.Guide.step(w2).id, 'plugUsb');
});
test('choice result log line renders as text, not an object', () => {
  // view_panel.logText는 화면 모듈이라 여기선 같은 변환 규칙만 확인: sum 객체 → effectText
  const s = mk(G).newS(); s.stones = 1000; const ev = G.D.EVENTS.find(e => e.id === 'ev15');
  G.Xiu.applyEvent(s, ev, NO, [], G.rng(1)); G.Xiu.resolveChoice(s, 0, 0, NO, { next: () => 0 });
  const e = s.log.find(x => x.type === 'choice');
  assert.equal(typeof e.vars.sum, 'object'); assert.ok(!/object Object/.test(G.t(e.key, { sum: G.Xiu.effectText(e.vars.sum) })));
});
test('offline time does not get the blocked-MP bonus', () => {
  const mk1 = () => { const w = G.Save.newWorld(3); w.wm = { wins: { xiuxian: { open: true } }, topZ: 1 }; w.xiu.bottleneck = true; w.xiu.realm = 0; w.xiu.minor = 9; w.xiu.xiuwei = G.Xiu.need(w.xiu); return w; };
  const w = mk1(); const r = G.Offline.apply(w, 3600 * 1000);
  assert.ok(Math.abs(r.mp - G.Xiu.MP_IDLE * (G.Xiu.stage(w.xiu) + 1) * 3600) < 1, String(r.mp));
  assert.equal(G.Xiu.MP_BLOCKED, 3);   // 원래 값으로 돌아왔는지
});
