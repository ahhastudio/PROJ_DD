'use strict';
// 개발 도구 창(Task 10): DOM 없는 도우미 — 기본 창 배치 · 노드 맵 선 · 이름표 자리 · 노드 보기 조건 목록 · 글
const test = require('node:test'), assert = require('node:assert');
const { load, P, ORDER } = require('./helpers');
const G = load(ORDER.concat(['src/desktop/wm.js', 'src/dev/view_tree.js', 'src/dev/view.js']));
const Dev = G.Dev, M = G.DevMap;
const NOW = new Date(2026, 11, 2, 12).getTime();
const world = () => { const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState(); return w; };
const hit = (a, b, tol) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > tol && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > tol;
const inside = (r, vw, vh) => r.x >= 0 && r.y >= 0 && r.x + r.w <= vw && r.y + r.h <= vh;
const R = r => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + r.h });

test('wm_layout_three_windows_fit', () => {
  // 창 영역 = 화면 − 작업 표시줄 44
  for (const [vw, vh] of [[1280, 676], [1280, 716], [1366, 724], [1440, 856], [1920, 1036], [2560, 1396]]) {
    const L = G.WM.layout(vw, vh), tag = vw + 'x' + vh;
    for (const k of ['fantasy', 'devtools', 'modpal']) assert.ok(inside(L[k], vw, vh), tag + ' ' + k + ' inside ' + JSON.stringify(L[k]));
    assert.ok(L.fantasy.x >= 100, tag + ' game clears the icon column');
    assert.ok(L.fantasy.h > L.fantasy.w, tag + ' game is portrait');
    assert.ok(!hit(R(L.fantasy), R(L.devtools), 0), tag + ' game and dev tools side by side');
    assert.ok(!hit(R(L.fantasy), R(L.modpal), 0), tag + ' ModPal never covers the game');
    assert.ok(L.devtools.w >= 560 && L.devtools.w > L.fantasy.w, tag + ' dev tools is the big one');
    // ModPal이 겹치더라도 개발 도구 제목줄 · 왼쪽은 보인다
    assert.ok(L.modpal.y > L.devtools.y + 120 || L.modpal.x >= L.devtools.x + L.devtools.w, tag + ' dev title bar stays visible');
  }
  const wide = G.WM.layout(2560, 1396);
  assert.ok(!hit(R(wide.devtools), R(wide.modpal), 0), 'wide screens: all three side by side');
  assert.strictEqual(G.WM.rectOf({ rect: (w, h) => ({ x: w, y: h, w: 1, h: 1 }) }, 5, 6).x, 5);
  assert.deepStrictEqual(P(G.WM.rectOf({ rect: { x: 1, y: 2, w: 3, h: 4 } }, 9, 9)), { x: 1, y: 2, w: 3, h: 4 });
});

test('devmap_edges_avoid_nodes_and_cross_branch_link', () => {
  const E = M.edges();
  const cell = {};
  for (const n of Dev.NODES) cell[n.x + ',' + n.y] = n.id;
  for (const e of E) {
    const pts = e.pts, A = Dev.NODE[e.a], B = Dev.NODE[e.b];
    assert.deepStrictEqual(P(pts[0]), [A.x, A.y], e.a + '→' + e.b + ' starts at parent');
    assert.deepStrictEqual(P(pts[pts.length - 1]), [B.x, B.y], e.a + '→' + e.b + ' ends at child');
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      assert.ok(x0 === x1 || y0 === y1, 'axis-aligned segments only');
      // 선분 위의 반 칸 점 하나하나가 다른 노드 칸이면 안 된다
      const steps = Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 0.5);
      for (let k = 0; k <= steps; k++) {
        const x = x0 + Math.sign(x1 - x0) * k * 0.5, y = y0 + Math.sign(y1 - y0) * k * 0.5, id = cell[x + ',' + y];
        assert.ok(!id || id === e.a || id === e.b, e.a + '→' + e.b + ' passes through ' + id);
      }
    }
    assert.ok(pts.length <= 6, e.a + '→' + e.b + ' bends at most 4 times');
  }
  const long = E.find(e => e.a === 'ana.queue' && e.b === 'pt.repairfirst');
  assert.ok(long && long.cross, 'long cross-branch link drawn and marked');
  assert.match(M.pathD(long.pts), /^M[\d.]+ [\d.]+( L[\d.]+ [\d.]+ Q[\d. ]+)+ L[\d.]+ [\d.]+$/);
});

