// 판타지 장비 (Task 7)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const FD = G.FD, Fan = G.Fan;
const heroOf = (type, faction) => FD.HEROES.find(h => h.type === type && (!faction || h.faction === faction));
const mkFan = id => { const f = Fan.newState(1); Fan.addCopy(f, id, 1); return f; };
const item = (f, o) => { const it = Object.assign({ uid: f.nextUid = (f.nextUid || 0) + 1, slot: 'weapon', type: 'str', q: 0, star: 0, faction: null, set: null }, o); f.gearInv.push(it); return it; };

test('make_gear: 신화 두 단계만 진영이 붙고 uid는 늘어난다', () => {
  const f = Fan.newState(1), rng = G.rng(5);
  let last = 0;
  for (let i = 0; i < 300; i++) {
    const it = Fan.makeGear(f, '1-1', rng);
    assert.ok(it.uid > last); last = it.uid;
    assert.ok(FD.GEAR.SLOTS.includes(it.slot) && FD.TYPES.includes(it.type));
    assert.strictEqual(!!it.faction, it.q >= 4);
    if (it.faction) assert.ok(FD.BASE_FACTIONS.includes(it.faction));
  }
});

test('roll_gear: 개수만큼 쌓고 결정적이며 대기분을 변환한다', () => {
  const a = Fan.newState(3), b = Fan.newState(3);
  a.stats.gearPending = 2;
  Fan.rollGear(a, 3); Fan.rollGear(b, 5);
  assert.strictEqual(a.gearInv.length, 5);
  assert.strictEqual(a.stats.gearPending, 0);
  assert.deepStrictEqual(P(a.gearInv), P(b.gearInv));
});

test('type_lock: 지능 장비는 탱커에게 안 들어간다', () => {
  const tank = heroOf('str'), f = mkFan(tank.id);
  const it = item(f, { type: 'int' });
  assert.strictEqual(Fan.equip(f, tank.id, it.uid), false);
  const ok = item(f, { type: 'str' });
  assert.strictEqual(Fan.equip(f, tank.id, ok.uid), true);
  assert.strictEqual(f.heroes[tank.id].gear.weapon, ok.uid);
});

test('equip_moves: 다른 영웅이 낀 장비는 옮겨 온다', () => {
  const a = heroOf('str'), b = FD.HEROES.find(h => h.type === 'str' && h.id !== a.id), f = mkFan(a.id);
  Fan.addCopy(f, b.id, 1);
  const it = item(f, {});
  Fan.equip(f, a.id, it.uid); Fan.equip(f, b.id, it.uid);
  assert.strictEqual(f.heroes[a.id].gear.weapon, undefined);
  assert.strictEqual(f.heroes[b.id].gear.weapon, it.uid);
  Fan.unequip(f, b.id, 'weapon');
  assert.strictEqual(f.heroes[b.id].gear.weapon, undefined);
});

test('faction_bonus: 같은 신화 장비를 같은 진영이 끼면 1.3배', () => {
  const h = heroOf('str', FD.BASE_FACTIONS[0]);
  const it = { slot: 'weapon', type: 'str', q: 4, star: 0, faction: h.faction, set: null };
  const same = Fan.itemStats(it, h.faction), other = Fan.itemStats(it, FD.BASE_FACTIONS[1]), wand = Fan.itemStats(it, 'wanderer');
  assert.ok(Math.abs(same.atk / other.atk - 1.3) < 0.03);
  assert.strictEqual(wand.atk, other.atk);
});

test('star_cap_5: 별은 5까지, 강화석과 골드를 쓴다', () => {
  const h = heroOf('str'), f = mkFan(h.id), it = item(f, { q: 1 });
  assert.strictEqual(Fan.starRise(f, it.uid), false);   // 재료 없음
  f.cur.stone = 1e6; f.cur.gold = 1e9;
  const cost = FD.GEAR.starCost(1, 1);
  Fan.starRise(f, it.uid);
  assert.strictEqual(f.cur.stone, 1e6 - cost.stone);
  assert.strictEqual(f.cur.gold, 1e9 - cost.gold);
  for (let i = 0; i < 10; i++) Fan.starRise(f, it.uid);
  assert.strictEqual(it.star, 5);
  assert.strictEqual(Fan.starRise(f, it.uid), false);
});

test('auto_equip_best: 칸마다 맞는 유형 중 가장 센 것', () => {
  const h = heroOf('str'), f = mkFan(h.id);
  const lo = item(f, { q: 1 }), hi = item(f, { q: 3 }), wrong = item(f, { q: 5, type: 'int' });
  const head = item(f, { slot: 'head', q: 2 });
  Fan.autoEquip(f, h.id);
  assert.strictEqual(f.heroes[h.id].gear.weapon, hi.uid);
  assert.strictEqual(f.heroes[h.id].gear.head, head.uid);
  assert.notStrictEqual(f.heroes[h.id].gear.weapon, wrong.uid);
  assert.ok(lo);
});

test('dismantle_skips_equipped: 낀 것은 건너뛰고 강화석을 준다', () => {
  const h = heroOf('str'), f = mkFan(h.id);
  const a = item(f, { q: 2 }), b = item(f, { q: 0 });
  Fan.equip(f, h.id, a.uid);
  const r = Fan.dismantle(f, [a.uid, b.uid]);
  assert.ok(r.stone > 0);
  assert.strictEqual(f.cur.stone, r.stone);
  assert.deepStrictEqual(P(f.gearInv.map(x => x.uid)), [a.uid]);
});

const raw = it => Fan.itemStats(it, FD.HERO[heroOf('str').id].faction).atk;
test('stats_include_gear + set: 장비 합이 능력치에 들어가고 세트가 얹힌다', () => {
  const h = heroOf('str'), f = mkFan(h.id);
  const base = Fan.stats(f, h.id);
  const w = item(f, { q: 2, set: 'duelist' });
  Fan.equip(f, h.id, w.uid);
  const one = Fan.stats(f, h.id);
  assert.strictEqual(one.atk, base.atk + Fan.itemStats(w, h.faction).atk);
  const w2 = item(f, { slot: 'head', q: 2, set: 'duelist' });
  Fan.equip(f, h.id, w2.uid);
  assert.strictEqual(Fan.gearStats(f, h.id).atk, Math.round(raw(w) * 1.08));
  const w3 = item(f, { slot: 'chest', q: 2, set: 'duelist' }), w4 = item(f, { slot: 'boots', q: 2, set: 'duelist' });
  Fan.equip(f, h.id, w3.uid); Fan.equip(f, h.id, w4.uid);
  const g = Fan.gearStats(f, h.id);
  assert.strictEqual(g.atk, Math.round(raw(w) * 1.16));
  assert.ok(Math.abs(g.crit - 0.10) < 1e-9);
});

test('dismantle_dedup: 같은 uid를 두 번 줘도 한 번만 센다', () => {
  const h = heroOf('str'), f = mkFan(h.id), a = item(f, { q: 2 });
  assert.strictEqual(Fan.dismantle(f, [a.uid, a.uid]).stone, 15);
  assert.strictEqual(f.cur.stone, 15);
});
