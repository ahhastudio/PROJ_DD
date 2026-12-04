'use strict';
// 개발 도구 코드 편집기(view_code.js · data_code.js): 문서 조립 · 진행 → 글자 · 보이는 줄 · 문지르기 간격 · 터미널 줄 (DOM 없는 부분)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll } = require('./helpers');
const G = loadAll();
const C = G.DevCode, D = G.DevCodeData;
const ROOT = path.join(__dirname, '..');

test('code_data_patches_point_into_real_fantasy_files', () => {
  assert.ok(D && D.files && D.patches, 'data_code.js loads');
  for (const id of ['gameSpeed', 'gold', 'xp', 'autoClaim']) assert.ok(D.patches[id], 'patch ' + id);
  for (const id in D.patches) {
    const P = D.patches[id], F = D.files[P.x];
    assert.ok(G.MP.feat(id), 'real feature ' + id);
    assert.ok(F && /^src\/fantasy\/\w+\.js$/.test(F.path) && fs.existsSync(path.join(ROOT, F.path)), id + ' file ' + (F && F.path));
    assert.ok(P.at >= 0 && P.at + P.del <= F.lines.length, id + ' anchor in range');
    assert.ok(P.add.length >= 2 && P.add.some(s => s.includes("'" + id + "'")), id + ' add lines name the feature');
  }
  // 조각 줄은 실제 파일 줄에서 왔다(트레이너 훅만 지움): 함수 시작 줄은 원문에 그대로 있다
  for (const k in D.files) {
    const F = D.files[k], src = fs.readFileSync(path.join(ROOT, F.path), 'utf8');
    assert.ok(F.lines.length >= 15 && F.lines.length <= 64, k + ' size ' + F.lines.length);
    assert.ok(F.lines.some(s => s.includes(F.sym) && src.includes(s.trim())), k + ' has its function line');
    assert.ok(!F.lines.some(s => /mods\.(mul|flag)\('(gold|xp|godMode|ultInstant|ssr100|idleUncap|enemyHp)'\)/.test(s)), k + ' trainer hooks cleaned');
  }
});

test('code_doc_assembles_patch_into_context', () => {
  const d = C.doc('gameSpeed', { step: 1 });
  assert.strictEqual(d.path, 'src/fantasy/sim.js');
  assert.strictEqual(d.sym, 'Fan.tick');
  assert.ok(d.real);
  assert.ok(d.add.some(s => s.includes("sec *= mp.mul('gameSpeed')")), d.add.join('\n'));
  assert.ok(d.add[0].includes('×1.25') && !/\{v\}|\{lv\}/.test(d.add.join('')), '단계 값이 들어간다');
  assert.ok(C.doc('gameSpeed', { step: 3 }).add[0].includes('×2'), 'step 3 = ×2');
  assert.strictEqual(d.total, d.add.reduce((n, s) => n + s.length + 1, 0));
  // 넣는 자리 바로 위가 기준 줄, 들여쓰기도 같다
  assert.ok(d.base[d.ins - 1].s.includes('return events;'));
  assert.strictEqual(d.add[1].match(/^\s*/)[0], d.base[d.ins - 1].s.match(/^\s*/)[0]);
  // 지우고 바꾸는 패치: 지운 줄은 del
  const g = C.doc('godMode');
  assert.strictEqual(g.base.filter(r => r.k === 'del').length, 1);
  assert.ok(g.base.find(r => r.k === 'del').s.includes('const floor'));
  // 수리(hotfix)는 첫 줄에 HOTFIX
  assert.ok(C.doc('gold', { step: 2, fix: true }).add[0].includes('HOTFIX'));
});

test('code_fallback_module_for_features_without_patch', () => {
  const ids = G.MP.FEATURES.map(f => f.id).filter(id => id !== 'master' && !D.patches[id]);
  assert.ok(ids.length > 3);
  for (const id of ids) {
    const d = C.doc(id);
    assert.strictEqual(d.path, 'modpal/hooks/' + id + '.js');
    assert.ok(!d.real && d.add.length >= 12 && d.total > 200, id);
    assert.ok(d.add.join('\n').includes("mp.on('" + id + "')"));
    assert.deepStrictEqual(C.doc(id).add, d.add, '결정론');
    for (const s of d.add.concat(d.base.map(r => r.s))) assert.ok(!/cheat\s*engine|wemod|fling/i.test(s));
  }
  // 읽기 전용(칸 1 비었을 때)
  const r = C.idleDoc();
  assert.strictEqual(r.total, 0);
  assert.strictEqual(C.view(r, 0).cur, -1);
});

