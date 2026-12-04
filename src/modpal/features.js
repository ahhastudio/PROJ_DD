'use strict';
// ModPal 기능표 — 위험은 초당 게이지 %. 글 키 mp.f.<id> · mp.f.<id>.d
// 단축키 Alt+Shift+글자: 크롬이 쓰는 Alt+Shift+I(의견 보내기) · T(도구 모음) · B(북마크 바)는 피한다
G.MP = G.MP || {};
// lumpSec: 기능을 켤 때 그 기능의 위험률 × lumpSec(초)를 게이지에 한 번 얹는다 — 지급 · 뽑기처럼 한 순간에만 읽히는 기능을 켰다 끄는 꼼수 방지
G.MP.CFG = { decay: 2, haltMs: 60000, warn: 70, lumpSec: 30 };
G.MP.CATS = ['res', 'fight', 'luck', 'grow', 'show', 'auto'];
{
  const V = (id, cat, tier, steps, riskAt, hotkey, key) => ({ id, kind: 'value', key: key || id, cat, tier, steps, riskAt, hotkey });
  const T = (id, cat, tier, risk, hotkey, extra) => Object.assign({ id, kind: 'toggle', key: id, cat, tier, risk, hotkey }, extra);
  G.MP.FEATURES = [
    { id: 'master', kind: 'master', key: null, cat: null, tier: 0, risk: 0, hotkey: 'Alt+Shift+M' },
    V('gameSpeed', 'res', 0, [1.25, 1.5, 2, 3, 4, 6, 8], [0, 0, .003, .006, .01, .02, .03], 'Alt+Shift+Z'),
    // 결제 우회(2026-12-04 설계서): 개발 도구의 첫 카드. 켜져 있으면 방치 용사단의 가짜 결제가 ₩0으로 성공(src/fantasy/pay.js). 단축키 없음 · 배포하면 켜진 채로(startOn)
    //   위험 0(켜 두어도 게이지가 차지 않는다 — 결제할 때만 쓰이는 구멍). 대신 게임사 패치가 따로 노린다(solo — dev/patch.js)
    T('payBypass', 'res', 0, 0, null, { startOn: true, solo: true }),
    V('gold', 'res', 1, [1.5, 2, 3, 5, 10, 20], [0, .005, .01, .02, .05, .1], 'Alt+Shift+O'),
    V('xp', 'res', 1, [1.5, 2, 3, 5, 10, 20], [0, .005, .01, .02, .05, .1], 'Alt+Shift+X'),
    V('idle', 'res', 1, [1.5, 2, 3, 5, 10, 20], [0, .005, .01, .02, .05, .1], 'Alt+Shift+L'),
    T('idleUncap', 'res', 2, .02, 'Alt+Shift+N'),
    V('battleSpeed', 'res', 1, [2, 4, 8], [0, .02, .08], 'Alt+Shift+P'),
    { id: 'questRush', kind: 'action', key: null, cat: 'res', tier: 1, lump: 10 },
    V('enemyHp', 'fight', 2, [.75, .5, .25, .1], [.01, .03, .08, .15], 'Alt+Shift+E'),
    T('godMode', 'fight', 4, .3, 'Alt+Shift+G', { pro: true }),
    T('ultInstant', 'fight', 3, .15, 'Alt+Shift+U', { pro: true }),
    { id: 'stageSkip', kind: 'action', key: null, cat: 'fight', tier: 4, pro: true, lump: 25 },
    V('huntDmg', 'fight', 3, [2, 5, 10], [.02, .05, .1], 'Alt+Shift+H'),
    T('ssr100', 'luck', 3, .2, 'Alt+Shift+S', { pro: true }),
    { id: 'shards', kind: 'action', key: null, cat: 'luck', tier: 2, lump: 15, n: 10 },
    V('modeCoin', 'grow', 2, [1.5, 2, 3], [.01, .02, .04], 'Alt+Shift+C'),
    V('ksCost', 'grow', 3, [.75, .5, .25], [.01, .02, .04], 'Alt+Shift+K'),
    V('feedCost', 'grow', 3, [.75, .5, .25], [.01, .02, .04], 'Alt+Shift+F'),
    T('journalPremium', 'grow', 3, .05, 'Alt+Shift+J'),
    { id: 'vipEdit', kind: 'edit', key: 'vipEdit', cat: 'show', tier: 2, min: 0, max: 15, riskPer: .004, hotkey: 'Alt+Shift+V' },
    T('duelWin', 'show', 4, .1, 'Alt+Shift+D', { pro: true }),
    T('duelTop', 'show', 2, 0, 'Alt+Shift+R', { cosmetic: true }),
    T('whale', 'show', 2, 0, 'Alt+Shift+W', { cosmetic: true }),
    // 자동 관리(2026-12-03 설계서): 방치 용사단의 반복 행동을 대신 하는 매크로 — 묶음 = G.FanAuto.GROUPS. 값 없는 토글, 단축키 없음
    T('autoClaim', 'auto', 1, .002, null),
    T('autoOps', 'auto', 2, .002, null),
    T('autoGrow', 'auto', 2, .002, null),
    T('autoSide', 'auto', 2, .002, null),
  ];
  for (const f of G.MP.FEATURES) { f.labelKey = 'mp.f.' + f.id; f.descKey = 'mp.f.' + f.id + '.d'; }
}
