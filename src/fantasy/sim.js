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
    const s = fan.stage + '#' + (fan.stats.tries || 0) + '#' + (fan.stats.fights || 0);   // fights: 같은 스테이지로 돌아와도 같은 전투가 되풀이되지 않게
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

  // 앞(아직 안 깬 첫 스테이지). 다 깼으면 null
  Fan.frontier = fan => (FD.stageIndex(fan.best) < 0 ? FD.stageList()[0].id : Fan.nextStage(fan.best));
  const moveTo = (fan, id) => { fan.stage = id; fan.stats.tries = 0; fan.stats.farmN = 0; Fan.restart(fan); };

  // 보스 도전: 앞으로 가서 자동 진행을 켠다. 갈 곳이 없으면 false
  Fan.challenge = fan => {
    const id = Fan.frontier(fan);
    if (!id) return false;
    fan.auto.push = true; fan.stats.fallback = false;
    moveTo(fan, id);
    return true;
  };
  // 스테이지 고르기: 이미 깬 곳만. 거기서 모으도록 자동 진행은 끈다(물러난 것이 아니라 자동 재도전도 없다)
  Fan.selectStage = (fan, id) => {
    const i = FD.stageIndex(id);
    if (i < 0 || i > FD.stageIndex(fan.best)) return false;
    fan.auto.push = false; fan.stats.fallback = false;
    moveTo(fan, id);
    return true;
  };

  // 옛 저장 고치기(기본값을 채우기 전의 날 칸에서): auto.retry(진 곳 반복) → auto.retryEvery(물러난 뒤 자동 재도전)
  Fan.migrate = f => {
    const a = f && f.auto;
    if (a && typeof a === 'object' && !Array.isArray(a)) {
      if (!('retryEvery' in a)) a.retryEvery = 'retry' in a ? !!a.retry : true;
      delete a.retry;
    }
    return f;
  };

  // sec초 진행. dt = sec × battleSpeed. 사건: fanClear · fanFarm · fanUnlock · fanLose · fanFallback · fanChallenge
  //   이김: 처음 깬 곳이면 첫 클리어 보상(fanClear), 깬 곳이면 반복 보상(fanFarm). 자동 진행(auto.push)이면 다음으로.
  //   짐: 앞에서 지면 마지막으로 깬 곳으로 물러나 모으고 자동 진행을 끈다(fanFallback). 깬 곳에서 지면 한 칸 더 뒤로.
  //       깬 곳이 하나도 없으면 1-1에서 계속 다시 한다.
  //   물러난 뒤 auto.retryEvery면 FARM.retryEvery번 모을 때마다 앞에 다시 도전(fanChallenge).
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
    fan.stats.fights = (fan.stats.fights || 0) + 1;
    const stage = fan.stage, si = FD.stageIndex(stage), bi = FD.stageIndex(fan.best);
    if (r === 'win') {
      fan.stats.tries = 0;
      const next = Fan.nextStage(stage);
      if (si > bi) {
        const c = Fan.clearStage(fan, stage);
        events.push({ type: 'fanClear', stage, rewards: c.rewards });
        for (const key of c.unlocks) events.push({ type: 'fanUnlock', key, stage });
        if (!next) fan.stats.stopped = true;   // 마지막 스테이지 뒤엔 멈춤(엔딩)
        else if (fan.auto.push) fan.stage = next;
        return events;
      }
      const rewards = Fan.payFarm(fan, stage, mods);
      events.push({ type: 'fanFarm', stage, rewards });
      if (fan.auto.push) {
        if (next) fan.stage = next; else fan.stats.stopped = true;
      } else if (fan.stats.fallback && fan.auto.retryEvery) {
        fan.stats.farmN = (fan.stats.farmN || 0) + 1;
        if (fan.stats.farmN >= Fan.FARM.retryEvery && Fan.challenge(fan)) events.push({ type: 'fanChallenge', stage: fan.stage, auto: true });
      }
      return events;
    }
    fan.stats.tries = (fan.stats.tries || 0) + 1;
    let to = null;
    if (bi >= 0) to = si > bi ? fan.best : si > 0 ? FD.stageList()[si - 1].id : null;
    events.push({ type: 'fanLose', stage, retry: !to });
    if (to) {
      fan.auto.push = false; fan.stats.fallback = true;
      moveTo(fan, to);
      events.push({ type: 'fanFallback', from: stage, to });
    }
    return events;
  };
})();