test('code_progress_to_chars_and_visible_rows', () => {
  const d = C.doc('gameSpeed');
  assert.strictEqual(C.typed(0, d.total), 0);
  assert.strictEqual(C.typed(0.5, d.total), Math.floor(d.total / 2));
  assert.strictEqual(C.typed(1, d.total), d.total);
  assert.strictEqual(C.typed(1.7, d.total), d.total);
  assert.strictEqual(C.typed(-1, d.total), 0);
  assert.strictEqual(C.typed(NaN, d.total), 0);
  // 아직 안 침: 넣는 자리에 빈 커서 줄 하나
  const v0 = C.view(d, 0), n = d.base.length;
  assert.strictEqual(v0.rows.length, n + 1);
  assert.strictEqual(v0.cur, d.ins);
  assert.strictEqual(v0.rows[v0.cur].s, '');
  // 첫 줄 다 치고 둘째 줄 3글자
  const L0 = d.add[0].length + 1, v1 = C.view(d, L0 + 3);
  assert.strictEqual(v1.rows[d.ins].k, 'add');
  assert.strictEqual(v1.rows[d.ins + 1].k, 'cur');
  assert.strictEqual(v1.rows[d.ins + 1].s, d.add[1].slice(0, 3));
  assert.strictEqual(v1.col, 3);
  // 다 침: 커서 없음, 넣은 줄 수만큼 뒤 줄 번호가 밀린다
  const v2 = C.view(d, d.total), k = d.add.length;
  assert.strictEqual(v2.cur, -1);
  assert.strictEqual(v2.rows.filter(r => r.k === 'add').length, k);
  assert.strictEqual(v2.rows[d.ins].n, d.base[d.ins - 1].n + 1);
  assert.strictEqual(v2.rows[d.ins + k].n, d.base[d.ins].n + k);
  // 지운 줄: 번호 없음, 그 뒤는 (넣은 − 지운)만큼
  const g = C.doc('godMode'), vg = C.view(g, g.total), di = vg.rows.findIndex(r => r.k === 'del');
  assert.strictEqual(vg.rows[di].n, '');
  const last = vg.rows[vg.rows.length - 1], lastBase = g.base[g.base.length - 1];
  assert.strictEqual(last.n, lastBase.n + g.add.length - 1);
  // 단어 끝: 늘 앞으로, total을 넘지 않는다
  for (const at of [0, 5, d.total - 1]) { const e = C.wordEnd(d, at); assert.ok(e > at && e <= d.total, at + '→' + e); }
});

test('code_scrub_rate_limit', () => {
  const st = {};
  assert.strictEqual(C.scrub(st, 100, 100, 0), false, '첫 점은 기준만');
  assert.strictEqual(C.scrub(st, 110, 100, 200), false, '10px — 아직');
  assert.strictEqual(C.scrub(st, 130, 100, 400), true, '누적 30px · 150ms 지남');
  assert.strictEqual(C.scrub(st, 170, 100, 450), false, '50ms 만에 또 — 안 됨');
  assert.strictEqual(C.scrub(st, 175, 100, 620), true, '누적 거리는 남아 있고 150ms 지남');
  assert.strictEqual(C.scrub(st, 176, 100, 900), false, '1px — 거리 모자람');
  assert.strictEqual(C.scrub(st, NaN, 1, 1000), false);
  assert.strictEqual(C.scrub(null, 1, 1, 1), false);
  // 빠르게 문질러도 초당 최대 1000/150번 남짓
  const s2 = {};
  let n = 0;
  for (let t = 0; t <= 3000; t += 16) if (C.scrub(s2, (t * 3) % 400, 50, t)) n++;
  assert.ok(n <= Math.ceil(3000 / C.SCRUB.ms) + 1 && n >= 10, String(n));
});

test('code_scrub_reuses_tap_rule_and_boost_hook', () => {
  const Dev = G.Dev, w = { dev: Dev.newState() }, t = 1e6;
  assert.strictEqual(Dev.tapMul(w, t), 1);
  Dev.tap(w, t); Dev.tap(w, t + 100);
  assert.strictEqual(Dev.tapMul(w, t + 200), 2, '겹치지 않는다(×2)');
  assert.strictEqual(Dev.tapMul(w, t + 100 + Dev.TAP_MS + 1), 1);
  // 노드 업그레이드 자리: tapBoost만 바꾸면 배율이 바뀐다
  const keep = Dev.tapBoost;
  Dev.tapBoost = () => 3;
  try { Dev.tap(w, t); assert.strictEqual(Dev.tapMul(w, t + 1), 3); } finally { Dev.tapBoost = keep; }
  assert.strictEqual(Dev.tapBoost(w), Dev.TAP_MUL);
});

