'use strict';
// 애장 무기 (Stage 3 Task 8)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, S = G.Save;
const IDS = FD.HEROES.filter(h => h.rarity === 'ssr').map(h => h.id);
const mk = (tier = 6, best = '10-1') => {
  const f = Fan.newState(1);
  f.best = best; Fan.syncUnlocks(f);
  Fan.addCopy(f, IDS[0]); f.heroes[IDS[0]].tier = tier;
  return f;
};
const fill = f => { f.cur.ess1 = f.cur.ess2 = f.cur.ess3 = 1e6; };

test('keepsake_gate', () => {
  assert.equal(Fan.UNLOCK.keepsake, '10-1');
  assert.equal(Fan.keepsakeOpen(mk(5), IDS[0]), false);
  assert.equal(Fan.keepsakeOpen(mk(6), IDS[0]), true);
  assert.equal(Fan.keepsakeOpen(mk(8), IDS[0]), true);
  assert.equal(Fan.keepsakeOpen(mk(6, '9-40'), IDS[0]), false);
  const a = mk(5); fill(a); assert.equal(Fan.keepsakeUp(a, IDS[0]), false);
  const b = mk(6, '9-40'); fill(b); assert.equal(Fan.keepsakeUp(b, IDS[0]), false);
  const c = mk(6); fill(c); assert.equal(Fan.keepsakeUp(c, IDS[0]), true);
  assert.equal(Fan.keepsakeLv(c, IDS[0]), 1);
  assert.equal(Fan.keepsakeUp(c, 'nobody'), false);
});

test('keepsake_costs', () => {
  assert.deepEqual(P(Fan.keepsakeCost(1)), { cur: 'ess1', n: 3 });
  assert.deepEqual(P(Fan.keepsakeCost(11)), { cur: 'ess2', n: 7 });
  assert.deepEqual(P(Fan.keepsakeCost(30)), { cur: 'ess3', n: 29 });
  assert.equal(Fan.keepsakeCost(0), null); assert.equal(Fan.keepsakeCost(31), null);
  const sum = b => { let s = 0; for (let k = b * 10 + 1; k <= b * 10 + 10; k++) s += Fan.keepsakeCost(k).n; return s; };
  assert.equal(sum(0), 120); assert.equal(sum(1), 160); assert.equal(sum(2), 200);
  let t = 0; for (let k = 1; k <= 10; k++) t += Fan.keepsakeCost(k).n;
  assert.equal(t, 120);
  // 실제로 쓴다 + 모자라면 안 오른다 + ksCost
  const f = mk(); f.cur.ess1 = 2;
  assert.equal(Fan.keepsakeUp(f, IDS[0]), false); assert.equal(f.cur.ess1, 2);
  f.cur.ess1 = 3; assert.equal(Fan.keepsakeUp(f, IDS[0]), true); assert.equal(f.cur.ess1, 0);
  const g = mk(); g.cur.ess1 = 3;
  assert.equal(Fan.keepsakeUp(g, IDS[0], { mul: k => (k === 'ksCost' ? 0.5 : 1) }), true);
  assert.equal(g.cur.ess1, 1);
  const h = mk(); fill(h); for (let i = 0; i < 40; i++) Fan.keepsakeUp(h, IDS[0]);
  assert.equal(Fan.keepsakeLv(h, IDS[0]), 30);
  assert.equal(h.cur.ess1, 1e6 - 120); assert.equal(h.cur.ess2, 1e6 - 160); assert.equal(h.cur.ess3, 1e6 - 200);
});

