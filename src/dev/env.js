'use strict';
// 내 PC · 본편 규모(2026-12-04 「뻥튀기 경제 · PC 부품 구매」 설계서). DOM 없음.
//   단계 → 화면 효과(CRT · 화면 크기 · 끊김)는 src/desktop/spec.js, 그림은 desktop.js · lag.js · css/desktop.css.
//   Dev.ENV           걸음 목록(누적 매출 at 순서). big = 큰 부품 8개, 나머지 = 소품(주변기기 · 화면만, 닿으면 저절로 놓인다)
//                     큰 부품은 at에 「나오고」(요청 기능이 커진다: 개발량 ×PART_MUL) price로 산다(개발 속도 ×PART_MUL). 순서 고정 · 다음 것 하나만
//   Dev.ENV_STAGES    단계 이름 0~8: 낡은 PC + 브라운관 → LCD 모니터 → 메모리 → CPU → 그래픽카드 → 와이드 모니터 → 빠른 저장 장치 → 메모리 32GB → 최고 사양
//   dev.env           닿은 걸음 수(저장) — 나온 큰 부품 수 = 개발량 단계(Dev.needMul)
//   dev.parts         산 큰 부품 수(저장) — 화면 단계(spec.js) · 개발 속도 배율(Dev.devMul). 나온 것보다 적으면 그만큼 개발이 ×1/10씩 느리다
//   Dev.PB · dev.pb   본편(방치 용사단) 플레이어 수 단계: 누적 매출 at를 넘으면 플레이어 n명 — 입소문 → … → 글로벌 히트(1억).
//                     사용자 쪽 수(기능당 사용자 · 상한 · 요청 문턱 · 사용률 단계)가 n / 6만 배 → 수입이 그만큼 커진다(노드 값은 tree.js 시대 배율)
//   옛 저장: dev.env는 그대로 쓰고(깨지면 누적 매출로), parts가 없으면 닿은 큰 단계를 산 것으로 · 진행 중 개발량을 그 단계 크기로 옮긴다
//   Dev.envTick(w)    누적 매출이 다음 걸음 · 플레이어 단계를 넘으면 사건 — 소품 { type: 'devEnv', big: false } · 부품 나옴 { type: 'devPartOpen' } ·
//                     플레이어 { type: 'devPb' }. Dev.tick · Dev.offline이 부른다
//   Dev.buyPart(w)    다음 큰 부품 사기 → { ok, ev: { type: 'devEnv', id, big: true, stage } }(사양 업그레이드 연출은 그대로)
// 문턱은 봇 seed 1 누적 매출 곡선에서 골랐다(tools/devbot.js --tempo): 걸음은 옛 시각 그대로(새 매출 크기로 옮김),
//   부품 값은 나온 직후 수입 1~2분치(봇이 곧 산다), 플레이어 단계는 노드 시대가 바뀌는 무렵(tree.js nodeInf와 짝).
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev;
  Dev.ENV_STAGES = ['old', 'lcd', 'ram', 'cpu', 'gpu', 'wide', 'ssd', 'ram2', 'top'];
  Dev.PART_MUL = 10;
  const S = (id, at, price, glyph) => ({ id, at, price, glyph, big: true });
  const T = (id, at, glyph) => ({ id, at, glyph });
  Dev.ENV = [
    S('lcd', 1, 8, '▭'), T('ballmouse', 413, '◔'), S('ram', 665, 130, '▥'), T('mousepad', 1120, '▭'), T('headset', 4370, '♪'), T('webcam', 4980, '◉'),
    T('hub', 5700, '⚟'), S('cpu', 15900, 2200, '◇'), T('keycaps', 30000, '⌨'), T('riser', 56800, '▤'), T('optical', 993000, '➹'), T('speakers', 1370000, '♫'),
    T('tablet', 1480000, '✎'), S('gpu', 2540000, 79000, '▣'), T('mic', 2920000, '◎'), T('lightbar', 17800000, '☼'), S('wide', 18900000, 450000, '⇔'), T('casefan', 20200000, '✇'),
    T('rgbstrip', 23500000, '❖'), T('psu', 24400000, '⚡'), T('dock', 25400000, '⊞'), T('deskmat', 35000000, '▬'), T('arm', 42600000, '⌐'), S('ssd', 47200000, 710000, '»'),
    T('gamepad', 52200000, '✚'), T('portrait', 53700000, '▯'), T('wheel', 55200000, '◍'), T('qi', 69400000, '◐'), T('vmouse', 71000000, '◖'), T('capture', 72700000, '◙'),
    T('glasscase', 82500000, '◫'), T('heatsink', 89600000, '≡'), T('vr', 96500000, '◑'), S('ram2', 114000000, 5820000, '▥'), T('calib', 128000000, '◈'), T('router', 431000000, '⚑'),
    T('mechkbd', 512000000, '⌨'), S('top', 735000000, 39900000, '★'), T('standdesk', 1060000000, '⇕'), T('goldmouse', 1170000000, '♛'), T('rack', 1280000000, '⚙'),
  ];
  Dev.ENV_BY = {};
  for (const e of Dev.ENV) Dev.ENV_BY[e.id] = e;
  Dev.PARTS = Dev.ENV.filter(e => e.big);
  // 본편 플레이어 수 단계(0 = 출시 6만): at = 누적 매출 문턱
  Dev.PB = [
    { at: 0, n: 60000 }, { at: 50, n: 120000 }, { at: 14000, n: 300000 }, { at: 120000, n: 1000000 }, { at: 3400000, n: 3000000 },
    { at: 74300000, n: 10000000 }, { at: 103000000, n: 30000000 }, { at: 546000000, n: 100000000 },
  ];

  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const okN = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  // 누적 매출 → 닿은 걸음 수 · 플레이어 단계
  Dev.envStepsOf = earned => {
    const m = num(earned, 0);
    let n = 0;
    while (n < Dev.ENV.length && Dev.ENV[n].at <= m) n++;
    return n;
  };
  Dev.pbOf = earned => {
    const m = num(earned, 0);
    let s = 0;
    while (s + 1 < Dev.PB.length && Dev.PB[s + 1].at <= m) s++;
    return s;
  };
  // 걸음 수 → 그때까지 나온 큰 부품 수
  Dev.envStageOf = steps => {
    let s = 0;
    for (let i = 0; i < Math.min(steps, Dev.ENV.length); i++) if (Dev.ENV[i].big) s++;
    return s;
  };
  const stepsOf = dev => (dev && okN(dev.env, Dev.ENV.length) ? dev.env : 0);
  const pbIdx = dev => (dev && okN(dev.pb, Dev.PB.length - 1) ? dev.pb : 0);
  const partsOf = dev => (dev && okN(dev.parts, Dev.PARTS.length) ? dev.parts : 0);
  const openOf = dev => Dev.envStageOf(stepsOf(dev));
  Dev.partsOpen = openOf;
  // 본편 플레이어 수 · 사용자 쪽 배율(n / 6만) · 개발량 배율(PART_MUL^나온 부품 수) · 개발 속도 배율(PART_MUL^산 부품 수)
  Dev.basePlayersOf = w => Dev.PB[pbIdx(w && w.dev)].n;
  Dev.pbMul = dev => Dev.PB[pbIdx(dev)].n / Dev.PB[0].n;
  Dev.needMul = dev => Math.pow(Dev.PART_MUL, openOf(dev));
  Dev.devMul = dev => Math.pow(Dev.PART_MUL, partsOf(dev));
  // 부품이 나온 것보다 몇 개 밀렸나(0 = 맞음 — 개발이 ×1/10^n)
  Dev.partsBehind = dev => Math.max(0, openOf(dev) - partsOf(dev));
  const scaleProg = (dev, m) => { if (m !== 1 && dev.prog && typeof dev.prog === 'object') for (const k in dev.prog) if (typeof dev.prog[k] === 'number') dev.prog[k] *= m; };

  // 저장 정리(save.js가 부른다): 걸음이 깨지면 누적 매출로(카드는 다시 안 뜬다). parts가 없는 옛 저장은 나온 큰 부품을 산 것으로 하고
  //   진행 중 개발량을 그 단계 크기로 옮긴다(막대 비율은 그대로). 플레이어 단계가 없거나 깨지면 매출로
  Dev.envFix = dev => {
    if (!dev || typeof dev !== 'object') return dev;
    if (!okN(dev.env, Dev.ENV.length)) dev.env = Dev.envStepsOf(dev.stats && dev.stats.earned);
    if (!okN(dev.parts, Dev.PARTS.length)) { dev.parts = openOf(dev); scaleProg(dev, Dev.needMul(dev)); }
    if (dev.parts > openOf(dev)) dev.parts = openOf(dev);
    if (!okN(dev.pb, Dev.PB.length - 1)) dev.pb = Dev.pbOf(dev.stats && dev.stats.earned);
    return dev;
  };
  Dev.envStage = dev => partsOf(dev);
  // 지금 단계 이름 · 놓인 소품(그림용)
  Dev.envView = dev => {
    const st = partsOf(dev);
    return { stage: st, name: Dev.ENV_STAGES[st], gear: Dev.ENV.slice(0, stepsOf(dev)).filter(e => !e.big) };
  };

  // 다음 큰 부품(없으면 null): { id, i(0~7), price, mul, open(나왔나), at(나오는 누적 매출), ok(나왔고 돈이 되나) }
  Dev.partNext = w => {
    const dev = w && w.dev, i = partsOf(dev), P = Dev.PARTS[i];
    if (!dev || !P) return null;
    const open = openOf(dev) > i;
    return { id: P.id, i, price: P.price, mul: Dev.PART_MUL, open, at: P.at, ok: open && num(dev.money, 0) >= P.price };
  };
  Dev.buyPart = w => {
    const dev = w && w.dev, nx = Dev.partNext(w);
    if (!nx) return { ok: false, why: { key: dev ? 'dev.why.max' : 'dev.why.unknown', vars: {} } };
    if (!nx.open) return { ok: false, why: { key: 'dev.why.partSoon', vars: { n: nx.at } } };
    if (!nx.ok) return { ok: false, why: { key: 'dev.why.poor', vars: {} } };
    dev.money = num(dev.money, 0) - nx.price;
    dev.parts = nx.i + 1;
    return { ok: true, ev: { type: 'devEnv', id: nx.id, i: nx.i, big: true, stage: dev.parts } };
  };

  // 누적 매출 → 걸음(소품 놓기 · 큰 부품 나옴: 진행 중 개발량도 ×PART_MUL — 막대 비율은 그대로) · 플레이어 단계
  Dev.envTick = w => {
    const ev = [], dev = w && w.dev;
    if (!dev || typeof dev !== 'object') return ev;
    const earned = dev.stats && dev.stats.earned;
    if (!okN(dev.env, Dev.ENV.length)) dev.env = 0;
    if (!okN(dev.parts, Dev.PARTS.length)) dev.parts = 0;
    const to = Dev.envStepsOf(earned);
    while (dev.env < to) {
      const e = Dev.ENV[dev.env];
      dev.env++;
      if (e.big) { scaleProg(dev, Dev.PART_MUL); ev.push({ type: 'devPartOpen', id: e.id, i: Dev.PARTS.indexOf(e) }); }
      else ev.push({ type: 'devEnv', id: e.id, i: dev.env - 1, big: false, stage: partsOf(dev) });
    }
    if (!okN(dev.pb, Dev.PB.length - 1)) dev.pb = 0;
    const p = Dev.pbOf(earned);
    while (dev.pb < p) { dev.pb++; ev.push({ type: 'devPb', stage: dev.pb, n: Dev.PB[dev.pb].n }); }
    return ev;
  };
})();
