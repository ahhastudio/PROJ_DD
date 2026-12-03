'use strict';
// 판타지 「방치 용사단」 데이터 (Task 2): 진영 · 영웅 60 · 스킬 부품 · 각성 사다리 · 스테이지 · 장비 · 언어 키
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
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

test('every hero has 4 skills unlocking at 1/11/41/61', () => {
  for (const h of FD.HEROES) {
    assert.equal(h.skills.length, 4, h.id);
    assert.deepStrictEqual(P(h.skills.map(s => s.unlock)), [1, 11, 41, 61], h.id);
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

test('awaken ladder: 9 steps + 5 stars, caps and cumulative copies', () => {
  const T = FD.TIERS;
  assert.equal(T.length, 14);
  assert.equal(new Set(T.map(t => t.id)).size, 14);
  const caps = [...new Set(T.map(t => t.cap).filter(c => c >= 100))];
  assert.deepStrictEqual(P(caps), [100, 120, 140, 160, 180, 200, 240]);
  for (let i = 1; i < T.length; i++) assert.ok(T[i].cap >= T[i - 1].cap, 'cap order ' + i);
  const sum = n => T.slice(0, n).reduce((s, t) => s + t.copies, 0);
  assert.equal(T[8].cap, 240);
  assert.equal(sum(9), 8, 'copies to top step');
  assert.equal(sum(14), 18, 'copies to star 5');
  assert.deepStrictEqual(P(T.slice(9).map(t => t.star)), [1, 2, 3, 4, 5]);
  assert.deepStrictEqual(P(T.slice(0, 9).map(t => t.star)), [0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(FD.RARITY.r.maxTier, 3, 'R caps at adept_p (index 3, max level 120)');
  assert.equal(FD.TIERS[FD.RARITY.r.maxTier].cap, 120);
  assert.equal(FD.RARITY.ssr.maxTier, 13);
  assert.equal(FD.RARITY.wanderer.maxTier, 13);
  for (const t of T) for (const bad of ['elite', 'legend', 'mythic', 'ascend']) assert.ok(!t.id.includes(bad), t.id);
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
  assert.equal(FD.ADV.dmg, 0.25); assert.equal(FD.ADV.hit, 0.25);
});

test('wanderer has no advantage over or from anyone', () => {
  for (const f of FD.FACTIONS) { assert.equal(FD.advantage('wanderer', f), 0, f); assert.equal(FD.advantage(f, 'wanderer'), 0, f); }
});

test('teamBonus table (atk/hp)', () => {
  const [a, b, c, d] = BASE();
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, b, c])), { atk: 0.10, hp: 0.10 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, b, b])), { atk: 0.15, hp: 0.15 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, a, b])), { atk: 0.15, hp: 0.20 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, a, a])), { atk: 0.20, hp: 0.25 });
  assert.deepStrictEqual(P(FD.teamBonus([a, b, c, d, a])), { atk: 0, hp: 0 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, null, null])), { atk: 0.10, hp: 0.10 });
});

test('teamBonus counts wanderers as wildcards (best assignment)', () => {
  const [a, b, c, d] = BASE(), w = 'wanderer';
  assert.deepStrictEqual(P(FD.teamBonus([a, a, w, b, c])), { atk: 0.10, hp: 0.10 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, a, b, w])), { atk: 0.15, hp: 0.20 });
  assert.deepStrictEqual(P(FD.teamBonus([a, a, b, b, w])), { atk: 0.15, hp: 0.15 });
  assert.deepStrictEqual(P(FD.teamBonus([w, w, w, w, w])), { atk: 0.20, hp: 0.25 });
  assert.deepStrictEqual(P(FD.teamBonus([a, b, c, d, w])), { atk: 0, hp: 0 });
});

test('stageList: 12+28+36+40x17 = 756, boss last, elite every 4', () => {
  const L = FD.stageList();
  assert.equal(L.length, 756);
  const per = count(L, s => s.ch);
  assert.equal(Object.keys(per).length, 20);
  assert.equal(per[1], 12); assert.equal(per[2], 28); assert.equal(per[3], 36);
  for (let ch = 4; ch <= 20; ch++) assert.equal(per[ch], 40);
  for (const s of L) {
    assert.equal(s.id, `${s.ch}-${s.st}`);
    assert.equal(s.boss, s.st === per[s.ch], s.id);
    assert.equal(s.elite, s.st % 4 === 0 && !s.boss, s.id);
  }
  assert.equal(L[0].id, '1-1'); assert.equal(L[755].id, '20-40');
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
  assert.equal(GR.factionBonus, 0.3);
  assert.equal(GR.MAX_STAR, 5);
  for (let q = 0; q < 6; q++) {
    let prev = 0;
    for (let s = 1; s <= 5; s++) { const c = GR.starCost(q, s); assert.ok(c.stone > prev && c.gold > 0); prev = c.stone; }
    assert.equal(GR.starCost(q, 6), null); assert.equal(GR.starCost(q, 0), null);
  }
  assert.ok(GR.SETS.length >= 3);
  for (const q of GR.QUALITY) for (const bad of ['elite', 'legend', 'mythic', 'ascend']) assert.ok(!q.id.includes(bad), q.id);
});

