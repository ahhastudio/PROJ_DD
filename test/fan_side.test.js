'use strict';
// 전투 확장 · 곁 전투 칸 · 3단계 재화 · 해금 키 (Stage 3 Task 1)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, FB = G.FB;
const NOW = new Date(2026, 11, 2, 12).getTime();

// 끝까지 돌린다 → [사건 수, 결과, 틱 수, 피해 · 회복 합(반올림)]
const run = (bt, mods) => {
  let n = 0, d = 0;
  while (!bt.result) { const ev = FB.step(bt, 1, mods); n += ev.length; for (const e of ev) d += (e.dmg || 0) + (e.v || 0); }
  return [n, bt.result, bt.tick, Math.round(d)];
};
const goldenFan = () => {
  const f = Fan.starter(Fan.newGame(1, NOW), 5);
  for (const id of f.team) { f.heroes[id].lv = 80; f.heroes[id].tier = 1; }
  return f;
};
const GOD = { mul: k => (k === 'enemyHp' ? 1000 : 1), flag: k => k === 'godMode' };
const TIDE5 = ['bram', 'sunny', 'moro', 'kiki', 'pella'];

// 넓히기 전 엔진으로 잰 값(2026-12-02, Stage 3 Task 1 전). 옵션 없이 부르면 한 틱도 달라지면 안 된다.
//   2026-12-04 다시 잼: 상용 게임에서 온 값을 걷어내며 상성 · 진영 보너스 · 스킬 해금 · 적 레벨 · 첨탑 난도를 바꿨다(엔진은 그대로).
test('fb_no_opts_unchanged', () => {
  const f = goldenFan();
  assert.deepEqual(P(run(FB.fromStage(f, '1-12', 7, { autoUlt: true }))), [30, 'win', 24, 8417]);
  assert.deepEqual(P(run(FB.fromStage(f, '5-40', 7, { autoUlt: true }))), [223, 'win', 115, 91372]);
  assert.deepEqual(P(run(FB.fromSetup(f, f.team, Fan.spireFloorEnemies('main', 50), 7, { autoUlt: true }))), [255, 'lose', 124, 131693]);
  assert.deepEqual(P(run(FB.fromStage(f, '5-40', 7))), [240, 'lose', 157, 89381]);
});

test('fb_specs_deterministic', () => {
  const f = Fan.newState(1);
  Fan.addCopy(f, 'sunny'); f.heroes.sunny.lv = 100; f.heroes.sunny.tier = 2;
  const sp = FB.heroSpec('sunny', 100, 2);
  assert.deepEqual(P(sp.stats), P(Fan.statsAt(f, 'sunny', 100)));
  assert.equal(sp.ref, 'sunny'); assert.equal(sp.faction, FD.HERO.sunny.faction);
  for (let n = 0; n < 4; n++) assert.equal(sp.skills[n].lv, Fan.skillLevel(f, 'sunny', n));
  const sp2 = FB.heroSpec('sunny', 100, 2, 3, { mod: { atk: 0.1 } });
  assert.equal(sp2.pos, 3); assert.equal(sp2.mod.atk, 0.1);
  const mk = () => FB.fromSpecs(TIDE5.map((id, i) => FB.heroSpec(id, 100, 2, i)), ['heidel', 'grom', 'pip'].map((id, i) => FB.heroSpec(id, 120, 3, i)), 9, { autoUlt: true });
  const a = mk(), b = mk(), ea = [], eb = [];
  while (!a.result) ea.push(...FB.step(a, 1));
  while (!b.result) eb.push(...FB.step(b, 1));
  assert.ok(ea.length > 10);
  assert.deepEqual(P(ea), P(eb));
});

test('fb_start_state_carry', () => {
  const allies = TIDE5.map((id, i) => FB.heroSpec(id, 50, 1, i));
  const foes = [FB.heroSpec('heidel', 50, 1, 0), FB.heroSpec('grom', 50, 1, 1)];
  const bt = FB.fromSpecs(allies, foes, 1, { start: { a: { bram: { hp: 0.4, energy: 700 }, sunny: { hp: 0 } }, f: [0.5, null] } });
  const [u0, u1, u2] = bt.allies;
  assert.equal(u0.hp, Math.round(u0.maxHp * 0.4));
  assert.equal(u0.energy, 700);
  assert.equal(u1.hp, 1);
  assert.equal(u2.hp, u2.maxHp); assert.equal(u2.energy, 0);
  assert.equal(bt.foes[0].hp, Math.round(bt.foes[0].maxHp * 0.5));
  assert.equal(bt.foes[1].hp, bt.foes[1].maxHp);
});

