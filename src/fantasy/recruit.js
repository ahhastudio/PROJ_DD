'use strict';
// 모집소 — 모집 · 관심 명단 · 모집 증표. DOM 없음. 난수는 넘겨받은 rng만 쓴다.
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  // 확률: 일반 56% · 희귀 40% · ssr 4%(떠돌이 0.25% 포함). 1회 250 다이아, 10회는 그 10배(묶음 할인 없음)
  // 증표: 일반이 나오면 2개 · 희귀 1개 · ssr · 떠돌이 0개(꽝일수록 많이) → 120개로 기본 4진영 ssr 1명 지명
  Fan.RATES = { r: 0.56, sr: 0.40, ssr: 0.04 };
  Fan.RECRUIT = { dia: 250, wanderer: 0.0025, focusMax: 4, badgeNeed: 120, badgeGain: { r: 2, sr: 1, ssr: 0, wanderer: 0 } };

  const byRar = r => FD.HEROES.filter(h => h.rarity === r);

  // 관심 명단이 꽉 찬 진영은 명단 밖 ssr이 빠진다. 덜 찬 명단은 풀을 줄이지 않는다
  const ssrPool = fan => FD.HEROES.filter(h => {
    if (h.rarity !== 'ssr') return false;
    const l = fan.focus[h.faction];
    return !(l && l.length >= Fan.RECRUIT.focusMax && !l.includes(h.id));
  });

  const rollOne = (fan, rng, mods) => {
    const R = Fan.RATES, W = Fan.RECRUIT.wanderer;
    let x = mods.flag('ssr100') ? R.r + R.sr + rng.next() * R.ssr : rng.next();
    let pool;
    if (x < R.r) pool = byRar('r');
    else if (x < R.r + R.sr) pool = byRar('sr');
    else pool = (x - R.r - R.sr) < W ? byRar('wanderer') : ssrPool(fan);
    return rng.pick(pool);
  };

  // n회 모집이 낼 값: 전단 먼저, 모자란 회차는 회당 RECRUIT.dia
  Fan.recruitCost = (fan, n) => {
    const flyer = Math.min(Math.max(0, fan.cur.flyer), n);
    return { flyer, dia: (n - flyer) * Fan.RECRUIT.dia };
  };

  // 전단을 먼저 쓰고 모자란 회차는 회당 RECRUIT.dia. 부족하면 실패하고 상태는 그대로
  Fan.recruit = (fan, n, rng, mods = Fan.NO_MODS) => {
    if (!fan.unlocked.recruit || (n !== 1 && n !== 10)) return { ok: false, got: [] };
    const { flyer: useFlyer, dia } = Fan.recruitCost(fan, n);
    if (fan.cur.dia < dia) return { ok: false, got: [], cost: dia };
    fan.cur.flyer -= useFlyer; fan.cur.dia -= dia;
    const got = [];
    for (let i = 0; i < n; i++) {
      const h = rollOne(fan, rng, mods), isNew = !fan.heroes[h.id];
      Fan.addCopy(fan, h.id, 1);
      fan.cur.badge += Fan.RECRUIT.badgeGain[h.rarity] || 0;
      got.push({ id: h.id, rarity: h.rarity, isNew });
    }
    if (Fan.count) Fan.count(fan, 'recruit', n);
    return { ok: true, got };
  };

  // 진영당 ssr 4명(focusMax). 그 진영의 ssr만, 중복 없이
  Fan.setFocus = (fan, faction, ids) => {
    if (!fan.unlocked.focus || !FD.BASE_FACTIONS.includes(faction) || !Array.isArray(ids)) return false;
    if (ids.length > Fan.RECRUIT.focusMax || new Set(ids).size !== ids.length) return false;
    for (const id of ids) { const h = FD.HERO[id]; if (!h || h.faction !== faction || h.rarity !== 'ssr') return false; }
    fan.focus[faction] = ids.slice();
    return true;
  };

  // 증표 120개(badgeNeed) → 기본 4진영 ssr 1명
  Fan.badgePick = (fan, heroId) => {
    const h = FD.HERO[heroId];
    if (!h || h.rarity !== 'ssr' || !FD.BASE_FACTIONS.includes(h.faction)) return false;
    if (fan.cur.badge < Fan.RECRUIT.badgeNeed) return false;
    fan.cur.badge -= Fan.RECRUIT.badgeNeed;
    Fan.addCopy(fan, heroId, 1);
    if (Fan.count) Fan.count(fan, 'recruit', 1);
    return true;
  };
})();