test('tap_boost_nodes_raise_mul_and_duration', () => {
  const Dev = G.Dev, t = 1e6, N = Dev.NODE;
  for (const id of ['ana.tap', 'ana.tapcap', 'ana.tapsec']) assert.ok(N[id], id);
  const w = { dev: Dev.newState() };
  assert.strictEqual(Dev.tapBoost(w), 2); assert.strictEqual(Dev.tapMs(w), 3000);
  w.dev.nodes['ana.tap'] = 1; assert.strictEqual(Dev.tapBoost(w), 2.5);
  w.dev.nodes['ana.tap'] = 2; assert.strictEqual(Dev.tapBoost(w), 3, '받침대 Lv2 = ×3');
  w.dev.nodes['ana.tapcap'] = 2; assert.strictEqual(Dev.tapBoost(w), 3.5);
  w.dev.nodes['ana.tapcap'] = 4; assert.strictEqual(Dev.tapBoost(w), 4, '연습 키캡 Lv4 = ×4');
  w.dev.nodes['ana.tapsec'] = 3; assert.strictEqual(Dev.tapMs(w), 6000, '메트로놈 Lv3 = 6초');
  Dev.tap(w, t);
  assert.strictEqual(Dev.tapMul(w, t + 5000), 4, '6초 동안 ×4');
  assert.ok(Dev.tapLeft(w, t + 1) <= 6 && Dev.tapLeft(w, t + 1) > 5.9);
  assert.strictEqual(Dev.tapMul(w, t + 6001), 1);
  // 시간 연장은 처음 두드린 그 순간 지속 시간으로(노드를 사면 다음 두드림부터)
  assert.strictEqual(Dev.tapLeft(w, t - 1e9), 6, '벽시계가 뒤로 튀어도 지속 시간까지만');
  // 선행 · 값: 받침대는 포스트잇 다음, 곁 노드는 받침대 Lv1 다음. 시대 3(1:00 무렵 살 만한 값)
  assert.strictEqual(N['ana.tap'].pre.join(), 'ana.postit');
  assert.strictEqual(N['ana.tapcap'].pre.join(), 'ana.tap'); assert.strictEqual(N['ana.tapsec'].pre.join(), 'ana.tap');
  const w2 = { dev: Dev.newState() };
  for (const id of ['ana.tap', 'ana.tapcap', 'ana.tapsec']) { assert.strictEqual(Dev.nodeEra(id, 0), 3, id); assert.ok(Dev.cost(w2.dev, id) <= 40000, id + ' ' + Dev.cost(w2.dev, id)); }
  // 효과 글: 산 뒤 배율 · 초
  G.setLang('ko');
  const e = Dev.explain({ dev: Dev.newState() }, 'ana.tap');
  assert.strictEqual(e.what.key + ' ' + e.what.vars.x, 'dev.x.ana.tap 2.5');
  const e2 = Dev.explain({ dev: Dev.newState() }, 'ana.tapsec');
  assert.strictEqual(e2.what.vars.v + ' ' + e2.what.vars.s, '1 4');
  for (const l of ['ko', 'en', 'zh']) for (const id of ['ana.tap', 'ana.tapcap', 'ana.tapsec']) for (const k of ['dev.n.' + id, 'dev.n.' + id + '.d', 'dev.ns.' + id, 'dev.x.' + id]) assert.ok(G.LANG[l][k], l + ':' + k);
  assert.ok(G.LANG.ko['dev.tap.badge'].includes('{x}'));
});

test('code_build_terminal_lines', () => {
  G.setLang('ko');
  const d = C.doc('gameSpeed'), a = C.buildLines(d, 1, false, 0), b = C.buildLines(d, 1, true, 1350);
  assert.ok(a[0][1].startsWith('$ mp build gameSpeed'));
  assert.ok(a.some(l => l[1].includes('passed')));
  assert.strictEqual(a[a.length - 1][0], 'warn', '배포 대기');
  assert.strictEqual(b[b.length - 1][0], 'dep');
  assert.ok(b[b.length - 1][1].includes('1,350') || b[b.length - 1][1].includes('1350'), b[b.length - 1][1]);
  assert.ok(C.html("if (mp && mp.on('gold')) x = 0x1F; // 주석").includes('c-com'));
  assert.ok(C.html("const s = 'a // b';").includes('c-str') && !C.html("const s = 'a // b';").includes('c-com'), '따옴표 속 //는 주석이 아니다');
  for (const L of ['ko', 'en', 'zh']) for (const k of ['ro', 'roTag', 'term', 'prob', 'probNone', 'probRun', 'out', 'watching', 'idleTerm', 'wait', 'deployed', 'pos']) assert.ok(G.LANG[L]['dev.code.' + k], L + ' ' + k);
});
