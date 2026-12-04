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
  //   책상 장면: USB가 빠져 있으면(G.Usb) 트레이너가 게임에 안 붙어 있다 → NO_MODS. 칸이 없는 세계(옛 저장 · 봇)는 꽂힘
  C.fanMods = (w, now) => (G.MP && w.mp2 && (!G.Usb || G.Usb.on(w)) ? G.MP.mods(w.mp2, now) : G.Fan.NO_MODS);
  // 트레이너가 「붙어 있음」 = USB 연결 AND 게임이 돎(개발 진행 · ModPal 조작 · 게이지)
  C.attached = w => C.fanRunning(w) && (!G.Usb || G.Usb.on(w));
  // 게임 시계: 판타지 함수에 넘길 시각(실제 + fan.clockOff) · 게임 배속(gameSpeed, 1 미만은 1)
  C.fanNow = (w, realNow) => (w && w.fan ? G.Fan.gameNow(w.fan, realNow) : realNow);
  C.gameMul = (w, now) => { const v = C.fanMods(w, now).mul('gameSpeed'); return v > 1 ? v : 1; };
  // 화면용: 승리 · 패배 창을 잠깐 보여 주는 동안 판타지 전투를 멈춘다(C.mono 기준) · 전투 사건 훅
  C.fanPauseUntil = 0;
  C.fanHold = null;          // () → true면 판타지 전투를 붙잡는다(튜토리얼 말풍선 단계). 따라잡기에서도 — 튜토리얼이 밀려 지나가지 않게
  C.mono = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());   // 단조 시계(벽시계가 튀어도 안전)
  C.fanBattleHook = null;   // (bt, events) — 조각마다 그 전투에서 생긴 사건(피해 숫자 · 궁극기 연출용)
  // 자동 관리 한 번 — 게임 자동의 유일한 입구(시계 조각 · 깨어남 정산 · 불러오기 · 창 열기).
  //   판타지가 돌지 않으면(창 닫힘 · ModPal 튕김 멈춤) 안 돈다 · 저장 시험 운전(C.noAuto) 중에도 안 돈다.
  //   force: 10분을 기다리지 않는다(창을 열 때). 터져도 밖으로 내보내지 않는다 — 그 차례만 건너뛰고(last = 지금) 시계는 계속
  C.noAuto = false;
  C.fanAuto = (w, now, mods, events, force) => {
    if (C.noAuto || !w || !w.fan || !G.FanAuto || !C.fanRunning(w)) return null;
    if (G.MP && w.mp2 && G.MP.halted(w.mp2, now)) return null;
    const gnow = C.fanNow(w, now);
    try {
      const m = mods || C.fanMods(w, now);
      const r = force ? (G.FanAuto.anyOn(m) ? G.FanAuto.run(w.fan, gnow, { mods: m }) : null) : G.FanAuto.tick(w.fan, gnow, m);   // ModPal 자동 기능이 켜졌을 때만
      if (r && r.length && events) events.push({ type: 'fanAuto', entries: r });
      return r;
    } catch (e) {
      if (typeof console !== 'undefined') console.error('[fanAuto] skipped', e);
      try { if (w.fan.autoMgr) w.fan.autoMgr.last = gnow; } catch (e2) { /* 무시 */ }
      return null;
    }
  };
  C.step = (w, realMs, nowMs) => {
    const events = [];
    // 따라잡기(실시간 1초 넘게 밀린 조각)에서는 화면 멈춤을 무시한다 → 판타지 시간을 잃지 않는다
    const paused = () => !!(C.fanHold && C.fanHold()) || (!C.catchingUp && C.fanPauseUntil > C.mono());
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
        const gm = C.offlineX1 ? 1 : C.gameMul(w, now);   // 깨어남 따라잡기(실은 오프라인 시간)는 ×1
        if (gm > 1) w.fan.clockOff = (w.fan.clockOff || 0) + (gm - 1) * ms;
        const b0 = G.Fan.battle(w.fan);
        for (const e of G.Fan.tick(w.fan, sec * fanMul * gm, mods, C.fanNow(w, now))) events.push(e);
        const bt = b0 || G.Fan.battle(w.fan);
        if (bt && C.fanBattleHook && bt.ev.length) C.fanBattleHook(bt, bt.ev);
        // 자동 관리: 판타지 게임 시각 10분마다(ModPal 자동 기능이 꺼져 있으면 아무것도 안 한다)
        if (G.FanAuto) C.fanAuto(w, now, mods, events);
      }
      if (G.MP && w.mp2) for (const e of G.MP.tick(w, sec, now, fanRunNow && (!G.Usb || G.Usb.on(w)))) events.push(e);
      // now는 벽시계 — 배속(TIME_MUL)으로 부풀린 조각이어도 실제 시각만큼만 전진 (튕김 haltUntil이 배속에 안 늘어난다)
      left -= ms; now += ms / (C.TIME_MUL > 0 ? C.TIME_MUL : 1);
    }
    return events;
  };

  // 한 번의 시계 틱: last → now(실제 ms). 간격이 따라잡기 상한(10분)을 넘으면 잠자기 · 탭 멈춤에서 깬 것 →
  //   새로고침과 같게: 상한만큼만 따라잡고(판타지는 배속 없이 ×1) 나머지 시간은 오프라인 정산(수선 G.Offline.apply ·
  //   개발 도구 G.Dev.offline, 각자 상한). 따라잡은 몫은 정산에서 빼므로 두 번 세지 않는다. 결과는 resumeOffline 사건
  C.advance = (w, last, now) => {
    const gap = now - last;
    C.catchingUp = gap > 1000;
    let ev;
    try {
      if (!(gap > C.MAX_CATCHUP_MS)) return (ev = C.step(w, gap * C.TIME_MUL, last));
      C.offlineX1 = true;
      try { ev = C.step(w, C.MAX_CATCHUP_MS, last); } finally { C.offlineX1 = false; }
    } finally { C.catchingUp = false; }
    const rest = gap - C.MAX_CATCHUP_MS;
    const off = G.Offline ? G.Offline.apply(w, rest) : null;
    const dev = w.dev && G.Dev && G.Dev.offline ? G.Dev.offline(w, rest) : null;
    C.fanAuto(w, now, null, ev);   // 판타지 자동 관리도 정산 때 한 번(판타지 창이 열려 있을 때 — C.fanAuto가 거른다)
    if (off || dev) ev.push({ type: 'resumeOffline', off, dev });
    return ev;
  };

  // 브라우저: requestAnimationFrame이 아니라 setInterval + 시각 차이 → 창을 최소화해도 계속 돈다
  C.start = (w, onFrame) => {
    let last = Date.now();
    C.stop();
    C.timer = setInterval(() => {
      const now = Date.now();
      const ev = C.advance(w, last, now);
      last = now;
      if (onFrame) onFrame(ev, now);
    }, C.SLICE_MS);
  };
  C.stop = () => { if (C.timer) clearInterval(C.timer); C.timer = null; };
})();
