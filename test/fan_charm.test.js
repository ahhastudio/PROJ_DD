'use strict';
// 부적 (Stage 3 Task 6)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, FB = G.FB, S = G.Save;
const mk = (best = '6-10') => {
  const f = Fan.newGame(1, Date.now());
  f.best = best; Fan.syncUnlocks(f);
  const ids = FD.HEROES.slice(0, 6).map(h => h.id);
  ids.forEach((id, i) => { Fan.addCopy(f, id); f.heroes[id].lv = 30; if (i < 5) f.team[i] = id; });
  return { f, ids };
};
const give = (f, id, lv = 1) => { const u = Fan.charmGain(f, id); f.charms.inv.find(c => c.uid === u).lv = lv; return u; };

test('charm_data', () => {
  assert.equal(FD.CHARMS.length, 12);
  const ids = FD.CHARMS.map(c => c.id);
  for (const id of ['ember_locket', 'oak_band', 'tide_bell', 'quill_charm', 'lucky_knuckle', 'mender_leaf', 'veil_pin', 'leech_fang', 'war_drum', 'stone_heart', 'gale_feather', 'iron_thimble']) assert.ok(ids.includes(id), id);
  for (const c of FD.CHARMS) {
    assert.ok(c.scope === 'self' || c.scope === 'team');
    for (const k in c.eff) assert.ok(Fan.EFF_KEYS.includes(k) && c.eff[k].length === 2);
    for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang]['fan.cm.' + c.id], lang + c.id);
  }
  assert.ok(FD.CHARMS.some(c => c.scope === 'team'));
  assert.deepEqual(P(Fan.newState(1).charms), { inv: [], next: 1, worn: {} });
});

test('charm_equip_one_per_hero', () => {
  const { f, ids } = mk();
  const a = give(f, 'ember_locket'), b = give(f, 'oak_band');
  assert.ok(Fan.charmEquip(f, ids[0], a));
  assert.equal(f.charms.worn[ids[0]], a);
  assert.ok(Fan.charmEquip(f, ids[0], b));
  assert.equal(f.charms.worn[ids[0]], b);
  assert.ok(Fan.charmEquip(f, ids[1], b));              // 다른 영웅에게 → 옮겨 간다
  assert.equal(f.charms.worn[ids[0]], undefined);
  assert.equal(f.charms.worn[ids[1]], b);
  assert.equal(Fan.charmEquip(f, ids[1], 999), false);
  assert.equal(Fan.charmEquip(f, 'nobody', a), false);
  Fan.charmUnequip(f, ids[1]);
  assert.equal(f.charms.worn[ids[1]], undefined);
});

test('charm_lock', () => {
  const { f, ids } = mk('6-9');
  assert.ok(!f.unlocked.charm);
  const u = Fan.charmGain(f, 'ember_locket');
  assert.ok(u > 0);
  assert.equal(Fan.charmEquip(f, ids[0], u), false);
  f.best = '6-10'; Fan.syncUnlocks(f);
  assert.equal(Fan.charmEquip(f, ids[0], u), true);
});

test('charm_self_stats_in_power', () => {
  const { f, ids } = mk();
  const id = ids[0], s0 = Fan.stats(f, id), p0 = Fan.power(f, id);
  const u = give(f, 'ember_locket', 1);
  Fan.charmEquip(f, id, u);
  const s1 = Fan.stats(f, id);
  assert.equal(s1.atk, Math.round(s0.atk * 1.025));
  assert.equal(s1.hp, s0.hp);
  assert.ok(Fan.power(f, id) > p0);
  f.charms.inv[0].lv = 3;
  assert.equal(Fan.stats(f, id).atk, Math.round(s0.atk * 1.045));
});

test('charm_hero_mod_specials', () => {
  const { f, ids } = mk();
  assert.equal(Fan.heroMod(f, ids[0]), null);
  Fan.charmEquip(f, ids[0], give(f, 'veil_pin', 1));
  const m = Fan.heroMod(f, ids[0]);
  assert.ok(m.shield > 0 && m.atk === 0 && m.energy === 0);
  Fan.charmEquip(f, ids[1], give(f, 'ember_locket', 1));
  assert.equal(Fan.heroMod(f, ids[1]), null);           // 능력치 비율은 statsAt에 들어간다
  const setup = FB.setupSpecs(f, f.team);
  assert.ok(setup.allies[0].mod && setup.allies[0].mod.shield > 0);
});

