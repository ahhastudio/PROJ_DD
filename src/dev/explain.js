'use strict';
// 노드 설명 — 「사면 무엇이 달라지나」를 플레이어 말로. DOM 없음 · 규칙 · 수치는 바꾸지 않고 읽기만 한다.
//   Dev.explain(w, id) → { id, lv, next, what:{key, vars}, live:[{k, now, after, ctx}], ui:[목표] }
//     what  효과 한 줄 글 키(dev.x.<id>)와 그 레벨 값
//     live  지금 세계에서 계산한 전 → 후 숫자(바뀌는 것만). k = 글 키 dev.live.<k>, ctx = 카드 · 행동 id
//     ui    사면 새로 생기거나 바뀌는 화면 자리(view가 반짝인다): card:<기능> · queue · slots · inst · idle · mp:gauge
//   Dev.snap(w) → { ana, money, usersT, offH } — 상태 표시줄 숫자(사기 전후 비교용)
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev, CFG = () => Dev.CFG;
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const lvOf = (dev, id) => { const n = Dev.NODE[id], v = dev && dev.nodes && dev.nodes[id]; return n && Number.isInteger(v) && v > 0 ? Math.min(v, n.max) : 0; };
  // 그 노드를 한 레벨 더 산 셈인 세계(얕은 복사: 원래 세계는 건드리지 않는다)
  Dev.bumped = (w, id, lv) => {
    const dev = Object.assign({}, w.dev, { nodes: Object.assign({}, (w.dev && w.dev.nodes) || {}, { [id]: lv }) });
    return Object.assign({}, w, { dev });
  };
  const slot0 = w => { const s = w.dev && Array.isArray(w.dev.slots) ? w.dev.slots[0] : null; return s && s.p && Dev.PROJ[s.p] ? s.p : null; };
  const live0 = (w, id) => { const nx = id && Dev.next(w, id); return nx && !Dev.gated(w, id, nx.step) ? nx : null; };

  // ── 숫자 재기(창이 도는 동안 기준) ──
  const M = {};
  // 지금 개발 속도 = 칸들의 개발 속도 합(진행/초)
  M.ana = w => Dev.statsLine(w).dev.total;
  // 칸 1 카드가 다 될 때까지 남은 초
  M.eta = w => {
    const id = slot0(w), nx = live0(w, id);
    if (!nx) return null;
    const rate = Dev.slotRate(w, 0, id), left = Math.max(0, nx.need - num(w.dev.prog && w.dev.prog[nx.key], 0));
    return rate > 0 ? left / rate : null;
  };
  M.closed = w => (Dev.fam(w.dev, 'logger') ? M.ana(w) : 0);   // 게임 창을 껐을 때 개발 속도
  M.offPct = w => (Dev.fam(w.dev, 'intern') ? 1 : num(CFG().offlineDevMul, 0));   // 오프라인 개발 비율
  M.offDevH = w => num(CFG().devOffH, 1) + Dev.fam(w.dev, 'dev.offH');
  M.money = w => Dev.income(w);
  M.price = w => Dev.unitPrice(w);
  M.usersT = w => Dev.usersTarget(w);
  M.usersCap = w => Dev.usersCapOf(w);
  M.offH = w => CFG().offlineH + Dev.fam(w.dev, 'offline.h');
  M.queue = w => Dev.queueCap(w.dev);
  M.slots = w => Dev.slotCount(w.dev);
  M.gauge = w => (G.MP && G.MP.rate && w.mp2 ? G.MP.rate(w.mp2, G.MP.tuneOf(w)) : 0);
  M.decay = w => (G.MP && G.MP.CFG ? G.MP.CFG.decay : 2) * Dev.fam(w.dev, 'gauge.decay');
  M.halt = w => Math.max(20000, 60000 + Dev.fam(w.dev, 'halt.ms')) / 1000;
  M.haltSpd = w => M.halt(w) * Dev.fam(w.dev, 'spd.halt');   // 배속 중 튕기면 멈춤 초
  M.crash = w => CFG().crashHit * Dev.fam(w.dev, 'rating.hit');
  M.rec = w => CFG().recoverMin * Dev.fam(w.dev, 'rating.rec');
  M.burst = w => Math.min(1, Dev.fam(w.dev, 'users.burst'));
  M.lump = w => Dev.unitPrice(w) * Dev.fam(w.dev, 'users.lump');
  M.autofix = w => Dev.autofixRate(w.dev);
  Dev.snap = w => ({ ana: M.ana(w), money: M.money(w), usersT: M.usersT(w), offH: M.offH(w) });

  // ── 어느 카드로 보여 줄지 ──
  //   kind = 'new'(처음 만들 카드, need.new) · 'step'(단계 올리기, need.step) · 'reuse'(같은 묶음 두 번째 기능, need.reuse)
  const needPick = (w, kind) => {
    const ok = id => { const nx = Dev.next(w, id); return nx && !nx.fix && (kind === 'step' ? nx.step > 1 : nx.step === 1 && (kind !== 'reuse' || Dev.reused(w, id))); };
    const id = slot0(w);
    if (id && ok(id)) return id;
    for (const s of (w.dev && w.dev.slots) || []) if (s && s.p && Dev.PROJ[s.p] && ok(s.p)) return s.p;
    for (const pid in Dev.PROJ) if (ok(pid) && !Dev.gated(w, pid, Dev.next(w, pid).step)) return pid;
    for (const pid in Dev.PROJ) if (ok(pid)) return pid;
    return null;
  };
  const highPick = w => {   // 높은 단계(막힘 감지기) 카드: 칸에 있는 것 → 열린 것
    const ok = id => Dev.PROJ[id] && Dev.PROJ[id].need >= CFG().highTier && Dev.next(w, id);
    for (const s of (w.dev && w.dev.slots) || []) if (s && s.p && ok(s.p)) return s.p;
    for (const pid in Dev.PROJ) if (ok(pid) && !Dev.gated(w, pid, Dev.next(w, pid).step)) return pid;
    for (const pid in Dev.PROJ) if (ok(pid)) return pid;
    return null;
  };
  const fixPick = w => {   // 깨진 기능 → 없으면 가진 기능 하나(「깨지면」)
    const mp = w.mp2;
    if (!mp || !mp.owned) return null;
    for (const id in mp.broken || {}) if (mp.broken[id] === true && Dev.PROJ[id]) return { card: id, broken: true };
    for (const id in mp.owned) if (Dev.PROJ[id]) return { card: id, broken: false };
    return null;
  };
  const fixNeed = (w, id) => {
    const f = G.MP.feat(id), last = f && f.kind === 'value' ? num(w.mp2.caps && w.mp2.caps[id], 0) + 1 : 1;
    return Dev.fixNeed(w, id, last);
  };

  // 가족 → 보여 줄 숫자들. 숫자 하나 = (세계 → 값)과 ctx
  const rowsFor = (fam, w) => {
    const out = [];
    const add = (k, f, ctx) => out.push({ k, f, ctx: ctx || null });
    const sp = () => { add('ana', M.ana); add('eta', M.eta, { card: slot0(w) }); };
    if (fam === 'dev.speed' || fam === 'dev.focus') sp();
    else if (fam === 'dev.high') {
      const pid = highPick(w);
      if (pid) add('rate', x => Dev.slotRate(x, Math.max(-1, x.dev.slots.findIndex(s => s && s.p === pid)), pid), { card: pid });
      sp();
    }
    else if (fam === 'logger') add('closed', M.closed);
    else if (fam === 'intern') add('offPct', M.offPct);
    else if (fam === 'dev.offH') add('offDevH', M.offDevH);
    else if (fam === 'queue') add('queue', M.queue);
    else if (fam === 'slots') add('slots', M.slots);
    else if (fam === 'need.new' || fam === 'need.step' || fam === 'need.reuse') {
      const pid = needPick(w, fam.slice(5));
      add('eta', M.eta, { card: slot0(w) });
      if (pid && pid !== slot0(w)) add('need', x => Dev.next(x, pid).need, { card: pid });
    }
    else if (fam === 'need.fix' || fam === 'ahead') { const p = fixPick(w); if (p) add(p.broken ? 'fix' : 'fixIf', x => fixNeed(x, p.card), { card: p.card }); }
    else if (fam === 'spd.risk' || fam === 'gauge.rate') add('gauge', M.gauge);
    else if (fam === 'spd.halt') add('haltSpd', M.haltSpd);
    else if (fam === 'gauge.decay') add('decay', M.decay);
    else if (fam === 'halt.ms') add('halt', M.halt);
    else if (fam === 'rating.hit') add('crash', M.crash);
    else if (fam === 'rating.rec') add('rec', M.rec);
    else if (fam === 'users.mul') { add('usersT', M.usersT); add('money', M.money); }
    else if (fam === 'users.top') { add('usersT', M.usersT); add('usersCap', M.usersCap); }
    else if (fam === 'users.cap') { add('usersCap', M.usersCap); add('usersT', M.usersT); }
    else if (fam === 'users.burst') add('burst', M.burst);
    else if (fam === 'users.lump') add('lump', M.lump);
    else if (fam === 'price' || fam === 'price.pro') { add('price', M.price); add('money', M.money); }
    else if (fam === 'offline.h') add('offH', M.offH);
    else if (fam === 'fix.idle') add('autofix', M.autofix);
    return out;
  };

  // 효과 글 값: 그 레벨에서 더하는 크기
  const stepAdd = (e, lv) => (Array.isArray(e.add) ? num(e.add[lv - 1], 0) : e.add);
  const pct = v => Math.round(Math.abs(v) * 100);
  const whatOf = (w, n, nl) => {
    const e = n.eff.find(x => x.fam) || null, a = e ? stepAdd(e, nl) : 0, vars = { v: pct(a) };
    const key = 'dev.x.' + n.id;
    if (n.id === 'spd.clock') { const f = G.MP && G.MP.feat ? G.MP.feat('gameSpeed') : null; vars.x = f ? f.steps[nl - 1] : nl; }
    else if (n.id === 'ana.multi') { vars.v = a; vars.n = Dev.slotCount(Dev.bumped(w, n.id, nl).dev); }
    // 아래는 가족으로 고른다(작은 노드도 큰 노드와 같은 글 모양): 시간 · 초 · 분 · 개수 가족
    else if (e && e.fam === 'dev.offH') { vars.v = a; vars.h = num(CFG().devOffH, 1) + Dev.fam(Dev.bumped(w, n.id, nl).dev, 'dev.offH'); }
    else if (e && e.fam === 'dev.high') vars.t = CFG().highTier;
    else if (e && e.fam === 'halt.ms') vars.v = Math.abs(a) / 1000;
    else if (e && e.fam === 'offline.h') vars.v = Math.round(a * 60);
    else if (e && e.fam === 'users.lump') vars.v = a;
    else if (e && e.fam === 'tap.mul') { vars.v = a; vars.x = Dev.tapBoost ? Dev.tapBoost(Dev.bumped(w, n.id, nl)) : 2 + a; }   // 두드리기 가속(산 뒤 배율)
    else if (e && e.fam === 'tap.ms') { vars.v = a / 1000; vars.s = Dev.tapMs ? Dev.tapMs(Dev.bumped(w, n.id, nl)) / 1000 : 3 + a / 1000; }
    else if (e && e.fam === 'fix.idle') vars.v = Math.round(a * num(CFG().autofixRate, 0) * num(CFG().devRate, 1) * 100) / 100;
    else if (e && /^need\.(new|step|fix|reuse)$/.test(e.fam)) {   // 필요량 −x% = 속도 +(1/(1−x) − 1)
      const now = Dev.fam(w.dev, e.fam), after = Dev.fam(Dev.bumped(w, n.id, nl).dev, e.fam);
      vars.v = Math.round((now / after - 1) * 100);
    }
    return { key, vars };
  };
  const uiOf = n => {
    const ui = [];
    if (n.id === 'spd.clock') ui.push('card:gameSpeed');
    for (const e of n.eff) {
      const k = e.flag || e.fam;
      if (k === 'queue') ui.push('queue');
      else if (k === 'slots') ui.push('slots', 'inst');
      else if (k === 'logger' || k === 'intern' || k === 'dev.offH') ui.push('idle');
      else if (/^(gauge\.|spd\.risk|spd\.halt|halt\.ms|throttle|feature|riskTable)/.test(k)) ui.push('mp:gauge');
    }
    return [...new Set(ui)];
  };

  Dev.explain = (w, id) => {
    const n = Dev.NODE[id];
    if (!n || !w || !w.dev) return null;
    const lv = lvOf(w.dev, id), nl = Math.min(n.max, lv + 1);
    const out = { id, lv, next: nl, what: whatOf(w, n, nl), live: [], ui: uiOf(n) };
    if (lv >= n.max) return out;
    const w2 = Dev.bumped(w, id, nl), seen = {};
    for (const e of n.eff) for (const r of rowsFor(e.flag || e.fam, w)) {
      if (seen[r.k]) continue;
      const now = r.f(w), after = r.f(w2);
      if (now == null && after == null) continue;
      if (now != null && after != null && Math.abs(after - now) <= 1e-9 * Math.max(1, Math.abs(now))) continue;
      seen[r.k] = 1;
      out.live.push({ k: r.k, now, after, ctx: r.ctx });
    }
    return out;
  };
})();