test('keepsake_milestones', () => {
  const f = mk(); fill(f);
  const up = n => { while (Fan.keepsakeLv(f, IDS[0]) < n) assert.ok(Fan.keepsakeUp(f, IDS[0])); return Fan.keepsakeEff(f, IDS[0]); };
  assert.deepEqual(P(up(9)), { atk: 0.09, hp: 0.09, ultMul: 1, energy: 0 });
  assert.equal(up(10).ultMul, 1.2);
  assert.equal(up(19).energy, 0);
  assert.equal(up(20).energy, 250);
  const e = up(30);
  assert.equal(e.ultMul, 1.4); assert.ok(Math.abs(e.atk - 0.4) < 1e-9); assert.ok(Math.abs(e.hp - 0.3) < 1e-9);
  const m = Fan.heroMod(f, IDS[0]);
  assert.deepEqual(P(m.ks), { ultMul: 1.4, energy: 250 });
});

test('keepsake_no_effect_is_null', () => {
  const f = mk();
  assert.equal(Fan.heroMod(f, IDS[0]), null);
  f.keepsake[IDS[0]] = 5;   // 단계 효과 없음(+10 전)
  assert.equal(Fan.heroMod(f, IDS[0]), null);
});

test('keepsake_bonded_hero', () => {
  const f = Fan.newState(1);
  f.best = '10-1'; Fan.syncUnlocks(f); f.unlocked.bond = true; fill(f);
  [120, 110, 100, 90, 80].forEach((lv, i) => { Fan.addCopy(f, IDS[i]); f.heroes[IDS[i]].tier = 8; f.heroes[IDS[i]].lv = lv; });
  const sg = IDS[5], ad = IDS[6];
  Fan.addCopy(f, sg); f.heroes[sg].tier = 6;
  Fan.addCopy(f, ad); f.heroes[ad].tier = 2;
  assert.equal(Fan.bondPut(f, 0, sg, 1), true);
  assert.equal(Fan.bondPut(f, 1, ad, 1), true);
  assert.equal(Fan.bondLevel(f), 80);
  assert.equal(Fan.levelOf(f, sg), 80);
  assert.equal(Fan.keepsakeOpen(f, sg), true);
  assert.equal(Fan.keepsakeUp(f, sg), true);
  assert.equal(Fan.keepsakeUp(f, sg), true);
  Fan.bondTake(f, 0, 2);
  assert.equal(Fan.keepsakeLv(f, sg), 2);
  // adept(tier 2): 유대 레벨이 180이어도 못 연다
  f.heroes[ad].lv = 1;
  assert.equal(Fan.keepsakeOpen(f, ad), false);
  assert.equal(Fan.keepsakeUp(f, ad), false);
  for (const id of IDS.slice(0, 5)) f.heroes[id].lv = 180;
  assert.equal(Fan.bondLevel(f), 180);
  assert.equal(Fan.keepsakeOpen(f, ad), false);
  assert.equal(Fan.keepsakeUp(f, ad), false);
});

test('keepsake_power', () => {
  const f = mk(); fill(f);
  const id = IDS[0], s0 = Fan.stats(f, id), p0 = Fan.power(f, id);
  for (let i = 0; i < 10; i++) Fan.keepsakeUp(f, id);
  const s1 = Fan.stats(f, id);
  assert.equal(s1.atk, Math.round(s0.atk * 1.1)); assert.equal(s1.hp, Math.round(s0.hp * 1.1));
  assert.equal(s1.def, s0.def);
  assert.ok(Fan.power(f, id) > p0);
});

test('keepsake_sources', () => {
  const H = Fan.HUNT.reward;
  assert.ok(H.ess2 && H.ess3);
  assert.equal(H.ess2(8), 0); assert.ok(H.ess2(9) > 0); assert.ok(H.ess2(10) > 0); assert.ok(H.ess3(10) > 0); assert.equal(H.ess3(9), 0);
});

