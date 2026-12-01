'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { loadAll, P, fakeStorage, giveOn } = require('./helpers');
const G = loadAll();
const newWorld = (seed = 1) => G.Save.newWorld(seed);

test('clock catch-up is capped at 10 minutes of real time', () => {
  const w = newWorld(); G.Clock.step(w, 24 * 3600 * 1000, 0);
  assert.ok(w.xiu.day <= 600 + 1e-6); assert.ok(w.xiu.day > 599);
});
test('one big step equals many small steps', () => {
  const a = newWorld(5), b = newWorld(5);
  G.Clock.step(a, 60000, 0); for (let i = 0; i < 240; i++) G.Clock.step(b, 250, i * 250);
  assert.equal(a.xiu.realm, b.xiu.realm); assert.equal(a.xiu.minor, b.xiu.minor);
  assert.ok(Math.abs(a.xiu.xiuwei - b.xiu.xiuwei) < 1e-6);
  assert.ok(Number.isFinite(a.xiu.xiuwei) && a.xiu.xiuwei >= 0);
});
test('speed feature multiplies game days', () => {
  const w = newWorld(); giveOn(G, w.tr, 'master', 'speed', 2); G.Clock.step(w, 10000, 0);
  assert.ok(Math.abs(w.xiu.day - 20) < 1e-6);
});
test('MP earned by cultivation moves into the trainer', () => {
  const w = newWorld(); w.xiu.roots = { metal: 100, wood: 0, water: 0, fire: 0, earth: 0, variant: null };
  G.Clock.step(w, 600000, 0);
  assert.ok(w.tr.mp > 0); assert.equal(w.xiu.mpEarned, 0);
});
test('detection is written to the game log', () => {
  const w = newWorld(); giveOn(G, w.tr, 'master', 'trib100'); w.tr.mp = 0;
  G.Clock.step(w, 120000, 0);
  assert.ok(w.xiu.log.some(e => e.type === 'detected'));
});
test('round trip save', () => {
  const w = newWorld(); G.Clock.step(w, 30000, 0);
  const back = G.Save.deserialize(G.Save.serialize(w));
  assert.deepEqual(P(back.xiu), P(w.xiu)); assert.deepEqual(P(back.tr), P(w.tr));
});
test('load corrupt keeps a backup and starts fresh', () => {
  const st = fakeStorage({ 'tidle.save.v1': '{not json' });
  const w = G.Save.load(st);
  assert.equal(w.xiu.day, 0); assert.equal(st.getItem('tidle.save.v1.bak'), '{not json');
});
test('load future version or missing fields is treated as corrupt', () => {
  assert.equal(G.Save.load(fakeStorage({ 'tidle.save.v1': JSON.stringify({ v: 99 }) })).xiu.day, 0);
  assert.equal(G.Save.load(fakeStorage({ 'tidle.save.v1': JSON.stringify({ v: 1, xiu: {} }) })).xiu.day, 0);
});
test('save then load restores state; missing new fields get defaults', () => {
  const st = fakeStorage(); const w = newWorld(3); G.Clock.step(w, 30000, 0); G.Save.save(st, w);
  const back = G.Save.load(st); assert.equal(back.xiu.day, w.xiu.day);
  const raw = JSON.parse(st.getItem('tidle.save.v1')); delete raw.xiu.skill; st.setItem('tidle.save.v1', JSON.stringify(raw));
  assert.deepEqual(P(G.Save.load(st).xiu.skill), {});
});
test('the inner game only runs while its window is open (minimized counts as running)', () => {
  const w = newWorld(); w.wm = { wins: {}, topZ: 0 };              // 브라우저 첫 시작: 아직 실행 안 함
  G.Clock.step(w, 10000, 0); assert.equal(w.xiu.day, 0);
  w.wm.wins.xiuxian = { open: true, min: true };                     // 실행했다가 최소화
  G.Clock.step(w, 10000, 0); assert.ok(Math.abs(w.xiu.day - 10) < 1e-6);
  w.wm.wins.xiuxian.open = false;                                    // 닫음
  G.Clock.step(w, 10000, 0); assert.ok(Math.abs(w.xiu.day - 10) < 1e-6);
});
test('trainer risk does not rise while the game is closed', () => {
  const w = newWorld(); w.wm = { wins: {}, topZ: 0 }; giveOn(G, w.tr, 'master', 'trib100');
  G.Clock.step(w, 20000, 0); assert.equal(w.tr.risk, 0);
});
