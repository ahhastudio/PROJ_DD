'use strict';
// 자동 돌파: 확률이 기준 이상이면 가진 돌파단(최대 2)을 넣고 시도. 심마는 모두 놓친 것으로 친다.
// 다른 돌파가 진행 중(s.breaking)이면 건드리지 않는다.
(() => {
  const X = G.Xiu, D = G.D;
  X.hooks.push((s, d, mods, events) => {
    const a = s.auto; if (!a || !a.break || !s.bottleneck || s.ascended || s.breaking) return;
    const target = s.realm + 1, cap = D.tech(s.tech).cap;
    if (cap && cap.realm < target) return;
    const pills = Object.keys(s.pills).filter(id => s.pills[id] > 0 && D.PILLS[id] && D.PILLS[id].breakFor === target);
    const use = pills.flatMap(id => Array(Math.min(2, s.pills[id])).fill(id)).slice(0, 2);
    const demons = D.REALMS[target].demon ? 4 : 0;
    if (s.tribRetry !== target && X.breakChance(s, mods, { pills: use, demonsMissed: demons }) < (a.breakMin == null ? 0.5 : a.breakMin)) return;
    const att = X.startBreak(s, mods, use);
    if (!att || att.blocked) return;
    const rng = G.rng((s.rs + 13) >>> 0);
    const r = X.resolveBreak(s, att, mods, rng, att.demons);
    s.rs = rng.state();
    for (const e of r.events) events.push(e);
  });

})();
