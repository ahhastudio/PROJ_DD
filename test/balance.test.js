'use strict';
// 밸런스 봇 시험 (spec §9, 2026-12-01 개정: 트레이너 초반은 약하게 ×1.2/×1.5, 경지가 오르면 강해진다).
// 시드 1~8 평균. 시뮬레이션은 결정적이라 결과가 매번 같다.
const test = require('node:test'), assert = require('node:assert/strict');
const { runBot } = require('../tools/bot.js');
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const inRange = (v, lo, hi, name) => assert.ok(v != null && v >= lo && v <= hi, `${name}=${v} not in [${lo}, ${hi}]`);
const none = runBot({ minutes: 240, trainer: 'none', seeds: SEEDS });
const smart = runBot({ minutes: 360, trainer: 'smart', seeds: SEEDS });

test('without trainer: zhuji 15-35 min, never reaches yuanying in 4h', () => {
  inRange(none.zhuji, 15, 35, 'zhuji'); assert.equal(none.yuanying, null);
});
test('trainer is weak early: zhuji not before 10 min', () => { inRange(smart.zhuji, 10, 40, 'smart zhuji'); });
test('trainer carries the late game: yuanying within 2h, ascension in 150-240 min', () => {
  inRange(smart.yuanying, 40, 120, 'smart yuanying'); inRange(smart.feisheng, 150, 240, 'smart feisheng');
});
