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
  // 2026-12-03 엔딩 시간 확정(설계서): $5 방치형 보통 4~8시간, 사람 ≈ 봇 × 1.3~1.5 → 봇 목표 5:15~5:45(이 시험은 여유를 두고 5~6.5시간).
  //   첫 자동화(로거)는 13분이 늦다는 판단으로 0:06~0:08. 아하 간격은 곡선을 0.7배로 줄인 만큼 함께 줄였다(봇 25~45분 ≈ 사람 30~60분)
  assert.ok(r.endMin != null && r.endMin >= 300 && r.endMin <= 390, '엔딩 5~6.5시간: ' + h(r.endMin));
  assert.ok(r.logger >= 5 && r.logger <= 9, '첫 자동화 5~9분: ' + r.logger);
  const g = gapsOf(r.aha), md = median(g);
  assert.ok(md >= 25 && md <= 45, '아하 간격 중앙 25~45분: ' + md + ' ' + JSON.stringify(g));
  assert.ok(Math.max(...g) <= 70, '아하 간격 최대 70분: ' + Math.max(...g));
  for (const k of ['ship', 'logger', 'queue', 'patch', 'multi1', 'deploy', 'multi2', 'multi3', 'spd3', 'repair+cm', 'intern', 'ending']) assert.ok(r.aha.some(a => a.k === k), '아하 ' + k);
  // 자동화 순서: 로거(창을 꺼도) → 인턴(오프라인에도)
  const at = k => r.aha.find(a => a.k === k).min;
  assert.ok(at('ship') <= at('logger') && at('logger') < at('queue'), 'ship <= logger < queue');
  assert.ok(at('logger') < at('deploy') && at('deploy') < at('intern'), 'logger < deploy < intern');
  assert.ok(r.offDevH > 0, '인턴 뒤 오프라인 개발이 실제로 돈다: ' + r.offDevH);
});
