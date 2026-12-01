'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, mk, P } = require('./helpers');
const G = loadAll();
const { NO, FLAGS, MUL, newS } = mk(G);

test('alloc normalizes and rejects all-zero', () => {
  const s = newS(); G.Xiu.setAlloc(s, { meditate: 0, train: 0, alchemy: 0 }); assert.equal(s.alloc.meditate, 1);
  G.Xiu.setAlloc(s, { meditate: 2, train: 2, alchemy: -1 }); assert.deepEqual(P(s.alloc), { meditate: 0.5, train: 0.5, alchemy: 0 });
});
test('training earns stones, stones multiplier applies', () => {
  const a = newS(), b = newS(); for (const s of [a, b]) G.Xiu.setAlloc(s, { meditate: 0, train: 1, alchemy: 0 });
  const a0 = a.stones; G.Xiu.tick(a, 100, NO); G.Xiu.tick(b, 100, MUL('stones', 3));
  assert.ok(a.stones > a0); assert.ok(b.stones - a0 > (a.stones - a0) * 2.5);
});
test('long training finds herbs, cores and events', () => {
  const s = newS(); G.Xiu.setAlloc(s, { meditate: 0, train: 1, alchemy: 0 }); G.Xiu.tick(s, 3000, NO);
  assert.ok((s.herbs.herb_100 || 0) > 0); assert.ok((s.cores.core_1 || 0) > 0);
  assert.ok(s.log.some(e => e.type === 'event'));
});
test('pill tolerance 0.8^n with 20% floor', () => {
  const s = newS(); s.pills.juqi = 20;
  const g = [...Array(10)].map(() => G.Xiu.takePill(s, 'juqi', NO).gained);
  assert.ok(Math.abs(g[1] / g[0] - 0.8) < 1e-9); assert.ok(Math.abs(g[9] - g[0] * 0.2) < 1e-9);
  assert.equal(s.pills.juqi, 10); assert.equal(s.toxin, 20);
});
test('toxin 100 refuses pills; pillsInfinite keeps count', () => {
  const s = newS(); s.toxin = 100; s.pills.juqi = 1;
  assert.equal(G.Xiu.takePill(s, 'juqi', NO).refused, true); assert.equal(s.pills.juqi, 1);
  const t = newS(); t.pills.juqi = 1; G.Xiu.takePill(t, 'juqi', FLAGS('pillsInfinite')); assert.equal(t.pills.juqi, 1);
});
test('alchemy turns herbs into pills over time', () => {
  const s = newS(); s.realm = 1; s.minor = 0; s.herbs.herb_100 = 10; s.recipe = 'r_juqi';
  G.Xiu.setAlloc(s, { meditate: 0, train: 0, alchemy: 1 }); G.Xiu.tick(s, 100, NO);
  assert.equal(s.herbs.herb_100, 0);
  assert.ok(s.log.filter(e => /^craft/.test(e.type)).length === 10);
  assert.ok((s.pills.juqi || 0) > 0); assert.equal(s.skill.r_juqi, 10);
});
test('craft chance: skill raises it, harder recipe lowers it', () => {
  const s = newS(); const easy = G.Xiu.craftChance(s, 'r_juqi'), hard = G.Xiu.craftChance(s, 'r_zhujidan');
  assert.equal(easy.toFixed(2), '0.70'); assert.ok(hard < easy);
  s.skill.r_juqi = 50; assert.equal(G.Xiu.craftChance(s, 'r_juqi').toFixed(2), '1.00');
});
test('buy fails without stones and changes nothing; buy succeeds with stones', () => {
  const s = newS(); s.stones = 0; const before = JSON.stringify(s);
  const offer = G.Market.list(s)[0]; assert.ok(offer.price > 0);
  assert.equal(G.Market.buy(s, offer.id), false); assert.equal(JSON.stringify(s), before);
  s.stones = 1e9; assert.equal(G.Market.buy(s, 'tech:yellow_low_metal'), true); assert.ok(s.techs.includes('yellow_low_metal'));
  assert.equal(G.Xiu.setTech(s, 'yellow_low_metal'), true); assert.equal(G.Xiu.setTech(s, 'heaven_high_fire'), false);
});
test('market sells yellow techs but not mystic in normal stock', () => {
  const ids = G.Market.list(newS()).filter(o => o.kind === 'tech' && !o.auction).map(o => o.item);
  assert.ok(ids.length >= 18 && ids.every(id => id.startsWith('yellow_')));
});
test('sell cores at 40%', () => {
  const s = newS(); s.cores.core_2 = 2; const s0 = s.stones;
  G.Market.sell(s, 'core_2', 2); assert.equal(s.stones - s0, Math.round(G.D.PRICES.core_2 * 0.4) * 2); assert.equal(s.cores.core_2, 0);
});
test('equip: slot limit and stage rule', () => {
  const s = newS(); s.artifacts.push('faqi_low', 'faqi_mid', 'faqi_high', 'fabao_low');
  assert.equal(G.Xiu.equip(s, 'faqi_low'), false);                                                    // 炼气: 법기 장착은 아직 잠김
  s.realm = 1; s.minor = 0;
  assert.equal(G.Xiu.equip(s, 'faqi_low'), true); assert.equal(G.Xiu.equip(s, 'fabao_low'), true);   // 筑基 2칸
  assert.equal(G.Xiu.equip(s, 'faqi_mid'), false);
  assert.equal(G.Xiu.artPower(s, 'fabao_low'), 0.5);                                                  // 筑基가 법보 = 50%
  s.equipped = []; s.realm = 0; s.minor = 9; s.unlocks = {};
  assert.equal(G.Xiu.equip(s, 'fabao_low'), false);
});
test('natal artifact only from 金丹, warming raises power', () => {
  const s = newS(); s.artifacts.push('fabao_low'); assert.equal(G.Xiu.setNatal(s, 'fabao_low'), false);
  s.realm = 2; assert.equal(G.Xiu.setNatal(s, 'fabao_low'), true);
  const p0 = G.Xiu.artPower(s, 'fabao_low'); s.bottleneck = true; G.Xiu.tick(s, 2000, NO);
  assert.ok(s.warm > 0.3); assert.ok(G.Xiu.artPower(s, 'fabao_low') > p0);
  assert.ok(G.Xiu.armor(s) > G.D.REALMS[2].power);
});
test('heaven-grade technique can appear at auction from 元婴 (otherwise 元婴 cap is a dead end)', () => {
  const s = newS(); s.realm = 3; let seen = false;
  for (let d = 0; d < 30 * 400 && !seen; d += 30) { s.day = d; seen = G.Market.list(s).some(o => o.kind === 'tech' && o.item.startsWith('heaven_')); }
  assert.ok(seen);
});
