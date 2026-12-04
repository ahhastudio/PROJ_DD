'use strict';
// 판타지 「방치 용사단」 데이터 (Task 2): 진영 · 영웅 60 · 스킬 부품 · 각성 사다리 · 스테이지 · 장비 · 언어 키
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const BT = require('./banned_terms');
const G = loadAll();
const FD = G.FD || {};
const count = (arr, f) => arr.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const BASE = () => FD.FACTIONS.filter(f => f !== 'wanderer');

test('fd_exists', () => { assert.ok(G.FD, 'G.FD 없음'); });

test('factions: 4 original base factions + wanderer', () => {
  assert.equal(FD.FACTIONS.length, 5);
  assert.equal(FD.FACTIONS[4], 'wanderer');
  for (const f of BASE()) for (const bad of ['dawn', 'wild', 'grove', 'grave', 'light', 'brute', 'forest', 'undead', 'astral', 'abyss'])
    assert.ok(!f.includes(bad), f);
  for (const f of FD.FACTIONS) assert.ok(FD.FACTION_META[f] && /^#[0-9a-f]{6}$/i.test(FD.FACTION_META[f].color), f);
});

test('heroes: 60 with unique ids', () => {
  assert.equal(FD.HEROES.length, 60);
  assert.equal(new Set(FD.HEROES.map(h => h.id)).size, 60);
});

test('heroes per faction: 12 each base faction, 12 wanderers', () => {
  assert.deepStrictEqual(P(count(FD.HEROES, h => h.faction)), P(Object.fromEntries(FD.FACTIONS.map(f => [f, 12]))));
});

test('heroes per role: mage 13 ranger 13 tank 12 support 11 warrior 11', () => {
  assert.deepStrictEqual(P(count(FD.HEROES, h => h.role)), { mage: 13, ranger: 13, tank: 12, support: 11, warrior: 11 });
  assert.deepStrictEqual(P(FD.ROLES).sort(), ['mage', 'ranger', 'support', 'tank', 'warrior']);
});

test('heroes per rarity: r 6 sr 10 ssr 32 wanderer 12 (wanderers only)', () => {
  assert.deepStrictEqual(P(count(FD.HEROES, h => h.rarity)), { r: 6, sr: 10, ssr: 32, wanderer: 12 });
  for (const h of FD.HEROES) assert.equal(h.rarity === 'wanderer', h.faction === 'wanderer', h.id);
});

test('types: str/agi/int follow role', () => {
  assert.deepStrictEqual(P(FD.TYPES), ['str', 'agi', 'int']);
  const ok = { tank: ['str'], warrior: ['str', 'agi'], ranger: ['agi'], mage: ['int'], support: ['int'] };
  for (const h of FD.HEROES) assert.ok(ok[h.role].includes(h.type), h.id);
});

test('base stats are positive numbers', () => {
  for (const h of FD.HEROES) for (const k of ['hp', 'atk', 'def', 'spd']) assert.ok(h.base[k] > 0 && Number.isFinite(h.base[k]), h.id + k);
});

test('every hero has 4 skills unlocking at 1/10/30/70', () => {
  for (const h of FD.HEROES) {
    assert.equal(h.skills.length, 4, h.id);
    assert.deepStrictEqual(P(h.skills.map(s => s.unlock)), [1, 10, 30, 70], h.id);
    assert.deepStrictEqual(P(h.skills.map(s => s.kind)), ['ult', 'active', 'passive', 'passive'], h.id);
    h.skills.forEach((s, n) => assert.equal(s.key, `fan.sk.${h.id}.${n}`));
    for (const s of h.skills.slice(2)) assert.ok(FD.TRIGGERS.includes(s.on), h.id + ' trigger ' + s.on);
    assert.ok(h.skills[1].cd > 0, h.id + ' cd');
  }
});

test('every part fx is in SKILL_FX, target is known, numbers finite', () => {
  for (const h of FD.HEROES) for (const s of h.skills) {
    assert.ok(s.parts.length >= 1, h.id);
    for (const p of s.parts) {
      assert.ok(FD.SKILL_FX[p.fx], `${h.id}: ${p.fx}`);
      assert.ok(FD.TARGETS.includes(p.tgt), `${h.id}: ${p.tgt}`);
      for (const k of ['v', 'dur', 'n', 'p']) if (k in p) assert.ok(Number.isFinite(p[k]), `${h.id}.${p.fx}.${k}`);
    }
  }
});

test('skill-part library ~40 and every part is used by some hero', () => {
  const fx = Object.keys(FD.SKILL_FX);
  assert.ok(fx.length >= 36 && fx.length <= 44, 'fx count ' + fx.length);
  const used = new Set(FD.HEROES.flatMap(h => h.skills.flatMap(s => s.parts.map(p => p.fx))));
  for (const k of fx) { assert.ok(used.has(k), 'unused ' + k); assert.equal(FD.SKILL_FX[k], 'fan.fx.' + k); }
});

test('same role + faction never share a part list', () => {
  const seen = {};
  for (const h of FD.HEROES) {
    const sig = h.skills.map(s => s.parts.map(p => p.fx).join(',')).join('|');
    const k = h.role + '/' + h.faction + '/' + sig;
    assert.ok(!seen[k], `${h.id} = ${seen[k]}`);
    seen[k] = h.id;
  }
});

// 다른 게임의 등급 이름은 해시로만(test/banned_terms.js)
const TIER_WORDS = ['6.ba29297b6c4f8486', '6.ad883743f3455653', '6.2ea802eeb4485cf3'];

test('awaken ladder: 9 steps + 4 stars, caps and cumulative copies', () => {
  const T = FD.TIERS;
  assert.equal(T.length, 13);
  assert.equal(new Set(T.map(t => t.id)).size, 13);
  assert.deepStrictEqual(P([...new Set(T.map(t => t.cap))]), [50, 70, 90, 110, 130, 150, 170, 190, 230]);
  for (let i = 1; i < T.length; i++) assert.ok(T[i].cap >= T[i - 1].cap, 'cap order ' + i);
  const sum = n => T.slice(0, n).reduce((s, t) => s + t.copies, 0);
  assert.equal(T[8].id, 'apex'); assert.equal(T[8].cap, 230);
  assert.equal(sum(9), 10, 'copies to top step');
  assert.equal(sum(13), 22, 'copies to star 4');
  assert.deepStrictEqual(P(T.slice(9).map(t => t.star)), [1, 2, 3, 4]);
  assert.deepStrictEqual(P(T.slice(0, 9).map(t => t.star)), [0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(FD.RARITY.r.maxTier, 3, 'R caps at seasoned (index 3, max level 110)');
  assert.equal(FD.TIERS[FD.RARITY.r.maxTier].cap, 110);
  assert.equal(FD.RARITY.ssr.maxTier, 12);
  assert.equal(FD.RARITY.wanderer.maxTier, 12);
  for (const t of T) assert.ok(!t.id.includes('elite') && !t.id.endsWith('_p'), t.id);
  assert.deepStrictEqual(BT.findSub(T.map(t => t.id).join(' '), TIER_WORDS), []);
});

test('advantage: 4-way wheel, no reverse, no self', () => {
  const B = BASE();
  assert.equal(B.length, 4);
  for (let i = 0; i < 4; i++) {
    assert.equal(FD.advantage(B[i], B[(i + 1) % 4]), 1, B[i]);
    assert.equal(FD.advantage(B[(i + 1) % 4], B[i]), 0);
    assert.equal(FD.advantage(B[i], B[i]), 0);
    assert.equal(FD.advantage(B[i], B[(i + 2) % 4]), 0);
  }
  assert.equal(FD.ADV.dmg, 0.30); assert.equal(FD.ADV.hit, 0.15);
});

test('wanderer has no advantage over or from anyone', () => {
  for (const f of FD.FACTIONS) { assert.equal(FD.advantage('wanderer', f), 0, f); assert.equal(FD.advantage(f, 'wanderer'), 0, f); }
});

test('teamBonus table (atk/hp)', () => {
  const [a, b, c, d] = BASE();
  assert.deepStrictEqual(P(FD.teamBonus([a, b, c, d, a])), { atk: 0.05, hp: 0.05 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, b, b, c])), { atk: 0.08, hp: 0.08 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, b, c])), { atk: 0.12, hp: 0.12 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, b, b])), { atk: 0.16, hp: 0.16 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, a, b])), { atk: 0.18, hp: 0.24 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, a, a])), { atk: 0.24, hp: 0.30 });
  assert.deepStrictEqual(P(FD.teamBonus([a, b, c, d, null])), { atk: 0, hp: 0 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, null, null])), { atk: 0.12, hp: 0.12 });
});

