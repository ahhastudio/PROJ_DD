'use strict';
// 판타지 진행 틱 · 저장 칸 · 시계 연결 (Task 8)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, NO = G.Fan.NO_MODS;
const T0 = Date.UTC(2026, 11, 1, 3, 0, 0);

// 강한 진형: 고급 영웅 5명, 높은 레벨
const strong = (lv = 120) => {
  const f = Fan.newState(7);
  const ids = FD.HEROES.filter(h => h.rarity === 'ssr').slice(0, 5).map(h => h.id);
  ids.forEach((id, i) => { Fan.addCopy(f, id); f.heroes[id].lv = lv; f.team[i] = id; });
  return f;
};
const runTicks = (fan, sec, mods = NO, now = T0) => {
  const ev = [];
  for (let t = 0; t < sec * 4; t++) ev.push(...Fan.tick(fan, 0.25, mods, now + t * 250));
  return ev;
};

test('tick_exists', () => {
  assert.equal(typeof Fan.tick, 'function');
  assert.equal(typeof Fan.battle, 'function');
  assert.equal(typeof Fan.restart, 'function');
  assert.equal(typeof G.Clock.fanRunning, 'function');
});

test('auto_advance: 강한 진형으로 120초 틱하면 스테이지가 오른다', () => {
  const f = strong();
  const ev = runTicks(f, 120);
  assert.ok(FD.stageIndex(f.stage) > 0, 'stage ' + f.stage);
  assert.ok(FD.stageIndex(f.best) >= 0);
  assert.equal(FD.stageIndex(f.stage), FD.stageIndex(f.best) + 1);
  assert.ok(ev.some(e => e.type === 'fanClear' && e.stage === '1-1'));
  assert.ok(f.cur.gold > 0);
  assert.equal(f.day, Fan.dayKey(T0));
});

// 물러나 모으기(2026-12-02)로 바뀜: 옛 auto.retry(진 곳 반복 / 끄면 멈춤)는 없다. 깬 곳이 없으면 그 자리에서 계속 다시 한다
test('lose_without_clear_keeps_retrying', () => {
  const f = Fan.starter(Fan.newState(3), 5); f.stage = FD.stageList()[FD.stageList().length - 1].id;   // 시작 영웅으로 마지막 스테이지는 바로 진다
  const ev = runTicks(f, 5);
  assert.ok(ev.filter(e => e.type === 'fanLose').length >= 2);
  assert.equal(f.stage, FD.stageList()[FD.stageList().length - 1].id);
  assert.ok(!f.stats.stopped);
});

test('lose_never_stops_and_restart_resumes: 져도 멈추지 않는다(retryEvery를 꺼도) · 멈춤은 restart로 푼다', () => {
  const f = Fan.starter(Fan.newState(3), 5); f.best = '1-3'; f.stage = FD.stageList()[FD.stageList().length - 1].id;
  f.auto.retryEvery = false;
  const ev = runTicks(f, 5);
  assert.equal(ev.filter(e => e.type === 'fanLose').length >= 1, true);
  assert.ok(!f.stats.stopped);
  assert.equal(f.stage, '1-3');
  f.stats.stopped = true;
  assert.equal(runTicks(f, 5).length, 0);
  Fan.restart(f);
  assert.ok(!f.stats.stopped);
  assert.ok(runTicks(f, 60).length > 0);
});

test('battle_speed_mod_scales_dt', () => {
  const a = strong(1), b = strong(1);   // 약하게: 2초 안에 끝나지 않게(1-1은 한 마리라 1-2에서)
  a.stage = b.stage = '1-2';
  runTicks(a, 2); runTicks(b, 2, { mul: k => (k === 'battleSpeed' ? 2 : 1), flag: () => false });
  assert.equal(Fan.battle(b).tick, Fan.battle(a).tick * 2);
});

test('fan_unlock_event', () => {
  const f = strong(240);
  f.stage = '1-12'; f.best = '1-11';
  const ev = runTicks(f, 120);
  assert.ok(ev.some(e => e.type === 'fanUnlock' && e.key === 'recruit'));
  assert.ok(f.unlocked.recruit);
});

test('starter_roster_playable: 새 세계의 진형은 영웅 하나로 시작해 1-1을 깬다', () => {
  const w = G.Save.newWorld(5, T0);
  const ids = w.fan.team.filter(Boolean);
  assert.strictEqual(ids.length, 1);
  for (const id of ids) assert.ok(['r', 'sr'].includes(FD.HERO[id].rarity) && w.fan.heroes[id]);
  assert.equal(new Set(ids.map(id => FD.HERO[id].role)).size, ids.length);
  assert.equal(w.fan.supplyAt, T0);
  runTicks(w.fan, 120);
  assert.ok(FD.stageIndex(w.fan.best) >= 0, 'starter cleared 1-1');
});

