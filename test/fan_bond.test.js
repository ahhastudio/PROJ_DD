'use strict';
// 유대(레벨 공유) (Stage 2 Task 2)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD;
const NOW = new Date(2026, 11, 2, 12).getTime(), DAY = 86400000;

const IDS = FD.HEROES.filter(h => h.rarity === 'ssr').map(h => h.id);
// 영웅 n명: 앞 다섯은 레벨 지정(위 넷이 기준), 나머지는 1레벨
const setup = (lvs = [120, 110, 100, 90, 80], extra = 3) => {
  const f = Fan.newState(1);
  f.unlocked.bond = true;
  lvs.forEach((lv, i) => { Fan.addCopy(f, IDS[i]); const h = f.heroes[IDS[i]]; h.tier = 8; h.lv = lv; });
  for (let i = 0; i < extra; i++) Fan.addCopy(f, IDS[lvs.length + i]);
  return f;
};
const X = i => IDS[5 + i];   // 기준 밖 영웅

test('bond_unlock_and_slots', () => {
  assert.equal(Fan.UNLOCK.bond, '4-30');
  const f = setup();
  assert.equal(Fan.bondSlots(f), 5);
  f.best = '8-1'; assert.equal(Fan.bondSlots(f), 6);
  f.best = '20-45'; assert.equal(Fan.bondSlots(f), 9);
  const g = setup(); g.unlocked.bond = false;
  assert.equal(Fan.bondSlots(g), 0);
  assert.equal(Fan.bondPut(g, 0, X(0), NOW), false);
});

test('bond_level_min_of_top4', () => {
  const f = setup();
  assert.deepEqual(P(Fan.bondAnchors(f)).sort(), IDS.slice(0, 4).sort());
  assert.equal(Fan.bondLevel(f), 90);
  // 4명이 안 되면 0
  const g = setup([50, 40, 30], 0);
  assert.equal(Fan.bondLevel(g), 0);
  // 같은 레벨이면 전투력 순 · 결정론
  const h = setup([100, 100, 100, 100, 100], 2);
  h.heroes[X(0)].lv = 100; h.heroes[X(0)].tier = 9;
  assert.ok(Fan.bondAnchors(h).includes(X(0)));
  assert.deepEqual(P(Fan.bondAnchors(h)), P(Fan.bondAnchors(h)));
});

test('bond_put_sets_level_of', () => {
  const f = setup();
  const id = X(0);
  assert.equal(Fan.levelOf(f, id), 1);
  f.heroes[id].tier = 8;
  assert.ok(Fan.bondPut(f, 0, id, NOW));
  assert.equal(Fan.levelOf(f, id), 90);
  assert.equal(f.heroes[id].lv, 1);              // 실제 레벨은 그대로
  // 기준 영웅은 칸에 못 넣는다 · 같은 영웅 두 칸 금지
  assert.equal(Fan.bondPut(f, 1, IDS[0], NOW), false);
  assert.equal(Fan.bondPut(f, 1, id, NOW), false);
  assert.equal(Fan.bondPut(f, 9, X(1), NOW), false);
  assert.equal(Fan.bondPut(f, 0, X(1), NOW), false);   // 찬 칸
  // 기준 영웅은 자기 레벨
  assert.equal(Fan.levelOf(f, IDS[0]), 120);
});

test('bond_respects_tier_cap', () => {
  const f = setup([130, 130, 125, 122, 120]);
  const id = X(0); f.heroes[id].tier = 2;   // 상한 90
  Fan.bondPut(f, 0, id, NOW);
  assert.equal(Fan.bondLevel(f), 122);
  assert.equal(Fan.levelOf(f, id), 90);
  // 실제 레벨이 더 높으면 실제 레벨
  const g = setup([30, 30, 30, 30, 30]);
  g.heroes[X(0)].lv = 25; g.heroes[X(0)].tier = 0;
  Fan.bondPut(g, 0, X(0), NOW);
  assert.equal(Fan.levelOf(g, X(0)), 30);
  g.bond.slots[0].id = null; g.heroes[X(1)].lv = 20;
  assert.equal(Fan.levelOf(g, X(1)), 20);
});

test('bond_take_cooldown', () => {
  const f = setup();
  Fan.bondPut(f, 0, X(0), NOW);
  assert.ok(Fan.bondTake(f, 0, NOW));
  assert.equal(Fan.levelOf(f, X(0)), 1);
  assert.equal(f.bond.slots[0].cdUntil, NOW + DAY / 2);
  assert.equal(Fan.bondPut(f, 0, X(1), NOW + DAY / 2 - 1), false);
  assert.ok(Fan.bondPut(f, 1, X(1), NOW));        // 다른 칸은 된다
  assert.equal(Fan.bondTake(f, 2, NOW), false);    // 빈 칸
  // 다이아로 건너뛴다
  f.cur.dia = Fan.BOND.skipDia - 1;
  assert.equal(Fan.bondSkip(f, 0, NOW), false);
  f.cur.dia = Fan.BOND.skipDia;
  assert.ok(Fan.bondSkip(f, 0, NOW));
  assert.equal(f.cur.dia, 0);
  assert.equal(Fan.bondSkip(f, 0, NOW), false);    // 쿨타임 없으면 못 건너뜀
  assert.ok(Fan.bondPut(f, 0, X(0), NOW));
  // 12시간 지나면 그냥 넣는다
  Fan.bondTake(f, 2 - 1, NOW);
  assert.ok(Fan.bondPut(f, 1, X(2), NOW + DAY / 2));
});

