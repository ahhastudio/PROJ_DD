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
  assert.deepEqual([...DK.visibleIcons().map(i => i.id)], ['fantasy', 'modpal', 'browser', 'devtools']);
  for (const id of ['xiuxian', 'trainer', 'defense']) assert.ok(DK.ICONS.some(i => i.id === id && i.hidden), id + ' stays in ICONS');
  DK.legacy = true;
  assert.equal(DK.visibleIcons().length, 7); DK.legacy = false;
});
test('hidden app windows from an old save are closed at start, state kept', () => {
  const DK = GD.Desktop, s = GD.WM.newState();
  GD.WM.open(s, 'xiuxian', { x: 7, y: 8, w: 300, h: 200 }); GD.WM.open(s, 'fantasy');
  DK.closeHidden({ wm: s });
  assert.equal(s.wins.xiuxian.open, false); assert.equal(s.wins.xiuxian.x, 7); assert.equal(s.wins.fantasy.open, true);
  DK.legacy = true; GD.WM.open(s, 'xiuxian'); DK.closeHidden({ wm: s }); assert.equal(s.wins.xiuxian.open, true); DK.legacy = false;
});
test('guide skips legacy xiuxian/trainer steps when those apps are hidden', () => {
  // 첫 옛 앱 단계부터(결제 우회 단계가 앞에 들어와 번호가 밀린다)
  const w = { tut: GD.Guide.STEPS.findIndex(s => s.app), wm: { wins: {} }, xiu: { minor: 0, realm: 0, alloc: {}, techs: [] }, tr: { owned: {}, on: {} }, dev: { nodes: {}, slots: [] }, mp2: { on: {} } };
  GD.Guide.update(w);
  assert.equal(GD.Guide.step(w), null);
});

// 사양 업그레이드(2026-12-03): 처음엔 바탕화면이 작은 모니터 안(?nodesk) — 창 배치 · 크기가 바뀔 때 다시 맞추기
const inView = (r, vw, vh) => r.x >= 0 && r.y >= 0 && r.x + r.w <= vw && r.y + r.h <= vh;
const rectOf = w => ({ x: w.x, y: w.y, w: w.w, h: w.h });
test('small first-stage screen: default layout still fits, dev tools overlaps the game instead of shrinking', () => {
  for (const [vw, vh] of [[853, 596], [960, 676], [1152, 820]]) {
    const L = G.WM.layout(vw, vh);
    for (const k of ['fantasy', 'devtools', 'modpal']) assert.ok(inView(L[k], vw, vh), vw + ' ' + k + ' ' + JSON.stringify(L[k]));
    assert.ok(L.devtools.w >= 480, vw + ' dev tools stays usable: ' + L.devtools.w);
    assert.ok(L.fantasy.x >= 100 && L.fantasy.h > L.fantasy.w, vw + ' game portrait, clear of icons');
  }
  // 넓은 화면은 그대로(나란히)
  const big = G.WM.layout(1280, 676);
  assert.ok(big.devtools.x >= big.fantasy.x + big.fantasy.w);
});
test('fitRect keeps a window inside the view without moving windows that already fit', () => {
  assert.deepEqual(rectOf(G.WM.fitRect({ x: 10, y: 10, w: 200, h: 100 }, 800, 600)), { x: 10, y: 10, w: 200, h: 100 });
  assert.deepEqual(rectOf(G.WM.fitRect({ x: 700, y: 550, w: 300, h: 900 }, 800, 600)), { x: 500, y: 0, w: 300, h: 600 });
  assert.deepEqual(rectOf(G.WM.fitRect({ x: 0, y: 0, w: 2000, h: 100 }, 800, 600)), { x: 0, y: 0, w: 800, h: 100 });
});
test('rescale: untouched default windows take the new default, moved ones scale; round trip is stable', () => {
  const from = { w: 853, h: 596 }, to = { w: 1280, h: 756 };
  const s = G.WM.newState();
  const dOld = { a: { x: 104, y: 8, w: 340, h: 580 } }, dNew = { a: { x: 104, y: 8, w: 420, h: 720 } };
  G.WM.open(s, 'a', dOld.a); G.WM.open(s, 'b', { x: 400, y: 100, w: 300, h: 200 });
  G.WM.rescale(s, from, to, dOld, dNew);
  assert.deepEqual(rectOf(s.wins.a), dNew.a, 'default window → new default');
  assert.ok(Math.abs(s.wins.b.x - 600) <= 1 && Math.abs(s.wins.b.w - 450) <= 1, 'moved window scales with the screen ' + JSON.stringify(s.wins.b));
  assert.ok(inView(s.wins.b, to.w, to.h));
  G.WM.rescale(s, to, from, dNew, dOld);
  assert.deepEqual(rectOf(s.wins.a), dOld.a, 'back again');
  assert.ok(Math.abs(s.wins.b.x - 400) <= 2 && Math.abs(s.wins.b.w - 300) <= 2, 'round trip ' + JSON.stringify(s.wins.b));
  // 크기가 같으면 아무것도 안 한다 · 깨진 크기도 무시
  const before = JSON.stringify(s);
  G.WM.rescale(s, from, from); G.WM.rescale(s, null, to); G.WM.rescale(s, { w: 0, h: 0 }, to);
  assert.equal(JSON.stringify(s), before);
});

// 책상 장면(2026-12-04): 모니터의 주 화면 = 개발 도구 IDE — 최대화로 연다. 되돌리기 · 끌기는 보통 창 단추로
test('maximize: toggle keeps the restore rect, desk default maximizes devtools once', () => {
  const s = G.WM.newState();
  const w = G.WM.open(s, 'modpal', { x: 10, y: 20, w: 300, h: 200 });
  assert.ok(!w.max, 'windows open normal by default');
  G.WM.maximize(s, 'modpal'); assert.equal(w.max, true);
  assert.deepEqual([w.x, w.y, w.w, w.h], [10, 20, 300, 200], 'restore rect kept');
  G.WM.maximize(s, 'modpal'); assert.ok(!('max' in w), 'toggled back');
  G.WM.maximize(s, 'modpal', false); assert.ok(!('max' in w));
  const was = G.WM.maxDefault;
  try {
    G.WM.maxDefault = id => id === 'devtools';
    const d = G.WM.open(s, 'devtools', { x: 1, y: 1, w: 500, h: 400 });
    assert.equal(d.max, true, 'devtools opens maximized in desk mode');
    G.WM.maximize(s, 'devtools', false); G.WM.close(s, 'devtools'); G.WM.open(s, 'devtools');
    assert.ok(!d.max, 'a restored window stays restored when reopened');
  } finally { G.WM.maxDefault = was; }
  // 옛 저장: 한 번만 최대화로 바꾼다(그 뒤 되돌리면 그대로)
  const old = { wins: { devtools: { x: 5, y: 5, w: 400, h: 300, open: true, min: false, z: 1 } }, topZ: 1 };
  assert.equal(G.WM.deskMaxOnce(old), true);
  assert.equal(old.wins.devtools.max, true);
  G.WM.maximize(old, 'devtools', false);
  assert.equal(G.WM.deskMaxOnce(old), false);
  assert.ok(!old.wins.devtools.max, 'the player choice sticks');
});
