'use strict';
// 비경 보스: 전투력으로 자동 대결, 드랍 확률 공개. 비경령(입장권) 30일마다 1개, 최대 3개.
G.Secret = G.Secret || {};
(() => {
  const S = G.Secret, X = G.Xiu, D = G.D;
  S.BOSSES = D.BOSSES;
  S.boss = id => S.BOSSES.find(b => b.id === id);
  // 보스 전투력: 그 경지 대원만 주인공(공법 기본 · 법보 없음) 기준 × k
  // 같은 경지 소경지 1.5 정도의 맨몸(영근 ×1 · 공법 ×1 · 법보 없음) 기준 × k(0.6~1.0)
  S.power = b => Math.round(D.REALMS[b.realm].power * 100 * (1 + 1.5 * 0.25) * b.k);
  S.chance = (s, id, mods) => {
    if (mods.flag('oneHit')) return 1;
    const cp = X.combatPower(s, mods) * mods.mul('dmg');
    return G.clamp(0.5 + 0.45 * Math.log10(cp / S.power(S.boss(id))) * 2, 0.02, 0.98);
  };
  S.dropChances = (b, mods) => b.drops.map(d => Math.min(1, d.p * (d.kind === 'mat' ? 1 : mods.mul('drop'))));
  // 지금 경지 보스가 맨 위, 다음은 한 경지 위, 그 아래로 낮은 경지
  S.list = s => S.BOSSES.filter(b => b.realm <= s.realm + 1).sort((a, b) => (a.realm === s.realm ? -1 : 0) - (b.realm === s.realm ? -1 : 0) || b.realm - a.realm);

  const give = (s, d, rng) => {
    if (d.kind === 'mat') { s.mats = s.mats || {}; s.mats[d.item] = (s.mats[d.item] || 0) + d.n; return { kind: 'mat', item: d.item, n: d.n }; }
    if (d.kind === 'herb') { s.herbs[d.item] = (s.herbs[d.item] || 0) + d.n; return { kind: 'herb', item: d.item, n: d.n }; }
    if (d.kind === 'pill') { s.pills[d.item] = (s.pills[d.item] || 0) + d.n; return { kind: 'pill', item: d.item, n: d.n }; }
    if (d.kind === 'art') { const r = X.giveArtifact(s, d.item); return r.converted ? { kind: 'mat', item: 'ore', n: r.ore } : { kind: 'art', item: d.item, n: 1 }; }
    if (d.kind === 'tech') {
      const pool = D.TECHS.filter(t => t.grade === d.item && !s.techs.includes(t.id));
      if (!pool.length) return null;
      const t = rng.pick ? rng.pick(pool) : pool[0]; s.techs.push(t.id); return { kind: 'tech', item: t.id, n: 1 };
    }
    return null;
  };

  // 돌려주는 값: null(비경령 없음 · 잠김) 또는 { win, drops, chance }
  S.fight = (s, id, mods, rng) => {
    const b = S.boss(id);
    if (!b || !X.unlocked(s, 'secret') || (s.keys || 0) <= 0) return null;
    s.keys--;
    const chance = S.chance(s, id, mods), win = rng.next() < chance, events = [];
    if (!win) { s.injury += 10 + b.realm * 3; X.log(s, events, 'boss_lose', 'log.boss_lose', { boss: id }); return { win: false, drops: [], chance }; }
    const ps = S.dropChances(b, mods), drops = [];
    b.drops.forEach((d, i) => { if (rng.next() < ps[i]) { const g = give(s, d, rng); if (g) drops.push(g); } });
    X.log(s, events, 'boss_win', 'log.boss_win', { boss: id });
    return { win: true, drops, chance };
  };

  // 소탕: 승률 90% 이상이면 비경령을 모두 써서 연출 없이
  S.canSweep = (s, id, mods) => (s.keys || 0) > 0 && S.chance(s, id, mods) >= 0.9;
  S.sweep = (s, id, mods, rng) => {
    if (!S.canSweep(s, id, mods)) return null;
    const out = [];
    while ((s.keys || 0) > 0) out.push(S.fight(s, id, mods, rng));
    return out;
  };
  // 비경령이 다시 찬다
  X.hooks.push((s, d) => {
    if (s.keys == null) s.keys = D.KEYS.MAX;
    if (s.keys >= D.KEYS.MAX) { s.keyT = 0; return; }
    s.keyT = (s.keyT || 0) + d;
    while (s.keyT >= D.KEYS.REGEN_DAYS && s.keys < D.KEYS.MAX) { s.keyT -= D.KEYS.REGEN_DAYS; s.keys++; }
  });
})();
