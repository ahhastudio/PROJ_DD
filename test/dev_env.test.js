'use strict';
// 개발 도구 템포 2차(2026-12-03 설계서): 작업 환경 업그레이드 · 소품 · 새 사건(DOM 없음)
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const Dev = G.Dev;
const NOW = new Date(2026, 11, 3, 12).getTime();
const world = () => { const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState(); return w; };

test('env_table_shape', () => {
  assert.ok(Array.isArray(Dev.ENV) && Dev.ENV.length >= 10);
  const ids = new Set();
  let prev = 0;
  for (const e of Dev.ENV) {
    assert.ok(typeof e.id === 'string' && !ids.has(e.id), 'unique id ' + e.id); ids.add(e.id);
    assert.ok(e.at > prev, 'earned thresholds rise: ' + e.id); prev = e.at;
    assert.ok(typeof e.glyph === 'string' && e.glyph.length >= 1, 'glyph ' + e.id);
  }
  // 큰 단계 = 작업 환경 업그레이드(설계서 4~5번 → 6번: 봇 큰 순간 공백 때문) — 단계 이름은 ENV_STAGES 순서 그대로
  const bigs = Dev.ENV.filter(e => e.big);
  assert.ok(bigs.length >= 4 && bigs.length <= 8, 'bigs ' + bigs.length);
  assert.deepStrictEqual([...bigs.map(e => e.id)], [...Dev.ENV_STAGES.slice(1)]);
  assert.strictEqual(Dev.ENV_STAGES.length, bigs.length + 1);
});

test('env_steps_and_stage_from_earned', () => {
  assert.strictEqual(Dev.envStepsOf(0), 0);
  assert.strictEqual(Dev.envStepsOf(Dev.ENV[0].at - 1), 0);
  assert.strictEqual(Dev.envStepsOf(Dev.ENV[0].at), 1);
  assert.strictEqual(Dev.envStepsOf(1e15), Dev.ENV.length);
  assert.strictEqual(Dev.envStepsOf(NaN), 0);
  const bi = Dev.ENV.findIndex(e => e.big);
  assert.strictEqual(Dev.envStageOf(bi), 0);
  assert.strictEqual(Dev.envStageOf(bi + 1), 1);
  assert.strictEqual(Dev.envStageOf(Dev.ENV.length), Dev.ENV_STAGES.length - 1);
});

test('env_tick_emits_each_step_once', () => {
  const w = world();
  assert.strictEqual(Dev.envTick(w).length, 0, 'nothing at start');
  w.dev.stats.earned = Dev.ENV[2].at;
  const ev = Dev.envTick(w);
  const steps = e => e.type === 'devEnv' || e.type === 'devPartOpen';
  assert.deepStrictEqual([...ev.filter(steps).map(e => e.id)], [...Dev.ENV.slice(0, 3).map(e => e.id)]);
  // 2026-12-04: 큰 부품은 「나옴」(devPartOpen — 사는 건 Dev.buyPart), 소품은 그대로 devEnv
  assert.ok(ev.filter(steps).every(e => e.type === (Dev.ENV_BY[e.id].big ? 'devPartOpen' : 'devEnv')));
  assert.strictEqual(w.dev.env, 3);
  assert.strictEqual(Dev.envTick(w).length, 0, 'once');
  w.dev.stats.earned = 1e15;
  const all = Dev.envTick(w).filter(steps);
  assert.strictEqual(all.length, Dev.ENV.length - 3);
  // 화면 단계 = 산 부품 수(나오기만 하면 0 그대로), 개발량 단계 = 나온 수
  assert.strictEqual(Dev.envStage(w.dev), 0);
  assert.strictEqual(Dev.partsOpen(w.dev), Dev.ENV_STAGES.length - 1);
});

test('env_runs_inside_dev_tick_and_offline', () => {
  const w = world();
  w.dev.stats.earned = Dev.ENV[0].at;
  const ev = Dev.tick(w, 1, NOW, true);
  assert.ok(ev.some(e => (e.type === 'devEnv' || e.type === 'devPartOpen') && e.id === Dev.ENV[0].id), 'tick raises env');
  // 오프라인 수입으로 넘어도 정산 사건에 들어간다(돌아오면 카드)
  const w2 = world();
  w2.dev.users = 1000; w2.dev.stats.earned = Dev.ENV[1].at - 1;
  const r = Dev.offline(w2, 3600000, NOW);
  assert.ok(r.ev.some(e => e.type === 'devEnv' || e.type === 'devPartOpen'), 'offline income raises env');
});