test('teamBonus counts wanderers as wildcards (best assignment)', () => {
  const [a, b, c, d] = BASE(), w = 'wanderer';
  assert.deepStrictEqual(P(FD.teamBonus([a, a, w, b, c])), { atk: 0.12, hp: 0.12 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, b, w])), { atk: 0.18, hp: 0.24 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, b, b, w])), { atk: 0.16, hp: 0.16 });
  assert.deepStrictEqual(P(FD.teamBonus([w, w, w, w, w])), { atk: 0.24, hp: 0.30 });
  assert.deepStrictEqual(P(FD.teamBonus([a, b, c, d, w])), { atk: 0.05, hp: 0.05 });
});

test('stageList: 15+25+35+45x17 = 840, boss last, elite every 4', () => {
  const L = FD.stageList();
  assert.equal(L.length, 840);
  const per = count(L, s => s.ch);
  assert.equal(Object.keys(per).length, 20);
  assert.equal(per[1], 15); assert.equal(per[2], 25); assert.equal(per[3], 35);
  for (let ch = 4; ch <= 20; ch++) assert.equal(per[ch], 45);
  for (const s of L) {
    assert.equal(s.id, `${s.ch}-${s.st}`);
    assert.equal(s.boss, s.st === per[s.ch], s.id);
    assert.equal(s.elite, s.st % 4 === 0 && !s.boss, s.id);
  }
  assert.equal(L[0].id, '1-1'); assert.equal(L[839].id, '20-45');
});

