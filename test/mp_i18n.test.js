'use strict';
// ModPal 언어 완결성 · 브랜드 단어 금지 (Task 9)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll } = require('./helpers');
const ROOT = path.join(__dirname, '..');
const G = loadAll();

// 실제 트레이너 앱 이름 금지 목록 (소문자 비교)
const BANNED = ['wemod', 'we mod', 'fling', 'cheat engine', 'cheatengine', 'plitch', 'megadev', 'trainer.exe'];

function need() {
  const keys = new Set(['app.modpal']);
  for (const f of G.MP.FEATURES) if (f.labelKey) { keys.add(f.labelKey); keys.add(f.descKey); }
  for (const c of G.MP.CATS) keys.add('mp.cat.' + c);
  keys.add('mp.cat.all');
  for (const n of [1, 2, 3]) keys.add('mp.soon.' + n);
  for (const k of ['title', 'body', 'wait', 'close', 'back', 'banner', 'left', 'suffix']) keys.add('mp.crash.' + k);
  for (const k of ['unknown', 'notOwned', 'masterOff', 'halted', 'noGame', 'noHero', 'noSkip', 'noQuest', 'noSource', 'afford', 'owned', 'max']) keys.add('mp.why.' + k);
  for (const k of ['banner', 'me', 'crown']) keys.add('fan.whale.' + k);
  const dir = path.join(ROOT, 'src/modpal');
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of src.matchAll(/\bG\.t\(\s*(['"`])([^'"`$]+)\1/g)) if (!m[2].endsWith('.')) keys.add(m[2]);
  }
  return keys;
}

test('mp_feature_keys_ko_en', () => {
  const keys = need();
  assert.ok(keys.size > 60, 'too few keys: ' + keys.size);
  for (const lang of ['ko', 'en', 'zh']) {
    const miss = [...keys].filter(k => !(k in G.LANG[lang]) || G.LANG[lang][k] === '');
    assert.deepEqual(miss, [], lang + ' missing: ' + miss.slice(0, 10).join(', '));
  }
  for (const k of keys) assert.equal(G.LANG.zh[k], G.LANG.en[k], 'zh must equal en: ' + k);
});

test('mp_hotkeys_unique_and_safe', () => {
  const hk = G.MP.FEATURES.map(f => f.hotkey).filter(Boolean);
  assert.equal(new Set(hk).size, hk.length);
  assert.ok(!hk.includes('Alt+Shift+B'), 'collides with Chrome bookmarks bar');
  assert.ok(!hk.includes('Alt+Shift+I') && !hk.includes('Alt+Shift+T'));
});

test('mp_no_brand_words', () => {
  const files = [];
  for (const f of fs.readdirSync(path.join(ROOT, 'src/modpal'))) files.push(path.join(ROOT, 'src/modpal', f));
  for (const f of fs.readdirSync(path.join(ROOT, 'src/lang'))) files.push(path.join(ROOT, 'src/lang', f));
  files.push(path.join(ROOT, 'css/modpal.css'));
  for (const f of files) {
    const s = fs.readFileSync(f, 'utf8').toLowerCase();
    for (const b of BANNED) assert.ok(!s.includes(b), path.basename(f) + ' contains banned: ' + b);
  }
});
