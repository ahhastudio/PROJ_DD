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
  // 판타지 mods: ModPal(world.mp2)이 돌려준다. ModPal이 없거나 꺼져 있으면 NO_MODS
  C.fanMods = (w, now) => (G.MP && w.mp2 ? G.MP.mods(w.mp2, now) : G.Fan.NO_MODS);
  // 게임 시계: 판타지 함수에 넘길 시각(실제 + fan.clockOff) · 게임 배속(gameSpeed, 1 미만은 1)
  C.fanNow = (w, realNow) => (w && w.fan ? G.Fan.gameNow(w.fan, realNow) : realNow);
  C.gameMul = (w, now) => { const v = C.fanMods(w, now).mul('gameSpeed'); return v > 1 ? v : 1; };
  // 화면용: 승리 · 패배 창을 잠깐 보여 주는 동안 판타지 전투를 멈춘다(C.mono 기준) · 전투 사건 훅
  C.fanPauseUntil = 0;
  C.mono = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());   // 단조 시계(벽시계가 튀어도 안전)
  C.fanBattleHook = null;   // (bt, events) — 조각마다 그 전투에서 생긴 사건(피해 숫자 · 궁극기 연출용)
  C.step = (w, realMs, nowMs) => {
    const events = [];
    // 따라잡기(실시간 1초 넘게 밀린 조각)에서는 화면 멈춤을 무시한다 → 판타지 시간을 잃지 않는다
    const paused = () => !C.catchingUp && C.fanPauseUntil > C.mono();
    const run = C.running(w), fanRun = !!w.fan && C.fanRunning(w) && !paused();
    let left = Math.min(Math.max(0, realMs || 0), C.MAX_CATCHUP_MS), now = nowMs;
    while (left > 1e-9) {
      const ms = Math.min(C.SLICE_MS, left), sec = ms / 1000;
      const mods = G.TR.mods(w.tr, now);
      if (run) for (const e of G.Xiu.tick(w.xiu, sec * mods.mul('speed'), mods)) events.push(e);
      for (const e of G.TR.tick(w.tr, sec, now, !run)) G.Xiu.log(w.xiu, events, e.type, e.key, e.vars);
      w.tr.mp += w.xiu.mpEarned; w.xiu.mpEarned = 0;
      // ModPal 튕김 멈춤: 벽시계 haltUntil을 조각 시각 now로 본다 → 따라잡기에서도 지켜진다(화면 멈춤과 별개)
      const halt = !!(G.MP && w.mp2 && G.MP.halted(w.mp2, now));
      const fanRunNow = fanRun && !paused() && !halt;
      if (fanRunNow) {
        const mods = C.fanMods(w, now);
        // 속도 ×1 · ×2(VIP면 ×3)는 화면 설정(fan.auto.speed): 판타지 조각 시간에 곱한다
        const fanMul = w.fan.auto ? G.Fan.speedMul(w.fan, mods) : 1;
        // 게임 배속: 도는 조각에서만 게임 시계가 (gm − 1) × ms 앞선다(멈춤 · 창 닫힘 · 오프라인이면 그대로 → ×1)
        const gm = C.gameMul(w, now);
        if (gm > 1) w.fan.clockOff = (w.fan.clockOff || 0) + (gm - 1) * ms;
        const b0 = G.Fan.battle(w.fan);
        for (const e of G.Fan.tick(w.fan, sec * fanMul * gm, mods, C.fanNow(w, now))) events.push(e);
        const bt = b0 || G.Fan.battle(w.fan);
        if (bt && C.fanBattleHook && bt.ev.length) C.fanBattleHook(bt, bt.ev);
      }
      if (G.MP && w.mp2) for (const e of G.MP.tick(w, sec, now, fanRunNow)) events.push(e);
      // now는 벽시계 — 배속(TIME_MUL)으로 부풀린 조각이어도 실제 시각만큼만 전진 (튕김 haltUntil이 배속에 안 늘어난다)
      left -= ms; now += ms / (C.TIME_MUL > 0 ? C.TIME_MUL : 1);
    }
    return events;
  };

  // 브라우저: requestAnimationFrame이 아니라 setInterval + 시각 차이 → 창을 최소화해도 계속 돈다
  C.start = (w, onFrame) => {
    let last = Date.now();
    C.stop();
    C.timer = setInterval(() => {
      const now = Date.now();
      C.catchingUp = now - last > 1000;
      const ev = C.step(w, (now - last) * C.TIME_MUL, last);
      C.catchingUp = false;
      last = now;
      if (onFrame) onFrame(ev, now);
    }, C.SLICE_MS);
  };
  C.stop = () => { if (C.timer) clearInterval(C.timer); C.timer = null; };
})();
