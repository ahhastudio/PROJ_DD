'use strict';
// 판타지 영웅 성장 — 보유 · 레벨 · 각성 · 능력치 · 전투력. DOM 없음.
// 장비는 G.Fan.gearStats(fan,id) 훅으로 붙는다(Task 7).
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  Fan.NO_MODS = { mul: () => 1, flag: () => false };

  // 곡선 상수(봇으로 조정)
  const K = {
    costGold: 40, costXp: 25, costGrow: 1.02,    // 레벨 비용: 기본 × lv × grow^(lv-1). 1.045면 160 넘어 레벨 하나가 하루 수입이라 1.02(봇 2026-12-01)
    dustFrom: 60, dustStep: 20,                  // 레벨 60부터 각성 가루가 든다(20레벨마다 +1)
    lvGrow: 0.10,                                // 레벨당 능력치 +10%(1레벨 기준)
    tierGrow: 0.12,                              // 각성 단계당 능력치 +12%
    crit: 0.05,                                  // 기본 치명
  };
  Fan.CURVE = K;

  Fan.newState = (seed = 1) => {
    const cur = {};
    for (const c of FD.CURRENCIES) cur[c] = 0;
    return {
      seed, rs: seed, layout: 2,                  // 판 배치 판(sim.js Fan.LAYOUT — 옛 저장 옮기기)
      heroes: {}, bag: {}, cur, gearInv: [], nextUid: 0,
      team: [null, null, null, null, null],
      best: '0-0', stage: '1-1',
      supplyAt: 0, day: 0, daily: {},
      clockOff: 0,                                // 게임 시계: 배속만큼 실제보다 앞선 ms(앞으로만, clock.js)
      focus: {},                                  // 관심 명단: 진영별 영웅 4명(RECRUIT.focusMax)
      auto: { ult: false, push: true, retryEvery: true },   // push: 이기면 다음으로 · retryEvery: 물러난 뒤 자동 재도전
      unlocked: {}, stats: {},
      spire: Fan.newSpire(),                      // 첨탑 층 기록 + 진영 첨탑 하루 사용량(spire.js)
      bond: Fan.newBond(),                        // 유대 칸(bond.js)
      quests: Fan.newQuests(),                    // 의뢰 게시판(quests.js)
      tasks: Fan.newTasks(), total: {},           // 일일 · 주간 임무 · 누적 행동 수(tasks.js)
      achDone: {},                                // 받은 판타지 업적(fan_ach.js)
      checkin: Fan.newCheckin(),                  // 출석(checkin.js)
      shop: Fan.newShop(), mail: Fan.newMail(),   // 잡화 상점(shop.js) · 우편함(mail.js)
      vip: Fan.newVip(),                          // VIP · 가짜 결제 소품(vip.js)
      delve: Fan.newDelve(),                      // 심층 탐사(delve.js)
      puzzle: Fan.newPuzzle(),                    // 전술 시험(puzzle.js)
      hunt: Fan.newHunt(),                        // 거대 마수 사냥(hunt.js)
      duel: Fan.newDuel(),                        // 결투장(duel.js)
      charms: Fan.newCharms(),                    // 부적(charm.js)
      familiar: Fan.newFamiliar(),                // 동반수(familiar.js)
      journal: Fan.newJournal(), modeShop: Fan.newModeShop(),   // 원정 수첩(journal.js) · 모드 상점(modeshop.js)
      keepsake: {},                               // 애장 무기 { 영웅 id: lv }(keepsake.js)
    };
  };

  Fan.addCopy = (fan, id, n = 1) => {
    if (!FD.HERO[id] || n <= 0) return;
    let h = fan.heroes[id];
    if (!h) { h = fan.heroes[id] = { copies: 0, tier: 0, lv: 1, star: 0, gear: {} }; n--; }   // 처음 1장은 영웅 자체
    h.copies += n;
  };

  Fan.levelCost = lv => {
    const g = Math.pow(K.costGrow, lv - 1);
    return {
      gold: Math.round(K.costGold * lv * g),
      xp: Math.round(K.costXp * lv * g),
      dust: lv >= K.dustFrom ? Math.floor(lv / K.dustStep) - 1 : 0,
    };
  };

  const capOf = h => FD.TIERS[h.tier].cap;
  Fan.canLevel = (fan, id) => {
    const h = fan.heroes[id];
    if (!h || h.lv >= capOf(h)) return false;
    if (Fan.isBonded && Fan.isBonded(fan, id)) return false;   // 유대 칸의 영웅은 기준 레벨을 따른다(레벨업 막힘)
    const c = Fan.levelCost(h.lv);
    return fan.cur.gold >= c.gold && fan.cur.xp >= c.xp && fan.cur.dust >= c.dust;
  };
  // 비용 배율은 획득 쪽(Task 5)에서 다룬다 → mods는 받기만 한다
  Fan.levelUp = (fan, id, mods) => {
    if (!Fan.canLevel(fan, id)) return false;
    const h = fan.heroes[id], c = Fan.levelCost(h.lv);
    fan.cur.gold -= c.gold; fan.cur.xp -= c.xp; fan.cur.dust -= c.dust;
    h.lv++;
    if (Fan.count) Fan.count(fan, 'levelUp');
    if (Fan.actGold) Fan.actGold(fan, 'goldSpend', c);
    return true;
  };

  // 다음 각성 단계에 필요한 장수. 더 오를 수 없으면 null
  Fan.awakenNeed = (fan, id) => {
    const h = fan.heroes[id];
    if (!h) return null;
    if (h.tier >= FD.RARITY[FD.HERO[id].rarity].maxTier || h.tier >= FD.TIERS.length - 1) return null;
    return FD.TIERS[h.tier + 1].copies;
  };
  Fan.awaken = (fan, id) => {
    const need = Fan.awakenNeed(fan, id);
    if (need == null) return false;
    const h = fan.heroes[id];
    if (h.copies < need) return false;
    h.copies -= need; h.tier++; h.star = FD.TIERS[h.tier].star;
    if (Fan.bondSync) Fan.bondSync(fan);   // 각성으로 기준 4명에 들면 유대 칸이 빈다
    if (Fan.count) Fan.count(fan, 'awaken');
    return true;
  };

  // 지금 각성할 수 있나(해금 · 단계 끝 · 장수)
  Fan.canAwaken = (fan, id) => {
    if (!fan.unlocked.awaken) return false;
    const need = Fan.awakenNeed(fan, id);
    return need != null && fan.heroes[id].copies >= need;
  };

  // 실제로 쓰는 레벨: 유대 칸이면 공유 레벨(bond.js), 아니면 실제 레벨
  Fan.levelOf = Fan.levelOf || ((fan, id) => (fan.heroes[id] ? fan.heroes[id].lv : 0));
  // 능력치: 기본 × 레벨 × 단계 (+ 장비 훅). statsAt은 레벨을 직접 받는다
  // 장비 없는 맨 능력치(레벨 · 단계만) — 팬 상태 없이 쓴다(FB.heroSpec: 퍼즐 · 결투 상대 · 탐사 도우미)
  Fan.baseStats = (id, lv, tier) => {
    const d = FD.HERO[id];
    if (!d) return { hp: 0, atk: 0, def: 0, spd: 0, crit: 0 };
    const m = (1 + K.lvGrow * (lv - 1)) * (1 + K.tierGrow * tier);
    return {
      hp: Math.round(d.base.hp * m), atk: Math.round(d.base.atk * m),
      def: Math.round(d.base.def * m), spd: d.base.spd, crit: K.crit,
    };
  };
  Fan.statsAt = (fan, id, lv) => {
    const h = fan.heroes[id], d = FD.HERO[id];
    if (!h || !d) return { hp: 0, atk: 0, def: 0, spd: 0, crit: 0 };
    const s = Fan.baseStats(id, lv, h.tier);
    if (Fan.gearStats) {
      const g = Fan.gearStats(fan, id) || {};
      for (const k of ['hp', 'atk', 'def', 'spd', 'crit']) s[k] += g[k] || 0;
    }
    if (Fan.charmStats) Fan.charmStats(fan, id, s);   // 자기 부적 능력치 비율(charm.js)
    if (Fan.keepsakeStats) Fan.keepsakeStats(fan, id, s);   // 애장 무기 능력치 비율(keepsake.js)
    return s;
  };
  Fan.stats = (fan, id) => Fan.statsAt(fan, id, Fan.levelOf(fan, id));

  Fan.power = (fan, id) => {
    if (!fan.heroes[id]) return 0;
    return FD.powerOf(Fan.stats(fan, id));   // 권장 전투력(적 무리)과 같은 식
  };
  // 최강 자동 편성: 전투력 상위 5명, 앞줄(0 · 1)은 탱커 · 전사 우선, 남는 자리는 null
  //   유대 칸의 영웅은 넣지 않는다 — 진형에 들면 직접 레벨업이 막혀(기준 4명 최저 레벨을 따름) 진형이 조용히 멈춘다
  Fan.bestTeam = fan => {
    const ids = Object.keys(fan.heroes).filter(id => FD.HERO[id] && !(Fan.isBonded && Fan.isBonded(fan, id))).sort((a, b) => Fan.power(fan, b) - Fan.power(fan, a) || (a < b ? -1 : 1)).slice(0, 5);
    const front = ids.filter(id => ['tank', 'warrior'].includes(FD.HERO[id].role)).slice(0, 2);
    for (const id of ids) if (front.length < 2 && !front.includes(id)) front.push(id);
    const back = ids.filter(id => !front.includes(id));
    return [front[0], front[1], back[0], back[1], back[2]].map(x => x || null);
  };
  Fan.teamPower = fan => fan.team.reduce((p, id) => p + (id ? Fan.power(fan, id) : 0), 0);

  // 스킬 n(0~3): 해금 레벨에 1, 이후 20레벨마다 +1. 못 열었으면 0
  Fan.skillLevelAt = (lv, n) => {
    const u = FD.SKILL_UNLOCK[n];
    if (u == null || lv < u) return 0;
    return 1 + Math.floor((lv - u) / FD.SKILL_LV_STEP);
  };
  Fan.skillLevel = (fan, id, n) => (fan.heroes[id] ? Fan.skillLevelAt(Fan.levelOf(fan, id), n) : 0);
})();