test('devmap_labels_clear_of_nodes_and_each_other', () => {
  for (const lang of ['ko', 'en']) for (const [pw, ph] of [[0, 0], [916, 690], [700, 900]]) {
    G.setLang(lang);
    M.fit(pw, ph);
    const L = M.labels(id => G.t('dev.n.' + id)), ids = Object.keys(L);
    assert.strictEqual(ids.length, Dev.NODES.length);
    for (const a of ids) {
      assert.ok(L[a].lines.length >= 1 && L[a].lines.length <= 2 && L[a].lines.every(l => l.length > 0), a + ' lines');
      for (const n of Dev.NODES) if (n.id !== a) assert.ok(!hit(L[a].rect, M.nodeRect(n), 2), `${lang} ${pw}: label ${a} covers node ${n.id}`);
      for (const b of ids) if (b > a) assert.ok(!hit(L[a].rect, L[b].rect, 2), `${lang} ${pw}: labels ${a} / ${b} overlap`);
    }
  }
  G.setLang('ko');
  M.fit(0, 0);
  assert.strictEqual(M.ROW, 46);
});

test('nodeview_lists_every_requirement_and_real_condition', () => {
  const w = world();
  let v = Dev.nodeView(w, 'qa.trycatch');
  assert.strictEqual(v.state, 'locked');
  assert.deepStrictEqual(P(v.later), { key: 'dev.cond.firstCrash', vars: {} }, 'soon node shows its real condition');
  assert.deepStrictEqual(P(v.reqs.map(r => [r.key, r.ok])), [['dev.cond.soon', false], ['dev.cond.pre', true]]);
  assert.strictEqual(v.tier, 1);
  v = Dev.nodeView(w, 'spd.smooth');
  assert.strictEqual(v.later, null, 'soon without a later condition');
  v = Dev.nodeView(w, 'us.vault');
  assert.strictEqual(v.later, undefined, 'not a soon node');
  assert.deepStrictEqual(P(v.reqs.map(r => [r.key, r.ok, r.vars.id])), [['dev.cond.pre', false, 'us.ramen']]);
  // 레벨 선행: spd.clock Lv1을 산 뒤 Lv2는 gameSpeed 배포가 필요하다
  assert.ok(Dev.buy(w, 'spd.clock').ok);
  v = Dev.nodeView(w, 'spd.clock');
  assert.deepStrictEqual(P(v.reqs.map(r => [r.key, r.ok, r.vars.id])), [['dev.cond.feat', false, 'gameSpeed']]);
  assert.strictEqual(v.state, 'locked');
  assert.ok(Number.isInteger(v.tier));
});

test('devview_text_helpers', () => {
  G.setLang('ko');
  const F = G.DevView.fmt;
  assert.strictEqual(F.fam('ana.idle', 2), '×2');
  assert.strictEqual(F.fam('need.new', 0.9), '×0.9');
  assert.strictEqual(F.fam('logger', true), G.t('dev.on'));
  assert.strictEqual(F.fam('offline.h', 4), '4시간');
  assert.strictEqual(F.fam('queue', 1), '1');
  assert.strictEqual(F.money(12.345), '$12.34');
  const st = F.stats(Dev.statsLine(world()));
  assert.ok(st.ana.includes('0.25') && st.ana.includes('×1.5') === false, st.ana);
  assert.ok(st.money.includes('$0.01'), st.money);
  // 모든 가족 · 행동 · 묶음에 글이 있다(ko · en, zh = en)
  const keys = Object.keys(Dev.FAMS).map(k => 'dev.fam.' + k)
    .concat(...Object.values(Dev.PROJ).map(p => Object.keys(p.acts).map(k => 'dev.act.' + k)))
    .concat([...new Set(Object.values(Dev.PROJ).map(p => 'dev.board.grp.' + p.grp))]);
  for (const k of keys) {
    assert.ok(G.LANG.ko[k] && G.LANG.en[k], 'text ' + k);
    assert.strictEqual(G.LANG.zh[k], G.LANG.en[k], 'zh=en ' + k);
  }
});
