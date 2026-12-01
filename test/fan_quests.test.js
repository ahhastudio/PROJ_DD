'use strict';
// 의뢰 게시판 (Stage 2 Task 3)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD;
const NOW = new Date(2026, 11, 2, 12).getTime(), HOUR = 3600000;
const MID = new Date(2026, 11, 3, 0, 1).getTime();

const setup = (n = 12) => {
  const f = Fan.newState(7);
  f.unlocked.quests = true;
  FD.HEROES.filter(h => h.rarity === 'ssr').slice(0, n).forEach(h => Fan.addCopy(f, h.id));
  return f;
};
const strong = f => { for (const id in f.heroes) f.heroes[id].lv = 50; };

test('quest_daily_roll_once', () => {
  const f = setup();
  assert.ok(Fan.questRoll(f, NOW));
  const a = JSON.stringify(f.quests.list), rs = f.rs;
  assert.equal(Fan.questRoll(f, NOW + HOUR), false);
  assert.equal(JSON.stringify(f.quests.list), a); assert.equal(f.rs, rs);
  const solo = f.quests.list.filter(q => !q.team), team = f.quests.list.filter(q => q.team);
  assert.equal(solo.length, Fan.QUESTS.levels[0].solo); assert.equal(team.length, 1);
  // 진행 중 의뢰는 날이 바뀌어도 남고 안 한 건 바뀐다
  const q = solo[0];
  const ids = Fan.questAuto(f, q.id);
  if (ids) assert.ok(Fan.questStart(f, q.id, ids, NOW));
  const before = new Set(f.quests.list.map(x => x.id));
  assert.ok(Fan.questRoll(f, MID));
  assert.equal(f.quests.day, Fan.dayKey(MID));
  if (ids) assert.ok(f.quests.list.some(x => x.id === q.id && x.startedAt === NOW));
  assert.ok(f.quests.list.filter(x => x.startedAt == null).every(x => !before.has(x.id)));
  assert.equal(f.quests.list.filter(x => x.startedAt == null && !x.team).length, Fan.QUESTS.levels[0].solo);
  // 결정론
  const g = setup(); Fan.questRoll(g, NOW);
  assert.equal(JSON.stringify(g.quests.list), a);
});

test('quest_requirements', () => {
  const f = setup(5); Fan.questRoll(f, NOW);
  const q = f.quests.list[0];
  q.need = 2; q.minRar = 'ssr'; q.faction = null;
  const [a, b, c] = Object.keys(f.heroes);
  assert.equal(Fan.questStart(f, q.id, [a], NOW), false);        // 인원 부족
  assert.equal(Fan.questStart(f, q.id, [a, a], NOW), false);     // 중복
  assert.equal(Fan.questStart(f, q.id, [a, 'nope'], NOW), false);
  // 등급
  q.minRar = 'ssr'; f.heroes[a]; 
  const rHero = FD.HEROES.find(h => h.rarity === 'r').id; Fan.addCopy(f, rHero);
  assert.equal(Fan.questStart(f, q.id, [a, rHero], NOW), false);
  // 진영
  const fac = FD.HERO[a].faction;
  q.faction = FD.BASE_FACTIONS.find(x => x !== fac);
  const other = Object.keys(f.heroes).find(id => FD.HERO[id].faction !== q.faction && FD.HERO[id].faction !== 'wanderer');
  assert.equal(Fan.questStart(f, q.id, [other, other === a ? b : a], NOW), false);
  q.faction = fac;
  const same = Object.keys(f.heroes).filter(id => FD.HERO[id].faction === fac);
  if (same.length >= 2) assert.ok(Fan.questStart(f, q.id, same.slice(0, 2), NOW));
  // 방랑자는 어떤 진영이든 통과
  const w = FD.HEROES.find(h => h.faction === 'wanderer');
  if (w) {
    Fan.addCopy(f, w.id);
    const q2 = f.quests.list.find(x => x.startedAt == null && !x.team);
    q2.need = 1; q2.minRar = 'r'; q2.faction = FD.BASE_FACTIONS[0];
    assert.ok(Fan.questStart(f, q2.id, [w.id], NOW));
  }
});

test('quest_hero_busy', () => {
  const f = setup(); Fan.questRoll(f, NOW);
  const [q1, q2] = f.quests.list.filter(q => !q.team);
  for (const q of [q1, q2]) { q.need = 1; q.minRar = 'r'; q.faction = null; }
  const h = Object.keys(f.heroes)[0];
  assert.ok(Fan.questStart(f, q1.id, [h], NOW));
  assert.equal(f.quests.busy[h], q1.id);
  assert.equal(Fan.questStart(f, q2.id, [h], NOW), false);
  assert.equal(Fan.questStart(f, q1.id, [Object.keys(f.heroes)[1]], NOW), false);   // 이미 진행 중
  assert.notEqual(Fan.questAuto(f, q2.id), null);
  assert.ok(!Fan.questAuto(f, q2.id).includes(h));
  // 파견 중이어도 전투 편성은 가능
  assert.doesNotThrow(() => Fan.power(f, h));
});