// 권장 전투력은 실제 적 무리에서 나온다(Task 14) → 정예 · 보스 뒤에는 다시 낮아질 수 있다.
test('stagePower: bosses climb, boss tops its chapter, elites spike, normal stages barely dip', () => {
  const L = FD.stageList(), sp = s => FD.stagePower(s.id);
  const boss = L.filter(s => s.boss);
  for (let k = 1; k < boss.length; k++) assert.ok(sp(boss[k]) > sp(boss[k - 1]), boss[k].id);
  for (const b of boss) assert.equal(Math.max(...L.filter(s => s.ch === b.ch).map(sp)), sp(b), b.id);
  let prev = 0;
  for (let i = 1; i < L.length; i++) {
    const s = L[i];
    if (s.elite) assert.ok(sp(s) > sp(L[i - 1]), s.id);
    if (s.elite || s.boss) continue;
    assert.ok(sp(s) >= prev * 0.98, s.id);
    prev = sp(s);
  }
});

test('stageEnemies: known monsters, unique positions, boss & strong tiers', () => {
  assert.deepStrictEqual(P(FD.MONSTER_KEYS), ['slime', 'goblin', 'wolf', 'bat', 'spider', 'skeleton', 'shroom', 'golem', 'imp']);
  assert.equal(FD.BOSS_KEYS.length, 20);
  assert.equal(new Set(FD.BOSS_KEYS).size, 20);
  for (const k of FD.BOSS_KEYS) assert.ok(FD.MONSTER_KEYS.includes(FD.BOSSES[k].body), k);
  for (const s of FD.stageList()) {
    const E = FD.stageEnemies(s.id);
    assert.ok(E.length >= (s.id === '1-1' ? 1 : 2) && E.length <= 5, s.id);   // 1-1은 튜토리얼(한 마리)
    assert.equal(new Set(E.map(e => e.pos)).size, E.length);
    for (const e of E) {
      assert.ok(e.pos >= 0 && e.pos <= 4 && e.lv >= 1, s.id);
      assert.ok(FD.MONSTERS[e.mon] || FD.BOSSES[e.mon], s.id + e.mon);
      assert.ok(FD.FACTIONS.includes(e.faction), s.id);
    }
    const bosses = E.filter(e => e.tier === 'boss');
    if (s.boss) { assert.equal(bosses.length, 1, s.id); assert.equal(bosses[0].mon, FD.BOSS_KEYS[s.ch - 1]); }
    else assert.equal(bosses.length, 0, s.id);
    if (s.elite) assert.ok(E.some(e => e.tier === 'strong'), s.id);
  }
  assert.equal(FD.stageEnemies('99-1'), null);
});

