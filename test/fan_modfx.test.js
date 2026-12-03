'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const mods = (mul, flag) => ({ mul: k => (k in mul ? mul[k] : 1), flag: k => !!(flag || {})[k] });

test('꺼져 있으면 효과 없음', () => {
  assert.strictEqual(G.FanModFx.active(G.Fan.NO_MODS).join(), '');
});
test('켜진 기능 → 화면 효과 열쇠 (배속은 둘 중 큰 값)', () => {
  const st = G.FanModFx.state(mods({ gameSpeed: 2, battleSpeed: 4, gold: 3, enemyHp: 0.5 }, { godMode: true }));
  assert.strictEqual(st.speed, 4);
  assert.strictEqual(st.gold, 3);
  assert.strictEqual(st.enemyHp, 0.5);
  assert.strictEqual(st.god, true);
  assert.strictEqual(st.xp, 0);
  assert.strictEqual(G.FanModFx.active(mods({ gameSpeed: 2, battleSpeed: 4, gold: 3, enemyHp: 0.5 }, { godMode: true })).join(), 'speed,gold,enemyHp,god');
});
test('새로 켜진 것만 「주입」 대상', () => {
  assert.strictEqual(G.FanModFx.added(['speed'], ['speed', 'gold', 'ult']).join(), 'gold,ult');
  assert.strictEqual(G.FanModFx.added(['speed', 'gold'], ['gold']).join(), '');
});
test('2차: 할인 · 모드 코인 · 깃발 → 모험 카드 딱지', () => {
  const st = G.FanModFx.state(mods({ ksCost: 0.5, feedCost: 0.25, modeCoin: 2 }, { ssr100: true, journalPremium: true, vipEdit: true }));
  assert.strictEqual(st.ks, 0.5); assert.strictEqual(st.feed, 0.25); assert.strictEqual(st.coin, 2);
  const t = G.FanModFx.cardTags(st);
  assert.strictEqual([t.delve, t.hunt, t.duel, t.familiar, t.journal, t.vip].join('|'), 'MOD ×2|MOD ×2|MOD ×2|MOD −75%|MOD|MOD');
  assert.strictEqual(G.FanModFx.cardTags(G.FanModFx.state(G.Fan.NO_MODS)).delve, '');
});
