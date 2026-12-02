'use strict';
// 개발 도구 규칙 핵심 — 요청 게시판 카드 · 개발 칸 · 분석 · 자동 배포. DOM 없음. 상태는 world.dev.
// 판타지 상태는 읽기만 한다: 행동 사건(G.Fan.onAct)은 판타지 객체별 수신함(WeakMap)에만 모으고, tick에서 꺼낸다.
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev, CFG = () => Dev.CFG;
  const feat = id => (G.MP && G.MP.FEATURES ? G.MP.FEATURES.find(f => f.id === id) : null);

  Dev.newState = () => ({
    v: 1, money: 0, users: 0, rating: 4, slots: [{ p: null }], prog: {}, queue: [], nodes: { 'core.laptop': 1 },
    seen: { crash: 0, patch: 0 }, flags: {}, inbox: [], stats: { earned: 0, hand: 0, auto: 0, done: 0, peak: 0 }, t: { online: 0 }, patch: { nextAt: 0, n: 0, warned: false }, seed: 1,
    ev: { cur: null, nextAt: 0, last: {}, n: 0, at: 0 },
    stage: 0, ended: false, career: { ch: 1, knowhow: 0 }, ui: { tab: 'board', sel: null, hl: null },
  });

  // 배율 가족 — Task 8(tree.js)이 노드 효과로 채운다. 여기서는 노드 없음 = 기본값(mul · cut 1, add 0, flag 거짓).
  Dev.FAMS = Object.assign({ 'ana.hand': 'mul', 'ana.idle': 'mul', 'ana.wall': 'mul', queue: 'add', logger: 'flag' }, Dev.FAMS || {});
  Dev.fam = (dev, key) => {
    const t = Dev.FAMS[key];
    return t === 'flag' ? false : t === 'add' ? 0 : 1;
  };
  const fam = (dev, key) => Dev.fam(dev, key);   // 늘 지금의 Dev.fam을 부른다(Task 8 · 시험이 바꿔 끼운다)

  // ── 수신함: fan → {actKey: n}. 판타지 객체에는 아무것도 쓰지 않는다 ──
  const INBOX = new WeakMap();
  if (G.Fan && G.Fan.onAct) {
    G.Fan.onAct((fan, key, n) => {
      if (!fan || typeof fan !== 'object' || !(typeof n === 'number' && n > 0 && isFinite(n))) return;
      let box = INBOX.get(fan);
      if (!box) { box = {}; INBOX.set(fan, box); }
      box[key] = (box[key] || 0) + n;
    });
  }
  const takeInbox = fan => {
    if (!fan || typeof fan !== 'object') return null;
    const box = INBOX.get(fan);
    if (box) INBOX.delete(fan);
    return box || null;
  };
  // 행동 예산(CFG.actCap): 키마다 모아 둔 횟수. 실행 상태라 저장하지 않는다(새로 불러오면 가득 — 많아야 actCap번)
  const BUDGET = new WeakMap();
  const budget = (dev, box, sec) => {
    const cap = CFG().actCap || {}, per = CFG().actCapSec > 0 ? CFG().actCapSec : 60;
    let b = BUDGET.get(dev);
    if (!b) { b = {}; BUDGET.set(dev, b); }
    for (const k in cap) {
      b[k] = Math.min(cap[k], (k in b ? b[k] : cap[k]) + sec / per);
      if (box && box[k] > 0) { const n = Math.min(box[k], b[k]); box[k] = n; b[k] -= n; }
    }
  };

  // 다음 개발 단계: step 1 = 해금, value 기능은 단계마다 하나씩(caps + 2). 끝이면 null.
  Dev.needOf = (id, step) => {
    const P = Dev.PROJ[id];
    return Math.round(CFG().need[P.need] * Math.pow(CFG().needStep, step - 1));
  };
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
    // 패턴 인식기(need.new) = 첫 완성, 시그니처 사전(need.step) = 높은 단계
    const cut = w && w.dev ? fam(w.dev, step === 1 ? 'need.new' : 'need.step') : 1;
    return { key: id + ':' + step, step, need: Math.round(Dev.needOf(id, step) * cut) };
  };
  // 그 단계를 지금 분석할 수 없는 까닭(없으면 null): gameSpeed n단계는 spd.clock Lv n, 나머지는 그 행동이 판타지에서 열려야 한다
  const gateWhy = (w, id, step) => {
    const P = Dev.PROJ[id], dev = w && w.dev;
    if (id === 'gameSpeed') {
      const lv = (dev && dev.nodes && dev.nodes['spd.clock']) || 0;
      if (lv < step) return { key: 'dev.gate.spdNode', vars: { lv: step } };
    }
    if (P.gate && !(w && w.fan && w.fan.unlocked && w.fan.unlocked[P.gate])) return { key: 'dev.gate.' + P.gate, vars: {} };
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
    if (c && c.state === 'open') s.p = id;
  };

  // 개발 칸 수 = 다중 실행기 단계([1, 2, 4, 8]). 칸 0 = 진짜 방치 용사단 창, 칸 1+ = 작은 창(분석만)
  Dev.slotCount = dev => Math.max(1, Math.min(8, 1 + (fam(dev, 'slots') || 0)));
  // 칸 배열을 칸 수에 맞춘다(노드는 안 팔리므로 늘기만 한다. 넘치는 칸은 고친 저장에서만 생긴다)
  Dev.syncSlots = dev => {
    if (!dev || !Array.isArray(dev.slots)) return;
    const n = Dev.slotCount(dev);
    while (dev.slots.length < n) dev.slots.push({ p: null });
    if (dev.slots.length > n) dev.slots.length = n;
  };
  // 칸 i가 받는 방치 분석/초 — 칸 0: 창이 돌면 idleRate × ana.idle(gameSpeed는 손 몫), 닫혀도 logger면 × closedMul.
  //   칸 1+(작은 창): 늘 idleRate × closedMul × ana.idle. 반환 [손 몫, 자동 몫]
  Dev.idleRate = (w, i, id, running) => {
    const dev = w.dev, C = CFG(), idle = C.idleRate * fam(dev, 'ana.idle');
    if (i > 0) return [0, idle * C.closedMul];
    const spd = id === 'gameSpeed', rate = spd ? Dev.PROJ[id].acts.idleSec * fam(dev, 'ana.hand') : idle;
    if (running) return spd ? [rate, 0] : [0, rate];
    return [0, fam(dev, 'logger') ? rate * C.closedMul : 0];
  };

  // 자동 배치(pt.repairfirst · 카드 누르기): 그 카드가 가장 잘 도는 빈 칸. 칸 0이 비면 칸 0.
  //   칸 0이 차 있고 카드가 손 몫으로 도는 것(gameSpeed — 작은 창에선 ~80배 느리다)이면
  //   칸 0의 카드(손 몫이 아닌 것)를 빈 작은 창으로 옮기고 칸 0에 놓는다. 놓은 칸(없으면 -1)을 돌려준다.
  //   열림 검사는 부르는 쪽 몫(수리 카드는 막혀 있어도 칸을 잡는다)
  Dev.place = (w, id) => {
    const dev = w && w.dev;
    if (!dev || !Array.isArray(dev.slots)) return -1;
    Dev.syncSlots(dev);
    const free = dev.slots.findIndex(s => s && s.p == null);
    if (free < 0) return -1;
    const handOf = x => Dev.PROJ[x] && Dev.idleRate(w, 0, x, true)[0] > 0;
    let slot = free;
    const occ = dev.slots[0].p;
    if (free > 0 && handOf(id) && occ != null && !handOf(occ)) { dev.slots[free].p = occ; slot = 0; }
    dev.slots[slot].p = id;
    const qi = dev.queue.indexOf(id);
    if (qi >= 0) dev.queue.splice(qi, 1);
    return slot;
  };

  // tick: ① 손 분석(수신함, 칸 0만) ② 방치 분석(칸 0 · 작은 창) ③ 매크로(창이 닫혀도) ④ 완성 → 자동 배포
  Dev.tick = (w, sec, now, running) => {
    const ev = [], dev = w && w.dev;
    if (!dev || typeof dev !== 'object' || !Array.isArray(dev.slots)) return ev;
    if (!(typeof sec === 'number' && sec > 0 && isFinite(sec))) sec = 0;
    Dev.syncSlots(dev);
    const box = takeInbox(w.fan);
    budget(dev, box, sec);
    const hand = fam(dev, 'ana.hand'), wall = fam(dev, 'ana.wall');
    dev.prog = dev.prog || {};
    dev.stats = dev.stats || { earned: 0, hand: 0, auto: 0, done: 0 };
    for (let i = 0; i < dev.slots.length; i++) {
      const s = dev.slots[i];
      if (!s || s.p == null) continue;
      const id = s.p, P = Dev.PROJ[id], nx = P && Dev.next(w, id);
      if (!nx) { s.p = null; continue; }
      if (gateWhy(w, id, nx.step)) continue;
      let h = 0, a = 0;
      if (box && i === 0) for (const k in box) {
        const pts = P.acts[k];
        if (pts) h += box[k] * pts * hand * (Dev.WALL[k] ? wall : 1);
      }
      if (sec > 0) {
        const r = Dev.idleRate(w, i, id, running);
        h += r[0] * sec; a += r[1] * sec;
        if (Dev.macroRate) a += Dev.macroRate(w, id) * sec;
      }
      if (!(h + a > 0)) continue;
      dev.stats.hand += h; dev.stats.auto += a;
      const cur = (dev.prog[nx.key] || 0) + h + a;
      if (cur + 1e-9 < nx.need) { dev.prog[nx.key] = cur; continue; }
      // 완성: 넘친 점수는 버린다
      delete dev.prog[nx.key];
      const mp = w.mp2;
      if (nx.fix) {
        if (mp && G.MP) G.MP.fixFeat(mp, id);
        ev.push({ type: 'devFixed', id });
        refill(w, s, id);
        continue;
      }
      if (mp && mp.owned && G.MP) {
        if (nx.step === 1) G.MP.unlock(mp, id, 'dev'); else G.MP.raise(mp, id, 'dev', now, w, ev);
      }
      dev.stats.done++;
      ev.push({ type: 'devDone', id, step: nx.step });
      if (Dev.onShip) ev.push(...Dev.onShip(w, id, nx.step));
      refill(w, s, id);
    }
    if (Dev.patchTick) ev.push(...Dev.patchTick(w, sec));
    if (Dev.econTick) ev.push(...Dev.econTick(w, sec));
    if (Dev.storyTick) ev.push(...Dev.storyTick(w, sec));
    return ev;
  };
})();
