'use strict';
// 분석 사건 버스(G.Fan.act): 판타지는 행동 사건을 내보내기만 한다 — 상태를 쓰지 않고, 훅이 있든 · 던지든 결과가 같다.
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD;
const NOW = new Date(2026, 11, 2, 12).getTime();
const SL = 250;

// 훅을 달고 fn을 돌린 뒤 뗀다 → 받은 [key, n] 목록
const listen = fn => {
  const got = [];
  const off = Fan.onAct((fan, key, n) => got.push([key, n]));
  try { fn(); } finally { off(); }
  return got;
};
const keys = got => got.map(x => x[0]);

const play = w => {
  for (let i = 0; i < 1200; i++) G.Clock.step(w, SL, NOW + i * SL);
  const fan = w.fan, t = NOW + 1200 * SL;
  fan.unlocked.recruit = true;
  fan.cur.dia += 3000; fan.cur.gold += 1e6; fan.cur.xp += 1e6; fan.cur.dust += 1e4;
  Fan.recruit(fan, 10, G.rng(fan.rs), Fan.NO_MODS);
  const id = fan.team.find(Boolean);
  for (let i = 0; i < 5; i++) Fan.levelUp(fan, id, Fan.NO_MODS);
  Fan.claimSupply(fan, t + 3600000);
  return JSON.stringify(fan);
};

test('bus_readonly_deterministic', () => {
  const a = G.Save.newWorld(3, NOW), b = G.Save.newWorld(3, NOW), c = G.Save.newWorld(3, NOW);
  const ja = play(a);
  let n = 0;
  const offB = Fan.onAct(() => { n++; });
  const jb = play(b);
  offB();
  const offC = Fan.onAct(() => { throw new Error('hook boom'); });
  const jc = play(c);
  offC();
  assert.ok(n > 0, '세는 훅이 사건을 받았다');
  assert.strictEqual(jb, ja, '세는 훅 = 훅 없음');
  assert.strictEqual(jc, ja, '던지는 훅 = 훅 없음');
});

test('bus_keys_emitted', () => {
  const w = G.Save.newWorld(3, NOW), fan = w.fan;
  fan.cur.gold += 1e6; fan.cur.xp += 1e6; fan.cur.dust += 1e4;
  const id = fan.team.find(Boolean);
  let got = listen(() => Fan.levelUp(fan, id, Fan.NO_MODS));
  assert.ok(keys(got).includes('levelUp'), 'levelUp');
  assert.ok(keys(got).includes('goldSpend'), 'goldSpend');

  // 최전선 패배: 깬 곳보다 앞에서 지면 bossLose
  const L = FD.stageList();
  const f1 = G.Save.newWorld(3, NOW).fan;
  f1.best = L[0].id; f1.stage = L[60].id;
  got = listen(() => { for (let i = 0; i < 400 && !f1.stats.fallback; i++) Fan.tick(f1, 1, Fan.NO_MODS, NOW); });
  assert.ok(f1.stats.fallback, '앞에서 졌다');
  assert.ok(keys(got).includes('bossLose'), 'bossLose');
  assert.ok(keys(got).includes('battle'), 'battle');

  // 깬 곳에서 지면 bossLose 없음
  const f2 = G.Save.newWorld(3, NOW).fan;
  f2.best = L[60].id; f2.stage = L[60].id;
  let lost = false;
  got = listen(() => { for (let i = 0; i < 400 && !lost; i++) for (const e of Fan.tick(f2, 1, Fan.NO_MODS, NOW)) if (e.type === 'fanLose') lost = true; });
  assert.ok(lost, '깬 곳에서 졌다');
  assert.ok(!keys(got).includes('bossLose'), '깬 곳 패배는 bossLose 없음');

  got = listen(() => Fan.fakePurchase(fan, 'x'));
  assert.deepStrictEqual(got, [['fakePay', 1]]);

  fan.unlocked.quests = true;
  FD.HEROES.filter(h => h.rarity === 'ssr').slice(0, 12).forEach(h => Fan.addCopy(fan, h.id));
  for (const hid in fan.heroes) fan.heroes[hid].lv = 50;
  Fan.questRoll(fan, NOW);
  const q = fan.quests.list.find(x => Fan.questAuto(fan, x.id)), ids = q && Fan.questAuto(fan, q.id);
  assert.ok(ids, '보낼 조합이 있다');
  got = listen(() => assert.ok(Fan.questStart(fan, q.id, ids, NOW)));
  assert.deepStrictEqual(got, [['questSend', 1]]);
});

test('bus_unknown_key_dropped', () => {
  const fan = G.Save.newWorld(3, NOW).fan;
  const got = listen(() => Fan.act(fan, 'zzz'));
  assert.strictEqual(got.length, 0);
  assert.ok(Fan.ACT_KEYS.includes('goldEarn') && Fan.ACT_KEYS.includes('levelUp'));
});

test('bus_off_unsubscribes', () => {
  const fan = G.Save.newWorld(3, NOW).fan;
  let n = 0;
  const off = Fan.onAct(() => { n++; });
  Fan.act(fan, 'vipView');
  assert.strictEqual(n, 1);
  off();
  Fan.act(fan, 'vipView');
  assert.strictEqual(n, 1, 'off 뒤 0');
  off();   // 두 번 떼도 안전
});
