'use strict';
// 판타지 그림 (Task 10): 영웅 부품 조합 표 · 몬스터 키. 그리기 자체는 DOM이 필요해 art_check.html로 눈으로 본다.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll } = require('./helpers');
const ROOT_DIR = path.join(__dirname, '..');
const G = loadAll();
const FD = G.FD, A = G.FanArt || {};

test('looks_cover_all_heroes', () => {
  assert.ok(A.HERO_LOOKS, 'G.FanArt.HERO_LOOKS 없음');
  const seen = new Map();
  for (const h of FD.HEROES) {
    const L = A.HERO_LOOKS[h.id];
    assert.ok(L, '조합 없음: ' + h.id);
    for (const k of ['armor', 'weapon', 'skin', 'eyes']) assert.ok(L[k], h.id + '.' + k);
    const key = JSON.stringify([L.helmet, L.armor, L.weapon, L.shield, L.sub, L.hair, L.hairColor, L.eyes, L.beard, L.skin]);
    assert.ok(!seen.has(key), h.id + ' 와 ' + seen.get(key) + ' 의 조합이 같다');
    seen.set(key, h.id);
  }
  assert.equal(Object.keys(A.HERO_LOOKS).length, 60);
});

test('looks_follow_role', () => {
  for (const h of FD.HEROES) {
    const L = A.HERO_LOOKS[h.id], w = L.weapon[0];
    if (h.role === 'tank') assert.ok(L.shield && L.cls === 'heavy', h.id + ': 탱커는 방패 · 무거운 갑옷');
    if (h.role === 'ranger') assert.ok(['Bow', 'Crossbow'].includes(w), h.id + ': 사수는 활 · 석궁');
    if (h.role === 'mage') assert.ok(['Staff', 'Wand'].includes(w) && ['robe', 'cloth'].includes(L.cls), h.id + ': 마법사는 지팡이 · 완드 + 로브 · 천옷');
    if (h.role === 'support') assert.ok(['Staff', 'Wand', 'Blunt'].includes(w), h.id + ': 지원은 지팡이 · 완드 (정비공은 렌치)');
    if (h.faction === 'wanderer') assert.ok(L.worn, h.id + ': 떠돌이는 낡은 차림');
  }
});

test('monster_keys_match_data', () => {
  assert.ok(Array.isArray(A.MONSTERS), 'G.FanArt.MONSTERS 없음');
  const used = new Set();
  for (const s of FD.stageList()) for (const e of FD.stageEnemies(s.id)) used.add(e.mon);
  for (const k of used) assert.ok(A.MONSTERS.includes(k), '그림 없는 몬스터: ' + k);
  for (const k of FD.MONSTER_KEYS.concat(FD.BOSS_KEYS, FD.HUNT_KEYS)) assert.ok(A.MONSTERS.includes(k), k);
  // 보스는 모두 서로 다른 모습(기본형 · 색 · 부품 · 크기 조합)
  const sig = new Set(FD.BOSS_KEYS.map(k => JSON.stringify(A.MON_DEF[k])));
  assert.equal(sig.size, FD.BOSS_KEYS.length);
  // 사냥 마수 4종도 장 보스 · 서로와 모두 다르고, 장 보스 목록에는 들어 있지 않다
  const sig2 = new Set(FD.BOSS_KEYS.concat(FD.HUNT_KEYS).map(k => JSON.stringify(A.MON_DEF[k])));
  assert.equal(sig2.size, FD.BOSS_KEYS.length + FD.HUNT_KEYS.length);
  for (const k of FD.HUNT_KEYS) { assert.ok(!FD.BOSS_KEYS.includes(k)); assert.equal(A.MON_DEF[k].scale, 1.6); }
});

// 3단계: 동반수 · 부적 · 정수 그림 키가 자료와 맞는다
test('companion_art_keys_match_data', () => {
  assert.deepEqual([...A.FAMILIAR_ART].sort(), FD.FAMILIARS.map(d => d.id).sort());
  assert.deepEqual([...A.CHARM_ART].sort(), FD.CHARMS.map(c => c.id).sort());
  for (const c of FD.CHARMS) assert.equal(A.ICON_DEF[c.id].scope, c.scope, c.id + ' 뒤판 범위');
  for (const k of ['ess1', 'ess2', 'ess3']) { assert.ok(A.ICON_DEF[k], k); assert.ok(FD.CURRENCIES.includes(k)); }
  for (const k of ['egg', 'charm_bag']) assert.ok(A.ICON_DEF[k], k);
  for (const k of Object.keys(A.ICON_DEF)) assert.equal(typeof A.ICON_DEF[k].draw, 'function');
  assert.equal(A.familiar('ember_kit', 64), null);   // 노드에서는 캔버스를 만들지 않는다
  assert.equal(A.itemIcon('war_drum', 32), null);
});

test('part_names_valid_when_rig_present', t => {
  const rigPath = path.join(ROOT_DIR, 'assets/ll/chars/rig.json');
  if (!fs.existsSync(rigPath)) { t.skip('assets/ll/chars/rig.json 없음 (LAYERLAB 부품은 저장소 밖)'); return; }
  const cat = JSON.parse(fs.readFileSync(rigPath, 'utf8')).catalog;
  const has = (c, n) => cat[c] && cat[c].includes(n) && fs.existsSync(path.join(ROOT_DIR, 'assets/ll/chars/parts', c, n + '.png'));
  for (const id in A.HERO_LOOKS) {
    const L = A.HERO_LOOKS[id];
    const want = [['Chest', L.armor], ['Eye', L.eyes], [L.weapon[0], L.weapon[1]]];
    if (L.helmet) want.push(['Helmet', L.helmet]);
    if (L.hair) want.push(['Hair', L.hair]);
    if (L.beard) want.push(['Beard', L.beard]);
    if (L.shield) want.push(['Shield', L.shield]);
    if (L.sub) want.push(['Sub_Item', L.sub]);
    for (const [c, n] of want) assert.ok(has(c, n), id + ': ' + c + '/' + n);
  }
});
