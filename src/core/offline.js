'use strict';
// 오프라인 정산: 게임 창이 열린 채로 꺼졌다면, 비운 시간만큼(최대 8시간) 트레이너 없이 수련한 것으로 친다.
G.Offline = G.Offline || {};
(() => {
  const O = G.Offline;
  O.MAX_MS = 8 * 3600 * 1000;
  O.MIN_MS = 60 * 1000;
  const snap = s => ({ stage: G.Xiu.stage(s), realm: s.realm, minor: s.minor, stones: s.stones, herbs: Object.values(s.herbs).reduce((a, b) => a + b, 0) });
  // 돌려주는 값: null(정산 없음) 또는 { seconds, before, after, mp, events }
  O.apply = (w, awayMs) => {
    const wins = w.wm && w.wm.wins;
    if (!wins || !wins.xiuxian || !wins.xiuxian.open || !(awayMs >= O.MIN_MS)) return null;
    const ms = Math.min(awayMs, O.MAX_MS), sec = ms / 1000, s = w.xiu;
    const before = snap(s), mp0 = w.tr.mp;
    // 실시간 1초 = 게임 1일, 트레이너 없이. 막혀 있을 때의 MP 보너스는 오프라인엔 없다(자리 비움으로 MP를 쌓는 것 방지)
    const blocked = G.Xiu.MP_BLOCKED; G.Xiu.MP_BLOCKED = 1;
    let events;
    // 하루씩 나눠 진행 — 큰 덩어리 한 번이면 자동 돌파 뒤 남은 시간이 버려진다
    try { events = []; for (let left = sec; left > 0; left -= 1) for (const e of G.Xiu.tick(s, Math.min(1, left), G.Xiu.NO_MODS)) events.push(e); } finally { G.Xiu.MP_BLOCKED = blocked; }
    w.tr.mp += s.mpEarned; s.mpEarned = 0;
    return { seconds: sec, before, after: snap(s), mp: w.tr.mp - mp0, events: events.length };
  };
})();
