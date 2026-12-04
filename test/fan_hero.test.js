'use strict';
// 판타지 영웅 성장 (Task 3): 보유 · 레벨 · 각성 · 능력치 · 전투력
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const FD = G.FD || {};
const Fan = G.Fan || {};
const byRar = r => FD.HEROES.find(h => h.rarity === r).id;
const rich = fan => { for (const c of FD.CURRENCIES) fan.cur[c] = 1e12; return fan; };
const fresh = (id, copies = 0) => { const f = Fan.newState(1); Fan.addCopy(f, id, 1 + copies); return f; };

test('newState: 필드와 재화', () => {
  const f = Fan.newState(7);
  assert.equal(f.seed, 7);
  assert.equal(f.stage, '1-1'); assert.equal(f.best, '0-0');
  assert.equal(f.team.length, 5);
  for (const c of FD.CURRENCIES) assert.equal(typeof f.cur[c], 'number', c);
  assert.ok(!('scroll' in f.cur) && !('token' in f.cur));
  for (const k of ['heroes', 'bag', 'gearInv', 'daily', 'focus', 'auto', 'unlocked', 'stats', 'supplyAt', 'day', 'rs']) assert.ok(k in f, k);
  assert.ok(!('wish' in f) && !('lastClaim' in f));
  assert.equal(Fan.NO_MODS.mul('x'), 1); assert.equal(Fan.NO_MODS.flag('x'), false);
});

test('addCopy: 처음이면 영웅을 얻고 이후는 장수가 는다', () => {
  const id = byRar('ssr'), f = Fan.newState(1);
  Fan.addCopy(f, id);
  assert.deepEqual(P(f.heroes[id]), { copies: 0, tier: 0, lv: 1, star: 0, gear: {} });
  Fan.addCopy(f, id, 3);
  assert.equal(f.heroes[id].copies, 3);
});

test('새 영웅은 단계 0, 레벨 1', () => {
  const f = fresh(byRar('ssr'));
  const h = f.heroes[byRar('ssr')];
  assert.equal(h.tier, 0); assert.equal(h.lv, 1);
});

test('levelUp: 비용을 쓰고 레벨 +1, 모자라면 false', () => {
  const id = byRar('ssr'), f = fresh(id);
  assert.equal(Fan.levelUp(f, id, Fan.NO_MODS), false);
  rich(f);
  const c = Fan.levelCost(1), g0 = f.cur.gold, x0 = f.cur.xp;
  assert.ok(c.gold > 0 && c.xp > 0);
  assert.equal(Fan.levelUp(f, id, Fan.NO_MODS), true);
  assert.equal(f.heroes[id].lv, 2);
  assert.equal(f.cur.gold, g0 - c.gold); assert.equal(f.cur.xp, x0 - c.xp);
  assert.ok(Fan.levelCost(50).gold > Fan.levelCost(10).gold);
});

test('levelUp은 mods.mul(xp)를 비용에 쓰지 않는다', () => {
  const id = byRar('ssr'), f = rich(fresh(id)), x0 = f.cur.xp;
  Fan.levelUp(f, id, { mul: () => 5, flag: () => false });
  assert.equal(f.cur.xp, x0 - Fan.levelCost(1).xp);
});

test('레벨 상한은 단계 cap', () => {
  const id = byRar('ssr'), f = rich(fresh(id));
  f.heroes[id].lv = 49;
  assert.equal(Fan.canLevel(f, id), true);
  Fan.levelUp(f, id, Fan.NO_MODS);
  assert.equal(f.heroes[id].lv, 50);
  assert.equal(Fan.canLevel(f, id), false);
  const before = P(f);
  assert.equal(Fan.levelUp(f, id, Fan.NO_MODS), false);
  assert.deepEqual(P(f), before);
  f.heroes[id].tier = 2; f.heroes[id].lv = 90;   // 숙련 cap 90
  assert.equal(Fan.canLevel(f, id), false);
});

test('awaken: 장수가 모자라면 false + 상태 그대로', () => {
  const id = byRar('ssr'), f = fresh(id);
  assert.equal(Fan.awakenNeed(f, id), 1);
  const before = P(f);
  assert.equal(Fan.awaken(f, id), false);
  assert.deepEqual(P(f), before);
});

test('awaken: 장수가 있으면 단계가 오르고 장수가 준다', () => {
  const id = byRar('ssr'), f = fresh(id, 3);
  assert.equal(Fan.awaken(f, id), true);
  assert.equal(f.heroes[id].tier, 1); assert.equal(f.heroes[id].copies, 2);
  assert.equal(Fan.canLevel(f, id) || f.heroes[id].lv < FD.TIERS[1].cap, true);
});

test('awaken: 정점까지 누적 10장, ★4까지 22장', () => {
  const id = byRar('ssr');
  let f = fresh(id, 9);
  for (let i = 0; i < 9; i++) Fan.awaken(f, id);
  assert.equal(f.heroes[id].tier, 7); assert.equal(f.heroes[id].copies, 2);
  f = fresh(id, 10);
  for (let i = 0; i < 9; i++) Fan.awaken(f, id);
  assert.equal(f.heroes[id].tier, 8); assert.equal(f.heroes[id].copies, 0);
  const sum = k => FD.TIERS.slice(1, k + 1).reduce((s, t) => s + t.copies, 0);
  assert.equal(sum(8), 10); assert.equal(sum(12), 22);
  f = fresh(id, 22);
  for (let i = 0; i < 20; i++) Fan.awaken(f, id);
  assert.equal(f.heroes[id].tier, 12); assert.equal(f.heroes[id].star, 4);
  assert.equal(f.heroes[id].copies, 0);
  assert.equal(Fan.awakenNeed(f, id), null);
  f = fresh(id, 21);
  for (let i = 0; i < 20; i++) Fan.awaken(f, id);
  assert.equal(f.heroes[id].tier, 11); assert.equal(f.heroes[id].copies, 2);
});

