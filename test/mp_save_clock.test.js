'use strict';
const test = require('node:test'), assert = require('node:assert');
const { load, loadAll, P, ORDER } = require('./helpers');
const G = loadAll();
const NOW = new Date(2026, 11, 2, 12).getTime();
const SL = 250;
const clone = x => JSON.parse(JSON.stringify(x));
// 판타지 진행 지문: 저장 칸 + 진행 중 전투의 실시간(전투는 WeakMap에 있어 JSON에 안 나온다)
const sig = (G, w) => { const bt = G.Fan.battle(w.fan); return JSON.stringify([w.fan, bt ? bt.realSec : null]); };
const steps = (G, w, n, t0) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...G.Clock.step(w, SL, t0 + i * SL)); return ev; };
// Fan.tick 부른 횟수 세기
const countTicks = (fn) => { const orig = G.Fan.tick; let n = 0; G.Fan.tick = (...a) => { n++; return orig(...a); }; try { fn(); } finally { G.Fan.tick = orig; } return n; };

test('mp_off_identical', () => {
  const a = G.Save.newWorld(7, NOW), b = G.Save.newWorld(7, NOW), c = G.Save.newWorld(7, NOW);
  delete a.mp2;
  assert.ok(b.mp2 && b.mp2.owned.master);
  for (const f of G.MP.FEATURES) G.MP.unlock(c.mp2, f.id, 'test');
  for (const f of G.MP.FEATURES) if (c.mp2.caps[f.id] != null) while (G.MP.raise(c.mp2, f.id, 'test'));
  assert.ok(G.MP.toggle(c.mp2, 'master', NOW));
  const ea = steps(G, a, 600, NOW), eb = steps(G, b, 600, NOW), ec = steps(G, c, 600, NOW);
  assert.strictEqual(sig(G, b), sig(G, a)); assert.strictEqual(sig(G, c), sig(G, a));
  const fanEv = ev => JSON.stringify(ev.filter(e => !/^(mp|pal|dev)/.test(e.type)));   // 메타(개발 도구) 사건은 판타지 사건이 아니다
  assert.strictEqual(fanEv(eb), fanEv(ea)); assert.strictEqual(fanEv(ec), fanEv(ea));
  // G.MP가 아예 없는 로드에서도 같은 결과
  const NOMP = ORDER.filter(f => !f.startsWith('src/modpal/') && f !== 'src/core/overload.js');
  const G0 = load(NOMP.filter(f => require('fs').existsSync(require('path').join(__dirname, '..', f))));
  assert.strictEqual(G0.MP, undefined);
  const d = G0.Save.newWorld(7, NOW);
  assert.strictEqual(d.mp2, undefined);
  steps(G0, d, 600, NOW);
  assert.strictEqual(sig(G0, d), sig(G, a));
});

test('mp_halt_respected_in_catchup', () => {
  const w = G.Save.newWorld(7, NOW);
  steps(G, w, 4, NOW - 4 * SL);                       // 전투가 시작된 상태로
  w.mp2.haltUntil = NOW + 60000;
  const s0 = sig(G, w);
  G.Clock.catchingUp = true;
  let n;
  try { n = countTicks(() => G.Clock.step(w, 30000, NOW)); } finally { G.Clock.catchingUp = false; }
  assert.strictEqual(n, 0); assert.strictEqual(sig(G, w), s0);
  G.Clock.catchingUp = true;
  try { n = countTicks(() => G.Clock.step(w, 30000, NOW + 30000)); } finally { G.Clock.catchingUp = false; }
  assert.strictEqual(n, 0); assert.strictEqual(sig(G, w), s0);
  n = countTicks(() => G.Clock.step(w, 5000, NOW + 61000));
  assert.ok(n > 0); assert.notStrictEqual(sig(G, w), s0);
});