test('fb_allymod_additive_team_bonus', () => {
  const allies = TIDE5.map((id, i) => FB.heroSpec(id, 60, 1, i));
  const foes = [FB.heroSpec('heidel', 60, 1, 0)];
  const bt = FB.fromSpecs(allies, foes, 1, { allyMod: { atk: 0.10 } });
  for (let i = 0; i < 5; i++) {
    const s = allies[i].stats, u = bt.allies[i];
    assert.equal(u.base.atk, Math.round(s.atk * 1.34), 'atk ' + i);
    assert.equal(u.base.hp, Math.round(s.hp * 1.30), 'hp ' + i);
  }
  // 다른 키: crit 더하기 · energy · shield · steal · healIn · spec.mod(그 영웅만)
  const al2 = allies.map((s, i) => (i === 0 ? Object.assign({}, s, { mod: { atk: 0.05, def: 0.5, energy: 100 } }) : s));
  const bt2 = FB.fromSpecs(al2, foes, 1, { allyMod: { crit: 0.1, energy: 200, shield: 0.2, steal: 0.15, healIn: 0.3, spd: 0.1 } });
  const u = bt2.allies[0], s0 = allies[0].stats;
  assert.equal(u.base.atk, Math.round(s0.atk * 1.29));
  assert.equal(u.base.def, Math.round(s0.def * 1.5));
  assert.ok(Math.abs(u.base.crit - (s0.crit + 0.1)) < 1e-9);
  assert.ok(Math.abs(u.base.spd - s0.spd * 1.1) < 1e-9);
  assert.equal(u.energy, 300); assert.equal(bt2.allies[1].energy, 200);
  const sh = u.st.find(x => x.fx === 'shield'), ls = u.st.find(x => x.fx === 'lifesteal');
  assert.equal(sh.v, Math.round(u.maxHp * 0.2)); assert.ok(ls && ls.v === 0.15 && ls.left >= 90);
  u.hp = 10;
  const got = FB.heal(bt2, u, u, 100);
  assert.equal(got, 130);
  // 적 쪽에는 allyMod가 안 간다
  assert.equal(bt2.foes[0].energy, 0);
  // ks: 시작 에너지 + 궁극기 배율
  const al3 = allies.map((s, i) => (i === 0 ? Object.assign({}, s, { ks: { ultMul: 1.2, energy: 250 } }) : s));
  const bt3 = FB.fromSpecs(al3, foes, 1);
  assert.equal(bt3.allies[0].energy, 250); assert.equal(bt3.allies[0].ultMul, 1.2);
});

test('fb_familiar_casts_every', () => {
  const allies = TIDE5.map((id, i) => FB.heroSpec(id, 20, 0, i));
  const foes = [FB.heroSpec('heidel', 20, 0, 0)];
  const parts = FD.parseKit('atk_up@allies*0.05/2')[0].parts;
  const bt = FB.fromSpecs(allies, foes, 3, { mods: GOD, familiar: { id: 'test_fam', parts, every: 10, atk: 100 } });
  assert.ok(bt.fam && bt.fam.key === 'fam');
  assert.ok(!bt.units.includes(bt.fam) && !bt.allies.includes(bt.fam));
  const ev = [];
  while (!bt.result) ev.push(...FB.step(bt, 1, GOD));
  assert.equal(bt.tick, FB.K.LIMIT);
  const fam = ev.filter(e => e.t === 'fam');
  assert.equal(fam.length, 9);
  assert.equal(fam[0].key, 'test_fam'); assert.equal(fam[0].k, 100);
  assert.ok(!ev.some(e => e.dst === 'fam'), '동반수는 대상이 아니다');
  // 피해를 주는 동반수: 피해는 아군 피해 합에 든다
  const p2 = FD.parseKit('dmg@foes*1')[0].parts;
  const b2 = FB.fromSpecs(allies, foes, 3, { mods: GOD, familiar: { id: 'x', parts: p2, every: 5, atk: 500 } });
  while (!b2.result) FB.step(b2, 1, GOD);
  assert.ok(b2.fam.rec.dmg > 0);
  assert.equal(FB.damageDealt(b2), b2.allies.reduce((a, u) => a + u.rec.dmg, 0) + b2.fam.rec.dmg);
});