test('monster & boss kits parse into known parts', () => {
  for (const m of [...Object.values(FD.MONSTERS), ...Object.values(FD.BOSSES)]) {
    assert.ok(FD.ROLES.includes(m.role));
    for (const s of m.skills) for (const p of s.parts) assert.ok(FD.SKILL_FX[p.fx] && FD.TARGETS.includes(p.tgt), p.fx);
  }
  for (const k of FD.BOSS_KEYS) assert.ok(FD.BOSS_PATTERNS.includes(FD.BOSSES[k].pattern), k);
});

test('gear: 4 slots, 6 qualities, faction imprint on top two, star cost', () => {
  const GR = FD.GEAR;
  assert.deepStrictEqual(P(GR.SLOTS), ['weapon', 'head', 'chest', 'boots']);
  assert.equal(GR.QUALITY.length, 6);
  assert.deepStrictEqual(P(GR.QUALITY.map(q => !!q.faction)), [false, false, false, false, true, true]);
  for (let i = 1; i < 6; i++) assert.ok(GR.QUALITY[i].mul > GR.QUALITY[i - 1].mul);
  assert.equal(GR.factionBonus, 0.2);
  assert.equal(GR.MAX_STAR, 6);
  for (let q = 0; q < 6; q++) {
    let prev = 0;
    for (let s = 1; s <= 6; s++) { const c = GR.starCost(q, s); assert.ok(c.stone > prev && c.gold > 0); prev = c.stone; }
    assert.equal(GR.starCost(q, 7), null); assert.equal(GR.starCost(q, 0), null);
  }
  assert.ok(GR.SETS.length >= 3);
  for (const q of GR.QUALITY) assert.ok(!q.id.includes('elite') && !q.id.endsWith('_p'), q.id);
  assert.deepStrictEqual(BT.findSub(GR.QUALITY.map(q => q.id).join(' '), TIER_WORDS), []);
});

test('core lists: currencies, skill unlock, formation', () => {
  assert.deepStrictEqual(P(FD.SKILL_UNLOCK), [1, 10, 30, 70]);
  assert.equal(FD.SKILL_LV_STEP, 25);
  assert.deepStrictEqual(P(FD.FRONT), [0, 1]); assert.deepStrictEqual(P(FD.BACK), [2, 3, 4]);
  for (const c of ['gold', 'xp', 'dust', 'dia', 'badge']) assert.ok(FD.CURRENCIES.includes(c), c);
});