test('mp_crash_pauses_fan_60s', () => {
  const w = G.Save.newWorld(7, NOW);
  G.MP.unlock(w.mp2, 'godMode', 'test');
  assert.ok(G.MP.toggle(w.mp2, 'master', NOW)); assert.ok(G.MP.toggle(w.mp2, 'godMode', NOW));
  w.mp2.gauge = 99.95;
  const ev1 = G.Clock.step(w, SL, NOW);              // 이 조각에서 튕긴다
  assert.strictEqual(ev1.filter(e => e.type === 'mpCrash').length, 1);
  assert.strictEqual(w.mp2.haltUntil, NOW + 60000);
  assert.strictEqual(w.mp2.on.godMode, false);
  const fan0 = clone(w.fan), s0 = sig(G, w);
  let ev2;
  const n = countTicks(() => { ev2 = G.Clock.step(w, 60000 - SL, NOW + SL); });
  assert.strictEqual(n, 0, '60초 동안 판타지 틱 없음');
  assert.strictEqual(ev2.filter(e => e.type === 'mpCrash').length, 0);
  assert.strictEqual(sig(G, w), s0);
  assert.deepStrictEqual(P(w.fan.cur), P(fan0.cur)); assert.strictEqual(w.fan.best, fan0.best); assert.strictEqual(w.fan.supplyAt, fan0.supplyAt);
  assert.ok(G.MP.owned(w.mp2, 'godMode'), '산 기능은 그대로');
  const m = countTicks(() => G.Clock.step(w, 1000, NOW + 60000));
  assert.ok(m > 0, '60초 뒤 다시 돈다');
});

const savedWorld = () => { const w = G.Save.newWorld(3, NOW); G.Clock.step(w, 20000, NOW); return w; };
const reload = o => G.Save.deserialize(JSON.stringify(o), NOW + 20000);

test('save_compat_mp2_missing', () => {
  const w = savedWorld(), o = JSON.parse(G.Save.serialize(w));
  delete o.mp2;
  const back = reload(o);
  assert.ok(back);
  assert.deepStrictEqual(P(back.mp2), P(G.MP.newState()));
  assert.deepStrictEqual(P(back.xiu), P(o.xiu)); assert.strictEqual(JSON.stringify(back.fan.cur), JSON.stringify(o.fan.cur)); assert.strictEqual(back.fan.best, o.fan.best);
});

test('save_compat_mp2_broken', () => {
  const w = savedWorld(), o0 = JSON.parse(G.Save.serialize(w));
  const fresh = P(G.MP.newState());
  for (const breakIt of [m => { m.gauge = 500; }, m => { m.owned.nope = 'x'; }, m => { m.owned.gold = 'x'; m.caps.gold = 99; },
    m => { m.owned.gold = 'x'; m.values.gold = 7; }, m => { m.owned.vipEdit = 'x'; m.values.vipEdit = 2.5; }, m => { m.on.gold = 'yes'; },
    m => { m.haltUntil = -1; }, m => { m.srcId = 5; }, m => { m.src = 'x'; }, m => { m.owned.gold = 'x'.repeat(17); }]) {
    const o = clone(o0);
    G.MP.unlock(o.mp2, 'xp', 'keep'); breakIt(o.mp2);
    const back = reload(o);
    assert.ok(back, 'save survives');
    assert.deepStrictEqual(P(back.mp2), fresh, String(breakIt));
    assert.deepStrictEqual(P(back.xiu), P(o.xiu)); assert.deepStrictEqual(P(back.tr), P(o.tr));
    assert.strictEqual(JSON.stringify(back.fan.cur), JSON.stringify(o.fan.cur)); assert.strictEqual(back.fan.best, o.fan.best);
  }
  // mp2가 객체가 아니어도
  const o = clone(o0); o.mp2 = 'garbage';
  assert.deepStrictEqual(P(reload(o).mp2), fresh);
});

test('save_compat_mp2_bad_source', () => {
  const w = savedWorld(); w.mp2.src.pal = Object.assign(G.MP.SOURCES.pal.newState(), { init: 1 });   // PAL은 더는 기본 출처가 아니니 칸을 직접 만든다
  G.MP.unlock(w.mp2, 'gold', 'pal'); G.MP.raise(w.mp2, 'gold', 'pal');
  const o = JSON.parse(G.Save.serialize(w));
  assert.ok(o.mp2.src.pal && o.mp2.src.pal.init, 'PAL 칸이 생겨 있다');
  o.mp2.src.pal.pts = 'x';
  o.mp2.src.other = { anything: 1 };
  const back = reload(o);
  assert.deepStrictEqual(P(back.mp2.src.pal), P(G.MP.SOURCES.pal.newState()));
  assert.deepStrictEqual(P(back.mp2.src.other), { anything: 1 });
  assert.deepStrictEqual(P(back.mp2.owned), P(o.mp2.owned)); assert.strictEqual(back.mp2.caps.gold, 1);
});

