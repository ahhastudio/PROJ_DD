'use strict';
// 판타지 「방치 용사단」 밸런스 봇: 화면 없이 며칠을 압축해 돌리고 "며칠째 몇 장"을 잰다(설계서 3-1).
//   node tools/fanbot.js [--days=30] [--seeds=1-8] [--spd=3] [--len=분(접속 길이 고정)] [--speed=2(전투 ×2)]
//     [--dia(하루 다이아 수입 · 지출 표)] [--after=N(엔딩 뒤 N일 더)]
// 하루 spd번(2~4) 접속하는 사람을 흉내 낸다. 접속 사이에는 창이 닫혀 있어 보급함만 쌓이고(12시간 상한),
// 접속 중(20~40분)에만 전투가 돈다. 시간은 모두 가짜 now(밀리초)로 흐른다 — 실제 대기 · Date.now() 없음.
// 앞에서 지면 게임 규칙대로 마지막으로 깬 곳으로 물러나 모은다(자동 재도전 10번마다). 봇은 정리(레벨 · 모집 · 각성)를
// 할 때마다 보스 도전을 누른다.
// 2단계 수입원도 접속마다 다 쓴다: 출석 · 우편 · 의뢰(questAuto) · 상점(다이아는 남겨 두고 전단 · 증표, 골드로 재료) ·
// 유대(기준 5명 밖의 가장 센 영웅을 칸에) · 첨탑(본 첨탑은 접속마다 몇 층, 진영 첨탑은 하루 한도까지) · 임무 · 상자 · 업적.
// 다이아는 출처별로 기록한다(tally.diaIn · diaOut) → 하루 수입 · 지출 표(--dia).
const path = require('path');
const { loadAll } = require(path.join(__dirname, '..', 'test', 'helpers'));

const HOUR = 3600 * 1000;
// 접속 시각(현지 시) — 하루 횟수별
const SESSION_HOURS = { 1: [20], 2: [9, 21], 3: [8, 13, 21], 4: [8, 13, 19, 23] };
const DIA_RESERVE = 300;   // 다이아 모집은 이만큼 남기고 10회분(3000)이 넘을 때만
const APEX = 8;            // 각성 사다리의 정점(초월) 단계
const SPIRE_PER_SESSION = 10;   // 본 첨탑: 한 정리에 이만큼까지 오른다(지면 멈춤)
const SPIRE_TRY = 0.9;     // 진형 전투력이 권장의 이 배 이상일 때만 도전
const QUEST_IDLE = 8;      // 의뢰 새로고침: 쉬는 영웅이 이만큼 이상일 때
const MAT_GOLD = 0.1;      // 상점 재료(가루 · 강화석 · 장비)는 가진 골드의 이 몫 이하일 때만 산다