test('save_compat_keepsake', () => {
  const f = mk(); f.keepsake = { [IDS[0]]: 12 }; f.heroes[IDS[0]].lv = 7;
  const base = () => ({ v: S.V, xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: JSON.parse(JSON.stringify(f)), wm: {}, lang: 'ko', ach: {}, seen: {}, tut: 0, settings: S.defaultSettings() });
  const load = o => S.deserialize(JSON.stringify(o), Date.now()).fan;
  let o = base(), r = load(o);
  assert.deepEqual(P(r.keepsake), { [IDS[0]]: 12 });
  o = base(); delete o.fan.keepsake; r = load(o);
  assert.deepEqual(P(r.keepsake), {}); assert.equal(r.best, '10-1');
  for (const bad of [o => { o.fan.keepsake = { nobody: 3 }; }, o => { o.fan.keepsake[IDS[0]] = 31; }, o => { o.fan.keepsake[IDS[0]] = 0; }, o => { o.fan.keepsake[IDS[0]] = 1.5; }, o => { o.fan.keepsake = 'x'; }]) {
    o = base(); bad(o); r = load(o);
    assert.deepEqual(P(r.keepsake), {}); assert.equal(r.heroes[IDS[0]].lv, 7); assert.equal(r.best, '10-1');
  }
});

test('keepsake_reaches_battle', () => {
  const FB = G.FB;
  const build = ks => {
    const f = Fan.newState(3); f.best = '10-1'; Fan.syncUnlocks(f); fill(f);
    IDS.slice(0, 5).forEach((id, i) => { Fan.addCopy(f, id); f.heroes[id].lv = 30; f.heroes[id].tier = 6; f.team[i] = id; });
    if (ks) f.keepsake[IDS[2]] = ks;
    return f;
  };
  const first = bt => bt.allies.find(u => u.ref === IDS[2]);
  // +20: 시작 에너지 250 · 궁극기 ×1.2. 없는 영웅(같은 팀 다른 칸)  — IDS[2]는 피해 궁극기(kiki)은 0 · 없음
  const b20 = FB.fromStage(build(20), '1-1', 1, {});
  assert.equal(first(b20).energy, 250); assert.equal(first(b20).ultMul, 1.2);
  const other = b20.allies.find(u => u.ref === IDS[0]);
  assert.equal(other.energy, 0); assert.equal(other.ultMul, undefined);
  const b0 = FB.fromStage(build(0), '1-1', 1, {});
  assert.equal(first(b0).energy, 0); assert.equal(first(b0).ultMul, undefined);
  // 같은 시드 · 같은 상황에서 궁극기 피해: +10(×1.2, 능력치 +10%)이 +0보다 크다
  const ultDmg = ks => {
    const bt = FB.fromStage(build(ks), '6-40', 1, { autoUlt: false });
    const u = first(bt); u.energy = 1e9;
    const before = FB.damageDealt(bt);
    assert.equal(FB.useUlt(bt, bt.allies.indexOf(u)), true);
    for (let k = 0; k < 20; k++) FB.step(bt, 0.1, Fan.NO_MODS);
    return FB.damageDealt(bt) - before;
  };
  const d0 = ultDmg(0), d10 = ultDmg(10);
  assert.ok(d0 > 0, 'ult did damage');
  assert.ok(d10 > d0, d10 + ' > ' + d0);
});

// 화면이 보이는 비용 = keepsakeUp이 실제로 빼는 비용(ksCost 배율 포함)
test('keepsake_cost_for_matches_charge', () => {
  for (const mul of [1, 0.5, 0.01]) {
    const mods = { mul: k => (k === 'ksCost' ? mul : 1), flag: () => false };
    const f = mk(); fill(f);
    for (let lv = 1; lv <= 30; lv++) {
      const c = Fan.keepsakeCostFor(lv, mods), before = f.cur[c.cur];
      assert.ok(Fan.keepsakeUp(f, IDS[0], mods));
      assert.equal(before - f.cur[c.cur], c.n, 'lv ' + lv + ' ×' + mul);
      if (mul === 1) assert.deepEqual(P(c), P(Fan.keepsakeCost(lv)));
      assert.ok(c.n >= 1);
    }
    assert.equal(Fan.keepsakeCostFor(31, mods), null);
  }
  assert.deepEqual(P(Fan.keepsakeCostFor(5)), P(Fan.keepsakeCost(5)));
});
