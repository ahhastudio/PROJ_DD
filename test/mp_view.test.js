'use strict';
// ModPal 화면 도우미(DOM 없음) · 화면 글 키 (Task 6)
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const ROOT = path.join(__dirname, '..');
const NOW = new Date(2026, 11, 2, 12).getTime();
const mkw = (best = '2-12') => { const fan = G.Fan.newGame(1, NOW); fan.best = best; const mp2 = G.MP.newState(); mp2.srcId = 'pal'; return { fan, mp2 }; };
const pal = (w, pts) => { w.mp2.src.pal = { pts, frac: 0, ch: G.Fan.chapterOf(w.fan), awaken: 0, spire10: 0, best: w.fan.best, stuckSec: 0, init: 1 }; };

test('mp_offer_does_not_pay', () => {
  const w = mkw('9-1'); pal(w, 1000);
  const o = G.MP.offer(w, 'gold', null);
  assert.deepStrictEqual(P(o), { ok: true, price: { key: 'pal', n: 200 } });
  assert.strictEqual(w.mp2.src.pal.pts, 1000);
  assert.ok(!G.MP.owned(w.mp2, 'gold'));
  assert.strictEqual(G.MP.offer(w, 'master', null).why.key, 'mp.why.unknown');
  const lo = mkw('1-1'); pal(lo, 1000);
  assert.deepStrictEqual(P(G.MP.offer(lo, 'godMode', null).why), { key: 'mp.why.chapter', vars: { ch: 9 } });
});
test('mp_offer_matches_acquire_price', () => {
  const w = mkw('9-1'); pal(w, 1e5);
  for (const id of ['gold', 'enemyHp', 'godMode', 'vipEdit']) {
    const o = G.MP.offer(w, id, null), before = w.mp2.src.pal.pts;
    assert.ok(G.MP.acquire(w, id, 0).ok, id);
    assert.strictEqual(before - w.mp2.src.pal.pts, o.price.n, id);
  }
  const n = G.MP.nextStep(w.mp2, 'gold');
  assert.strictEqual(n, 2);
  const o = G.MP.offer(w, 'gold', n), before = w.mp2.src.pal.pts;
  assert.ok(G.MP.acquireStep(w, 'gold', 0).ok);
  assert.strictEqual(before - w.mp2.src.pal.pts, o.price.n);
  assert.strictEqual(G.MP.nextStep(w.mp2, 'gold'), 3);
});
test('mp_next_step_bounds', () => {
  const mp = G.MP.newState();
  assert.strictEqual(G.MP.nextStep(mp, 'gold'), null);        // 안 가짐
  assert.strictEqual(G.MP.nextStep(mp, 'godMode'), null);     // value 아님
  G.MP.unlock(mp, 'battleSpeed', 't');
  assert.strictEqual(G.MP.nextStep(mp, 'battleSpeed'), 2);
  G.MP.raise(mp, 'battleSpeed', 't'); G.MP.raise(mp, 'battleSpeed', 't');
  assert.strictEqual(G.MP.nextStep(mp, 'battleSpeed'), null); // 끝
  G.MP.devAll = true;
  try { assert.strictEqual(G.MP.nextStep(G.MP.newState(), 'gold'), null); } finally { G.MP.devAll = false; }
});
test('mp_wallet_generic', () => {
  const w = mkw(); pal(w, 345.9);
  assert.deepStrictEqual(P(G.MP.wallet(w)), { key: 'pal', n: 345 });
  w.mp2.srcId = 'nope';
  assert.strictEqual(G.MP.wallet(w), null);
  G.MP.addSource({ id: 'nowallet', labelKey: 'x', newState: () => ({}), valid: s => !!s, offer: () => ({ ok: true, price: { key: 'pal', n: 0 } }), pay: () => true });
  try { w.mp2.srcId = 'nowallet'; assert.strictEqual(G.MP.wallet(w), null); } finally { delete G.MP.SOURCES.nowallet; }
});
test('mp_block_why', () => {
  const w = mkw();
  assert.strictEqual(G.MP.blockWhy(w, 0), null);                      // 창 상태 없음 = 실행 중
  w.wm = { wins: {} };
  assert.strictEqual(G.MP.blockWhy(w, 0), 'mp.why.noGame');
  w.wm.wins.fantasy = { open: true };
  assert.strictEqual(G.MP.blockWhy(w, 0), null);
  w.mp2.haltUntil = 5000;
  assert.strictEqual(G.MP.blockWhy(w, 1000), 'mp.why.halted');
  assert.strictEqual(G.MP.haltLeft(w.mp2, 1000), 4);
  assert.strictEqual(G.MP.haltLeft(w.mp2, 4500), 1);
  assert.strictEqual(G.MP.haltLeft(w.mp2, 9000), 0);
  assert.strictEqual(G.MP.blockWhy({ fan: w.fan }, 0), 'mp.why.unknown');
});
test('mp_categories', () => {
  const mp = G.MP.newState();
  assert.strictEqual(G.MP.catOf(mp), 'all');
  mp.ui.cat = 'luck'; assert.strictEqual(G.MP.catOf(mp), 'luck');
  mp.ui.cat = 'bogus'; assert.strictEqual(G.MP.catOf(mp), 'all');
  const all = G.MP.inCat('all');
  assert.strictEqual(all.length, G.MP.FEATURES.length - 1);
  assert.ok(!all.some(f => f.kind === 'master'));
  const sum = G.MP.CATS.reduce((s, c) => s + G.MP.inCat(c).length, 0);
  assert.strictEqual(sum, all.length);
});
test('mp_view_text_keys', () => {
  const keys = new Set(['app.modpal', 'mp.soon.1', 'mp.soon.2', 'mp.soon.3', 'mp.cat.all', 'mp.pal', 'mp.hk', 'mp.st.on', 'mp.st.off']);
  for (const f of G.MP.FEATURES) { keys.add(f.labelKey); keys.add(f.descKey); }
  for (const c of G.MP.CATS) keys.add('mp.cat.' + c);
  for (const k of ['unknown', 'notOwned', 'masterOff', 'halted', 'noGame', 'noHero', 'noSkip', 'noQuest', 'noSource', 'chapter', 'afford', 'owned', 'max']) keys.add('mp.why.' + k);
  for (const k of ['ch', 'awaken', 'spire']) keys.add('mp.gain.' + k);
  for (const s of Object.values(G.MP.SOURCES)) keys.add(s.labelKey);
  const src = fs.readFileSync(path.join(ROOT, 'src/modpal/view.js'), 'utf8');
  for (const m of src.matchAll(/G\.t\(\s*'([^'$]+)'/g)) if (!m[1].endsWith('.')) keys.add(m[1]);
  for (const m of src.matchAll(/'data-k': '([^']+)'/g)) if (!m[1].endsWith('.')) keys.add(m[1]);
  for (const lang of ['ko', 'en']) {
    const miss = [...keys].filter(k => !G.LANG[lang][k]);
    assert.deepStrictEqual(miss, [], lang + ' 누락');
  }
  for (const k of Object.keys(G.LANG.en)) if (k.startsWith('mp.')) assert.strictEqual(G.LANG.zh[k], G.LANG.en[k], 'zh = en: ' + k);
});
test('mp_hotkeys_avoid_browser', () => {
  // 크롬: Alt+Shift+I(의견 보내기) · Alt+Shift+T(도구 모음 초점)
  for (const f of G.MP.FEATURES) if (f.hotkey) assert.ok(!['Alt+Shift+I', 'Alt+Shift+T'].includes(f.hotkey), f.id);
});