test('save_roundtrip_fan', () => {
  const w = G.Save.newWorld(9, T0);
  runTicks(w.fan, 30);
  w.fan.cur.dia = 77;
  const s = G.Save.serialize(w);
  assert.ok(!/"rng"|"allies"/.test(s), '전투 상태는 저장하지 않는다');
  const b = G.Save.deserialize(s, T0);
  assert.deepEqual(P(b.fan), P(w.fan));
  assert.ok(!Fan.battle(b.fan) || Fan.battle(b.fan).tick === 0);
  // 불러온 뒤 그 스테이지의 새 전투가 돈다
  runTicks(b.fan, 1);
  assert.ok(Fan.battle(b.fan).tick > 0);
});

test('save_old_and_corrupt_fan (Review Focus 3)', () => {
  const w = G.Save.newWorld(4, T0);
  w.xiu.realm = 2; w.xiu.minor = 0;
  // fan이 없는 옛 저장
  const old = JSON.parse(G.Save.serialize(w)); delete old.fan;
  const a = G.Save.deserialize(JSON.stringify(old), T0 + 5000);
  assert.ok(a, '옛 저장도 불러온다');
  assert.deepEqual(P(a.xiu), P(G.Save.deserialize(G.Save.serialize(w), T0).xiu));
  assert.equal(a.fan.stage, '1-1'); assert.equal(a.fan.best, '0-0');
  assert.equal(a.fan.supplyAt, T0 + 5000);
  assert.ok(a.fan.team.some(Boolean));
  // fan.heroes가 문자열: fan만 초기화, xiu.realm 유지
  const bad = JSON.parse(G.Save.serialize(w)); bad.fan.heroes = 'oops'; bad.fan.cur.dia = 999;
  const b = G.Save.deserialize(JSON.stringify(bad), T0);
  assert.ok(b);
  assert.equal(b.xiu.realm, 2);
  assert.ok(typeof b.fan.heroes === 'object' && b.fan.cur.dia === 0);
  // 다른 깨짐들
  const cases = [
    f => { f.team = [null]; }, f => { f.cur.gold = 'x'; }, f => { f.stage = '99-1'; }, f => { f.best = 7; },
    f => { f.gearInv = [{ uid: 1 }, { uid: 1 }]; f.nextUid = 5; }, f => { f.gearInv = [{ uid: 9 }]; f.nextUid = 3; },
    f => { f.team[0] = 'nobody'; },
  ];
  for (const c of cases) {
    const o = JSON.parse(G.Save.serialize(w)); c(o.fan); o.fan.cur.dia = 5;
    const r = G.Save.deserialize(JSON.stringify(o), T0);
    assert.ok(r, String(c)); assert.equal(r.xiu.realm, 2); assert.equal(r.fan.cur.dia, 0, String(c));
  }
  // supplyAt 0으로 저장된 것은 불러올 때 now
  const z = JSON.parse(G.Save.serialize(w)); z.fan.supplyAt = 0;
  assert.equal(G.Save.deserialize(JSON.stringify(z), T0 + 1).fan.supplyAt, T0 + 1);
});

test('closed_window_pauses_battle (Review Focus 5)', () => {
  const w = G.Save.newWorld(2, T0);
  w.wm = { wins: { fantasy: { open: true } }, topZ: 1 };
  assert.equal(G.Clock.fanRunning(w), true);
  G.Clock.step(w, 3000, T0);
  const bt = Fan.battle(w.fan), k = bt.tick, stage = w.fan.stage;
  assert.ok(k > 0);
  const s0 = Fan.supplyPending(w.fan, T0 + 3000).sec;
  w.wm.wins.fantasy.open = false;
  assert.equal(G.Clock.fanRunning(w), false);
  G.Clock.step(w, 600000, T0 + 3000);
  assert.equal(Fan.battle(w.fan), bt);
  assert.equal(Fan.battle(w.fan).tick, k);
  assert.equal(w.fan.stage, stage);
  assert.equal(Fan.supplyPending(w.fan, T0 + 603000).sec - s0, 600);
  // 창 상태가 없으면(시험 · 봇) 돈다
  assert.equal(G.Clock.fanRunning({}), true);
});

test('clock_events_include_fan', () => {
  const w = G.Save.newWorld(2, T0);
  w.fan = strong();
  const ev = G.Clock.step(w, 120000, T0);
  assert.ok(ev.some(e => e.type === 'fanClear'));
});

