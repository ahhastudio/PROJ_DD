'use strict';
// 부적 — 영웅마다 한 칸, 자기(self) 또는 팀(team) 효과, 레벨 1~10. DOM 없음.
//   eff = { 효과 키(G.Fan.EFF_KEYS): [1레벨 값, 레벨당 더하기] }. 레벨 L의 값 = 첫 값 + 더하기 × (L − 1).
//   self: 능력치 비율(atk · hp · def · spd · crit)은 statsAt이 곱해 전투력에도 보이고, 특수(energy · shield · steal · healIn)는 heroMod가 spec.mod로 넣는다.
//   team: 진형에 든 영웅이 낀 것만, 같은 부적 id는 가장 높은 레벨 하나만, 다른 id끼리는 더해 allyMod로 간다(teamMods).
// 상태: fan.charms = { inv: [{uid, id, lv}], next, worn: {영웅 id: uid} }
G.Fan = G.Fan || {};
G.FD = G.FD || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  FD.CHARMS = [
    { id: 'ember_locket', scope: 'self', eff: { atk: [0.025, 0.01] } },
    { id: 'oak_band', scope: 'self', eff: { hp: [0.03, 0.0125] } },
    { id: 'iron_thimble', scope: 'self', eff: { def: [0.04, 0.015] } },
    { id: 'gale_feather', scope: 'self', eff: { spd: [0.015, 0.005] } },
    { id: 'lucky_knuckle', scope: 'self', eff: { crit: [0.015, 0.005] } },
    { id: 'quill_charm', scope: 'self', eff: { energy: [50, 20] } },
    { id: 'veil_pin', scope: 'self', eff: { shield: [0.03, 0.01] } },
    { id: 'leech_fang', scope: 'self', eff: { steal: [0.015, 0.005] } },
    { id: 'mender_leaf', scope: 'self', eff: { healIn: [0.04, 0.015] } },
    { id: 'war_drum', scope: 'team', eff: { atk: [0.015, 0.005] } },
    { id: 'stone_heart', scope: 'team', eff: { def: [0.02, 0.0075] } },
    { id: 'tide_bell', scope: 'team', eff: { hp: [0.02, 0.0075] } },
  ];
  FD.CHARM = {};
  for (const c of FD.CHARMS) FD.CHARM[c.id] = c;
  FD.addTextKeys(FD.CHARMS.map(c => 'fan.cm.' + c.id));
  FD.addTextKeys(['fan.cm.self', 'fan.cm.team', 'fan.cm.teamHint'].concat(['atk', 'hp', 'def', 'spd', 'crit', 'energy', 'shield', 'steal', 'healIn'].map(k => 'fan.cm.eff.' + k)));

  Fan.CHARM = { bag: 60, maxLv: 10, bagFullCoin: 30, upGold: 2000, upCoin: 10 };

  Fan.newCharms = () => ({ inv: [], next: 1, worn: {} });
  const st = fan => fan.charms || (fan.charms = Fan.newCharms());
  const find = (fan, uid) => st(fan).inv.find(c => c.uid === uid) || null;
  const valueAt = (def, key, lv) => def.eff[key][0] + def.eff[key][1] * (lv - 1);
  // 부적 id의 레벨 lv 효과 { 효과 키: 값 } (모르는 id면 null) — 규칙과 화면이 함께 쓴다
  Fan.charmEffAt = (id, lv) => {
    const d = FD.CHARM[id];
    if (!d) return null;
    const out = {};
    for (const k in d.eff) out[k] = valueAt(d, k, lv);
    return out;
  };

  Fan.charmFind = find;
  // 굴림 시드: fan.seed + 열쇠 조각들(fan.rs는 쓰지 않는다)
  Fan.charmSeed = (fan, ...parts) => {
    let h = 2166136261;
    const s = parts.join('|');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (Math.imul(fan.seed | 0, 2654435761) ^ h) >>> 0;
  };
  // 부적 굴림 도우미(시드 → 0~1 난수열)
  Fan.charmRng = seed => {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };

  // 부적을 얻는다(1레벨). id가 없으면 시드로 굴린다(fan.rs는 쓰지 않는다). 가방이 차면 탐사 주화로 대신하고 null.
  Fan.charmGain = (fan, id, rng) => {
    const c = st(fan);
    if (c.inv.length >= Fan.CHARM.bag) { fan.cur.coin = (fan.cur.coin || 0) + Fan.CHARM.bagFullCoin; return null; }
    if (!FD.CHARM[id]) {
      const r = rng || Fan.charmRng((Math.imul(fan.seed | 0, 2654435761) ^ Math.imul(c.next, 40503)) >>> 0);
      id = FD.CHARMS[Math.min(FD.CHARMS.length - 1, Math.floor(r() * FD.CHARMS.length))].id;
    }
    const uid = c.next++;
    c.inv.push({ uid, id, lv: 1 });
    return uid;
  };

  Fan.charmEquip = (fan, heroId, uid) => {
    if (!fan.unlocked || !fan.unlocked.charm || !fan.heroes[heroId] || !find(fan, uid)) return false;
    const w = st(fan).worn;
    for (const h in w) if (w[h] === uid) delete w[h];
    w[heroId] = uid;
    return true;
  };
  Fan.charmUnequip = (fan, heroId) => { delete st(fan).worn[heroId]; };
  Fan.charmOf = (fan, heroId) => { const u = st(fan).worn[heroId]; return u == null ? null : find(fan, u); };

  Fan.charmUpCost = lv => ({ gold: Fan.CHARM.upGold * lv, coin: Fan.CHARM.upCoin * lv });
  // 비용 배율은 없다 → mods는 받기만 한다
  Fan.charmUp = (fan, uid, mods) => {
    const c = find(fan, uid);
    if (!c || c.lv >= Fan.CHARM.maxLv) return false;
    const cost = Fan.charmUpCost(c.lv);
    if (!(fan.cur.gold >= cost.gold) || !(fan.cur.coin >= cost.coin)) return false;
    fan.cur.gold -= cost.gold; fan.cur.coin -= cost.coin;
    c.lv++;
    if (Fan.actGold) Fan.actGold(fan, 'goldSpend', cost);
    return true;
  };

  // 그 영웅의 자기 부적 { 효과 키: 값 } (없거나 팀 부적이면 null)
  const selfEff = (fan, heroId) => {
    const c = Fan.charmOf(fan, heroId), d = c && FD.CHARM[c.id];
    if (!d || d.scope !== 'self') return null;
    return Fan.charmEffAt(c.id, c.lv);
  };

  // statsAt이 부른다: 자기 부적의 능력치 비율(atk · hp · def · spd 곱, crit 더하기)
  Fan.charmStats = (fan, heroId, s) => {
    const e = selfEff(fan, heroId);
    if (!e) return s;
    for (const k of ['atk', 'hp', 'def', 'spd']) if (e[k]) s[k] = Math.round(s[k] * (1 + e[k]));
    if (e.crit) s.crit += e.crit;
    return s;
  };

  // 전투 spec.mod: 자기 부적의 특수 효과. 없으면 null. (애장 무기 단계 효과는 ks로 합친다 — 둘 다 없으면 null)
  Fan.heroMod = (fan, heroId) => {
    const e = selfEff(fan, heroId), ks = Fan.keepsakeBattle ? Fan.keepsakeBattle(fan, heroId) : null;
    const sp = {};
    if (e) for (const k of ['energy', 'shield', 'steal', 'healIn']) if (e[k]) sp[k] = e[k];
    const m = Object.keys(sp).length ? Fan.sumEff([sp]) : null;
    if (!ks) return m;
    return Object.assign({}, m, { ks });
  };

  // 팀 효과 조각: { faction: 진영 보너스(전투가 따로 더함), charm: 팀 부적 합, familiar: 동반수 버프 } — 모두 sumEff 꼴
  //   팀 부적은 같은 id면 가장 높은 레벨 하나만, 다른 id끼리는 더한다
  Fan.teamModsParts = (fan, team) => {
    const best = {};
    for (const id of team || []) {
      const c = id ? Fan.charmOf(fan, id) : null, d = c && FD.CHARM[c.id];
      if (d && d.scope === 'team' && (!best[c.id] || c.lv > best[c.id])) best[c.id] = c.lv;
    }
    const facs = (team || []).filter(id => id && FD.HERO[id]).map(id => FD.HERO[id].faction);
    return {
      faction: Fan.sumEff([FD.teamBonus(facs)]),
      charm: Fan.sumEff(Object.keys(best).map(cid => Fan.charmEffAt(cid, best[cid]))),
      familiar: Fan.sumEff([Fan.familiarBuff ? Fan.familiarBuff(fan) : null]),
    };
  };
  // 진형의 allyMod = 팀 부적 + 동반수 버프(진영 보너스는 전투가 따로 더한다)
  Fan.teamMods = (fan, team) => { const p = Fan.teamModsParts(fan, team); return Fan.sumEff([p.charm, p.familiar]); };
})();