test('bond_promoted_anchor_frees_slot', () => {
  const f = setup([100, 100, 100, 100, 100], 2);
  const id = X(0); f.heroes[id].lv = 100; f.heroes[id].tier = 2; f.heroes[id].copies = 50;
  f.unlocked.awaken = true;
  assert.ok(!Fan.bondAnchors(f).includes(id));
  assert.ok(Fan.bondPut(f, 0, id, NOW));
  // 각성 → 같은 레벨에서 전투력이 기준을 넘는다
  while (!Fan.bondAnchors(f).includes(id)) assert.ok(Fan.awaken(f, id));
  assert.equal(f.bond.slots[0].id, null);
  assert.equal(f.bond.slots[0].cdUntil, 0);
  assert.ok(Fan.bondPut(f, 0, X(1), NOW));         // 바로 다른 영웅
});

test('bond_stats_use_shared_level', () => {
  const f = setup();
  const id = X(0); f.heroes[id].tier = 8;
  const p0 = Fan.power(f, id), s0 = Fan.skillLevel(f, id, 2);
  f.team = [IDS[0], IDS[1], IDS[2], IDS[3], id];
  const t0 = Fan.teamPower(f);
  Fan.bondPut(f, 0, id, NOW);
  assert.ok(Fan.power(f, id) > p0);
  assert.ok(Fan.teamPower(f) > t0);
  assert.equal(s0, 0); assert.ok(Fan.skillLevel(f, id, 2) > 0);   // 30레벨 스킬이 열린다
  // 전투 사양도 공유 레벨
  const at = Fan.stats(f, id);
  const ref = Fan.newState(1); Fan.addCopy(ref, id); ref.heroes[id].tier = 8; ref.heroes[id].lv = 90;
  assert.deepEqual(P(at), P(Fan.stats(ref, id)));
});

test('bond_blocks_levelup_in_slot', () => {
  const f = setup();
  f.cur.gold = f.cur.xp = f.cur.dust = 1e12;
  const id = X(0);
  assert.ok(Fan.canLevel(f, id));
  Fan.bondPut(f, 0, id, NOW);
  assert.equal(Fan.canLevel(f, id), false);
  assert.equal(Fan.levelUp(f, id, Fan.NO_MODS), false);
  assert.equal(f.heroes[id].lv, 1);
  assert.ok(Fan.levelUp(f, IDS[0], Fan.NO_MODS));   // 기준 영웅은 오른다
});

test('save_compat_bond', () => {
  const f = Fan.newGame(1, NOW);
  assert.ok(f.bond && Array.isArray(f.bond.slots));
  const old = JSON.parse(JSON.stringify(f)); delete old.bond;
  const s = G.Save.deserialize(G.Save.serialize({ xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: old }), NOW);
  assert.ok(s && Array.isArray(s.fan.bond.slots));
  const xs = G.Xiu.newState(1); xs.xiuwei = 777;
  const bad = JSON.parse(JSON.stringify(f)); bad.bond = { slots: [{ id: 'nope', cdUntil: 0 }] };
  const s2 = G.Save.deserialize(G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: bad }), NOW);
  assert.equal(s2.xiu.xiuwei, 777); assert.deepEqual(P(s2.fan.bond.slots), []);
  const dup = JSON.parse(JSON.stringify(f)); const hid = Object.keys(f.heroes)[0];
  dup.bond = { slots: [{ id: hid, cdUntil: 0 }, { id: hid, cdUntil: 0 }] };
  assert.deepEqual(P(G.Save.deserialize(G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: dup }), NOW).fan.bond.slots), []);
  const good = JSON.parse(JSON.stringify(f));
  good.bond = { slots: [{ id: hid, cdUntil: 0 }, { id: null, cdUntil: NOW + 5 }] };
  const s3 = G.Save.deserialize(G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: good }), NOW);
  assert.deepEqual(P(s3.fan.bond.slots), P(good.bond.slots));
});

test('bond_anchor_cache_matches_fresh', () => {
  const f = setup([100, 100, 100, 100, 100], 3);
  const same = () => assert.deepEqual(P(Fan.bondAnchors(f)), P(Fan.bondAnchorsFresh(f)));
  same(); same();
  f.heroes[X(0)].lv = 100; f.heroes[X(0)].tier = 12; same();     // 레벨 · 단계 바뀜
  f.heroes[IDS[0]].lv = 200; same();
  Fan.addCopy(f, IDS[12]); same();                                  // 새 영웅
  Fan.addCopy(f, IDS[13]); f.heroes[IDS[13]].lv = 300; same();
  // 장비: 같은 레벨에서 장비가 순위를 바꾼다
  const g = setup([100, 100, 100, 100, 100], 1);
  g.heroes[X(0)].lv = 100;
  const it = Fan.makeGear(g, '20-45', G.rng(5)); g.gearInv.push(it);
  for (let k = 0; k < 4; k++) {
    const x = Fan.makeGear(g, '20-45', G.rng(10 + k)); g.gearInv.push(x);
  }
  for (const x of g.gearInv) if (FD.HERO[X(0)].type === x.type) Fan.equip(g, X(0), x.uid);
  assert.deepEqual(P(Fan.bondAnchors(g)), P(Fan.bondAnchorsFresh(g)));
});