test('xiuxian_unchanged_by_fan', () => {
  const a = G.Save.newWorld(5, T0), b = G.Save.newWorld(5, T0);
  b.wm = { wins: { xiuxian: { open: true }, fantasy: { open: false } } };
  G.Clock.step(a, 60000, T0); G.Clock.step(b, 60000, T0);
  assert.deepEqual(P(a.xiu), P(b.xiu));
});

test('save_bad_gear_or_tier_resets_fan_only', () => {
  const w = G.Save.newWorld(4, T0);
  w.xiu.realm = 2; w.xiu.minor = 0;
  const hid = w.fan.team[0];
  const mkBad = edit => { const o = JSON.parse(G.Save.serialize(w)); o.fan.cur.dia = 5; edit(o.fan); return JSON.stringify(o); };
  const worn = f => {
    f.nextUid = 1;
    f.gearInv = [{ uid: 1, slot: 'weapon', type: FD.HERO[hid].type, q: 'nope', star: 0, faction: null, set: null }];
    f.heroes[hid].gear = { weapon: 1 };
  };
  const cases = [
    worn,
    f => { f.heroes[hid].tier = 99; },
    f => { f.team[1] = f.team[0]; },
    f => { f.heroes[hid].gear = { weapon: 'x' }; },
    f => { f.nextUid = 1; f.gearInv = [{ uid: 1, slot: 'cape', type: 'str', q: 0, star: 0 }]; },
    f => { f.nextUid = 1; f.gearInv = [{ uid: 1, slot: 'weapon', type: 'str', q: 0, star: 99 }]; },
  ];
  for (const c of cases) {
    const r = G.Save.deserialize(mkBad(c), T0);
    assert.ok(r, String(c)); assert.equal(r.xiu.realm, 2); assert.equal(r.fan.cur.dia, 0, String(c));
    assert.ok(r.fan.team.some(Boolean));
  }
});

// 판 배치 2(2026-12-04): 옛 저장(장 크기 · ★5 · 첨탑 300 · 애장 +30)을 새 배치로 옮긴다
test('save_layout2_migrates_old_fan', () => {
  assert.equal(Fan.mapOldStage('1-12'), '1-15');      // 옛 장 끝 보스 → 새 장 끝 보스
  assert.equal(Fan.mapOldStage('2-28'), '2-25');
  assert.equal(Fan.mapOldStage('4-36'), '4-41');
  assert.equal(Fan.mapOldStage('20-40'), '20-45');
  assert.equal(Fan.mapOldStage('3-1'), '3-1');
  const w = G.Save.newWorld(4, T0), id = w.fan.team[0];
  const old = JSON.parse(G.Save.serialize(w));
  delete old.fan.layout;
  old.fan.best = '2-28'; old.fan.stage = '2-28';
  Object.assign(old.fan.heroes[id], { tier: 13, star: 5, lv: 240 });
  old.fan.spire.main = 300; old.fan.keepsake = { [id]: 30 };
  const s = G.Save.deserialize(JSON.stringify(old), T0);
  assert.equal(s.fan.layout, 2);
  assert.equal(s.fan.best, '2-25'); assert.equal(s.fan.stage, '2-25');
  assert.equal(s.fan.heroes[id].tier, FD.TIERS.length - 1); assert.equal(s.fan.heroes[id].star, 4); assert.equal(s.fan.heroes[id].lv, 230);
  assert.equal(s.fan.spire.main, Fan.SPIRE.floors); assert.equal(s.fan.keepsake[id], Fan.KEEPSAKE.max);
  // 새 저장(layout 2)은 옮기지 않는다
  const cur = JSON.parse(G.Save.serialize(w)); cur.fan.best = '1-12'; cur.fan.stage = '1-12';
  assert.equal(G.Save.deserialize(JSON.stringify(cur), T0).fan.best, '1-12');
});

test('save_fan_dry_run_failure_resets_fan_only', () => {
  const w = G.Save.newWorld(4, T0);
  w.xiu.realm = 2; w.xiu.minor = 0; w.fan.cur.dia = 5;
  const s = G.Save.serialize(w);
  const orig = G.FB.fromStage;
  let calls = 0;
  G.FB.fromStage = (...a) => { if (calls++ === 0) throw new Error('boom'); return orig(...a); };
  try {
    const r = G.Save.deserialize(s, T0);
    assert.ok(r); assert.equal(r.xiu.realm, 2); assert.equal(r.fan.cur.dia, 0);
  } finally { G.FB.fromStage = orig; }
});
