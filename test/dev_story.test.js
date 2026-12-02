'use strict';
// 사건 2지선다 · 게임사 대응 단계 · 풍자 엔딩 · 개발 노하우 자리(Task 14)
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Dev = G.Dev;
const NOW = new Date(2026, 11, 2, 12).getTime();
const world = (o) => {
  const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState();
  w.dev.seed = 777; w.dev.stats.done = 1; w.dev.stage = 1; w.dev.users = 1000;
  Object.assign(w.dev, o || {});
  return w;
};
const evOf = id => Dev.EVENTS.find(e => e.id === id);
const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, (m || '') + ' ' + a + ' vs ' + b);

test('story_table_shape', () => {
  assert.ok(Dev.EVENTS.length >= 8);
  const VOC = ['money', 'users', 'rating', 'pts', 'stageNudge'];
  for (const e of Dev.EVENTS) {
    assert.ok(typeof e.id === 'string' && Number.isInteger(e.minStage) && e.w >= 0, e.id);
    for (const k of ['a', 'b']) for (const f in e[k].eff) assert.ok(VOC.includes(f), e.id + '.' + k + '.' + f);
    for (const lang of ['ko', 'en', 'zh']) for (const s of ['', '.d', '.a', '.b', '.ra', '.rb']) assert.ok(G.LANG[lang]['dev.ev.' + e.id + s], lang + ' dev.ev.' + e.id + s);
  }
  assert.ok(evOf('ending') && evOf('ending').w === 0, 'ending is never rolled');
  assert.ok(Dev.EVENTS.filter(e => e.w > 0).length >= 8);
  for (let i = 1; i <= 5; i++) for (const lang of ['ko', 'en', 'zh']) {
    assert.ok(G.LANG[lang]['dev.mail.stage' + i], lang + ' stage' + i);
    assert.ok(G.LANG[lang]['dev.mail.stage' + i + '.b'], lang + ' stage' + i + '.b');
  }
});

test('story_event_two_choices', () => {
  const w = world();
  assert.strictEqual(Dev.choose(w, 'a').ok, false, 'no event, no choice');
  let spawned = null;
  for (let i = 0; i < 25 && !spawned; i++) { const ev = Dev.tick(w, 60, NOW, true); spawned = ev.find(e => e.type === 'devEv'); }
  assert.ok(spawned, 'an event shows within eventMin max');
  assert.strictEqual(w.dev.ev.cur, spawned.id);
  assert.ok(evOf(spawned.id).minStage <= w.dev.stage);
  // 정해진 사건으로 효과 확인: 후원 메일 a = 지금 수입 n분치
  w.dev.ev.cur = 'donate';
  const inc = Dev.income(w), m0 = w.dev.money, t0 = w.dev.t.online;
  const r = Dev.choose(w, 'a');
  assert.ok(r.ok);
  close(w.dev.money - m0, inc * 60 * evOf('donate').a.eff.money, 'money');
  close(r.eff.money, inc * 60 * evOf('donate').a.eff.money, 'eff.money');
  assert.strictEqual(w.dev.ev.cur, null);
  assert.strictEqual(w.dev.ev.last.donate, 'a');
  const lo = Dev.CFG.eventMin[0] * 60, hi = Dev.CFG.eventMin[1] * 60;
  assert.ok(w.dev.ev.nextAt >= t0 + lo && w.dev.ev.nextAt <= t0 + hi, 'next event time rolled');
  assert.strictEqual(Dev.choose(w, 'b').ok, false);
  assert.strictEqual(Dev.choose(Object.assign(world(), {}), 'x').ok, false);
});

test('story_event_effect_vocab', () => {
  // users 비율 · rating ± · pts 칸 분석 비율 · stageNudge(4까지)
  const w = world();
  w.dev.slots[0].p = 'gold';
  const need = Dev.next(w, 'gold').need;
  w.dev.ev.cur = 'stream';
  const u0 = w.dev.users, s0 = w.dev.stage;
  Dev.choose(w, 'a');
  close(w.dev.users, u0 * (1 + evOf('stream').a.eff.users), 'users');
  assert.strictEqual(w.dev.stage, s0 + evOf('stream').a.eff.stageNudge);
  w.dev.ev.cur = 'flood';
  Dev.choose(w, 'a');
  close(w.dev.prog['gold:1'], need * evOf('flood').a.eff.pts, 'pts');
  // stageNudge는 4를 넘지 못한다
  const w2 = world({ stage: 4 }); w2.dev.ev.cur = 'stream'; Dev.choose(w2, 'a');
  assert.strictEqual(w2.dev.stage, 4);
});

