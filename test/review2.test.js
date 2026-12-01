'use strict';
// 두 번째 코드 검토에서 나온 문제를 재현하는 시험
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, mk, fakeStorage, giveOn } = require('./helpers');
const G = loadAll();
const { NO, FLAGS, newS, atBottleneck } = mk(G);
const zhuji = () => { const s = newS(); s.realm = 1; s.minor = 1; s.stones = 1e7; s.mats = { ore: 99 }; G.Xiu.checkUnlocks(s, []); return s; };

test('#1 save is suspended before a reload so import/reset are not overwritten', () => {
  const st = fakeStorage(); const w = G.Save.newWorld(1);
  G.Save.suspended = true; assert.equal(G.Save.save(st, w), false); assert.equal(st.getItem(G.Save.KEY), null);
  G.Save.suspended = false; assert.equal(G.Save.save(st, w), true);
});
test('#2 resolving by a captured pending entry, not by index', () => {
  const s = newS(); const a = G.D.EVENTS.find(e => e.id === 'ev15'), b = G.D.EVENTS.find(e => e.id === 'ev8');
  G.Xiu.applyEvent(s, a, NO, [], G.rng(1)); G.Xiu.applyEvent(s, b, NO, [], G.rng(2));
  const pe = s.pending[0]; s.pending.shift();                 // 카드를 연 사이 첫 기연이 자동 처리됨
  assert.equal(G.Xiu.resolvePending(s, pe, 0, NO, G.rng(3)), null);
  assert.equal(s.pending.length, 1); assert.equal(s.pending[0].id, 'ev8');
});
test('#3 hotkeys map by their label', () => {
  const k = (code, ctrlKey = false, altKey = false) => G.TR.matchHotkey({ code, ctrlKey, altKey });
  assert.equal(k('Numpad1'), 'xiuwei'); assert.equal(k('Numpad9'), 'refine100'); assert.equal(k('Numpad0'), 'noDrop');
  assert.equal(k('Numpad1', true), 'dropMul'); assert.equal(k('Numpad3', true), 'gacha100'); assert.equal(k('F1', true), 'master');
  assert.equal(k('Digit9', false, true), 'refine100'); assert.equal(k('Digit2', true, true), 'oneHit'); assert.equal(k('KeyA'), null);
});
test('#4 auto breakthrough does not fire while a breakthrough is in flight', () => {
  const s = atBottleneck(0, { roots: 'heaven' }); s.auto = { break: true, breakMin: 0 }; s.pills.zhujidan = 2;
  const a = G.Xiu.startBreak(s, NO, ['zhujidan']); assert.equal(s.breaking, 1);
  G.Xiu.tick(s, 1, NO); assert.equal(s.realm, 0); assert.equal(s.pills.zhujidan, 1);
  G.Xiu.resolveBreak(s, a, FLAGS('break100', 'trib100'), G.rng(1), 0); assert.equal(s.breaking, 0);
});
test('#4b a breaking marker left in a save is cleared on load', () => {
  const w = G.Save.newWorld(1); w.xiu.breaking = 1;
  assert.equal(G.Save.deserialize(G.Save.serialize(w)).xiu.breaking, 0);
});
test('#5 offline keeps cultivating after an auto breakthrough', () => {
  const w = G.Save.newWorld(4); w.wm = { wins: { xiuxian: { open: true } }, topZ: 1 };
  const s = w.xiu; s.roots = { metal: 100, wood: 0, water: 0, fire: 0, earth: 0, variant: null }; s.techs.push('heaven_low_metal'); s.tech = 'heaven_low_metal';
  s.realm = 0; s.minor = 9; s.xiuwei = G.Xiu.need(s); s.bottleneck = true; s.auto = { break: true, breakMin: 0 }; s.pills.zhujidan = 2;
  G.Offline.apply(w, 2 * 3600 * 1000);
  assert.ok(s.realm >= 1); assert.ok(s.realm > 1 || s.minor > 0 || s.xiuwei > 0, JSON.stringify([s.realm, s.minor, s.xiuwei]));
});
test('#7 one copy per treasure: duplicates turn into ore; dismantling the last copy resets refine', () => {
  const s = zhuji(); G.Xiu.giveArtifact(s, 'faqi_low'); const ore = s.mats.ore;
  const r = G.Xiu.giveArtifact(s, 'faqi_low'); assert.equal(r.converted, true); assert.equal(s.artifacts.length, 1); assert.ok(s.mats.ore > ore);
  assert.equal(G.Market.buy(s, 'art:faqi_low'), false);
  s.refine = { faqi_low: 5 }; assert.equal(G.Refine.dismantle(s, 'faqi_low'), true); assert.equal(G.Refine.level(s, 'faqi_low'), 0);
});
test('#7b loading a save with duplicate treasures keeps one and converts the rest', () => {
  const w = G.Save.newWorld(1); w.xiu.artifacts = ['faqi_low', 'faqi_low', 'faqi_mid']; w.xiu.mats = { ore: 0 };
  const b = G.Save.deserialize(G.Save.serialize(w)); assert.deepEqual([...b.xiu.artifacts].sort(), ['faqi_low', 'faqi_mid']); assert.ok(b.xiu.mats.ore > 0);
});
test('#10 sell junk keeps materials used by any reachable recipe', () => {
  const s = zhuji(); s.recipe = 'r_juqi'; s.herbs = { herb_100: 5, herb_1000: 4 }; s.cores = { core_1: 3, core_2: 2, core_9: 1 };
  G.QoL.sellJunk(s);
  assert.equal(s.herbs.herb_1000, 4); assert.equal(s.cores.core_1, 3); assert.equal(s.cores.core_2, 2);   // 축기단 · 응원단 재료
  assert.equal(s.cores.core_9, 0);
});
test('stale pending ids are dropped on load', () => {
  const w = G.Save.newWorld(1); w.xiu.pending = [{ id: 'ev999', day: 0 }, { id: 'ev15', day: 0 }];
  assert.deepEqual(G.Save.deserialize(G.Save.serialize(w)).xiu.pending.map(p => p.id), ['ev15']);
});
test('treasure value fallback is consistent (spirit treasures are not the cheapest to refine)', () => {
  const s = zhuji(); s.artifacts = ['lingbao_low', 'faqi_low'];
  assert.ok(G.Refine.cost(s, 'lingbao_low').stones > G.Refine.cost(s, 'faqi_low').stones);
  assert.ok(G.Refine.repairCost(s, 'lingbao_low') > G.Refine.repairCost(s, 'faqi_low'));
});
test('buy max is fast', () => { const s = zhuji(); s.stones = 6e5; const t0 = Date.now(); G.QoL.buyN(s, 'mat:ore', Infinity); assert.ok(Date.now() - t0 < 300); });