test('quest_claim_after_time', () => {
  const f = setup(); Fan.questRoll(f, NOW);
  const q = f.quests.list.find(x => !x.team);
  q.need = 1; q.minRar = 'r'; q.faction = null; q.tier = 5;
  q.reward = { gold: 100, dust: 7, dia: 20, flyer: 3, badge: 2 };
  const h = Object.keys(f.heroes)[0];
  assert.ok(Fan.questStart(f, q.id, [h], NOW));
  assert.equal(Fan.questClaim(f, q.id, NOW + q.hours * HOUR - 1), null);
  assert.equal(f.quests.busy[h], q.id);
  const c0 = JSON.parse(JSON.stringify(f.cur)), xp0 = f.quests.xp;
  const r = Fan.questClaim(f, q.id, NOW + q.hours * HOUR);
  assert.deepEqual(P(r.rewards), P(q.reward));
  assert.equal(f.cur.gold, c0.gold + 100); assert.equal(f.cur.dia, c0.dia + 20);
  assert.equal(f.cur.badge, c0.badge + 2); assert.equal(f.cur.flyer, c0.flyer + 3); assert.equal(f.cur.dust, c0.dust + 7);
  assert.equal(f.quests.busy[h], undefined);
  assert.equal(f.quests.xp, xp0 + 1);
  assert.equal(Fan.questClaim(f, q.id, NOW + 99 * HOUR), null);
  // 낮은 등급은 경험치 없음
  const q2 = f.quests.list.find(x => !x.team && x.startedAt == null);
  q2.need = 1; q2.minRar = 'r'; q2.faction = null; q2.tier = 2;
  Fan.questStart(f, q2.id, [h], NOW); const x1 = f.quests.xp;
  Fan.questClaim(f, q2.id, NOW + 99 * HOUR); assert.equal(f.quests.xp, x1);
});

test('quest_level_and_rewards_by_tier', () => {
  const R = Fan.questReward;
  for (let t = 1; t <= 5; t++) {
    const r = R(t, 1);
    assert.ok(r.gold > 0 && r.dust > 0);
    assert.equal(r.dia > 0, t >= 2); assert.equal(r.flyer > 0, t >= 4); assert.equal(r.badge > 0, t === 5);
  }
  const f = setup(); f.quests = Object.assign(Fan.newQuests(), { xp: Fan.QUESTS.levels[5].xp });
  assert.equal(Fan.questLevel(f), 6);
  assert.equal(Fan.QUESTS.levels[5].solo, 8); assert.equal(Fan.QUESTS.levels[0].solo, 4);
});

test('quest_refresh_cost', () => {
  const f = setup(); Fan.questRoll(f, NOW);
  f.cur.dia = 49;
  const a = JSON.stringify(f.quests.list);
  assert.equal(Fan.questRefresh(f, NOW), false);
  assert.equal(JSON.stringify(f.quests.list), a); assert.equal(f.cur.dia, 49);
  f.cur.dia = 120;
  const q = f.quests.list.find(x => !x.team);
  q.need = 1; q.minRar = 'r'; q.faction = null;
  const h = Object.keys(f.heroes)[0]; Fan.questStart(f, q.id, [h], NOW);
  assert.ok(Fan.questRefresh(f, NOW));
  assert.equal(f.cur.dia, 70);
  assert.ok(f.quests.list.some(x => x.id === q.id && x.startedAt === NOW));
  assert.equal(f.quests.list.filter(x => x.startedAt == null && !x.team).length, Fan.QUESTS.levels[0].solo);
  assert.notEqual(JSON.stringify(f.quests.list.filter(x => x.startedAt == null).map(x => x.id)), JSON.stringify(JSON.parse(a).filter(x => x.id !== q.id).map(x => x.id)));
});

test('quest_auto_pick_weakest', () => {
  const f = setup(8); Fan.questRoll(f, NOW);
  const q = f.quests.list.find(x => !x.team);
  q.need = 2; q.minRar = 'ssr'; q.faction = null;
  const ids = Object.keys(f.heroes);
  ids.forEach((id, i) => { f.heroes[id].lv = 10 + i * 5; });
  const exp = ids.slice().sort((a, b) => Fan.power(f, a) - Fan.power(f, b) || (a < b ? -1 : 1)).slice(0, 2);
  assert.deepEqual(P(Fan.questAuto(f, q.id)), P(exp));
  // 조건 불가 → null
  q.need = 3; q.minRar = 'ssr'; q.faction = null;
  const g = setup(2); Fan.questRoll(g, NOW);
  const gq = g.quests.list.find(x => !x.team); gq.need = 3; gq.minRar = 'r'; gq.faction = null;
  assert.equal(Fan.questAuto(g, gq.id), null);
  assert.equal(Fan.questAuto(g, 'zzz'), null);
});

