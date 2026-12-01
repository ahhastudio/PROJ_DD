'use strict';
// 밸런스 봇 시험 (spec §9). 시드 1·2·3 평균. 시뮬레이션은 결정적이라 결과가 매번 같다.
const test = require('node:test'), assert = require('node:assert/strict');
const { runBot } = require('../tools/bot.js');
const inRange = (v, lo, hi, name) => assert.ok(v != null && v >= lo && v <= hi, `${name}=${v} not in [${lo}, ${hi}]`);

test('without trainer: zhuji 15-30 min, jindan 60-150, no huashen in 240', () => {
  const r = runBot({ minutes: 240, trainer: 'none', seeds: [1, 2, 3] });
  inRange(r.zhuji, 15, 30, 'zhuji'); inRange(r.jindan, 60, 150, 'jindan'); assert.equal(r.huashen, null);
});
test('smart trainer: ascension in 150-240 min and >=3x faster to jindan', () => {
  const n = runBot({ minutes: 300, trainer: 'none', seeds: [1, 2, 3] });
  const t = runBot({ minutes: 300, trainer: 'smart', seeds: [1, 2, 3] });
  inRange(t.feisheng, 150, 240, 'feisheng'); assert.ok(n.jindan / t.jindan >= 3, `${n.jindan}/${t.jindan}`);
});
