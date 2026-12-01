'use strict';
// 판타지 진행 틱 · 시작 영웅 · 새 게임. DOM 없음.
// 진행 중인 전투(G.FB 상태, rng 포함)는 저장하지 않고 메모리에만 둔다 → 불러오면 fan.stage의 새 전투부터.
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  const LIVE = new WeakMap();   // fan → 진행 중 전투

  // 시작 영웅: 역할이 모두 다른 일반 · 희귀 5명(앞줄 둘 · 뒷줄 셋). 이것만으로 초반 스테이지를 자동 진행한다.
  Fan.STARTER = ['sunny', 'rashi', 'toby', 'nina', 'dora'];
  Fan.starter = fan => {
    Fan.STARTER.forEach((id, i) => {
      if (!FD.HERO[id]) return;
      if (!fan.heroes[id]) Fan.addCopy(fan, id);
      if (!fan.team.includes(id) && fan.team[i] == null) fan.team[i] = id;
    });
    return fan;
  };

  // 새 게임 상태: newState + 시작 영웅 + 보급함 시각(이때부터 쌓인다)
  Fan.newGame = (seed, now) => {
    const fan = Fan.starter(Fan.newState(seed));
    if (Number.isFinite(now) && now > 0) fan.supplyAt = now;
    return fan;
  };

  // 전투 시드: fan.rs · 스테이지 · 시도 횟수에서 결정론으로
  const seedOf = fan => {
    let h = (fan.rs >>> 0) ^ 0x9e3779b9;
    const s = fan.stage + '#' + (fan.stats.tries || 0);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    return h >>> 0;
  };
  const start = (fan, mods) => {
    const bt = G.FB.fromStage(fan, fan.stage, seedOf(fan), { mods, autoUlt: !!(fan.auto.ult && fan.unlocked.autoUlt) });
    LIVE.set(fan, bt);
    return bt;
  };

  // 마지막 스테이지까지 깼고 멈춘 상태(= 엔딩). 패배로 멈춘 것과 구분한다
  Fan.allCleared = fan => !Fan.nextStage(fan.stage) && FD.stageIndex(fan.best) >= FD.stageIndex(fan.stage);

  Fan.battle = fan => LIVE.get(fan) || null;
  // UI: 멈춘 진행을 다시 시작하거나 진형을 바꾼 뒤 전투를 새로 건다
  Fan.restart = fan => { fan.stats.stopped = false; LIVE.delete(fan); };

  // sec초 진행. dt = sec × battleSpeed. 사건: fanClear · fanUnlock · fanLose
  Fan.tick = (fan, sec, mods = Fan.NO_MODS, now) => {
    const events = [];
    if (now != null) Fan.rollDay(fan, now);
    if (fan.stats.stopped || !(sec > 0)) return events;
    if (!fan.team.some(Boolean)) { fan.stats.stopped = true; return events; }   // 빈 팀은 돌릴 수 없다 — 멈춤
    const bt = LIVE.get(fan) || start(fan, mods);
    G.FB.step(bt, sec * mods.mul('battleSpeed'), mods);
    const r = G.FB.over(bt);
    if (!r) return events;
    LIVE.delete(fan);
    const stage = fan.stage;
    if (r === 'win') {
      const c = Fan.clearStage(fan, stage);
      fan.stats.tries = 0;
      events.push({ type: 'fanClear', stage, rewards: c.rewards });
      for (const key of c.unlocks) events.push({ type: 'fanUnlock', key, stage });
      const next = Fan.nextStage(stage);
      if (next) fan.stage = next; else fan.stats.stopped = true;   // 마지막 스테이지 뒤엔 멈춤
    } else {
      fan.stats.tries = (fan.stats.tries || 0) + 1;
      const retry = !!fan.auto.retry;
      if (!retry) fan.stats.stopped = true;
      events.push({ type: 'fanLose', stage, retry });
    }
    return events;
  };
})();
