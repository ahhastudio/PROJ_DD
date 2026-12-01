'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, mk, mkTR, P } = require('./helpers');
const G = loadAll();
const { NO, newS } = mk(G);
const { owned } = mkTR(G);
const xs = () => { const s = newS(); s.roots = { metal: 40, wood: 40, water: 40, fire: 40, earth: 40, variant: null }; return s; };

test('feature list order and hotkeys', () => {
  assert.deepEqual(P(G.TR.FEATURES.map(f => f.id)), ['master', 'xiuwei', 'roots', 'break100', 'trib100', 'stones', 'pillsInfinite', 'speed', 'refine100', 'noDrop', 'dropMul', 'oneHit', 'gacha100', 'life']);
  assert.equal(G.TR.FEATURES.find(f => f.id === 'master').hotkey, 'Ctrl+F1');
  assert.equal(G.TR.FEATURES.find(f => f.id === 'trib100').cost, 3000);
});
test('buy needs MP and is permanent; master is free and owned from start', () => {
  const tr = G.TR.newState(); assert.equal(tr.owned.master, true);
  tr.mp = 79; assert.equal(G.TR.buy(tr, 'xiuwei'), false);
  tr.mp = 80; assert.equal(G.TR.buy(tr, 'xiuwei'), true); assert.equal(tr.mp, 0); assert.equal(tr.owned.xiuwei, true);
  assert.equal(G.TR.buy(tr, 'xiuwei'), false);
});
test('features do nothing without master init', () => {
  const tr = owned('xiuwei'); G.TR.toggle(tr, 'xiuwei', 0); G.TR.setValue(tr, 'xiuwei', 1.2);
  assert.equal(G.TR.mods(tr, 0).mul('xiuwei'), 1);
  G.TR.toggle(tr, 'master', 0); assert.equal(G.TR.mods(tr, 0).mul('xiuwei'), 1.2);
});
test('value feature is 1 while toggled off', () => {
  const tr = owned('stones'); G.TR.toggle(tr, 'master', 0); G.TR.setValue(tr, 'stones', 1.2);
  assert.equal(G.TR.mods(tr, 0).mul('stones'), 1);
  G.TR.toggle(tr, 'stones', 0); assert.equal(G.TR.mods(tr, 0).mul('stones'), 1.2);
});
test('setValue clamp', () => {
  const tr = owned('xiuwei');
  for (const [raw, want] of [['abc', 1], ['', 1], [-5, 1], [1e9, 1.2], [1.1, 1.1], [null, 1], [NaN, 1]])
    assert.equal(G.TR.setValue(tr, 'xiuwei', raw), want, String(raw));
});
test('raiseCap costs MP and steps 2→3→5→10…, stops at capMax', () => {
  const tr = owned('stones'); const mp0 = tr.mp;
  assert.equal(G.TR.raiseCap(tr, 'stones', 9), true); assert.equal(tr.caps.stones, 1.5); assert.ok(tr.mp < mp0);
  G.TR.raiseCap(tr, 'stones', 9); G.TR.raiseCap(tr, 'stones', 9); assert.equal(tr.caps.stones, 3);
  for (const id of ['xiuwei', 'speed', 'stones']) {
    const t = owned(id); while (G.TR.raiseCap(t, id, 9));
    assert.equal(t.caps[id], G.TR.FEATURES.find(f => f.id === id).capMax);
    assert.equal(G.TR.raiseCap(t, id, 9), false);
  }
  const poor = owned('xiuwei'); poor.mp = 0; assert.equal(G.TR.raiseCap(poor, 'xiuwei', 9), false);
});
test('risk fills, detection locks for 60s, then decays', () => {
  const tr = owned('trib100'); G.TR.toggle(tr, 'master', 0); G.TR.toggle(tr, 'trib100', 0);
  const ev = G.TR.tick(tr, 100, 100000);
  assert.equal(tr.risk, 100); assert.equal(tr.on.trib100, false); assert.ok(ev.some(e => e.type === 'detected'));
  assert.equal(G.TR.mods(tr, 120000).flag('trib100'), false);
  assert.equal(G.TR.toggle(tr, 'trib100', 120000), false);
  G.TR.tick(tr, 10, 130000); assert.ok(tr.risk < 100);
  assert.equal(G.TR.toggle(tr, 'trib100', 161000), true);
});
test('risk decays when nothing is on', () => {
  const tr = owned(); tr.risk = 50; G.TR.tick(tr, 10, 0); assert.equal(tr.risk, 30);
});
test('roots override does not touch saved roots', () => {
  const x = xs(); const orig = JSON.stringify(x.roots);
  const tr = owned('roots'); G.TR.toggle(tr, 'master', 0); G.TR.toggle(tr, 'roots', 0);
  assert.ok(G.Xiu.rate(x, G.TR.mods(tr, 0)) > G.Xiu.rate(x, NO));
  G.TR.toggle(tr, 'roots', 0); assert.equal(JSON.stringify(x.roots), orig);
  assert.equal(G.Xiu.rate(x, G.TR.mods(tr, 0)), G.Xiu.rate(x, NO));
});
test('locked feature cannot be bought or toggled', () => {
  const tr = G.TR.newState(); tr.mp = 1e9; assert.equal(G.TR.buy(tr, 'life'), false); assert.equal(G.TR.toggle(tr, 'life', 0), false);
});
test('cannot toggle what you do not own', () => { const tr = G.TR.newState(); assert.equal(G.TR.toggle(tr, 'break100', 0), false); });
test('every feature label exists in zh, ko, en; trainer name is the parody', () => {
  for (const f of G.TR.FEATURES) for (const l of ['zh', 'ko', 'en']) assert.ok(G.LANG[l][f.labelKey], `${l}:${f.labelKey}`);
  assert.equal(G.LANG.zh['tr.name'], '风铃夜影修改器');
  assert.ok(!JSON.stringify(G.LANG).includes('风灵月影'));
});
test('cap raise cost grows by CAP_GROWTH per step', () => {
  const tr = owned('xiuwei'); const c0 = G.TR.capCost(tr, 'xiuwei'); G.TR.raiseCap(tr, 'xiuwei', 9);
  assert.equal(G.TR.capCost(tr, 'xiuwei'), Math.round(c0 * G.TR.CAP_GROWTH));
});

