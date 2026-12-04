'use strict';
// 일일 · 주간 임무 · 활동 점수 상자 · 행동 집계(G.Fan.count). DOM 없음.
// 불러오는 순서: 다른 파일은 Fan.count를 실행 중에만 부르고(`if (Fan.count)`로 막아 둠), 이 파일도
// Fan.dayKey(campaign.js)를 실행 중에만 쓴다 → sim.js 뒤에 두어도 안전하다(index.html · test/helpers.js 같은 순서).
G.Fan = G.Fan || {};
(() => {
  const Fan = G.Fan;

  // 집계 키: win(전투 승리) · farm(반복 승리) · clear(첫 클리어) · claimSupply · rush · recruit(회수) · levelUp · awaken
  //   · starRise · dismantle(점 수) · quest(의뢰 완료) · spire(첨탑 층) · shopBuy(상점, Task 5) · checkin
  //   · delve(탐사 전투 승리) · puzzle(전술 시험 첫 클리어만 — 다시 풀기는 세지 않는다) · hunt(사냥 한 판 끝낼 때)
  Fan.COUNT_KEYS = ['win', 'farm', 'clear', 'claimSupply', 'rush', 'recruit', 'levelUp', 'awaken', 'starRise', 'dismantle', 'quest', 'spire', 'shopBuy', 'checkin', 'delve', 'puzzle', 'hunt', 'duel'];

  // 임무 — 시작값(Task 9에서 맞춤). 일일 점수 합 120(첨탑 · 의뢰 · 긴급 보급이 안 열린 초반엔 80까지), 주간 120
  Fan.TASKS = {
    d: [
      { id: 'd_supply', key: 'claimSupply', need: 2, pts: 15 },
      { id: 'd_win', key: 'win', need: 10, pts: 20 },
      { id: 'd_farm', key: 'farm', need: 20, pts: 15 },
      { id: 'd_recruit', key: 'recruit', need: 1, pts: 15 },
      { id: 'd_level', key: 'levelUp', need: 3, pts: 15 },
      { id: 'd_quest', key: 'quest', need: 2, pts: 15 },
      { id: 'd_spire', key: 'spire', need: 1, pts: 15 },
      { id: 'd_rush', key: 'rush', need: 1, pts: 10 },
    ],
    w: [
      { id: 'w_win', key: 'win', need: 150, pts: 20 },
      { id: 'w_recruit', key: 'recruit', need: 20, pts: 20 },
      { id: 'w_level', key: 'levelUp', need: 30, pts: 20 },
      { id: 'w_quest', key: 'quest', need: 10, pts: 20 },
      { id: 'w_spire', key: 'spire', need: 7, pts: 20 },
      { id: 'w_awaken', key: 'awaken', need: 2, pts: 20 },
    ],
  };
  const TASK = {};
  for (const w of ['d', 'w']) for (const t of Fan.TASKS[w]) TASK[t.id] = Object.assign({ which: w }, t);

  // 활동 점수 상자: 20 · 40 · 60 · 80 · 100점. 보상은 다이아 · 모집 전단 · 골드 · 가루(시작값)
  Fan.TASK_CHEST = {
    tiers: [20, 40, 60, 80, 100],
    d: { 20: { gold: 3000 }, 40: { dust: 10 }, 60: { dia: 50 }, 80: { gold: 6000, dust: 10 }, 100: { dia: 100, flyer: 1 } },
    w: { 20: { gold: 20000 }, 40: { dust: 60 }, 60: { dia: 200 }, 80: { flyer: 3 }, 100: { dia: 400, flyer: 5 } },
  };

  // 주 열쇠: 그 주 월요일(현지)의 YYYY-MM-DD → 월요일 0시에 바뀐다
  Fan.weekKey = now => {
    const d = new Date(now);
    const back = (d.getDay() + 6) % 7;   // 월 0 · 화 1 … 일 6
    return Fan.dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime());
  };

  const OLD_STAR = 'starUp';
  Fan.newTasks = () =>({ day: '', week: '', d: {}, w: {}, claimed: {}, chest: {} });
  const ensure = fan => {
    if (!fan.tasks || typeof fan.tasks !== 'object') fan.tasks = Fan.newTasks();
    if (!fan.total || typeof fan.total !== 'object') fan.total = {};
    // 옛 저장의 카운터 이름(별 강화) → starRise로 옮긴다(2026-12-04)
    for (const c of [fan.total, fan.tasks.d, fan.tasks.w]) {
      if (c && typeof c === 'object' && OLD_STAR in c) { c.starRise = (c.starRise || 0) + (Number(c[OLD_STAR]) || 0); delete c[OLD_STAR]; }
    }
    return fan.tasks;
  };
  // 날 · 주가 앞으로 바뀌었으면 그 칸(카운터 · 받은 임무 · 상자)을 비운다. 열쇠(YYYY-MM-DD)는 글자 비교로 앞뒤를 가린다 →
  // 시계가 뒤로 가거나 따라잡기 중 앞선 시각 호출이 섞여도 비우지 않는다(상자를 두 번 열지 못하게)
  const roll = (fan, now) => {
    const t = ensure(fan), dk = Fan.dayKey(now), wk = Fan.weekKey(now);
    const clear = w => {
      t[w] = {};
      for (const k in t.claimed) if (k.startsWith(w + '_')) delete t.claimed[k];
      for (const k in t.chest) if (k.startsWith(w + '_')) delete t.chest[k];
    };
    if (dk > t.day) { t.day = dk; clear('d'); }
    if (wk > t.week) { t.week = wk; clear('w'); }
    return t;
  };
  Fan.taskRoll = (fan, now = Date.now()) => roll(fan, now);

  // ── 분석 사건 버스(읽기 전용) ──
  // 판타지는 행동을 내보내기만 한다: 상태를 쓰지 않고 · 결과 · 난수 소비를 바꾸지 않는다. 훅이 없으면 거의 공짜,
  // 훅이 던져도 게임으로 새지 않는다. 메타(개발 도구)는 받은 사건을 판타지 객체별 수신함(WeakMap)에 모았다가 자기 tick에서 꺼낸다.
  //   COUNT_KEYS(집계와 같은 키) + 내보내기만 하는 키: battle(캠페인 · 곁 전투 끝) · ult(그 전투의 궁극기 횟수)
  //   · bossLose(앞에서 짐) · goldEarn(골드가 들어온 보상 1회) · goldSpend(골드를 쓴 행동 1회) · vipView · fakePay
  //   · questSend · feed · ksUp · journalOpen. 모르는 키는 훅에 가지 않는다.
  Fan.ACT_KEYS = Fan.COUNT_KEYS.concat(['battle', 'ult', 'bossLose', 'goldEarn', 'goldSpend', 'vipView', 'fakePay', 'questSend', 'feed', 'ksUp', 'journalOpen']);
  const ACT_SET = new Set(Fan.ACT_KEYS), HOOKS = [];
  Fan.act = (fan, key, n = 1, now) => {
    if (!HOOKS.length || !ACT_SET.has(key)) return;
    for (const h of HOOKS.slice()) { try { h(fan, key, n, now); } catch (e) { /* 훅 오류는 게임에 닿지 않는다 */ } }
  };
  Fan.onAct = fn => {
    if (typeof fn !== 'function') return () => {};
    HOOKS.push(fn);
    return () => { const i = HOOKS.indexOf(fn); if (i >= 0) HOOKS.splice(i, 1); };
  };
  // 끝난 전투 하나 → battle 1 + 그 전투에서 아군이 쓴 궁극기 수(있으면 ult n)
  Fan.actBattle = (fan, bt, now) => {
    if (!HOOKS.length) return;
    Fan.act(fan, 'battle', 1, now);
    const u = bt && G.FB && G.FB.ultCount ? G.FB.ultCount(bt) : 0;
    if (u > 0) Fan.act(fan, 'ult', u, now);
  };
  // 보상 묶음(r)에 골드가 있으면 goldEarn 1 · 값(price)에 골드가 있으면 goldSpend 1
  Fan.actGold = (fan, key, r, now) => { if (HOOKS.length && r && r.gold > 0) Fan.act(fan, key, 1, now); };

  // 행동 집계: 일일 · 주간 · 누적을 함께 올린다. now를 빼면 지금 시각. 같은 키로 사건도 내보낸다
  Fan.count = (fan, key, n = 1, now = Date.now()) => {
    if (!fan || typeof key !== 'string' || !(Number.isFinite(n) && n > 0)) return;
    const t = roll(fan, now);
    t.d[key] = (t.d[key] || 0) + n;
    t.w[key] = (t.w[key] || 0) + n;
    fan.total[key] = (fan.total[key] || 0) + n;
    Fan.act(fan, key, n, now);
  };

  Fan.taskList = (fan, now = Date.now()) => {
    const t = roll(fan, now), out = [];
    for (const w of ['d', 'w']) for (const d of Fan.TASKS[w]) {
      const have = Math.min(d.need, t[w][d.key] || 0);
      out.push({ id: d.id, which: w, key: d.key, need: d.need, have, done: have >= d.need, claimed: !!t.claimed[d.id], pts: d.pts });
    }
    return out;
  };

  // 받은 임무의 점수 합(오늘 · 이번 주)
  Fan.taskPoints = (fan, which, now = Date.now()) => {
    const t = roll(fan, now);
    return (Fan.TASKS[which] || []).reduce((s, d) => s + (t.claimed[d.id] ? d.pts : 0), 0);
  };

  // 다 한 임무를 받는다 → 활동 점수. 못 했거나 이미 받았으면 null
  Fan.taskClaim = (fan, id, now = Date.now()) => {
    const d = TASK[id];
    if (!d) return null;
    const t = roll(fan, now);
    if (t.claimed[id] || (t[d.which][d.key] || 0) < d.need) return null;
    t.claimed[id] = true;
    if (Fan.journalXp) Fan.journalXp(fan, d.pts, now);   // 원정 수첩 점수(journal.js)
    return { id, pts: d.pts, total: Fan.taskPoints(fan, d.which, now) };
  };

  // 지금 받을 수 있는 임무 + 상자 수(which를 빼면 일일 · 주간 합)
  Fan.taskClaimable = (fan, now = Date.now(), which) => {
    const ws = which ? [which] : ['d', 'w'], t = roll(fan, now);
    let n = Fan.taskList(fan, now).filter(x => ws.includes(x.which) && x.done && !x.claimed).length;
    for (const w of ws) {
      const pts = Fan.taskPoints(fan, w, now);
      n += Fan.TASK_CHEST.tiers.filter(tier => pts >= tier && !t.chest[w + '_' + tier]).length;
    }
    return n;
  };
  // 상자를 열었나
  Fan.taskChestOpened = (fan, which, tier, now = Date.now()) => !!roll(fan, now).chest[which + '_' + tier];
  // 다음 초기화 시각: 일일 = 내일 0시(현지), 주간 = 다음 월요일 0시
  Fan.taskResetAt = (which, now = Date.now()) => {
    const d = new Date(now), back = which === 'w' ? (d.getDay() + 6) % 7 : 0;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back + (which === 'w' ? 7 : 1)).getTime();
  };

  Fan.payRewards = (fan, r, now) => { for (const k in r) fan.cur[k] = (fan.cur[k] || 0) + r[k]; Fan.actGold(fan, 'goldEarn', r, now); };

  // 활동 점수 상자(which 'd' | 'w', tier 20~100). 점수가 모자라거나 이미 열었으면 null
  Fan.taskChest = (fan, which, tier, now = Date.now()) => {
    const C = Fan.TASK_CHEST;
    if (!C[which] || !C.tiers.includes(tier)) return null;
    const t = roll(fan, now), k = which + '_' + tier;
    if (t.chest[k] || Fan.taskPoints(fan, which, now) < tier) return null;
    t.chest[k] = true;
    const rewards = Object.assign({}, C[which][tier]);
    // 주간 상자는 우편으로 온다(받는 건 우편함에서). 일일 상자는 바로 지급
    if (which === 'w' && Fan.mailSend) Fan.mailSend(fan, { key: 'weekly', vars: { n: tier }, rewards, now });
    else Fan.payRewards(fan, rewards);
    return { which, tier, rewards, mailed: which === 'w' && !!Fan.mailSend };
  };
})();
