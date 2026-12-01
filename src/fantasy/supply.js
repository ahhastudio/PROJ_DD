'use strict';
// 원정 보급함(방치 보상) · 긴급 보급. DOM 없음. mods는 트레이너 훅.
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  const CAP = 12 * 3600;   // 보급함 상한(초)
  // 초당 비율 — 봇으로 맞춤(2026-12-01). best 스테이지 번호 기준.
  //   다이아(dia): 하루 3천~5천 → 접속마다 10회 모집 한 번쯤. 밤새 쌓인 보급함이 벽을 넘게 해 주는 몫.
  Fan.SUPPLY = { cap: CAP, gold: 0.5, goldPer: 0.12, xp: 0.25, xpPer: 0.06, dust: 0.0004, dustPer: 0.00012, gear: 0.00002, gearPer: 0.000006, dia: 0.04, diaPer: 0.00006 };
  Fan.RUSH = { hours: 2, costs: [0, 50, 80, 100] };

  Fan.supplyRate = fan => {
    const i = Math.max(0, FD.stageIndex(fan.best)), S = Fan.SUPPLY;
    return {
      gold: S.gold + S.goldPer * i, xp: S.xp + S.xpPer * i,
      dust: S.dust + S.dustPer * i, gearChance: S.gear + S.gearPer * i, dia: S.dia + S.diaPer * i,
    };
  };

  // 소수점 이월: 키마다 floor로 버리던 나머지를 fan.stats.supplyFrac에 쌓아 다음 수령에 더한다(자주 받아도 손해가 없게)
  const KEYS = ['gold', 'xp', 'dust', 'dia', 'gear'];
  const calc = (fan, sec, mods) => {
    const r = Fan.supplyRate(fan), m = mods.mul('idle'), fr = (fan.stats && fan.stats.supplyFrac) || {};
    const raw = { gold: sec * r.gold * m * mods.mul('gold'), xp: sec * r.xp * m * mods.mul('xp'), dust: sec * r.dust * m, dia: sec * r.dia * m, gear: sec * r.gearChance * m };
    const p = { sec }, rem = {};
    for (const k of KEYS) {
      const t = raw[k] + (Number.isFinite(fr[k]) && fr[k] > 0 ? fr[k] : 0), n = Math.floor(t + 1e-9);
      p[k] = n; rem[k] = Math.max(0, t - n);
    }
    Object.defineProperty(p, 'rem', { value: rem, enumerable: false });   // 받을 때만 저장
    return p;
  };
  const keepFrac = (fan, p) => { fan.stats.supplyFrac = Object.assign({}, p.rem); };

  Fan.supplyPending = (fan, now, mods = Fan.NO_MODS) => {
    let sec = fan.supplyAt > 0 ? Math.floor((now - fan.supplyAt) / 1000) : 0;
    if (!(sec > 0)) sec = 0;              // 시계가 거꾸로 가면 0
    if (!mods.flag('idleUncap')) sec = Math.min(sec, CAP);
    return calc(fan, sec, mods);
  };

  const pay = (fan, p) => {
    fan.cur.gold += p.gold; fan.cur.xp += p.xp; fan.cur.dust += p.dust; fan.cur.dia += p.dia;
    if (p.gear > 0) {
      if (Fan.rollGear) Fan.rollGear(fan, p.gear);      // Task 7 훅
      else fan.stats.gearPending = (fan.stats.gearPending || 0) + p.gear;
    }
  };

  Fan.claimSupply = (fan, now, mods = Fan.NO_MODS) => {
    const p = Fan.supplyPending(fan, now, mods);
    pay(fan, p);
    keepFrac(fan, p);
    fan.supplyAt = now;
    return p;
  };

  // 긴급 보급: 보급 2시간치를 바로 받는다. 하루 무료 1회 + 유료 3회(50 · 80 · 100 다이아)가 끝. 다 쓰면 rushCost는 null
  Fan.rushCost = (fan, now) => { if (now != null) Fan.rollDay(fan, now); const c = Fan.RUSH.costs, n = fan.daily.rush || 0; return n < c.length ? c[n] : null; };
  Fan.rush = (fan, now, mods = Fan.NO_MODS) => {
    Fan.rollDay(fan, now);
    if (!fan.unlocked.rush) return { ok: false, cost: 0, locked: true };
    const cost = Fan.rushCost(fan, now);
    if (cost == null) return { ok: false, cost: null, exhausted: true };
    if (fan.cur.dia < cost) return { ok: false, cost };
    fan.cur.dia -= cost;
    fan.daily.rush = (fan.daily.rush || 0) + 1;
    const p = calc(fan, Fan.RUSH.hours * 3600, mods);
    p.dia = 0; p.rem.dia = (fan.stats.supplyFrac && fan.stats.supplyFrac.dia) || 0;   // 긴급 보급은 다이아를 주지 않는다(다이아로 사서 다이아가 나오면 끝없이 돌린다)
    pay(fan, p);
    keepFrac(fan, p);
    return { ok: true, cost, gain: p };
  };
})();