test('bond_gear_promotion_frees_slot', () => {
  const f = setup([100, 100, 100, 100], 0);
  // 기본 능력이 가장 약한 ssr(기준 밖)
  const id = IDS.slice(5).sort((a, b) => FD.powerOf(FD.HERO[a].base) - FD.powerOf(FD.HERO[b].base))[0];
  Fan.addCopy(f, id); f.heroes[id].lv = 100; f.heroes[id].tier = 8;
  assert.ok(!Fan.bondAnchors(f).includes(id), 'starts outside');
  assert.ok(Fan.bondPut(f, 0, id, NOW));
  // 강한 장비를 잔뜩 껴서 같은 레벨 순위에서 기준에 든다
  let seed = 1;
  while (!Fan.bondAnchorsFresh(f).includes(id) && seed < 400) {
    const it = Fan.makeGear(f, '20-45', G.rng(seed++));
    f.gearInv.push(it);
    if (it.type === FD.HERO[id].type) { it.q = G.FD.GEAR.QUALITY.length - 1; it.star = G.FD.GEAR.MAX_STAR; Fan.equip(f, id, it.uid); }
  }
  assert.ok(Fan.bondAnchors(f).includes(id), 'promoted by gear');
  assert.equal(f.bond.slots[0].id, null);
  assert.equal(f.bond.slots[0].cdUntil, 0);
});

test('sync_unlocks_old_save', () => {
  const f = Fan.newGame(1, NOW);
  f.best = '5-1'; f.stage = '5-1';
  f.unlocked = { recruit: true, awaken: true };
  delete f.bond; delete f.spire;
  const s = G.Save.deserialize(G.Save.serialize({ xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: f }), NOW);
  for (const k of ['bond', 'spire', 'rush', 'focus', 'autoUlt', 'recruit']) assert.ok(s.fan.unlocked[k], k);
  assert.ok(!s.fan.unlocked.spireFaction);
  assert.equal(Fan.bondSlots(s.fan), 5);
  const g = Fan.newState(1); Fan.syncUnlocks(g);
  assert.deepEqual(P(g.unlocked), {});
});

test('bond_view_helpers', () => {
  const f = setup();
  assert.equal(Fan.bondCanPut(f, IDS[0]), false);   // 기준
  assert.equal(Fan.bondCanPut(f, X(0)), true);
  assert.equal(Fan.bondReady(f, NOW), true);
  f.best = '4-30'; assert.equal(Fan.bondNextSlotAt(f), 8);
  f.best = '20-1'; assert.equal(Fan.bondNextSlotAt(f), null);
  f.best = '4-30';
  for (let i = 0; i < 3; i++) assert.ok(Fan.bondPut(f, i, X(i), NOW));
  assert.ok(Fan.bondPut(f, 3, IDS[4], NOW));      // 다섯째(기준 밖)
  assert.equal(Fan.bondCanPut(f, X(0)), false);   // 이미 칸에
  assert.equal(Fan.bondReady(f, NOW), false);     // 넣을 영웅이 없다
  f.unlocked.bond = false; assert.equal(Fan.bondCanPut(f, X(0)), false);
});

// 최강 편성은 유대 칸의 영웅을 넣지 않는다(진형에 들면 레벨업이 막혀 조용히 멈춘다)
test('best_team_skips_bonded', () => {
  const G2 = loadAll(), F = G2.Fan, D = G2.FD;
  const f = F.newGame(1, 1);
  f.unlocked.bond = true; f.best = '4-30';
  const ssr = D.HEROES.filter(x => x.rarity === 'ssr').map(x => x.id).slice(0, 7);
  for (const id of ssr) F.addCopy(f, id);
  for (const id of Object.keys(f.heroes)) f.heroes[id].lv = 50;
  const strong = ssr[6]; f.heroes[strong].tier = 6;   // 가장 센 영웅을 기준 밖(실제 레벨 낮음)으로
  f.heroes[strong].lv = 1;
  assert.ok(F.bondCanPut(f, strong));
  assert.ok(F.bondPut(f, 0, strong, 1));
  assert.ok(F.isBonded(f, strong));
  assert.ok(F.power(f, strong) >= Math.max(...Object.keys(f.heroes).filter(i => i !== strong).map(i => F.power(f, i))), '유대로 가장 센 영웅');
  assert.ok(!F.bestTeam(f).includes(strong));
  assert.equal(F.bestTeam(f).filter(Boolean).length, 5);
  F.bondTake(f, 0, 1);
  assert.ok(F.bestTeam(f).length === 5);
});