test('env_novelty_kind', () => {
  const w = world();
  const small = Dev.ENV.find(e => !e.big), big = Dev.ENV.find(e => e.big);
  const a = Dev.novOf(w, { type: 'devEnv', id: small.id, big: false, stage: 0 });
  assert.strictEqual(a.kind, 'env'); assert.strictEqual(a.big, false);
  const b = Dev.novOf(w, { type: 'devEnv', id: big.id, big: true, stage: 1 });
  assert.strictEqual(b.kind, 'env'); assert.strictEqual(b.big, true);
  assert.strictEqual(Dev.novOf(w, { type: 'devEnv', id: big.id, big: true, stage: 1 }), null, 'once');
  assert.strictEqual(Dev.novOf(w, { type: 'devEnv', id: 'nope' }), null, 'unknown id');
  for (const lang of ['ko', 'en', 'zh']) {
    G.setLang(lang);
    for (const it of [a, b]) {
      const t = Dev.novText(w, it);
      assert.ok(t.title && t.hint && !/\{|dev\./.test(t.title + t.hint), lang + ' ' + JSON.stringify(t));
    }
  }
  G.setLang('ko');
  const lk = G.DevNov.bigLook(b);
  assert.strictEqual(lk.tone, 'env'); assert.strictEqual(lk.badge, big.glyph);
});

test('env_text_all_langs', () => {
  for (const lang of ['ko', 'en', 'zh']) {
    for (const s of Dev.ENV_STAGES) assert.ok(G.LANG[lang]['dev.env.' + s], lang + ' stage ' + s);
    for (const e of Dev.ENV) for (const k of ['', '.h']) assert.ok(G.LANG[lang]['dev.env.' + e.id + k], lang + ' dev.env.' + e.id + k);
  }
});

test('env_save_roundtrip_and_old_save_derives', () => {
  const w = world();
  w.dev.stats.earned = Dev.ENV[3].at; Dev.envTick(w);
  const w2 = G.Save.deserialize(G.Save.serialize(w), NOW);
  assert.strictEqual(w2.dev.env, 4);
  // 옛 저장(env 없음): 누적 매출로 단계를 정하고, 카드는 다시 띄우지 않는다
  const o = JSON.parse(G.Save.serialize(w)); delete o.dev.env; delete o.dev.pb; o.dev.stats.earned = Dev.ENV[5].at;
  const w3 = G.Save.deserialize(JSON.stringify(o), NOW);
  assert.strictEqual(w3.dev.env, 6);
  assert.strictEqual(Dev.envTick(w3).length, 0);
  // 깨진 값도 매출로
  for (const bad of [-1, 2.5, 'x', 999]) {
    const o2 = JSON.parse(G.Save.serialize(w)); o2.dev.env = bad;
    const w4 = G.Save.deserialize(JSON.stringify(o2), NOW);
    assert.strictEqual(w4.dev.env, Dev.envStepsOf(w4.dev.stats.earned), 'bad ' + bad);
  }
});

test('story_phase2_events', () => {
  // 2차: 게임사의 새 대응 · 커뮤니티 반응 사건이 뒤쪽 단계(2~4)에 깔린다
  const late = Dev.EVENTS.filter(e => e.w > 0 && e.minStage >= 2);
  assert.ok(Dev.EVENTS.filter(e => e.w > 0).length >= 18, 'events ' + Dev.EVENTS.length);
  assert.ok(Dev.EVENTS.filter(e => e.w > 0 && e.minStage >= 4).length >= 5, 'stage-4 events for the late game');
  for (const id of ['detect', 'warn', 'official', 'tuber', 'press', 'boss']) assert.ok(Dev.EVENT[id], id);
  assert.ok(late.length >= 13);
});
// 단계마다 CSS(CRT · 끊김 · 막대)는 dev_spec.test.js가 본다(사양 업그레이드로 바꿈)
