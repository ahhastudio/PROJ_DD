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
