'use strict';
// 수선 시뮬레이션 핵심: 상태 · 영근 등급 · 수련 속도 · 시간 진행(소경지 자동 상승 · 병목 · 공법 상한) · 수명.
// DOM 없음. 시간 단위 = 게임 일(day). 활동(역련 · 연단)은 G.Xiu.hooks 로 끼어든다(activity.js).
G.Xiu = G.Xiu || {};
(() => {
  const X = G.Xiu, D = G.D, RT = D.ROOTS;
  X.NO_MODS = { mul: () => 1, flag: () => false };
  X.hooks = X.hooks || [];          // (state, days, mods, events) => void — 시간이 흐를 때마다 불림
  X.XIU_BASE = 50;                  // 하루 기본 수위 (Task 11 조정)
  X.REALM_RATE_K = 8;               // 경지가 하나 오를 때마다 수련 속도 × (높은 경지일수록 영기를 빨리 흡수)
  X.START_AGE = 16;
  X.MP_K = 20; X.MP_P = 2;
  X.MP_IDLE = 0.5;                 // 시간 MP: 하루 MP_IDLE × (전역 단계 번호 + 1), 막혀 있으면 × MP_BLOCKED
  X.MP_BLOCKED = 3;
  // 시스템 해금: 이 (경지, 소경지)에 닿으면 열린다 (spec §9-3)
  X.UNLOCK = { train: [0, 2], market: [0, 4], secret: [0, 7], alchemy: [1, 0], artifact: [1, 0], auction: [1, 0] };         // 소경지가 오를 때 MP = MP_K × (전역 단계 번호 + 1)^MP_P (Task 11 조정)
  X.LOG_MAX = 200;

  // ── 영근 ──
  const rollRoots = rng => {
    const roots = { metal: 0, wood: 0, water: 0, fire: 0, earth: 0, variant: null };
    const pick = rng.weighted(RT.startWeights, w => w.w);
    const els = RT.elements.slice();
    for (let i = els.length - 1; i > 0; i--) { const j = rng.int(0, i); [els[i], els[j]] = [els[j], els[i]]; }
    const n = pick.n === 'variant' ? 1 : pick.n;
    els.forEach((e, i) => { roots[e] = i < n ? rng.int(RT.THRESH, 100) : rng.int(0, RT.THRESH - 1); });
    if (pick.n === 'variant') roots.variant = rng.pick(Object.keys(RT.variants));
    return roots;
  };
  X.rootGrade = roots => {
    if (roots.variant) return { n: 1, gradeKey: RT.variants[roots.variant], mul: RT.VARIANT_MUL, breakBonus: RT.VARIANT_BREAK };
    const has = RT.elements.filter(e => roots[e] >= RT.THRESH);
    const n = Math.max(1, Math.min(5, has.length || 5));
    const g = RT.grades.find(x => x.n === n);
    let mul = g.mul;
    if (n === 2) {
      const [a, b] = has;
      if (RT.gen[a] === b || RT.gen[b] === a) mul = RT.DOUBLE_GEN;
      else if (RT.over[a] === b || RT.over[b] === a) mul = RT.DOUBLE_OVER;
    }
    return { n, gradeKey: g.key, mul, breakBonus: g.breakBonus };
  };
  // 영근 수정 치트: 트레이너가 정한 배율(1 = 三, 2 = 双, 3 = 天)이 실제 영근보다 좋을 때만 쓴다
  const OVERRIDE = { 1: { mul: 1, breakBonus: 0 }, 2: { mul: 2, breakBonus: 0.05 }, 3: { mul: 3, breakBonus: 0.10 } };
  X.rootEff = (s, mods) => {
    const real = X.rootGrade(s.roots);
    if (!mods.flag('rootGradeOn')) return real;
    const o = OVERRIDE[Math.round(mods.mul('rootGrade'))] || OVERRIDE[1];
    return { mul: Math.max(real.mul, o.mul), breakBonus: Math.max(real.breakBonus, o.breakBonus) };
  };
  X.unlocked = (s, sys) => { const u = X.UNLOCK[sys]; return !u || s.realm > u[0] || (s.realm === u[0] && s.minor >= u[1]); };
  X.checkUnlocks = (s, events) => {
    s.unlocks = s.unlocks || {};
    for (const sys in X.UNLOCK) if (!s.unlocks[sys] && X.unlocked(s, sys)) { s.unlocks[sys] = true; X.log(s, events, 'unlock', 'log.unlock', { sys }); }
  };

  // 공법 ↔ 영근 궁합 (lore 02 §2.3)
  X.affinity = (roots, tech) => {
    if (tech.id === 'basic') return 1;                 // 기초 토납법의 0.7은 speed에 이미 들어 있다
    if (tech.element === 'none') return 0.7;
    const e = tech.element, has = RT.elements.filter(x => roots[x] >= RT.THRESH);
    if (roots[e] >= RT.THRESH) return 1 + 0.3 * (roots[e] - RT.THRESH) / (100 - RT.THRESH);
    if (has.includes(RT.gen[e])) return 0.8;           // 내 영근이 공법 속성을 낳는다
    if (has.some(x => RT.over[e] === x || RT.over[x] === e)) return 0.1;
    return 0.3;
  };

  X.newState = seed => {
    const rng = G.rng(seed);
    const roots = rollRoots(rng);
    return {
      seed, rs: rng.state(), day: 0, realm: 0, minor: 0, xiuwei: 0, roots, tech: 'basic', techs: ['basic'], recipe: 'r_juqi', craftProgress: 0, lifeBonus: 0, acc: {},
      stones: 30, herbs: {}, cores: {}, pills: {}, artifacts: [], equipped: [], natal: null, warm: 0,
      toxin: 0, tolerance: {}, injury: 0, failStreak: 0, tribRetry: 0, unlocks: {}, pending: [], stats: {}, seenEv: {}, mats: {}, refine: {}, refinePity: {}, damaged: {}, keys: 3, keyT: 0, pity: 0, auto: { break: false, breakMin: 0.5 }, breaking: 0, debuff: { root: 0, qi: 0 }, alloc: { meditate: 1, train: 0, alchemy: 0 },
      bottleneck: false, capped: false, ascended: false, craft: null, skill: {}, log: [], mpEarned: 0,
    };
  };

  X.need = s => (D.REALMS[s.realm].need[s.minor] || Infinity);
  X.stage = s => D.stageIndex(s.realm, s.minor);
  X.stageText = (realm, minor) => G.t(D.REALMS[realm].nameKey) + (D.REALMS[realm].minors[minor] ? ' ' + G.t(D.REALMS[realm].minors[minor]) : '');

  // 하루 수위
  X.rate = (s, mods) => {
    // 영근 수정 치트는 등급(배율)만 바꾸고, 공법 궁합은 실제 영근으로 본다 (켜서 느려지는 일이 없게)
    const tech = D.tech(s.tech);
    let r = X.XIU_BASE * Math.pow(X.REALM_RATE_K, s.realm) * X.rootEff(s, mods).mul * tech.speed * X.affinity(s.roots, tech) * mods.mul('xiuwei') * s.alloc.meditate;
    if (s.injury > 0) r *= 0.7;
    if (s.debuff.root > 0) r *= 0.8;
    if (s.debuff.qi > 0) r *= 0.5;
    if (s.toxin >= 60) r *= 0.75; else if (s.toxin >= 30) r *= 0.9;
    return r;
  };

  X.log = (s, events, type, key, vars) => {
    const e = { type, key, vars: vars || {}, day: s.day };
    events.push(e); s.log.push(e);
    if (s.log.length > X.LOG_MAX) s.log.splice(0, s.log.length - X.LOG_MAX);
    return e;
  };

  const atCap = s => {
    const cap = D.tech(s.tech).cap;
    return cap && (s.realm > cap.realm || (s.realm === cap.realm && s.minor >= cap.minor));
  };

  // 시간이 흐르는 동안 일어나는 일 (활동 훅 · 디버프 · 날짜)
  const pass = (s, d, mods, events) => {
    if (d <= 0) return;
    for (const h of X.hooks) h(s, d, mods, events);
    s.mpEarned += X.MP_IDLE * (Math.max(0, X.stage(s)) + 1) * d * (s.bottleneck || s.capped ? X.MP_BLOCKED : 1);
    s.day += d;
    s.injury = Math.max(0, s.injury - d);
    s.debuff.root = Math.max(0, s.debuff.root - d);
    s.debuff.qi = Math.max(0, s.debuff.qi - d);
  };

  // 소경지 하나 오르기. 炼气 층 사이는 0.95 판정.
  const advance = (s, events) => {
    const R = D.REALMS[s.realm];
    if (s.minor >= R.minors.length - 1) { s.bottleneck = true; X.log(s, events, 'bottleneck', 'log.bottleneck', { stage: [s.realm, s.minor] }); return; }
    if (atCap(s)) { s.capped = true; X.log(s, events, 'tech_cap', 'log.tech_cap'); return; }
    if (s.realm === 0) {
      const rng = G.rng(s.rs); const ok = rng.next() < R.baseBreak; s.rs = rng.state();
      if (!ok) { s.xiuwei = X.need(s) * 0.8; X.log(s, events, 'layer_fail', 'log.layer_fail', { stage: [s.realm, s.minor + 1] }); return; }
    }
    s.minor++; s.xiuwei = 0;
    s.mpEarned += Math.round(X.MP_K * Math.pow(X.stage(s) + 1, X.MP_P));
    X.log(s, events, 'minor', 'log.minor', { stage: [s.realm, s.minor] });
    X.checkUnlocks(s, events);
  };

  X.tick = (s, days, mods) => {
    mods = mods || X.NO_MODS;
    const events = [];
    let left = days, guard = 0;
    while (left > 1e-9 && guard++ < 10000) {
      if (s.ascended || s.bottleneck || s.capped) { pass(s, left, mods, events); break; }
      const r = X.rate(s, mods), need = X.need(s);
      if (!(r > 0)) { pass(s, left, mods, events); break; }
      const dt = (need - s.xiuwei) / r;
      if (dt > left) { s.xiuwei += r * left; pass(s, left, mods, events); break; }
      s.xiuwei = need; pass(s, dt, mods, events); left -= dt;
      advance(s, events);
    }
    return events;
  };

  // 가진 공법으로만 바꾼다. 바꾸면 상한 막힘이 풀릴 수 있다
  X.setTech = (s, id) => {
    if (!(s.techs || []).includes(id) || !D.tech(id)) return false;
    s.tech = id; s.capped = false; return true;
  };

  X.age = s => X.START_AGE + s.day / 365;
  X.lifeLeft = s => D.REALMS[s.realm].life + (s.lifeBonus || 0) - X.age(s);
})();
