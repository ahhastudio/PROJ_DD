'use strict';
// 작업 환경(2026-12-03 템포 설계서 2차) — 번 돈으로 가짜 PC가 바뀐다. DOM 없음. 그림은 desktop.js · css/desktop.css.
//   Dev.ENV           걸음 목록(누적 매출 at 순서). big = 작업 환경 업그레이드(큰 순간), 나머지 = 책상 소품(새로운 것)
//   Dev.ENV_STAGES    단계 이름 0~6: 중고 노트북 → 듀얼 모니터 → 새 PC → 작은 사무실 → 스튜디오 → 바닷가 워케이션 → 사옥 꼭대기 층
//                     (설계서는 4~5번이었지만 봇 seed 1의 배속 ×4(1:49) → 사용률 50%(2:25) 36분을 메우려고 6번)
//   dev.env           닿은 걸음 수(저장). 옛 저장 · 깨진 값은 누적 매출(stats.earned)로 다시 정한다(카드는 다시 안 뜬다)
//   Dev.envTick(w)    누적 매출이 다음 걸음을 넘으면 { type: 'devEnv', id, i, big, stage } — Dev.tick · Dev.offline이 부른다
// 효과는 없다(꾸밈만) — 그래서 문턱을 옮겨도 봇의 다른 시각은 그대로다. 문턱은 봇 seed 1 누적 매출 곡선에서
//   「새로운 것」 공백(≤ 6분)과 큰 순간 공백(≤ 35분)을 메우는 자리로 골랐다(tools/devbot.js --tempo).
//   무작위 사건 시각이 시드마다 달라서 seed 1은 ≤ 6분, 나머지 7시드도 ≤ 8분이 되게 자리를 더했다(남는 자리는 뺐다).
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev;
  Dev.ENV_STAGES = ['laptop', 'dual', 'pc', 'office', 'studio', 'villa', 'hq'];
  const S = (id, at, glyph) => ({ id, at, glyph, big: true });
  const T = (id, at, glyph) => ({ id, at, glyph });
  Dev.ENV = [
    S('dual', 500, '▯▯'), T('notes', 3840, '✎'), T('mug', 4770, '☕'), T('duck', 87000, '☻'), T('plant', 106000, '✿'), T('kbd', 121000, '⌨'),
    T('poster', 139000, '▤'), T('lamp', 157000, '☼'), T('cal', 235000, '▥'), S('pc', 250000, '▣'), T('speaker', 295000, '♫'), T('board', 334000, '▦'),
    T('aqua', 362000, '≈'), T('cactus', 545000, '♣'), S('office', 603000, '⌂'), T('fridge', 637000, '❄'), T('phone', 676000, '☎'), T('pass', 770000, '◈'),
    T('frame', 1050000, '✉'), T('dice', 1090000, '⚄'), T('gong', 1120000, '◎'), T('server', 1160000, '⚙'), S('studio', 1200000, '✦'), T('coffee', 1260000, '♨'),
    T('chess', 1330000, '♞'), T('bean', 1370000, '◐'), T('map', 1560000, '⚑'), T('clock', 1630000, '◷'), T('robot', 1680000, '◉'), T('scale', 1720000, '⚖'),
    T('trophy', 1820000, '★'), T('arcade', 1860000, '♟'), T('neon', 1910000, '❖'), S('villa', 2040000, '☀'), T('plane', 2350000, '✈'), T('bolt', 2660000, '⚡'),
    S('hq', 2910000, '♜'), T('crown', 3200000, '♛'), T('sofa', 3280000, '♥'),
  ];
  Dev.ENV_BY = {};
  for (const e of Dev.ENV) Dev.ENV_BY[e.id] = e;

  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  // 누적 매출 → 닿은 걸음 수
  Dev.envStepsOf = earned => {
    const m = num(earned, 0);
    let n = 0;
    while (n < Dev.ENV.length && Dev.ENV[n].at <= m) n++;
    return n;
  };
  // 걸음 수 → 단계(그때까지의 업그레이드 수)
  Dev.envStageOf = steps => {
    let s = 0;
    for (let i = 0; i < Math.min(steps, Dev.ENV.length); i++) if (Dev.ENV[i].big) s++;
    return s;
  };
  const valid = v => Number.isInteger(v) && v >= 0 && v <= Dev.ENV.length;
  // 저장 정리: 없거나 깨진 값은 누적 매출로(save.js가 부른다)
  Dev.envFix = dev => {
    if (!dev || typeof dev !== 'object') return dev;
    if (!valid(dev.env)) dev.env = Dev.envStepsOf(dev.stats && dev.stats.earned);
    return dev;
  };
  Dev.envStage = dev => Dev.envStageOf(dev && valid(dev.env) ? dev.env : 0);
  // 지금 단계 이름 · 놓인 소품(그림용)
  Dev.envView = dev => {
    const n = dev && valid(dev.env) ? dev.env : 0, got = Dev.ENV.slice(0, n);
    return { stage: Dev.envStageOf(n), name: Dev.ENV_STAGES[Dev.envStageOf(n)], gear: got.filter(e => !e.big) };
  };

  Dev.envTick = w => {
    const ev = [], dev = w && w.dev;
    if (!dev || typeof dev !== 'object') return ev;
    if (!valid(dev.env)) dev.env = 0;
    const to = Dev.envStepsOf(dev.stats && dev.stats.earned);
    while (dev.env < to) {
      const e = Dev.ENV[dev.env];
      dev.env++;
      ev.push({ type: 'devEnv', id: e.id, i: dev.env - 1, big: !!e.big, stage: Dev.envStageOf(dev.env) });
    }
    return ev;
  };
})();
