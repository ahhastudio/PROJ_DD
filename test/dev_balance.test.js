'use strict';
// 개발자 메타 밸런스 — 「자기 트레이너를 쓰는 플레이어」 봇(tools/devbot.js) 시드 1 한 판(조각 2000ms).
// v2(시간 개발): 8시드 표는 node tools/devbot.js --seeds=1-8 --hours=12 로 따로 잰다(v2 설계서 「측정」).
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { runDevBot, gapsOf, median } = require(path.join(__dirname, '..', 'tools', 'devbot.js'));

test('dev_balance_pacing', () => {
  const r = runDevBot({ seed: 1, hours: 12, sliceMs: 2000 });
  const h = m => (m == null ? null : +(m / 60).toFixed(2));
  assert.ok(r.endMin != null && r.endMin >= 360 && r.endMin <= 600, '엔딩 6~10시간: ' + h(r.endMin));
  assert.ok(r.logger >= 10 && r.logger <= 15, '첫 자동화 10~15분: ' + r.logger);
  const g = gapsOf(r.aha), md = median(g);
  assert.ok(md >= 40 && md <= 60, '아하 간격 중앙 40~60분: ' + md + ' ' + JSON.stringify(g));
  assert.ok(Math.max(...g) <= 90, '아하 간격 최대 90분: ' + Math.max(...g));
  for (const k of ['ship', 'logger', 'queue', 'patch', 'multi1', 'deploy', 'multi2', 'multi3', 'spd3', 'repair+cm', 'intern', 'ending']) assert.ok(r.aha.some(a => a.k === k), '아하 ' + k);
  // 자동화 순서: 로거(창을 꺼도) → 인턴(오프라인에도)
  const at = k => r.aha.find(a => a.k === k).min;
  assert.ok(at('logger') < at('deploy') && at('deploy') < at('intern'), 'logger < deploy < intern');
  assert.ok(r.offDevH > 0, '인턴 뒤 오프라인 개발이 실제로 돈다: ' + r.offDevH);
});