test('core lists: currencies, skill unlock, formation', () => {
  assert.deepStrictEqual(P(FD.SKILL_UNLOCK), [1, 11, 41, 61]);
  assert.equal(FD.SKILL_LV_STEP, 20);
  assert.deepStrictEqual(P(FD.FRONT), [0, 1]); assert.deepStrictEqual(P(FD.BACK), [2, 3, 4]);
  for (const c of ['gold', 'xp', 'dust', 'dia', 'badge']) assert.ok(FD.CURRENCIES.includes(c), c);
});

test('every fantasy text key exists in ko, en, zh', () => {
  const keys = FD.textKeys();
  assert.ok(keys.length > 400, 'keys ' + keys.length);
  for (const k of keys) for (const l of ['ko', 'en', 'zh']) assert.ok(G.LANG[l][k], `${l}:${k}`);
  for (const h of FD.HEROES) assert.ok(keys.includes('fan.bio.' + h.id) && keys.includes('fan.hero.' + h.id));
});

test('uniqueness: no banned terms in fantasy data or text', () => {
  const fanText = l => Object.entries(G.LANG[l]).filter(([k]) => k.startsWith('fan.')).map(([k, v]) => k + '=' + v).join('\n');
  const blob = (JSON.stringify(FD) + fanText('ko') + fanText('en')).toLowerCase();
  const banned = ['afk', 'lilith', 'tavern', 'resonat', 'crystal', 'pentagram', 'stargazer', 'celestial', 'hypogean', 'dimensional',
    'lightbearer', 'mauler', 'wilder', 'graveborn', 'signature', 'furniture', 'engraving', 'labyrinth', "king's tower", 'bounty board',
    'fast reward', 'wishlist', 'legendary', 'mythic', 'ascended', '오망성', '공명', '주점', '도서관', '별 관측소'];
  for (const w of banned) assert.ok(!blob.includes(w), w);
});

test('uniqueness: hero names do not reuse known hero names of that game', () => {
  const names = FD.HEROES.map(h => G.LANG.en['fan.hero.' + h.id].toLowerCase()).join(' | ');
  const famous = ['belinda', 'lucius', 'brutus', 'shemira', 'rowan', 'fawkes', 'hendrik', 'thoran', 'estrilda', 'athalia', 'tasi', 'lyca',
    'nemora', 'arden', 'seirus', 'lorsan', 'saveas', 'talene', 'ferael', 'grezhul', 'isabella', 'ezizh', 'mehira', 'khasos', 'gwyneth',
    'rosaline', 'ulmus', 'raine', 'kaz', 'skreg', 'vurk', 'golus', 'anoki', 'hogan', 'numisu', 'drez', 'safiya', 'tidus', 'nara', 'solise',
    'lucretia', 'daimon', 'zolrath', 'varek', 'silas', 'thane', 'morrow', 'eironn', 'vedan', 'kalene', 'mezoth', 'zaphrael', 'haelus',
    'flora', 'arthur', 'merlin', 'mulan', 'alna', 'antandra', 'baden', 'cecilia', 'desira', 'eluard', 'elijah', 'lailah', 'gorvo', 'granit',
    'izold', 'joker', 'leofric', 'mirael', 'morvus', 'mortas', 'oden', 'orthros', 'respen', 'satrana', 'seyna', 'theowyn', 'thesku',
    'titus', 'trasgo', 'ukyo', 'ulric', 'vala', 'velufira', 'warek', 'zikis', 'gavus', 'kelthur', 'mishka', 'morael', 'lucilla',
    'aurelia', 'nevanthi', 'eorin', 'hildwin', 'kregor', 'saurus', 'zohra', 'ainz', 'albedo'];
  for (const n of famous) assert.ok(!new RegExp('\\b' + n + '\\b').test(names), n);
});

test('uniqueness: no Trial / Raid words in fantasy text; boon and charm names differ', () => {
  for (const l of ['ko', 'en', 'zh']) for (const [k, v] of Object.entries(G.LANG[l])) {
    if (k.startsWith('fan.')) assert.ok(!/\b(trials?|raid\w*)\b/i.test(v), l + ':' + k + '=' + v);
  }
  for (const l of ['ko', 'en', 'zh']) for (const b of FD.BOONS) for (const c of FD.CHARMS) {
    assert.notEqual(G.LANG[l]['fan.boon.' + b.id], G.LANG[l]['fan.cm.' + c.id], l + ':' + b.id + '/' + c.id);
  }
});