test('every fantasy text key exists in ko, en, zh', () => {
  const keys = FD.textKeys();
  assert.ok(keys.length > 400, 'keys ' + keys.length);
  for (const k of keys) for (const l of ['ko', 'en', 'zh']) assert.ok(G.LANG[l][k], `${l}:${k}`);
  for (const h of FD.HEROES) assert.ok(keys.includes('fan.bio.' + h.id) && keys.includes('fan.hero.' + h.id));
});

// 금지어는 해시로만 둔다(test/banned_terms.js). 다른 게임의 고유 용어 · 영웅 이름이 저장소에 글자로 남지 않게.
const BANNED_TERMS = [
  '3.528d829bd4dd5110', '6.e3677635d58ff95e', '6.34a7065a2e12eb81', '7.0f9d030be8b90597', '7.60a0f78b507f6249',
  '9.759c787169ec7c0d', '9.7530c5b82764d1d4', '9.0cbb043abe19b54d', '8.4b20b1dbf49b1077', '11.16188fca10e34d2a',
  '11.d4da3f49bf2cdc78', '6.8f09a1d5bacc5efc', '6.96ef50b6513e10da', '9.1dd011be626308f6', '9.1a2fc26dc7ea5a2a',
  '9.0a5a9bb73d93fca8', '9.3d443d939eda26e3', '9.d9e15dc426dd9979', '12.5410e90e0671c181', '12.83dfba5f85d7d275',
  '11.1a4fd7346a750f02', '8.cfee7c93184525ae', '9.f61e4e48a0a3ce63', '6.ad883743f3455653', '8.db1302dd48c5eed0',
  '3.7b84b85b6254e540', '2.114c9cd3dd2523bb', '2.40632debe5689f41', '3.9ee22c8536d3503a', '5.5a2315873c845991'];
const FAMOUS_NAMES = [
  '7.b84768373e3b4256', '6.837dbfe793d67b89', '6.2f45e2d1724a03cc', '7.ede7518e42387ff5', '5.4ce5019f09edebc7',
  '6.afbacf1af0b52c78', '7.0b7adde37e9ecd3f', '6.cd12fd0413446cc0', '8.72de75f9213ff6da', '7.1af4d15ee5074785',
  '4.82f73688562e8d25', '4.c414821446e02131', '6.c00f8e6ffdf28574', '5.184ebace4e094685', '6.c2434bee5b79318a',
  '6.711c1a9c1073273b', '6.409812079dd0cdf6', '6.bb106d98825cceab', '6.633adc60d49c8df1', '7.d1c8ba0a570506e6',
  '8.da2da8e71c82b18a', '5.da81458664041ac8', '6.65fd7f7b67bc66b1', '6.2ef72b22bdb62eb7', '7.7ef48ed8016fae95',
  '8.6c264ecaa16df389', '5.90a11770ea85b775', '5.605cf8fdfecad1f2', '3.d5b29a2023438cf4', '5.3be3c01ad6eb009a',
  '4.f84b46f620ec7487', '5.5d54e93698f593da', '5.659733e7c3ab2cab', '5.90300752de752552', '6.09ed828c9d964724',
  '4.a643d9e6a6fd255f', '6.adeb6cdbf27ccc6b', '5.31901a845a4a8964', '4.f30fc0e061eba665', '6.cf6ef33629d7a5ff',
  '8.234d59b1b92c07ab', '6.6d809b4f1a434d31', '7.af79c6e6f32ff9b7', '5.44897879729cdd2b', '5.db9763c0e62cb499',
  '5.de48958e56b0c5b2', '6.d4d2a85a6a4fab5c', '6.2c41bc6d26a9fdec', '5.062b15b28eed83d8', '6.39396e675acf56d8',
  '6.7646ba9172420a59', '8.1376dfbcf23d04a3', '6.0f08a64b9e776377', '5.35d0a1b4fcc65795', '6.befa156f0283eb00',
  '6.f6274d9892026fe4', '5.f131189fb6da4541', '4.be0f73f6abdfab62', '8.5059c4963f42a866', '5.0aa5bb48b648f613',
  '7.b983e26b1409ccf1', '6.fdc3cef42d540a5d', '6.83d02a71ed6fcb77', '6.288aa2a8991efe00', '6.0c222c470c8d4784',
  '5.25b9e9e939e4e2c8', '6.b114cb8d493431b0', '5.7ff9b4cceb05c758', '5.5fc6b6a518032ad4', '7.dd48111024a131a8',
  '6.88e8e6eab1ad1272', '6.2bcc97e447ede4f4', '6.4417c346a7ff9146', '4.3f7901765c11a723', '7.014c78ccfb944876',
  '6.85c1a578a148c3d1', '7.c591b365cb08b1d3', '5.84d19cb2883ba09f', '7.c06a51cad6cba8f3', '6.719de1183faf7387',
  '5.a19d126e91d01af4', '6.ac70fba0e5335146', '4.8366a2d79bd686c8', '5.90999d78e4fc250d', '4.41b3819e91a45c10',
  '8.e134bc67be87c786', '5.766f9c920dd9eeec', '5.889d31d0432af77d', '5.96de3175edddf117', '7.133344f1b7e50772',
  '6.1c0d4e19d2673ccd', '6.afe9dd2df02c4b32', '7.1a0619f66ec12b82', '7.9f3cfd576cf4a401', '8.1b153f1adc4d8029',
  '5.f67388a4c0439d4c', '7.9e06939184b80a90', '6.0a1a9e691fcab833', '6.327843dbe2874de5', '5.2a20a21c47adb7c0',
  '4.c9e2048518f4eff3', '6.7b84cc4655a06af2'];

