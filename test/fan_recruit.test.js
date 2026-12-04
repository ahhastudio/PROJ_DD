// 판타지 모집소 (Task 6): 모집 · 관심 명단 · 모집 증표
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const FD = G.FD, Fan = G.Fan;
const open = () => { const f = Fan.newState(1); f.unlocked.recruit = true; f.unlocked.focus = true; return f; };
const ssrOf = fac => FD.HEROES.filter(h => h.rarity === 'ssr' && h.faction === fac).map(h => h.id);
const FLAGS = (...on) => ({ mul: () => 1, flag: k => on.includes(k) });

test('rates_sample: 10만 회 등급 비율 ±0.5%p', () => {
  const f = open(), rng = G.rng(42), cnt = { r: 0, sr: 0, ssr: 0, wanderer: 0 };
  const N = 100000;
  for (let i = 0; i < N / 10; i++) {
    f.cur.flyer = 10;
    for (const g of Fan.recruit(f, 10, rng).got) cnt[g.rarity]++;
  }
  assert.ok(Math.abs(cnt.r / N - 0.56) < 0.005);
  assert.ok(Math.abs(cnt.sr / N - 0.40) < 0.005);
  assert.ok(Math.abs((cnt.ssr + cnt.wanderer) / N - 0.04) < 0.005);
  assert.ok(cnt.wanderer / N < 0.006);
});

test('cost_flyer_then_dia: 전단 먼저, 다이아 부족이면 실패하고 그대로', () => {
  const f = open(); f.cur.flyer = 3; f.cur.dia = 500;
  assert.ok(Fan.recruit(f, 1, G.rng(1)).ok);
  assert.equal(f.cur.flyer, 2); assert.equal(f.cur.dia, 500);
  f.cur.flyer = 0;
  assert.ok(Fan.recruit(f, 1, G.rng(1)).ok);
  assert.equal(f.cur.dia, 250);
  const before = JSON.stringify(f);
  assert.equal(Fan.recruit(f, 10, G.rng(1)).ok, false);
  assert.equal(JSON.stringify(f), before);
  f.cur.dia = 2500; f.cur.flyer = 0;
  assert.ok(Fan.recruit(f, 10, G.rng(1)).ok);
  assert.equal(f.cur.dia, 0);
});

test('locked_and_bad_n: 해금 전 · n 오류는 실패하고 그대로', () => {
  const f = Fan.newState(1); f.cur.flyer = 10;
  const b = JSON.stringify(f);
  assert.equal(Fan.recruit(f, 1, G.rng(1)).ok, false);
  assert.equal(JSON.stringify(f), b);
  f.unlocked.recruit = true;
  assert.equal(Fan.recruit(f, 5, G.rng(1)).ok, false);
});

test('badge_per_pull: 일반 2 · 희귀 1 · ssr · 떠돌이 0', () => {
  const f = open(); f.cur.flyer = 10;
  const got = Fan.recruit(f, 10, G.rng(3)).got;
  const want = got.reduce((s, g) => s + ({ r: 2, sr: 1, ssr: 0, wanderer: 0 })[g.rarity], 0);
  assert.equal(f.cur.badge, want);
  assert.ok(want > 0);
});

test('focus_filter: 꽉 찬 진영에서는 명단 밖 ssr이 나오지 않는다', () => {
  const f = open(), ids = ssrOf('tide').slice(0, 4);
  assert.ok(Fan.setFocus(f, 'tide', ids));
  const rng = G.rng(9); let tideSsr = 0;
  for (let i = 0; i < 3000; i++) {
    f.cur.flyer = 10;
    for (const g of Fan.recruit(f, 10, rng, FLAGS('ssr100')).got)
      if (FD.HERO[g.id].faction === 'tide') { tideSsr++; assert.ok(ids.includes(g.id), g.id); }
  }
  assert.ok(tideSsr > 0);
});

test('focus_partial: 덜 찬 명단은 풀을 줄이지 않는다', () => {
  const f = open(); Fan.setFocus(f, 'cog', ssrOf('cog').slice(0, 3));
  const seen = new Set(), rng = G.rng(5);
  for (let i = 0; i < 2000; i++) { f.cur.flyer = 10; for (const g of Fan.recruit(f, 10, rng, FLAGS('ssr100')).got) seen.add(g.id); }
  for (const id of ssrOf('cog')) assert.ok(seen.has(id), id);
});

