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
  // 템포 1차(2026-12-03)부터 걸음은 아래 「새로운 것」 공백으로 잰다 — 옛 아하 12개 중앙은 20분까지 허용(봇 24분)
  assert.ok(md >= 20 && md <= 45, '아하 간격 중앙 20~45분: ' + md + ' ' + JSON.stringify(g));
  assert.ok(Math.max(...g) <= 70, '아하 간격 최대 70분: ' + Math.max(...g));
  for (const k of ['ship', 'logger', 'queue', 'patch', 'multi1', 'deploy', 'multi2', 'multi3', 'spd3', 'repair+cm', 'intern', 'ending']) assert.ok(r.aha.some(a => a.k === k), '아하 ' + k);
  // 자동화 순서: 로거(창을 꺼도) → 인턴(오프라인에도)
  const at = k => r.aha.find(a => a.k === k).min;
  assert.ok(at('ship') <= at('logger') && at('logger') < at('queue'), 'ship <= logger < queue');
  assert.ok(at('logger') < at('deploy') && at('deploy') < at('intern'), 'logger < deploy < intern');
  assert.ok(r.offDevH > 0, '인턴 뒤 오프라인 개발이 실제로 돈다: ' + r.offDevH);
  // 템포 1차(설계서 2026-12-03-dev-tempo-design.md): 첫 배포 → 엔딩 사이 「새로운 것」 · 「큰 순간」 최대 공백(봇 분)
  //   목표는 6분 · 35분이지만 새 기능 없이는 닿지 못한다(1차 결과: 31 → 24분, 80 → 67분).
  //   남은 큰 공백: 4:06 무적 → 4:30 배속 ×8(24분) — 사용자가 상한(6만)에 닿은 뒤라 요청(ask)으로 펼칠 수 없고, 막바지 구매는 접속 시작(40분마다 오프라인 수입)에 몰린다.
  //   큰 순간은 1차 정의(사용률 4 · 배속 3 = 7개)로는 323분을 고르게 나눠도 40분이 바닥 — 2차 작업 환경 업그레이드(4~5개)가 35분 아래로 내린다.
  const tp = r.tempo;
  assert.ok(tp.n >= 55, '새로운 것 개수: ' + tp.n);
  assert.ok(tp.novel.max <= 25, '새로운 것 최대 공백 ≤ 25분(목표 6): ' + tp.novel.max + ' @' + tp.novel.at);
  assert.ok(tp.big.max <= 70, '큰 순간 최대 공백 ≤ 70분(목표 35, 2차에서): ' + tp.big.max + ' @' + tp.big.at);
});
