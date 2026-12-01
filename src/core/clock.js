'use strict';
// 시계: 실시간을 250ms 조각으로 나눠 수선 · 판타지 시뮬레이션과 트레이너를 진행한다.
// 실시간 1초 = 게임 1일 × 游戏速度. 오래 비웠다 돌아와도 따라잡기는 10분까지.
G.Clock = G.Clock || {};
(() => {
  const C = G.Clock;
  C.SLICE_MS = 250;
  C.MAX_CATCHUP_MS = 600000;
  C.TIME_MUL = 1;           // 개발용 시간 배속 (?dev=1)

  // 수선 게임은 창이 열려 있을 때만 돈다(최소화도 실행 중). 창 상태가 없으면(시험 · 봇) 항상 돈다
  C.running = w => { const wins = w.wm && w.wm.wins; return !wins || !!(wins.xiuxian && wins.xiuxian.open); };
  // 판타지도 같은 규칙: 창이 열려 있을 때만 전투가 돈다(보급함은 시계와 무관하게 시각 차이로 쌓인다)
  C.fanRunning = w => { const wins = w.wm && w.wm.wins; return !wins || !!(wins.fantasy && wins.fantasy.open); };
  // 판타지 트레이너 mods 자리: 트레이너가 생기면 여기서 돌려준다(지금은 없음)
  C.fanMods = (w, now) => G.Fan.NO_MODS;
  C.step = (w, realMs, nowMs) => {
    const events = [];
    const run = C.running(w), fanRun = !!w.fan && C.fanRunning(w);
    let left = Math.min(Math.max(0, realMs || 0), C.MAX_CATCHUP_MS), now = nowMs;
    while (left > 1e-9) {
      const ms = Math.min(C.SLICE_MS, left), sec = ms / 1000;
      const mods = G.TR.mods(w.tr, now);
      if (run) for (const e of G.Xiu.tick(w.xiu, sec * mods.mul('speed'), mods)) events.push(e);
      for (const e of G.TR.tick(w.tr, sec, now, !run)) G.Xiu.log(w.xiu, events, e.type, e.key, e.vars);
      w.tr.mp += w.xiu.mpEarned; w.xiu.mpEarned = 0;
      if (fanRun) for (const e of G.Fan.tick(w.fan, sec, C.fanMods(w, now), now)) events.push(e);
      left -= ms; now += ms;
    }
    return events;
  };

  // 브라우저: requestAnimationFrame이 아니라 setInterval + 시각 차이 → 창을 최소화해도 계속 돈다
  C.start = (w, onFrame) => {
    let last = Date.now();
    C.stop();
    C.timer = setInterval(() => {
      const now = Date.now(), ev = C.step(w, (now - last) * C.TIME_MUL, last);
      last = now;
      if (onFrame) onFrame(ev, now);
    }, C.SLICE_MS);
  };
  C.stop = () => { if (C.timer) clearInterval(C.timer); C.timer = null; };
})();