test('fb_end_state', () => {
  const f = goldenFan();
  const bt = FB.fromStage(f, '5-40', 7, { autoUlt: true });
  FB.step(bt, 6);
  const es = FB.endState(bt);
  for (const u of bt.allies) {
    assert.equal(es.a[u.ref].hp, u.hp / u.maxHp);
    assert.equal(es.a[u.ref].energy, u.energy);
  }
  assert.deepEqual(P(es.f), P(bt.foes.map(u => u.hp / u.maxHp)));
  while (!bt.result) FB.step(bt, 1);
  const end = FB.endState(bt);
  for (const u of bt.allies) assert.equal(end.a[u.ref].hp, u.hp / u.maxHp);
  assert.ok(FB.damageDealt(bt) > 0);
  assert.equal(FB.damageDealt(bt), bt.allies.reduce((a, u) => a + u.rec.dmg, 0));
});

test('fan_eff_keys_sum', () => {
  assert.deepEqual(P(Fan.EFF_KEYS), ['atk', 'hp', 'def', 'spd', 'crit', 'energy', 'shield', 'steal', 'healIn']);
  const m = Fan.sumEff([{ atk: 0.1, energy: 100 }, null, { atk: 0.05, healIn: 0.2, junk: 5 }]);
  assert.ok(Math.abs(m.atk - 0.15) < 1e-12); assert.equal(m.energy, 100); assert.equal(m.healIn, 0.2); assert.equal(m.hp, 0);
  assert.equal(m.junk, undefined);
});

test('side_slot_one_at_a_time', () => {
  const f = Fan.starter(Fan.newGame(1, NOW), 5);
  assert.equal(Fan.sideLive(f), null);
  const b1 = FB.fromStage(f, '1-1', 1), b2 = FB.fromStage(f, '1-2', 2);
  Fan.sideStart(f, 'delve', b1);
  assert.equal(Fan.sideLive(f).mode, 'delve'); assert.equal(Fan.sideLive(f).bt, b1);
  Fan.sideStart(f, 'duel', b2);
  assert.equal(Fan.sideLive(f).mode, 'duel'); assert.equal(Fan.sideLive(f).bt, b2);
  Fan.sideClose(f);
  assert.equal(Fan.sideLive(f), null);
  // 첨탑 칸과 따로
  assert.equal(Fan.spireLive(f), null);
});

test('unlock_stage3_catchup', () => {
  const U = Fan.UNLOCK;
  assert.deepEqual(P({ journal: U.journal, delve: U.delve, duel: U.duel, charm: U.charm, puzzle: U.puzzle, hunt: U.hunt, familiar: U.familiar, keepsake: U.keepsake }),
    { journal: '2-1', delve: '2-10', duel: '2-25', charm: '6-10', puzzle: '6-30', hunt: '8-1', familiar: '8-1', keepsake: '10-1' });
  assert.equal(Fan.UNLOCK_LATER, undefined);
  const f = Fan.starter(Fan.newGame(1, NOW), 5);
  f.best = '9-1'; f.stage = '9-1';
  const old = JSON.parse(JSON.stringify(f));
  for (const k of ['journal', 'delve', 'duel', 'charm', 'puzzle', 'hunt', 'familiar', 'keepsake']) delete old.unlocked[k];
  const s = G.Save.deserialize(G.Save.serialize({ xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: old }), NOW);
  assert.ok(s);
  for (const k of ['journal', 'delve', 'duel', 'charm', 'puzzle', 'hunt', 'familiar']) assert.equal(s.fan.unlocked[k], true, k);
  assert.ok(!s.fan.unlocked.keepsake);
});

test('save_compat_currencies', () => {
  const NEW = ['coin', 'trophy', 'medal', 'treat', 'ess1', 'ess2', 'ess3'];
  for (const c of NEW) assert.ok(FD.CURRENCIES.includes(c), c);
  const f = Fan.starter(Fan.newGame(1, NOW), 5);
  for (const c of NEW) assert.equal(f.cur[c], 0);
  const old = JSON.parse(JSON.stringify(f));
  for (const c of NEW) delete old.cur[c];
  old.cur.gold = 1234;
  const xs = G.Xiu.newState(1); xs.xiuwei = 555;
  const s = G.Save.deserialize(G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: old }), NOW);
  assert.ok(s);
  for (const c of NEW) assert.equal(s.fan.cur[c], 0, c);
  assert.equal(s.fan.cur.gold, 1234); assert.equal(s.xiu.xiuwei, 555);
  for (const c of NEW) for (const lang of ['ko', 'en', 'zh']) {
    assert.ok(G.LANG[lang]['fan.cur.' + c], lang + ' cur ' + c);
    assert.ok(G.LANG[lang]['fan.ui.cur.' + c], lang + ' ui.cur ' + c);
  }
});