test('story_event_waits_no_penalty', () => {
  const a = world(), b = world();
  a.dev.ev.cur = 'bomb'; a.dev.ev.nextAt = 1e12;
  b.dev.ev.nextAt = 1e12;
  for (let i = 0; i < 180; i++) { Dev.tick(a, 60, NOW, true); Dev.tick(b, 60, NOW, true); }
  assert.strictEqual(a.dev.ev.cur, 'bomb', 'still waiting');
  close(a.dev.rating, b.dev.rating, 'rating');
  close(a.dev.money, b.dev.money, 'money');
  close(a.dev.users, b.dev.users, 'users');
  assert.strictEqual(a.dev.stage, b.dev.stage);
});

test('story_cm_auto', () => {
  const w = world();
  w.dev.nodes['us.cm'] = 1;
  w.dev.ev.cur = 'flood'; w.dev.ev.at = w.dev.t.online; w.dev.ev.nextAt = 1e12; w.dev.ev.last.flood = 'b';
  let ev = Dev.tick(w, 119, NOW, true);
  assert.strictEqual(w.dev.ev.cur, 'flood');
  ev = Dev.tick(w, 1, NOW, true);
  const au = ev.find(e => e.type === 'devEvAuto');
  assert.ok(au, 'auto answered after 2 minutes');
  assert.strictEqual(au.id, 'flood'); assert.strictEqual(au.pick, 'b');
  assert.strictEqual(w.dev.ev.cur, null);
  // 지난 선택이 없으면 a
  const w2 = world(); w2.dev.nodes['us.cm'] = 1;
  w2.dev.ev.cur = 'clone'; w2.dev.ev.at = w2.dev.t.online; w2.dev.ev.nextAt = 1e12;
  const e2 = Dev.tick(w2, 130, NOW, true).find(e => e.type === 'devEvAuto');
  assert.strictEqual(e2.pick, 'a');
  // us.cm 없으면 자동 없음
  const w3 = world(); w3.dev.ev.cur = 'clone'; w3.dev.ev.nextAt = 1e12;
  Dev.tick(w3, 600, NOW, true);
  assert.strictEqual(w3.dev.ev.cur, 'clone');
});

test('story_replies_and_meme', () => {
  // qa.replies: 별점 피해 × event.hit
  const w = world(), w2 = world();
  w2.dev.nodes['qa.replies'] = 2;
  for (const x of [w, w2]) { x.dev.rating = 4; x.dev.ev.cur = 'bomb'; Dev.choose(x, 'b'); }
  const hit = evOf('bomb').b.eff.rating;
  assert.ok(hit < 0);
  close(w.dev.rating, 4 + hit);
  close(w2.dev.rating, 4 + hit * Dev.fam(w2.dev, 'event.hit'));
  assert.ok(Dev.fam(w2.dev, 'event.hit') < 1);
  // us.meme: 별점 테러를 25%로 사용자 +로
  let conv = 0;
  for (let n = 0; n < 200; n++) {
    const x = world({ seed: 1000 + n }); x.dev.nodes['us.meme'] = 1; x.dev.nodes['us.cm'] = 1; x.dev.rating = 4;
    x.dev.ev.cur = 'bomb'; x.dev.ev.n = n;
    const u0 = x.dev.users, r = Dev.choose(x, 'b');
    if (r.eff.meme) { conv++; close(x.dev.rating, 4); assert.ok(x.dev.users > u0); }
    else close(x.dev.rating, 4 + hit);
  }
  assert.ok(conv >= 30 && conv <= 70, 'about 25%: ' + conv);
});

test('story_stage_monotonic', () => {
  const w = world({ stage: 0, users: Dev.CFG.stageUsers[2] });
  let ev = Dev.tick(w, 0, NOW, true);
  assert.strictEqual(w.dev.stage, 2);
  assert.ok(ev.some(e => e.type === 'devStage' && e.stage === 2));
  assert.ok(w.dev.inbox.some(m => m.k === 'dev.mail.stage2'));
  w.dev.users = 100;
  Dev.tick(w, 0, NOW, true);
  assert.strictEqual(w.dev.stage, 2, 'never goes down');
  w.dev.users = 200000;
  Dev.tick(w, 0, NOW, true);
  assert.strictEqual(w.dev.stage, 4, 'stage 5 needs us.thatapp');
  w.dev.nodes['us.thatapp'] = 1;
  ev = Dev.tick(w, 0, NOW, true);
  assert.strictEqual(w.dev.stage, 5);
  assert.ok(w.dev.inbox.some(m => m.k === 'dev.mail.stage5'));
});

