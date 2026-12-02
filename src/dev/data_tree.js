'use strict';
// 개발 도구 노드 트리 — 데이터만(규칙은 tree.js). DOM 없음. 근거: 설계서 5-4 · 5-4-1, 연구 06 §2 · §3.
//   한 줄: { id, br, x, y, pre, cond, later?, lvPre?, max, tier, eff, cap? }
//   br  가지 C 중심 · S 게임 속도 · A 분석 자동화 · Q 품질 · P 패치 대응 · U 사용자 · 판매
//   x,y 고정 격자(0~24 × 0~14). 가운데 core.laptop(12,8), 그 바로 위가 첫 노드 spd.clock. 왼쪽 위 A · 오른쪽 위 U · 왼쪽 아래 Q · 오른쪽 아래 P
//   pre    처음 살 때 필요한 노드: 'id'(Lv1) | {id, lv} | {feat}(그 기능 배포)
//   lvPre  {레벨: pre 목록} — 그 레벨을 살 때 더 필요한 것
//   cond   null | 'firstCrash' | 'firstPatch' | 'act:<Fan.UNLOCK 키>' | 'stage:<n>' | 'ending' | 'soon'
//   later  cond가 'soon'일 때, Phase 2 작업이 'soon'을 지운 뒤 넣을 진짜 조건(null = 조건 없음)
//   max    레벨 수. 1(한 번 사기)은 새 동작 · 새 칸 · 대장 효과를 여는 노드뿐(설계서 5-4-1)
//   tier   값 단계 0~7(CFG.nodeCost). 값 = nodeCost[단계] × 1.15^Lv (tree.js Dev.cost)
//   eff    레벨마다 더하는 효과: {fam, add}(add가 목록이면 레벨별 증가) | {flag}. cut 가족은 줄이는 크기를 양수로 적는다
//   cap    대장 노드(장 끝을 이끄는 노드)
G.Dev = G.Dev || {};
{
  const N = (id, br, x, y, max, tier, pre, eff, o) => Object.assign({ id, br, x, y, pre, cond: null, max, tier, eff }, o || {});
  const soon = later => ({ cond: 'soon', later: later || null });
  const mac = (grp, x, y, tier, pre, later) =>
    N('ana.m.' + grp, 'A', x, y, 5, tier, pre, [{ fam: 'ana.macro.' + grp, add: 1 }], soon(later));
  G.Dev.NODES = [
    // ── C 중심 ──
    N('core.laptop', 'C', 12, 8, 1, 0, [], [{ flag: 'laptop' }]),
    N('core.nextgame', 'C', 12, 2, 1, 7, ['core.laptop'], [{ flag: 'nextgame' }], { cond: 'ending', cap: true }),
    // ── S 게임 속도: Lv n = gameSpeed n단계 분석 열기. 레벨마다 다른 가지를 하나씩 요구해 배속만 파지 못하게 한다 ──
    N('spd.clock', 'S', 12, 7, 7, 0, ['core.laptop'], [{ fam: 'spd.open', add: 1 }],
      { lvPre: { 2: [{ feat: 'gameSpeed' }], 3: ['us.button'], 4: ['qa.trycatch'], 5: ['pt.diff'], 6: ['us.pro'], 7: [{ id: 'ana.multi', lv: 2 }] } }),
    N('spd.smooth', 'S', 12, 5, 3, 3, [{ id: 'spd.clock', lv: 3 }], [{ fam: 'spd.risk', add: 0.15 }], soon()),   // Task 11: 배속 위험
    // ── A 분석 자동화 ──
    N('ana.postit', 'A', 10, 7, 5, 0, ['core.laptop'], [{ fam: 'ana.hand', add: 0.5 }]),
    N('ana.logger', 'A', 8, 7, 1, 1, ['ana.postit'], [{ flag: 'logger' }, { fam: 'ana.idle', add: 1 }]),   // 첫 자동화
    N('ana.logbuf', 'A', 6, 7, 5, 1, ['ana.logger'], [{ fam: 'ana.idle', add: 0.5 }]),
    N('ana.stuck', 'A', 10, 5, 3, 1, ['ana.postit'], [{ fam: 'ana.wall', add: 1 }]),
    N('ana.queue', 'A', 4, 7, 3, 2, ['ana.logbuf'], [{ fam: 'queue', add: 1 }]),
    N('ana.pattern', 'A', 6, 9, 3, 3, ['ana.logbuf'], [{ fam: 'need.new', add: 0.1 }]),
    N('ana.dict', 'A', 4, 9, 3, 4, ['ana.pattern'], [{ fam: 'need.step', add: 0.1 }]),
    // 매크로(Task 13): Lv1 = 그 묶음 자동 행동 켜기, Lv당 ana.macro.<grp> +1. 짝 행동이 판타지에서 열려야 효과(later)
    mac('battle', 8, 5, 2, ['ana.logger']),
    mac('supply', 6, 5, 2, ['ana.logger']),
    mac('gold', 8, 3, 2, ['ana.m.battle']),
    mac('recruit', 6, 3, 3, ['ana.m.supply'], 'act:recruit'),
    mac('bounty', 4, 3, 3, ['ana.m.supply'], 'act:quests'),
    mac('pay', 5, 2, 3, ['ana.m.recruit']),
    mac('duel', 8, 1, 4, ['ana.m.gold'], 'act:duel'),
    mac('lose', 10, 3, 4, ['ana.m.battle', 'ana.stuck']),
    mac('chores', 4, 1, 5, ['ana.m.bounty', 'ana.m.duel'], 'act:delve'),
    // 다중 실행기 = 동시 개발 칸 1 → 2 · 4 · 8 (Task 13)
    N('ana.multi', 'A', 7, 4, 3, 3, ['ana.m.battle', 'ana.m.supply'], [{ fam: 'slots', add: [1, 2, 4] }],
      Object.assign({ lvPre: { 2: ['qa.stab'], 3: ['qa.beta'] } }, soon())),
    N('ana.intern', 'A', 2, 5, 1, 7, ['ana.m.chores', { id: 'ana.multi', lv: 3 }, 'ana.queue'],
      [{ fam: 'ana.macro', add: 1 }, { flag: 'intern' }], Object.assign({ cap: true }, soon())),
    // ── Q 품질(Task 11) ──
    N('qa.trycatch', 'Q', 10, 11, 3, 1, ['core.laptop'], [{ fam: 'gauge.rate', add: 0.1 }], soon('firstCrash')),
    N('qa.restart', 'Q', 8, 11, 2, 2, ['qa.trycatch'], [{ fam: 'halt.ms', add: -20000 }], soon()),
    N('qa.throttle', 'Q', 10, 13, 1, 2, ['qa.trycatch'], [{ flag: 'throttle' }], soon()),
    N('qa.testbot', 'Q', 6, 11, 3, 3, ['qa.restart'], [{ fam: 'rating.hit', add: 0.2 }], soon()),
    N('qa.stab', 'Q', 8, 13, 3, 3, ['qa.throttle'], [{ fam: 'gauge.rate', add: 0.1 }, { flag: 'riskTable' }], soon()),
    N('qa.buffer', 'Q', 6, 14, 2, 4, ['qa.stab'], [{ fam: 'gauge.lump', add: 0.25 }], soon()),
    N('qa.beta', 'Q', 5, 13, 1, 4, ['qa.testbot', 'qa.stab'], [{ flag: 'beta' }], soon()),
    N('qa.changelog', 'Q', 4, 11, 3, 4, ['qa.testbot'], [{ fam: 'rating.rec', add: 0.5 }], soon()),
    N('qa.replies', 'Q', 2, 11, 2, 5, ['qa.changelog'], [{ fam: 'event.hit', add: 0.25 }], soon()),
    N('qa.feature', 'Q', 2, 14, 1, 6, ['qa.buffer', 'qa.replies'], [{ flag: 'feature' }, { fam: 'gauge.decay', add: 1 }], Object.assign({ cap: true }, soon())),
    // ── P 패치 대응(Task 12) ──
    N('pt.diff', 'P', 14, 11, 3, 2, ['core.laptop'], [{ fam: 'need.fix', add: 0.1 }, { flag: 'diff' }], soon('firstPatch')),
    N('pt.tracer', 'P', 16, 11, 3, 3, ['pt.diff'], [{ fam: 'need.fix', add: 0.1 }], soon()),
    N('pt.scan', 'P', 18, 11, 3, 3, ['pt.tracer'], [{ fam: 'patch.break', add: 0.1 }], soon()),
    N('pt.notice', 'P', 14, 13, 1, 3, ['pt.diff'], [{ flag: 'notice' }], soon()),
    N('pt.hotfix', 'P', 18, 13, 2, 4, ['pt.tracer'], [{ fam: 'patch.loss', add: 0.25 }], soon()),
    N('pt.repairfirst', 'P', 16, 13, 1, 4, ['pt.notice', 'ana.queue'], [{ flag: 'repairFirst' }], soon()),
    N('pt.autofix', 'P', 20, 11, 3, 5, ['pt.repairfirst', 'pt.scan'], [{ fam: 'fix.idle', add: 1 }], soon()),
    N('pt.skipupdate', 'P', 20, 13, 2, 5, ['pt.hotfix'], [{ fam: 'patch.rating', add: 0.25 }], soon()),
    N('pt.ahead', 'P', 22, 12, 1, 7, ['pt.autofix', 'pt.skipupdate'], [{ flag: 'ahead' }], Object.assign({ cap: true }, soon())),
    // ── U 사용자 · 판매 ──
    N('us.button', 'U', 14, 7, 3, 0, ['core.laptop'], [{ fam: 'users.mul', add: 0.3 }]),
    N('us.ramen', 'U', 14, 5, 5, 1, ['core.laptop'], [{ fam: 'price', add: 0.25 }]),
    N('us.vault', 'U', 14, 3, 5, 1, ['us.ramen'], [{ fam: 'offline.h', add: 2 }]),
    N('us.hype', 'U', 16, 7, 3, 2, ['us.button'], [{ fam: 'users.grow', add: 0.5 }]),
    N('us.vote', 'U', 14, 9, 1, 2, ['us.button'], [{ flag: 'vote' }]),
    N('us.howto', 'U', 16, 9, 3, 3, ['us.hype'], [{ fam: 'users.burst', add: 0.3 }]),
    N('us.lang1', 'U', 18, 7, 2, 3, ['us.hype'], [{ fam: 'users.cap', add: 0.5 }]),
    N('us.pro', 'U', 16, 5, 3, 3, ['us.ramen', 'us.vote'], [{ fam: 'price', add: 0.5 }]),
    N('us.mirror', 'U', 20, 7, 3, 4, ['us.lang1'], [{ fam: 'users.cap', add: 1 }]),
    N('us.cm', 'U', 18, 9, 1, 4, ['us.howto'], [{ flag: 'cm' }], soon()),   // Task 14: 사건 자동 응답
    N('us.lifetime', 'U', 18, 5, 3, 4, ['us.pro'], [{ fam: 'users.lump', add: 30 }]),   // 새 사용자 1명 = 단가 30초치 일시금
    N('us.proplus', 'U', 20, 5, 2, 5, ['us.lifetime'], [{ fam: 'price.pro', add: 0.5 }]),
    N('us.lang2', 'U', 22, 7, 2, 5, ['us.mirror'], [{ fam: 'users.cap', add: 1 }]),
    N('us.meme', 'U', 20, 9, 1, 5, ['us.cm'], [{ flag: 'meme' }], soon()),   // Task 14
    N('us.thatapp', 'U', 22, 5, 1, 7, ['us.proplus', 'us.lang2', 'us.meme'], [{ fam: 'users.top', add: 1 }, { flag: 'thatapp' }], { cap: true }),
  ];
  G.Dev.NODE = {};
  for (const n of G.Dev.NODES) G.Dev.NODE[n.id] = n;
  // 가족 종류: mul = 1 + Σ · cut = max(0.1, 1 − Σ) · add = Σ · flag = 하나라도. 가족 안은 더하고, 공식에서 가족끼리 곱한다
  G.Dev.FAMS = Object.assign(G.Dev.FAMS || {}, {
    'ana.hand': 'mul', 'ana.idle': 'mul', 'ana.wall': 'mul', 'ana.macro': 'mul', queue: 'add', slots: 'add', 'spd.open': 'add',
    'need.new': 'cut', 'need.step': 'cut', 'need.fix': 'cut', 'spd.risk': 'cut',
    'gauge.rate': 'cut', 'gauge.lump': 'cut', 'gauge.decay': 'mul', 'halt.ms': 'add', 'rating.hit': 'cut', 'rating.rec': 'mul', 'event.hit': 'cut',
    'patch.break': 'cut', 'patch.loss': 'cut', 'patch.rating': 'cut', 'fix.idle': 'add',
    'users.mul': 'mul', 'users.top': 'mul', 'users.cap': 'mul', 'users.grow': 'mul', 'users.burst': 'add', 'users.lump': 'add',
    price: 'mul', 'price.pro': 'mul', 'offline.h': 'add',
  });
  for (const n of G.Dev.NODES) for (const e of n.eff) {
    if (e.flag) G.Dev.FAMS[e.flag] = 'flag';
    else if (e.fam.indexOf('ana.macro.') === 0) G.Dev.FAMS[e.fam] = 'add';
  }
}
