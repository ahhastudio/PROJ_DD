'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('./load');
const G = load(['src/core/ns.js', 'src/desktop/wm.js']);

test('open creates a window with a default rect and brings it to top', () => {
  const s = G.WM.newState(); G.WM.open(s, 'a', { x: 10, y: 20, w: 300, h: 200 }); G.WM.open(s, 'b');
  assert.equal(s.wins.a.open, true); assert.equal(s.wins.a.x, 10); assert.ok(s.wins.b.z > s.wins.a.z);
});
test('focus brings to top', () => {
  const s = G.WM.newState(); G.WM.open(s, 'a'); G.WM.open(s, 'b'); G.WM.focus(s, 'a');
  assert.ok(s.wins.a.z > s.wins.b.z);
});
test('minimize keeps window open (game keeps running); open restores', () => {
  const s = G.WM.newState(); G.WM.open(s, 'a'); G.WM.minimize(s, 'a');
  assert.equal(s.wins.a.open, true); assert.equal(s.wins.a.min, true);
  G.WM.open(s, 'a'); assert.equal(s.wins.a.min, false);
});
test('close keeps the last rect for next open', () => {
  const s = G.WM.newState(); G.WM.open(s, 'a', { x: 5, y: 6, w: 100, h: 100 }); G.WM.move(s, 'a', 50, 60, 1280, 720);
  G.WM.close(s, 'a'); assert.equal(s.wins.a.open, false); G.WM.open(s, 'a'); assert.equal(s.wins.a.x, 50);
});
test('cannot drag title bar off screen', () => {
  const s = G.WM.newState(); G.WM.open(s, 'a', { x: 0, y: 0, w: 300, h: 200 });
  G.WM.move(s, 'a', 99999, -500, 1280, 720); assert.equal(s.wins.a.x, 1200); assert.equal(s.wins.a.y, 0);
  G.WM.move(s, 'a', -99999, 99999, 1280, 720); assert.equal(s.wins.a.x, -220); assert.equal(s.wins.a.y, 680);
});
test('topmost open window', () => {
  const s = G.WM.newState(); G.WM.open(s, 'a'); G.WM.open(s, 'b'); G.WM.minimize(s, 'b');
  assert.equal(G.WM.top(s), 'a');
});

test('wm_suffix_not_saved', () => {
  const s = G.WM.newState(); G.WM.open(s, 'a');
  G.WM.suffix.a = ' (x)';
  assert.ok(!JSON.stringify(s).includes('(x)'));
  assert.deepEqual(Object.keys(s).sort(), ['topZ', 'wins']);
  delete G.WM.suffix.a;
});