test('quest_unlock_in_campaign', () => {
  assert.equal(Fan.UNLOCK.quests, '3-12');
  const f = Fan.newState(1); f.best = '3-12'; Fan.syncUnlocks(f);
  assert.ok(f.unlocked.quests);
});

test('save_compat_quests', () => {
  const f = setup(); Fan.questRoll(f, NOW);
  const fan = Fan.newGame(1, NOW);
  assert.ok(fan.quests && Array.isArray(fan.quests.list));
  const ser = x => G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: x });
  const xs = G.Xiu.newState(1); xs.xiuwei = 777;
  const old = JSON.parse(JSON.stringify(fan)); delete old.quests;
  const s = G.Save.deserialize(ser(old), NOW);
  assert.ok(s && Array.isArray(s.fan.quests.list) && s.fan.quests.level === undefined || s);
  assert.deepEqual(P(s.fan.quests.list), []);
  const bad = JSON.parse(JSON.stringify(fan)); bad.quests = { day: 'x', list: [{ id: 1, tier: 'bad' }], busy: {}, xp: 0, nextId: 1 };
  const s2 = G.Save.deserialize(ser(bad), NOW);
  assert.equal(s2.xiu.xiuwei, 777); assert.deepEqual(P(s2.fan.quests.list), []);
  const bad2 = JSON.parse(JSON.stringify(fan)); bad2.quests = { day: '', list: [], busy: { ghost: 'q1' }, xp: 0, nextId: 1 };
  assert.deepEqual(P(G.Save.deserialize(ser(bad2), NOW).fan.quests.busy), {});
  const good = JSON.parse(JSON.stringify(f)); delete good.bond; good.bond = fan.bond;
  const h = Object.keys(good.heroes)[0], q = good.quests.list.find(x => !x.team);
  q.need = 1; q.minRar = 'r'; q.faction = null; Fan.questStart(good, q.id, [h], NOW);
  const s3 = G.Save.deserialize(ser(good), NOW);
  assert.deepEqual(P(s3.fan.quests), P(good.quests));
});

test('quest_team_one_per_day', () => {
  const teamOf = f => f.quests.list.filter(q => q.team);
  // 하루가 바뀔 때: 진행 중 팀 의뢰가 있으면 새 팀 의뢰가 없다
  const f = setup(); strong(f); f.cur.dia = 500; Fan.questRoll(f, NOW);
  const t = teamOf(f)[0];
  t.minRar = 'r'; t.faction = null;
  assert.ok(Fan.questStart(f, t.id, Fan.questAuto(f, t.id), NOW));
  Fan.questRoll(f, MID);
  assert.equal(teamOf(f).length, 1);
  assert.equal(teamOf(f)[0].startedAt, NOW);
  // 새로고침: 같은 날 진행 중이면 더 안 생긴다
  const g = setup(); strong(g); g.cur.dia = 5000; Fan.questRoll(g, NOW);
  const u = teamOf(g)[0]; u.minRar = 'r'; u.faction = null;
  assert.ok(Fan.questStart(g, u.id, Fan.questAuto(g, u.id), NOW));
  assert.ok(Fan.questRefresh(g, NOW));
  assert.equal(teamOf(g).length, 1);
  // 받은 뒤 새로고침해도 오늘은 더 없다
  assert.ok(Fan.questClaim(g, u.id, NOW + 9 * HOUR));
  assert.ok(Fan.questRefresh(g, NOW + 9 * HOUR));
  assert.equal(teamOf(g).length, 0);
  // 시작 안 했으면 새로고침 뒤에도 1개
  const h = setup(); h.cur.dia = 500; Fan.questRoll(h, NOW); Fan.questRefresh(h, NOW);
  assert.equal(teamOf(h).length, 1);
});

test('quest_roll_independent_of_rs', () => {
  const a = setup(); Fan.questRoll(a, NOW);
  const b = setup(); b.cur.flyer = 10; b.cur.dia = 5000; b.unlocked.recruit = true;
  const rg = G.rng(b.rs); Fan.recruit(b, 10, rg); b.rs = rg.state(); assert.notEqual(b.rs, a.rs);
  const rs = b.rs; Fan.questRoll(b, NOW);
  assert.equal(b.rs, rs);
  const strip = f => JSON.stringify(f.quests.list.map(q => Object.assign({}, q, { id: 0 })));
  assert.equal(strip(a), strip(b));
});

