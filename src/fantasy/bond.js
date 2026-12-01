'use strict';
// 유대(레벨 공유) — 실제 레벨 상위 5명(기준)이 정하는 레벨을 유대 칸의 영웅이 따른다. DOM 없음.
//   기준 레벨 = 기준 5명 중 최저 실제 레벨(5명이 안 되면 0).
//   칸의 영웅 레벨 = max(실제 레벨, min(기준 레벨, 자기 단계 상한)). 칸의 영웅은 레벨업이 막힌다(각성은 된다).
//   칸에서 빼면 그 칸은 24시간 쿨타임(다이아로 건너뜀). 칸의 영웅이 기준 5명에 들면 칸이 비고 쿨타임은 없다.
// 상태: fan.bond = { slots: [{ id: 영웅|null, cdUntil: ms }] } — 칸은 처음 쓸 때 bondSlots 수만큼 늘린다.
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  // 상수: 처음 5칸, 장 진행으로 +1(8 · 12 · 16 · 20장 도달)
  Fan.BOND = { anchors: 5, slots0: 5, moreAt: [8, 12, 16, 20], cooldown: 86400000, skipDia: 100 };
  Fan.newBond = () => ({ slots: [] });

  const slotsOf = fan => (fan.bond && Array.isArray(fan.bond.slots) ? fan.bond.slots : []);
  const inSlot = (fan, id) => slotsOf(fan).some(s => s && s.id === id);

  // 실제 레벨 기준 전투력(같은 레벨 순위용 — levelOf를 거치지 않아 순환이 없다)
  const realPower = (fan, id) => FD.powerOf(Fan.statsAt(fan, id, fan.heroes[id].lv));
  Fan.bondAnchorsFresh = fan => {
    const ids = Object.keys(fan.heroes).filter(id => FD.HERO[id]);
    const pw = {};
    for (const id of ids) pw[id] = realPower(fan, id);
    ids.sort((a, b) => fan.heroes[b].lv - fan.heroes[a].lv || pw[b] - pw[a] || (a < b ? -1 : 1));
    return ids.slice(0, Fan.BOND.anchors);
  };
  // 캐시: 정렬 비교 · 매 그리기에서 불리므로 값싼 서명(영웅 레벨 · 단계 · 낀 장비 + 장비 변경 번호)이 같으면 재사용
  const CACHE = new WeakMap();
  const sigOf = fan => {
    let s = String(Fan.gearRev ? Fan.gearRev(fan) : 0);
    for (const id in fan.heroes) { const h = fan.heroes[id]; s += '|' + id + ':' + h.lv + ':' + h.tier; for (const k in h.gear) s += ',' + h.gear[k]; s += '~' + ((fan.keepsake && fan.keepsake[id]) || 0); }
    return s;
  };
  Fan.bondAnchors = fan => {
    const sig = sigOf(fan), c = CACHE.get(fan);
    if (c && c.sig === sig) return c.anchors.slice();
    const anchors = Fan.bondAnchorsFresh(fan);
    CACHE.set(fan, { sig, anchors });
    return anchors.slice();
  };
  const levelFrom = (fan, anchors) => (anchors.length < Fan.BOND.anchors ? 0 : Math.min(...anchors.map(id => fan.heroes[id].lv)));
  Fan.bondLevel = fan => levelFrom(fan, Fan.bondAnchors(fan));

  Fan.bondSlots = fan => {
    if (!fan.unlocked || !fan.unlocked.bond) return 0;
    const ch = Fan.chapterOf(fan);
    return Fan.BOND.slots0 + Fan.BOND.moreAt.filter(c => ch >= c).length;
  };
  // 칸 배열을 지금 칸 수까지 늘린다
  const ensure = fan => {
    if (!fan.bond || !Array.isArray(fan.bond.slots)) fan.bond = Fan.newBond();
    const n = Fan.bondSlots(fan);
    while (fan.bond.slots.length < n) fan.bond.slots.push({ id: null, cdUntil: 0 });
    return fan.bond.slots;
  };

  // 칸에 있고 기준이 아니면 공유 레벨, 아니면 실제 레벨
  Fan.isBonded = (fan, id) => !!(fan.unlocked && fan.unlocked.bond && fan.heroes[id] && inSlot(fan, id));
  Fan.levelOf = (fan, id) => {
    const h = fan.heroes[id];
    if (!h) return 0;
    if (!Fan.isBonded(fan, id)) return h.lv;
    const an = Fan.bondAnchors(fan);
    if (an.includes(id)) return h.lv;
    return Math.max(h.lv, Math.min(levelFrom(fan, an), FD.TIERS[h.tier].cap));
  };

  // 칸의 영웅이 기준 5명에 들었으면 칸을 비운다(쿨타임 없음)
  Fan.bondSync = fan => {
    const sl = slotsOf(fan);
    if (!sl.some(s => s && s.id)) return false;
    const an = Fan.bondAnchors(fan);
    let freed = false;
    for (const s of sl) if (s.id && (an.includes(s.id) || !fan.heroes[s.id])) { s.id = null; s.cdUntil = 0; freed = true; }
    return freed;
  };

  // 화면용: 칸에 넣을 수 있는 영웅인가 · 다음 칸이 열리는 장(없으면 null) · 빈 칸(쿨타임 아님)과 넣을 영웅이 있나(빨간 점)
  Fan.bondCanPut = (fan, id) => !!(fan.unlocked && fan.unlocked.bond && fan.heroes[id] && FD.HERO[id] && !inSlot(fan, id) && !Fan.bondAnchors(fan).includes(id));
  Fan.bondNextSlotAt = fan => {
    const ch = Fan.chapterOf(fan), c = Fan.BOND.moreAt.find(x => x > ch);
    return c == null ? null : c;
  };
  Fan.bondReady = (fan, now) => {
    const n = Fan.bondSlots(fan), sl = slotsOf(fan);
    let free = false;
    for (let i = 0; i < n; i++) { const s = sl[i]; if (!s || (!s.id && !(s.cdUntil > now))) { free = true; break; } }
    return free && Object.keys(fan.heroes).some(id => Fan.bondCanPut(fan, id));
  };

  Fan.bondPut = (fan, slot, id, now) => {
    const n = Fan.bondSlots(fan);
    if (!Number.isInteger(slot) || slot < 0 || slot >= n || !fan.heroes[id] || !FD.HERO[id]) return false;
    const sl = ensure(fan), s = sl[slot];
    if (s.id || s.cdUntil > now || inSlot(fan, id) || Fan.bondAnchors(fan).includes(id)) return false;
    s.id = id; s.cdUntil = 0;
    return true;
  };
  Fan.bondTake = (fan, slot, now) => {
    const sl = slotsOf(fan), s = sl[slot];
    if (!s || !s.id) return false;
    s.id = null; s.cdUntil = now + Fan.BOND.cooldown;
    return true;
  };
  // 다이아로 쿨타임을 건너뛴다. now를 주면 이미 끝난 쿨타임엔 쓰지 않는다
  Fan.bondSkip = (fan, slot, now = 0) => {
    const s = slotsOf(fan)[slot];
    if (!s || s.id || !(s.cdUntil > now) || fan.cur.dia < Fan.BOND.skipDia) return false;
    fan.cur.dia -= Fan.BOND.skipDia; s.cdUntil = 0;
    return true;
  };
})();
