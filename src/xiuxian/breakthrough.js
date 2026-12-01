'use strict';
// 대경지 돌파 — 돌파 확률 · 심마 · 천겁 · 실패 단계 (docs/lore/01_realms.md). 사망 결과는 이번 단계에 없다.
(() => {
  const X = G.Xiu, D = G.D;
  const MAX_BREAK_PILLS = 2;
  // 실패해도 경지는 그대로 (spec §9-3): 대부분 수위 25% 손실, 가끔 근기 손상(30일 수련 −20%)
  const FAIL = [['fail_simple', 0.85], ['fail_root', 1]];
  X.FAIL_LOSS = 0.25;
  X.STREAK_BONUS = 0.12;             // 실패할 때마다 다음 확률 +12%p, 성공하면 초기화

  const validPills = (target, pills) => pills.filter(id => D.PILLS[id] && D.PILLS[id].breakFor === target).slice(0, MAX_BREAK_PILLS);

  X.breakChance = (s, mods, opts) => {
    if (mods.flag('break100')) return 1;
    const target = s.realm + 1, R = D.REALMS[target];
    let c = R.baseBreak + X.rootEff(s, mods).breakBonus + X.STREAK_BONUS * (s.failStreak || 0);
    for (const id of validPills(target, opts.pills || [])) c += D.PILLS[id].effect;
    if (s.toxin >= 60) c -= 0.10;
    c -= 0.10 * (opts.demonsMissed || 0);
    return G.clamp(c, 0.01, 0.95);
  };

  X.startBreak = (s, mods, pills) => {
    if (!s.bottleneck || s.ascended) return null;
    const target = s.realm + 1, R = D.REALMS[target];
    const cap = D.tech(s.tech).cap;
    if (cap && cap.realm < target) return { blocked: 'tech', target };
    // 지난번에 천겁에서 실패했으면 이번엔 천겁만 다시 (단약은 쓰지 않는다)
    if (s.tribRetry === target) { s.breaking = target; return { target, pills: [], demons: 0, bolts: R.trib, chance: 1, tribOnly: true }; }
    // 가진 만큼만 쓴다
    const used = [], cnt = {};
    for (const id of validPills(target, pills || [])) {
      if ((s.pills[id] || 0) > (cnt[id] || 0)) { used.push(id); cnt[id] = (cnt[id] || 0) + 1; }
    }
    if (!mods.flag('pillsInfinite')) for (const id of used) s.pills[id]--;
    s.breaking = target;   // 결과가 나기 전까지 자동 돌파가 끼어들지 않게
    const rng = G.rng(s.rs); const demons = R.demon ? rng.int(3, 5) : 0; s.rs = rng.state();
    return { target, pills: used, demons, bolts: R.trib, chance: X.breakChance(s, mods, { pills: used, demonsMissed: 0 }) };
  };

  // 호체력: 경지 power × (1 + 장착 법보 위력). market.js가 법보 보정을 넣은 X.armor로 덮어쓴다.
  X.armor = X.armor || (s => D.REALMS[s.realm].power);

  const fall = (s, key) => {
    s.bottleneck = false;
    s.failStreak = (s.failStreak || 0) + 1;
    s.stats = s.stats || {}; s.stats.fails = (s.stats.fails || 0) + 1;
    s.xiuwei = X.need(s) * (1 - X.FAIL_LOSS);
    if (key === 'fail_root') s.debuff.root = 30;
    return key;
  };

  X.resolveBreak = (s, attempt, mods, rng, demonsMissed) => {
    const events = [];
    s.breaking = 0;
    const target = attempt.target;
    const chance = attempt.tribOnly ? 1 : X.breakChance(s, mods, { pills: attempt.pills, demonsMissed: demonsMissed || 0 });
    if (!attempt.tribOnly && rng.next() >= chance) {
      let u = rng.next(), key = FAIL.find(f => u < f[1])[0];
      key = fall(s, key);
      X.log(s, events, 'break_fail', 'log.' + key);
      return { ok: false, failKey: key, boltsSurvived: 0, target, events };
    }
    let survived = attempt.bolts;
    if (attempt.bolts > 0) {
      const pT = mods.flag('trib100') ? 1 : G.clamp(0.5 + 0.1 * Math.log10(X.armor(s) / D.REALMS[target].power), 0.05, 0.95);
      const per = Math.pow(pT, 1 / attempt.bolts);
      survived = 0;
      while (survived < attempt.bolts && (pT >= 1 || rng.next() < per)) survived++;
      if (survived < attempt.bolts) {
        const key = fall(s, 'fail_root');
        s.tribRetry = target;
        X.log(s, events, 'trib_fail', 'log.trib_fail', { n: survived + 1 });
        X.log(s, events, 'break_fail', 'log.' + key);
        return { ok: false, failKey: key, boltsSurvived: survived, tribFailed: true, target, events };
      }
      X.log(s, events, 'trib_ok', 'log.trib_ok', { n: attempt.bolts });
    }
    s.realm = target; s.minor = 0; s.xiuwei = 0; s.bottleneck = false; s.capped = false;
    s.tolerance = {}; s.toxin = 0; s.failStreak = 0; s.tribRetry = 0;
    if (target === D.REALMS.length - 1) { s.ascended = true; X.log(s, events, 'ascend', 'log.ascend'); }
    else X.log(s, events, 'breakthrough', 'log.break_ok', { realm: target });
    X.checkUnlocks(s, events);
    return { ok: true, boltsSurvived: survived, target, events };
  };
})();
