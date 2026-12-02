'use strict';
// 판타지 게임 시계(fan.clockOff): 배속(gameSpeed)만큼 게임 시각이 실제보다 앞선다. 앞으로만.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, mk } = require('./helpers');
const G = loadAll();
const { MUL } = mk(G);
const NOW = new Date(2026, 11, 2, 12).getTime();
const SL = 250;
const clone = x => JSON.parse(JSON.stringify(x));
const steps = (w, n, t0) => { for (let i = 0; i < n; i++) G.Clock.step(w, SL, t0 + i * SL); };
const noOff = f => { const o = clone(f); delete o.clockOff; return JSON.stringify(o); };
// 판타지 mods를 잠깐 바꿔 끼운다(gameSpeed 기능은 아직 기능표에 없다)
const withMods = (mods, fn) => { const orig = G.Clock.fanMods; G.Clock.fanMods = () => mods; try { return fn(); } finally { G.Clock.fanMods = orig; } };

test('fclock_speed1_identical', () => {
  const a = G.Save.newWorld(7, NOW), b = G.Save.newWorld(7, NOW), c = G.Save.newWorld(7, NOW);
  delete a.fan.clockOff;
  assert.strictEqual(b.fan.clockOff, 0, 'newState에 clockOff:0');
  c.mp2.owned.gameSpeed = 'test'; c.mp2.on.gameSpeed = false;   // 소유 · 꺼짐
  steps(a, 600, NOW); steps(b, 600, NOW); steps(c, 600, NOW);
  assert.strictEqual(noOff(b.fan), noOff(a.fan));
  assert.strictEqual(noOff(c.fan), noOff(a.fan));
  assert.strictEqual(b.fan.clockOff, 0); assert.strictEqual(c.fan.clockOff, 0);
  assert.strictEqual(G.Clock.gameMul(b, NOW), 1);
  assert.strictEqual(G.Clock.fanNow(b, NOW), NOW);
  assert.strictEqual(G.Clock.fanNow({}, NOW), NOW, '판타지 없으면 실제 시각');
});

test('fclock_speed_advances_game_time', () => {
  const w = G.Save.newWorld(7, NOW);
  assert.strictEqual(w.fan.supplyAt, NOW);
  withMods(MUL('gameSpeed', 4), () => {
    assert.strictEqual(G.Clock.gameMul(w, NOW), 4);
    steps(w, 240, NOW);                                   // 실제 60초
  });
  assert.strictEqual(w.fan.clockOff, 180000);
  const T = NOW + 60000;
  assert.strictEqual(G.Fan.gameNow(w.fan, T), T + 180000);
  assert.strictEqual(G.Clock.fanNow(w, T), T + 180000);
  assert.strictEqual(G.Fan.supplyPending(w.fan, G.Clock.fanNow(w, T)).sec, 240);
  // 튕김 멈춤은 실제 시각: 실제 5초 멈춤 = 배속이 켜져 있어도 실제 5초
  w.mp2.haltUntil = T + 5000;
  withMods(MUL('gameSpeed', 4), () => steps(w, 40, T));    // 실제 10초, 앞 5초는 멈춤
  assert.strictEqual(w.mp2.haltUntil, T + 5000, 'haltUntil은 늘지 않는다');
  assert.strictEqual(w.fan.clockOff, 180000 + 3 * 5000, '멈춘 5초 동안은 clockOff 그대로');
});

test('fclock_forward_only', () => {
  const T0 = new Date(2026, 11, 2, 23, 58).getTime();
  const w = G.Save.newWorld(7, T0);
  w.fan.unlocked.quests = true;
  const day0 = G.Fan.dayKey(T0);
  withMods(MUL('gameSpeed', 8), () => steps(w, 240, T0));   // 실제 60초 → 게임 480초 → 다음 날 00:06
  const T1 = T0 + 60000, off = w.fan.clockOff;
  assert.strictEqual(off, 7 * 60000);
  const day1 = G.Fan.dayKey(G.Clock.fanNow(w, T1));
  assert.ok(day1 > day0, '게임 날짜가 넘어갔다');
  assert.strictEqual(G.Fan.dayKey(T1), day0, '실제 날짜는 아직 그대로');
  assert.strictEqual(w.fan.day, day1, 'tick이 게임 시각으로 하루를 굴렸다');
  // 배속 끔: clockOff 그대로, 게임 날짜 뒤로 안 감
  steps(w, 40, T1);
  const T2 = T1 + 10000, fn = G.Clock.fanNow(w, T2);
  assert.strictEqual(w.fan.clockOff, off);
  assert.ok(G.Fan.dayKey(fn) >= day1);
  assert.strictEqual(w.fan.day, day1);
  // 하루 한 번짜리는 두 번째가 실패
  assert.strictEqual(G.Fan.questRoll(w.fan, fn), true);
  assert.strictEqual(G.Fan.questRoll(w.fan, fn), false);
  assert.strictEqual(G.Fan.questRoll(w.fan, T2), false, '실제 시각(어제)으로도 되돌리지 않는다');
  assert.ok(G.Fan.checkinClaim(w.fan, fn));
  assert.strictEqual(G.Fan.checkinClaim(w.fan, fn), null);
  assert.strictEqual(G.Fan.checkinClaim(w.fan, T2), null);
  const p1 = G.Fan.claimSupply(w.fan, fn);
  assert.ok(p1.gold > 0);
  const gold = w.fan.cur.gold;
  const p2 = G.Fan.claimSupply(w.fan, fn);
  assert.strictEqual(p2.gold, 0); assert.strictEqual(w.fan.cur.gold, gold);
  assert.strictEqual(G.Fan.supplyPending(w.fan, T2).sec, 0, '실제 시각은 보급 시각보다 앞이라 0');
});