test('mp_load_normalizes_values', () => {
  const w = savedWorld();
  G.MP.unlock(w.mp2, 'gold', 'pal');
  const o = JSON.parse(G.Save.serialize(w));
  o.mp2.values.gold = 20;            // 상한(단계 0)을 넘는 값 → 상한 값으로
  o.mp2.on.godMode = true;           // 안 가진 기능 켜짐 → 끈다
  o.mp2.on.master = true;
  const back = reload(o);
  assert.strictEqual(back.mp2.values.gold, 1.5);
  assert.ok(!back.mp2.on.godMode); assert.strictEqual(back.mp2.on.master, true);
  assert.strictEqual(G.MP.rate(back.mp2), 0);
});

test('mp_roundtrip', () => {
  const w = savedWorld();
  G.MP.unlock(w.mp2, 'gold', 'pal'); G.MP.raise(w.mp2, 'gold', 'pal'); G.MP.setValue(w.mp2, 'gold', 2);
  G.MP.unlock(w.mp2, 'vipEdit', 'pal'); G.MP.setValue(w.mp2, 'vipEdit', 7);
  G.MP.toggle(w.mp2, 'master', NOW); G.MP.toggle(w.mp2, 'gold', NOW);
  w.mp2.gauge = 33.5; w.mp2.haltUntil = NOW + 5000; w.mp2.crashes = 2; w.mp2.ui.cat = 'res';
  G.MP.devAll = true;
  let back;
  try { back = G.Save.deserialize(G.Save.serialize(w), NOW); } finally { G.MP.devAll = false; }
  assert.deepStrictEqual(P(back.mp2), P(w.mp2));
  assert.deepStrictEqual(Object.keys(P(back.mp2.owned)).sort(), ['gold', 'master', 'vipEdit']);
});

test('mp_absent_keeps_raw_mp2', () => {
  const NOMP = ORDER.filter(f => !f.startsWith('src/modpal/') && f !== 'src/core/overload.js');
  const G0 = load(NOMP.filter(f => require('fs').existsSync(require('path').join(__dirname, '..', f))));
  const w = savedWorld(); G.MP.unlock(w.mp2, 'gold', 'pal');
  const str = G.Save.serialize(w);
  const back = G0.Save.deserialize(str, NOW + 20000);
  assert.ok(back);
  assert.deepStrictEqual(P(back.mp2), P(JSON.parse(str).mp2));
  assert.deepStrictEqual(P(JSON.parse(G0.Save.serialize(back)).mp2), P(JSON.parse(str).mp2));
});

test('mp_halt_never_exceeds_60s_at_any_speed', () => {
  for (const mul of [1, 20, 100]) {
    const w = G.Save.newWorld(7, NOW);
    G.MP.unlock(w.mp2, 'godMode', 'test');
    assert.ok(G.MP.toggle(w.mp2, 'master', NOW)); assert.ok(G.MP.toggle(w.mp2, 'godMode', NOW));
    const rate = G.MP.rate(w.mp2);
    w.mp2.gauge = 100 - rate * 0.25 * Math.floor(mul / 2) - 0.01;   // 호출 중간 조각에서 튕긴다
    G.Clock.TIME_MUL = mul;
    try {
      const realMs = SL, ev = G.Clock.step(w, realMs * mul, NOW);   // 실시간 250ms가 배속으로 부풀려진 한 번의 호출
      assert.strictEqual(ev.filter(e => e.type === 'mpCrash').length, 1);
      const realNow = NOW + realMs;
      assert.ok(w.mp2.haltUntil - realNow <= 60000, 'x' + mul + ' remaining ' + (w.mp2.haltUntil - realNow));
      assert.ok(G.MP.haltLeft(w.mp2, realNow) <= 60);
    } finally { G.Clock.TIME_MUL = 1; }
  }
});
