'use strict';
// 사양 업그레이드(2026-12-03 템포 설계서 2차 → 「작업 환경 → 사양 업그레이드로 변경」) — 번 돈으로 가짜 PC 사양이 오른다. DOM 없음.
//   단계 → 화면 효과(CRT · 화면 크기 · 끊김)는 src/desktop/spec.js, 그림은 desktop.js · lag.js · css/desktop.css.
//   Dev.ENV           걸음 목록(누적 매출 at 순서). big = 사양 업그레이드(큰 순간), 나머지 = 주변기기 · 부품(새로운 것)
//   Dev.ENV_STAGES    단계 이름 0~8: 낡은 PC + 브라운관 → LCD 모니터(≈10분) → 메모리 → CPU(끊김 거의 끝) → 그래픽카드 → 와이드 모니터 → 빠른 저장 장치 → 메모리 32GB → 최고 사양
//                     (모니터 · 사양을 번갈아. 시각은 2차 작업 환경 문턱 그대로 — 템포 · 엔딩 불변)
//   dev.env           닿은 걸음 수(저장). 옛 저장 · 깨진 값은 누적 매출(stats.earned)로 다시 정한다(카드는 다시 안 뜬다)
//   Dev.envTick(w)    누적 매출이 다음 걸음을 넘으면 { type: 'devEnv', id, i, big, stage } — Dev.tick · Dev.offline이 부른다
// 게임 효과는 없다(화면만) — 그래서 문턱을 옮겨도 봇의 다른 시각은 그대로다. 문턱은 봇 seed 1 누적 매출 곡선에서
//   「새로운 것」 공백(≤ 6분)과 큰 순간 공백(≤ 35분)을 메우는 자리로 골랐다(tools/devbot.js --tempo).
//   무작위 사건 시각이 시드마다 달라서 seed 1은 ≤ 6분, 나머지 7시드도 ≤ 8분이 되게 자리를 더했다(남는 자리는 뺐다).
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev;
  Dev.ENV_STAGES = ['old', 'lcd', 'ram', 'cpu', 'gpu', 'wide', 'ssd', 'ram2', 'top'];
  const S = (id, at, glyph) => ({ id, at, glyph, big: true });
  const T = (id, at, glyph) => ({ id, at, glyph });
  // 2026-12-03 자동 관리 4장 추가 뒤 봇 공백 맞춤: keycaps 139k → 131k · mechkbd 2.35M → 2.56M · standdesk 2.66M → 2.74M · goldmouse 3.2M → 3.12M · rack 3.28M → 3.21M
  Dev.ENV = [
    S('lcd', 40, '▭'), S('ram', 500, '▥'), T('ballmouse', 3840, '◔'), T('mousepad', 4770, '▭'), S('cpu', 15000, '◇'), T('headset', 87000, '♪'), T('webcam', 106000, '◉'), T('hub', 121000, '⚟'),
    T('keycaps', 131000, '⌨'), T('riser', 157000, '▤'), T('optical', 235000, '➹'), S('gpu', 250000, '▣'), T('speakers', 295000, '♫'), T('tablet', 334000, '✎'),
    T('mic', 362000, '◎'), T('lightbar', 545000, '☼'), S('wide', 603000, '⇔'), T('casefan', 637000, '✇'), T('rgbstrip', 676000, '❖'), T('psu', 770000, '⚡'),
    T('dock', 1050000, '⊞'), T('deskmat', 1090000, '▬'), T('arm', 1120000, '⌐'), T('gamepad', 1160000, '✚'), S('ssd', 1200000, '»'), T('portrait', 1260000, '▯'),
    T('wheel', 1330000, '◍'), T('qi', 1370000, '◐'), T('vmouse', 1560000, '◖'), T('capture', 1630000, '◙'), T('glasscase', 1680000, '◫'), T('heatsink', 1720000, '≡'),
    T('vr', 1820000, '◑'), T('calib', 1860000, '◈'), T('router', 1910000, '⚑'), S('ram2', 2040000, '▥'), T('mechkbd', 2560000, '⌨'), T('standdesk', 2740000, '⇕'),
    S('top', 2910000, '★'), T('goldmouse', 3120000, '♛'), T('rack', 3210000, '⚙'),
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
