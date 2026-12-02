'use strict';
// 노드 설명 — 「사면 무엇이 달라지나」를 플레이어 말로. DOM 없음 · 규칙 · 수치는 바꾸지 않고 읽기만 한다.
//   Dev.explain(w, id, obs) → { id, lv, next, what:{key, vars}, live:[{k, now, after, ctx}], ui:[목표] }
//     obs   (고를 때) 화면이 잰 지금 개발 속도/초. 계산 몫(자동 · 배속 카드)을 넘는 만큼을 직접 플레이 몫으로 보고
//           손 배율(· 막힘 배율) 변화에 맞춰 늘린다 — 없으면 계산 몫만
//     what  효과 한 줄 글 키(dev.x.<id>, 매크로는 dev.x.macro)와 그 레벨 값
//     live  지금 세계에서 계산한 전 → 후 숫자(바뀌는 것만). k = 글 키 dev.live.<k>, ctx = 카드 · 행동 id
//     ui    사면 새로 생기거나 바뀌는 화면 자리(view가 반짝인다): card:<기능> · queue · slots · inst · idle · slot:<묶음> · mp:gauge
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
  // 지금 들어오는 분석/초 = 자동(방치 + 매크로) + 칸 1이 배속 카드면 게임이 도는 시간 몫
  M.ana = w => {
    let r = Dev.statsLine(w).ana.total;
    const id = slot0(w);
    if (id && live0(w, id)) r += Dev.idleRate(w, 0, id, true)[0];
    return r;
  };
  // 칸 1 카드가 다 될 때까지 남은 초(계산할 수 있는 몫만 — 손으로 하는 행동은 빼고)
  M.eta = (w, extra) => {
    const id = slot0(w), nx = live0(w, id);
    if (!nx) return null;
    const r = Dev.idleRate(w, 0, id, true), rate = r[0] + r[1] + (Dev.macroRate ? Dev.macroRate(w, id) : 0) + (extra || 0);
    const left = Math.max(0, nx.need - num(w.dev.prog && w.dev.prog[nx.key], 0));
    return rate > 0 ? left / rate : null;
  };
  M.idle = w => CFG().idleRate * Dev.fam(w.dev, 'ana.idle');
  M.closed = w => (Dev.fam(w.dev, 'logger') ? M.idle(w) * CFG().closedMul : 0);
  M.money = w => Dev.income(w);
  M.price = w => Dev.unitPrice(w);
  M.usersT = w => Dev.usersTarget(w);
  M.usersCap = w => CFG().usersCap * Dev.fam(w.dev, 'users.cap') * Dev.fam(w.dev, 'users.top');
  M.offH = w => CFG().offlineH + Dev.fam(w.dev, 'offline.h');
  M.queue = w => Dev.queueCap(w.dev);
  M.slots = w => Dev.slotCount(w.dev);
  M.gauge = w => (G.MP && G.MP.rate && w.mp2 ? G.MP.rate(w.mp2, G.MP.tuneOf(w)) : 0);
  M.decay = w => (G.MP && G.MP.CFG ? G.MP.CFG.decay : 2) * Dev.fam(w.dev, 'gauge.decay');
  M.halt = w => Math.max(20000, 60000 + Dev.fam(w.dev, 'halt.ms')) / 1000;
  M.crash = w => CFG().crashHit * Dev.fam(w.dev, 'rating.hit');
  M.rec = w => CFG().recoverMin * Dev.fam(w.dev, 'rating.rec');
  M.burst = w => Math.min(1, Dev.fam(w.dev, 'users.burst'));
  M.lump = w => Dev.unitPrice(w) * Dev.fam(w.dev, 'users.lump');
  M.autofix = w => Dev.fam(w.dev, 'fix.idle') * CFG().idleRate;
  Dev.snap = w => ({ ana: M.ana(w), money: M.money(w), usersT: M.usersT(w), offH: M.offH(w) });

  // ── 어느 카드 · 행동으로 보여 줄지 ──
  const needPick = (w, first) => {   // first = 처음 만들 카드(need.new), 아니면 단계 올리기(need.step)
    const ok = id => { const nx = Dev.next(w, id); return nx && !nx.fix && (nx.step === 1) === first; };
    const id = slot0(w);
    if (id && ok(id)) return id;
    for (const s of (w.dev && w.dev.slots) || []) if (s && s.p && Dev.PROJ[s.p] && ok(s.p)) return s.p;
    for (const pid in Dev.PROJ) if (ok(pid) && !Dev.gated(w, pid, Dev.next(w, pid).step)) return pid;
    for (const pid in Dev.PROJ) if (ok(pid)) return pid;
    return null;
  };
  const macroPick = (w, grp) => {   // 그 묶음 카드: 칸에 있는 것 → 그 묶음 첫 카드
    for (const s of (w.dev && w.dev.slots) || []) if (s && s.p && Dev.PROJ[s.p] && Dev.PROJ[s.p].grp === grp) return s.p;
    for (const pid in Dev.PROJ) if (Dev.PROJ[pid].grp === grp && Dev.next(w, pid)) return pid;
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
  //   speed = { ana: 세계 → 개발 속도/초, eta: 세계 → 칸 1 남은 초 } (직접 플레이 몫 포함)
  const rowsFor = (fam, w, speed) => {
    const out = [];
    const add = (k, f, ctx) => out.push({ k, f, ctx: ctx || null });
    const sp = () => { add('ana', speed.ana); add('eta', speed.eta, { card: slot0(w) }); };
    if (fam === 'ana.hand' || fam === 'ana.wall') sp();
    else if (fam === 'ana.idle') { sp(); add('closed', M.closed); }
    else if (fam.indexOf('ana.macro.') === 0 || fam === 'ana.macro' || fam === 'intern') {
      const grp = fam.indexOf('ana.macro.') === 0 ? Dev.MACRO[fam.slice(10)].grp : null;
      const pid = grp ? macroPick(w, grp) : null;
      if (pid && pid !== slot0(w)) add('macro', x => (Dev.macroRate ? Dev.macroRate(x, pid) : 0), { card: pid });
      sp();
    }
    else if (fam === 'logger') add('closed', M.closed);
    else if (fam === 'queue') add('queue', M.queue);
    else if (fam === 'slots') add('slots', M.slots);
    else if (fam === 'need.new' || fam === 'need.step') {
      const pid = needPick(w, fam === 'need.new');
      add('eta', speed.eta, { card: slot0(w) });
      if (pid && pid !== slot0(w)) add('need', x => Dev.next(x, pid).need, { card: pid });
    }
    else if (fam === 'need.fix' || fam === 'ahead') { const p = fixPick(w); if (p) add(p.broken ? 'fix' : 'fixIf', x => fixNeed(x, p.card), { card: p.card }); }
    else if (fam === 'spd.risk' || fam === 'gauge.rate') add('gauge', M.gauge);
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
  // 그 카드 한 칸의 개발 속도(창이 돌 때 방치 + 매크로)가 몇 % 느나
  const speedUp = (w, id, nl, pid) => {
    const w2 = Dev.bumped(w, id, nl), r = x => M.idle(x) + Dev.macroRate(x, pid), a = r(w), b = r(w2);
    return a > 0 ? Math.round((b / a - 1) * 100) : 100;
  };
  const whatOf = (w, n, nl) => {
    const e = n.eff.find(x => x.fam) || null, a = e ? stepAdd(e, nl) : 0, vars = { v: pct(a) };
    let key = 'dev.x.' + n.id;
    if (n.id === 'spd.clock') { const f = G.MP && G.MP.feat ? G.MP.feat('gameSpeed') : null; vars.x = f ? f.steps[nl - 1] : nl; }
    else if (n.id === 'ana.logger') vars.m = CFG().closedMul;
    else if (n.id === 'ana.multi') { vars.v = a; vars.n = Dev.slotCount(Dev.bumped(w, n.id, nl).dev); vars.m = CFG().closedMul; }
    else if (n.id === 'qa.restart') vars.v = Math.abs(a) / 1000;
    else if (n.id === 'us.vault') vars.v = Math.round(a * 60);
    else if (n.id === 'us.lifetime') vars.v = a;
    else if (n.id === 'pt.autofix') vars.v = Math.round(a * CFG().idleRate * 1000) / 1000;
    else if (e && /^need\.(new|step|fix)$/.test(e.fam)) {   // 필요량 −x% = 속도 +(1/(1−x) − 1)
      const now = Dev.fam(w.dev, e.fam), after = Dev.fam(Dev.bumped(w, n.id, nl).dev, e.fam);
      vars.v = Math.round((now / after - 1) * 100);
    }
    else if (e && e.fam.indexOf('ana.macro.') === 0) {   // 그 묶음 카드의 속도가 얼마나 느나(지금 = 방치 + 매크로)
      const k = e.fam.slice(10), mac = Dev.MACRO[k], pid = macroPick(w, mac.grp);
      key = 'dev.x.macro';
      vars.grp = mac.grp; vars.acts = Object.keys(mac.acts);
      vars.v = pid ? speedUp(w, n.id, nl, pid) : Math.round(100 / Math.max(1, nl - 1));
    }
    else if (n.id === 'ana.intern') {   // 매크로 ×2: 칸에 걸린 매크로 속도 기준(없으면 100%)
      let a0 = 0, a1 = 0;
      const w2 = Dev.bumped(w, n.id, nl);
      for (const s of w.dev.slots || []) if (s && s.p && Dev.PROJ[s.p]) { a0 += Dev.macroRate(w, s.p); a1 += Dev.macroRate(w2, s.p); }
      vars.v = a0 > 0 ? Math.round((a1 / a0 - 1) * 100) : 100;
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
      else if (k === 'logger' || k === 'ana.idle') ui.push('idle');
      else if (k.indexOf('ana.macro.') === 0) ui.push('slot:' + Dev.MACRO[k.slice(10)].grp);
      else if (/^(gauge\.|spd\.risk|halt\.ms|throttle|feature)/.test(k)) ui.push('mp:gauge');
    }
    return [...new Set(ui)];
  };

  Dev.explain = (w, id, obs) => {
    const n = Dev.NODE[id];
    if (!n || !w || !w.dev) return null;
    const lv = lvOf(w.dev, id), nl = Math.min(n.max, lv + 1);
    const out = { id, lv, next: nl, what: whatOf(w, n, nl), live: [], ui: uiOf(n) };
    if (lv >= n.max) return out;
    const w2 = Dev.bumped(w, id, nl), seen = {};
    // 직접 플레이 몫: 잰 속도 − 계산 몫. 칸 1 카드에만 들어가고 손(막힘 행동이면 막힘도) 배율을 탄다
    const hand = Math.max(0, num(obs, 0) - M.ana(w)), c0 = slot0(w), P0 = c0 && Dev.PROJ[c0];
    const wallCard = !!P0 && Object.keys(P0.acts).some(a => Dev.WALL[a]);
    const kOf = x => (x === w ? 1 : (Dev.fam(x.dev, 'ana.hand') / Dev.fam(w.dev, 'ana.hand')) * (wallCard ? Dev.fam(x.dev, 'ana.wall') / Dev.fam(w.dev, 'ana.wall') : 1));
    const speed = { ana: x => M.ana(x) + hand * kOf(x), eta: x => M.eta(x, live0(w, c0) ? hand * kOf(x) : 0) };
    for (const e of n.eff) for (const r of rowsFor(e.flag || e.fam, w, speed)) {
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
