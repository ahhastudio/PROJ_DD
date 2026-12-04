'use strict';
// 원정 보급함(방치 보상) · 긴급 보급. DOM 없음. mods는 트레이너 훅.
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  const CAP = 16 * 3600;   // 보급함 상한(초) — 밤새 닫아 둬도 넘치지 않게 16시간
  // 초당 비율 — 봇으로 맞춤(2026-12-01). best 스테이지 번호 기준.
  //   다이아(dia): 하루 3천~5천 → 접속마다 10회 모집 한 번쯤. 밤새 쌓인 보급함이 벽을 넘게 해 주는 몫.
  Fan.SUPPLY = { cap: CAP, gold: 0.5, goldPer: 0.12, xp: 0.25, xpPer: 0.06, dust: 0.0004, dustPer: 0.00012, gear: 0.0003, gearPer: 0.000006, dia: 0.04, diaPer: 0.00006 };
  Fan.RUSH = { hours: 3, costs: [0, 60, 120] };

  // 스테이지 순번 i의 초당 단가
  Fan.supplyRateAt = i => {
    const S = Fan.SUPPLY;
    i = Math.max(0, i);
    return {
      gold: S.gold + S.goldPer * i, xp: S.xp + S.xpPer * i,
      dust: S.dust + S.dustPer * i, gearChance: S.gear + S.gearPer * i, dia: S.dia + S.diaPer * i,
    };
  };
  Fan.supplyRate = fan => Fan.supplyRateAt(FD.stageIndex(fan.best));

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
    if (!mods.flag('idleUncap')) sec = Math.min(sec, CAP + Fan.vipPerks(fan, mods).supplyH * 3600);   // VIP 혜택: 상한 +시간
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
    if (Fan.count) Fan.count(fan, 'claimSupply', 1, now);
    if (Fan.actGold) Fan.actGold(fan, 'goldEarn', p, now);
    return p;
  };

  // 긴급 보급: 보급 3시간치를 바로 받는다. 하루 무료 1회 + 유료 2회(60 · 120 다이아)가 끝. 다 쓰면 rushCost는 null
  // VIP 혜택: 유료 회수 +rushExtra(마지막 값 가격 그대로)
  Fan.rushCost = (fan, now, mods) => { if (now != null) Fan.rollDay(fan, now); const c = Fan.RUSH.costs.concat(Array(Fan.vipPerks(fan, mods).rushExtra).fill(Fan.RUSH.costs[Fan.RUSH.costs.length - 1])), n = fan.daily.rush || 0; return n < c.length ? c[n] : null; };
  Fan.rush = (fan, now, mods = Fan.NO_MODS) => {
    Fan.rollDay(fan, now);
    if (!fan.unlocked.rush) return { ok: false, cost: 0, locked: true };
    const cost = Fan.rushCost(fan, now, mods);
    if (cost == null) return { ok: false, cost: null, exhausted: true };
    if (fan.cur.dia < cost) return { ok: false, cost };
    fan.cur.dia -= cost;
    fan.daily.rush = (fan.daily.rush || 0) + 1;
    if (Fan.count) Fan.count(fan, 'rush', 1, now);
    const p = calc(fan, Fan.RUSH.hours * 3600, mods);
    p.dia = 0; p.rem.dia = (fan.stats.supplyFrac && fan.stats.supplyFrac.dia) || 0;   // 긴급 보급은 다이아를 주지 않는다(다이아로 사서 다이아가 나오면 끝없이 돌린다)
    pay(fan, p);
    keepFrac(fan, p);
    return { ok: true, cost, gain: p };
  };

  // ── 반복 클리어(이미 깬 스테이지를 다시 이김) 보상 ──
  // 그 전투에 실제로 걸린 시간(초, 속도 ×2여도 실제 시각) × mul = 보상 초(최대 sec). 보상 초만큼의 그 스테이지 보급 단가로
  // 골드 · 경험치 · 가루 · 장비 확률을 준다 → 전투가 빨리 끝나도 초당 수입은 보급 단가 × mul을 넘지 않는다.
  // 다이아 · 전단 · 증표는 없다(첫 클리어 · 보급함 몫).
  //   mul — 봇으로 맞춤(2026-12-02): 하루 3회 접속이면 1일째 골드가 보급함만일 때의 약 1.4배, 엔딩 중앙 11일. 6 위로는 120초 상한이 먼저 걸린다.
  //   retryEvery — 물러난 뒤 이만큼 모으면 앞(안 깬 곳)에 자동으로 다시 도전(fan.auto.retryEvery)
  Fan.FARM = { mul: 6, sec: 120, retryEvery: 10 };
  // fightSec을 빼면 상한(sec)만큼
  Fan.farmReward = (fan, id, fightSec = Infinity) => {
    const i = FD.stageIndex(id);
    if (i < 0 || i > FD.stageIndex(fan.best)) return null;
    const r = Fan.supplyRateAt(i), n = Math.min(Fan.FARM.sec, Fan.FARM.mul * Math.max(0, fightSec));
    return { gold: r.gold * n, xp: r.xp * n, dust: r.dust * n, gear: Math.min(1, r.gearChance * n), sec: n };
  };
  // 반복 보상을 준다. 소수점은 fan.stats.farmFrac에 이월(보급함과 같은 방식). 장비는 fan.rs로 굴린다
  const FARM_KEYS = ['gold', 'xp', 'dust'];
  Fan.payFarm = (fan, id, mods = Fan.NO_MODS, fightSec) => {
    const r = Fan.farmReward(fan, id, fightSec), p = { gold: 0, xp: 0, dust: 0, gear: 0 };
    if (!r) return p;
    const raw = { gold: r.gold * mods.mul('gold'), xp: r.xp * mods.mul('xp'), dust: r.dust };
    const fr = Object.assign({}, fan.stats.farmFrac || {});
    for (const k of FARM_KEYS) {
      const t = raw[k] + (Number.isFinite(fr[k]) && fr[k] > 0 ? fr[k] : 0), n = Math.floor(t + 1e-9);
      p[k] = n; fr[k] = Math.max(0, t - n);
      fan.cur[k] += n;
    }
    fan.stats.farmFrac = fr;
    const rng = G.rng(fan.rs);
    if (rng.next() < r.gear && Fan.makeGear) { fan.gearInv.push(Fan.makeGear(fan, id, rng)); p.gear = 1; }
    fan.rs = rng.state();
    return p;
  };
})();
