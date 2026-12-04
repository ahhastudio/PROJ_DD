'use strict';
// 판타지 업적(fan.ach.*) — 수선 업적(G.Ach)과 따로. 누적 카운터(fan.total) · 진행도 기준, 보상은 다이아 한 번. DOM 없음.
G.Fan = G.Fan || {};
(() => {
  const Fan = G.Fan;

  // 진행도 읽기: kind → fan에서 지금 값
  const total = k => fan => (fan.total && fan.total[k]) || 0;
  Fan.ACH_KIND = {
    chapter: fan => Fan.chapterOf(fan),
    spire: fan => (fan.spire && fan.spire.main) || 0,
    faction: fan => (fan.spire ? Fan.spireKinds().filter(k => k !== 'main').reduce((s, k) => s + (fan.spire[k] || 0), 0) : 0),
    heroes: fan => Object.keys(fan.heroes).length,
    bond: fan => ((fan.bond && fan.bond.slots) || []).filter(s => s && s.id != null).length,
    awaken: total('awaken'), recruit: total('recruit'), farm: total('farm'), win: total('win'),
    star: total('starRise'), quest: total('quest'), checkin: total('checkin'), level: total('levelUp'),
  };

  // 32개 — 시작값(Task 9에서 맞춤). 이름은 fan.ach.<id>, 설명은 fan.achd.<kind>({n})
  const A = (id, kind, need, dia) => ({ id, kind, need, dia });
  Fan.FAN_ACH = [
    A('ch2', 'chapter', 2, 50), A('ch5', 'chapter', 5, 100), A('ch10', 'chapter', 10, 200), A('ch15', 'chapter', 15, 300), A('ch20', 'chapter', 20, 500),
    A('spire1', 'spire', 10, 50), A('spire2', 'spire', 50, 100), A('spire3', 'spire', 100, 200), A('spire4', 'spire', 200, 300), A('spire5', 'spire', 250, 500),
    A('faction1', 'faction', 20, 100), A('faction2', 'faction', 200, 300),
    A('heroes1', 'heroes', 10, 50), A('heroes2', 'heroes', 25, 100), A('heroes3', 'heroes', 40, 200), A('heroes4', 'heroes', 60, 500),
    A('awaken1', 'awaken', 5, 50), A('awaken2', 'awaken', 25, 150), A('awaken3', 'awaken', 100, 300),
    A('recruit1', 'recruit', 10, 50), A('recruit2', 'recruit', 100, 150), A('recruit3', 'recruit', 500, 300),
    A('farm1', 'farm', 100, 50), A('farm2', 'farm', 1000, 150), A('farm3', 'farm', 10000, 300),
    A('star1', 'star', 10, 50), A('star2', 'star', 50, 150),
    A('bond1', 'bond', 1, 50), A('bond2', 'bond', 5, 100), A('bond3', 'bond', 9, 300),
    A('quest1', 'quest', 10, 50), A('quest2', 'quest', 100, 200),
    A('checkin1', 'checkin', 7, 50), A('checkin2', 'checkin', 30, 200),
  ];
  const BY = {};
  for (const a of Fan.FAN_ACH) BY[a.id] = a;

  const done = fan => { if (!fan.achDone || typeof fan.achDone !== 'object') fan.achDone = {}; return fan.achDone; };
  const view = (fan, a) => {
    const have = Fan.ACH_KIND[a.kind](fan);
    return { id: a.id, kind: a.kind, have: Math.min(have, a.need), need: a.need, done: have >= a.need, claimed: !!done(fan)[a.id], dia: a.dia };
  };
  Fan.achList = fan => Fan.FAN_ACH.map(a => view(fan, a));
  Fan.achClaimable = fan => Fan.achList(fan).filter(a => a.done && !a.claimed).length;
  // 다 이룬 업적의 다이아를 받는다. 한 번만
  Fan.achClaim = (fan, id) => {
    const a = BY[id];
    if (!a) return null;
    const v = view(fan, a);
    if (!v.done || v.claimed) return null;
    done(fan)[id] = true;
    fan.cur.dia += a.dia;
    return { id, dia: a.dia };
  };
  // 다 이룬 업적을 모두 받는다 → { count, dia(합) }
  Fan.achClaimAll = fan => {
    let count = 0, dia = 0;
    for (const a of Fan.FAN_ACH) { const r = Fan.achClaim(fan, a.id); if (r) { count++; dia += r.dia; } }
    return { count, dia };
  };
})();
