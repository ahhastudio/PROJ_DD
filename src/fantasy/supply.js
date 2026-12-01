'use strict';
// 원정 보급함(방치 보상) · 긴급 보급. DOM 없음. mods는 트레이너 훅.
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  const CAP = 12 * 3600;   // 보급함 상한(초)
  // 초당 비율 — 시작값(봇으로 조정). best 스테이지 번호 기준
  Fan.SUPPLY = { cap: CAP, gold: 0.5, goldPer: 0.12, xp: 0.25, xpPer: 0.06, dust: 0.0004, dustPer: 0.00012, gear: 0.00002, gearPer: 0.000006 };
  Fan.RUSH = { hours: 2, costs: [0, 50, 80, 100] };

  Fan.supplyRate = fan => {
    const i = Math.max(0, FD.stageIndex(fan.best)), S = Fan.SUPPLY;
    return {
      gold: S.gold + S.goldPer * i, xp: S.xp + S.xpPer * i,
      dust: S.dust + S.dustPer * i, gearChance: S.gear + S.gearPer * i,
    };
  };

  const calc = (fan, sec, mods) => {
    const r = Fan.supplyRate(fan), m = mods.mul('idle');
    return {
      sec,
      gold: Math.floor(sec * r.gold * m * mods.mul('gold')),
      xp: Math.floor(sec * r.xp * m * mods.mul('xp')),
      dust: Math.floor(sec * r.dust * m),
      gear: Math.floor(sec * r.gearChance * m),
    };
  };

  Fan.supplyPending = (fan, now, mods = Fan.NO_MODS) => {
    let sec = fan.supplyAt > 0 ? Math.floor((now - fan.supplyAt) / 1000) : 0;
    if (!(sec > 0)) sec = 0;              // 시계가 거꾸로 가면 0
    if (!mods.flag('idleUncap')) sec = Math.min(sec, CAP);
    return calc(fan, sec, mods);
  };

  const pay = (fan, p) => {
    fan.cur.gold += p.gold; fan.cur.xp += p.xp; fan.cur.dust += p.dust;
    if (p.gear > 0) {
      if (Fan.rollGear) Fan.rollGear(fan, p.gear);      // Task 7 훅
      else fan.stats.gearPending = (fan.stats.gearPending || 0) + p.gear;
    }
  };

  Fan.claimSupply = (fan, now, mods = Fan.NO_MODS) => {
    const p = Fan.supplyPending(fan, now, mods);
    pay(fan, p);
    fan.supplyAt = now;
    return p;
  };

  // 긴급 보급: 보급 2시간치를 바로 받는다. 하루 무료 1회, 이후 50 · 80 · 100 다이아
  Fan.rushCost = (fan, now) => { if (now != null) Fan.rollDay(fan, now); const c = Fan.RUSH.costs, n = fan.daily.rush || 0; return c[Math.min(n, c.length - 1)]; };
  Fan.rush = (fan, now, mods = Fan.NO_MODS) => {
    Fan.rollDay(fan, now);
    if (!fan.unlocked.rush) return { ok: false, cost: 0, locked: true };
    const cost = Fan.rushCost(fan, now);
    if (fan.cur.dia < cost) return { ok: false, cost };
    fan.cur.dia -= cost;
    fan.daily.rush = (fan.daily.rush || 0) + 1;
    const p = calc(fan, Fan.RUSH.hours * 3600, mods);
    pay(fan, p);
    return { ok: true, cost, gain: p };
  };
})();