test('fclock_not_running_no_gain', () => {
  const C = G.Clock;
  withMods(MUL('gameSpeed', 4), () => {
    const w1 = G.Save.newWorld(7, NOW);
    w1.wm = { wins: { xiuxian: { open: true }, fantasy: { open: false } } };
    steps(w1, 40, NOW);
    assert.strictEqual(w1.fan.clockOff, 0, '창 닫힘');
    const w2 = G.Save.newWorld(7, NOW), pu = C.fanPauseUntil;
    C.fanPauseUntil = C.mono() + 1e9;
    try { steps(w2, 40, NOW); } finally { C.fanPauseUntil = pu; }
    assert.strictEqual(w2.fan.clockOff, 0, '화면 멈춤');
    const w3 = G.Save.newWorld(7, NOW);
    w3.mp2.haltUntil = NOW + 60000;
    steps(w3, 40, NOW);
    assert.strictEqual(w3.fan.clockOff, 0, '튕김');
  });
});

test('fclock_catchup_respects_halt', () => {
  const w = G.Save.newWorld(7, NOW);
  steps(w, 4, NOW - 4 * SL);
  w.mp2.haltUntil = NOW + 60000;
  const f0 = JSON.stringify(w.fan);
  G.Clock.catchingUp = true;
  try { withMods(MUL('gameSpeed', 4), () => G.Clock.step(w, 30000, NOW)); } finally { G.Clock.catchingUp = false; }
  assert.strictEqual(w.fan.clockOff, 0);
  assert.strictEqual(JSON.stringify(w.fan), f0);
});

test('save_compat_clockoff', () => {
  const w = G.Save.newWorld(3, NOW); G.Clock.step(w, 20000, NOW);
  const o = JSON.parse(G.Save.serialize(w));
  const base = noOff(G.Save.deserialize(JSON.stringify(o), NOW + 20000).fan);
  const ok = clone(o); ok.fan.clockOff = 12345;
  assert.strictEqual(G.Save.deserialize(JSON.stringify(ok), NOW + 20000).fan.clockOff, 12345, '정상 값은 그대로');
  const miss = clone(o); delete miss.fan.clockOff;
  const m = G.Save.deserialize(JSON.stringify(miss), NOW + 20000);
  assert.strictEqual(m.fan.clockOff, 0); assert.strictEqual(noOff(m.fan), base);
  for (const bad of [-5, 'x']) {
    const b = clone(o); b.fan.clockOff = bad;
    const back = G.Save.deserialize(JSON.stringify(b), NOW + 20000);
    assert.strictEqual(back.fan.clockOff, 0, String(bad)); assert.strictEqual(noOff(back.fan), base, '나머지 fan 그대로');
  }
  // Infinity는 JSON으로 못 실어 나르므로 loadFan · validFan을 직접 본다
  const inf = Object.assign(clone(o.fan), { clockOff: Infinity });
  assert.strictEqual(G.Save.validFan(inf), false);
  const li = G.Save.loadFan(inf, 3, NOW + 20000);
  assert.strictEqual(li.clockOff, 0); assert.strictEqual(noOff(li), base);
  for (const bad of [-5, 'x', NaN]) assert.strictEqual(G.Save.validFan(Object.assign(clone(o.fan), { clockOff: bad })), false);
  const old = clone(o.fan); delete old.clockOff;
  assert.ok(G.Save.validFan(old), '옛 칸(clockOff 없음)도 통과');
});
