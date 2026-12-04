'use strict';
// 개발 도구 규칙 핵심 — 요청 게시판 카드 · 개발 칸 · 시간 개발 · 배포. DOM 없음. 상태는 world.dev.
// v2(2026-12-03 설계서): 개발은 시간으로만 진행한다. 판타지 행동(G.Fan.act)은 개발에 쓰지 않는다. 판타지 상태는 읽기만 한다.
//   자동화 단계: 처음엔 게임 창이 도는 동안만 · 메모리 로거(logger) 뒤엔 창을 꺼도 · 밤샘 인턴(intern) 뒤엔 오프라인에도 100%.
//   완성하면 「배포 대기」(dev.ready)에 들고 있다가 배포 한 번 클릭(Dev.ship). 자동 배포(autoDeploy) 뒤엔 저절로.
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev, CFG = () => Dev.CFG;
  const feat = id => (G.MP && G.MP.FEATURES ? G.MP.FEATURES.find(f => f.id === id) : null);

  Dev.newState = () => ({
    v: 2, money: 0, users: 0, rating: 4, slots: [{ p: null }], prog: {}, queue: [], ready: [], fresh: [], nodes: { 'core.laptop': 1 },
    seen: { crash: 0, patch: 0 }, flags: {}, inbox: [], stats: { earned: 0, dev: 0, done: 0, peak: 0 }, t: { online: 0 }, patch: { nextAt: 0, n: 0, warned: false }, seed: 1,
    ev: { cur: null, nextAt: 0, last: {}, n: 0, at: 0 },
    stage: 0, ended: false, career: { ch: 1, knowhow: 0 }, nov: {}, env: 0, parts: 0, pb: 0, nlock: {}, ui: { tab: 'board', sel: null, hl: null },
  });

  // 배율 가족 — tree.js가 노드 효과로 채운다. 여기서는 노드 없음 = 기본값(mul · cut 1, add 0, flag 거짓).
  Dev.FAMS = Object.assign({ 'dev.speed': 'mul', queue: 'add', logger: 'flag' }, Dev.FAMS || {});
  Dev.fam = (dev, key) => {
    const t = Dev.FAMS[key];
    return t === 'flag' ? false : t === 'add' ? 0 : 1;
  };
  const fam = (dev, key) => Dev.fam(dev, key);   // 늘 지금의 Dev.fam을 부른다(tree.js · 시험이 바꿔 끼운다)
  const readyOf = dev => (dev && Array.isArray(dev.ready) ? dev.ready : []);

  // 다음 개발 단계: step 1 = 해금, value 기능은 단계마다 하나씩(caps + 2). 끝이면 null.
  //   dev를 주면 개발량 곡선(Dev.needAt)만큼 커진다 — key(진행 칸 이름)를 주면 그 카드를 시작할 때 고정한 배율
  Dev.needOf = (id, step, dev, key) => {
    const P = Dev.PROJ[id];
    return Math.round(CFG().need[P.need] * (P.needMul || 1) * Math.pow(CFG().needStep, step - 1) * (dev ? Dev.needAt(dev, key) : 1));
  };
  // ── 개발량 곡선(2026-12-04 부품 구매 설계서 2차) ── 누적 매출이 늘수록 요청 기능이 커진다(CFG.needCurve: [누적 매출, 배율], log-log 사이 보간).
  //   부품이 나오거나 사는 것과는 상관없다. 카드는 처음 진행이 들어가는 순간의 배율로 고정(dev.nlock)되어 진행 중엔 절대 커지지 않는다 —
  //   그래서 아무것도 느려지지 않고, 부품을 사면(개발 속도 ×10) 지금 카드부터 바로 빨라진다
  const num0 = v => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0);
  Dev.needCurve = earned => {
    const A = CFG().needCurve;
    if (!Array.isArray(A) || !A.length) return 1;
    const e = num0(earned), p = CFG().needShape || 1;
    let prev = [0, 1];
    for (const a of A) {
      // 두 문턱 사이: 매출 비율(선형) ^ needShape 만큼 배율이 (로그로) 오른다 — 매출은 시간에 따라 기하급수라, 문턱 바로 뒤엔 천천히 · 다음 문턱 가까이서 빨리
      if (e <= a[0]) { const k = a[0] > prev[0] ? Math.pow((e - prev[0]) / (a[0] - prev[0]), p) : 1; return Math.pow(10, Math.log10(prev[1]) + k * (Math.log10(a[1]) - Math.log10(prev[1]))); }
      prev = a;
    }
    return prev[1];
  };
  const locks = dev => (dev.nlock && typeof dev.nlock === 'object' && !Array.isArray(dev.nlock) ? dev.nlock : (dev.nlock = {}));
  // 그 카드의 개발량 배율: 고정된 값, 없으면 지금 곡선 값
  Dev.needAt = (dev, key) => {
    const l = key && dev && dev.nlock && dev.nlock[key];
    return typeof l === 'number' && isFinite(l) && l > 0 ? l : Dev.needCurve(dev && dev.stats && dev.stats.earned);
  };
  // 진행 쓰기 · 지우기(배율 고정 · 풀기를 함께) — dev.js · patch.js · story.js가 쓴다
  Dev.setProg = (dev, key, v) => {
    const L = locks(dev);
    if (!(key in L)) L[key] = Dev.needCurve(dev.stats && dev.stats.earned);
    dev.prog[key] = v;
  };
  Dev.dropProg = (dev, key) => { delete dev.prog[key]; if (dev.nlock) delete dev.nlock[key]; };
  Dev.next = (w, id) => {
    const f = feat(id), P = Dev.PROJ[id];
    if (!f || !P) return null;
    const mp = w && w.mp2;
    let step = 1;
    // 패치로 깨졌으면 다음 단계 대신 수리 카드(그 기능 마지막 단계 분석량 × fixMul)
    if (mp && mp.owned && mp.owned[id] && mp.broken && mp.broken[id] === true && Dev.fixNeed) {
      const last = f.kind === 'value' ? (mp.caps[id] || 0) + 1 : 1;
      return { key: 'fix:' + id, step: last, need: Dev.fixNeed(w, id, last), fix: true };
    }
    if (mp && mp.owned && mp.owned[id]) {
      if (f.kind !== 'value') return null;
      step = (mp.caps[id] || 0) + 2;
      if (step > f.steps.length) return null;
    }
    // 패턴 인식기(need.new) = 첫 완성, 시그니처 사전(need.step) = 높은 단계, 코드 재사용(need.reuse) = 같은 묶음에 이미 배포한 기능이 있는 첫 완성
    let cut = 1;
    if (w && w.dev) {
      cut = fam(w.dev, step === 1 ? 'need.new' : 'need.step');
      if (step === 1 && Dev.reused(w, id)) cut *= fam(w.dev, 'need.reuse');
    }
    return { key: id + ':' + step, step, need: Math.round(Dev.needOf(id, step, w && w.dev, id + ':' + step) * cut) };
  };
  // 같은 묶음의 다른 기능을 이미 배포했나(코드 재사용 노드가 줄여 주는 카드)
  Dev.reused = (w, id) => {
    const P = Dev.PROJ[id], mp = w && w.mp2;
    if (!P || !mp || !mp.owned) return false;
    for (const o in mp.owned) if (o !== id && Dev.PROJ[o] && Dev.PROJ[o].grp === P.grp) return true;
    return false;
  };
  // 그 단계를 지금 개발할 수 없는 까닭(없으면 null): gameSpeed n단계는 spd.clock Lv n, 나머지는 그 화면이 판타지에서 열려야 한다
  const gateWhy = (w, id, step) => {
    const P = Dev.PROJ[id], dev = w && w.dev;
    if (id === 'gameSpeed') {
      const lv = (dev && dev.nodes && dev.nodes['spd.clock']) || 0;
      if (lv < step) return { key: 'dev.gate.spdNode', vars: { lv: step } };
    }
    if (P.gate && !(w && w.fan && w.fan.unlocked && w.fan.unlocked[P.gate])) return { key: 'dev.gate.' + P.gate, vars: {} };
    // 요청(ask): 최고 사용자 수가 그만큼 모여야 첫 개발 요청이 게시판에 온다(템포 설계서 「배치」). 최고 기록이라 한 번 열리면 닫히지 않는다
    //   문턱은 본편 플레이어 단계만큼 커진다(사용률로 보면 그대로)
    const ask = P.ask * (Dev.pbMul ? Dev.pbMul(dev) : 1);
    if (P.ask > 0 && step === 1 && !(dev && dev.stats && dev.stats.peak >= ask)) return { key: 'dev.gate.ask', vars: { n: ask } };
    return null;
  };
  Dev.gated = (w, id, step) => gateWhy(w, id, step);
  const slotOf = (dev, id) => (dev && Array.isArray(dev.slots) ? dev.slots.findIndex(s => s && s.p === id) : -1);
  const usersOf = w => (w && w.dev && typeof w.dev.users === 'number' && isFinite(w.dev.users) ? w.dev.users : 0);

  // 화면용 카드 — 숨김 없음. req = 요청 수 농담
  Dev.card = (w, id) => {
    const P = Dev.PROJ[id];
    if (!P) return null;
    const req = Math.round(usersOf(w) * P.users * 0.1) + 12;
    const nx = Dev.next(w, id);
    if (!nx) return { id, state: 'done', need: 0, pts: 0, req };
    if (!nx.fix && readyOf(w && w.dev).includes(id)) return { id, state: 'ready', step: nx.step, need: nx.need, pts: nx.need, req };
    const dev = w && w.dev, pts = (dev && dev.prog && dev.prog[nx.key]) || 0;
    const why = gateWhy(w, id, nx.step);
    const c = { id, state: why ? 'gated' : slotOf(dev, id) >= 0 ? 'dev' : 'open', need: nx.need, pts, req };
    if (nx.fix) c.fix = true;
    if (why) c.why = why;
    return c;
  };

  const no = (key, vars) => ({ ok: false, why: { key, vars: vars || {} } });
  // 개발 칸에 기능 배정(id = null이면 비움). 열린 카드만, 같은 기능은 한 칸에만. 바꿔도 prog는 남는다.
  Dev.assign = (w, slot, id) => {
    const dev = w && w.dev;
    if (!dev || !Array.isArray(dev.slots) || !Number.isInteger(slot) || !dev.slots[slot]) return no('dev.why.slot');
    if (id == null) { dev.slots[slot].p = null; return { ok: true }; }
    if (dev.slots[slot].p === id) return { ok: true };
    const c = Dev.card(w, id);
    if (!c) return no('dev.why.unknown');
    if (c.state === 'done') return no('dev.why.done');
    if (c.state === 'ready') return no('dev.why.ready');
    if (c.state === 'gated') return { ok: false, why: c.why };
    if (c.state === 'dev') return no('dev.why.busy');
    dev.slots[slot].p = id;
    const qi = dev.queue.indexOf(id);
    if (qi >= 0) dev.queue.splice(qi, 1);
    return { ok: true };
  };
  // 작업 대기열 칸 수 = fam('queue')(최대 queueMax)
  Dev.queueCap = dev => Math.min(CFG().queueMax, fam(dev, 'queue'));
  // 작업 대기열: 칸이 0이면 거절.
  Dev.enqueue = (w, id) => {
    const dev = w && w.dev;
    if (!dev) return no('dev.why.slot');
    const cap = Dev.queueCap(dev);
    if (!(cap > 0)) return no('dev.why.noQueue');
    const c = Dev.card(w, id);
    if (!c) return no('dev.why.unknown');
    if (c.state === 'done') return no('dev.why.done');
    if (c.state === 'ready') return no('dev.why.ready');
    if (c.state === 'dev') return no('dev.why.busy');
    if (dev.queue.includes(id)) return no('dev.why.queued');
    if (dev.queue.length >= cap) return no('dev.why.queueFull');
    dev.queue.push(id);
    return { ok: true };
  };
  Dev.dequeue = (w, i) => {
    const dev = w && w.dev;
    if (!dev || !Number.isInteger(i) || i < 0 || i >= dev.queue.length) return no('dev.why.slot');
    dev.queue.splice(i, 1);
    return { ok: true };
  };

  // 완성 뒤 그 칸이 맡을 것: 대기열 앞(열린 것) → 같은 기능 다음 단계 → 비움
  const refill = (w, s, id) => {
    const dev = w.dev;
    s.p = null;
    for (let i = 0; i < dev.queue.length; i++) {
      const c = Dev.card(w, dev.queue[i]);
      if (c && c.state === 'open') { s.p = dev.queue[i]; dev.queue.splice(i, 1); return; }
    }
    const c = Dev.card(w, id);
    if (c && c.state === 'open') { s.p = id; return; }
    // 이어 붙이기(PROJ.then — 결제 우회 → 게임 배속): 칸을 비우지 않고 다음 요청을 올린다
    const nx = Dev.PROJ[id] && Dev.PROJ[id].then, c2 = nx && slotOf(dev, nx) < 0 && Dev.card(w, nx);
    if (c2 && c2.state === 'open') s.p = nx;
  };

  // 개발 칸 수 = 다중 실행기 단계([1, 2, 4, 8]). 칸 1+ = 작은 창(진행 바만)
  Dev.slotCount = dev => Math.max(1, Math.min(8, 1 + (fam(dev, 'slots') || 0)));
  // 칸 배열을 칸 수에 맞춘다(노드는 안 팔리므로 늘기만 한다. 넘치는 칸은 고친 저장에서만 생긴다)
  Dev.syncSlots = dev => {
    if (!dev || !Array.isArray(dev.slots)) return;
    const n = Dev.slotCount(dev);
    while (dev.slots.length < n) dev.slots.push({ p: null });
    if (dev.slots.length > n) dev.slots.length = n;
  };
  // 칸 i에서 그 기능이 받는 개발 속도(진행/초, 돌고 있을 때): devRate × dev.speed × 부품(Dev.devMul) × (칸 0이면 집중 모드) × (높은 단계 기능이면 막힘 감지기)
  //   i = -1이면 「어느 칸이든」(집중 모드 없이)
  Dev.slotRate = (w, i, id) => {
    const dev = w && w.dev, P = Dev.PROJ[id];
    if (!dev || !P) return 0;
    return CFG().devRate * fam(dev, 'dev.speed') * (Dev.devMul ? Dev.devMul(dev) : 1) * (i === 0 ? fam(dev, 'dev.focus') : 1) * (P.need >= CFG().highTier ? fam(dev, 'dev.high') : 1);
  };
  // 지금 개발이 도는 비율: 게임 창이 돌면 1, 아니면 메모리 로거가 있어야 1(없으면 0). 오프라인은 Dev.offline
  Dev.runMul = (w, running) => (running || fam(w && w.dev, 'logger') ? 1 : 0);
  // 두드려 개발 가속(2026-12-03 설계서): 개발 도구 창을 누르거나 치면 TAP_MS 동안 개발 진행 × TAP_MUL. 연타해도 시간만 다시 시작(겹치지 않는다).
  //   개발 진행에만 곱한다(수입 · 사용자 · 시계는 그대로) · 오프라인 개발엔 없다 · 저장하지 않는다(실행 상태, dev 객체에 묶인 WeakMap). 봇은 두드리지 않는다
  Dev.TAP_MS = 3000; Dev.TAP_MUL = 2;
  const TAP = new WeakMap();
  // 노드로 강해진다(data_tree.js ana.tap · ana.tapcap = tap.mul 가족, ana.tapsec = tap.ms 가족): 배율 ×2 → ×3 → ×4, 시간 3초 → 6초
  Dev.tapMs = w => Dev.TAP_MS + Math.max(0, fam(w && w.dev, 'tap.ms'));
  Dev.tap = (w, now) => {
    const dev = w && w.dev;
    if (!dev || typeof dev !== 'object' || !(typeof now === 'number' && isFinite(now))) return false;
    TAP.set(dev, now + Dev.tapMs(w));
    return true;
  };
  // 남은 초(0 = 안 두드림). 벽시계가 뒤로 튀어도 지속 시간을 넘지 않는다
  Dev.tapLeft = (w, now) => { const u = w && w.dev ? TAP.get(w.dev) : null; return u && now < u ? Math.min(Dev.tapMs(w), u - now) / 1000 : 0; };
  // 배율 = TAP_MUL + tap.mul 가족(노드)
  Dev.tapBoost = w => Dev.TAP_MUL + Math.max(0, fam(w && w.dev, 'tap.mul'));
  Dev.tapMul = (w, now) => (Dev.tapLeft(w, now) > 0 ? Dev.tapBoost(w) : 1);
  // 그 기능이 다 될 때까지 남은 초(돌고 있을 때). 칸에 있으면 그 칸, 없으면 빈 칸(없으면 칸 2 — 집중 모드 없이)
  Dev.etaOf = (w, id) => {
    const dev = w && w.dev, nx = Dev.next(w, id);
    if (!dev || !nx) return null;
    let i = slotOf(dev, id);
    if (i < 0) i = Array.isArray(dev.slots) ? dev.slots.findIndex(s => s && s.p == null) : -1;
    const r = Dev.slotRate(w, i, id), left = Math.max(0, nx.need - ((dev.prog && dev.prog[nx.key]) || 0));
    return r > 0 ? left / r : null;
  };

  // 카드 누르기 · 패치 수리 자동 배치: 빈 칸에 놓는다. 칸 0(집중 모드)이 비면 칸 0. 놓은 칸(없으면 -1)
  //   열림 검사는 부르는 쪽 몫(수리 카드는 막혀 있어도 칸을 잡는다)
  Dev.place = (w, id) => {
    const dev = w && w.dev;
    if (!dev || !Array.isArray(dev.slots)) return -1;
    Dev.syncSlots(dev);
    const slot = dev.slots.findIndex(s => s && s.p == null);
    if (slot < 0) return -1;
    dev.slots[slot].p = id;
    const qi = dev.queue.indexOf(id);
    if (qi >= 0) dev.queue.splice(qi, 1);
    return slot;
  };

  // 배포: 배포 대기(ready)의 기능을 ModPal에 넣는다(첫 완성 = 해금, 그 뒤 = 단계 올리기). 사건 목록
  const ship = (w, id, step, now, ev) => {
    const mp = w.mp2, dev = w.dev;
    if (mp && mp.owned && G.MP) {
      if (step === 1) G.MP.unlock(mp, id, 'dev'); else G.MP.raise(mp, id, 'dev', now, w, ev);
    }
    dev.stats.done = (dev.stats.done || 0) + 1;
    if (!Array.isArray(dev.fresh)) dev.fresh = [];
    if (!dev.fresh.includes(id)) dev.fresh.push(id);   // ModPal 카드가 빛난다(켜거나 만지면 꺼진다)
    while (dev.fresh.length > 30) dev.fresh.shift();
    ev.push({ type: 'devDone', id, step });
    if (Dev.onShip) ev.push(...Dev.onShip(w, id, step));
  };
  // 배포 클릭(자동 배포 노드 전): 다음 단계가 열려 있으면 빈 칸에 이어서 놓는다(예전처럼 같은 기능이 이어진다)
  Dev.ship = (w, id, now) => {
    const dev = w && w.dev;
    if (!dev || !Array.isArray(dev.ready)) return no('dev.why.unknown');
    const i = dev.ready.indexOf(id), nx = i >= 0 && Dev.next(w, id);
    if (!nx || nx.fix) { if (i >= 0) dev.ready.splice(i, 1); return no('dev.why.notReady'); }
    dev.ready.splice(i, 1);
    dev.stats = dev.stats || {};
    const ev = [];
    ship(w, id, nx.step, typeof now === 'number' ? now : Date.now(), ev);
    const c = Dev.card(w, id);
    if (c && c.state === 'open' && !dev.queue.includes(id)) Dev.place(w, id);
    return { ok: true, ev };
  };
  // 완성 한 칸: 수리는 바로, 새 단계는 배포 대기(자동 배포면 바로 배포). 칸은 대기열 → 같은 기능 다음 단계 → 비움
  const finish = (w, s, id, nx, now, ev) => {
    const dev = w.dev;
    Dev.dropProg(dev, nx.key);   // 넘친 진행은 버린다
    if (nx.fix) {
      if (w.mp2 && G.MP) G.MP.fixFeat(w.mp2, id);
      dev.stats.fixed = (dev.stats.fixed | 0) + 1;   // 고친 횟수(업적 ACH_FIRST_PATCH_FIX)
      ev.push({ type: 'devFixed', id });
    } else if (fam(dev, 'autoDeploy')) ship(w, id, nx.step, now, ev);
    else {
      if (!Array.isArray(dev.ready)) dev.ready = [];
      if (!dev.ready.includes(id)) dev.ready.push(id);
      ev.push({ type: 'devReady', id, step: nx.step });
    }
    refill(w, s, id);
  };
  // 칸마다 sec초 × mul만큼 진행(완성 처리 포함). 진행 합을 돌려준다
  const advance = (w, sec, mul, now, ev) => {
    const dev = w.dev;
    let sum = 0;
    if (!(sec > 0) || !(mul > 0)) return sum;
    for (let i = 0; i < dev.slots.length; i++) {
      const s = dev.slots[i];
      if (!s || s.p == null) continue;
      const id = s.p, nx = Dev.PROJ[id] && Dev.next(w, id);
      if (!nx) { s.p = null; continue; }
      if (!nx.fix && readyOf(dev).includes(id)) { refill(w, s, id); continue; }
      if (gateWhy(w, id, nx.step)) continue;
      const add = Dev.slotRate(w, i, id) * mul * sec;
      if (!(add > 0)) continue;
      const cur = (dev.prog[nx.key] || 0) + add;
      sum += Math.min(add, Math.max(0, nx.need - (dev.prog[nx.key] || 0)));
      if (cur + 1e-9 < nx.need) { Dev.setProg(dev, nx.key, cur); continue; }
      finish(w, s, id, nx, now, ev);
    }
    dev.stats.dev = (typeof dev.stats.dev === 'number' && isFinite(dev.stats.dev) ? dev.stats.dev : 0) + sum;
    return sum;
  };
  // 오프라인 개발(econ.js Dev.offline이 부른다): 1분 조각으로 나눠 완성 · 다음 칸 채우기까지. 진행 합 · 사건
  Dev.offlineDev = (w, sec, now) => {
    const ev = [], dev = w && w.dev;
    if (!dev || !Array.isArray(dev.slots) || !(sec > 0)) return { pts: 0, ev };
    Dev.syncSlots(dev);
    dev.prog = dev.prog || {};
    dev.stats = dev.stats || {};
    let pts = 0;
    for (let left = sec; left > 1e-9; left -= 60) pts += advance(w, Math.min(60, left), 1, now, ev);
    return { pts, ev };
  };
  // 배속 예약(spdAuto): 게임이 돌기 시작하는 순간 배속을 가장 높은 단계로 켠다(마스터도). 실행 상태라 저장하지 않는다
  const WAS = new WeakMap();
  const spdAuto = (w, running, now, ev) => {
    const dev = w.dev, mp = w.mp2, was = WAS.get(dev);
    WAS.set(dev, !!running);
    if (!running || was || !fam(dev, 'spdAuto') || !mp || !G.MP || !mp.owned || !mp.owned.gameSpeed) return;
    if (G.MP.isBroken(mp, 'gameSpeed') || G.MP.halted(mp, now)) return;
    const f = G.MP.feat('gameSpeed');
    G.MP.setValue(mp, 'gameSpeed', f.steps[G.MP.capOf(mp, 'gameSpeed')]);
    if (!mp.on.master) G.MP.toggle(mp, 'master', now, w);
    if (!mp.on.gameSpeed) G.MP.toggle(mp, 'gameSpeed', now, w);
    if (mp.on.gameSpeed) ev.push({ type: 'devSpdAuto' });
  };

  // tick: ① 시간 개발(칸마다) ② 완성 → 배포 대기 / 자동 배포 ③ 패치 · 경제 · 이야기
  Dev.tick = (w, sec, now, running) => {
    const ev = [], dev = w && w.dev;
    if (!dev || typeof dev !== 'object' || !Array.isArray(dev.slots)) return ev;
    if (!(typeof sec === 'number' && sec > 0 && isFinite(sec))) sec = 0;
    Dev.syncSlots(dev);
    dev.prog = dev.prog || {};
    dev.stats = dev.stats || { earned: 0, dev: 0, done: 0 };
    if (!Array.isArray(dev.ready)) dev.ready = [];
    spdAuto(w, running, now, ev);
    advance(w, sec, Dev.runMul(w, running) * Dev.tapMul(w, now), now, ev);
    if (Dev.patchTick) ev.push(...Dev.patchTick(w, sec));
    if (Dev.econTick) ev.push(...Dev.econTick(w, sec));
    if (Dev.storyTick) ev.push(...Dev.storyTick(w, sec));
    if (Dev.envTick) ev.push(...Dev.envTick(w));   // 누적 매출로 본편 플레이어 단계 · 소품(env.js)
    return ev;
  };

  // ── 옛 저장(v1: 분석 = 판타지 행동) → v2 ── 깨지지 않는 것이 먼저. 지운 노드(매크로 9개)는 레벨을 버리고 산 값만큼 돈으로 돌려준다.
  //   진행 중 점수는 옛 필요량 대비 비율로 옮긴다(완성 직전까지만 — 불러오자마자 한꺼번에 끝나지 않게). mp2는 읽기만(수리 단계)
  const V1 = { need: [270, 450, 1350, 3600, 9000], step: 1.8, fixMul: 0.4, cost: [0, 150, 2000, 9000, 50000, 75000, 80000, 700000], costMul: 1.15,
    gone: { 'ana.m.battle': 2, 'ana.m.supply': 2, 'ana.m.gold': 2, 'ana.m.recruit': 3, 'ana.m.bounty': 3, 'ana.m.pay': 3, 'ana.m.duel': 4, 'ana.m.lose': 4, 'ana.m.chores': 5 } };
  Dev.V1 = V1;
  Dev.refundV1 = (id, lv) => {
    const t = V1.gone[id];
    if (t == null || !(lv > 0)) return 0;
    let sum = 0;
    for (let l = 0; l < Math.min(5, Math.floor(lv)); l++) sum += V1.cost[t] * Math.pow(V1.costMul, l);
    return sum;
  };
  Dev.migrate = (d, mp) => {
    if (!d || typeof d !== 'object' || d.v !== 1) return d;
    const fin = x => typeof x === 'number' && isFinite(x);
    let refund = 0;
    if (d.nodes && typeof d.nodes === 'object') for (const k of Object.keys(d.nodes)) {
      if (V1.gone[k] != null) { refund += Dev.refundV1(k, d.nodes[k]); delete d.nodes[k]; }
    }
    if (refund > 0) d.money = (fin(d.money) && d.money >= 0 ? d.money : 0) + refund;
    if (d.prog && typeof d.prog === 'object') for (const k of Object.keys(d.prog)) {
      const v = d.prog[k], fix = k.indexOf('fix:') === 0, id = fix ? k.slice(4) : k.split(':')[0], P = Dev.PROJ[id];
      if (!P || !fin(v) || v <= 0) { delete d.prog[k]; continue; }
      let step = fix ? 1 : parseInt(k.split(':')[1], 10);
      if (fix) { const f = feat(id); step = f && f.kind === 'value' && mp && mp.caps && Number.isInteger(mp.caps[id]) ? mp.caps[id] + 1 : 1; }
      if (!(step >= 1)) { delete d.prog[k]; continue; }
      const old = V1.need[P.need] * Math.pow(V1.step, step - 1) * (fix ? V1.fixMul : 1);
      const now = Dev.needOf(id, step) * (fix ? CFG().fixMul : 1);
      d.prog[k] = Math.min(0.99, v / old) * now;
    }
    if (d.stats && typeof d.stats === 'object') {
      const h = fin(d.stats.hand) ? d.stats.hand : 0, a = fin(d.stats.auto) ? d.stats.auto : 0;
      d.stats.dev = (fin(d.stats.dev) ? d.stats.dev : 0) + h + a;
      delete d.stats.hand; delete d.stats.auto;
    }
    if (d.ui && typeof d.ui === 'object' && typeof d.ui.sel === 'string' && V1.gone[d.ui.sel] != null) d.ui.sel = null;
    if (!Array.isArray(d.ready)) d.ready = [];
    if (!Array.isArray(d.fresh)) d.fresh = [];
    d.v = 2;
    return d;
  };
})();
