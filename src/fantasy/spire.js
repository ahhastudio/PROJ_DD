'use strict';
// 첨탑(본 첨탑) · 진영 첨탑 — 층을 하나씩 오르는 도전. DOM 없음.
// 전투는 화면이 시작하고(spireBattle) 직접 FB.step으로 돌린다. 캠페인 전투(sim.js LIVE)와 따로 돈다.
//   지금 도는 첨탑 전투는 Fan.spireLive(fan)로 꺼내 보고, 끝나면 Fan.spireWin(fan, kind, bt)으로 보상 · Fan.spireClose(fan)로 닫는다.
//   자동 반복은 없다 — 졌으면 화면의 "다시 도전" 버튼이 spireBattle을 다시 부른다.
// 상태: fan.spire = { main, tide, cog, dune, frost, daily: { day, used: { 진영: n } } } (값 = 깬 층 수)
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  // 상수(봇으로 조정, Task 9). 본 첨탑은 2-12 근처 강도에서 시작해 엔딩 무렵(20-40 권장 9.1만) 200층대 초반,
  //   300층은 20-40 권장의 약 1.35배(12만대 — 최대 성장 진형 ≈ 14만)라 엔딩 뒤의 목표로 남는다.
  Fan.SPIRE = {
    floors: 300,
    dailyFaction: 5,                                   // 진영 첨탑: 진영마다 하루 5층
    main: { ref0: 12, refPer: 1.85 },                  // 기준 레벨 = ref0 + refPer × 층 (1층 ≈ 2-1, 300층 ≈ 567)
    faction: { ref0: 140, refPer: 1.4 },               // 진영 첨탑은 진영 영웅만 쓰니 시작은 10-1보다 낮게, 300층은 본 첨탑 300층과 같게
    floorReward: { gold: 120, goldPer: 8, dust: 1, dustPer: 0.05 },
    charmEvery: 25,                                    // 25층마다 처음 깰 때 부적 1
    milestone: { dia: 20, diaPer: 2, flyer: 5, gear: 1 },   // 10층마다: dia = 20 + 2 × (층/10 − 1), 장비 1점
  };

  const isKind = k => k === 'main' || FD.BASE_FACTIONS.includes(k);
  Fan.spireKinds = () => ['main'].concat(FD.BASE_FACTIONS);
  Fan.newSpire = () => {
    const s = { daily: { day: '', used: {} } };
    for (const k of Fan.spireKinds()) s[k] = 0;
    return s;
  };

  // 층 → 가짜 스테이지(장 · 순번)로 적 구성을 만든다. 같은 층은 늘 같은 적.
  Fan.spireFloorEnemies = (kind, floor) => {
    const C = Fan.SPIRE;
    if (!isKind(kind) || !Number.isInteger(floor) || floor < 1 || floor > C.floors) return null;
    const boss = floor % 10 === 0, elite = !boss && floor % 5 === 0;
    let ch, ref, fac;
    if (kind === 'main') {
      ch = Math.min(FD.CHAPTERS, 2 + Math.floor((floor - 1) / 15));   // 2장 무리에서 시작해 20장 무리까지(286층 이후는 20장 무리)
      ref = C.main.ref0 + C.main.refPer * floor; fac = FD.chapterFaction(ch);
    } else {
      ch = FD.BASE_FACTIONS.indexOf(kind) + 1 + 4 * (Math.floor((floor - 1) / 60) % 5);   // 그 진영의 장 무리(5개)를 차례로
      ref = C.faction.ref0 + C.faction.refPer * floor; fac = kind;
    }
    return FD.enemiesFor({ ch, st: floor, boss, elite }, floor + 12, ref, fac);
  };

  // 권장 전투력 = 적 전투력 × REC(캠페인과 같은 규칙)
  Fan.spirePower = (kind, floor) => {
    const es = Fan.spireFloorEnemies(kind, floor);
    if (!es) return 0;
    const p = es.reduce((a, e) => a + FD.powerOf(FD.monsterStats(e.mon, e.lv, e.tier)), 0);
    return Math.round(p * (floor % 10 === 0 ? FD.REC.boss : FD.REC.mob));
  };

  Fan.spireUnlocked = (fan, kind) => !!fan.unlocked[kind === 'main' ? 'spire' : 'spireFaction'];
  const spire = fan => fan.spire || (fan.spire = Fan.newSpire());
  const used = (fan, kind, now) => {
    const d = spire(fan).daily;
    return typeof d.day === 'string' && Fan.dayKey(now) <= d.day ? (d.used[kind] || 0) : 0;
  };
  // 진영 첨탑의 오늘 남은 층(본 첨탑은 한도 없음 = Infinity)
  Fan.spireLeft = (fan, kind, now = Date.now()) => {
    if (kind === 'main') return Infinity;
    if (!FD.BASE_FACTIONS.includes(kind)) return 0;
    return Math.max(0, Fan.SPIRE.dailyFaction - used(fan, kind, now));
  };
  const canClimb = (fan, kind, now) => isKind(kind) && Fan.spireUnlocked(fan, kind) && spire(fan)[kind] < Fan.SPIRE.floors && Fan.spireLeft(fan, kind, now) > 0;

  // 진영 첨탑 진형: 편성에서 그 진영 + 떠돌이만(자리는 그대로). 비면 그 진영 + 떠돌이 중 전투력 상위 5명
  const teamFor = (fan, kind) => {
    if (kind === 'main') return fan.team;
    const ok = id => id && fan.heroes[id] && FD.HERO[id] && (FD.HERO[id].faction === kind || FD.HERO[id].faction === 'wanderer');
    const t = fan.team.map(id => (ok(id) ? id : null));
    if (t.some(Boolean)) return t;
    const ids = Object.keys(fan.heroes).filter(ok).sort((a, b) => Fan.power(fan, b) - Fan.power(fan, a) || (a < b ? -1 : 1)).slice(0, 5);
    return [0, 1, 2, 3, 4].map(k => ids[k] || null);
  };

  // 화면용: 그 첨탑에 나가는 진형 · 그 전투력 · 다음 층(다 오르면 null) · 다음 10층 보상 층 · 도전할 만한가(빨간 점)
  Fan.spireTeam = (fan, kind) => teamFor(fan, kind).slice();
  Fan.spireTeamPower = (fan, kind) => teamFor(fan, kind).reduce((p, id) => p + (id ? Fan.power(fan, id) : 0), 0);
  Fan.spireNext = (fan, kind) => (isKind(kind) && spire(fan)[kind] < Fan.SPIRE.floors ? spire(fan)[kind] + 1 : null);
  Fan.spireMilestone = floor => {
    const m = Math.ceil(Math.max(1, floor) / 10) * 10;
    return Number.isInteger(floor) && m <= Fan.SPIRE.floors ? m : null;
  };
  Fan.spireReady = (fan, kind, now = Date.now()) => {
    if (!canClimb(fan, kind, now)) return false;
    const p = Fan.spireTeamPower(fan, kind);
    return p > 0 && p >= Fan.spirePower(kind, spire(fan)[kind] + 1);
  };

  const LIVE = new WeakMap();
  Fan.spireLive = fan => LIVE.get(fan) || null;
  Fan.spireClose = fan => { LIVE.delete(fan); };

  // 지금 층(깬 층 + 1) 전투. 잠겼거나 300층이거나 오늘 한도를 다 썼거나 진형이 비면 null.
  // 돌려받은 bt를 화면이 G.FB.step으로 돌린다. seed는 호출한 쪽이 정한다(다시 도전이면 바꾼다).
  Fan.spireBattle = (fan, kind, seed, now = Date.now()) => {
    if (!canClimb(fan, kind, now)) return null;
    const team = teamFor(fan, kind);
    if (!team.some(Boolean)) return null;
    const floor = spire(fan)[kind] + 1;
    const bt = G.FB.fromSetup(fan, team, Fan.spireFloorEnemies(kind, floor), seed);
    bt.spire = { kind, floor, claimed: false };
    LIVE.set(fan, bt);
    return bt;
  };

  Fan.spireReward = floor => {
    const R = Fan.SPIRE.floorReward, M = Fan.SPIRE.milestone;
    const r = { gold: R.gold + R.goldPer * floor, dust: Math.max(1, Math.round(R.dust + R.dustPer * floor)), dia: 0, flyer: 0, gear: 0 };
    if (floor % 10 === 0) { r.dia = M.dia + M.diaPer * (floor / 10 - 1); r.flyer = M.flyer; r.gear = M.gear; }
    return r;
  };

  // 층 +1과 보상. bt = spireBattle이 돌려준 이긴 전투가 꼭 필요하다(없거나 졌거나 이미 쓴 것이면 null).
  Fan.spireWin = (fan, kind, bt, now = Date.now()) => {
    if (!canClimb(fan, kind, now)) return null;
    if (!bt || !bt.spire || bt.spire.kind !== kind || bt.spire.claimed || G.FB.over(bt) !== 'win' || bt.spire.floor !== spire(fan)[kind] + 1) return null;
    bt.spire.claimed = true;
    const s = spire(fan), floor = ++s[kind];
    if (kind !== 'main') {
      const d = s.daily, k = Fan.dayKey(now);
      if (!(typeof d.day === 'string' && k <= d.day)) { d.day = k; d.used = {}; }
      d.used[kind] = (d.used[kind] || 0) + 1;
    }
    const rewards = Fan.spireReward(floor);
    if (Fan.count) Fan.count(fan, 'spire', 1, now);
    if (Fan.actBattle) { Fan.actBattle(fan, bt, now); Fan.actGold(fan, 'goldEarn', rewards, now); }
    fan.cur.gold += rewards.gold; fan.cur.dust += rewards.dust; fan.cur.dia += rewards.dia; fan.cur.flyer += rewards.flyer;
    if (rewards.gear) Fan.rollGear(fan, rewards.gear);
    // 25층마다 처음 깰 때 부적 1(층 · 종류 · fan.seed로 시드, 가방이 차면 탐사 주화로 대신 — 얻기는 해금 전에도 된다)
    let charm = null;
    if (floor % Fan.SPIRE.charmEvery === 0 && Fan.charmGain) {
      const uid = Fan.charmGain(fan, undefined, Fan.charmRng(Fan.charmSeed(fan, 'spire', kind, floor)));
      charm = uid ? { uid, id: Fan.charmFind(fan, uid).id } : { uid: null, coin: Fan.CHARM.bagFullCoin };
    }
    return { kind, floor, rewards, charm };
  };
})();
