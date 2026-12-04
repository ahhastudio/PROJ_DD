'use strict';
// 개발 도구 노드 트리 — 데이터만(규칙은 tree.js). DOM 없음. 근거: 설계서 5-4 · 5-4-1, 연구 06 §2 · §3.
//   한 줄: { id, br, x, y, pre, cond, later?, lvPre?, max, tier, eff, cap? }
//   br  가지 C 중심 · S 게임 속도 · A 개발 · Q 품질 · P 패치 대응 · U 사용자 · 판매
//   x,y 고정 격자(0~36 × 0~28). 가운데 core.laptop(18,12), 그 바로 위가 첫 노드 spd.clock. 왼쪽 위 A · 오른쪽 위 U · 왼쪽 아래 Q · 오른쪽 아래 P
//       큰 노드는 가로 3칸 · 세로 4칸 간격, 작은 노드는 부모 바로 옆 칸(부모를 Lv1 사면 열린다. 같은 가족 · 값 단계 −2(바닥 0) · 3~5레벨)
//   pre    처음 살 때 필요한 노드: 'id'(Lv1) | {id, lv} | {feat}(그 기능 배포)
//   lvPre  {레벨: pre 목록} — 그 레벨을 살 때 더 필요한 것
//   cond   null | 'firstCrash' | 'firstPatch' | 'act:<Fan.UNLOCK 키>' | 'stage:<n>' | 'ending' | 'soon'
//   later  cond가 'soon'일 때, Phase 2 작업이 'soon'을 지운 뒤 넣을 진짜 조건(null = 조건 없음)
//   max    레벨 수. 1(한 번 사기)은 새 동작 · 새 칸 · 대장 효과를 여는 노드뿐(설계서 5-4-1). 첫 줄 몇 개는 깊은 레벨(15레벨, add 목록: 앞 레벨이 크고 뒤는 +5%씩)
//          옛 저장 레벨이 잘리지 않게 max는 줄이지 않는다 — 효과를 쪼갤 때는 레벨당 add를 줄인다
//   tier   값 단계 0~7(CFG.nodeCost). 값 = nodeCost[단계] × 1.15^Lv (tree.js Dev.cost)
//   eff    레벨마다 더하는 효과: {fam, add}(add가 목록이면 레벨별 증가) | {flag}. cut 가족은 줄이는 크기를 양수로 적는다
//   cap    대장 노드(장 끝을 이끄는 노드)
//   cost0  첫 레벨 값(단계 값 대신). 로거만: 첫 자동화를 0:07쯤으로
//   costGrow  레벨마다 값이 오르는 배수(없으면 CFG.nodeCostMul 1.15). 깊은 레벨 노드만: 레벨이 많은 대신 값이 천천히 오른다
//   era    값 시대(CFG.nodeInf 배율) 직접 지정 — 없으면 tree.js Dev.nodeEra가 단계 · 선행에서 정한다
G.Dev = G.Dev || {};
{
  const N = (id, br, x, y, max, tier, pre, eff, o) => Object.assign({ id, br, x, y, pre, cond: null, max, tier, eff }, o || {});
  const soon = later => ({ cond: 'soon', later: later || null });
  G.Dev.NODES = [
    // ── C 중심 ──
    N('core.laptop', 'C', 18, 12, 1, 0, [], [{ flag: 'laptop' }]),
    N('core.nextgame', 'C', 18, 2, 1, 7, ['core.laptop'], [{ flag: 'nextgame' }], { cond: 'ending', cap: true }),
    // ── S 게임 속도: Lv n = gameSpeed n단계 개발 열기. 레벨마다 다른 가지를 하나씩 요구해 배속만 파지 못하게 한다 ──
    N('spd.clock', 'S', 18, 11, 7, 0, ['core.laptop'], [{ fam: 'spd.open', add: 1 }],
      { lvPre: { 2: [{ feat: 'gameSpeed' }], 3: ['us.button'], 4: ['qa.trycatch'], 5: ['pt.diff'], 6: ['us.pro'], 7: [{ id: 'ana.multi', lv: 3 }] } }),   // 템포 1차(2026-12-03): ×8은 다중 실행기 Lv3 뒤(Lv2 → 3)
    N('spd.smooth', 'S', 18, 8, 3, 3, [{ id: 'spd.clock', lv: 3 }], [{ fam: 'spd.risk', add: 0.05 }]),   // 프레임 보간기: 배속 과부하 −
    N('spd.cable', 'S', 17, 8, 3, 1, ['spd.smooth'], [{ fam: 'spd.risk', add: 0.05 }]),
    N('spd.paste', 'S', 19, 8, 3, 1, ['spd.smooth'], [{ fam: 'spd.risk', add: 0.05 }]),
    N('spd.auto', 'S', 16, 4, 1, 2, [{ id: 'spd.clock', lv: 2 }], [{ flag: 'spdAuto' }]),   // 배속 예약: 게임을 켜면 배속이 저절로 켜진다
    N('spd.stable', 'S', 18, 5, 3, 4, ['spd.smooth'], [{ fam: 'spd.halt', add: 0.1 }]),   // 배속 안정화: 배속 중 튕기면 멈춤 −
    N('spd.battery', 'S', 17, 5, 3, 2, ['spd.stable'], [{ fam: 'spd.halt', add: 0.1 }]),
    N('spd.avr', 'S', 19, 5, 3, 2, ['spd.stable'], [{ fam: 'spd.halt', add: 0.05 }]),
    // ── A 개발(v2: 시간으로 진행. 판타지 행동과 상관없다) ──
    N('ana.postit', 'A', 15, 11, 15, 0, ['core.laptop'], [{ fam: 'dev.speed', add: [0.2, 0.2, 0.2, ...Array(12).fill(0.05)] }], { costGrow: 1.06 }),   // 깊은 레벨: 앞 3레벨은 옛 값, 뒤는 +5%씩
    N('ana.logger', 'A', 12, 11, 1, 1, ['ana.postit'], [{ flag: 'logger' }], { cost0: 30, era: 0 }),   // 첫 자동화: 게임 창을 꺼도 개발이 돈다. 값 30(T1 150 대신) → 첫 배포 직후 0:07쯤
    N('ana.logbuf', 'A', 9, 11, 5, 1, ['ana.logger'], [{ fam: 'dev.speed', add: 0.05 }]),
    N('ana.ssd', 'A', 9, 10, 3, 0, ['ana.logbuf'], [{ fam: 'dev.speed', add: 0.05 }]),
    N('ana.queue', 'A', 6, 11, 3, 2, ['ana.logbuf'], [{ fam: 'queue', add: 1 }]),
    N('ana.pattern', 'A', 9, 15, 3, 3, ['ana.logbuf'], [{ fam: 'need.new', add: 0.05 }]),
    N('ana.study', 'A', 10, 15, 3, 1, ['ana.pattern'], [{ fam: 'need.new', add: 0.05 }]),
    N('ana.dict', 'A', 6, 15, 3, 4, ['ana.pattern'], [{ fam: 'need.step', add: 0.05 }]),
    N('ana.notes', 'A', 6, 14, 3, 2, ['ana.dict'], [{ fam: 'need.step', add: 0.05 }]),
    N('ana.keys', 'A', 6, 16, 3, 2, ['ana.dict'], [{ fam: 'need.step', add: 0.05 }]),
    N('ana.reuse', 'A', 3, 15, 3, 4, ['ana.dict'], [{ fam: 'need.reuse', add: 0.1 }]),   // 같은 묶음 두 번째 기능부터
    N('ana.tmpl', 'A', 3, 14, 3, 2, ['ana.reuse'], [{ fam: 'need.reuse', add: 0.05 }]),
    N('ana.plugin', 'A', 3, 16, 3, 2, ['ana.reuse'], [{ fam: 'need.reuse', add: 0.05 }]),
    N('ana.stuck', 'A', 15, 7, 3, 1, ['ana.postit'], [{ fam: 'dev.high', add: 0.15 }]),   // 높은 단계 기능 속도
    N('ana.qna', 'A', 15, 6, 3, 0, ['ana.stuck'], [{ fam: 'dev.high', add: 0.1 }]),
    N('ana.coffee', 'A', 16, 7, 3, 0, ['ana.stuck'], [{ fam: 'dev.high', add: 0.05 }]),
    N('ana.focus', 'A', 12, 7, 3, 2, ['ana.logger'], [{ fam: 'dev.focus', add: 0.3 }]),   // 칸 1(첫 칸)만
    N('ana.chair', 'A', 13, 7, 3, 0, ['ana.focus'], [{ fam: 'dev.focus', add: 0.2 }]),
    N('ana.deploy', 'A', 12, 3, 1, 4, ['ana.focus'], [{ flag: 'autoDeploy' }]),   // 완성하면 저절로 배포
    // 두드리기 가속 강화(2026-12-04 polish): 개발 도구를 누르거나 치면 ×2 · 3초 → 손목 받침대 ×3 → 연습용 키캡 ×4, 메트로놈 +1초씩(최대 6초).
    //   값은 시대 3(1:00 무렵 살 만한 값 — 두드리는 사람은 일찍 산다). 봇은 두드리지 않으니 이 노드들을 사지 않는다(tools/devbot.js TAP_ONLY, 템포 그대로)
    N('ana.tap', 'A', 15, 15, 2, 2, ['ana.postit'], [{ fam: 'tap.mul', add: 0.5 }], { era: 3 }),
    N('ana.tapcap', 'A', 16, 15, 4, 0, ['ana.tap'], [{ fam: 'tap.mul', add: 0.25 }], { era: 3 }),
    N('ana.tapsec', 'A', 12, 15, 3, 1, ['ana.tap'], [{ fam: 'tap.ms', add: 1000 }], { era: 3 }),
    // 다중 실행기 = 동시 개발 칸 1 → 2 · 4 · 8
    N('ana.multi', 'A', 9, 7, 3, 3, ['ana.focus'], [{ fam: 'slots', add: [1, 2, 4] }],
      { lvPre: { 2: ['qa.buffer'], 3: [{ id: 'qa.changelog', lv: 3 }] } }),
    N('ana.intern', 'A', 6, 7, 1, 6, [{ id: 'ana.multi', lv: 3 }, 'ana.queue'], [{ flag: 'intern' }], { cap: true }),   // 오프라인에도 100%
    N('ana.night', 'A', 3, 7, 3, 4, ['ana.intern'], [{ fam: 'dev.offH', add: 0.5 }]),   // 오프라인 개발 상한 +시간
    N('ana.storage', 'A', 3, 6, 5, 2, ['ana.night'], [{ fam: 'dev.offH', add: 0.15 }]),
    N('ana.remote', 'A', 3, 8, 5, 2, ['ana.night'], [{ fam: 'dev.offH', add: 0.15 }]),
    // ── Q 품질(Task 11) ──
    N('qa.trycatch', 'Q', 15, 19, 3, 1, ['core.laptop'], [{ fam: 'gauge.rate', add: 0.05 }], { cond: 'firstCrash' }),
    N('qa.fan', 'Q', 16, 19, 3, 0, ['qa.trycatch'], [{ fam: 'gauge.rate', add: 0.05 }]),
    N('qa.restart', 'Q', 12, 19, 2, 2, ['qa.trycatch'], [{ fam: 'halt.ms', add: -12000 }]),
    N('qa.timer', 'Q', 12, 18, 4, 0, ['qa.restart'], [{ fam: 'halt.ms', add: -4000 }]),
    N('qa.throttle', 'Q', 15, 23, 1, 2, ['qa.trycatch'], [{ flag: 'throttle' }]),
    N('qa.testbot', 'Q', 9, 19, 3, 3, ['qa.restart'], [{ fam: 'rating.hit', add: 0.1 }]),
    N('qa.phones', 'Q', 9, 18, 3, 1, ['qa.testbot'], [{ fam: 'rating.hit', add: 0.05 }]),
    N('qa.pro', 'Q', 9, 20, 3, 1, ['qa.testbot'], [{ fam: 'rating.hit', add: 0.05 }]),
    N('qa.stab', 'Q', 12, 23, 3, 3, ['qa.throttle'], [{ fam: 'gauge.rate', add: 0.1 }, { flag: 'riskTable' }]),
    N('qa.buffer', 'Q', 9, 26, 2, 4, ['qa.stab'], [{ fam: 'gauge.lump', add: 0.1 }]),
    N('qa.cord', 'Q', 9, 25, 3, 2, ['qa.buffer'], [{ fam: 'gauge.lump', add: 0.05 }]),
    N('qa.breaker', 'Q', 10, 26, 3, 2, ['qa.buffer'], [{ fam: 'gauge.lump', add: 0.05 }]),
    N('qa.beta', 'Q', 7, 23, 1, 4, ['qa.testbot', 'qa.stab'], [{ flag: 'beta' }]),
    N('qa.changelog', 'Q', 6, 19, 3, 4, ['qa.testbot'], [{ fam: 'rating.rec', add: 0.25 }]),
    N('qa.thumb', 'Q', 6, 18, 3, 2, ['qa.changelog'], [{ fam: 'rating.rec', add: 0.15 }]),
    N('qa.proof', 'Q', 6, 20, 3, 2, ['qa.changelog'], [{ fam: 'rating.rec', add: 0.1 }]),
    N('qa.replies', 'Q', 3, 19, 2, 5, ['qa.changelog'], [{ fam: 'event.hit', add: 0.1 }]),
    N('qa.emoji', 'Q', 3, 18, 3, 3, ['qa.replies'], [{ fam: 'event.hit', add: 0.05 }]),
    N('qa.calm', 'Q', 2, 19, 3, 3, ['qa.replies'], [{ fam: 'event.hit', add: 0.05 }]),
    N('qa.feature', 'Q', 3, 26, 1, 6, ['qa.buffer', 'qa.replies'], [{ flag: 'feature' }, { fam: 'gauge.decay', add: 1 }], { cap: true, cost0: 90000 }),   // 템포 1차(2026-12-03): 77000 → 90000
    // ── P 패치 대응(Task 12) ──
    N('pt.diff', 'P', 21, 19, 3, 2, ['core.laptop'], [{ fam: 'need.fix', add: 0.1 }, { flag: 'diff' }], { cond: 'firstPatch' }),
    N('pt.tracer', 'P', 24, 19, 3, 3, ['pt.diff'], [{ fam: 'need.fix', add: 0.05 }]),
    N('pt.archive', 'P', 24, 18, 3, 1, ['pt.tracer'], [{ fam: 'need.fix', add: 0.05 }]),
    N('pt.scan', 'P', 27, 19, 3, 3, ['pt.tracer'], [{ fam: 'patch.break', add: 0.05 }]),
    N('pt.watch', 'P', 27, 18, 3, 1, ['pt.scan'], [{ fam: 'patch.break', add: 0.05 }]),
    N('pt.notice', 'P', 21, 23, 1, 3, ['pt.diff'], [{ flag: 'notice' }], { cost0: 8600 }),   // 템포 1차(2026-12-03): 6300 → 8600
    N('pt.hotfix', 'P', 27, 23, 2, 4, ['pt.tracer'], [{ fam: 'patch.loss', add: 0.1 }]),
    N('pt.coupon', 'P', 27, 24, 3, 2, ['pt.hotfix'], [{ fam: 'patch.loss', add: 0.05 }]),
    N('pt.status', 'P', 26, 23, 3, 2, ['pt.hotfix'], [{ fam: 'patch.loss', add: 0.05 }]),
    N('pt.repairfirst', 'P', 24, 23, 1, 4, ['pt.notice', 'ana.queue'], [{ flag: 'repairFirst' }]),
    N('pt.autofix', 'P', 30, 19, 3, 5, ['pt.repairfirst', 'pt.scan'], [{ fam: 'fix.idle', add: 0.5 }]),
    N('pt.oncall', 'P', 30, 18, 3, 3, ['pt.autofix'], [{ fam: 'fix.idle', add: 0.5 }]),
    N('pt.skipupdate', 'P', 30, 23, 2, 5, ['pt.hotfix'], [{ fam: 'patch.rating', add: 0.1 }]),
    N('pt.oldver', 'P', 30, 24, 3, 3, ['pt.skipupdate'], [{ fam: 'patch.rating', add: 0.05 }]),
    N('pt.faq', 'P', 30, 22, 3, 3, ['pt.skipupdate'], [{ fam: 'patch.rating', add: 0.05 }]),
    N('pt.ahead', 'P', 33, 21, 1, 7, ['pt.autofix', 'pt.skipupdate'], [{ flag: 'ahead' }], { cap: true, cost0: 180000 }),   // 템포 1차(2026-12-03): 560000 → 180000
    // ── U 사용자 · 판매 ──
    N('us.button', 'U', 21, 11, 3, 0, ['core.laptop'], [{ fam: 'users.mul', add: 0.3 }]),
    N('us.ramen', 'U', 21, 7, 15, 1, ['core.laptop'], [{ fam: 'price', add: [0.25, 0.25, 0.25, 0.25, ...Array(11).fill(0.05)] }], { costGrow: 1.06 }),   // 깊은 레벨: 앞 4레벨은 옛 값
    N('us.vault', 'U', 21, 3, 5, 1, ['us.ramen'], [{ fam: 'offline.h', add: 0.3 }]),
    N('us.billing', 'U', 22, 3, 5, 0, ['us.vault'], [{ fam: 'offline.h', add: 0.2 }]),
    N('us.hype', 'U', 24, 11, 3, 2, ['us.button'], [{ fam: 'users.grow', add: 0.3 }]),
    N('us.sns', 'U', 24, 10, 3, 0, ['us.hype'], [{ fam: 'users.grow', add: 0.2 }]),
    N('us.vote', 'U', 21, 15, 1, 2, ['us.button'], [{ flag: 'vote' }], { cost0: 2100 }),   // 템포 1차(2026-12-03): 2000 → 2100
    N('us.howto', 'U', 24, 15, 3, 3, ['us.hype'], [{ fam: 'users.burst', add: 0.15 }]),
    N('us.blog', 'U', 24, 16, 3, 1, ['us.howto'], [{ fam: 'users.burst', add: 0.15 }]),
    N('us.lang1', 'U', 27, 11, 2, 3, ['us.hype'], [{ fam: 'users.cap', add: 0.2 }]),
    N('us.font', 'U', 27, 10, 3, 1, ['us.lang1'], [{ fam: 'users.cap', add: 0.1 }]),
    N('us.local', 'U', 27, 12, 3, 1, ['us.lang1'], [{ fam: 'users.cap', add: 0.1 }]),
    N('us.pro', 'U', 24, 7, 3, 3, ['us.ramen', 'us.vote'], [{ fam: 'price', add: 0.25 }]),
    N('us.badge', 'U', 24, 6, 3, 1, ['us.pro'], [{ fam: 'price', add: 0.1 }]),
    N('us.theme', 'U', 24, 8, 3, 1, ['us.pro'], [{ fam: 'price', add: 0.05 }]),
    N('us.mirror', 'U', 30, 11, 3, 4, ['us.lang1'], [{ fam: 'users.cap', add: 0.5 }]),
    N('us.cdn', 'U', 30, 10, 3, 2, ['us.mirror'], [{ fam: 'users.cap', add: 0.3 }]),
    N('us.backup', 'U', 30, 12, 3, 2, ['us.mirror'], [{ fam: 'users.cap', add: 0.2 }]),
    N('us.cm', 'U', 27, 15, 1, 4, ['us.howto'], [{ flag: 'cm' }], { cost0: 21000 }),   // 사건 자동 응답(story.js)
    N('us.lifetime', 'U', 27, 7, 3, 4, ['us.pro'], [{ fam: 'users.lump', add: 15 }]),   // 새 사용자 1명 = 단가 n초치 일시금
    N('us.gift', 'U', 27, 6, 5, 2, ['us.lifetime'], [{ fam: 'users.lump', add: 6 }]),
    N('us.early', 'U', 27, 8, 5, 2, ['us.lifetime'], [{ fam: 'users.lump', add: 3 }]),
    N('us.proplus', 'U', 30, 7, 2, 5, ['us.lifetime'], [{ fam: 'price.pro', add: 0.2 }]),
    N('us.vip', 'U', 30, 6, 3, 3, ['us.proplus'], [{ fam: 'price.pro', add: 0.1 }]),
    N('us.merch', 'U', 30, 8, 3, 3, ['us.proplus'], [{ fam: 'price.pro', add: 0.1 }]),
    N('us.lang2', 'U', 33, 11, 2, 5, ['us.mirror'], [{ fam: 'users.cap', add: 0.4 }]),
    N('us.voice', 'U', 33, 12, 3, 3, ['us.lang2'], [{ fam: 'users.cap', add: 0.2 }]),
    N('us.region', 'U', 34, 11, 3, 3, ['us.lang2'], [{ fam: 'users.cap', add: 0.2 }]),
    N('us.meme', 'U', 30, 15, 1, 5, ['us.cm'], [{ flag: 'meme' }]),   // 별점 테러 → 사용자 +(story.js)
    N('us.thatapp', 'U', 33, 7, 1, 7, ['us.proplus', 'us.lang2', 'us.meme'], [{ fam: 'users.top', add: 1 }, { flag: 'thatapp' }], { cap: true, cost0: 420000 }),   // 템포 1차(2026-12-03): 560000 → 420000(엔딩 시각)
  ];
  G.Dev.NODE = {};
  for (const n of G.Dev.NODES) G.Dev.NODE[n.id] = n;
  // 가족 종류: mul = 1 + Σ · cut = max(0.1, 1 − Σ) · add = Σ · flag = 하나라도. 가족 안은 더하고, 공식에서 가족끼리 곱한다
  G.Dev.FAMS = Object.assign(G.Dev.FAMS || {}, {
    'dev.speed': 'mul', 'dev.focus': 'mul', 'dev.high': 'mul', 'dev.offH': 'add', queue: 'add', slots: 'add', 'spd.open': 'add',
    'need.new': 'cut', 'need.step': 'cut', 'need.reuse': 'cut', 'need.fix': 'cut', 'spd.risk': 'cut', 'spd.halt': 'cut',
    'gauge.rate': 'cut', 'gauge.lump': 'cut', 'gauge.decay': 'mul', 'halt.ms': 'add', 'rating.hit': 'cut', 'rating.rec': 'mul', 'event.hit': 'cut',
    'patch.break': 'cut', 'patch.loss': 'cut', 'patch.rating': 'cut', 'fix.idle': 'add',
    'users.mul': 'mul', 'users.top': 'mul', 'users.cap': 'mul', 'users.grow': 'mul', 'users.burst': 'add', 'users.lump': 'add',
    price: 'mul', 'price.pro': 'mul', 'offline.h': 'add', 'tap.mul': 'add', 'tap.ms': 'add',
  });
  for (const n of G.Dev.NODES) for (const e of n.eff) if (e.flag) G.Dev.FAMS[e.flag] = 'flag';
}
