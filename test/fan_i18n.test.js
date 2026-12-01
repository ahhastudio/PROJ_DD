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