test('awaken: 등급별 상한(FD.RARITY.maxTier)', () => {
  for (const r of ['r', 'sr', 'wanderer']) {
    const id = byRar(r), f = fresh(id, 30), max = FD.RARITY[r].maxTier;
    for (let i = 0; i < 30; i++) Fan.awaken(f, id);
    assert.equal(f.heroes[id].tier, max, r);
    assert.equal(Fan.awakenNeed(f, id), null);
    assert.equal(Fan.awaken(f, id), false);
  }
  const f = fresh(byRar('r'), 30);
  for (let i = 0; i < 30; i++) Fan.awaken(f, byRar('r'));
  assert.equal(FD.TIERS[f.heroes[byRar('r')].tier].cap, 110);
});

test('awaken: 모르는 영웅 / 미보유는 false · null', () => {
  const f = Fan.newState(1);
  assert.equal(Fan.awaken(f, 'nope'), false);
  assert.equal(Fan.awakenNeed(f, byRar('ssr')), null);
  assert.equal(Fan.levelUp(f, byRar('ssr'), Fan.NO_MODS), false);
});

test('stats: 레벨 · 단계에 따라 단조 증가', () => {
  const id = byRar('ssr'), f = fresh(id);
  let prev = Fan.stats(f, id);
  assert.equal(prev.hp, FD.HERO[id].base.hp);
  for (const lv of [2, 10, 30, 60]) {
    f.heroes[id].lv = lv;
    const s = Fan.stats(f, id);
    for (const k of ['hp', 'atk', 'def']) assert.ok(s[k] > prev[k], k + lv);
    prev = s;
  }
  f.heroes[id].tier = 1;
  const s = Fan.stats(f, id);
  assert.ok(s.hp > prev.hp && s.atk > prev.atk);
  assert.equal(typeof s.crit, 'number'); assert.equal(typeof s.spd, 'number');
});

test('stats: 장비 훅(gearStats)이 있으면 더한다', () => {
  const id = byRar('ssr'), f = fresh(id);
  const base = Fan.stats(f, id);
  Fan.gearStats = () => ({ hp: 100, atk: 10, def: 5, spd: 0, crit: 0.05 });
  try {
    const s = Fan.stats(f, id);
    assert.equal(s.hp, base.hp + 100); assert.equal(s.atk, base.atk + 10);
    assert.ok(Math.abs(s.crit - base.crit - 0.05) < 1e-9);
  } finally { delete Fan.gearStats; }
  assert.equal(Fan.stats(f, id).hp, base.hp);
});

test('power / teamPower', () => {
  const a = byRar('ssr'), b = byRar('r'), f = fresh(a);
  Fan.addCopy(f, b);
  const pa = Fan.power(f, a);
  assert.ok(pa > 0);
  f.heroes[a].lv = 30;
  assert.ok(Fan.power(f, a) > pa);
  f.team = [a, b, null, null, null];
  assert.equal(Fan.teamPower(f), Fan.power(f, a) + Fan.power(f, b));
  assert.equal(Fan.power(f, 'nope'), 0);
});

test('skillLevel: 해금 레벨 · 25레벨마다 +1', () => {
  const id = byRar('ssr'), f = fresh(id), h = f.heroes[id];
  const at = (lv, n) => { h.lv = lv; return Fan.skillLevel(f, id, n); };
  assert.equal(at(1, 0), 1);
  assert.equal(at(9, 1), 0); assert.equal(at(10, 1), 1);
  assert.equal(at(34, 1), 1); assert.equal(at(35, 1), 2);
  assert.equal(at(29, 2), 0); assert.equal(at(30, 2), 1);
  assert.equal(at(69, 3), 0); assert.equal(at(70, 3), 1);
  assert.equal(at(25, 0), 1); assert.equal(at(26, 0), 2);
});

test('canAwaken: 해금 · 장수 · 단계 끝', () => {
  const id = byRar('ssr'), f = fresh(id, 0);
  const need = Fan.awakenNeed(f, id);
  f.heroes[id].copies = need;
  assert.equal(Fan.canAwaken(f, id), false);          // 아직 잠김
  f.unlocked.awaken = true;
  assert.equal(Fan.canAwaken(f, id), true);
  f.heroes[id].copies = need - 1;
  assert.equal(Fan.canAwaken(f, id), false);
  const r = byRar('r'), g = fresh(r, 50); g.unlocked.awaken = true;
  g.heroes[r].tier = FD.RARITY.r.maxTier;
  assert.equal(Fan.canAwaken(g, r), false);           // r는 단계 끝
});

test('bestTeam: 전투력 상위 5명 · 앞줄은 탱커/전사 우선 · 빈자리 null', () => {
  const f = Fan.newState(1);
  const ids = FD.HEROES.slice(0, 8).map(h => h.id);
  ids.forEach((id, i) => { Fan.addCopy(f, id); f.heroes[id].lv = 1 + i * 5; });
  const t = Fan.bestTeam(f);
  assert.equal(t.length, 5);
  const top5 = Object.keys(f.heroes).sort((a, b) => Fan.power(f, b) - Fan.power(f, a)).slice(0, 5);
  assert.deepEqual(P(t.slice().sort()), P(top5.slice().sort()));
  const melee = top5.filter(id => ['tank', 'warrior'].includes(FD.HERO[id].role));
  for (const id of melee.slice(0, 2)) assert.ok(t.indexOf(id) < 2);
  const g = Fan.newState(1); Fan.addCopy(g, ids[0]);
  assert.deepEqual(P(Fan.bestTeam(g).filter(x => x == null).length), 4);
});
