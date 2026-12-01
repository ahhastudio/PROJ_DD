'use strict';
// 편의 시스템: 빨간 점 · 자동 돌파 · 모두 복용 · 수량 구매 · 일괄 판매 · 분해 · 소탕 · 연단 진행
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, mk } = require('./helpers');
const G = loadAll();
const { NO, FLAGS, newS, atBottleneck } = mk(G);
const W = s => { const w = G.Save.newWorld(1); w.xiu = s; return w; };
const zhuji = () => { const s = newS(); s.realm = 1; s.minor = 1; s.stones = 1e7; s.mats = { ore: 99 }; G.Xiu.checkUnlocks(s, []); return s; };

test('red dots: breakthrough ready, full keys, refinable treasure, better technique, new achievement', () => {
  const s = atBottleneck(0); G.Xiu.checkUnlocks(s, []);
  let d = G.Dots.compute(W(s)); assert.equal(d.cultivate, true);
  const z = zhuji(); z.keys = 3; z.artifacts.push('faqi_low');
  d = G.Dots.compute(W(z)); assert.equal(d.secret, true); assert.equal(d.refine, true);
  z.keys = 1; z.mats.ore = 0; d = G.Dots.compute(W(z)); assert.equal(d.secret, false); assert.equal(d.refine, false);
  z.techs.push('yellow_high_none'); d = G.Dots.compute(W(z)); assert.equal(d.tech, true);
  const w = W(zhuji()); w.ach = { realm1: 1 }; w.achSeen = 0; assert.equal(G.Dots.compute(w).codex, true);
  w.achSeen = 1; assert.equal(G.Dots.compute(w).codex, false);
});
test('dots roll up into groups', () => {
  const g = G.Dots.groups({ cultivate: false, alchemy: false, bag: false, refine: true, tech: false, market: false, secret: false, lottery: false, info: false, codex: false });
  assert.equal(g.gear, true); assert.equal(g.out, false); assert.equal(g.cult, false);
});
test('auto breakthrough attempts when chance ≥ the threshold, using held pills; heart demons count as missed', () => {
  const s = atBottleneck(0, { roots: 'three' }); s.auto = { break: true, breakMin: 0.5 }; s.pills.zhujidan = 2;
  G.Xiu.tick(s, 1, NO);
  assert.ok(s.realm === 1 || s.failStreak >= 1); assert.ok(s.pills.zhujidan < 2);
  const t = atBottleneck(0, { roots: 'five' }); t.auto = { break: true, breakMin: 0.5 }; G.Xiu.tick(t, 1, NO);
  assert.equal(t.realm, 0); assert.equal(t.failStreak || 0, 0);    // 10% < 50% → 시도 안 함
});
test('take all pills stops when there is no more effect or toxin is full', () => {
  const s = newS(); s.pills.juqi = 50;
  const r = G.QoL.takeAll(s, 'juqi', NO); assert.ok(r.n > 0 && r.n < 50); assert.ok(s.pills.juqi === 50 - r.n);
});
test('buy n and buy max', () => {
  const s = zhuji(); s.stones = 1000;
  assert.equal(G.QoL.buyN(s, 'mat:ore', 5), 5); assert.equal(s.mats.ore, 104); assert.equal(s.stones, 1000 - 5 * G.D.PRICES.ore);
  const n = G.QoL.buyN(s, 'mat:ore', Infinity); assert.ok(n > 0); assert.ok(s.stones < G.D.PRICES.ore);
});
test('sell all junk sells cores and herbs not needed by the selected recipe', () => {
  const s = zhuji(); s.recipe = 'r_zhujidan'; s.cores = { core_1: 6, core_2: 3 }; s.herbs = { herb_100: 5, herb_1000: 7 };
  const st = s.stones; G.QoL.sellJunk(s); assert.ok(s.stones > st);
  assert.equal(s.cores.core_1, 6); assert.equal(s.herbs.herb_1000, 7); assert.equal(s.cores.core_2, 0); assert.equal(s.herbs.herb_100, 0);
});
test('dismantle gives ore for an unused copy only', () => {
  const s = zhuji(); s.artifacts = ['faqi_mid', 'faqi_mid']; G.Xiu.equip(s, 'faqi_mid'); const ore = s.mats.ore;
  assert.equal(G.QoL.dismantle(s, 'faqi_mid'), true); assert.equal(s.artifacts.length, 1); assert.ok(s.mats.ore > ore);
  assert.equal(G.QoL.dismantle(s, 'faqi_mid'), false);   // 남은 하나는 장착 중
});
test('sweep fights a boss with every key when win chance ≥ 90%, without animation', () => {
  const s = zhuji(); s.keys = 3;
  assert.equal(G.QoL.canSweep(s, 'wolf', NO), G.Secret.chance(s, 'wolf', NO) >= 0.9);
  const r = G.QoL.sweep(s, 'wolf', FLAGS('oneHit'), G.rng(1)); assert.equal(r.length, 3); assert.equal(s.keys, 0);
});
test('alchemy progress reports percent and ETA', () => {
  const s = zhuji(); s.alloc = { meditate: 0.5, train: 0, alchemy: 0.5 }; s.recipe = 'r_juqi'; s.herbs.herb_100 = 3; s.craftProgress = 4;
  const p = G.QoL.craft(s); assert.equal(p.pct, 40); assert.equal(p.etaDays, 12); assert.equal(p.ready, true);
  s.herbs.herb_100 = 0; assert.equal(G.QoL.craft(s).ready, false);
});
