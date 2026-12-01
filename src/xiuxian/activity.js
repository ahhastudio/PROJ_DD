'use strict';
// 활동: 좌선 · 역련 · 연단 배분, 역련 산출과 기연, 연단, 단약 복용(내성 · 丹毒) — docs/lore/03 [기준값].
(() => {
  const X = G.Xiu, D = G.D;
  X.STONES_PER_DAY = 5;        // 역련 하루 영석 = 이 값 × 경지 power (Task 11 조정)
  X.EVENT_RATE = 0.005;        // 역련 하루 기연 확률
  X.INJURY_RATE = 0.002;       // 역련 하루 부상 확률 (법보가 줄임)
  X.CRAFT_DAYS = 10;           // 연단 한 번 = 연단에 쓴 10일
  // 영초 하루 산출 (역련 100% 기준): [그 경지 미만일 때, 그 경지 이상일 때]
  X.HERB_RATE = { herb_100: [0.05, 0.05], herb_1000: [0.003, 0.02], herb_10000: [0, 0.002] };
  X.HERB_REALM = { herb_100: 0, herb_1000: 1, herb_10000: 2 };
  const CORE_RATE = 0.03;

  X.setAlloc = (s, a) => {
    const v = k => Math.max(0, +a[k] || 0);
    let m = v('meditate'), t = X.unlocked(s, 'train') ? v('train') : 0, c = X.unlocked(s, 'alchemy') ? v('alchemy') : 0;
    const sum = m + t + c;
    if (!(sum > 0)) { s.alloc = { meditate: 1, train: 0, alchemy: 0 }; return; }
    s.alloc = { meditate: m / sum, train: t / sum, alchemy: c / sum };
  };

  const add = (bag, id, n) => { bag[id] = (bag[id] || 0) + n; };
  // 기대값을 소수까지 쌓아 두었다가 정수만 내준다 (큰 dt에서도 결정적)
  const accrue = (s, key, amount) => {
    s.acc = s.acc || {};
    const v = (s.acc[key] || 0) + amount, n = Math.floor(v);
    s.acc[key] = v - n;
    return n;
  };
  // 확률 rate인 일이 d일 동안 몇 번 일어났는지 (기대값 + 난수 소수부)
  const occurrences = (rng, expected, cap) => {
    const n = Math.floor(expected) + (rng.next() < expected - Math.floor(expected) ? 1 : 0);
    return Math.min(n, cap);
  };

  const gainStones = (s, base, mods) => { const n = Math.round(base * mods.mul('stones')); s.stones += n; return n; };

  // 효과 하나를 적용하고, 실제로 바뀐 양을 돌려준다 (요약 글에 쓴다)
  X.applyEffect = (s, e, mods, events, rng) => {
    const power = D.REALMS[Math.min(s.realm, D.REALMS.length - 1)].power, got = {};
    if (e.lossFrac) { const n = Math.round(s.stones * e.lossFrac); s.stones -= n; got.stones = (got.stones || 0) - n; }
    if (e.gainFrac) { const n = gainStones(s, s.stones * e.gainFrac, mods); got.stones = (got.stones || 0) + n; }
    if (e.stones) got.stones = (got.stones || 0) + gainStones(s, e.stones * power, mods);
    if (e.herb) { add(s.herbs, e.herb, e.herbN || 1); got.herb = e.herb; got.herbN = e.herbN || 1; }
    if (e.core) { add(s.cores, 'core_' + Math.min(9, s.realm + 1), e.core); got.core = e.core; }
    if (e.pill) { add(s.pills, e.pill, e.pillN || 1); got.pill = e.pill; got.pillN = e.pillN || 1; }
    if (e.artifact) { s.artifacts.push(e.artifact); got.artifact = e.artifact; }
    if (e.injury) { s.injury += e.injury; got.injury = e.injury; }
    if (e.toxin) { s.toxin = Math.min(100, s.toxin + e.toxin); got.toxin = e.toxin; }
    if (e.root) { const el = rng.pick(D.ROOTS.elements); s.roots[el] = Math.min(100, s.roots[el] + e.root); got.root = e.root; got.rootEl = el; }
    if (e.ambush) { const n = Math.round(s.stones * e.ambush); s.stones -= n; got.stones = (got.stones || 0) - n; }
    if (e.xiuwei && !s.ascended) {
      const need = X.need(s), before = s.xiuwei;
      s.xiuwei = G.clamp(s.xiuwei + need * e.xiuwei, 0, need);
      if (e.xiuwei < 0) s.bottleneck = false;
      got.xiuwei = Math.round((s.xiuwei - before) / need * 100);
    }
    if (e.tech) {
      const pool = D.TECHS.filter(t => t.grade === e.tech && !(s.techs || []).includes(t.id));
      if (pool.length) { const t = rng.pick(pool); (s.techs = s.techs || []).push(t.id); got.tech = t.id; }
    }
    s.stones = Math.max(0, s.stones);
    return got;
  };

  // 바뀐 양을 한 줄 글로 (영석 +1200 · 천년 영초 ×2 · 부상 15일 …)
  X.effectText = g => {
    const p = [];
    if (g.stones) p.push(G.t('eff.s.stones', { n: (g.stones > 0 ? '+' : '') + G.fmt(g.stones) }));
    if (g.herb) p.push(G.t(D.HERBS[g.herb].nameKey) + ' ×' + (g.herbN || 1));
    if (g.core) p.push(G.t('core.low') + ' +' + g.core);
    if (g.pill) p.push(G.t('pill.' + g.pill) + ' ×' + (g.pillN || 1));
    if (g.artifact) p.push(G.t(D.ARTIFACTS[g.artifact].nameKey));
    if (g.tech) p.push(G.t(D.tech(g.tech).nameKey));
    if (g.xiuwei) p.push(G.t('eff.s.xiuwei', { n: (g.xiuwei > 0 ? '+' : '') + g.xiuwei }));
    if (g.root) p.push(G.t('eff.s.root', { e: G.t('elem.' + (g.rootEl || 'metal')), n: g.root }));
    if (g.toxin) p.push(G.t('eff.s.toxin', { n: g.toxin }));
    if (g.injury) p.push(G.t('eff.s.injury', { n: g.injury }));
    return p.length ? p.join(' · ') : G.t('eff.s.nothing');
  };

  X.PENDING_MAX = 3; X.PENDING_DAYS = 60;
  X.resolveChoice = (s, idx, ci, mods, rng) => {
    const pe = s.pending[idx]; if (!pe) return null;
    const ev = D.EVENTS.find(e => e.id === pe.id), c = ev.choices[ci] || ev.choices[ev.safe];
    const win = c.p == null || rng.next() < c.p;
    const events = [], got = X.applyEffect(s, (win ? c.win : c.lose) || {}, mods, events, rng);
    s.pending.splice(idx, 1);
    X.log(s, events, 'choice', c.p == null ? 'res.done' : win ? 'res.win' : 'res.lose', { sum: got, choice: c.key });
    return { win, got, events };
  };

  X.applyEvent = (s, ev, mods, events, rng) => {
    const e = ev.effect;
    X.log(s, events, 'event', ev.textKey);
    s.stats = s.stats || {}; s.stats.events = (s.stats.events || 0) + 1;
    (s.seenEv = s.seenEv || {})[ev.id] = true;
    if (ev.choices) {
      s.pending = s.pending || [];
      if (s.pending.length < X.PENDING_MAX) { s.pending.push({ id: ev.id, day: s.day }); return; }
      s.pending.push({ id: ev.id, day: s.day }); X.resolveChoice(s, s.pending.length - 1, ev.safe, mods, rng); return;
    }
    const got = X.applyEffect(s, e, mods, events, rng);
    if (got.injury) X.log(s, events, 'injury', 'log.injury');
    if (e.ambush) X.log(s, events, 'ambush', 'log.ambush');
    if (e.gamble) {
      if (rng.next() < 0.5) { gainStones(s, s.stones * 0.5, mods); X.log(s, events, 'gamble', 'log.gamble_win'); }
      else { s.stones = Math.round(s.stones * 0.7); X.log(s, events, 'gamble', 'log.gamble_lose'); }
    }
  };
  // ── 연단 ──
  X.craftChance = (s, recipeId) => {
    const r = D.RECIPES.find(x => x.id === recipeId), pill = D.PILLS[r.pill];
    const skill = Math.min(0.30, 0.01 * (s.skill[recipeId] || 0));
    const gap = Math.max(0, pill.tier - 1 - s.realm);
    return G.clamp(D.BASE_CRAFT[r.difficulty] + skill - 0.10 * gap, 0, 1);
  };
  const hasMats = (s, r) => Object.entries(r.herbs).every(([k, n]) => (s.herbs[k] || 0) >= n) &&
    Object.entries(r.cores).every(([k, n]) => (s.cores[k] || 0) >= n);
  const craftOnce = (s, r, events, rng) => {
    for (const [k, n] of Object.entries(r.herbs)) s.herbs[k] -= n;
    for (const [k, n] of Object.entries(r.cores)) s.cores[k] -= n;
    const c = X.craftChance(s, r.id);
    s.skill[r.id] = (s.skill[r.id] || 0) + 1;
    if (rng.next() < (c < 0.30 ? 0.15 : 0.05)) { s.injury += 10; X.log(s, events, 'craft_boom', 'log.craft_boom'); return; }
    if (rng.next() >= c) { X.log(s, events, 'craft_fail', 'log.craft_fail'); return; }
    const u = rng.next(), n = u < 0.8 ? 1 : u < 0.95 ? 2 : 3;      // 下 · 中 1개, 上 2개, 极 3개
    add(s.pills, r.pill, n);
    X.log(s, events, 'craft_ok', 'log.craft_ok', { pill: r.pill, n });
  };

  // ── 시간이 흐를 때 (sim.js의 훅) ──
  X.hooks.push((s, d, mods, events) => {
    const rng = G.rng(s.rs);
    const power = D.REALMS[Math.min(s.realm, D.REALMS.length - 1)].power;
    const t = s.alloc.train * (s.injury > 0 ? 0.5 : 1);
    if (t > 0) {
      gainStones(s, X.STONES_PER_DAY * power * t * d, mods);
      for (const h in X.HERB_RATE) {
        const rate = X.HERB_RATE[h][s.realm >= X.HERB_REALM[h] ? 1 : 0];
        if (rate > 0) { const n = accrue(s, h, rate * t * d); if (n) add(s.herbs, h, n); }
      }
      const no = accrue(s, 'ore', 0.04 * t * d); if (no) { s.mats = s.mats || {}; s.mats.ore = (s.mats.ore || 0) + no; }
      const nc = accrue(s, 'core', CORE_RATE * t * d); if (nc) add(s.cores, 'core_' + Math.min(9, s.realm + 1), nc);
      const pool = D.EVENTS.filter(e => e.minRealm <= s.realm);
      for (let i = occurrences(rng, X.EVENT_RATE * t * d, 5); i > 0; i--) X.applyEvent(s, rng.weighted(pool, e => e.weight), mods, events, rng);
      const guard = 1 + (X.equippedPower ? X.equippedPower(s) : 0);
      for (let i = occurrences(rng, X.INJURY_RATE * t * d / guard, 3); i > 0; i--) { s.injury += 10; X.log(s, events, 'injury', 'log.injury'); }
    }
    const a = s.alloc.alchemy;
    if (a > 0 && s.recipe) {
      const r = D.RECIPES.find(x => x.id === s.recipe);
      s.craftProgress = (s.craftProgress || 0) + a * d;
      let guardN = 0;
      while (r && s.craftProgress >= X.CRAFT_DAYS && guardN++ < 1000) {
        if (!hasMats(s, r)) { s.craftProgress = X.CRAFT_DAYS; break; }   // 재료가 들어오면 바로 다음 판
        s.craftProgress -= X.CRAFT_DAYS;
        craftOnce(s, r, events, rng);
      }
    }
    s.toxin = Math.max(0, s.toxin - d * 5 / 30);
    if (s.pending) for (let i = s.pending.length - 1; i >= 0; i--) {
      const pe = s.pending[i];
      if (s.day + d - pe.day >= X.PENDING_DAYS) X.resolveChoice(s, i, D.EVENTS.find(e => e.id === pe.id).safe, mods, rng);
    }
    s.rs = rng.state();
  });

  // ── 단약 복용 ──
  X.takePill = (s, id, mods) => {
    const p = D.PILLS[id];
    if (!p || !(s.pills[id] > 0) || p.kind === 'break') return { gained: 0 };
    if (s.toxin >= 100) return { gained: 0, refused: true };
    const tol = s.tolerance[id] || 0, mult = Math.max(0.2, Math.pow(0.8, tol));
    let gained = 0;
    if (p.kind === 'xiuwei') { const need = X.need(s); gained = Math.min(need - s.xiuwei, need * p.effect * mult); s.xiuwei += gained; }
    else if (p.kind === 'heal') { gained = Math.min(s.injury, p.effect * mult); s.injury -= gained; }
    else if (p.kind === 'detox') { gained = Math.min(s.toxin, p.effect); s.toxin -= gained; }
    else if (p.kind === 'life') { gained = p.effect * mult; s.lifeBonus = (s.lifeBonus || 0) + gained; }
    if (!(gained > 0)) return { gained: 0 };     // 효과가 없으면 먹지 않는다 (병목 · 부상 없음 · 단독 없음)
    if (p.kind !== 'detox') s.toxin = Math.min(100, s.toxin + D.PILL_TOXIN);
    s.tolerance[id] = tol + 1;
    if (!mods.flag('pillsInfinite')) s.pills[id]--;
    return { gained };
  };
})();
