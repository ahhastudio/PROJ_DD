'use strict';
// 모드 상점 — 탐사(주화) · 사냥(전리품) · 결투(메달) 세 칸. 모드 화폐는 자기 상점에서만 쓴다. DOM 없음.
//   칸마다 주간 한도(월요일 0시에 초기화, 글자 비교 → 앞으로만). 다이아를 주는 칸은 없다.
//   굴림(장비 · 부적 · 알)은 fan.seed + 주 열쇠 + 칸 + 산 횟수에서 시드한다(fan.rs는 쓰지 않는다).
// 칸 = { id, give:{재화}|{charm:1}|{egg:1}|{gear:1}, price, week }
// 상태: fan.modeShop = { week, bought:{'delve.ess1': n} }
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  const c = (id, n, price, week) => ({ id, give: { [id]: n }, price, week });
  Fan.MODE_SHOP = {
    delve: { cur: 'coin', items: [c('ess1', 5, 150, 4), c('ess2', 5, 250, 3), c('ess3', 5, 400, 2), { id: 'charm', give: { charm: 1 }, price: 300, week: 2 }, c('badge', 1, 200, 2), c('dust', 50, 100, 5)] },
    hunt: { cur: 'trophy', items: [c('treat', 20, 100, 10), { id: 'egg', give: { egg: 1 }, price: 1200, week: 1 }, c('stone', 100, 80, 5), c('ess1', 5, 200, 2)] },
    duel: { cur: 'medal', items: [c('flyer', 1, 400, 2), { id: 'gear', give: { gear: 1 }, price: 150, week: 3 }, c('treat', 20, 120, 5), c('ess2', 5, 300, 2)] },
  };
  const KEYS = new Set();
  for (const m in Fan.MODE_SHOP) for (const it of Fan.MODE_SHOP[m].items) KEYS.add(m + '.' + it.id);
  Fan.modeShopKeys = () => [...KEYS];
  Fan.modeShopLimit = key => { const [m, id] = key.split('.'), it = Fan.MODE_SHOP[m] && Fan.MODE_SHOP[m].items.find(x => x.id === id); return it ? it.week : 0; };
  FD.addTextKeys(['fan.ms.title', 'fan.ms.left', 'fan.ms.egg', 'fan.ms.buy', 'fan.ms.locked']);
  FD.addTextKeys(Object.keys(Fan.MODE_SHOP).map(m => 'fan.ms.' + m));
  FD.addTextKeys([...new Set(Object.values(Fan.MODE_SHOP).flatMap(s => s.items.map(i => 'fan.ms.item.' + i.id)))]);

  Fan.newModeShop = () => ({ week: '', bought: {} });
  const ensure = fan => { if (!fan.modeShop || typeof fan.modeShop !== 'object') fan.modeShop = Fan.newModeShop(); return fan.modeShop; };
  // 주가 앞으로 바뀌었으면 한도를 비운다(시계가 뒤로 가면 그대로)
  const roll = (fan, now) => {
    const s = ensure(fan), wk = Fan.weekKey(now);
    if (typeof s.week !== 'string' || wk > s.week) { s.week = wk; s.bought = {}; }
    if (!s.bought || typeof s.bought !== 'object') s.bought = {};
    return s;
  };
  const eggOk = fan => !!Fan.familiarGrant && FD.FAMILIARS.some(d => !(fan.familiar && fan.familiar.own[d.id]));

  const charmOk = fan => !(fan.charms && fan.charms.inv.length >= Fan.CHARM.bag);

  Fan.modeShopList = (fan, mode, now = Date.now()) => {
    const S = Fan.MODE_SHOP[mode];
    if (!S) return [];
    const s = roll(fan, now);
    return S.items.map(it => {
      const n = s.bought[mode + '.' + it.id] || 0;
      return { id: it.id, give: Object.assign({}, it.give), price: it.price, cur: S.cur, week: it.week, left: Math.max(0, it.week - n), avail: it.give.egg ? eggOk(fan) : it.give.charm ? charmOk(fan) : true };
    });
  };

  Fan.modeShopBuy = (fan, mode, id, now = Date.now()) => {
    const S = Fan.MODE_SHOP[mode], it = S && S.items.find(x => x.id === id);
    if (!it || !fan.unlocked || !fan.unlocked[mode]) return false;
    const s = roll(fan, now), key = mode + '.' + id, n = s.bought[key] || 0;
    if (n >= it.week || !((fan.cur[S.cur] || 0) >= it.price)) return false;
    if (it.give.egg && !eggOk(fan)) return false;   // 다 가졌으면 코인을 받지 않는다
    if (it.give.charm && !charmOk(fan)) return false;   // 가방이 꽉 차면 코인을 받지 않는다
    fan.cur[S.cur] -= it.price;
    s.bought[key] = n + 1;
    if (it.give.charm) Fan.charmGain(fan);
    else if (it.give.egg) Fan.familiarGrant(fan);
    else if (it.give.gear) {
      const rng = G.rng(Fan.charmSeed(fan, 'modeShop', s.week, key, n));
      const st = FD.stageIndex(fan.best) >= 0 ? fan.best : '1-1';
      fan.gearInv.push(Fan.makeGear(fan, st, rng));
    } else Fan.payRewards(fan, it.give, now);
    if (Fan.count) Fan.count(fan, 'shopBuy', 1, now);
    return true;
  };
})();