function makePlayer(G) {
  const Fan = G.Fan, FD = G.FD, GR = FD.GEAR;
  const tally = { pulls: 0, gold: { supply: 0, clear: 0, farm: 0 }, xp: { supply: 0, clear: 0, farm: 0 }, diaIn: {}, diaOut: {}, spireFights: 0 };   // 봇 쪽 기록(게임 상태 fan.stats에는 넣지 않는다)
  // 다이아 출처 기록: fn 앞뒤의 다이아 차이를 src에 넣는다(+ 수입, − 지출)
  const dia = (fan, src, fn) => {
    const d0 = fan.cur.dia, r = fn(), d = fan.cur.dia - d0;
    if (d > 0) tally.diaIn[src] = (tally.diaIn[src] || 0) + d;
    else if (d < 0) tally.diaOut[src] = (tally.diaOut[src] || 0) - d;
    return r;
  };
  const isSsr = id => ['ssr', 'wanderer'].includes(FD.HERO[id].rarity);

  // 지금 장수로 갈 수 있는 가장 높은 단계(각성은 공짜라 장수만 본다)
  const reachTier = (fan, id) => {
    const h = fan.heroes[id], max = Math.min(FD.RARITY[FD.HERO[id].rarity].maxTier, FD.TIERS.length - 1);
    let t = h.tier, c = h.copies;
    while (t < max && c >= FD.TIERS[t + 1].copies) { c -= FD.TIERS[t + 1].copies; t++; }
    return t;
  };
  // 이 영웅을 lv(상한까지)로 키웠을 때의 전투력 — 장비는 지금 그대로
  const projected = (fan, id, lv) => {
    const h = fan.heroes[id], save = [h.lv, h.tier];
    h.tier = reachTier(fan, id);
    h.lv = Math.max(h.lv, Math.min(lv, FD.TIERS[h.tier].cap));
    const p = Fan.power(fan, id);
    [h.lv, h.tier] = save;
    return p;
  };

  // 진형: 주력 수준(팀 최고 레벨)까지 키운다고 보고 전투력 상위 5명. 앞줄은 탱커 · 전사 우선(bestTeam과 같은 규칙)
  const pickTeam = fan => {
    const ids = Object.keys(fan.heroes).filter(id => FD.HERO[id]);
    const ref = Math.max(1, ...fan.team.filter(Boolean).map(id => Fan.levelOf(fan, id)));
    const top = ids.map(id => [id, projected(fan, id, ref)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5).map(x => x[0]);
    const front = top.filter(id => ['tank', 'warrior'].includes(FD.HERO[id].role)).slice(0, 2);
    for (const id of top) if (front.length < 2 && !front.includes(id)) front.push(id);
    const back = top.filter(id => !front.includes(id));
    return [front[0], front[1], back[0], back[1], back[2]].map(x => x || null);
  };

  const recruit = (fan, rng) => {
    if (!fan.unlocked.recruit) return;
    // 관심 명단: 진영마다 가진 장수가 많은 ssr부터 5명
    if (fan.unlocked.focus) for (const f of FD.BASE_FACTIONS) {
      const pool = FD.HEROES.filter(h => h.faction === f && h.rarity === 'ssr').map(h => h.id);
      const own = id => (fan.heroes[id] ? 1 + fan.heroes[id].copies + fan.heroes[id].tier * 2 : 0);
      const pick = pool.sort((a, b) => own(b) - own(a) || (a < b ? -1 : 1)).slice(0, Fan.RECRUIT.focusMax);
      if (!fan.focus[f] || fan.focus[f].join() !== pick.join()) Fan.setFocus(fan, f, pick);
    }
    const pull = n => { const r = Fan.recruit(fan, n, rng); if (r.ok) tally.pulls += n; return r.ok; };
    while (fan.cur.flyer >= 10) pull(10);
    while (fan.cur.flyer > 0) pull(1);
    dia(fan, 'recruit', () => { while (fan.cur.dia >= DIA_RESERVE + Fan.recruitCost(fan, 10).dia && pull(10)); });
    // 증표 100 → 기본 진영 ssr 하나를 정점(단계 8)까지 몰아준다. 정점이면 다음으로 많이 가진 ssr(주력 몇 명을 초월까지)
    while (fan.cur.badge >= Fan.RECRUIT.badgeNeed) {
      const cands = Object.keys(fan.heroes).filter(id => FD.HERO[id].rarity === 'ssr' && reachTier(fan, id) < APEX);
      const score = id => reachTier(fan, id) * 10 + fan.heroes[id].copies + (fan.team.includes(id) ? 5 : 0);
      cands.sort((a, b) => score(b) - score(a) || (a < b ? -1 : 1));
      const id = cands[0] || FD.HEROES.find(h => h.rarity === 'ssr' && !fan.heroes[h.id]).id;
      if (!Fan.badgePick(fan, id)) break;
    }
  };

  const gear = fan => {
    const team = fan.team.filter(Boolean);
    // 진형 밖 영웅이 낀 장비는 벗긴다 → 진형이 먼저 고른다
    for (const id in fan.heroes) if (!team.includes(id)) for (const s of GR.SLOTS) Fan.unequip(fan, id, s);
    for (const id of team) Fan.autoEquip(fan, id);
    // 별: 낀 장비 중 점수 높은 것부터, 강화석이 되는 만큼(골드는 레벨에 먼저 쓴다 → 골드 10% 이내만)
    const worn = [];
    for (const id of team) for (const s of GR.SLOTS) { const u = fan.heroes[id].gear[s]; if (u != null) worn.push([u, id]); }
    const it = u => fan.gearInv.find(x => x.uid === u);
    worn.sort((a, b) => Fan.gearScore(it(b[0]), FD.HERO[b[1]].faction) - Fan.gearScore(it(a[0]), FD.HERO[a[1]].faction));
    for (const [u] of worn) {
      for (;;) {
        const x = it(u), c = x && GR.starCost(x.q, x.star + 1);
        if (!c || c.gold > fan.cur.gold * 0.1 || !Fan.starUp(fan, u)) break;
      }
    }
    // 분해: 안 낀 장비 중 칸 · 유형마다 점수 상위 1점만 남긴다
    const wornSet = new Set(worn.map(w => w[0])), keep = new Set(), best = {};
    for (const x of fan.gearInv) {
      if (wornSet.has(x.uid)) continue;
      const k = x.slot + x.type, sc = Fan.gearScore(x, null);
      if (!best[k] || sc > best[k][1]) best[k] = [x.uid, sc];
    }
    for (const k in best) keep.add(best[k][0]);
    Fan.dismantle(fan, fan.gearInv.filter(x => !wornSet.has(x.uid) && !keep.has(x.uid)).map(x => x.uid));
  };

  const levels = fan => {
    // 진형 안에서 전투력이 가장 낮은 영웅부터 한 레벨씩
    for (let guard = 0; guard < 100000; guard++) {
      const can = fan.team.filter(id => id && Fan.canLevel(fan, id));
      if (!can.length) return;
      can.sort((a, b) => Fan.power(fan, a) - Fan.power(fan, b));
      Fan.levelUp(fan, can[0]);
    }
  };

  // ── 2단계 ──
  // 우편: 주간 상자(weekly)와 운영 공지를 나눠 기록
  const mail = fan => {
    for (const m of Fan.mailList(fan)) {
      if (m.claimed || !m.rewards.dia) continue;
      dia(fan, m.key === 'weekly' ? 'weekChest' : 'notice', () => Fan.mailClaim(fan, m.id));
    }
    Fan.mailClaimAll(fan);
  };
  // 의뢰: 끝난 것 받기 → 안 시작한 것을 조건에 맞는 가장 약한 조합으로 모두 보낸다(새로고침은 안 한다)
  const quests = (fan, now) => {
    if (!fan.unlocked.quests) return;
    Fan.questRoll(fan, now);
    dia(fan, 'quest', () => Fan.questClaimAll(fan, now));
    const send = () => {
      for (const q of fan.quests.list.slice()) {
        if (q.startedAt != null) continue;
        const ids = Fan.questAuto(fan, q.id);
        if (ids) Fan.questStart(fan, q.id, ids, now);
      }
    };
    send();
    // 하루 첫 새로고침만: 쉬는 영웅이 QUEST_IDLE명 이상이고 다이아가 남을 때(다이아 → 의뢰 보상이 되풀이되지 않는지 보려고 쓴다)
    const idle = Object.keys(fan.heroes).filter(id => !fan.quests.busy[id]).length;
    if (!fan.quests.rerolls && idle >= QUEST_IDLE && fan.cur.dia >= DIA_RESERVE + Fan.questRefreshCost(fan, now)) {
      if (dia(fan, 'questRefresh', () => Fan.questRefresh(fan, now))) send();
    }
  };
  // 상점: 다이아는 DIA_RESERVE를 남기고 전단 · 증표만, 골드는 MAT_GOLD 몫 이하인 재료 · 장비. 무료 새로고침 1번
  const shop = (fan, now) => {
    const buy = () => {
      for (const o of Fan.shopList(fan, now)) {
        if (o.bought) continue;
        const p = o.price;
        const ok = p.dia ? ['flyer', 'badge'].includes(o.kind) && fan.cur.dia >= DIA_RESERVE + p.dia
          : ['dust', 'stone', 'gear'].includes(o.kind) && p.gold <= fan.cur.gold * MAT_GOLD;
        if (ok) dia(fan, 'shop', () => Fan.shopBuy(fan, o.slot, now));
      }
    };
    buy();
    if (Fan.shopRefreshCost(fan, now) === 0 && Fan.shopRefresh(fan, now)) buy();
  };
  // 유대: 빈 칸(쿨타임 아님)에 기준 5명 밖의 가장 센 영웅(단계 → 전투력 순).
  // 진형에 든 영웅이 칸에 묶여 단계 상한보다 낮게 멈춰 있으면 뺀다(레벨업이 막혀 진형이 함께 멈추는 걸 막는다 — 칸은 24시간 쿨타임)
  const bond = (fan, now) => {
    const n = Fan.bondSlots(fan);
    if (!n) return;
    Fan.bondSync(fan);
    const bl = Fan.bondLevel(fan);
    fan.bond.slots.forEach((s, i) => {
      if (s && s.id && fan.team.includes(s.id) && bl < FD.TIERS[fan.heroes[s.id].tier].cap) Fan.bondTake(fan, i, now);
    });
    for (let i = 0; i < n; i++) {
      const s = fan.bond.slots[i];
      if (s && (s.id || s.cdUntil > now)) continue;
      const c = Object.keys(fan.heroes).filter(id => Fan.bondCanPut(fan, id))
        .sort((a, b) => fan.heroes[b].tier - fan.heroes[a].tier || Fan.power(fan, b) - Fan.power(fan, a) || (a < b ? -1 : 1));
      if (!c.length || !Fan.bondPut(fan, i, c[0], now)) break;
    }
  };
  // 첨탑: 전투를 직접 돌린다(시간은 쓰지 않는다 — 캠페인 전투는 따로 돈다). 지면 그 첨탑은 이번 정리에서 그만
  const climb = (fan, kind, max, now, rng) => {
    for (let k = 0; k < max; k++) {
      const next = Fan.spireNext(fan, kind);
      if (next == null || Fan.spireLeft(fan, kind, now) <= 0) return;
      if (Fan.spireTeamPower(fan, kind) < Fan.spirePower(kind, next) * SPIRE_TRY) return;
      const bt = Fan.spireBattle(fan, kind, (tally.spireFights * 2654435761 + 17) >>> 0, now);   // 모집 굴림(rng)과 따로
      if (!bt) return;
      bt.opts.autoUlt = !!(fan.auto.ult && fan.unlocked.autoUlt);
      G.FB.step(bt, 120, Fan.NO_MODS);
      tally.spireFights++;
      const won = G.FB.over(bt) === 'win' && dia(fan, 'spire', () => Fan.spireWin(fan, kind, bt, now));
      Fan.spireClose(fan);
      if (!won) return;
    }
  };
  // 진영 첨탑은 편성의 그 진영 영웅만 나간다 → 그 진영 + 떠돌이 중 전투력 상위 5명으로 편성을 잠깐 바꿔 오르고 되돌린다
  const factionTeam = (fan, f) => {
    const ok = id => FD.HERO[id] && (FD.HERO[id].faction === f || FD.HERO[id].faction === 'wanderer');
    const top = Object.keys(fan.heroes).filter(ok).sort((a, b) => Fan.power(fan, b) - Fan.power(fan, a) || (a < b ? -1 : 1)).slice(0, 5);
    const front = top.filter(id => ['tank', 'warrior'].includes(FD.HERO[id].role)).slice(0, 2);
    for (const id of top) if (front.length < 2 && !front.includes(id)) front.push(id);
    const back = top.filter(id => !front.includes(id));
    return [front[0], front[1], back[0], back[1], back[2]].map(x => x || null);
  };
  const spire = (fan, now, rng) => {
    if (Fan.spireUnlocked(fan, 'main')) climb(fan, 'main', SPIRE_PER_SESSION, now, rng);
    if (Fan.spireUnlocked(fan, 'tide')) {
      const keep = fan.team;
      for (const f of FD.BASE_FACTIONS) { fan.team = factionTeam(fan, f); climb(fan, f, Fan.SPIRE.dailyFaction, now, rng); }
      fan.team = keep;
    }
  };
  // 임무 · 활동 상자 · 업적 · (주간 상자는 우편으로 오므로) 우편
  const claims = (fan, now) => {
    for (const t of Fan.taskList(fan, now)) if (t.done && !t.claimed) Fan.taskClaim(fan, t.id, now);
    for (const w of ['d', 'w']) for (const tier of Fan.TASK_CHEST.tiers) dia(fan, w === 'd' ? 'dayChest' : 'weekChest', () => Fan.taskChest(fan, w, tier, now));
    dia(fan, 'ach', () => Fan.achClaimAll(fan));
    mail(fan);
  };

  // 접속 한 번의 정리(전투 전)
  const manage = (fan, now, rng) => {
    Fan.rollDay(fan, now);
    const add = (src, p) => { tally.gold[src] += p.gold || 0; tally.xp[src] += p.xp || 0; };
    dia(fan, 'supply', () => add('supply', Fan.claimSupply(fan, now)));
    if (fan.unlocked.rush && Fan.rushCost(fan, now) === 0) add('supply', Fan.rush(fan, now).gain);
    dia(fan, 'checkin', () => Fan.checkinClaim(fan, now));
    mail(fan);
    quests(fan, now);
    shop(fan, now);
    recruit(fan, rng);
    for (const id in fan.heroes) while (Fan.canAwaken(fan, id)) Fan.awaken(fan, id);
    fan.team = pickTeam(fan);
    levels(fan);
    gear(fan);
    levels(fan);
    fan.team = pickTeam(fan);
    bond(fan, now);
    spire(fan, now, rng);
    claims(fan, now);
    recruit(fan, rng);   // 받은 전단 · 다이아로 한 번 더(레벨은 다음 정리에서)
    for (const id in fan.heroes) while (Fan.canAwaken(fan, id)) Fan.awaken(fan, id);
    Fan.restart(fan);
    if (!fan.auto.push) Fan.challenge(fan);   // 키웠으니 앞에 다시 도전(물러나 모으던 중이면)
  };
  return { manage, pickTeam, reachTier, tally };
}

// days일 동안 하루 sessionsPerDay번 접속. trainer: 트레이너 봇은 아직 없다(트레이너는 뒤로 미룸) → true면 에러
// after: 엔딩 뒤에도 이만큼 날을 더 돈다(후반 다이아가 불어나지 않는지 보려고)
function runFanBot({ seed = 1, days = 30, sessionsPerDay = 3, trainer = false, tune, sessionMin = null, speed = 1, after = 0 } = {}) {
  if (trainer) throw new Error('fanbot: 트레이너 봇은 아직 없다(판타지 트레이너는 뒤로 미룸)');
  const G = loadAll();
  applyTune(G, tune);
  const Fan = G.Fan, FD = G.FD;
  const rng = G.rng((seed * 7919 + 13) >>> 0);
  const P = makePlayer(G);
  // 시각을 받지 않는 집계(레벨업 · 모집 · 각성 · 별 · 분해)는 실제 Date.now() 대신 봇의 가짜 시각으로
  let simNow = 0;
  const count0 = Fan.count;
  Fan.count = (f, key, n = 1, now) => count0(f, key, n, now === undefined ? simNow : now);
  const hours = SESSION_HOURS[sessionsPerDay] || SESSION_HOURS[3];
  const day0 = new Date(2026, 11, 1).getTime();   // 현지 0시
  const fan = Fan.newGame(seed, day0 + hours[0] * HOUR);
  const byDay = [], reach = {};   // reach[장] = 처음 그 장에 들어선 날(1부터)
  let endDay = null, battles = 0, lastCh = 0, streak = 0, wall = { n: 0, stage: null, day: 0 };
  const note = d => {
    const st = FD.stageList()[Math.max(0, FD.stageIndex(fan.stage))];
    const ch = Fan.frontier(fan) == null ? FD.CHAPTERS + 1 : st.ch;   // 21 = 엔딩(다 깸 — 그 뒤 마지막 보스에서 져 물러나도)
    for (let c = lastCh + 1; c <= ch; c++) if (reach[c] == null) reach[c] = d;
    lastCh = Math.max(lastCh, ch);
  };
  for (let d = 1; d <= days; d++) {
    for (const h of hours) {
      const t0 = day0 + (d - 1) * 24 * HOUR + h * HOUR;
      const rlen = (20 + Math.floor(rng.next() * 21)) * 60;   // 창을 연 시간(초)
      const len = sessionMin ? sessionMin * 60 : rlen;
      fan.auto.speed = speed;
      const before = fan.best;
      simNow = t0;
      P.manage(fan, t0, rng);
      // 접속 중: 1초씩 전투. 중간(10분마다)에 다시 정리한다 — 깬 보상으로 레벨 · 각성
      for (let s = 0; s < len; s++) {
        simNow = t0 + s * 1000;
        const d0 = fan.cur.dia;
        const ev = Fan.tick(fan, speed, Fan.NO_MODS, t0 + s * 1000);   // 시계처럼: 실제 1초 × 전투 속도
        if (fan.cur.dia > d0) P.tally.diaIn.clear = (P.tally.diaIn.clear || 0) + fan.cur.dia - d0;   // 전투 중 다이아 = 첫 클리어(정예 · 보스)
        for (const e of ev) {
          if (e.type === 'fanClear' || e.type === 'fanLose' || e.type === 'fanFarm') battles++;
          const src = e.type === 'fanFarm' ? 'farm' : e.type === 'fanClear' ? 'clear' : null;
          if (src && e.rewards) { P.tally.gold[src] += e.rewards.gold || 0; P.tally.xp[src] += e.rewards.xp || 0; }
        }
        if (fan.stats.stopped) break;
        if (s % 600 === 599) P.manage(fan, t0 + s * 1000, rng);
      }
      note(d);
      // 벽: 한 접속 내내 가장 멀리 깬 곳이 그대로였던 횟수(연속). 벽 = 그 다음 스테이지
      if (fan.best === before && !fan.stats.stopped && Fan.frontier(fan)) { streak++; if (streak > wall.n) wall = { n: streak, stage: Fan.frontier(fan), day: d }; } else streak = 0;
    }
    const team = fan.team.filter(Boolean);
    byDay.push({
      day: d, chapter: FD.stageList()[Math.max(0, FD.stageIndex(fan.stage))].ch, stage: fan.stage, best: fan.best,
      power: Fan.teamPower(fan), rec: FD.stagePower(fan.stage),
      heroesAwakened: Object.values(fan.heroes).filter(h => h.tier >= 6).length,
      maxLv: Math.max(...team.map(id => Fan.levelOf(fan, id))), tiers: team.map(id => fan.heroes[id].tier).join(''),
      dia: fan.cur.dia, flyers: fan.cur.flyer, pulls: P.tally.pulls, diaIn: Object.assign({}, P.tally.diaIn), diaOut: Object.assign({}, P.tally.diaOut),
      spire: Object.assign({}, fan.spire, { daily: undefined }), quests: (fan.total && fan.total.quest) || 0, bond: ((fan.bond && fan.bond.slots) || []).filter(x => x.id).length, gold: Object.assign({}, P.tally.gold), xp: Object.assign({}, P.tally.xp), heroes: Object.keys(fan.heroes).length, done: Fan.frontier(fan) == null,
    });
    if (byDay[byDay.length - 1].done) { if (endDay == null) endDay = d; if (d - endDay >= after) break; }
  }
  return { seed, byDay, reach, battles, wall };
}

// tune: { 'Fan.CURVE.costGrow': 1.04, ... } — 조정 실험용 덮어쓰기
function applyTune(G, tune) {
  for (const [k, v] of Object.entries(tune || {})) {
    const parts = k.split('.'), last = parts.pop();
    parts.reduce((o, p) => o[p], G)[last] = v;
  }
  G.FD.resetPower();
}

// 장별 도달일 표(중앙값 · 최소 · 최대). 21행 = 엔딩(20장 보스 클리어)
function chapterTable(runs, chapters = 20) {
  const rows = [];
  for (let c = 1; c <= chapters + 1; c++) {
    const v = runs.map(r => r.reach[c]).filter(x => x != null).sort((a, b) => a - b);
    const med = v.length ? v[Math.floor((v.length - 1) / 2)] : null;
    rows.push({ ch: c > chapters ? 'end' : c, med, min: v[0] == null ? null : v[0], max: v.length ? v[v.length - 1] : null, n: v.length, of: runs.length });
  }
  return rows;
}

// 하루 다이아 수입 · 지출(출처별, 시드 평균). 그날까지 돈 시드만 센다
const DIA_IN = ['supply', 'clear', 'checkin', 'dayChest', 'weekChest', 'quest', 'spire', 'ach', 'notice'];
const DIA_OUT = ['recruit', 'shop', 'questRefresh'];
function diaTable(runs) {
  const days = Math.max(...runs.map(r => r.byDay.length)), rows = [];
  for (let d = 1; d <= days; d++) {
    const rs = runs.filter(r => r.byDay[d - 1]), row = { day: d, n: rs.length, in: {}, out: {}, bal: 0 };
    const delta = (r, side, k) => (r.byDay[d - 1][side][k] || 0) - (d > 1 ? r.byDay[d - 2][side][k] || 0 : 0);
    for (const k of DIA_IN) row.in[k] = rs.reduce((a, r) => a + delta(r, 'diaIn', k), 0) / rs.length;
    for (const k of DIA_OUT) row.out[k] = rs.reduce((a, r) => a + delta(r, 'diaOut', k), 0) / rs.length;
    row.bal = rs.reduce((a, r) => a + r.byDay[d - 1].dia, 0) / rs.length;
    rows.push(row);
  }
  return rows;
}

module.exports = { runFanBot, chapterTable, applyTune, makePlayer, diaTable, DIA_IN, DIA_OUT };

if (require.main === module) {
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
  const range = s => { const m = /^(\d+)-(\d+)$/.exec(s); return m ? Array.from({ length: +m[2] - +m[1] + 1 }, (_, k) => +m[1] + k) : s.split(',').map(Number); };
  const seeds = range(arg('seeds') || '1-8');
  const days = +(arg('days') || 30), spd = +(arg('spd') || 3), sessionMin = arg('len') ? +arg('len') : null, speed = +(arg('speed') || 1);
  const FD_FACS = ['tide', 'cog', 'dune', 'frost'];
  const tune = process.env.TUNE ? JSON.parse(process.env.TUNE) : undefined;
  const after = +(arg('after') || 0);
  const runs = seeds.map(seed => runFanBot({ seed, days, sessionsPerDay: spd, tune, sessionMin, speed, after }));
  if (process.argv.includes('--verbose')) for (const r of runs) for (const d of r.byDay) console.log(r.seed, JSON.stringify(d));
  console.log(`seeds ${seeds.join(',')} · ${days}일 · 하루 ${spd}회 접속` + (sessionMin ? ` · 접속 ${sessionMin}분` : '') + (speed !== 1 ? ` · 전투 ×${speed}` : ''));
  console.log('장   중앙  최소  최대  (도달한 시드)');
  for (const r of chapterTable(runs)) {
    const f = x => String(x == null ? '-' : x).padStart(4);
    console.log(String(r.ch).padStart(3) + '  ' + f(r.med) + '  ' + f(r.min) + '  ' + f(r.max) + `  (${r.n}/${r.of})`);
  }
  console.log('가장 긴 벽(접속 내내 멈춘 연속 횟수@스테이지):', runs.map(r => r.wall.n + '@' + (r.wall.stage || '-')).join(' '));
  // 골드 출처(중앙 시드): 보급함(긴급 포함) · 첫 클리어 · 반복 클리어 — 1 · 3 · 7일째 누계
  for (const dd of [1, 3, 7]) {
    const g = runs.map(r => (r.byDay[dd - 1] || r.byDay[r.byDay.length - 1]).gold).sort((x, y) => x.supply - y.supply)[Math.floor((runs.length - 1) / 2)];
    console.log(`골드 ${dd}일째 누계: 보급 ${Math.round(g.supply)} · 첫 클리어 ${Math.round(g.clear)} · 반복 ${Math.round(g.farm)} (반복/보급 ${(g.farm / Math.max(1, g.supply)).toFixed(2)})`);
  }
  // 2단계: 엔딩 날 첨탑 층 · 의뢰 수(중앙 시드)
  const mid = a => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
  const endRow = r => r.byDay.find(d => d.done) || r.byDay[r.byDay.length - 1];
  console.log(`엔딩 날(중앙): 첨탑 ${mid(runs.map(r => endRow(r).spire.main))}층 · 진영 첨탑 합 ${mid(runs.map(r => FD_FACS.reduce((a, k) => a + (endRow(r).spire[k] || 0), 0)))} · 의뢰 ${mid(runs.map(r => endRow(r).quests))}건 · 유대 ${mid(runs.map(r => endRow(r).bond))}칸`);
  if (process.argv.includes('--dia')) {
    const f = x => String(Math.round(x)).padStart(6);
    console.log('하루 다이아(시드 평균) 일 | ' + DIA_IN.map(k => k.padStart(9)).join('') + ' |   합 | ' + DIA_OUT.map(k => k.padStart(8)).join('') + ' |  잔고 (시드)');
    for (const r of diaTable(runs)) {
      const tin = DIA_IN.reduce((a, k) => a + r.in[k], 0);
      console.log(String(r.day).padStart(20) + ' | ' + DIA_IN.map(k => f(r.in[k]).padStart(9)).join('') + ' |' + f(tin) + ' | ' + DIA_OUT.map(k => f(r.out[k]).padStart(8)).join('') + ' |' + f(r.bal) + ` (${r.n})`);
    }
    // 출처별 몫(엔딩까지 전체)
    const tot = {}; let all = 0;
    for (const r of runs) { const e = endRow(r); for (const k of DIA_IN) { tot[k] = (tot[k] || 0) + (e.diaIn[k] || 0); all += e.diaIn[k] || 0; } }
    console.log('엔딩까지 다이아 수입 몫: ' + DIA_IN.map(k => k + ' ' + (100 * tot[k] / all).toFixed(0) + '%').join(' · '));
  }
}
