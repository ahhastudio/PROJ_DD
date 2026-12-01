'use strict';
// 조사 반영 개정 (spec §9-3)
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, mk, mkTR, fakeStorage } = require('./helpers');
const G = loadAll();
const { NO, FLAGS, MUL, atBottleneck } = mk(G);
const { owned } = mkTR(G);
const fresh = (seed = 1) => { const s = G.Xiu.newState(seed); s.roots = { metal: 60, wood: 0, water: 60, fire: 0, earth: 60, variant: null }; return s; };

// ── MP 기본 수입 ──
test('MP trickles in over time, faster while blocked', () => {
  const a = fresh(); a.alloc = { meditate: 0, train: 0, alchemy: 1 }; a.recipe = null;   // 수련 안 함 → 소경지 보상 없음
  G.Xiu.tick(a, 100, NO); const free = a.mpEarned; assert.ok(free > 0);
  const b = atBottleneck(0); b.mpEarned = 0; G.Xiu.tick(b, 100, NO);
  assert.ok(b.mpEarned >= free * 2.5);
});

// ── 돌파 실패 완화 ──
test('failed breakthrough never lowers the stage or realm', () => {
  for (let seed = 0; seed < 300; seed++) {
    const s = atBottleneck(3); const a = G.Xiu.startBreak(s, NO, []);
    const r = G.Xiu.resolveBreak(s, a, NO, G.rng(seed), 5);
    if (!r.ok) { assert.equal(s.realm, 3); assert.equal(s.minor, 3); assert.ok(['fail_simple', 'fail_root'].includes(r.failKey), r.failKey); }
  }
});
test('failure costs 20-30% of the stage', () => {
  const s = atBottleneck(2); const need = G.Xiu.need(s);
  const r = G.Xiu.resolveBreak(s, G.Xiu.startBreak(s, NO, []), NO, G.rng(3), 9);
  assert.equal(r.ok, false); assert.ok(s.xiuwei >= need * 0.7 - 1e-6 && s.xiuwei <= need * 0.8 + 1e-6);
});
test('each failure raises the next chance by 12 points; success resets', () => {
  const s = atBottleneck(1, { roots: 'five' });
  const c0 = G.Xiu.breakChance(s, NO, { pills: [] });
  G.Xiu.resolveBreak(s, G.Xiu.startBreak(s, NO, []), NO, G.rng(1), 9); s.xiuwei = G.Xiu.need(s); s.bottleneck = true;
  assert.equal((G.Xiu.breakChance(s, NO, { pills: [] }) - c0).toFixed(2), '0.12');
  const m = FLAGS('break100', 'trib100'); G.Xiu.resolveBreak(s, G.Xiu.startBreak(s, m, []), m, G.rng(1), 0);
  assert.equal(s.failStreak, 0);
});
test('shown chance equals the chance actually rolled', () => {
  let wins = 0; const N = 4000;
  for (let i = 0; i < N; i++) {
    const s = atBottleneck(1, { roots: 'three', seed: i }); const a = G.Xiu.startBreak(s, NO, []);
    const r = G.Xiu.resolveBreak(s, a, NO, G.rng(i * 7 + 1), 0); if (r.ok || r.boltsSurvived > 0 || r.tribFailed) wins++;
  }
  assert.ok(Math.abs(wins / N - 0.15) < 0.025, wins / N);
});
test('after a failed tribulation only the tribulation is retried', () => {
  const s = atBottleneck(1);
  const a = G.Xiu.startBreak(s, FLAGS('break100'), []);
  s.equipped = []; const r = G.Xiu.resolveBreak(s, a, FLAGS('break100'), { next: () => 0.999999 }, 0);   // 벼락 첫 번째에서 실패
  assert.equal(r.ok, false); assert.equal(r.tribFailed, true); assert.equal(s.tribRetry, 2);
  s.xiuwei = G.Xiu.need(s); s.bottleneck = true;
  const b = G.Xiu.startBreak(s, NO, []); assert.equal(b.tribOnly, true); assert.equal(b.chance, 1);
});

// ── 영근 수정 단계화 ──
test('roots cheat has three levels gated by realm: 三(×1) 筑基, 双(×2) 金丹, 天(×3) 元婴', () => {
  const tr = G.TR.newState(); tr.mp = 1e9; assert.equal(G.TR.buy(tr, 'roots', 0), false);
  assert.equal(G.TR.buy(tr, 'roots', 1), true); assert.equal(tr.caps.roots, 1);
  assert.equal(G.TR.raiseCap(tr, 'roots', 1), false); assert.equal(G.TR.raiseCap(tr, 'roots', 2), true); assert.equal(tr.caps.roots, 2);
  assert.equal(G.TR.raiseCap(tr, 'roots', 3), true); assert.equal(tr.caps.roots, 3); assert.equal(G.TR.raiseCap(tr, 'roots', 9), false);
  assert.equal(G.TR.setValue(tr, 'roots', 2.6), 2);   // 단계값으로만
});
test('roots cheat applies only when better than real roots', () => {
  const s = fresh(); s.roots = { metal: 40, wood: 40, water: 40, fire: 40, earth: 40, variant: null };   // 五 ×0.25
  const OV = { mul: k => (k === 'rootGrade' ? 2 : 1), flag: k => k === 'rootGradeOn' };
  assert.equal(G.Xiu.rate(s, OV) / G.Xiu.rate(s, NO), 8);
  s.roots = { metal: 100, wood: 0, water: 0, fire: 0, earth: 0, variant: null };                       // 天 ×3
  assert.equal(G.Xiu.rate(s, OV), G.Xiu.rate(s, NO));
});

// ── 시스템 순차 해금 ──
test('systems unlock in order', () => {
  const s = fresh(); const U = sys => G.Xiu.unlocked(s, sys);
  assert.ok(!U('train') && !U('market') && !U('alchemy') && !U('artifact') && !U('auction'));
  s.minor = 2; assert.ok(U('train') && !U('market'));
  s.minor = 4; assert.ok(U('market') && !U('alchemy'));
  s.realm = 1; s.minor = 0; assert.ok(U('alchemy') && U('artifact') && U('auction'));
});
test('locked systems do nothing: no training, empty market, no equip', () => {
  const s = fresh(); G.Xiu.setAlloc(s, { meditate: 0, train: 1, alchemy: 0 });
  assert.equal(s.alloc.train, 0); assert.equal(s.alloc.meditate, 1);
  assert.equal(G.Market.list(s).length, 0);
  s.artifacts.push('faqi_low'); assert.equal(G.Xiu.equip(s, 'faqi_low'), false);
  s.minor = 4; assert.ok(!G.Market.list(s).some(o => o.auction));
});
test('reaching an unlock writes a log line once', () => {
  const s = fresh(); s.roots = { metal: 100, wood: 0, water: 0, fire: 0, earth: 0, variant: null };
  G.Xiu.tick(s, 3000, NO);
  const un = s.log.filter(e => e.type === 'unlock').map(e => e.vars.sys);
  assert.ok(un.includes('train')); assert.equal(un.filter(x => x === 'train').length, 1);
});
