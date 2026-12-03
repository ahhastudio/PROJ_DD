'use strict';
// 개발 도구 템포(2026-12-03 설계서 1차): 「새로운 것」 · 「큰 순간」 가려내기와 카드 줄 세우기(DOM 없음)
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Dev = G.Dev;
const NOW = new Date(2026, 11, 3, 12).getTime();
const world = () => { const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState(); return w; };

test('tempo_feature_first_ship_is_novelty', () => {
  const w = world();
  const a = Dev.novOf(w, { type: 'devDone', id: 'godMode', step: 1 });
  assert.strictEqual(a.kind, 'feat'); assert.strictEqual(a.id, 'godMode'); assert.strictEqual(a.big, false);
  assert.strictEqual(Dev.novOf(w, { type: 'devDone', id: 'godMode', step: 1 }), null, 'only once');
  assert.strictEqual(Dev.novOf(w, { type: 'devDone', id: 'gold', step: 3 }), null, 'a higher step of a non-speed feature is not new');
});

test('tempo_speed_steps', () => {
  const w = world();
  const f = G.MP.feat('gameSpeed');
  assert.strictEqual(Dev.novOf(w, { type: 'devDone', id: 'gameSpeed', step: 1 }).kind, 'feat', 'first ship = new feature');
  const seen = [];
  for (let s = 2; s <= f.steps.length; s++) {
    const n = Dev.novOf(w, { type: 'devDone', id: 'gameSpeed', step: s });
    assert.strictEqual(n.kind, 'spd', 'step ' + s);
    assert.strictEqual(n.x, f.steps[s - 1]);
    if (n.big) seen.push(n.x);
  }
  assert.deepStrictEqual(seen, [2, 4, 8], 'big speed steps ×2 · ×4 · ×8');
});

test('tempo_flag_nodes_and_slots', () => {
  const w = world();
  assert.strictEqual(Dev.novOf(w, { type: 'devBuy', id: 'ana.logger', lv: 1 }).kind, 'node');
  assert.strictEqual(Dev.novOf(w, { type: 'devBuy', id: 'ana.postit', lv: 1 }), null, 'number node is not new');
  assert.strictEqual(Dev.novOf(w, { type: 'devBuy', id: 'us.ramen', lv: 4 }), null);
  // 작업 대기열 첫 칸 · 다중 실행기 레벨마다 = 새 칸(옛 「아하」 목록 그대로)
  assert.ok(Dev.novOf(w, { type: 'devBuy', id: 'ana.queue', lv: 1 }));
  assert.strictEqual(Dev.novOf(w, { type: 'devBuy', id: 'ana.queue', lv: 2 }), null);
  for (const lv of [1, 2, 3]) assert.ok(Dev.novOf(w, { type: 'devBuy', id: 'ana.multi', lv }), 'multi ' + lv);
  // 모든 flag 노드(노트북 제외)는 새로운 것
  for (const n of Dev.NODES) if (n.id !== 'core.laptop' && n.eff.some(e => e.flag)) assert.ok(Dev.novNodeLv(n.id), n.id);
});

test('tempo_story_first_and_usage_stages', () => {
  const w = world();
  assert.strictEqual(Dev.novOf(w, { type: 'devEv', id: 'bomb' }).kind, 'ev');
  assert.strictEqual(Dev.novOf(w, { type: 'devEv', id: 'bomb' }), null, 'second time is old');
  w.dev.ev.last.donate = 'a';   // 옛 저장: 이미 고른 사건은 본 것
  assert.strictEqual(Dev.novOf(w, { type: 'devEv', id: 'donate' }), null);
  assert.strictEqual(Dev.novOf(w, { type: 'devEv', id: 'ending' }), null, 'ending has its own screen');
  for (const s of [1, 2, 3, 4]) { const n = Dev.novOf(w, { type: 'devStage', stage: s }); assert.strictEqual(n.kind, 'stage'); assert.strictEqual(n.big, true); assert.strictEqual(n.pct, [0, 5, 25, 50, 75][s]); }
  assert.strictEqual(Dev.novOf(w, { type: 'devStage', stage: 5 }), null, 'stage 5 = ending screen');
  assert.strictEqual(Dev.novOf(w, { type: 'devReady', id: 'gold', step: 1 }), null);
  assert.ok(P(w.dev.nov), 'seen state lives in dev.nov');
});

test('tempo_seen_survives_save', () => {
  const w = world();
  Dev.novOf(w, { type: 'devEv', id: 'flood' });
  const w2 = G.Save.deserialize(G.Save.serialize(w), NOW);
  assert.ok(w2 && w2.dev, 'loads');
  assert.strictEqual(Dev.novOf(w2, { type: 'devEv', id: 'flood' }), null);
  // 옛 저장(nov 없음)도 불러진다
  const o = JSON.parse(G.Save.serialize(w)); delete o.dev.nov;
  const w3 = G.Save.deserialize(JSON.stringify(o), NOW);
  assert.ok(w3 && w3.dev && w3.dev.nov && typeof w3.dev.nov === 'object');
});

