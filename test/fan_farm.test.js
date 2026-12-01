'use strict';
// 판타지 물러나 모으기(진 뒤 마지막으로 깬 곳 반복) · 반복 클리어 보상 · 보스 도전 · 스테이지 고르기 · 자동 진행
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, NO = G.Fan.NO_MODS;
const T0 = Date.UTC(2026, 11, 1, 3, 0, 0);

const strong = (lv = 240) => {
  const f = Fan.newState(7);
  const ids = FD.HEROES.filter(h => h.rarity === 'ssr').slice(0, 5).map(h => h.id);
  ids.forEach((id, i) => { Fan.addCopy(f, id); f.heroes[id].lv = lv; f.heroes[id].tier = 8; f.team[i] = id; });
  return f;
};
// until(ev)가 참이 될 때까지 0.25초씩(최대 sec초). 모은 사건을 돌려준다
const runUntil = (fan, until, sec = 600) => {
  const ev = [];
  for (let t = 0; t < sec * 4; t++) {
    const e = Fan.tick(fan, 0.25, NO, T0 + t * 250);
    ev.push(...e);
    if (until(ev)) break;
  }
  return ev;
};

test('farm_api_exists', () => {
  for (const k of ['farmReward', 'selectStage', 'challenge', 'migrate']) assert.equal(typeof Fan[k], 'function', k);
  assert.ok(Fan.FARM && Fan.FARM.sec > 0 && Fan.FARM.retryEvery > 0);
  const f = Fan.newState(1);
  assert.equal(f.auto.push, true);
  assert.equal(f.auto.retryEvery, true);
  assert.ok(!('retry' in f.auto));
});

test('lose_at_frontier_falls_back: 앞에서 지면 마지막으로 깬 곳으로, 자동 진행은 꺼진다', () => {
  const f = Fan.starter(Fan.newState(3)); f.best = '3-10'; f.stage = '3-11';
  const ev = runUntil(f, e => e.some(x => x.type === 'fanLose'));
  const lose = ev.find(x => x.type === 'fanLose');
  assert.ok(lose && lose.stage === '3-11');
  const fb = ev.find(x => x.type === 'fanFallback');
  assert.ok(fb, 'fanFallback');
  assert.equal(fb.from, '3-11'); assert.equal(fb.to, '3-10');
  assert.equal(f.stage, '3-10');
  assert.equal(f.auto.push, false);
  assert.ok(!f.stats.stopped);
  assert.equal(f.best, '3-10');
});

test('lose_with_nothing_cleared_stays: 깬 곳이 없으면 1-1에 남아 계속 다시 한다', () => {
  const f = Fan.starter(Fan.newState(3));
  for (const id of f.team) if (id) f.heroes[id].lv = 1;
  f.team = [f.team[2], null, null, null, null];   // 하나만: 1-1도 진다
  f.stage = '1-1';
  const ev = runUntil(f, e => e.filter(x => x.type === 'fanLose').length >= 2, 900);
  assert.ok(ev.filter(x => x.type === 'fanLose').length >= 2, '두 번 진다');
  assert.ok(!ev.some(x => x.type === 'fanFallback'));
  assert.equal(f.stage, '1-1');
  assert.equal(f.auto.push, true);
  assert.ok(!f.stats.stopped);
});

test('farm_reward_shape: 골드 · 경험치 · 가루 · 장비 확률만, 다이아 · 전단 · 증표 없음', () => {
  const f = Fan.newState(1); f.best = '3-10';
  const a = Fan.farmReward(f, '1-3'), b = Fan.farmReward(f, '3-10');
  for (const k of ['dia', 'flyer', 'badge']) assert.ok(!(k in a) || !a[k], k);
  assert.ok(a.gold > 0 && a.xp > 0 && a.dust > 0 && a.gear > 0 && a.gear < 0.2);
  assert.ok(b.gold > a.gold && b.xp > a.xp, '뒤 스테이지일수록 많이');
  // 그 스테이지 보급 단가 × FARM.sec
  const i = FD.stageIndex('1-3'), S = Fan.SUPPLY;
  assert.ok(Math.abs(a.gold - (S.gold + S.goldPer * i) * Fan.FARM.sec) < 1e-6);
  assert.equal(Fan.farmReward(f, '3-11'), null, '안 깬 곳은 반복 보상이 없다');
});