test('uniqueness: no banned terms in fantasy data or text', () => {
  const fanText = l => Object.entries(G.LANG[l]).filter(([k]) => k.startsWith('fan.')).map(([k, v]) => k + '=' + v).join('\n');
  const blob = JSON.stringify(FD) + '\n' + fanText('ko') + '\n' + fanText('en');
  assert.deepStrictEqual(BT.findSub(blob, BANNED_TERMS), []);
});

test('uniqueness: hero names do not reuse known hero names of that game', () => {
  const names = FD.HEROES.map(h => G.LANG.en['fan.hero.' + h.id]).join(' | ');
  assert.deepStrictEqual(BT.findWord(names, FAMOUS_NAMES), []);
});

test('banned-term hashing finds substrings, spaced terms and whole words', () => {
  const sub = [BT.entry('ab cd'), BT.entry('xyz')], word = [BT.entry('kim'), BT.entry('trainer.exe')];
  assert.deepStrictEqual(BT.findSub('--ab cdef--', sub).length, 1);
  assert.deepStrictEqual(BT.findSub('wxyzw', sub).length, 1);
  assert.deepStrictEqual(BT.findSub('ab, cd · xy z', sub), []);
  assert.deepStrictEqual(BT.findWord('Kim | Joe', word).length, 1);
  assert.deepStrictEqual(BT.findWord('kimchi', word), []);
  assert.deepStrictEqual(BT.findWord('run trainer.exe now', word).length, 1);
  assert.ok(BANNED_TERMS.length >= 30 && FAMOUS_NAMES.length >= 100);
});

test('uniqueness: no Trial / Raid words in fantasy text; boon and charm names differ', () => {
  for (const l of ['ko', 'en', 'zh']) for (const [k, v] of Object.entries(G.LANG[l])) {
    if (k.startsWith('fan.')) assert.ok(!/\b(trials?|raid\w*)\b/i.test(v), l + ':' + k + '=' + v);
  }
  for (const l of ['ko', 'en', 'zh']) for (const b of FD.BOONS) for (const c of FD.CHARMS) {
    assert.notEqual(G.LANG[l]['fan.boon.' + b.id], G.LANG[l]['fan.cm.' + c.id], l + ':' + b.id + '/' + c.id);
  }
});