test('quest_view_helpers', () => {
  const f = setup();
  Fan.questRoll(f, NOW);
  const q = f.quests.list.find(x => !x.team);
  const id = Object.keys(f.heroes)[0];
  assert.equal(Fan.questHeroState(f, 'nope', id), null);
  const ids = Fan.questAuto(f, q.id);
  for (const h of ids) assert.equal(Fan.questHeroState(f, q.id, h), 'ok');
  assert.ok(Fan.questStart(f, q.id, ids, NOW));
  const other = f.quests.list.find(x => x.startedAt == null && !x.team);
  assert.equal(Fan.questHeroState(f, other.id, ids[0]), 'busy');
  // 조건 이유: 등급 · 진영
  const r = FD.HEROES.find(h => h.rarity === 'r'); Fan.addCopy(f, r.id);
  other.minRar = 'sr'; other.faction = null;
  assert.equal(Fan.questHeroState(f, other.id, r.id), 'rarity');
  other.minRar = 'r'; other.faction = FD.BASE_FACTIONS.find(x => x !== r.faction);
  assert.equal(Fan.questHeroState(f, other.id, r.id), r.faction === 'wanderer' ? 'ok' : 'faction');
  assert.equal(Fan.questClaimable(f, NOW), 0);
  const later = NOW + q.hours * HOUR;
  assert.equal(Fan.questClaimable(f, later), 1);
  const gold = f.cur.gold, res = Fan.questClaimAll(f, later);
  assert.equal(res.n, 1); assert.equal(f.cur.gold - gold, res.rewards.gold); assert.equal(res.rewards.gold, q.reward.gold);
  assert.equal(Fan.questClaimable(f, later), 0);
  assert.equal(Fan.questClaimAll(f, later).n, 0);
});

test('quest_refresh_cost_table_and_cap', () => {
  const f = setup(); f.cur.dia = 10000; Fan.questRoll(f, NOW);
  const C = Fan.QUESTS.refreshCost;
  for (let i = 0; i < C.length; i++) { assert.equal(Fan.questRefreshCost(f, NOW), C[i]); const d0 = f.cur.dia; assert.ok(Fan.questRefresh(f, NOW)); assert.equal(d0 - f.cur.dia, C[i]); }
  // 표가 끝나면 그날은 더 못 한다(다이아는 그대로)
  assert.equal(Fan.questRefreshCost(f, NOW), null);
  const d1 = f.cur.dia; assert.equal(Fan.questRefresh(f, NOW), false); assert.equal(f.cur.dia, d1);
  // 다음 날은 처음 값으로
  assert.equal(Fan.questRefreshCost(f, NOW + 24 * HOUR), C[0]);
});

// 욕심껏 새로고침: 두 번째 유료 새로고침부터는 새 게시판의 기대 보상(다이아 환산)이 값보다 작다 → 다이아가 되풀이되지 않는다.
// 가장 후하게 친다: 개인 의뢰 최대(8개) · 20장 보상 · 전단 = max(모집 1회, 상점 전단) · 증표 = 상점 값 · 골드 · 가루 = 상점에서 다이아로 사는 값
test('quest_refresh_greedy_ev', () => {
  const Q = Fan.QUESTS, S = Fan.SHOP;
  const goldDia = Math.max(...S.gold.map(o => o.dia / o.n));
  const V = { dia: 1, flyer: Math.max(Fan.RECRUIT.dia, S.flyer[0].dia), badge: S.badge.dia, gold: goldDia, dust: Math.max(...S.dust.map(o => o.gold / o.n)) * goldDia };
  const tot = Q.tierWeights.reduce((a, b) => a + b, 0);
  const solo = Math.max(...Q.levels.map(l => l.solo));
  let perQuest = 0;
  Q.tierWeights.forEach((w, i) => { const r = Fan.questReward(i + 1, FD.CHAPTERS); perQuest += (w / tot) * Object.keys(V).reduce((a, k) => a + (r[k] || 0) * V[k], 0); });
  const ev = perQuest * solo;   // 팀 의뢰는 하루 1개라 새로고침으로 더 안 생긴다
  assert.ok(ev > Q.refreshCost[0], '첫 번째는 일일 혜택(이득): ev ' + Math.round(ev));
  for (let n = 1; n < Q.refreshCost.length; n++) assert.ok(Q.refreshCost[n] >= ev, n + 1 + '번째 ' + Q.refreshCost[n] + ' < ev ' + Math.round(ev));
});

test('quest_clock_backwards_keeps_board', () => {
  const f = setup();
  assert.ok(Fan.questRoll(f, NOW));
  const a = JSON.stringify(f.quests.list), rr = f.quests.rerolls, td = f.quests.teamDay;
  assert.equal(Fan.questRoll(f, NOW - 2 * 86400000), false);
  assert.equal(JSON.stringify(f.quests.list), a); assert.equal(f.quests.rerolls, rr); assert.equal(f.quests.teamDay, td);
});