test('early multipliers are small: value features start at ×1.2, then ×1.5, ×2 …', () => {
  assert.deepEqual(P(G.TR.CAP_STEPS.slice(0, 3)), [1.2, 1.5, 2]);
  const tr = owned('xiuwei'); assert.equal(tr.caps.xiuwei, 1.2); assert.equal(tr.values.xiuwei, 1.2);
  assert.equal(G.TR.FEATURES.find(f => f.id === 'xiuwei').capMax, 100);
});
test('cap steps are gated by realm', () => {
  const tr = owned('xiuwei');
  assert.equal(G.TR.raiseCap(tr, 'xiuwei', 0), true);  assert.equal(tr.caps.xiuwei, 1.5);   // 炼气: ×1.5까지
  assert.equal(G.TR.raiseCap(tr, 'xiuwei', 0), false);                                     // ×2는 筑基부터
  assert.equal(G.TR.raiseCap(tr, 'xiuwei', 1), true);  assert.equal(tr.caps.xiuwei, 2);
  assert.equal(G.TR.nextCapRealm(tr, 'xiuwei'), G.TR.CAP_REALM[3]);
});
test('strong features need a realm before they can be bought', () => {
  const tr = G.TR.newState(); tr.mp = 1e9;
  assert.equal(G.TR.buy(tr, 'xiuwei', 0), true);
  assert.equal(G.TR.buy(tr, 'break100', 0), false); assert.equal(G.TR.buy(tr, 'break100', 1), true);
  assert.equal(G.TR.buy(tr, 'trib100', 1), false);  assert.equal(G.TR.buy(tr, 'trib100', 2), true);
  assert.equal(G.TR.buy(tr, 'roots', 0), false);
});
