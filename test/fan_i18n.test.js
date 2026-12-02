'use strict';
// 판타지 언어 완결성 · 바탕화면 아이콘 (Task 13)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { loadAll } = require('./helpers');
const ROOT = path.join(__dirname, '..');
const G = loadAll();

test('keys_ko_en_complete', () => {
  const keys = new Set(G.FD.textKeys());
  const dir = path.join(ROOT, 'src/fantasy');
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of src.matchAll(/\bG\.t\(\s*(['"`])([^'"`$]+)\1/g)) if (!m[2].endsWith('.')) keys.add(m[2]); // 'a.b.' + x 꼴은 데이터 키가 맡는다
  }
  assert.ok(keys.size > 100, '키가 너무 적다: ' + keys.size);
  for (const lang of ['ko', 'en', 'zh']) {
    const miss = [...keys].filter(k => !(k in G.LANG[lang]) || G.LANG[lang][k] === '');
    assert.deepEqual(miss, [], lang + ' 누락: ' + miss.slice(0, 10).join(', '));
  }
  assert.equal(G.LANG.ko['app.fantasy'], '방치 용사단');
});

test('desktop_icons', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/desktop/desktop.js'), 'utf8');
  const m = src.match(/DK\.ICONS = (\[[\s\S]*?\n  \]);/);
  assert.ok(m, 'ICONS 배열을 못 찾음');
  const icons = vm.runInNewContext(m[1]);
  const by = id => icons.find(i => i.id === id);
  assert.ok(by('fantasy') && by('fantasy').ready, 'fantasy ready');
  assert.equal(by('fantasy').labelKey, 'app.fantasy');
  assert.equal(by('dungeon'), undefined);
  assert.equal(by('defense').ready, false);
});

test('unlock_keys_have_text', () => {
  const ks = Object.keys(G.Fan.UNLOCK);
  assert.ok(ks.length > 0);
  for (const k of ks) for (const lang of ['ko', 'en']) assert.ok(G.LANG[lang]['fan.ui.unlock.' + k], lang + ' unlock ' + k);
});

// 2단계: 표에서 만들어지는 글 키(업적 · 임무 · 우편 · 상점 · 결제 · 의뢰 등급 · 첨탑 진영)가 ko · en에 다 있다
test('stage2_data_keys_ko_en', () => {
  const Fan = G.Fan, FD = G.FD, keys = [];
  for (const a of Fan.FAN_ACH) keys.push('fan.ach.' + a.id, 'fan.achd.' + a.kind);
  for (const w of ['d', 'w']) for (const t of Fan.TASKS[w]) keys.push('fan.task.' + t.id);
  for (const n of Fan.NOTICES) keys.push('fan.mail.' + n.key + '.t', 'fan.mail.' + n.key + '.b');
  keys.push('fan.mail.weekly.t', 'fan.mail.weekly.b');
  for (const k of Fan.SHOP.kinds) keys.push('fan.shop.' + k, 'fan.shop.d.' + k);
  for (const o of Fan.OFFERS) keys.push('fan.offer.' + o.id, 'fan.offer.d.' + o.id);
  for (const e of Fan.ERRS) keys.push('fan.offer.err.' + e);
  for (const v of Fan.VIP) keys.push(v.title);
  for (const r of ['r', 'sr', 'ssr']) keys.push('fan.rar.' + r);
  for (const f of FD.BASE_FACTIONS) keys.push('fan.fac.' + f);
  for (const k of ['spire', 'spireFaction', 'bond', 'quests']) keys.push('fan.ui.unlock.' + k);
  for (const lang of ['ko', 'en']) {
    const miss = keys.filter(k => !G.LANG[lang][k]);
    assert.deepEqual(miss, [], lang + ' 누락: ' + miss.slice(0, 10).join(', '));
  }
});

// 3단계: 표에서 만들어지는 글 키(축복 22 · 시험 30 · 마수 4 · 결투 이름 단어 · 부적 12 · 동반수 4 · 수첩 · 모드 상점 · 새 재화 · 해금 8)가
// ko · en에 다 있고, zh는 영어 복사(빈 칸 없음)다
test('stage3_data_keys_ko_en', () => {
  const Fan = G.Fan, FD = G.FD, keys = [];
  assert.equal(FD.BOONS.length, 22); assert.equal(FD.PUZZLES.length, 30); assert.equal(FD.HUNT_KEYS.length, 4);
  assert.equal(FD.CHARMS.length, 12); assert.equal(FD.FAMILIARS.length, 4);
  for (const b of FD.BOONS) keys.push('fan.boon.' + b.id);
  for (const p of FD.PUZZLES) keys.push('fan.pz.' + p.id, 'fan.pz.' + p.id + '.d');
  for (const k of FD.HUNT_KEYS) keys.push('fan.mon.' + k);
  for (let i = 0; i < FD.DUEL_WORDS.a; i++) keys.push('fan.du.na.' + i);
  for (let i = 0; i < FD.DUEL_WORDS.b; i++) keys.push('fan.du.nb.' + i);
  keys.push('fan.mail.duelWeek.t', 'fan.mail.duelWeek.b');
  for (const c of FD.CHARMS) keys.push('fan.cm.' + c.id);
  for (const k of ['atk', 'hp', 'def', 'spd', 'crit', 'energy', 'shield', 'steal', 'healIn']) keys.push('fan.cm.eff.' + k);
  for (const f of FD.FAMILIARS) keys.push('fan.fm.' + f.id);
  for (const k of ['title', 'free', 'prem', 'buy', 'lv', 'claim', 'claimAll', 'season', 'locked']) keys.push('fan.jn.' + k);
  keys.push('fan.mail.journalEnd.t', 'fan.mail.journalEnd.b');
  for (const m in Fan.MODE_SHOP) { keys.push('fan.ms.' + m); for (const it of Fan.MODE_SHOP[m].items) keys.push('fan.ms.item.' + it.id); }
  for (const c of ['coin', 'trophy', 'medal', 'treat', 'ess1', 'ess2', 'ess3']) keys.push('fan.cur.' + c, 'fan.ui.cur.' + c);
  const s3 = ['journal', 'delve', 'duel', 'charm', 'puzzle', 'hunt', 'familiar', 'keepsake'];
  for (const k of s3) { assert.ok(k in Fan.UNLOCK, 'UNLOCK.' + k); keys.push('fan.ui.unlock.' + k); }
  for (const lang of ['ko', 'en']) {
    const miss = keys.filter(k => !G.LANG[lang][k]);
    assert.deepEqual(miss, [], lang + ' 누락: ' + miss.slice(0, 10).join(', '));
  }
  // zh는 영어 복사: 3단계 키는 모두 있고 en과 같다
  const diff = keys.filter(k => G.LANG.zh[k] !== G.LANG.en[k]);
  assert.deepEqual(diff, [], 'zh ≠ en: ' + diff.slice(0, 10).join(', '));
});