test('story_ending_once', () => {
  const w = world({ users: 200000 });
  w.dev.nodes['us.thatapp'] = 1;
  w.dev.ev.cur = 'clone';   // 기다리던 사건이 있어도 엔딩이 앞선다
  let ev = Dev.tick(w, 0, NOW, true);
  assert.strictEqual(w.dev.stage, 5);
  assert.strictEqual(w.dev.ev.cur, 'ending');
  assert.ok(ev.some(e => e.type === 'devEv' && e.id === 'ending'));
  // us.cm이 있어도 엔딩은 자동으로 고르지 않는다
  w.dev.nodes['us.cm'] = 1;
  Dev.tick(w, 600, NOW, true);
  assert.strictEqual(w.dev.ev.cur, 'ending');
  const r = Dev.choose(w, 'b');
  assert.ok(r.ok && r.eff.ending);
  assert.strictEqual(w.dev.ended, true);
  assert.strictEqual(w.dev.ev.last.ending, 'b');
  for (let i = 0; i < 600; i++) { Dev.tick(w, 60, NOW, true); assert.notStrictEqual(w.dev.ev.cur, 'ending'); if (w.dev.ev.cur) Dev.choose(w, 'a'); }
  assert.strictEqual(w.dev.ended, true);
  const back = G.Save.deserialize(G.Save.serialize(w), NOW + 1000);
  assert.strictEqual(back.dev.ended, true);
  assert.strictEqual(back.dev.stage, 5);
  assert.strictEqual(back.dev.ev.last.ending, 'b');
  Dev.tick(back, 60, NOW, true);
  assert.notStrictEqual(back.dev.ev.cur, 'ending');
  assert.strictEqual(Dev.condMet(back, 'ending'), true);
});

test('story_knowhow_data_only', () => {
  const w = world();
  Object.assign(w.dev.nodes, { 'ana.postit': 3, 'us.button': 2, 'spd.clock': 1 });
  w.dev.money = 1e9;
  assert.strictEqual(Dev.buy(w, 'core.nextgame').ok, false, 'needs the ending');
  const c0 = Dev.cost(w.dev, 'us.ramen');
  w.dev.ended = true;
  assert.ok(Dev.buy(w, 'core.nextgame').ok);
  let sum = 0; for (const k in w.dev.nodes) sum += w.dev.nodes[k];
  assert.strictEqual(w.dev.career.knowhow, sum);
  assert.strictEqual(Dev.cost(w.dev, 'us.ramen'), c0, 'chapter 1 prices unchanged');
  assert.strictEqual(Dev.knowhowMul(w.dev), 1, 'knowhow is spent only in the next chapter');
  close(Dev.knowhowRate(0), 1); close(Dev.knowhowRate(50), 0.5); assert.strictEqual(Dev.knowhowRate(1e6), 0.25);
  assert.deepStrictEqual(P(Dev.CHAPTERS), [{ id: 'fan', gameKey: 'app.fantasy' }]);
  assert.deepStrictEqual(P(Dev.NEXT), []);
});

test('save_compat_story', () => {
  const w = world(); w.dev.money = 123;
  const o = JSON.parse(G.Save.serialize(w));
  o.dev.ev.cur = 'zzz'; o.dev.career.knowhow = -1;
  const back = G.Save.deserialize(JSON.stringify(o), NOW + 1000);
  assert.strictEqual(back.dev.ev.cur, null);
  assert.strictEqual(back.dev.career.knowhow, 0);
  assert.strictEqual(back.dev.money, 123, 'only those values are fixed');
  // 옛 저장(ev 없음)은 기본값으로
  const o2 = JSON.parse(G.Save.serialize(w)); delete o2.dev.ev;
  const b2 = G.Save.deserialize(JSON.stringify(o2), NOW + 1000);
  assert.deepStrictEqual(P(b2.dev.ev), P(Dev.newState().ev));
  assert.strictEqual(b2.dev.money, 123);
  // 깨진 ev 모양은 dev 칸만 새로
  const o3 = JSON.parse(G.Save.serialize(w)); o3.dev.ev = { cur: null, nextAt: -5, last: {} };
  const b3 = G.Save.deserialize(JSON.stringify(o3), NOW + 1000);
  assert.ok(b3 && b3.dev.ev.nextAt >= 0);
});

test('story_no_fan_write', () => {
  const w = world({ users: 200000 }); w.dev.nodes['us.thatapp'] = 1;
  const before = JSON.stringify(w.fan);
  for (let i = 0; i < 300; i++) { Dev.storyTick(w, 60); if (w.dev.ev.cur) Dev.choose(w, i % 2 ? 'a' : 'b'); }
  assert.strictEqual(JSON.stringify(w.fan), before);
});
