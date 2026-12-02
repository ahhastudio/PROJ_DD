'use strict';
// ModPal 최종 리뷰 수정 — I1 켤 때 덩어리 · I2 건너뛰기 사건 · 출처 tick 격리
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, MP = G.MP, NOW = new Date(2026, 11, 2, 12).getTime();
const own = (mp, ...ids) => { for (const id of ids) { mp.owned[id] = 'base'; const f = MP.feat(id); if (f.steps) mp.caps[id] = f.steps.length - 1; } return mp; };

test('mp_flick_charges_lump', () => {
  const mp = own(MP.newState(), 'idleUncap', 'gold'); mp.on.master = true;
  const f = MP.feat('idleUncap'), lump = f.risk * MP.CFG.lumpSec;
  assert.ok(MP.CFG.lumpSec > 0);
  assert.ok(MP.toggle(mp, 'idleUncap', 0));
  assert.ok(Math.abs(mp.gauge - lump) < 1e-9, 'one lump on switching on');
  assert.ok(MP.toggle(mp, 'idleUncap', 0)); // off: 비용 없음
  assert.ok(Math.abs(mp.gauge - lump) < 1e-9);
  // 10번 깜빡이면 켜 둔 300초 만큼
  const m2 = own(MP.newState(), 'idleUncap', 'gold'); m2.on.master = true;
  MP.setValue(m2, 'gold', 20);
  for (let i = 0; i < 10; i++) { MP.toggle(m2, 'idleUncap', 0); MP.toggle(m2, 'idleUncap', 0); MP.toggle(m2, 'gold', 0); MP.toggle(m2, 'gold', 0); }
  assert.ok(m2.gauge >= (f.risk + 0.1) * 30 * 0.99 || m2.crashes > 0, 'flicking costs: ' + m2.gauge);
  // 켜 두고 쓰는 값은 덩어리 하나 + 평소 상승
  const m3 = own(MP.newState(), 'idleUncap'); m3.on.master = true; MP.toggle(m3, 'idleUncap', 0);
  const g0 = m3.gauge; G.Overload.step(m3, MP.rate(m3), 10, 0, MP.CFG);
  assert.ok(Math.abs(m3.gauge - (g0 + f.risk * 10)) < 1e-9);
});
test('mp_flick_master_and_crash', () => {
  const mp = own(MP.newState(), 'idleUncap'); mp.on.idleUncap = true; // 마스터 꺼진 채 켜 둠
  MP.toggle(mp, 'master', 0);
  assert.ok(Math.abs(mp.gauge - 0.02 * MP.CFG.lumpSec) < 1e-9, 'master on charges what is already on');
  const m2 = own(MP.newState(), 'godMode'); m2.on.master = true; m2.gauge = 95;
  assert.ok(MP.toggle(m2, 'godMode', 0));
  assert.ok(m2.crashes === 1 && !m2.on.godMode, 'lump can crash and switches everything off');
});

test('mp_skip_events', () => {
  const fan = Fan.newGame(5, NOW), i = FD.stageIndex(Fan.UNLOCK.recruit), L = FD.stageList();
  fan.best = L[i - 1].id; fan.stage = L[i].id;
  const r = Fan.skipStage(fan, NOW);
  assert.strictEqual(r.events[0].type, 'fanClear'); assert.strictEqual(r.events[0].stage, L[i].id);
  assert.ok(r.events.some(e => e.type === 'fanUnlock' && e.key === 'recruit' && e.stage === L[i].id));
});
test('mp_skip_last_sets_stopped', () => {
  const fan = Fan.newGame(5, NOW), L = FD.stageList();
  fan.best = L[L.length - 2].id; fan.stage = L[L.length - 1].id;
  const r = Fan.skipStage(fan, NOW);
  assert.ok(r && fan.stats.stopped === true);
});
test('mp_act_skip_returns_events', () => {
  const fan = Fan.newGame(5, NOW); fan.best = '1-3'; fan.stage = '1-4';
  const mp = own(MP.newState(), 'stageSkip'); mp.on.master = true;
  const w = { fan, mp2: mp, xiu: {}, wm: null };
  G.Clock.fanRunning = () => true;
  const r = MP.act(w, 'stageSkip', null, NOW);
  assert.ok(r.ok); assert.ok(r.events.some(e => e.type === 'fanClear'));
});

test('mp_source_tick_throw_isolated', () => {
  const w = G.Save.newWorld(7, NOW), mp = w.mp2;
  mp.srcId = 'boom'; mp.src.boom = { n: 1 };
  let calls = 0;
  MP.addSource({ id: 'boom', labelKey: 'x', newState: () => ({ n: 0 }), valid: s => !!s && typeof s.n === 'number',
    tick: () => { calls++; throw new Error('bad'); }, offer: () => ({ ok: false }), pay: () => false });
  try {
    let ev;
    assert.doesNotThrow(() => { ev = G.Clock.step(w, 1000, NOW); });
    assert.ok(calls >= 2, 'keeps ticking');
    assert.deepStrictEqual(mp.src.boom, { n: 0 }, 'only that sub-slot reset');
    assert.ok(w.xiu && w.fan);
  } finally { delete MP.SOURCES.boom; }
});
test('mp_afford_text_generic', () => {
  for (const l of ['ko', 'en', 'zh']) assert.ok(!/PAL/.test(G.LANG[l]['mp.why.afford']), l);
});