test('charm_team_no_stack', () => {
  const { f, ids } = mk();
  const t = FD.CHARMS.filter(c => c.scope === 'team');
  const val = (c, lv) => c.eff[Object.keys(c.eff)[0]][0] + c.eff[Object.keys(c.eff)[0]][1] * (lv - 1);
  const c0 = t[0], k0 = Object.keys(c0.eff)[0];
  Fan.charmEquip(f, ids[0], give(f, c0.id, 3));
  Fan.charmEquip(f, ids[1], give(f, c0.id, 5));
  let m = Fan.teamMods(f, f.team);
  assert.ok(Math.abs(m[k0] - val(c0, 5)) < 1e-9);
  const c1 = t.find(c => Object.keys(c.eff)[0] !== k0) || t[1], k1 = Object.keys(c1.eff)[0];
  Fan.charmEquip(f, ids[2], give(f, c1.id, 2));
  m = Fan.teamMods(f, f.team);
  assert.ok(Math.abs(m[k0] - val(c0, 5)) < 1e-9 || k0 === k1);
  if (k0 !== k1) assert.ok(Math.abs(m[k1] - val(c1, 2)) < 1e-9);
  else assert.ok(Math.abs(m[k0] - (val(c0, 5) + val(c1, 2))) < 1e-9);
  // 진형 밖 영웅의 팀 부적은 안 센다
  Fan.charmEquip(f, ids[5], give(f, c1.id, 9));
  assert.deepEqual(P(Fan.teamMods(f, f.team)), P(m));
  // 자기 부적은 팀 효과에 안 든다
  const g = mk().f; Fan.charmEquip(g, g.team[0], give(g, 'ember_locket', 5));
  assert.equal(Fan.teamMods(g, g.team).atk, 0);
});

test('charm_upgrade_cost', () => {
  assert.deepEqual(P(Fan.charmUpCost(4)), { gold: 8000, coin: 40 });
  const { f } = mk();
  const u = give(f, 'oak_band', 4);
  f.cur.gold = 8000; f.cur.coin = 40;
  assert.ok(Fan.charmUp(f, u));
  assert.equal(f.charms.inv[0].lv, 5); assert.equal(f.cur.gold, 0); assert.equal(f.cur.coin, 0);
  assert.equal(Fan.charmUp(f, u), false);
  f.charms.inv[0].lv = 10; f.cur.gold = 1e9; f.cur.coin = 1e9;
  assert.equal(Fan.charmUp(f, u), false);
  assert.equal(f.charms.inv[0].lv, 10);
});

test('charm_gain_deterministic_and_bag_full', () => {
  const a = mk().f, b = mk().f;
  for (let i = 0; i < 5; i++) assert.equal(Fan.charmGain(a), Fan.charmGain(b));
  assert.deepEqual(P(a.charms), P(b.charms));
  const f = mk().f; const rs = f.rs;
  while (f.charms.inv.length < 60) Fan.charmGain(f);
  const c0 = f.cur.coin;
  assert.equal(Fan.charmGain(f), null);
  assert.equal(f.cur.coin, c0 + 30); assert.equal(f.charms.inv.length, 60);
  assert.equal(f.rs, rs);
});

test('spire_25_gives_charm', () => {
  const { f } = mk('10-1');
  const win = (floor) => {
    f.spire.main = floor - 1;
    const bt = Fan.spireBattle(f, 'main', 1);
    while (!FB.over(bt)) FB.step(bt, FB.K.TICK);
    bt.units = bt.units;
    return bt;
  };
  const fake = floor => { f.spire.main = floor - 1; const bt = { spire: { kind: 'main', floor, claimed: false } }; const o = FB.over; FB.over = () => 'win'; try { return Fan.spireWin(f, 'main', bt); } finally { FB.over = o; } };
  const n0 = f.charms.inv.length;
  const r24 = fake(24); assert.equal(f.charms.inv.length, n0);
  const g = f.cur.gold;
  const r25 = fake(25); assert.equal(f.charms.inv.length, n0 + 1);
  assert.deepEqual(P(r25.rewards), P(Fan.spireReward(25)));
  fake(26); assert.equal(f.charms.inv.length, n0 + 1);
  fake(50); assert.equal(f.charms.inv.length, n0 + 2);
});

