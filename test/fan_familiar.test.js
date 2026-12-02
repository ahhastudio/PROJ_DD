'use strict';
// 동반수 (Stage 3 Task 7)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, FB = G.FB, S = G.Save;
const mk = (best = '8-1') => {
  const f = Fan.newGame(1, Date.now());
  f.best = best; Fan.syncUnlocks(f);
  const ids = FD.HEROES.slice(0, 6).map(h => h.id);
  ids.forEach((id, i) => { Fan.addCopy(f, id); f.heroes[id].lv = 30; if (i < 5) f.team[i] = id; });
  return { f, ids };
};

test('familiar_data', () => {
  assert.equal(FD.FAMILIARS.length, 4);
  for (const id of ['ember_kit', 'moss_shell', 'dew_sprite', 'gale_owl']) assert.ok(FD.FAMILIAR[id], id);
  for (const d of FD.FAMILIARS) {
    for (const k in d.buff) assert.ok(Fan.EFF_KEYS.includes(k));
    assert.ok(d.parts.length > 0);
    for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang]['fan.fm.' + d.id], lang + d.id);
  }
  assert.deepEqual(P(Fan.newState(1).familiar), { own: {}, active: null, picked: false });
});

test('familiar_pick_once', () => {
  const a = mk('7-40');
  assert.equal(Fan.familiarPick(a.f, 'ember_kit'), false);
  const { f } = mk();
  assert.equal(Fan.familiarPick(f, 'nope'), false);
  assert.equal(Fan.familiarPick(f, 'moss_shell'), true);
  assert.equal(Fan.familiarPick(f, 'ember_kit'), false);
  assert.deepEqual(P(f.familiar), { own: { moss_shell: 1 }, active: 'moss_shell', picked: true });
});

test('familiar_set_and_grant', () => {
  const { f } = mk();
  Fan.familiarPick(f, 'moss_shell');
  assert.equal(Fan.familiarSet(f, 'gale_owl'), false);
  const rs = f.rs;
  const got = [];
  for (let i = 0; i < 3; i++) got.push(Fan.familiarGrant(f));
  assert.equal(f.rs, rs);
  assert.equal(new Set(got).size, 3); assert.ok(!got.includes('moss_shell'));
  assert.equal(Fan.familiarGrant(f), null);
  assert.equal(Fan.familiarSet(f, 'gale_owl'), true);
  assert.equal(f.familiar.active, 'gale_owl');
  const g = mk().f; g.seed = f.seed; Fan.familiarPick(g, 'moss_shell');
  assert.equal(Fan.familiarGrant(g), got[0]);   // 같은 시드 = 같은 굴림
});

test('familiar_feed_cost', () => {
  const { f } = mk();
  Fan.familiarPick(f, 'ember_kit');
  f.familiar.own.ember_kit = 10; f.cur.treat = 14;
  assert.equal(Fan.familiarFeed(f), false);
  f.cur.treat = 15;
  assert.equal(Fan.familiarFeed(f), true);
  assert.equal(f.familiar.own.ember_kit, 11); assert.equal(f.cur.treat, 0);
  f.familiar.own.ember_kit = 60; f.cur.treat = 9999;
  assert.equal(Fan.familiarFeed(f), false);
  assert.equal(f.familiar.own.ember_kit, 60); assert.equal(f.cur.treat, 9999);
});

test('familiar_every_shrinks', () => {
  assert.equal(Fan.familiarEvery(1), 12);
  assert.equal(Fan.familiarEvery(60), 6);
  assert.ok(Fan.familiarEvery(30) < 12 && Fan.familiarEvery(30) > 6);
  const { f, ids } = mk();
  Fan.familiarPick(f, 'ember_kit');
  assert.equal(Fan.familiarOpts(f, f.team).every, 12);
  f.familiar.own.ember_kit = 60;
  assert.equal(Fan.familiarOpts(f, f.team).every, 6);
});

test('familiar_team_buff_additive', () => {
  const { f, ids } = mk();
  const fac = FD.HERO[ids[0]].faction;
  const same = FD.HEROES.filter(h => h.faction === fac).slice(0, 5).map(h => h.id);
  for (const id of same) if (!f.heroes[id]) { Fan.addCopy(f, id); f.heroes[id].lv = 30; }
  f.team = same.slice();
  Fan.familiarPick(f, 'ember_kit');
  f.familiar.own.ember_kit = 51;
  const w = Fan.charmGain(f, 'war_drum'); f.charms.inv[0].lv = 2;   // 팀 atk 0.02
  Fan.charmEquip(f, same[0], w);
  const b = Fan.familiarBuff(f).atk;
  assert.ok(Math.abs(b - 0.025) < 1e-9);
  const tb = FD.teamBonus(same.map(id => FD.HERO[id].faction)).atk;
  const sp = FB.setupSpecs(f, f.team, [], {});
  assert.ok(Math.abs(sp.opts.allyMod.atk - (b + 0.02)) < 1e-9);
  const bt = FB.fromSetup(f, f.team, Fan.spireFloorEnemies('main', 1), 3);
  const s = Fan.stats(f, same[1]);
  assert.equal(bt.allies[1].base.atk, Math.round(s.atk * (1 + tb + 0.02 + b)));
});

