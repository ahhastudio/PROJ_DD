'use strict';
// 개발자 메타 밸런스 — 「자기 트레이너를 쓰는 플레이어」 봇(tools/devbot.js) 시드 1 한 판(조각 2000ms).
// v2(시간 개발): 8시드 표는 node tools/devbot.js --seeds=1-8 --hours=12 로 따로 잰다(v2 설계서 「측정」).
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { runDevBot, gapsOf, median } = require(path.join(__dirname, '..', 'tools', 'devbot.js'));
const G_ENV_BIGS = require('./helpers').loadAll().Dev.ENV.filter(e => e.big).length;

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
  // 템포(설계서 2026-12-03-dev-tempo-design.md): 첫 배포 → 엔딩 사이 「새로운 것」 · 「큰 순간」 최대 공백(봇 분). 목표 6분 · 35분.
  //   1차(배치)로 31 → 24분 · 80 → 67분, 2차(새 사건 11개 · 작업 환경 업그레이드 6번 · 책상 소품 33개)로 6분 · 31분.
  //   작업 환경 걸음(env.js)은 누적 매출 문턱이라 효과가 없다 — 공백이 다시 벌어지면 그 문턱을 옮긴다(봇 --tempo로 자리를 본다)
  const tp = r.tempo;
  assert.ok(tp.n >= 100, '새로운 것 개수: ' + tp.n);
  assert.ok(tp.novel.max <= 6, '새로운 것 최대 공백 ≤ 6분: ' + tp.novel.max + ' @' + tp.novel.at);
  assert.ok(tp.big.max <= 35, '큰 순간 최대 공백 ≤ 35분: ' + tp.big.max + ' @' + tp.big.at);
  assert.ok(r.nov.filter(x => x.kind === 'env' && x.big).length === G_ENV_BIGS, '작업 환경 업그레이드가 모두 엔딩 전에');
  // 자동 관리 = 트레이너 기능 4개(2026-12-03 설계서): 봇이 개발 · 배포하고 켠다 — 받기 → 운영 → 성장 → 곁 콘텐츠 순, 엔딩 전에
  const AUTO = ['autoClaim', 'autoOps', 'autoGrow', 'autoSide'];
  for (const id of AUTO) {
    assert.ok(r.nov.some(x => x.k === 'feat:' + id), '배포 ' + id);
    assert.ok(r.autoOn[id] != null && r.autoOn[id] <= r.endMin, '켬 ' + id + ' ' + r.autoOn[id]);
  }
  const shipAt = id => r.nov.find(x => x.k === 'feat:' + id).min;
  for (let i = 1; i < AUTO.length; i++) assert.ok(shipAt(AUTO[i]) > shipAt(AUTO[i - 1]), '순서 ' + AUTO.map(shipAt));
  // 뻥튀기 경제 · PC 부품 구매(2026-12-04 설계서): 봇이 큰 부품 8개를 순서대로 엔딩 전에 산다. 첫 부품(LCD)은 10분 안
  const G2 = require('./helpers').loadAll();
  assert.deepStrictEqual(r.parts.map(p => p.id), [...G2.Dev.PARTS.map(e => e.id)], '부품 순서 ' + JSON.stringify(r.parts));
  assert.ok(r.parts.every(p => p.min <= r.endMin), '부품은 엔딩 전에');
  assert.ok(r.parts[0].min <= 10, 'LCD ≤ 10분: ' + r.parts[0].min);
  // 본편 플레이어 단계를 모두 지나 1억에서 엔딩
  assert.strictEqual(r.nov.filter(x => x.kind === 'pb').length, G2.Dev.PB.length - 1, '플레이어 단계 모두');
  // 초당 수입은 지수처럼 큰다(설계서 「만든 것」 기준): 10분에 첫 배포 시세($0.32)의 1.5배 이상(처음 10분 안에 오른다),
  //   4시간 ≥ 10분 × 1000, 그리고 1시간마다 앞 시간의 1.3배 이상(정체 없이 계속 커진다 — 2:20~4:15 플레이어 단계 사이가 가장 느리다)
  const inc = m => (r.incs.find(x => x.min === m) || {}).inc;
  assert.ok(inc(10) >= 0.5, '10분 수입: ' + inc(10));
  assert.ok(inc(240) >= 1000 * inc(10), '4시간 ≥ 10분 × 1000: ' + inc(240) + ' / ' + inc(10));
  for (const h of [120, 180, 240, 300]) assert.ok(inc(h) >= 1.3 * inc(h - 60), h + '분 수입이 한 시간 전의 1.3배 이상: ' + inc(h) + ' / ' + inc(h - 60));
});
