'use strict';
// 판타지 장비 — 드롭 · 장착(유형 전용) · 별 · 진영 각인 · 자동 장착 · 분해. DOM 없음.
// 난수는 넘겨받은 rng만 쓴다(rollGear는 rng가 없으면 fan.rs에서 이어 만든다).
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan, GR = FD.GEAR;
  const KEYS = ['hp', 'atk', 'def', 'spd'];
  Fan.GEAR_RULE = { setChance: 0.4, dismantleStone: 5 };   // 분해: (품질+1)×5 + 별 투자 강화석의 절반

  // 새 장비 한 점. 위 두 품질만 진영 각인(떠돌이 제외 4진영 중 하나)
  Fan.makeGear = (fan, stageId, rng) => {
    const i = FD.stageIndex(stageId), ch = i < 0 ? 1 : FD.stageList()[i].ch;
    const w = GR.dropWeights(ch);
    const q = rng.weighted(GR.QUALITY.map((_, k) => k), k => w[k]);
    fan.nextUid = (fan.nextUid || 0) + 1;
    const it = {
      uid: fan.nextUid, slot: rng.pick(GR.SLOTS), type: rng.pick(FD.TYPES), q, star: 0,
      faction: GR.QUALITY[q].faction ? rng.pick(FD.BASE_FACTIONS) : null,
      set: null,
    };
    if (rng.next() < Fan.GEAR_RULE.setChance) it.set = rng.pick(GR.SETS).id;
    return it;
  };

  // n점을 best 스테이지(없으면 1-1) 기준으로 쌓는다. 쌓아 둔 대기분(gearPending)도 처음에 변환
  Fan.rollGear = (fan, n, rng) => {
    const r = rng || G.rng(fan.rs);
    const st = FD.stageIndex(fan.best) >= 0 ? fan.best : '1-1';
    const total = n + (fan.stats.gearPending || 0);
    fan.stats.gearPending = 0;
    const out = [];
    for (let k = 0; k < total; k++) { const it = Fan.makeGear(fan, st, r); fan.gearInv.push(it); out.push(it); }
    if (!rng) fan.rs = r.state();
    return out;
  };

  // 한 점의 능력치(정수). heroFaction이 각인과 같으면 ×(1+factionBonus). 떠돌이는 일치하지 않는다
  Fan.itemStats = (it, heroFaction) => {
    const base = GR.SLOT_STAT[it.slot], ts = GR.TYPE_STAT[it.type];
    let m = GR.QUALITY[it.q].mul * (1 + GR.STAR_MUL * it.star);
    if (it.faction && it.faction === heroFaction && heroFaction !== 'wanderer') m *= 1 + GR.factionBonus;
    const out = {};
    for (const k of Object.keys(base)) out[k] = Math.round(base[k] * m * (ts[k] || 1));
    return out;
  };

  // uid → 장비 찾기: 배열마다 Map을 만들어 두고 길이가 바뀌면 다시 만든다(못 찾으면 직접 훑는다)
  const IDX = new WeakMap();
  const find = (fan, uid) => {
    const arr = fan.gearInv;
    let c = IDX.get(arr);
    if (!c || c.n !== arr.length) { c = { n: arr.length, m: new Map(arr.map(x => [x.uid, x])) }; IDX.set(arr, c); }
    const it = c.m.get(uid);
    return it && it.uid === uid ? it : arr.find(x => x.uid === uid);
  };
  // 장비 변경 표시: 유대 기준 캐시(bond.js)가 이 번호를 서명에 쓴다. 바뀌면 유대 칸도 맞춘다
  const REV = new WeakMap();
  Fan.gearRev = fan => REV.get(fan) || 0;
  const touch = fan => { REV.set(fan, Fan.gearRev(fan) + 1); if (Fan.bondSync) Fan.bondSync(fan); };
  const wornBy = (fan, uid) => {
    for (const id in fan.heroes) for (const s in fan.heroes[id].gear) if (fan.heroes[id].gear[s] === uid) return { id, slot: s };
    return null;
  };
  const items = (fan, id) => Object.values(fan.heroes[id].gear).map(u => find(fan, u)).filter(Boolean);

  // 영웅이 낀 장비 합 + 세트 보너스. 세트 비율은 능력치 합에 곱하고, crit은 더하며,
  // energy · guard는 전투가 아직 안 쓰므로 그대로 덧붙인다.
  Fan.gearStats = (fan, id) => {
    const h = fan.heroes[id], tot = { hp: 0, atk: 0, def: 0, spd: 0, crit: 0 };
    if (!h) return tot;
    const fac = FD.HERO[id].faction, list = items(fan, id), cnt = {};
    for (const it of list) {
      const s = Fan.itemStats(it, fac);
      for (const k in s) tot[k] += s[k];
      if (it.set) cnt[it.set] = (cnt[it.set] || 0) + 1;
    }
    // 비율은 세트 보너스 합산 전 합계에 곱한다(보너스끼리 복리 없음)
    const base = Object.assign({}, tot);
    for (const S of GR.SETS) {
      const c = cnt[S.id] || 0, bonus = {};
      for (const b of [c >= 2 ? S.two : null, c >= 4 ? S.four : null]) {
        if (!b) continue;
        for (const k in b) bonus[k] = (bonus[k] || 0) + b[k];
      }
      for (const k in bonus) {
        if (KEYS.includes(k)) tot[k] += base[k] * bonus[k];
        else tot[k] = (tot[k] || 0) + bonus[k];
      }
    }
    for (const k of KEYS) tot[k] = Math.round(tot[k]);
    return tot;
  };

  Fan.equip = (fan, id, uid) => {
    const h = fan.heroes[id], it = find(fan, uid);
    if (!h || !it || FD.HERO[id].type !== it.type) return false;
    const w = wornBy(fan, uid);
    if (w) delete fan.heroes[w.id].gear[w.slot];
    h.gear[it.slot] = uid;
    touch(fan);
    return true;
  };
  Fan.unequip = (fan, id, slot) => {
    const h = fan.heroes[id];
    if (!h || h.gear[slot] == null) return false;
    delete h.gear[slot];
    touch(fan);
    return true;
  };

  Fan.starRise = (fan, uid) => {
    const it = find(fan, uid);
    if (!it || it.star >= GR.MAX_STAR) return false;
    const c = GR.starCost(it.q, it.star + 1);
    if (!c || fan.cur.stone < c.stone || fan.cur.gold < c.gold) return false;
    fan.cur.stone -= c.stone; fan.cur.gold -= c.gold;
    it.star++;
    if (Fan.count) Fan.count(fan, 'starRise');
    if (Fan.actGold) Fan.actGold(fan, 'goldSpend', c);
    touch(fan);
    return true;
  };

  // 장비 점수(자동 장착 · 고르기 창 정렬 공용): 전투력 식과 같은 가중치
  Fan.gearScore = (it, fac) => { const s = Fan.itemStats(it, fac); return (s.hp || 0) / 10 + (s.atk || 0) * 2 + (s.def || 0) * 3 + (s.spd || 0); };
  const score = Fan.gearScore;
  // 칸마다 유형이 맞고 남이 안 낀(또는 이 영웅이 낀) 장비 중 점수가 가장 높은 것
  Fan.autoEquip = (fan, id) => {
    const h = fan.heroes[id];
    if (!h) return;
    const fac = FD.HERO[id].faction, type = FD.HERO[id].type;
    for (const slot of GR.SLOTS) {
      let best = null, bs = -1;
      for (const it of fan.gearInv) {
        if (it.slot !== slot || it.type !== type) continue;
        const w = wornBy(fan, it.uid);
        if (w && w.id !== id) continue;
        const sc = score(it, fac);
        if (sc > bs) { bs = sc; best = it; }
      }
      if (best) h.gear[slot] = best.uid;
    }
    touch(fan);
  };

  // 낀 장비는 건너뛴다. 돌려주는 강화석 = (품질+1)×5 + 투자한 별 강화석의 절반
  Fan.dismantle = (fan, uids) => {
    let stone = 0;
    const gone = new Set();
    for (const uid of uids) {
      const it = find(fan, uid);
      if (!it || gone.has(uid) || wornBy(fan, uid)) continue;
      stone += (it.q + 1) * Fan.GEAR_RULE.dismantleStone;
      for (let s = 1; s <= it.star; s++) stone += Math.floor(GR.starCost(it.q, s).stone / 2);
      gone.add(uid);
    }
    fan.gearInv = fan.gearInv.filter(x => !gone.has(x.uid));
    fan.cur.stone += stone;
    if (Fan.count && gone.size) Fan.count(fan, 'dismantle', gone.size);
    touch(fan);
    return { stone };
  };
})();
