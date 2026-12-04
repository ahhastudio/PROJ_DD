'use strict';
// 판타지 진행 틱 · 시작 영웅 · 새 게임. DOM 없음.
// 진행 중인 전투(G.FB 상태, rng 포함)는 저장하지 않고 메모리에만 둔다 → 불러오면 fan.stage의 새 전투부터.
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  const LIVE = new WeakMap();   // fan → 진행 중 전투

  // 시작 영웅: 역할이 모두 다른 일반 · 희귀 5명(앞줄 둘 · 뒷줄 셋). 이것만으로 초반 스테이지를 자동 진행한다.
  // 시작 동료 다섯. 처음엔 첫째(써니) 하나로 시작하고, 나머지는 첫 클리어마다 합류한다(Fan.JOINS · campaign.js)
  Fan.STARTER = ['sunny', 'rashi', 'toby', 'nina', 'dora'];
  Fan.JOINS = { '1-1': 'rashi', '1-2': 'toby', '1-3': 'nina', '1-5': 'dora' };
  Fan.starter = (fan, n = 1) => {   // n: 시작 동료 수(게임은 1, 시험은 5로 옛 출발을 재현)
    Fan.STARTER.slice(0, n).forEach((id, i) => {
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
    if (Fan.mailNotice) Fan.mailNotice(fan, 'welcome', now);   // 환영 우편(mail.js)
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
    bt.realSec = 0;   // 실제로 흐른 초(속도 ×2를 뺀 것) — 반복 보상의 기준
    LIVE.set(fan, bt);
    return bt;
  };

  // 마지막 스테이지까지 깼고 멈춘 상태(= 엔딩). 패배로 멈춘 것과 구분한다
  Fan.allCleared = fan => !Fan.nextStage(fan.stage) && FD.stageIndex(fan.best) >= FD.stageIndex(fan.stage);

  Fan.battle = fan => LIVE.get(fan) || null;
  // UI: 멈춘 진행을 다시 시작하거나 진형을 바꾼 뒤 전투를 새로 건다
  // 진행 중인 캠페인 전투를 버린다(다음 틱에 새로 연다) — 멈춤 상태는 건드리지 않는다
  Fan.dropBattle = fan => { LIVE.delete(fan); };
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
  // 자동 진행 스위치(화면): 직접 켜고 끄면 물러난 상태가 아니다 → 자동 재도전도 없다
  Fan.setPush = (fan, on) => { fan.auto.push = !!on; fan.stats.fallback = false; };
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
    if (f && typeof f === 'object' && f.layout !== Fan.LAYOUT) migrateLayout(f);
    return f;
  };

  // 판 배치 2(2026-12-04): 장 크기 12 · 28 · 36 · 40 → 15 · 25 · 35 · 45, 각성 ★1~5 → ★1~4, 첨탑 300 → 250층, 애장 +30 → +24.
  //   옛 스테이지는 같은 장 안의 비율 자리로(장 끝 보스는 장 끝 보스로), 넘치는 값은 새 상한으로 자른다.
  Fan.LAYOUT = 2;
  const OLD_SIZE = ch => (ch === 1 ? 12 : ch === 2 ? 28 : ch === 3 ? 36 : 40);
  Fan.mapOldStage = id => {
    const m = /^(\d+)-(\d+)$/.exec(String(id));
    if (!m) return id;
    const ch = +m[1], st = +m[2];
    if (ch < 1 || ch > FD.CHAPTERS || st < 1) return id;
    const n = FD.chapterSize(ch), o = OLD_SIZE(ch);
    return ch + '-' + Math.max(1, Math.min(n, st >= o ? n : Math.round(st * n / o)));
  };
  const migrateLayout = f => {
    for (const k of ['best', 'stage']) if (typeof f[k] === 'string' && f[k] !== '0-0') f[k] = Fan.mapOldStage(f[k]);
    const top = FD.TIERS.length - 1;
    if (f.heroes && typeof f.heroes === 'object') {
      for (const id in f.heroes) {
        const h = f.heroes[id];
        if (!h || typeof h !== 'object' || !Number.isInteger(h.tier)) continue;
        if (h.tier > top) h.tier = top;
        if (FD.TIERS[h.tier]) { h.star = FD.TIERS[h.tier].star; if (Number.isFinite(h.lv) && h.lv > FD.TIERS[h.tier].cap) h.lv = FD.TIERS[h.tier].cap; }
      }
    }
    if (f.spire && typeof f.spire === 'object') for (const k in f.spire) if (Number.isInteger(f.spire[k]) && f.spire[k] > Fan.SPIRE.floors) f.spire[k] = Fan.SPIRE.floors;
    if (f.keepsake && typeof f.keepsake === 'object') for (const k in f.keepsake) if (Number.isInteger(f.keepsake[k]) && f.keepsake[k] > Fan.KEEPSAKE.max) f.keepsake[k] = Fan.KEEPSAKE.max;
    f.layout = Fan.LAYOUT;
  };

  // sec초 진행. dt = sec × battleSpeed. 사건: fanClear · fanFarm · fanUnlock · fanLose · fanFallback · fanChallenge
  //   이김: 처음 깬 곳이면 첫 클리어 보상(fanClear), 깬 곳이면 반복 보상(fanFarm). 자동 진행(auto.push)이면 다음으로.
  //   짐: 앞에서 지면 마지막으로 깬 곳으로 물러나 모으고 자동 진행을 끈다(fanFallback).
  //       깬 곳에서 지거나 깬 곳이 하나도 없으면 그 자리에서 계속 다시 한다.
  //   물러난 뒤 auto.retryEvery면 FARM.retryEvery번 모을 때마다 앞에 다시 도전(fanChallenge).
  Fan.tick = (fan, sec, mods = Fan.NO_MODS, now) => {
    const events = [];
    if (now != null) Fan.rollDay(fan, now);
    if (fan.stats.stopped || !(sec > 0)) return events;
    if (!fan.team.some(Boolean)) { fan.stats.stopped = true; return events; }   // 빈 팀은 돌릴 수 없다 — 멈춤
    const bt = LIVE.get(fan) || start(fan, mods);
    bt.realSec = (bt.realSec || 0) + sec / Fan.speedMul(fan, mods);
    G.FB.step(bt, sec * mods.mul('battleSpeed'), mods);
    const r = G.FB.over(bt);
    if (!r) return events;
    LIVE.delete(fan);
    fan.stats.fights = (fan.stats.fights || 0) + 1;
    if (Fan.actBattle) Fan.actBattle(fan, bt, now);   // 분석 사건(읽기 전용): 전투 끝 · 궁극기 수
    const stage = fan.stage, si = FD.stageIndex(stage), bi = FD.stageIndex(fan.best);
    if (r === 'win') {
      fan.stats.tries = 0;
      if (Fan.count) Fan.count(fan, 'win', 1, now);
      const next = Fan.nextStage(stage);
      if (si > bi) {
        const c = Fan.clearStage(fan, stage, now);
        events.push({ type: 'fanClear', stage, rewards: c.rewards });
        if (Fan.actGold) Fan.actGold(fan, 'goldEarn', c.rewards, now);
        for (const key of c.unlocks) events.push({ type: 'fanUnlock', key, stage });
        for (const hero of c.joins || []) events.push({ type: 'fanJoin', hero, stage });
        if (!next) fan.stats.stopped = true;   // 마지막 스테이지 뒤엔 멈춤(엔딩)
        else if (fan.auto.push) fan.stage = next;
        return events;
      }
      const rewards = Fan.payFarm(fan, stage, mods, bt.realSec);
      events.push({ type: 'fanFarm', stage, rewards, sec: bt.realSec });
      if (Fan.actGold) Fan.actGold(fan, 'goldEarn', rewards, now);
      if (Fan.count) Fan.count(fan, 'farm', 1, now);
      if (fan.auto.push) {
        if (next) fan.stage = next; else fan.stats.stopped = true;
      } else if (fan.stats.fallback && fan.auto.retryEvery) {
        fan.stats.farmN = (fan.stats.farmN || 0) + 1;
        if (fan.stats.farmN >= Fan.FARM.retryEvery && Fan.challenge(fan)) events.push({ type: 'fanChallenge', stage: fan.stage, auto: true });
      }
      return events;
    }
    fan.stats.tries = (fan.stats.tries || 0) + 1;
    const to = bi >= 0 && si > bi ? fan.best : null;   // 앞에서 진 것만 물러난다. 깬 곳(또는 아무것도 못 깸)에서 지면 그 자리에서 다시
    events.push({ type: 'fanLose', stage, retry: !to });
    if (to && Fan.act) Fan.act(fan, 'bossLose', 1, now);
    if (to) {
      fan.auto.push = false; fan.stats.fallback = true;
      moveTo(fan, to);
      events.push({ type: 'fanFallback', from: stage, to });
    }
    return events;
  };
})();
