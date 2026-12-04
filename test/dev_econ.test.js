'use strict';
// 수익 · 사용자 · 별점 · 오프라인 수입 (Task 7)
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const Dev = G.Dev;
const NOW = new Date(2026, 11, 2, 12).getTime();
const world = () => { const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState(); return w; };
const withFam = (over, fn) => {
  const orig = Dev.fam;
  Dev.fam = (d, k) => (k in over ? over[k] : orig(d, k));
  try { fn(); } finally { Dev.fam = orig; }
};

test('econ_income_users_price', () => {
  const w = world();
  G.MP.unlock(w.mp2, 'gold', 'dev');
  w.mp2.caps.gold = 0;
  const aim = Dev.CFG.ratingAim; Dev.CFG.ratingAim = 4.0;   // 별점 회복을 막아 4.0(ratingF 0.85)에 고정
  try { for (let i = 0; i < 400; i++) Dev.tick(w, 10, NOW, false); } finally { Dev.CFG.ratingAim = aim; }
  const want = Dev.CFG.usersPerFeat * Dev.pbMul(w.dev) * 0.85 * Dev.CFG.price0;   // 본편 플레이어 단계(누적 매출)만큼 사용자가 커진다(2026-12-04)
  assert.ok(Math.abs(Dev.income(w) - want) / want < 0.01, 'income ' + Dev.income(w));
  assert.ok(w.dev.money > 0 && w.dev.stats.earned === w.dev.money);
});

test('econ_crash_hits_rating', () => {
  const w = world();
  w.mp2.crashes = 2;
  const ev = Dev.tick(w, 0, NOW, false);
  assert.ok(Math.abs(w.dev.rating - 3.7) < 1e-9, 'rating ' + w.dev.rating);
  assert.strictEqual(w.dev.flags.firstCrash, true);
  assert.ok(ev.some(e => e.type === 'devRating' && e.d >= 0.1));
  Dev.tick(w, 0, NOW, false);
  assert.ok(Math.abs(w.dev.rating - 3.7) < 1e-9, 'no double hit');
});

test('econ_rating_recovers', () => {
  const w = world();
  w.dev.rating = 3.0;
  for (let i = 0; i < 600; i++) Dev.tick(w, 1, NOW, false);
  assert.ok(Math.abs(w.dev.rating - 3.2) < 1e-6, 'rating ' + w.dev.rating);
  w.dev.rating = 4.49;
  for (let i = 0; i < 6000; i++) Dev.tick(w, 1, NOW, false);
  assert.ok(w.dev.rating <= 4.5 + 1e-9 && w.dev.rating > 4.49);
});

test('econ_offline_cap', () => {
  const w = world();
  const u = 1 / Dev.CFG.price0, cap = Dev.CFG.offlineH * 3600;
  w.dev.users = u;   // u × price0 = 1/초
  assert.ok(Math.abs(Dev.income(w) - 1) < 1e-9);
  const r = Dev.offline(w, 9 * 3600000);
  assert.ok(Math.abs(r.money - cap) < 1e-6 && Math.abs(w.dev.money - cap) < 1e-6);
  assert.strictEqual(r.sec, cap);
  assert.strictEqual(w.dev.users, u, 'users unchanged');
  assert.strictEqual(Dev.offline(w, -3600000), null);
  assert.strictEqual(Dev.offline(w, 30000), null);
  assert.strictEqual(Dev.offline(w, NaN), null);
  withFam({ 'offline.h': 4 }, () => assert.strictEqual(Dev.offline(w, 20 * 3600000).sec, cap + 4 * 3600));
});

// v2: 오프라인 개발은 밤샘 인턴(intern)부터 — 메모리 로거는 창을 꺼 둔 동안(온라인)만
test('econ_offline_dev_intern_only', () => {
  const w = world();
  w.dev.nodes['spd.clock'] = 1;
  assert.ok(Dev.assign(w, 0, 'gameSpeed').ok);
  const r0 = Dev.offline(w, 3600000);
  assert.strictEqual(r0.pts, 0);
  withFam({ logger: true }, () => assert.strictEqual(Dev.offline(w, 3600000).pts, 0, '로거만으로는 오프라인 개발 없음'));
  assert.ok(!w.dev.prog['gameSpeed:1']);
  withFam({ intern: true }, () => {
    const r1 = Dev.offline(w, 60000 * 2);
    assert.ok(r1.pts > 0 && w.dev.prog['gameSpeed:1'] > 0);
    Dev.offline(w, 7200000);
    assert.deepStrictEqual([...w.dev.ready], ['gameSpeed'], '오프라인에도 완성 → 배포 대기');
    assert.ok(!w.mp2.owned.gameSpeed, '배포는 클릭(자동 배포 전)');
  });
});

// 과열 경고(게이지 warn 이상)도 첫 튕김으로 친다 — 게이지를 조심해서 안 튕긴 사람도 품질 가지가 열린다(Task 16 봇이 찾은 함정)
test('econ_warn_counts_as_first_crash', () => {
  const w = world();
  w.mp2.gauge = G.MP.CFG.warn - 1;
  Dev.tick(w, 0, NOW, false);
  assert.ok(!w.dev.flags.firstCrash);
  w.mp2.gauge = G.MP.CFG.warn;
  Dev.tick(w, 0, NOW, false);
  assert.strictEqual(w.dev.flags.firstCrash, true);
  assert.strictEqual(w.dev.rating, 4, '경고는 별점을 깎지 않는다');
  assert.strictEqual(Dev.nodeView(w, 'qa.trycatch').state !== 'locked' || Dev.nodeView(w, 'qa.trycatch').why.key !== 'dev.cond.firstCrash', true);
});
