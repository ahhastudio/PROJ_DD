'use strict';
// 동반수 — 팀당 한 마리. 팀 버프(teamMods에 더한다) + 일정 시간마다 작은 기술(전투의 opts.familiar). DOM 없음.
//   buff = { 효과 키(G.Fan.EFF_KEYS): [1레벨 값, 레벨당 더하기] }, kit = 시전 부품(parseKit 문자열, 한 덩이),
//   every = [1레벨 간격(초), 레벨당 줄어듦], atk = [팀 평균 공격력 배율, 레벨당 더하기].
//   간격 = max(everyMin, 12 − 0.11 × (lv − 1)). 전술 시험(puzzle)은 setupSpecs를 안 지나므로 쓰지 않는다.
// 상태: fan.familiar = { own: {id: lv}, active: id|null, picked: bool }
//   처음 한 마리는 familiarPick(공짜, 한 번). 나머지는 사냥 상점 「알」 → Fan.familiarGrant(fan)(시드로 못 가진 것 하나, fan.rs 안 씀).
G.Fan = G.Fan || {};
G.FD = G.FD || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  FD.FAMILIARS = [
    { id: 'ember_kit', buff: { atk: [0.01, 0.0003] }, kit: 'burn@foes*0.3/5', every: [12, 0.11], atk: [0.25, 0.005] },
    { id: 'moss_shell', buff: { hp: [0.015, 0.0004] }, kit: 'shield@ally_weak*0.4/6', every: [12, 0.11], atk: [0.25, 0.005] },
    { id: 'dew_sprite', buff: { healIn: [0.02, 0.0005] }, kit: 'heal@allies*0.4', every: [12, 0.11], atk: [0.25, 0.005] },
    { id: 'gale_owl', buff: { spd: [0.0075, 0.0002] }, kit: 'dmg@rand*0.8 energy_up@allies*60', every: [12, 0.11], atk: [0.25, 0.005] },
  ];
  FD.FAMILIAR = {};
  for (const d of FD.FAMILIARS) { FD.FAMILIAR[d.id] = d; d.parts = FD.parseKit(d.kit)[0].parts; }
  FD.addTextKeys(FD.FAMILIARS.map(d => 'fan.fm.' + d.id));

  Fan.FAMILIAR = { maxLv: 60, feed: lv => 5 + lv, everyMin: 6 };

  Fan.newFamiliar = () => ({ own: {}, active: null, picked: false });
  const st = fan => fan.familiar || (fan.familiar = Fan.newFamiliar());
  const lvOf = (fan, id) => { const l = st(fan).own[id]; return Number.isInteger(l) ? l : 0; };
  const lin = (pair, lv) => pair[0] + pair[1] * (lv - 1);

  Fan.familiarLv = lvOf;
  Fan.familiarEvery = lv => Math.max(Fan.FAMILIAR.everyMin, 12 - 0.11 * (lv - 1));
  Fan.familiarCost = (lv, mods) => {
    const m = mods && mods.mul ? mods.mul('feedCost') : 1;
    return Math.max(1, Math.round(Fan.FAMILIAR.feed(lv) * (m > 0 ? m : 1)));
  };

  // 해금 때 4종 중 하나를 공짜로(한 번)
  Fan.familiarPick = (fan, id) => {
    const s = st(fan);
    if (!fan.unlocked || !fan.unlocked.familiar || s.picked || !FD.FAMILIAR[id]) return false;
    s.picked = true; s.own[id] = 1;
    if (!s.active) s.active = id;
    return true;
  };
  // 알: 못 가진 동반수 하나를 시드로 굴려 얻는다(사냥 상점 · Task 9가 부른다). 다 가졌으면 null. fan.rs는 쓰지 않는다.
  Fan.familiarGrant = (fan, id) => {
    const s = st(fan);
    let pool = FD.FAMILIARS.filter(d => !s.own[d.id]);
    if (!pool.length) return null;
    if (id) { if (!FD.FAMILIAR[id] || s.own[id]) return null; }
    else id = pool[Math.min(pool.length - 1, Math.floor(Fan.charmRng(Fan.charmSeed(fan, 'familiar', Object.keys(s.own).length))() * pool.length))].id;
    s.own[id] = 1;
    if (!s.active) s.active = id;
    return id;
  };
  // 팀당 한 마리(null = 쉬게)
  Fan.familiarSet = (fan, id) => {
    const s = st(fan);
    if (id === null) { s.active = null; return true; }
    if (!lvOf(fan, id)) return false;
    s.active = id;
    return true;
  };
  // 먹이(treat)로 한 레벨. mods는 feedCost(mul)만 읽는다
  Fan.familiarFeed = (fan, mods, id) => {
    const s = st(fan);
    id = id || s.active;
    const lv = lvOf(fan, id);
    if (!lv || lv >= Fan.FAMILIAR.maxLv) return false;
    const cost = Fan.familiarCost(lv, mods);
    if (!(fan.cur.treat >= cost)) return false;
    fan.cur.treat -= cost;
    s.own[id] = lv + 1;
    if (Fan.act) Fan.act(fan, 'feed', 1);
    return true;
  };

  const active = fan => { const s = fan && fan.familiar, id = s && s.active, lv = id && lvOf(fan, id); return lv ? { d: FD.FAMILIAR[id], lv } : null; };
  // 동반수 id의 레벨 lv 팀 버프 { 효과 키: 값 } (모르는 id면 null) — 규칙과 화면이 함께 쓴다
  Fan.familiarBuffAt = (id, lv) => {
    const d = FD.FAMILIAR[id];
    if (!d) return null;
    const out = {};
    for (const k in d.buff) out[k] = lin(d.buff[k], Math.max(1, lv));
    return out;
  };
  // 활동 중 동반수의 팀 버프 { 효과 키: 값 } (없으면 null) — teamMods가 더한다
  Fan.familiarBuff = fan => {
    const a = active(fan);
    return a ? Fan.familiarBuffAt(a.d.id, a.lv) : null;
  };
  // 전투 opts.familiar (없으면 null). atk = 진형 평균 공격력 × 배율(절대값)
  Fan.familiarOpts = (fan, team) => {
    const a = active(fan);
    if (!a) return null;
    let sum = 0, n = 0;
    for (const id of team || []) if (id && fan.heroes[id]) { sum += Fan.stats(fan, id).atk; n++; }
    return { id: a.d.id, parts: a.d.parts, every: Fan.familiarEvery(a.lv), atk: n ? (sum / n) * lin(a.d.atk, a.lv) : 0 };
  };
})();
