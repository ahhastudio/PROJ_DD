'use strict';
// 대경지 돌파 — 돌파 확률 · 심마 · 천겁 · 실패 단계 (docs/lore/01_realms.md). 사망 결과는 이번 단계에 없다.
(() => {
  const X = G.Xiu, D = G.D;
  const MAX_BREAK_PILLS = 2;
  const FAIL = [['fail_simple', 0.60], ['fail_regress', 0.85], ['fail_root', 0.97], ['fail_qi', 1]];

  const validPills = (target, pills) => pills.filter(id => D.PILLS[id] && D.PILLS[id].breakFor === target).slice(0, MAX_BREAK_PILLS);

  X.breakChance = (s, mods, opts) => {
    if (mods.flag('break100')) return 1;
    const target = s.realm + 1, R = D.REALMS[target];
    let c = R.baseBreak + X.rootGrade(X.effRoots(s, mods)).breakBonus;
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
    // 가진 만큼만 쓴다
    const used = [], cnt = {};
    for (const id of validPills(target, pills || [])) {
      if ((s.pills[id] || 0) > (cnt[id] || 0)) { used.push(id); cnt[id] = (cnt[id] || 0) + 1; }
    }
    if (!mods.flag('pillsInfinite')) for (const id of used) s.pills[id]--;
    const rng = G.rng(s.rs); const demons = R.demon ? rng.int(3, 5) : 0; s.rs = rng.state();
    return { target, pills: used, demons, bolts: R.trib, chance: X.breakChance(s, mods, { pills: used, demonsMissed: 0 }) };
  };

  // 호체력: 경지 power × (1 + 장착 법보 위력). market.js가 법보 보정을 넣은 X.armor로 덮어쓴다.
  X.armor = X.armor || (s => D.REALMS[s.realm].power);

  const fall = (s, key) => {
    if (key === 'fail_qi' && s.realm < 3) key = 'fail_root';
    const need = X.need(s);
    s.bottleneck = false;
    if (key === 'fail_simple') s.xiuwei = need * 0.7;
    else if (key === 'fail_regress') { s.minor = Math.max(0, s.minor - 1); s.xiuwei = 0; }
    else if (key === 'fail_root') { s.debuff.root = 30; s.xiuwei = need * 0.7; }
    else { s.debuff.qi = 90; s.xiuwei = need * 0.5; }
    return key;
  };

  X.resolveBreak = (s, attempt, mods, rng, demonsMissed) => {
    const events = [];
    const target = attempt.target;
    const chance = X.breakChance(s, mods, { pills: attempt.pills, demonsMissed: demonsMissed || 0 });
    if (rng.next() >= chance) {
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
        const key = fall(s, rng.next() < 0.8 ? 'fail_root' : 'fail_qi');
        X.log(s, events, 'trib_fail', 'log.trib_fail', { n: survived + 1 });
        X.log(s, events, 'break_fail', 'log.' + key);
        return { ok: false, failKey: key, boltsSurvived: survived, target, events };
      }
      X.log(s, events, 'trib_ok', 'log.trib_ok', { n: attempt.bolts });
    }
    s.realm = target; s.minor = 0; s.xiuwei = 0; s.bottleneck = false; s.capped = false;
    s.tolerance = {}; s.toxin = 0;
    if (target === D.REALMS.length - 1) { s.ascended = true; X.log(s, events, 'ascend', 'log.ascend'); }
    else X.log(s, events, 'breakthrough', 'log.break_ok', { realm: target });
    return { ok: true, boltsSurvived: survived, target, events };
  };
})();