test('tempo_text_has_what_and_how', () => {
  const w = world();
  for (const lang of ['ko', 'en', 'zh']) {
    G.setLang(lang);
    const items = [Dev.novOf(world(), { type: 'devDone', id: 'godMode', step: 1 }), Dev.novOf(world(), { type: 'devDone', id: 'gameSpeed', step: 5 }),
      Dev.novOf(world(), { type: 'devBuy', id: 'ana.deploy', lv: 1 }), Dev.novOf(world(), { type: 'devBuy', id: 'ana.multi', lv: 2 }),
      Dev.novOf(world(), { type: 'devEv', id: 'bomb' }), Dev.novOf(world(), { type: 'devStage', stage: 2 })];
    for (const it of items) {
      const t = Dev.novText(w, it);
      assert.ok(t.title && t.hint && !/\{|dev\.|mp\./.test(t.title + t.hint), lang + ' ' + it.k + ' ' + JSON.stringify(t));
    }
  }
  G.setLang('ko');
  assert.match(Dev.novText(w, Dev.novOf(world(), { type: 'devDone', id: 'godMode', step: 1 })).title, /무적/);
});

test('tempo_queue_merges_and_orders', () => {
  const q = Dev.novQueue();
  const it = (k, big) => ({ k, kind: big ? 'stage' : 'feat', big: !!big });
  Dev.novPush(q, [it('a'), it('b')]);
  Dev.novPush(q, [it('c'), it('d'), it('S', true)]);
  // 큰 순간이 먼저, 작은 것은 카드 하나에 3개까지 묶는다
  const first = Dev.novNext(q);
  assert.strictEqual(first.type, 'big'); assert.deepStrictEqual(P(first.items.map(x => x.k)), ['S']);
  const c1 = Dev.novNext(q);
  assert.strictEqual(c1.type, 'card'); assert.deepStrictEqual(P(c1.items.map(x => x.k)), ['a', 'b', 'c']);
  const c2 = Dev.novNext(q);
  assert.deepStrictEqual(P(c2.items.map(x => x.k)), ['d']);
  assert.strictEqual(Dev.novNext(q), null);
  // 같은 키는 겹치지 않는다
  Dev.novPush(q, [it('a'), it('a')]);
  assert.strictEqual(Dev.novNext(q).items.length, 1);
});

test('tempo_presentation_route', () => {
  const N = G.DevNov;
  assert.strictEqual(N.route({ type: 'big', items: [] }, false), 'big', 'big moments always take the screen');
  assert.strictEqual(N.route({ type: 'card', items: [] }, true), 'card');
  assert.strictEqual(N.route({ type: 'card', items: [] }, false), 'toast', 'dev tools closed → desktop toast');
  const w = world();
  w.wm = { wins: { devtools: { open: true, min: false, z: 1 } }, topZ: 1 };
  assert.strictEqual(N.devVisible(w), true);
  w.wm.wins.devtools.min = true;
  assert.strictEqual(N.devVisible(w), false);
  assert.deepStrictEqual(P(N.bigLook({ kind: 'spd', x: 4 })), { badge: '×4', tone: 'spd' });
  assert.deepStrictEqual(P(N.bigLook({ kind: 'stage', pct: 25 })), { badge: '25%', tone: 'stage' });
  assert.strictEqual(typeof G.DevBig.show, 'function', 'big moment presentation is reusable (phase 2)');
});

test('tempo_gaps_helper', () => {
  assert.deepStrictEqual(P(Dev.novGaps([4, 7, 20, 22], 4, 30)), { max: 13, at: 7, gaps: [3, 13, 2, 8] });
});

// ── 배치 지렛대 ──
test('tempo_first_event_after_eventFirst', () => {
  const w = world();
  w.dev.stats.done = 1;
  const at = [];
  for (let i = 0; i < 40 && !at.length; i++) { const ev = Dev.tick(w, 60, NOW, true); if (ev.some(e => e.type === 'devEv')) at.push(w.dev.t.online); }
  assert.ok(Dev.CFG.eventFirst > 0, 'eventFirst set');
  assert.ok(Math.abs(at[0] - (Dev.CFG.eventFirst * 60 + 60)) <= 60, 'first event ≈ eventFirst after first ship: ' + at[0]);
});

test('tempo_request_gate_by_peak_users', () => {
  const w = world();
  const id = Object.keys(Dev.PROJ).find(k => Dev.PROJ[k].ask > 0);
  assert.ok(id, 'some feature waits for requests (ask = peak users)');
  const P0 = Dev.PROJ[id];
  if (P0.gate) w.fan.unlocked[P0.gate] = true;
  w.dev.stats.peak = P0.ask - 1;
  const c = Dev.card(w, id);
  assert.strictEqual(c.state, 'gated'); assert.strictEqual(c.why.key, 'dev.gate.ask'); assert.strictEqual(c.why.vars.n, P0.ask);
  w.dev.stats.peak = P0.ask; w.dev.users = 0;   // 최고 기록으로 본다(사용자가 잠깐 줄어도 다시 닫히지 않는다)
  assert.notStrictEqual(Dev.card(w, id).state, 'gated');
  for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang]['dev.gate.ask'], lang);
});

test('tempo_story_prefers_unseen_events', () => {
  const w = world();
  // 단계 4(사건 stageNudge가 더 올리지 못하는 끝)에서 나올 수 있는 사건이 모두 한 번씩 뜬 뒤에야 되풀이 — 2차에서 사건이 19개로 늘었다
  w.dev.seed = 5; w.dev.stats.done = 1; w.dev.stage = 4; w.dev.users = 1000;
  const n = Dev.EVENTS.filter(e => e.w > 0 && e.minStage <= 4).length;
  const seen = [];
  for (let i = 0; i < 2000 && seen.length < n; i++) {
    const ev = Dev.tick(w, 60, NOW, true);
    const e = ev.find(x => x.type === 'devEv');
    if (e) { seen.push(e.id); Dev.choose(w, 'a'); }
  }
  const pool = Dev.EVENTS.filter(e => e.w > 0 && e.minStage <= 4).map(e => e.id);
  assert.deepStrictEqual(P([...new Set(seen.slice(0, pool.length))].sort()), P(pool.slice().sort()), 'every event shows once before any repeats: ' + seen.join(','));
});
