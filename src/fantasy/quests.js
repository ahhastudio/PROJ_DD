'use strict';
// 의뢰 게시판 — 영웅을 시간제로 보내 보상을 받는다(파견 중에도 전투에는 나갈 수 있다). DOM 없음.
//   하루 목록: 개인 의뢰 N개(게시판 레벨 표) + 팀 의뢰 1개. 날짜가 바뀌면 안 시작한 의뢰만 새로 굴린다(진행 중은 남는다).
//   조건: 인원(1~3), 최소 등급, 진영(방랑자는 어느 진영으로든 셈). 게시판 레벨은 3성 이상 의뢰를 끝낸 횟수(xp)로 오른다.
// 상태: fan.quests = { day, list:[의뢰], busy:{영웅: 의뢰id}, level, xp, nextId }
//   의뢰 = { id, tier, hours, need, minRar, faction|null, team, reward, startedAt|null, heroes:[] }
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  // 수치는 시작값 — Task 9 봇이 맞춘다
  //   levels: xp가 xp 이상이면 그 레벨(개인 의뢰 solo개). xpTier: 이 등급 이상 의뢰를 끝내야 xp +1
  //   hours: 등급별 소요 시간(1~5성). 팀 의뢰는 teamHours · 보상 teamMul배
  Fan.QUESTS = {
    levels: [{ xp: 0, solo: 4 }, { xp: 5, solo: 5 }, { xp: 15, solo: 6 }, { xp: 30, solo: 7 }, { xp: 50, solo: 7 }, { xp: 80, solo: 8 }],
    xpTier: 3, hours: [1, 2, 4, 8, 8], teamHours: 8, teamMul: 2, team: 1,
    // 새로고침 값(하루 n번째, Task 9): 표가 끝나면 그날은 더 못 한다(하루 2번).
    //   새 게시판 8개의 기대 보상은 다이아로 쳐서 약 1,160(20장, 전단 = 모집 300 · 증표 = 상점 80 · 골드 · 가루 = 상점 값) →
    //   첫 번째(50)만 이득인 일일 혜택이고 두 번째(1,300)는 기대값보다 비싸 다이아 → 의뢰 → 전단이 되풀이되지 않는다(시험 quest_refresh_greedy_ev)
    refreshCost: [50, 1300],
    tierWeights: [30, 28, 20, 14, 8], teamTiers: [3, 4, 5],
    // 등급별 최소 등급 후보 · 인원 후보
    minRar: [['r'], ['r', 'sr'], ['sr'], ['sr', 'ssr'], ['ssr']],
    need: [[1], [1, 2], [1, 2], [2, 3], [3]],
    factionChance: 0.5,
    // 보상: 금 · 가루는 늘 / 다이아 2성~ / 전단 4성~ / 증표 5성만. 장이 오를수록 금 · 가루가 커진다(장당 +chGrow)
    reward: { gold: 400, dust: 20, dia: 8, flyer: 1, badge: 1, chGrow: 0.12 },
  };
  const RANK = { r: 0, sr: 1, ssr: 2, wanderer: 3 };

  Fan.newQuests = () => ({ day: '', list: [], busy: {}, level: 1, xp: 0, nextId: 1, teamDay: '', rerolls: 0 });
  const ensure = fan => { if (!fan.quests || !Array.isArray(fan.quests.list)) fan.quests = Fan.newQuests(); return fan.quests; };

  Fan.questLevel = fan => {
    const xp = ensure(fan).xp, L = Fan.QUESTS.levels;
    let lv = 1;
    for (let i = 0; i < L.length; i++) if (xp >= L[i].xp) lv = i + 1;
    return lv;
  };
  Fan.questReward = (tier, chapter = 0) => {
    const R = Fan.QUESTS.reward, m = tier * (1 + R.chGrow * Math.max(0, chapter - 1));
    const r = { gold: Math.round(R.gold * m), dust: Math.max(1, Math.round(R.dust * m)), dia: 0, flyer: 0, badge: 0 };
    if (tier >= 2) r.dia = R.dia * (tier - 1);
    if (tier >= 4) r.flyer = R.flyer * (tier - 3);
    if (tier === 5) r.badge = R.badge;
    return r;
  };

  const make = (fan, rng, team) => {
    const Q = Fan.QUESTS, qs = fan.quests;
    let tier;
    if (team) tier = rng.pick(Q.teamTiers);
    else { const w = Q.tierWeights, tot = w.reduce((a, b) => a + b, 0); let k = rng.next() * tot; tier = 1; for (let i = 0; i < w.length; i++) { if (k < w[i]) { tier = i + 1; break; } k -= w[i]; } }
    const minRar = rng.pick(Q.minRar[tier - 1]);
    const need = team ? 3 : rng.pick(Q.need[tier - 1]);
    const fac = tier >= 2 && rng.next() < Q.factionChance ? rng.pick(FD.BASE_FACTIONS) : null;
    const rw = Fan.questReward(tier, Fan.chapterOf(fan));
    if (team) for (const k in rw) rw[k] *= Q.teamMul;
    return { id: 'q' + (qs.nextId++), tier, hours: team ? Q.teamHours : Q.hours[tier - 1], need, minRar, faction: fac, team: !!team, reward: rw, startedAt: null, heroes: [] };
  };
  // 안 시작한 의뢰를 지우고 새로 채운다
  const fill = fan => {
    const qs = fan.quests, Q = Fan.QUESTS;
    qs.list = qs.list.filter(q => q.startedAt != null);
    // 다른 행동(모집 등)과 무관하게 굴린다: fan.seed + 날짜 + 새로고침 횟수로 시드(fan.rs는 쓰지 않는다)
    let h = 2166136261;
    for (const c of qs.day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    const rng = G.rng((Math.imul(fan.seed | 0, 2654435761) ^ h ^ Math.imul(qs.rerolls | 0, 40503)) >>> 0);
    const solo = Q.levels[Fan.questLevel(fan) - 1].solo;
    const fresh = [];
    for (let i = 0; i < solo; i++) fresh.push(make(fan, rng, false));
    // 팀 의뢰는 하루 1개: 진행 중인 팀 의뢰가 있거나 오늘 이미 팀 의뢰를 시작했으면 새로 만들지 않는다
    const teamBusy = qs.list.some(q => q.team) || qs.teamDay === qs.day;
    if (!teamBusy) for (let i = 0; i < Q.team; i++) fresh.push(make(fan, rng, true));
    qs.list = fresh.concat(qs.list);
  };

  // 날이 바뀌었으면(또는 처음이면) 목록을 만든다. 만들었으면 true
  Fan.questRoll = (fan, now) => {
    if (!fan.unlocked || !fan.unlocked.quests) return false;
    const qs = ensure(fan), k = Fan.dayKey(now);
    // 시계가 거꾸로 가도 판을 되돌리지 않는다(앞으로만)
    if (typeof qs.day === 'string' && k <= qs.day) return false;
    qs.day = k; qs.rerolls = 0; qs.level = Fan.questLevel(fan);
    fill(fan);
    return true;
  };

  const find = (fan, qid) => ensure(fan).list.find(q => q.id === qid) || null;
  const heroOk = (fan, q, id) => {
    const d = FD.HERO[id];
    if (!d || !fan.heroes[id] || fan.quests.busy[id]) return false;
    if (RANK[d.rarity] < RANK[q.minRar]) return false;
    return !q.faction || d.faction === q.faction || d.faction === 'wanderer';
  };

  // 화면용: 영웅이 그 의뢰에 갈 수 있나 → 'ok' | 'busy'(파견 중) | 'rarity' | 'faction' | null(의뢰 · 영웅 없음)
  Fan.questHeroState = (fan, qid, id) => {
    const q = find(fan, qid), d = FD.HERO[id];
    if (!q || !d || !fan.heroes[id]) return null;
    if (fan.quests.busy[id]) return 'busy';
    if (RANK[d.rarity] < RANK[q.minRar]) return 'rarity';
    if (q.faction && d.faction !== q.faction && d.faction !== 'wanderer') return 'faction';
    return 'ok';
  };

  Fan.questStart = (fan, qid, heroIds, now) => {
    if (!fan.unlocked || !fan.unlocked.quests) return false;
    Fan.questRoll(fan, now);
    const q = find(fan, qid);
    if (!q || q.startedAt != null || !Array.isArray(heroIds) || heroIds.length !== q.need) return false;
    if (new Set(heroIds).size !== heroIds.length || !heroIds.every(id => heroOk(fan, q, id))) return false;
    q.startedAt = now; q.heroes = heroIds.slice();
    if (q.team) fan.quests.teamDay = fan.quests.day;
    for (const id of heroIds) fan.quests.busy[id] = q.id;
    if (Fan.act) Fan.act(fan, 'questSend', 1, now);
    return true;
  };

  // 조건을 맞추는 가장 약한 조합(전투력 낮은 순 · 같으면 id 순). 안 되면 null
  Fan.questAuto = (fan, qid) => {
    const q = find(fan, qid);
    if (!q || q.startedAt != null) return null;
    const pool = Object.keys(fan.heroes).filter(id => heroOk(fan, q, id));
    if (pool.length < q.need) return null;
    const pw = {}; for (const id of pool) pw[id] = Fan.power(fan, id);
    pool.sort((a, b) => pw[a] - pw[b] || (a < b ? -1 : 1));
    return pool.slice(0, q.need);
  };

  Fan.questDone = (q, now) => q.startedAt != null && now >= q.startedAt + q.hours * 3600000;

  // 시작했고 아직 안 끝난 의뢰를 모두 끝난 것으로 당긴다(받기는 평소대로). 당긴 개수
  Fan.questRush = (fan, now) => {
    let n = 0;
    for (const q of (fan.quests && fan.quests.list) || []) {
      if (q.startedAt == null || Fan.questDone(q, now)) continue;
      q.startedAt = now - q.hours * 3600000; n++;
    }
    return n;
  };

  Fan.questClaim = (fan, qid, now) => {
    const qs = ensure(fan), q = find(fan, qid);
    if (!q || !Fan.questDone(q, now)) return null;
    for (const id of q.heroes) if (qs.busy[id] === q.id) delete qs.busy[id];
    qs.list = qs.list.filter(x => x !== q);
    const r = q.reward;
    fan.cur.gold += r.gold; fan.cur.dust += r.dust; fan.cur.dia += r.dia; fan.cur.flyer += r.flyer; fan.cur.badge += r.badge;
    if (q.tier >= Fan.QUESTS.xpTier) { qs.xp++; qs.level = Fan.questLevel(fan); }
    if (Fan.count) Fan.count(fan, 'quest', 1, now);
    if (Fan.actGold) Fan.actGold(fan, 'goldEarn', r, now);
    return { rewards: Object.assign({}, r) };
  };

  // 끝난 의뢰 수(빨간 점) · 모두 받기(받은 수와 합친 보상)
  Fan.questClaimable = (fan, now) => (fan.quests && Array.isArray(fan.quests.list) ? fan.quests.list.filter(q => Fan.questDone(q, now)).length : 0);
  Fan.questClaimAll = (fan, now) => {
    const sum = { gold: 0, dust: 0, dia: 0, flyer: 0, badge: 0 };
    let n = 0;
    for (const q of ensure(fan).list.filter(x => Fan.questDone(x, now))) {
      const r = Fan.questClaim(fan, q.id, now);
      if (!r) continue;
      n++;
      for (const k in sum) sum[k] += r.rewards[k] || 0;
    }
    return { n, rewards: sum };
  };

  // 다음 새로고침 값(오늘 한 횟수로 표에서). 오늘 더 못 하면 null
  Fan.questRefreshCost = (fan, now) => {
    if (now != null && fan.unlocked && fan.unlocked.quests) Fan.questRoll(fan, now);
    const C = Fan.QUESTS.refreshCost, n = (fan.quests && fan.quests.rerolls) | 0;
    return n < C.length ? C[n] : null;
  };
  // 다이아로 안 시작한 의뢰를 다시 굴린다(진행 중은 그대로)
  Fan.questRefresh = (fan, now) => {
    if (!fan.unlocked || !fan.unlocked.quests) return false;
    Fan.questRoll(fan, now);
    const cost = Fan.questRefreshCost(fan);
    if (cost == null || fan.cur.dia < cost) return false;
    fan.cur.dia -= cost;
    fan.quests.rerolls = (fan.quests.rerolls | 0) + 1;
    fill(fan);
    return true;
  };
})();