test('familiar_casts_in_campaign', () => {
  const { f } = mk();
  Fan.familiarPick(f, 'ember_kit');
  const bt = FB.fromStage(f, '1-1', 5);
  assert.ok(bt.fam && bt.fam.id === 'ember_kit');
  bt.foes.forEach(u => { u.maxHp = u.hp = 1e12; });   // 90초 버티는 전투
  const ev = [];
  for (let i = 0; i < 90 / FB.K.TICK; i++) ev.push(...FB.step(bt, FB.K.TICK));
  assert.equal(ev.filter(e => e.t === 'fam').length, 7);   // 12초마다 · 90초 안에 7번
  assert.ok(!FB.fromSetup(f, f.team, FD.stageEnemies('1-1'), 5, { familiar: null }).fam);
  const sp = FB.setupSpecs(f, f.team, [], {});
  assert.equal(sp.opts.familiar.id, 'ember_kit');
});

test('familiar_not_in_puzzle', () => {
  const { f } = mk('6-40');
  Fan.familiarPick(f, 'ember_kit');
  const pz = FD.PUZZLES[0];
  const sp = Fan.puzzleSpecs(pz, pz.team || f.team);
  const bt = FB.fromSpecs(sp.allies, sp.foes, pz.seed, {});
  assert.ok(!bt.fam);
  assert.ok(!sp.allies.some(a => a.mod));
});

test('familiar_no_familiar_battle_identical', () => {
  const { f } = mk();
  const es = Fan.spireFloorEnemies('main', 3);
  const run = () => { const bt = FB.fromSetup(f, f.team, es, 7); let n = 0; while (!FB.over(bt) && n++ < 5000) FB.step(bt, FB.K.TICK); return JSON.stringify([FB.over(bt), FB.endState(bt)]); };
  const a = run();
  assert.equal(a, run());
  const bt = FB.fromSetup(f, f.team, es, 7);
  assert.ok(!bt.fam);
  assert.equal(Fan.teamMods(f, f.team).atk, 0);
});

test('save_compat_familiar', () => {
  const { f } = mk();
  Fan.familiarPick(f, 'gale_owl'); f.familiar.own.gale_owl = 7;
  const base = () => ({ v: S.V, xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: JSON.parse(JSON.stringify(f)), wm: {}, lang: 'ko', ach: {}, seen: {}, tut: 0, settings: S.defaultSettings() });
  const load = o => S.deserialize(JSON.stringify(o), Date.now()).fan;
  const def = { own: {}, active: null, picked: false };
  let o = base(), r = load(o);
  assert.deepEqual(P(r.familiar), { own: { gale_owl: 7 }, active: 'gale_owl', picked: true });
  o = base(); delete o.fan.familiar; r = load(o);
  assert.deepEqual(P(r.familiar), def); assert.equal(r.best, '8-1');
  for (const bad of [o => { o.fan.familiar.own.ghost = 1; }, o => { o.fan.familiar.own.gale_owl = 61; }, o => { o.fan.familiar.active = 'ember_kit'; }, o => { o.fan.familiar.picked = 'x'; }]) {
    o = base(); bad(o); r = load(o);
    assert.deepEqual(P(r.familiar), def); assert.equal(r.heroes[f.team[0]].lv, 30);
  }
});

// familiarBuffAt = 활동 중 동반수 버프(teamMods · allyMod가 쓰는 값)
test('familiar_buff_at_matches_active', () => {
  assert.equal(Fan.familiarBuffAt('nope', 3), null);
  const { f } = mk();
  Fan.familiarPick(f, 'dew_sprite');
  for (const lv of [1, 17, 60]) {
    f.familiar.own.dew_sprite = lv;
    assert.deepEqual(P(Fan.familiarBuffAt('dew_sprite', lv)), P(Fan.familiarBuff(f)));
    const d = FD.FAMILIAR.dew_sprite;
    assert.ok(Math.abs(Fan.familiarBuffAt('dew_sprite', lv).healIn - (d.buff.healIn[0] + d.buff.healIn[1] * (lv - 1))) < 1e-12);
    assert.ok(Math.abs(FB.setupSpecs(f, f.team, [], {}).opts.allyMod.healIn - Fan.familiarBuffAt('dew_sprite', lv).healIn) < 1e-12);
  }
  assert.deepEqual(P(Fan.familiarBuffAt('gale_owl', 0)), P(Fan.familiarBuffAt('gale_owl', 1)));   // 0 이하는 1레벨로 본다
});