test('save_compat_charm', () => {
  const { f, ids } = mk();
  const u = give(f, 'ember_locket', 3); Fan.charmEquip(f, ids[0], u);
  const w = S.newGame ? null : null;
  const base = () => ({ v: S.V, xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: JSON.parse(JSON.stringify(f)), wm: {}, lang: 'ko', ach: {}, seen: {}, tut: 0, settings: S.defaultSettings() });
  const load = o => S.deserialize(JSON.stringify(o), Date.now()).fan;
  let o = base(); let r = load(o);
  assert.equal(r.charms.worn[ids[0]], u); assert.equal(r.charms.inv[0].lv, 3);
  o = base(); delete o.fan.charms; r = load(o);
  assert.deepEqual(P(r.charms), { inv: [], next: 1, worn: {} }); assert.equal(r.best, '6-10');
  o = base(); o.fan.charms.worn[ids[1]] = 777; r = load(o);
  assert.deepEqual(P(r.charms), { inv: [], next: 1, worn: {} }); assert.equal(r.heroes[ids[0]].lv, 30);
  o = base(); o.fan.charms.inv[0].id = 'ghost'; r = load(o);
  assert.deepEqual(P(r.charms), { inv: [], next: 1, worn: {} });
  o = base(); o.fan.charms.worn[ids[1]] = u; r = load(o);   // 한 부적을 두 영웅이
  assert.deepEqual(P(r.charms), { inv: [], next: 1, worn: {} });
});

test('charm_no_charm_battle_identical', () => {
  const { f } = mk();
  const es = Fan.spireFloorEnemies('main', 3);
  const run = () => { const bt = FB.fromSetup(f, f.team, es, 7); let n = 0; while (!FB.over(bt) && n++ < 5000) FB.step(bt, FB.K.TICK); return JSON.stringify([FB.over(bt), FB.endState(bt)]); };
  assert.equal(run(), run());
});

// --- 심층 탐사 연결 ---
const NOW = new Date(2026, 11, 2, 12).getTime(), DAY = 86400000;
const dstart = (now = NOW) => { const f = Fan.newGame(1, now); f.unlocked.delve = true; assert.ok(Fan.delveStart(f, now)); return f; };
const dgo = (f, c, kind, now = NOW) => { const R = f.delve.run, cell = R.grid[R.r + 1][c]; if (kind && cell && cell.k !== 'boss') cell.k = kind; return Fan.delveMove(f, c, now); };
const dwin = (f, now = NOW) => { const bt = Fan.delveBattle(f, now); bt.result = 'win'; return Fan.delveFinish(f, bt, now); };

test('delve_elite_charm_seeded', () => {
  const one = i => { const f = dstart(NOW + i * 2 * DAY); dgo(f, 1, 'elite', NOW + i * 2 * DAY); const r = dwin(f, NOW + i * 2 * DAY); return { r, n: f.charms.inv.length }; };
  const res = Array.from({ length: 60 }, (_, i) => one(i));
  const got = res.filter(x => x.n === 1).length;
  assert.ok(got > 5 && got < 35, 'elite charm count ' + got);
  assert.deepEqual(res.map(x => x.n), Array.from({ length: 60 }, (_, i) => one(i).n));   // 같은 창 · 같은 칸 = 같은 결과
  assert.ok(res.every(x => (x.n === 1) === !!(x.r.charm && x.r.charm.uid)));
});

test('delve_fight_cell_no_charm', () => {
  const f = dstart(); dgo(f, 1, 'fight'); const r = dwin(f);
  assert.equal(f.charms.inv.length, 0); assert.equal(r.charm, null);
});

