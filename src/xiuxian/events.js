'use strict';
// 기연: 효과 적용 · 요약 글 · 선택지 기연 대기열과 선택 (activity.js의 역련이 X.applyEvent를 부른다)
(() => {
  const X = G.Xiu, D = G.D;
  const addTo = (bag, id, n) => { bag[id] = (bag[id] || 0) + n; };
  // 효과 하나를 적용하고, 실제로 바뀐 양을 돌려준다 (요약 글에 쓴다)
  X.applyEffect = (s, e, mods, events, rng) => {
    const power = D.REALMS[Math.min(s.realm, D.REALMS.length - 1)].power, got = {};
    if (e.lossFrac) { const n = Math.round(s.stones * e.lossFrac); s.stones -= n; got.stones = (got.stones || 0) - n; }
    if (e.gainFrac) { const n = X.gainStones(s, s.stones * e.gainFrac, mods); got.stones = (got.stones || 0) + n; }
    if (e.stones) got.stones = (got.stones || 0) + X.gainStones(s, e.stones * power, mods);
    if (e.herb) { addTo(s.herbs, e.herb, e.herbN || 1); got.herb = e.herb; got.herbN = e.herbN || 1; }
    if (e.core) { addTo(s.cores, 'core_' + Math.min(9, s.realm + 1), e.core); got.core = e.core; }
    if (e.pill) { addTo(s.pills, e.pill, e.pillN || 1); got.pill = e.pill; got.pillN = e.pillN || 1; }
    if (e.artifact) { const r = X.giveArtifact(s, e.artifact); if (r.converted) { got.ore = (got.ore || 0) + r.ore; } else got.artifact = e.artifact; }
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
    if (g.ore) p.push(G.t('mat.ore') + ' +' + g.ore);
    if (g.tech) p.push(G.t(D.tech(g.tech).nameKey));
    if (g.xiuwei) p.push(G.t('eff.s.xiuwei', { n: (g.xiuwei > 0 ? '+' : '') + g.xiuwei }));
    if (g.root) p.push(G.t('eff.s.root', { e: G.t('elem.' + (g.rootEl || 'metal')), n: g.root }));
    if (g.toxin) p.push(G.t('eff.s.toxin', { n: g.toxin }));
    if (g.injury) p.push(G.t('eff.s.injury', { n: g.injury }));
    return p.length ? p.join(' · ') : G.t('eff.s.nothing');
  };

  X.PENDING_MAX = 3; X.PENDING_DAYS = 60;
  // 카드에서 고를 때: 카드를 연 순간의 기연(pe)을 찾아 처리한다. 그 사이 자동 처리됐으면 null
  X.resolvePending = (s, pe, ci, mods, rng) => { const i = (s.pending || []).indexOf(pe); return i < 0 ? null : X.resolveChoice(s, i, ci, mods, rng); };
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
      if (rng.next() < 0.5) { X.gainStones(s, s.stones * 0.5, mods); X.log(s, events, 'gamble', 'log.gamble_win'); }
      else { s.stones = Math.round(s.stones * 0.7); X.log(s, events, 'gamble', 'log.gamble_lose'); }
    }
  };

  // 대기 중인 선택지 기연: 60일이 지나면 안전한 선택으로 자동 처리
  X.hooks.push((s, d, mods) => {
    if (!s.pending || !s.pending.length) return;
    const rng = G.rng((s.rs + 29) >>> 0);
    for (let i = s.pending.length - 1; i >= 0; i--) {
      const pe = s.pending[i], ev = D.EVENTS.find(e => e.id === pe.id);
      if (!ev) { s.pending.splice(i, 1); continue; }
      if (s.day + d - pe.day >= X.PENDING_DAYS) X.resolveChoice(s, i, ev.safe, mods, rng);
    }
  });
})();