test('farm_win_pays_farm_rewards_only: 깬 곳을 다시 이기면 반복 보상만, 첫 클리어 보상은 다시 안 준다', () => {
  const f = strong(); f.best = '1-5'; f.stage = '1-3'; f.auto.push = false;
  const c0 = Object.assign({}, f.cur);
  const ev = runUntil(f, e => e.some(x => x.type === 'fanFarm'));
  const farm = ev.find(x => x.type === 'fanFarm');
  assert.ok(farm && farm.stage === '1-3');
  assert.ok(!ev.some(x => x.type === 'fanClear' && x.rewards), '첫 클리어 보상 없음');
  for (const k of ['dia', 'flyer', 'badge']) assert.equal(f.cur[k], c0[k], k);
  assert.ok(f.cur.gold > c0.gold && f.cur.xp > c0.xp);
  assert.equal(f.cur.gold - c0.gold, farm.rewards.gold);
  assert.equal(f.best, '1-5');
  assert.equal(f.stage, '1-3', '자동 진행이 꺼져 있으면 그대로');
});

test('push_on_advances_after_farm_win: 자동 진행이 켜져 있으면 깬 곳을 이긴 뒤 다음으로', () => {
  const f = strong(); f.best = '1-5'; f.stage = '1-3'; f.auto.push = true;
  runUntil(f, e => e.some(x => x.type === 'fanFarm'));
  assert.equal(f.stage, '1-4');
});

test('push_off_stays_after_first_clear: 자동 진행을 끄면 처음 깬 곳에 머문다', () => {
  const f = strong(); f.best = '1-5'; f.stage = '1-6'; f.auto.push = false;
  const ev = runUntil(f, e => e.some(x => x.type === 'fanClear'));
  assert.ok(ev.find(x => x.type === 'fanClear').rewards);
  assert.equal(f.best, '1-6'); assert.equal(f.stage, '1-6');
});

test('challenge_moves_to_frontier', () => {
  const f = Fan.starter(Fan.newState(1)); f.best = '1-5'; f.stage = '1-3'; f.auto.push = false; f.stats.fallback = true;
  assert.equal(Fan.challenge(f), true);
  assert.equal(f.stage, '1-6'); assert.equal(f.auto.push, true); assert.ok(!f.stats.fallback);
  const z = Fan.newState(1); z.auto.push = false;
  assert.equal(Fan.challenge(z), true); assert.equal(z.stage, '1-1');
  const L = FD.stageList(), last = L[L.length - 1].id;
  const done = Fan.newState(1); done.best = last; done.stage = '1-1';
  assert.equal(Fan.challenge(done), false); assert.equal(done.stage, '1-1');
});

test('retry_every_challenges_after_n_farm_clears', () => {
  const N = Fan.FARM.retryEvery;
  const f = strong(); f.best = '1-5'; f.stage = '1-3'; f.auto.push = false; f.stats.fallback = true; f.auto.retryEvery = true;
  const ev = runUntil(f, () => f.stage !== '1-3', 3000);
  assert.equal(ev.filter(x => x.type === 'fanFarm').length, N);
  assert.equal(f.stage, '1-6'); assert.equal(f.auto.push, true);
  assert.ok(ev.some(x => x.type === 'fanChallenge'));
  // 끄면 그대로
  const g = strong(); g.best = '1-5'; g.stage = '1-3'; g.auto.push = false; g.stats.fallback = true; g.auto.retryEvery = false;
  runUntil(g, e => e.filter(x => x.type === 'fanFarm').length >= N + 2, 3000);
  assert.equal(g.stage, '1-3');
  // 직접 고른 곳(물러난 것이 아님)은 자동으로 떠나지 않는다
  const m = strong(); m.best = '1-5'; Fan.selectStage(m, '1-3');
  runUntil(m, e => e.filter(x => x.type === 'fanFarm').length >= N + 2, 3000);
  assert.equal(m.stage, '1-3');
});

test('fallback_then_retry_every_full_loop', () => {
  const f = Fan.starter(Fan.newState(3));
  for (const id of f.team) if (id) f.heroes[id].lv = 30;
  f.best = '1-2'; f.stage = '3-1';   // 진다 → 1-2에서 모은다 → N번 뒤 다시 1-3에 도전
  const ev = runUntil(f, e => e.some(x => x.type === 'fanChallenge'), 6000);
  assert.ok(ev.some(x => x.type === 'fanFallback'));
  assert.ok(ev.some(x => x.type === 'fanChallenge'));
  assert.equal(f.stage, '1-3');
});