test('delve_last_floor_boss_charm', () => {
  const f = dstart(); const R = f.delve.run;
  let bosses = 0;
  while (!R.done) {
    const last = R.r + 2 === R.grid.length;
    dgo(f, 1, 'fight');
    const before = f.charms.inv.length;
    const r = dwin(f);
    if (r.charm && r.charm.uid) assert.ok(f.charms.inv.length === before + 1);
    if (last) { bosses++; if (r.floor < Fan.DELVE.rows.length - 1) assert.equal(r.charm, null); else assert.ok(r.charm && r.charm.uid); }
  }
  assert.equal(bosses, Fan.DELVE.rows.length);
  assert.ok(f.charms.inv.length >= 1);
});

test('delve_boss_bag_full_gives_coin', () => {
  const f = dstart(); const R = f.delve.run;
  while (f.charms.inv.length < 60) Fan.charmGain(f);
  f.cur.coin = 0;
  while (!R.done) dgo(f, 1, 'fight') && dwin(f);
  assert.equal(f.charms.inv.length, 60);
  assert.ok(f.cur.coin >= 30);
});

// charmEffAt = 능력치 · 전투가 실제로 쓰는 값
test('charm_eff_at_matches_rules', () => {
  assert.equal(Fan.charmEffAt('nope', 1), null);
  for (const c of FD.CHARMS) for (const lv of [1, 4, 10]) {
    const e = Fan.charmEffAt(c.id, lv);
    for (const k in c.eff) assert.ok(Math.abs(e[k] - (c.eff[k][0] + c.eff[k][1] * (lv - 1))) < 1e-12);
  }
  // 자기 능력치: charmStats가 곱하는 비율
  const { f, ids } = mk();
  Fan.charmEquip(f, ids[0], give(f, 'ember_locket', 6));
  const s = Fan.charmStats(f, ids[0], { atk: 1000, hp: 1000, def: 1000, spd: 100, crit: 0 });
  assert.equal(s.atk, Math.round(1000 * (1 + Fan.charmEffAt('ember_locket', 6).atk)));
  // 자기 특수: heroMod(spec.mod)
  Fan.charmEquip(f, ids[1], give(f, 'veil_pin', 3));
  assert.ok(Math.abs(Fan.heroMod(f, ids[1]).shield - Fan.charmEffAt('veil_pin', 3).shield) < 1e-12);
});

// teamModsParts: 조각 합 = teamMods(allyMod), 진영 조각 = teamBonus, 부적 조각은 같은 id 가장 높은 하나만
test('team_mods_parts_breakdown', () => {
  const { f, ids } = mk('8-1');
  Fan.charmEquip(f, ids[0], give(f, 'war_drum', 4));
  Fan.charmEquip(f, ids[1], give(f, 'war_drum', 2));
  Fan.charmEquip(f, ids[2], give(f, 'tide_bell', 3));
  Fan.familiarPick(f, 'ember_kit'); f.familiar.own.ember_kit = 20;
  const p = Fan.teamModsParts(f, f.team);
  assert.ok(Math.abs(p.charm.atk - Fan.charmEffAt('war_drum', 4).atk) < 1e-12);
  assert.ok(Math.abs(p.charm.hp - Fan.charmEffAt('tide_bell', 3).hp) < 1e-12);
  assert.deepEqual(P(p.familiar), P(Fan.sumEff([Fan.familiarBuff(f)])));
  const tb = FD.teamBonus(f.team.filter(Boolean).map(id => FD.HERO[id].faction));
  assert.ok(Math.abs(p.faction.atk - tb.atk) < 1e-12 && Math.abs(p.faction.hp - tb.hp) < 1e-12);
  assert.deepEqual(P(Fan.teamMods(f, f.team)), P(Fan.sumEff([p.charm, p.familiar])));
  const sp = FB.setupSpecs(f, f.team, [], {});
  for (const k of Fan.EFF_KEYS) assert.ok(Math.abs(sp.opts.allyMod[k] - (p.charm[k] + p.familiar[k])) < 1e-12, k);
});
