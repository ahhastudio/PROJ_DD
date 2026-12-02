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

test('mini game windows dock in a strip right of the game window, inside the desktop', () => {
  for (const [vw, vh] of [[1280, 676], [1920, 1036], [1366, 724]]) {
    const L = G.WM.layout(vw, vh);
    for (const n of [1, 3, 7]) {
      const rs = [];
      for (let i = 1; i <= n; i++) rs.push(G.WM.layoutInst(i, n, vw, vh));
      for (const r of rs) {
        assert.equal(r.w, 240); assert.equal(r.h, 170);
        const f = L.fantasy, hit = r.x < f.x + f.w && r.x + r.w > f.x && r.y < f.y + f.h && r.y + r.h > f.y;
        assert.ok(!hit, 'does not cover the game window ' + vw + 'x' + vh);
        assert.ok(r.x >= f.x, 'right of the icon column');
        assert.ok(r.x + r.w <= vw && r.y >= 0 && r.y + r.h <= vh, 'inside ' + vw + 'x' + vh);
        assert.ok(r.y > vh / 2, 'bottom strip');
      }
      for (let i = 1; i < n; i++) assert.ok(rs[i].x > rs[i - 1].x, 'staircase');
      if (vw >= 1900) for (let i = 1; i < n; i++) assert.ok(rs[i].x >= rs[i - 1].x + 240, 'wide desktop: no overlap even with 7');
      if (n <= 3 && vw >= 1280) for (let i = 1; i < n; i++) assert.ok(rs[i].x >= rs[i - 1].x + 240, 'few minis do not overlap');
    }
  }
});

// ── 출시 바탕화면 (Task 15) ──
const GD = load(['src/core/ns.js', 'src/desktop/wm.js', 'src/desktop/desktop.js', 'src/core/guide.js']);
test('desk_release_icons', () => {
  const DK = GD.Desktop;
  assert.deepEqual([...DK.visibleIcons().map(i => i.id)], ['fantasy', 'modpal', 'devtools']);
  for (const id of ['xiuxian', 'trainer', 'defense']) assert.ok(DK.ICONS.some(i => i.id === id && i.hidden), id + ' stays in ICONS');
  DK.legacy = true;
  assert.equal(DK.visibleIcons().length, 6); DK.legacy = false;
});
test('hidden app windows from an old save are closed at start, state kept', () => {
  const DK = GD.Desktop, s = GD.WM.newState();
  GD.WM.open(s, 'xiuxian', { x: 7, y: 8, w: 300, h: 200 }); GD.WM.open(s, 'fantasy');
  DK.closeHidden({ wm: s });
  assert.equal(s.wins.xiuxian.open, false); assert.equal(s.wins.xiuxian.x, 7); assert.equal(s.wins.fantasy.open, true);
  DK.legacy = true; GD.WM.open(s, 'xiuxian'); DK.closeHidden({ wm: s }); assert.equal(s.wins.xiuxian.open, true); DK.legacy = false;
});
test('guide skips legacy xiuxian/trainer steps when those apps are hidden', () => {
  const w = { tut: 5, wm: { wins: {} }, xiu: { minor: 0, realm: 0, alloc: {}, techs: [] }, tr: { owned: {}, on: {} }, dev: { nodes: {}, slots: [] }, mp2: { on: {} } };
  GD.Guide.update(w);
  assert.equal(GD.Guide.step(w), null);
});