test('select_stage_rules', () => {
  const f = Fan.starter(Fan.newState(1)); f.best = '1-5'; f.stage = '1-6';
  assert.equal(Fan.selectStage(f, '1-7'), false); assert.equal(f.stage, '1-6');
  assert.equal(Fan.selectStage(f, '1-6'), false, '앞(안 깬 곳)은 도전으로');
  assert.equal(Fan.selectStage(f, '99-1'), false);
  assert.equal(Fan.selectStage(f, '1-2'), true);
  assert.equal(f.stage, '1-2'); assert.equal(f.auto.push, false); assert.ok(!f.stats.fallback);
  const z = Fan.newState(1);
  assert.equal(Fan.selectStage(z, '1-1'), false, '깬 곳이 없으면 고를 수 없다');
});

test('select_stage_restarts_battle', () => {
  const f = strong(); f.best = '1-5'; f.stage = '1-6';
  Fan.tick(f, 0.25, NO, T0);
  const bt = Fan.battle(f);
  assert.ok(bt);
  Fan.selectStage(f, '1-2');
  assert.notEqual(Fan.battle(f), bt);
  Fan.tick(f, 0.25, NO, T0);
  const foes = Fan.battle(f).foes.map(u => u.ref).sort();
  assert.deepEqual(foes, FD.stageEnemies('1-2').map(e => e.mon).sort());
});

test('old_save_migrates_auto_retry', () => {
  const w = G.Save.newWorld(4, T0);
  for (const [retry, want] of [[true, true], [false, false]]) {
    const o = JSON.parse(G.Save.serialize(w));
    o.fan.auto = { ult: false, retry };
    assert.ok(G.Save.validFan(Object.assign({}, o.fan)), '옛 칸 그대로도 통과');
    const r = G.Save.deserialize(JSON.stringify(o), T0);
    assert.ok(r);
    assert.equal(r.fan.auto.retryEvery, want, 'retry ' + retry);
    assert.equal(r.fan.auto.push, true);
    assert.ok(!('retry' in r.fan.auto));
  }
  // 옛 규칙으로 져서 멈춘 저장은 풀어 준다(새 규칙엔 패배 멈춤이 없다)
  const s = JSON.parse(G.Save.serialize(w));
  s.fan.auto = { ult: false, retry: false }; s.fan.stats.stopped = true; s.fan.stats.tries = 3;
  const r = G.Save.deserialize(JSON.stringify(s), T0);
  assert.equal(r.fan.stats.stopped, false);
  // 새 칸이 깨졌으면 fan만 새로
  const bad = JSON.parse(G.Save.serialize(w)); bad.fan.auto.push = 'yes'; bad.fan.cur.dia = 9;
  assert.equal(G.Save.validFan(bad.fan), false);
  const bf = JSON.parse(G.Save.serialize(w)); bf.fan.stats.farmFrac = { gold: -1 };
  assert.equal(G.Save.validFan(bf.fan), false);
  const bn = JSON.parse(G.Save.serialize(w)); bn.fan.stats.farmN = 'x';
  assert.equal(G.Save.validFan(bn.fan), false);
});

test('farm_frac_carry: 12번 반복 클리어의 소수점이 사라지지 않는다', () => {
  for (const st of ['1-1', '1-7', '3-20']) {
    const f = strong(); f.best = '3-20';
    const raw = Fan.farmReward(f, st);
    const tot = { gold: 0, xp: 0, dust: 0 };
    for (let k = 0; k < 12; k++) {
      const p = Fan.payFarm(f, st);
      for (const c in tot) tot[c] += p[c];
    }
    for (const c in tot) assert.ok(Math.abs(tot[c] - 12 * raw[c]) <= 1, st + ' ' + c + ' ' + tot[c] + ' vs ' + 12 * raw[c]);
    assert.ok(Object.values(f.stats.farmFrac).every(v => v >= 0 && v < 1));
    if (12 * raw.dust >= 1.001) assert.ok(tot.dust >= 1, '가루 소수점이 쌓여 1 이상');
  }
});

test('farm_gear_chance_uses_rs: 장비는 가끔, fan.rs로 결정론', () => {
  const a = strong(), b = strong(); a.best = b.best = '3-20';
  let n = 0;
  for (let k = 0; k < 400; k++) { n += Fan.payFarm(a, '3-20').gear; Fan.payFarm(b, '3-20'); }
  assert.ok(n >= 1 && n < 400 * 0.2, 'gear ' + n);
  assert.equal(a.gearInv.length, n);
  assert.deepEqual(P(a.gearInv), P(b.gearInv));
  assert.equal(a.rs, b.rs);
});
