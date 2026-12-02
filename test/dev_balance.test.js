'use strict';
// 개발자 메타 밸런스 — 「자기 트레이너를 쓰는 플레이어」 봇(tools/devbot.js) 시드 1 한 판(조각 2000ms).
// 8시드 표는 node tools/devbot.js --seeds=1-8 --hours=12 로 따로 잰다(메타 설계서 8절).
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { runDevBot, gapsOf, median } = require(path.join(__dirname, '..', 'tools', 'devbot.js'));

test('dev_balance_pacing', () => {
  const { performance } = require('perf_hooks'), t0 = performance.now();   // 단조 시계(WSL 벽시계가 튀어도)
  const r = runDevBot({ seed: 1, hours: 12, sliceMs: 2000 });
  const ms = performance.now() - t0;
  assert.ok(ms < 30000, '30초 안: ' + Math.round(ms) + 'ms');
  const h = m => (m == null ? null : +(m / 60).toFixed(2));
  assert.ok(r.endMin != null && r.endMin >= 360 && r.endMin <= 600, '엔딩 6~10시간: ' + h(r.endMin));
  assert.ok(r.logger >= 10 && r.logger <= 15, '첫 자동화 10~15분: ' + r.logger);
  assert.ok(r.autoOver != null && r.autoOver >= 120 && r.autoOver <= 180, '자동 > 손 2~3시간: ' + h(r.autoOver));
  const g = gapsOf(r.aha), md = median(g);
  assert.ok(md >= 40 && md <= 60, '아하 간격 중앙 40~60분: ' + md + ' ' + JSON.stringify(g));
  assert.ok(Math.max(...g) <= 90, '아하 간격 최대 90분: ' + Math.max(...g));
  for (const k of ['ship', 'logger', 'queue', 'patch', 'multi1', 'multi2', 'multi3', 'spd3', 'repair+cm', 'intern', 'ending']) assert.ok(r.aha.some(a => a.k === k), '아하 ' + k);
});
