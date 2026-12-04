'use strict';
// 자동 관리(G.FanAuto): 방치 용사단의 반복 행동을 대신 한다. DOM 없음.
//   정책은 밸런스 봇(tools/fanbot.js)과 하나다 — 봇도 A.manage(순서표 A.SEQ)를 부른다. 바꾸면 봇 결과가 바뀐다.
//   ctx(넘기는 값 · 훅): rng(모집) · mods(트레이너, 봇은 없음) · bot(끝에 재시작 · 도전) · spendDia(다이아 쓰기) · focus(관심 명단 바꾸기)
//     dia(src, fn) · gain(src, 보상) · pulls(n) · spireSeed() · note(key, v) · beforeDuel(fan, now) — 봇 집계용 훅(게임 상태엔 쓰지 않는다)
//   게임 쪽(아래 「게임」): ModPal 기능 4개(autoClaim · autoOps · autoGrow · autoSide = A.GROUPS 묶음)가 켜졌을 때만 돈다(2026-12-03 설계서).
//   판타지 게임 시각 10분마다(A.tick) · 창을 열 때 · 오프라인 정산 때 A.run. 기록은 fan.autoMgr.log(최근 30건) — 화면은 ModPal(src/modpal/view_auto.js).
G.FanAuto = G.FanAuto || {};
(() => {
  const A = G.FanAuto, Fan = G.Fan, FD = G.FD;
  const HOUR = 3600 * 1000;
  // 봇과 같은 상수(tools/fanbot.js 머리 설명 참고)
  const DIA_RESERVE = 300, APEX = 8, SPIRE_PER_SESSION = 10, SPIRE_TRY = 0.9, QUEST_IDLE = 8, MAT_GOLD = 0.1;
  A.K = { DIA_RESERVE, APEX, SPIRE_PER_SESSION, SPIRE_TRY, QUEST_IDLE, MAT_GOLD };

  const noop = () => {};
  const runFn = (src, fn) => fn();
  // 빠진 훅은 무해한 기본값
  const C = ctx => ({
    rng: ctx.rng, mods: ctx.mods, bot: !!ctx.bot, spendDia: ctx.spendDia !== false, focus: ctx.focus !== false,
    game: !!ctx.game,   // 게임 자동: 플레이어 몫의 선택 · 되돌릴 수 없는 일은 하지 않는다(분해 · 진형 밖 벗기기 · 동반수 고르기 · 남이 시작한 탐사)
    delveMine: ctx.delveMine || null,
    dia: ctx.dia || runFn, gain: ctx.gain || noop, pulls: ctx.pulls || noop, note: ctx.note || noop,
    spireSeed: ctx.spireSeed || (() => 17), beforeDuel: ctx.beforeDuel || null,
  });

  // 지금 장수로 갈 수 있는 가장 높은 단계(각성은 공짜라 장수만 본다)
  const reachTier = A.reachTier = (fan, id) => {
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
  // 5칸 배치: 앞줄 탱커 · 전사 우선(bestTeam과 같은 규칙). roleOf: id → 역할
  const arrange = (top, roleOf) => {
    const front = top.filter(id => ['tank', 'warrior'].includes(roleOf(id))).slice(0, 2);
    for (const id of top) if (front.length < 2 && !front.includes(id)) front.push(id);
    const back = top.filter(id => !front.includes(id));
    return [front[0], front[1], back[0], back[1], back[2]].map(x => x || null);
  };
  const roleH = id => FD.HERO[id].role;
  // 진형: 주력 수준(팀 최고 레벨)까지 키운다고 보고 전투력 상위 5명
  const pickTeam = A.pickTeam = fan => {
    const ids = Object.keys(fan.heroes).filter(id => FD.HERO[id]);
    const ref = Math.max(1, ...fan.team.filter(Boolean).map(id => Fan.levelOf(fan, id)));
    const top = ids.map(id => [id, projected(fan, id, ref)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5).map(x => x[0]);
    return arrange(top, roleH);
  };
  // 진영 첨탑: 그 진영 + 떠돌이 중 전투력 상위 5명
  const factionTeam = (fan, f) => {
    const ok = id => FD.HERO[id] && (FD.HERO[id].faction === f || FD.HERO[id].faction === 'wanderer');
    const top = Object.keys(fan.heroes).filter(ok).sort((a, b) => Fan.power(fan, b) - Fan.power(fan, a) || (a < b ? -1 : 1)).slice(0, 5);
    return arrange(top, roleH);
  };

  const S = A.STEPS = {};
  // ── 받기 ──
  S.supply = (fan, now, c) => c.dia('supply', () => c.gain('supply', Fan.claimSupply(fan, now, c.mods)));
  S.rush = (fan, now, c) => { if (fan.unlocked.rush && Fan.rushCost(fan, now, c.mods) === 0) c.gain('supply', Fan.rush(fan, now, c.mods).gain); };
  S.checkin = (fan, now, c) => c.dia('checkin', () => Fan.checkinClaim(fan, now));
  // 우편: 주간 상자(weekly) · 수첩 끝 · 운영 공지를 나눠 기록
  S.mail = (fan, now, c) => {
    for (const m of Fan.mailList(fan)) {
      if (m.claimed || !m.rewards.dia) continue;
      c.dia(m.key === 'weekly' ? 'weekChest' : m.key === 'journalEnd' ? 'journal' : 'notice', () => Fan.mailClaim(fan, m.id));
    }
    Fan.mailClaimAll(fan);
  };
  // 임무 · 활동 상자 · 업적(주간 상자는 우편으로 온다 → 순서표에서 다음이 mail)
  S.tasks = (fan, now, c) => {
    for (const t of Fan.taskList(fan, now)) if (t.done && !t.claimed) Fan.taskClaim(fan, t.id, now);
    for (const w of ['d', 'w']) for (const tier of Fan.TASK_CHEST.tiers) c.dia(w === 'd' ? 'dayChest' : 'weekChest', () => Fan.taskChest(fan, w, tier, now));
    c.dia('ach', () => Fan.achClaimAll(fan));
  };
  S.journal = (fan, now, c) => { if (fan.unlocked.journal) c.dia('journal', () => Fan.journalClaimAll(fan, now, c.mods)); };

  // ── 운영 ──
  // 의뢰: 끝난 것 받기 → 안 시작한 것을 조건에 맞는 가장 약한 조합으로 모두 보낸다
  S.quests = (fan, now, c) => {
    if (!fan.unlocked.quests) return;
    Fan.questRoll(fan, now);
    c.dia('quest', () => Fan.questClaimAll(fan, now));
    const send = () => {
      for (const q of fan.quests.list.slice()) {
        if (q.startedAt != null) continue;
        const ids = Fan.questAuto(fan, q.id);
        if (ids) Fan.questStart(fan, q.id, ids, now);
      }
    };
    send();
    if (!c.spendDia) return;
    // 하루 첫 새로고침만: 쉬는 영웅이 QUEST_IDLE명 이상이고 다이아가 남을 때
    const idle = Object.keys(fan.heroes).filter(id => !fan.quests.busy[id]).length;
    if (!fan.quests.rerolls && idle >= QUEST_IDLE && fan.cur.dia >= DIA_RESERVE + Fan.questRefreshCost(fan, now)) {
      if (c.dia('questRefresh', () => Fan.questRefresh(fan, now))) send();
    }
  };
  // 상점: 다이아는 DIA_RESERVE를 남기고 전단 · 증표만(spendDia일 때), 골드는 MAT_GOLD 몫 이하인 재료 · 장비. 무료 새로고침 1번
  S.shop = (fan, now, c) => {
    const buy = () => {
      for (const o of Fan.shopList(fan, now)) {
        if (o.bought) continue;
        const p = o.price;
        const ok = p.dia ? c.spendDia && ['flyer', 'badge'].includes(o.kind) && fan.cur.dia >= DIA_RESERVE + p.dia
          : ['dust', 'stone', 'gear'].includes(o.kind) && p.gold <= fan.cur.gold * MAT_GOLD;
        if (ok) c.dia('shop', () => Fan.shopBuy(fan, o.slot, now));
      }
    };
    buy();
    if (Fan.shopRerollCost(fan, now) === 0 && Fan.shopReroll(fan, now)) buy();
  };
  // 모집: 전단 전부 · (spendDia면) 다이아 남김 위로 10회 · 증표 100 → ssr 하나를 정점까지
  S.recruit = (fan, now, c) => {
    if (!fan.unlocked.recruit) return;
    if (c.focus && fan.unlocked.focus) for (const f of FD.BASE_FACTIONS) {
      const pool = FD.HEROES.filter(h => h.faction === f && h.rarity === 'ssr').map(h => h.id);
      const own = id => (fan.heroes[id] ? 1 + fan.heroes[id].copies + fan.heroes[id].tier * 2 : 0);
      const pick = pool.sort((a, b) => own(b) - own(a) || (a < b ? -1 : 1)).slice(0, Fan.RECRUIT.focusMax);
      if (!fan.focus[f] || fan.focus[f].join() !== pick.join()) Fan.setFocus(fan, f, pick);
    }
    const pull = n => { const r = Fan.recruit(fan, n, c.rng, c.mods); if (r.ok) c.pulls(n, r); return r.ok; };
    while (fan.cur.flyer >= 10) pull(10);
    while (fan.cur.flyer > 0) pull(1);
    if (c.spendDia) c.dia('recruit', () => { while (fan.cur.dia >= DIA_RESERVE + Fan.recruitCost(fan, 10).dia && pull(10)); });
    while (fan.cur.badge >= Fan.RECRUIT.badgeNeed) {
      const cands = Object.keys(fan.heroes).filter(id => FD.HERO[id].rarity === 'ssr' && reachTier(fan, id) < APEX);
      const score = id => reachTier(fan, id) * 10 + fan.heroes[id].copies + (fan.team.includes(id) ? 5 : 0);
      cands.sort((a, b) => score(b) - score(a) || (a < b ? -1 : 1));
      const spare = FD.HEROES.find(h => h.rarity === 'ssr' && !fan.heroes[h.id]);
      const id = cands[0] || (spare && spare.id);
      if (!id || !Fan.badgePick(fan, id)) break;   // 모든 ssr이 정점이면 증표를 남긴다
    }
  };

  // ── 성장 ──
  S.awaken = fan => { for (const id in fan.heroes) while (Fan.canAwaken(fan, id)) Fan.awaken(fan, id); };
  // 게임 자동은 「최강 편성」 단추와 같은 규칙(bestTeam) — 플레이어가 자동으로 맡긴 그 편성
  S.team = (fan, now, c) => { fan.team = c.game ? Fan.bestTeam(fan) : pickTeam(fan); };
  // 진형 안에서 전투력이 가장 낮은 영웅부터 한 레벨씩
  S.level = (fan, now, c) => {
    for (let guard = 0; guard < 100000; guard++) {
      const can = fan.team.filter(id => id && Fan.canLevel(fan, id));
      if (!can.length) return;
      can.sort((a, b) => Fan.power(fan, a) - Fan.power(fan, b));
      Fan.levelUp(fan, can[0], c.mods);
    }
  };
  // 게임 자동: 진형 영웅 자동 장착만(진형 밖 벗기기 · 별 강화 · 분해 없음)
  S.gear = (fan, now, c) => {
    const GR = FD.GEAR, team = fan.team.filter(Boolean);
    if (c.game) { for (const id of team) Fan.autoEquip(fan, id); return; }
    for (const id in fan.heroes) if (!team.includes(id)) for (const s of GR.SLOTS) Fan.unequip(fan, id, s);
    for (const id of team) Fan.autoEquip(fan, id);
    const worn = [];
    for (const id of team) for (const s of GR.SLOTS) { const u = fan.heroes[id].gear[s]; if (u != null) worn.push([u, id]); }
    const it = u => fan.gearInv.find(x => x.uid === u);
    worn.sort((a, b) => Fan.gearScore(it(b[0]), FD.HERO[b[1]].faction) - Fan.gearScore(it(a[0]), FD.HERO[a[1]].faction));
    for (const [u] of worn) {
      for (;;) {
        const x = it(u), cost = x && GR.starCost(x.q, x.star + 1);
        if (!cost || cost.gold > fan.cur.gold * 0.1 || !Fan.starRise(fan, u)) break;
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
  // 유대: 빈 칸에 기준 4명 밖의 가장 센 영웅. 진형 영웅이 칸에 묶여 단계 상한보다 낮게 멈춰 있으면 뺀다
  S.bond = (fan, now) => {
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
      const cand = Object.keys(fan.heroes).filter(id => Fan.bondCanPut(fan, id))
        .sort((a, b) => fan.heroes[b].tier - fan.heroes[a].tier || Fan.power(fan, b) - Fan.power(fan, a) || (a < b ? -1 : 1));
      if (!cand.length || !Fan.bondPut(fan, i, cand[0], now)) break;
    }
  };
  // 부적: 진형 영웅마다 가장 좋은 것(팀 부적은 ×5 · 같은 id 하나만)
  const CW = { atk: 1, hp: 0.6, def: 0.5, spd: 1, crit: 0.8, energy: 0.0006, shield: 0.7, steal: 0.8, healIn: 0.3 };
  const charmScore = cm => { const d = FD.CHARM[cm.id], e = Fan.charmEffAt(cm.id, cm.lv); let s = 0; for (const k in e) s += (CW[k] || 0) * e[k]; return d.scope === 'team' ? s * 5 : s; };
  // 게임 자동: 진형 밖 영웅이 낀 부적은 그대로 두고, 남는 부적으로 진형만 다시 끼운다
  S.charm = (fan, now, c) => {
    if (!fan.unlocked.charm) return;
    const team = fan.team.filter(Boolean).sort((a, b) => Fan.power(fan, b) - Fan.power(fan, a));
    let benchUids = new Set();
    if (c.game) { for (const id in fan.charms.worn) if (team.includes(id)) Fan.charmUnequip(fan, id); benchUids = new Set(Object.values(fan.charms.worn)); }
    else for (const id in fan.charms.worn) Fan.charmUnequip(fan, id);
    const inv = fan.charms.inv.filter(cm => !benchUids.has(cm.uid)).sort((a, b) => charmScore(b) - charmScore(a) || a.uid - b.uid);
    const used = new Set(fan.charms.inv.filter(cm => benchUids.has(cm.uid) && FD.CHARM[cm.id].scope === 'team').map(cm => cm.id));   // 팀 부적은 같은 id 하나만(진형 밖 것 포함)
    let i = 0;
    for (const cm of inv) {
      if (i >= team.length) break;
      if (FD.CHARM[cm.id].scope === 'team' && used.has(cm.id)) continue;
      used.add(cm.id);
      Fan.charmEquip(fan, team[i++], cm.uid);
    }
  };
  // 남는 골드 10%로 진형 부적 강화(낮은 레벨부터)
  S.charmUp = (fan, now, c) => {
    if (!fan.unlocked.charm) return;
    for (let guard = 0; guard < 200; guard++) {
      const worn = fan.team.filter(Boolean).map(id => Fan.charmOf(fan, id)).filter(cm => cm && cm.lv < Fan.CHARM.maxLv).sort((a, b) => a.lv - b.lv);
      const cm = worn[0];
      if (!cm || Fan.charmUpCost(cm.lv).gold > fan.cur.gold * MAT_GOLD || !Fan.charmUp(fan, cm.uid, c.mods)) return;
    }
  };
  // 동반수: 해금 때 ember_kit, 먹이는 전부 활동 중인 동반수에
  S.familiar = (fan, now, c) => {
    if (!fan.unlocked.familiar) return;
    if (!fan.familiar.picked) { if (c.game) return; Fan.familiarPick(fan, 'ember_kit'); }   // 고르기는 플레이어 몫
    while (Fan.familiarFeed(fan, c.mods || Fan.NO_MODS));
  };
  // 애장 무기: 진형의 champion 이상 영웅 중 가장 센 1명부터
  S.keepsake = (fan, now, c) => {
    if (!fan.unlocked.keepsake) return;
    const ids = fan.team.filter(id => id && Fan.keepsakeOpen(fan, id)).sort((a, b) => Fan.power(fan, b) - Fan.power(fan, a));
    for (const id of ids) while (Fan.keepsakeUp(fan, id, c.mods || Fan.NO_MODS));
  };

  // ── 사이드 모드 ── (곁 전투는 시간을 쓰지 않고 바로 끝까지 돌린다. 궁극기는 자동)
  // 첨탑: 지면 그 첨탑은 이번 정리에서 그만
  const climb = (fan, kind, max, now, c) => {
    for (let k = 0; k < max; k++) {
      const next = Fan.spireNext(fan, kind);
      if (next == null || Fan.spireLeft(fan, kind, now) <= 0) return;
      if (Fan.spireTeamPower(fan, kind) < Fan.spirePower(kind, next) * SPIRE_TRY) return;
      const bt = Fan.spireBattle(fan, kind, c.spireSeed(), now);
      if (!bt) return;
      bt.opts.autoUlt = !!(fan.auto.ult && fan.unlocked.autoUlt);
      G.FB.step(bt, 120, c.mods || Fan.NO_MODS);
      c.note('spireFight');
      const won = G.FB.over(bt) === 'win' && c.dia('spire', () => Fan.spireWin(fan, kind, bt, now));
      Fan.spireClose(fan);
      if (!won) return;
    }
  };
  S.spire = (fan, now, c) => {
    if (Fan.spireUnlocked(fan, 'main')) climb(fan, 'main', SPIRE_PER_SESSION, now, c);
    if (Fan.spireUnlocked(fan, 'tide')) {
      const keep = fan.team;
      try { for (const f of FD.BASE_FACTIONS) { fan.team = factionTeam(fan, f); climb(fan, f, Fan.SPIRE.dailyFaction, now, c); } } finally { fan.team = keep; }
    }
  };
  const runSide = (bt, c) => { bt.opts.autoUlt = true; G.FB.step(bt, 120, c.mods || Fan.NO_MODS); return bt; };
  // 전술 시험: 열린 시험을 데이터의 정답으로
  S.puzzle = (fan, now, c) => {
    if (!fan.unlocked.puzzle) return;
    const NO = c.mods || Fan.NO_MODS;
    for (const p of Fan.puzzleList(fan)) {
      if (!p.open || p.done) continue;
      const pz = FD.PUZZLE[p.id], sol = pz.solution;
      const bt = Fan.puzzleBattle(fan, p.id, sol.team, { auto: sol.auto });
      if (!bt) continue;
      while (!bt.result && bt.tick <= G.FB.K.LIMIT) {
        for (const inp of sol.inputs) if (inp.tick === bt.tick) G.FB.useUlt(bt, inp.a);
        G.FB.step(bt, G.FB.K.TICK, NO);
      }
      if (G.FB.over(bt) === 'win') { c.dia('puzzle', () => Fan.puzzleWin(fan, p.id, bt, now)); c.note('puzzle'); }
      else Fan.sideClose(fan);
    }
  };
  // 심층 탐사: 체력 평균 0.5 아래면 샘 · 부활, 아니면 정예 > 전투 > 축복. 산 영웅(도우미 포함) 상위 5명. 지면 다음 정리에 다시
  const BOON_PRI = b => { const e = FD.BOON[b].eff; return (e.atk ? 2 : 0) + (e.hp ? 1 : 0) + (FD.BOON[b].rare - 1) * 0.1; };
  S.delve = (fan, now, c) => {
    if (!fan.unlocked.delve) return;
    const NO = c.mods || Fan.NO_MODS;
    const k0 = fan.delve && fan.delve.key, R0 = fan.delve && fan.delve.run;
    if (c.delveMine && R0 && !R0.done && R0.key >= Fan.delveKey(now) && !c.delveMine(R0)) return;   // 플레이어가 시작한 판은 끝날 때까지 그 사람 것
    Fan.delveStart(fan, now);
    if (fan.delve && fan.delve.key !== k0) c.note('delveStart');
    const hpOf = (R, id) => (typeof R.hp[id] === 'number' ? R.hp[id] : 1);
    const pw = (R, id) => {
      if (id.startsWith('h:')) { const hh = R.helpers.find(x => 'h:' + x.id === id); return FD.powerOf(Fan.baseStats(hh.id, hh.lv, hh.tier)); }
      return Fan.power(fan, id);
    };
    const members = R => Object.keys(fan.heroes).filter(id => FD.HERO[id]).concat(R.helpers.map(hh => 'h:' + hh.id));
    const top = R => members(R).filter(id => hpOf(R, id) > 0).sort((a, b) => pw(R, b) - pw(R, a) || (a < b ? -1 : 1)).slice(0, 5);
    const roleOf = id => FD.HERO[id.startsWith('h:') ? id.slice(2) : id].role;
    for (let guard = 0; guard < 80; guard++) {
      const R = fan.delve.run;
      if (!R || R.done) return;
      if (R.offer) { const i = R.offer.map((b, k) => [k, BOON_PRI(b)]).sort((a, b) => b[1] - a[1])[0][0]; Fan.delvePickBoon(fan, i); }
      if (R.helperOffer) {
        const sc = id => FD.powerOf(Fan.baseStats(id, 100, Math.min(4, FD.RARITY[FD.HERO[id].rarity].maxTier)));
        const i = R.helperOffer.map((id, k) => [k, sc(id)]).sort((a, b) => b[1] - a[1])[0][0];
        Fan.delvePickHelper(fan, i);
      }
      const dead = () => members(R).filter(id => R.hp[id] === 0).sort((a, b) => pw(R, b) - pw(R, a));
      if (R.revivePick && dead().length) Fan.delvePickRevive(fan, dead()[0]);
      const t5 = top(R);
      if (R.revive > 0 && !R.fight) { const d = dead(); if (d.length && (t5.length < 5 || pw(R, d[0]) > pw(R, t5[t5.length - 1]))) Fan.delveRevive(fan, d[0]); }
      if (!(R.fight && R.fight.started)) Fan.delveSetTeam(fan, arrange(top(R), roleOf));
      if (R.fight) {
        const bt = Fan.delveBattle(fan, now, NO);
        if (!bt) { Fan.delveQuit(fan); return; }   // 산 영웅이 없다 — 판을 버린다
        runSide(bt, c);
        const res = Fan.delveFinish(fan, bt, now, NO);
        c.note('delveFight');
        if (!res || !res.win) { c.note('delveLoss'); return; }
        if (res.done) c.note('delveRun');
        continue;
      }
      const moves = Fan.delveMoves(fan);
      if (!moves.length) return;
      const team = R.team.filter(Boolean), avg = team.length ? team.reduce((a, id) => a + hpOf(R, id), 0) / 5 : 0;
      const low = avg < 0.5;
      const pri = low ? ['spring', 'revive', 'merchant', 'boon', 'helper', 'fight', 'elite', 'boss']
        : ['elite', 'fight', 'boss', 'boon', 'helper', 'merchant', 'spring', 'revive'];
      const kindAt = m => R.grid[m.r][m.c].k;
      moves.sort((a, b) => pri.indexOf(kindAt(a)) - pri.indexOf(kindAt(b)) || a.c - b.c);
      Fan.delveMove(fan, moves[0].c, now);
      const R2 = fan.delve.run;
      if (R2 && R2.r >= 0 && R2.grid[R2.r][R2.c].k === 'merchant' && low) Fan.delveBuy(fan, 'heal');
    }
  };
  // 거대 마수 사냥: 하루 2번, 진형 그대로 끝까지
  S.hunt = (fan, now, c) => {
    if (!fan.unlocked.hunt) return;
    const NO = c.mods || Fan.NO_MODS;
    for (let k = 0; k < 4 && Fan.huntInfo(fan, now).left > 0; k++) {
      const bt = Fan.huntBattle(fan, null, now, NO);
      if (!bt) return;
      const r = Fan.huntFinish(fan, runSide(bt, c), now, NO);
      if (r) c.note('hunt', r, fan, now);
    }
  };
  // 결투장: 하루 한도까지 가장 약한 상대(k = 0)
  S.duel = (fan, now, c) => {
    if (!fan.unlocked.duel) return;
    const NO = c.mods || Fan.NO_MODS;
    Fan.duelRoll(fan, now);
    while (fan.duel.used < Fan.DUEL.daily) {
      if (c.beforeDuel) c.beforeDuel(fan, now);
      const bt = Fan.duelBattle(fan, 0, null, now, NO);
      if (!bt) return;
      const r = Fan.duelFinish(fan, runSide(bt, c), now, NO);
      c.note('duel', r);
    }
  };
  // 모드 상점: 정수 · 부적 · 먹이 · 전단 먼저, 남으면 나머지
  const MS_PRI = ['ess1', 'ess2', 'ess3', 'charm', 'treat', 'flyer'];
  S.modeShop = (fan, now) => {
    for (const m of Object.keys(Fan.MODE_SHOP)) {
      if (!fan.unlocked[m]) continue;
      const list = Fan.modeShopList(fan, m, now).filter(x => x.avail);
      const pri = x => { const i = MS_PRI.indexOf(x.id); return i < 0 ? 99 : i; };
      list.sort((a, b) => pri(a) - pri(b));
      for (const x of list) for (let n = 0; n < x.left; n++) if (!Fan.modeShopBuy(fan, m, x.id, now)) break;
    }
  };

  // 정리 한 번의 순서(봇 manage와 같다): 받기 → 운영 → 성장 → 장비 뒤 부적 · 동반수 · 애장 → 사이드 → 받기 → 모드 상점 → 한 번 더 모집 · 각성
  A.SEQ = ['supply', 'rush', 'checkin', 'mail', 'quests', 'shop', 'recruit', 'awaken', 'team', 'level', 'gear', 'level', 'team', 'bond',
    'charm', 'familiar', 'keepsake', 'spire', 'puzzle', 'delve', 'hunt', 'duel', 'tasks', 'mail', 'journal', 'modeShop',
    'charm', 'familiar', 'keepsake', 'charmUp', 'recruit', 'awaken'];
  // gate(step) → 이 단계를 돌릴지. onStep(step, fn): 단계 앞뒤를 재는 래퍼(게임 기록)
  A.manage = (fan, now, ctx = {}, gate = () => true, onStep = null) => {
    const c = C(ctx);
    Fan.rollDay(fan, now);
    for (const st of A.SEQ) {
      if (!gate(st)) continue;
      if (onStep) onStep(st, () => S[st](fan, now, c)); else S[st](fan, now, c);
    }
    if (c.bot) {
      Fan.restart(fan);
      if (!fan.auto.push) Fan.challenge(fan);   // 키웠으니 앞에 다시 도전(물러나 모으던 중이면)
    }
  };
  A.HOUR = HOUR;

  // ══ 게임: ModPal 기능 4개로 켜짐 · 항목 켜기/끄기 · 기록 ══
  //   2026-12-03 설계서: 자동 관리는 게임 기능이 아니라 트레이너(ModPal) 기능 — 묶음 하나 = ModPal 토글 하나(개발 도구에서 개발 · 배포).
  //   켜진 기능(mods.flag)의 묶음에서, 항목을 꺼 두지 않았고(fan.autoMgr.on, 기본 켜짐) 판타지에서 열린(A.avail) 항목만 돈다.
  A.GROUPS = [
    { id: 'claim', items: ['supply', 'checkin', 'mail', 'tasks', 'journal'] },
    { id: 'ops', items: ['quests', 'shop', 'recruit'] },
    { id: 'grow', items: ['level', 'awaken', 'team', 'gear', 'bond', 'kit'] },
    { id: 'side', items: ['spire', 'delve', 'duel', 'hunt', 'puzzle', 'modeShop'] },
  ];
  A.FEAT = { claim: 'autoClaim', ops: 'autoOps', grow: 'autoGrow', side: 'autoSide' };   // 묶음 → ModPal 기능 id
  A.GROUP_OF_FEAT = {};
  for (const g in A.FEAT) A.GROUP_OF_FEAT[A.FEAT[g]] = g;
  A.ITEMS = [].concat(...A.GROUPS.map(g => g.items));
  const GROUP_OF = {};
  for (const g of A.GROUPS) for (const it of g.items) GROUP_OF[it] = g.id;
  A.GROUP_OF = GROUP_OF;
  // 순서표 단계 → 항목
  A.ITEM_OF = { rush: 'supply', charm: 'kit', familiar: 'kit', keepsake: 'kit', charmUp: 'kit' };
  const itemOf = st => A.ITEM_OF[st] || st;
  // 그 기능이 게임에서 열렸나(스테이지 해금). 해금 열쇠 = G.Fan.UNLOCK
  A.UNLOCK_KEY = { journal: 'journal', quests: 'quests', recruit: 'recruit', awaken: 'awaken', bond: 'bond', spire: 'spire', delve: 'delve', duel: 'duel', hunt: 'hunt', puzzle: 'puzzle', modeShop: 'delve', kit: 'charm' };
  A.avail = (fan, it) => {
    if (it === 'kit') return !!(fan.unlocked.charm || fan.unlocked.familiar || fan.unlocked.keepsake);
    const k = A.UNLOCK_KEY[it];
    return !k || !!fan.unlocked[k];
  };
  A.LOG_MAX = 30;
  A.EVERY_MS = 10 * 60 * 1000;   // 판타지 게임 시각 10분마다
  // on: 항목 켜기/끄기 · readT: 묶음별로 읽은 마지막 기록 시각(그 뒤 기록 = 새 기록, ModPal 빨간 점)
  A.newState = () => ({ on: {}, log: [], readT: {}, last: 0, n: 0, today: { d: '', n: {} }, delveRun: '' });
  const isObj = x => x != null && typeof x === 'object' && !Array.isArray(x);
  const fin = x => typeof x === 'number' && Number.isFinite(x);
  const cleanEntry = e => {
    if (!isObj(e) || !fin(e.t) || !A.ITEMS.includes(e.it) || !fin(e.n) || !isObj(e.g)) return null;
    const g = {};
    for (const k in e.g) if (FD.CURRENCIES.includes(k) && fin(e.g[k])) g[k] = e.g[k];
    const out = { t: e.t, it: e.it, g, n: Math.max(0, Math.floor(e.n)) };
    if (Array.isArray(e.h)) out.h = e.h.filter(id => typeof id === 'string' && FD.HERO[id]).slice(0, 10);
    return out;
  };
  // 저장에서 읽은 값 다듬기: 모르는 항목 · 틀린 값은 버리고, 깨졌으면 빈 기본값. 옛 저장(게임 자동 관리)의 seen · grp · unread는 버린다
  A.clean = x => {
    const m = A.newState();
    if (!isObj(x)) return m;
    if (isObj(x.on)) for (const it of A.ITEMS) if (typeof x.on[it] === 'boolean') m.on[it] = x.on[it];
    if (Array.isArray(x.log)) m.log = x.log.slice(0, A.LOG_MAX).map(cleanEntry).filter(Boolean);
    if (isObj(x.readT)) for (const g of A.GROUPS) if (fin(x.readT[g.id])) m.readT[g.id] = x.readT[g.id];
    if (fin(x.last) && x.last >= 0) m.last = x.last;
    if (Number.isInteger(x.n) && x.n >= 0) m.n = x.n;
    if (typeof x.delveRun === 'string') m.delveRun = x.delveRun;
    if (isObj(x.today) && typeof x.today.d === 'string' && isObj(x.today.n)) {
      m.today.d = x.today.d;
      for (const it of A.ITEMS) if (fin(x.today.n[it]) && x.today.n[it] > 0) m.today.n[it] = x.today.n[it];
    }
    return m;
  };
  A.st = fan => { if (!isObj(fan.autoMgr)) fan.autoMgr = A.newState(); return fan.autoMgr; };
  // ModPal 기능이 켜졌나(mods = G.MP.mods 결과 · 없으면 꺼짐)
  A.featOn = (mods, gid) => !!(mods && typeof mods.flag === 'function' && A.FEAT[gid] && mods.flag(A.FEAT[gid]));
  A.anyOn = mods => A.GROUPS.some(g => A.featOn(mods, g.id));
  // 항목 켜짐(기본 켜짐 — 꺼 둔 것만 false)
  A.isOn = (fan, it) => !(isObj(fan.autoMgr) && isObj(fan.autoMgr.on) && fan.autoMgr.on[it] === false);
  // 지금 돌 항목인가: 묶음 기능이 켜졌고 · 항목을 꺼 두지 않았고 · 판타지에서 열렸다
  A.live = (fan, it, mods) => A.featOn(mods, GROUP_OF[it]) && A.isOn(fan, it) && A.avail(fan, it);
  A.setOn = (fan, it, v) => { if (A.ITEMS.includes(it)) A.st(fan).on[it] = !!v; };
  // 새 기록: 묶음별 읽은 시각 뒤에 남은 기록 수
  const logOf = fan => (isObj(fan.autoMgr) && Array.isArray(fan.autoMgr.log) ? fan.autoMgr.log : []);
  const readOf = (fan, gid) => (isObj(fan.autoMgr) && isObj(fan.autoMgr.readT) && fin(fan.autoMgr.readT[gid]) ? fan.autoMgr.readT[gid] : -Infinity);
  A.logIn = (fan, gid) => logOf(fan).filter(e => GROUP_OF[e.it] === gid);
  A.unreadIn = (fan, gid) => { const r = readOf(fan, gid); return A.logIn(fan, gid).filter(e => e.t > r).length; };
  A.anyUnread = fan => A.GROUPS.some(g => A.unreadIn(fan, g.id) > 0);
  // 읽음 표시: gid 묶음(없으면 모두)의 가장 늦은 기록 시각까지
  A.readLog = (fan, gid) => {
    if (!isObj(fan.autoMgr)) return;
    const m = fan.autoMgr;
    if (!isObj(m.readT)) m.readT = {};
    for (const g of A.GROUPS) {
      if (gid != null && g.id !== gid) continue;
      const ts = A.logIn(fan, g.id).map(e => e.t);
      if (ts.length) m.readT[g.id] = Math.max(readOf(fan, g.id), ...ts);
    }
  };
  const today = (m, now) => { const d = Fan.dayKey(now); if (m.today.d !== d) m.today = { d, n: {} }; return m.today; };
  A.todayN = (fan, it, now) => (isObj(fan.autoMgr) && fan.autoMgr.today.d === Fan.dayKey(now) ? fan.autoMgr.today.n[it] || 0 : 0);

  // 항목 하나가 한 일(n): 첨탑은 오른 층, 우편은 받은 수, 나머지는 누적 행동 수(fan.total) 차이
  const TOTAL_KEY = { supply: 'claimSupply', checkin: 'checkin', quests: 'quest', shop: 'shopBuy', recruit: 'recruit', level: 'levelUp', awaken: 'awaken', spire: 'spire', delve: 'delve', duel: 'duel', hunt: 'hunt', puzzle: 'puzzle' };
  const SIDE = ['puzzle', 'delve', 'hunt', 'duel'];
  const measure = fan => ({
    cur: Object.assign({}, fan.cur), total: Object.assign({}, fan.total),
    floors: fan.spire ? Fan.spireKinds().reduce((a, k) => a + (fan.spire[k] || 0), 0) : 0,
    mails: Fan.mailList(fan).filter(m => m.claimed).length,
    tasks: Object.keys((fan.tasks && fan.tasks.claimed) || {}).length,
    bought: Object.values((fan.modeShop && fan.modeShop.bought) || {}).reduce((s, v) => s + v, 0),
  });
  // 한 번 돌리기: 켜진 기능의 항목만 봇과 같은 순서로(opts.mods = ModPal mods). 돌려주는 값 = 이번에 남긴 기록들
  A.run = (fan, now, opts = {}) => {
    const mods = opts.mods;
    if (!A.anyOn(mods)) return [];
    const m = A.st(fan);
    m.last = now;
    const sideLive = !!Fan.sideLive(fan), spireLive = !!(Fan.spireLive && Fan.spireLive(fan));
    const gate = st => {
      const it = itemOf(st);
      if (!A.live(fan, it, mods)) return false;
      if (sideLive && SIDE.includes(st)) return false;   // 플레이어가 하는 곁 전투를 닫지 않는다
      if (spireLive && st === 'spire') return false;
      return true;
    };
    if (!A.SEQ.some(gate)) return [];
    const acc = {};   // 항목 → { g, n, h }
    const hit = it => (acc[it] = acc[it] || { g: {}, n: 0, h: [] });
    const rng = G.rng(fan.rs);
    let pulled = false;
    const ctx = {
      rng, mods, spendDia: false, focus: false, game: true,
      delveMine: R => R.key === m.delveRun,
      note: key => { if (key === 'delveStart' && fan.delve && fan.delve.run) m.delveRun = fan.delve.run.key; },
      spireSeed: () => { m.n = (m.n + 1) >>> 0; return (m.n * 2654435761 + 17) >>> 0; },
      pulls: (n, r) => { pulled = true; for (const x of (r && r.got) || []) if (x.isNew || x.rarity === 'ssr' || x.rarity === 'wanderer') hit('recruit').h.push(x.id); },
    };
    A.manage(fan, now, ctx, gate, (st, fn) => {
      const it = itemOf(st), b = measure(fan);
      fn();
      const a = measure(fan), e = hit(it);
      for (const k in a.cur) { const d = a.cur[k] - (b.cur[k] || 0); if (d) e.g[k] = (e.g[k] || 0) + d; }
      if (it === 'spire') e.n += a.floors - b.floors;
      else if (it === 'mail') e.n += a.mails - b.mails;
      else if (it === 'tasks') e.n += Math.max(0, a.tasks - b.tasks);
      else if (it === 'modeShop') e.n += Math.max(0, a.bought - b.bought);
      else if (TOTAL_KEY[it]) e.n += (a.total[TOTAL_KEY[it]] || 0) - (b.total[TOTAL_KEY[it]] || 0);
    });
    if (pulled) fan.rs = rng.state();
    const out = [], td = today(m, now);
    for (const it of A.ITEMS) {
      const e = acc[it];
      if (!e) continue;
      for (const k in e.g) if (Math.abs(e.g[k]) < 1e-9) delete e.g[k];
      if (!e.n && !Object.keys(e.g).length) continue;   // 아무 일도 없었으면 남기지 않는다
      const ent = { t: now, it, g: e.g, n: Math.max(0, e.n) };
      if (e.h.length) ent.h = e.h.slice(0, 10);
      out.push(ent);
      if (ent.n) td.n[it] = (td.n[it] || 0) + ent.n;
    }
    if (out.length) m.log = out.concat(m.log).slice(0, A.LOG_MAX);
    return out;
  };
  // 시계에서 부른다: 켜진 자동 기능이 없으면 아무것도 하지 않는다(autoMgr도 만들지 않는다). 10분이 지났으면 한 번
  A.tick = (fan, now, mods) => {
    if (!fan || !A.anyOn(mods)) return null;
    const m = A.st(fan);
    if (m.last && now - m.last < A.EVERY_MS && now >= m.last) return null;
    return A.run(fan, now, { mods });
  };
})();
