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
    assert.ok(L.devtools.w >= 620 && L.devtools.w * L.devtools.h > L.modpal.w * L.modpal.h, tag + ' dev tools is the big one');
    // 어느 창이 앞에 와도 개발 도구 · ModPal 제목줄(30px)이 상대 창에 다 가려지지 않고, 몸통도 일부(≥ 1/5) 보인다
    const title = r => ({ x0: r.x, x1: r.x + r.w, y0: r.y, y1: r.y + 30 });
    const covered = (a, b) => a.x0 >= b.x0 && a.x1 <= b.x1 && a.y0 >= b.y0 && a.y1 <= b.y1;
    const visArea = (a, b) => (a.x1 - a.x0) * (a.y1 - a.y0) - Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    for (const [a, b] of [['devtools', 'modpal'], ['modpal', 'devtools']]) {
      const A = R(L[a]), B = R(L[b]);
      const t = title(L[a]), tVis = (t.x1 - t.x0) - (t.y0 >= B.y0 && t.y1 <= B.y1 ? Math.max(0, Math.min(t.x1, B.x1) - Math.max(t.x0, B.x0)) : 0);
      assert.ok(!covered(t, B) && tVis >= 120, `${tag} ${a} title bar visible under ${b} (${tVis}px)`);
      assert.ok(visArea(A, B) >= 0.2 * L[a].w * L[a].h, `${tag} ${a} body partly visible under ${b}`);
    }
  }
  for (const [vw, vh] of [[1920, 1036], [2560, 1396]]) {
    const wide = G.WM.layout(vw, vh);
    assert.ok(!hit(R(wide.devtools), R(wide.modpal), 0), vw + ': all three side by side');
    assert.ok(wide.modpal.x + wide.modpal.w >= vw - 16, vw + ': uses the free space at the right');
  }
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
  for (const lang of ['ko', 'en']) for (const [pw, ph] of [[0, 0], [610, 330], [916, 690], [776, 1000]]) {
    G.setLang(lang);
    M.fit(pw, ph);
    const L = M.labels(M.shortName), ids = Object.keys(L);
    const cut = ids.filter(i => L[i].lines.some(l => l.endsWith('…')));
    assert.ok(cut.length <= 2, `${lang} ${pw}: names cut with …: ${cut.map(i => L[i].lines.join('/')).join(', ')}`);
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
  let v = Dev.nodeView(w, 'ana.m.recruit');
  assert.strictEqual(v.state, 'locked');
  assert.strictEqual(v.later, undefined, 'macro nodes are live (Task 13): the real condition is the condition');
  assert.deepStrictEqual(P(v.reqs.map(r => [r.key, r.ok])), [['dev.cond.act.recruit', false], ['dev.cond.pre', false]]);
  assert.strictEqual(v.tier, 3);
  // soon 노드는 이제 없다(Task 14): 가상 soon 노드로 「later 없음」 모양을 본다
  Dev.NODE['us.cm'].cond = 'soon';
  try { v = Dev.nodeView(w, 'us.cm'); assert.strictEqual(v.later, null, 'soon without a later condition'); } finally { Dev.NODE['us.cm'].cond = null; }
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
  assert.ok(st.ana.includes(String(Dev.CFG.idleRate)) && st.ana.includes('×1.5') === false, st.ana);
  assert.ok(st.money.includes('$' + Dev.CFG.price0), st.money);
  // 모든 가족 · 행동 · 묶음에 글이 있다(ko · en, zh = en)
  const keys = Dev.NODES.map(n => 'dev.ns.' + n.id).concat(Object.keys(Dev.FAMS).map(k => 'dev.fam.' + k)
    .concat(...Object.values(Dev.PROJ).map(p => Object.keys(p.acts).map(k => 'dev.act.' + k)))
    .concat([...new Set(Object.values(Dev.PROJ).map(p => 'dev.board.grp.' + p.grp))]));
  for (const k of keys) {
    assert.ok(G.LANG.ko[k] && G.LANG.en[k], 'text ' + k);
    assert.strictEqual(G.LANG.zh[k], G.LANG.en[k], 'zh=en ' + k);
  }
});

test('dev_rule_helpers_queue_cap_and_panel_only', () => {
  const w = world();
  assert.strictEqual(Dev.queueCap(w.dev), 0, 'no queue before ana.queue');
  w.dev.nodes['ana.queue'] = 2;
  assert.strictEqual(Dev.queueCap(w.dev), 2);
  w.dev.nodes['ana.queue'] = 3;
  assert.strictEqual(Dev.queueCap(w.dev), Math.min(Dev.CFG.queueMax, 3));
  // 바로 사기 막이: 공짜 노드는 늘 바로, 값이 수입 1시간치를 넘으면 패널로만
  const v = world();
  assert.strictEqual(Dev.panelOnly(v, 'spd.clock'), false, 'free first tool');
  assert.strictEqual(Dev.panelOnly(v, 'us.vault'), true, 'no income: any price is panel-only');
  v.dev.users = 1e6;   // 수입 큼
  assert.ok(Dev.income(v) * 3600 > Dev.nodeView(v, 'us.vault').cost);
  assert.strictEqual(Dev.panelOnly(v, 'us.vault'), false);
  assert.strictEqual(Dev.panelOnly(v, 'nope'), false);
});

test('story_view_helpers', () => {
  // 사건 선택지 칩: 효과마다 하나, 별점 피해는 event.hit만큼 줄어 보인다, 엔딩은 엔딩 칩
  const w = world(), F = G.DevView.fmt;
  const chips = F.evEffs('stream', 'a', w.dev);
  assert.deepStrictEqual(P(chips.map(c => c.cls)), ['up', 'warn']);
  w.dev.nodes['qa.changelog'] = 1; w.dev.nodes['qa.replies'] = 2;
  const b = F.evEffs('bomb', 'b', w.dev);
  assert.ok(/0\.2/.test(b[0].text), b[0].text);
  assert.strictEqual(F.evEffs('ending', 'a', w.dev)[0].cls, 'end');
  assert.deepStrictEqual(P(F.evEffs('nope', 'a', w.dev)), []);
  // 엔딩 통계: 7칸, 글 키가 모든 언어에 있다
  const st = F.endStats(w.dev);
  assert.strictEqual(st.length, 7);
  for (const [k] of st) for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang]['dev.end.st.' + k], lang + ' ' + k);
  for (const k of ['dev.end.kicker', 'dev.end.title.a', 'dev.end.title.b', 'dev.end.next', 'dev.end.keep', 'dev.end.nextNote', 'dev.end.knowhow', 'dev.mail.from', 'dev.ev.wait', 'dev.ev.cm'])
    for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang][k], lang + ' ' + k);
});
