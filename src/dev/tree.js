'use strict';
// 개발 도구 노드 트리 규칙 — 배율 가족 · 값 · 노드 보기 · 사기 · 통계 줄. DOM 없음. 데이터는 data_tree.js.
// 숨기지 않는다: 모든 노드는 늘 상태를 갖고, 잠긴 노드는 까닭 글 키(dev.cond.*)를 함께 준다(설계서 5-4-1).
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev, CFG = () => Dev.CFG;
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const nodesOf = dev => (dev && dev.nodes && typeof dev.nodes === 'object' ? dev.nodes : {});
  const lvOf = (dev, id) => { const n = Dev.NODE[id], v = nodesOf(dev)[id]; return n && Number.isInteger(v) && v > 0 ? Math.min(v, n.max) : 0; };

  // ── 배율 가족 ──
  Dev.famCombine = (type, sum) => (type === 'mul' ? 1 + sum : type === 'cut' ? Math.max(0.1, 1 - sum) : type === 'flag' ? sum > 0 : sum);
  const addAt = (e, lv) => {   // 레벨 lv까지 이 효과가 더한 합
    if (Array.isArray(e.add)) { let s = 0; for (let i = 0; i < lv && i < e.add.length; i++) s += e.add[i]; return s; }
    return e.add * lv;
  };
  // 노드 레벨 표 → 가족 값 표 (저장하지 않는다)
  const table = levels => {
    const sum = {};
    for (const n of Dev.NODES) {
      const lv = levels(n);
      if (!lv) continue;
      for (const e of n.eff) {
        const k = e.flag || e.fam;
        sum[k] = (sum[k] || 0) + (e.flag ? 1 : addAt(e, lv));
      }
    }
    const out = {};
    for (const k in Dev.FAMS) out[k] = Dev.famCombine(Dev.FAMS[k], sum[k] || 0);
    return out;
  };
  // 캐시: 노드 레벨 서명이 바뀔 때만 다시 계산
  const CACHE = new WeakMap();
  const sigOf = dev => { let s = ''; for (const n of Dev.NODES) s += lvOf(dev, n.id) + ','; return s; };
  const famTable = dev => {
    if (!dev || typeof dev !== 'object') return table(() => 0);
    const sig = sigOf(dev), c = CACHE.get(dev);
    if (c && c.sig === sig) return c.t;
    const t = table(n => lvOf(dev, n.id));
    CACHE.set(dev, { sig, t });
    return t;
  };
  Dev.fam = (dev, key) => {
    const t = famTable(dev);
    if (key in t) return t[key];
    const ty = Dev.FAMS[key];
    return ty === 'flag' ? false : ty === 'add' ? 0 : 1;
  };

  // ── 값 ──
  Dev.knowhowMul = Dev.knowhowMul || (() => 1);   // 1장은 1(Task 14가 다음 장 할인 자리를 채운다)
  const refs = list => (list || []).map(r => (typeof r === 'string' ? { id: r, lv: 1 } : r));
  // 레벨 lv → lv+1을 살 때의 값 단계: 노드 단계와 그 레벨 lvPre 노드 단계 중 큰 것
  const tierAt = (n, lv) => {
    let t = n.tier;
    for (const r of refs(n.lvPre && n.lvPre[lv + 1])) if (r.id && Dev.NODE[r.id]) t = Math.max(t, Dev.NODE[r.id].tier);
    return t;
  };
  // 시대(era 0~7): 그 노드를 보통 사는 무렵 — 노드 단계와 선행 노드들 시대 중 큰 것(작은 곁 노드는 부모 시대). 데이터 era가 있으면 그것.
  //   레벨 lv → lv+1의 시대는 그 레벨 lvPre 노드 시대와도 비교한다. 값 = 옛 값 × CFG.nodeInf[시대](뻥튀기 경제: 그 무렵 수입 배율)
  const ERA = {};
  const eraOf = n => {
    if (ERA[n.id] != null) return ERA[n.id];
    ERA[n.id] = n.tier;   // 순환 막이
    let e = n.tier;
    for (const r of refs(n.pre)) if (r.id && Dev.NODE[r.id]) e = Math.max(e, eraOf(Dev.NODE[r.id]));
    return (ERA[n.id] = Number.isInteger(n.era) ? n.era : e);
  };
  Dev.nodeEra = (id, lv) => {
    const n = Dev.NODE[id];
    if (!n) return 0;
    let e = eraOf(n);
    if (!Number.isInteger(n.era)) for (const r of refs(n.lvPre && n.lvPre[(lv || 0) + 1])) if (r.id && Dev.NODE[r.id]) e = Math.max(e, eraOf(Dev.NODE[r.id]));
    return e;
  };
  Dev.cost = (dev, id) => {
    const n = Dev.NODE[id];
    if (!n) return Infinity;
    const lv = lvOf(dev, id), C = CFG();
    let base = lv === 0 && n.cost0 > 0 ? n.cost0 : C.nodeCost[tierAt(n, lv)];   // cost0: 첫 레벨만 단계 값 대신(첫 자동화를 앞당기는 로거)
    if (!(base > 0) && lv > 0) base = C.nodeCost[1];   // T0는 첫 레벨만 공짜, 그 뒤는 T1 값부터
    const inf = (C.nodeInf && C.nodeInf[Dev.nodeEra(id, lv)]) || 1;
    return Math.round(base * Math.pow(n.costGrow > 1 ? n.costGrow : C.nodeCostMul, lv) * inf * Dev.knowhowMul(dev));   // costGrow: 깊은 레벨 노드는 값이 천천히 오른다
  };

  // ── 조건 ──
  Dev.CONDS = ['firstCrash', 'firstPatch', 'ending', 'soon'];   // + act:<키> · stage:<n>
  Dev.condMet = (w, c) => {
    if (c == null) return true;
    const dev = w && w.dev, flags = (dev && dev.flags) || {};
    if (c === 'soon') return false;
    if (c === 'firstCrash' || c === 'firstPatch') return !!flags[c];
    if (c === 'ending') return !!(dev && dev.ended);
    if (c.indexOf('act:') === 0) return !!(w && w.fan && w.fan.unlocked && w.fan.unlocked[c.slice(4)]);
    if (c.indexOf('stage:') === 0) return num(dev && dev.stage, 0) >= +c.slice(6);
    return false;
  };
  const condWhy = c => {
    if (c.indexOf('act:') === 0) return { key: 'dev.cond.act.' + c.slice(4), vars: {} };
    if (c.indexOf('stage:') === 0) return { key: 'dev.cond.stage', vars: { n: +c.slice(6) } };
    return { key: 'dev.cond.' + c, vars: {} };
  };
  const refWhy = (w, r) => {
    if (r.feat) {
      const mp = w && w.mp2;
      return mp && mp.owned && mp.owned[r.feat] ? null : { key: 'dev.cond.feat', vars: { id: r.feat, name: G.t('mp.f.' + r.feat) } };
    }
    return lvOf(w && w.dev, r.id) >= (r.lv || 1) ? null : { key: 'dev.cond.pre', vars: { id: r.id, lv: r.lv || 1, name: G.t('dev.n.' + r.id) } };
  };
  // 다음 레벨을 못 사는 까닭(살 수 있으면 null): 조건 → 선행 → 레벨 선행
  const lockWhy = (w, n, lv) => {
    if (lv === 0) {
      if (!Dev.condMet(w, n.cond)) return condWhy(n.cond);
      for (const r of refs(n.pre)) { const y = refWhy(w, r); if (y) return y; }
    }
    for (const r of refs(n.lvPre && n.lvPre[lv + 1])) { const y = refWhy(w, r); if (y) return y; }
    return null;
  };

  // 다음 레벨에 필요한 것 전부(화면 목록용): [{key, vars, ok}] — 조건 → 선행 → 레벨 선행 순서
  const reqsOf = (w, n, lv) => {
    const out = [];
    if (lv === 0) {
      if (n.cond != null) { const y = condWhy(n.cond); out.push({ key: y.key, vars: y.vars, ok: Dev.condMet(w, n.cond) }); }
      for (const r of refs(n.pre)) { const y = refWhy(w, r); out.push(y ? Object.assign({ ok: false }, y) : Object.assign({ ok: true }, refKey(r))); }
    }
    for (const r of refs(n.lvPre && n.lvPre[lv + 1])) { const y = refWhy(w, r); out.push(y ? Object.assign({ ok: false }, y) : Object.assign({ ok: true }, refKey(r))); }
    return out;
  };
  const refKey = r => (r.feat ? { key: 'dev.cond.feat', vars: { id: r.feat, name: G.t('mp.f.' + r.feat) } }
    : { key: 'dev.cond.pre', vars: { id: r.id, lv: r.lv || 1, name: G.t('dev.n.' + r.id) } });

  // ── 노드 보기 ──
  // tier 다음 레벨 값 단계 · reqs 다음 레벨 조건 전부(ok 표시) · later 'soon' 노드의 진짜 조건(why 모양, 없으면 null)
  // state: max 끝 레벨 · locked 조건/선행 미달(why 있음) · buyable 살 수 있음 · poor 아직 없고 돈 모자람 · owned 레벨이 있고 다음 레벨 돈 모자람
  Dev.nodeView = (w, id) => {
    const n = Dev.NODE[id];
    if (!n) return null;
    const dev = w && w.dev, lv = lvOf(dev, id);
    const v = { state: 'max', lv, max: n.max, cost: 0, prev: [] };
    if (lv >= n.max) return v;
    v.cost = Dev.cost(dev, id);
    const now = famTable(dev), after = table(m => (m === n ? lv + 1 : lvOf(dev, m.id)));
    const seen = {};
    for (const e of n.eff) {
      const k = e.flag || e.fam;
      if (seen[k]) continue;
      seen[k] = 1;
      v.prev.push({ fam: k, now: now[k], after: after[k] });
    }
    v.tier = tierAt(n, lv);
    v.reqs = reqsOf(w, n, lv);
    if (n.cond === 'soon') v.later = n.later ? condWhy(n.later) : null;   // 숨기지 않는다: 'soon'이어도 진짜 조건 글을 함께
    const why = lockWhy(w, n, lv);
    if (why) { v.state = 'locked'; v.why = why; return v; }
    v.state = num(dev && dev.money, 0) >= v.cost ? 'buyable' : lv > 0 ? 'owned' : 'poor';
    return v;
  };

  // ── 사기 ──
  Dev.buy = (w, id) => {
    const dev = w && w.dev, v = Dev.nodeView(w, id);
    if (!v || !dev || typeof dev !== 'object') return { ok: false, why: { key: 'dev.why.unknown', vars: {} } };
    if (v.state === 'max') return { ok: false, why: { key: 'dev.why.max', vars: {} } };
    if (v.state === 'locked') return { ok: false, why: v.why };
    if (v.state !== 'buyable') return { ok: false, why: { key: 'dev.why.poor', vars: {} } };
    if (!dev.nodes || typeof dev.nodes !== 'object') dev.nodes = {};
    dev.money = num(dev.money, 0) - v.cost;
    dev.nodes[id] = v.lv + 1;
    if (Dev.syncSlots) Dev.syncSlots(dev);   // 다중 실행기: 칸이 그 자리에서 생긴다
    if (Dev.afterBuy) Dev.afterBuy(w, id);   // 「다음 게임」 폴더 → 노하우(story.js)
    return { ok: true, ev: { type: 'devBuy', id, lv: v.lv + 1 } };
  };

  // 바로 사기(맵에서 같은 노드를 두 번 누르기) 막이: 값이 수입 1시간치를 넘으면 패널의 「사기」 버튼으로만(설계서 5-4-1 · 연구 06 §3-8)
  Dev.panelOnly = (w, id) => {
    const v = Dev.nodeView(w, id);
    return !!v && v.cost > 0 && v.cost > (Dev.income ? Dev.income(w) : 0) * 3600;
  };

  // ── 통계 한 줄 ──
  //   dev: speed = 칸당 개발 속도(devRate × dev.speed × 부품) · focus = 칸 1 배율 · slots = 칸 수 · total = 지금 칸들의 개발 속도 합(돌고 있을 때, 막힌 · 빈 칸 0)
  //   money: users × price = total(초당 $)
  Dev.statsLine = w => {
    const dev = w && w.dev && typeof w.dev === 'object' ? w.dev : null;
    const slots = dev && Array.isArray(dev.slots) ? dev.slots : [];
    let total = 0;
    slots.forEach((s, i) => {
      const id = s && s.p, nx = id && Dev.PROJ[id] && Dev.next(w, id);
      if (!nx || Dev.gated(w, id, nx.step) || (!nx.fix && Array.isArray(dev.ready) && dev.ready.includes(id))) return;
      total += Dev.slotRate(w, i, id);
    });
    const users = Math.max(0, num(dev && dev.users, 0)), price = Dev.unitPrice ? Dev.unitPrice(w) : 0;
    return {
      dev: { speed: CFG().devRate * Dev.fam(dev, 'dev.speed') * (Dev.devMul ? Dev.devMul(dev) : 1), focus: Dev.fam(dev, 'dev.focus'), slots: Math.max(1, slots.length), total },
      money: { users, price, total: users * price },
    };
  };
  // ── 위험 표(안정성 분석기 riskTable 깃발) ── 켜진 ModPal 기능마다 과부하 게이지를 초당 얼마 채우나(품질 조율 반영), 큰 순
  Dev.riskTable = w => {
    const dev = w && w.dev, mp = w && w.mp2;
    if (!dev || !mp || !G.MP || !G.MP.riskOf || !Dev.fam(dev, 'riskTable')) return null;
    const t = G.MP.tuneOf(w), out = [];
    for (const f of G.MP.FEATURES) {
      if (f.kind === 'master' || !(mp.on && mp.on[f.id]) || G.MP.isBroken(mp, f.id)) continue;
      out.push({ id: f.id, r: mp.on.master ? G.MP.riskOf(mp, f.id, t) : 0 });
    }
    return out.sort((a, b) => b.r - a.r);
  };
})();