test('focus_rules: 5명 · 다른 진영 · 미해금 · 떠돌이 진영은 false', () => {
  const f = open(), t = ssrOf('tide');
  assert.equal(Fan.setFocus(f, 'tide', t.slice(0, 5)), false);
  assert.equal(Fan.setFocus(f, 'tide', [t[0], ssrOf('cog')[0]]), false);
  assert.equal(Fan.setFocus(f, 'tide', [t[0], t[0]]), false);
  assert.equal(Fan.setFocus(f, 'wanderer', []), false);
  const sr = FD.HEROES.find(h => h.rarity === 'sr' && h.faction === 'tide').id;
  assert.equal(Fan.setFocus(f, 'tide', [sr]), false);
  assert.ok(Fan.setFocus(f, 'tide', t.slice(0, 4)));
  assert.deepEqual(P(f.focus.tide), t.slice(0, 4));
  const g = Fan.newState(1); // 미해금
  assert.equal(Fan.setFocus(g, 'tide', [t[0]]), false);
});

test('badge_pick: 119개 실패, 120개 성공하고 -120', () => {
  const f = open(), id = ssrOf('dune')[0];
  f.cur.badge = 119;
  assert.equal(Fan.badgePick(f, id), false); assert.equal(f.cur.badge, 119);
  f.cur.badge = 120;
  assert.ok(Fan.badgePick(f, id));
  assert.equal(f.cur.badge, 0); assert.ok(f.heroes[id]);
  f.cur.badge = 120;
  assert.equal(Fan.badgePick(f, FD.HEROES.find(h => h.rarity === 'sr').id), false);
  assert.equal(Fan.badgePick(f, FD.HEROES.find(h => h.faction === 'wanderer').id), false);
  assert.equal(f.cur.badge, 120);
});

test('ssr100_flag: 모두 ssr대(떠돌이 포함), 떠돌이 비율 유지', () => {
  const f = open(), rng = G.rng(11); let w = 0, n = 0;
  for (let i = 0; i < 5000; i++) {
    f.cur.flyer = 10;
    for (const g of Fan.recruit(f, 10, rng, FLAGS('ssr100')).got) { n++; assert.ok(g.rarity === 'ssr' || g.rarity === 'wanderer'); if (g.rarity === 'wanderer') w++; }
  }
  assert.ok(Math.abs(w / n - 0.0025 / 0.04) < 0.01);
});

test('dupes_to_copies: 처음은 isNew, 중복은 장수', () => {
  const f = open(), rng = G.rng(2); let total = 0;
  for (let i = 0; i < 100; i++) { f.cur.flyer = 10; Fan.recruit(f, 10, rng); }
  const news = Object.keys(f.heroes).length;
  let sum = 0; for (const h of Object.values(f.heroes)) sum += 1 + h.copies;
  assert.equal(sum, 1000); assert.ok(news <= FD.HEROES.length);
  const g = open(); g.cur.flyer = 2;
  const a = Fan.recruit(g, 1, G.rng(7)).got[0];
  assert.equal(a.isNew, true);
});

test('recruitCost: 전단 먼저, 모자란 만큼 다이아 — recruit가 실제로 그만큼 쓴다', () => {
  const f = open(); f.cur.flyer = 3; f.cur.dia = 5000;
  assert.deepEqual(P(Fan.recruitCost(f, 10)), { flyer: 3, dia: 1750 });
  assert.deepEqual(P(Fan.recruitCost(f, 1)), { flyer: 1, dia: 0 });
  Fan.recruit(f, 10, G.rng(3));
  assert.equal(f.cur.flyer, 0); assert.equal(f.cur.dia, 3250);
});

test('badge_pick_counts_recruit', () => {
  const f = open(); f.cur.badge = Fan.RECRUIT.badgeNeed;
  let n = 0; const old = Fan.count; Fan.count = (fan, k, c) => { if (k === 'recruit') n += c; };
  try { assert.ok(Fan.badgePick(f, ssrOf('tide')[0])); } finally { Fan.count = old; }
  assert.equal(n, 1);
});
