'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll(), Fan = G.Fan, FD = G.FD;
const clearTo = (fan, id) => { for (const s of FD.stageList()) { Fan.clearStage(fan, s.id, 0); if (s.id === id) break; } };

test('정예 · 보스 첫 클리어는 장비 확정(정예 1 · 보스 2), 일반은 없음', () => {
  assert.strictEqual(Fan.clearReward('1-4').gear, 1);
  assert.strictEqual(Fan.clearReward('1-12').gear, 2);
  assert.ok(!Fan.clearReward('1-1').gear);
});
test('첫 클리어 장비는 가방에 들어가고 재화로 새지 않는다', () => {
  const fan = Fan.newGame(1, 0), n0 = fan.gearInv.length;
  clearTo(fan, '1-12');
  assert.strictEqual(fan.gearInv.length - n0, 4);   // 정예 2 + 보스 2
  assert.ok(!('gear' in fan.cur) || !fan.cur.gear);
});
test('보급함: 1-1에서도 시간당 장비 1개쯤', () => {
  const r = Fan.supplyRateAt(0).gearChance * 3600;
  assert.ok(r >= 0.9 && r <= 1.3, String(r));
});
