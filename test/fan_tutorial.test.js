'use strict';
// 판타지 첫 실행 튜토리얼 · 해금 미니 안내 — 순수 단계 규칙(G.FanTut). DOM 없음.
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll(), T = G.FanTut, Fan = G.Fan;

const ui0 = () => ({ tab: 'battle', sel: null, mode: 'list', adv: null });
// 시험용 진행 도우미: ctx를 만들어 update
const mk = (seed = 1) => {
  const w = G.Save.newWorld(seed, 1e12), st = w.fanTut, fan = w.fan, ui = ui0();
  const up = (ev = []) => T.update(st, { fan, ui, ev });
  const id = () => (T.step(st) || {}).id || null;
  return { w, st, fan, ui, up, id };
};
const tickUntil = (fan, type, max = 4000) => {
  const out = [];
  for (let i = 0; i < max; i++) {
    const ev = Fan.tick(fan, 0.25, Fan.NO_MODS, 1e12 + i * 250);
    out.push(...ev);
    if (ev.some(e => e.type === type)) return out;
  }
  throw new Error('no ' + type);
};

test('새 세계: 첫 실행 튜토리얼이 처음 단계에서 기다린다', () => {
  const { st, id } = mk();
  assert.strictEqual(T.mainActive(st), true);
  assert.strictEqual(id(), 'hello');
  assert.strictEqual(T.lineKey(st), 'fan.tut.hello.1');
});

test('옛 저장(fanTut 없음)은 끝난 것으로 — 다시 안 뜬다', () => {
  const w = G.Save.newWorld(3, 1e12);
  const o = JSON.parse(G.Save.serialize(w));
  delete o.fanTut;
  const w2 = G.Save.deserialize(JSON.stringify(o), 1e12);
  assert.ok(w2);
  assert.strictEqual(T.mainActive(w2.fanTut), false);
  assert.strictEqual(T.busy(w2.fanTut), false);
});

test('저장 왕복: 진행 단계 · 미뤄 둔 합류 · 미니 기록을 지킨다, 깨진 값은 고친다', () => {
  const { w, st, up } = mk();
  T.next(st, { fan: w.fan }); T.next(st, { fan: w.fan }); up();
  st.joins = ['rashi']; st.mini.recruit = true; st.q = ['spire'];
  const w2 = G.Save.deserialize(G.Save.serialize(w), 1e12);
  assert.strictEqual(T.step(w2.fanTut).id, 'watch');
  assert.deepStrictEqual(P(w2.fanTut.joins), ['rashi']);
  assert.deepStrictEqual(P(w2.fanTut.q), ['spire']);
  assert.strictEqual(w2.fanTut.mini.recruit, true);
  const bad = T.clean({ step: 999, joins: ['nobody', 7], q: ['nope', 'spire'], mini: { x: 1 }, cur: 'zzz', done: false });
  assert.strictEqual(bad.step, T.MAIN.length - 1);
  assert.deepStrictEqual(P(bad.joins), []);
  assert.deepStrictEqual(P(bad.q), ['spire']);
  assert.strictEqual(bad.cur, null);
  assert.strictEqual(T.clean('garbage').done, true);
});

test('처음 시작하면 자동 진행을 끈다(다음 스테이지는 직접 누른다) — 한 번만', () => {
  const { st, fan } = mk();
  assert.strictEqual(fan.auto.push, true);
  T.start(st, fan);
  assert.strictEqual(fan.auto.push, false);
  fan.auto.push = true;
  T.start(st, fan);
  assert.strictEqual(fan.auto.push, true);
});

test('한 바퀴: 관전 → 보상 → 레벨업 → 다음 스테이지 → 합류 → 진형 → 보급함 → 끝 + 보상 한 번', () => {
  const { st, fan, ui, up, id } = mk();
  T.start(st, fan);
  assert.strictEqual(id(), 'hello');
  assert.strictEqual(T.step(st).hold, true);
  T.next(st, { fan }); assert.strictEqual(T.lineKey(st), 'fan.tut.hello.2');
  T.next(st, { fan }); up();
  assert.strictEqual(id(), 'watch');
  assert.ok(!T.step(st).hold, '관전 중엔 전투가 돈다');
  // 첫 전투: 1-1을 깬다 — 합류(라시)는 튜토리얼 합류 단계까지 미룬다
  const ev1 = tickUntil(fan, 'fanClear');
  for (const e of ev1) if (e.type === 'fanJoin') assert.strictEqual(T.deferJoin(st, e.hero), true);
  up(ev1);
  assert.strictEqual(id(), 'reward');
  assert.ok(st.rw && st.rw.gold > 0, '보상 상자에 보여 줄 첫 클리어 보상');
  assert.strictEqual(fan.stage, '1-1', '자동 진행이 꺼져 있어 그 자리');
  assert.strictEqual(T.act(st, { fan, ui }), true); up();
  assert.strictEqual(id(), 'toHeroes');
  assert.match(T.target(st, { fan, ui }), /data-tab="heroes"/);
  ui.tab = 'heroes'; up();
  assert.strictEqual(id(), 'pickHero');
  assert.match(T.target(st, { fan, ui }), /data-id="sunny"/);
  ui.sel = 'sunny'; up();
  assert.strictEqual(id(), 'levelUp');
  up(); assert.strictEqual(id(), 'levelUp', '레벨업 전엔 그대로');
  assert.ok(Fan.levelUp(fan, 'sunny')); up();
  assert.strictEqual(id(), 'toBattle');
  ui.tab = 'battle'; ui.sel = null; up();
  assert.strictEqual(id(), 'nextStage');
  assert.ok(Fan.challenge(fan)); up();
  assert.strictEqual(id(), 'watch2');
  const ev2 = tickUntil(fan, 'fanClear');
  for (const e of ev2) if (e.type === 'fanJoin') assert.strictEqual(T.deferJoin(st, e.hero), true);
  up(ev2);
  assert.strictEqual(id(), 'join');
  assert.deepStrictEqual(P(st.joins), ['rashi', 'toby']);
  T.act(st, { fan, ui }); up();
  assert.deepStrictEqual(P(st.joins), []);
  assert.strictEqual(T.deferJoin(st, 'nina'), false, '합류 단계가 지나면 미루지 않는다');
  assert.strictEqual(id(), 'toForm');
  ui.tab = 'heroes'; up();
  assert.strictEqual(id(), 'formation');
  ui.mode = 'formation'; up();
  assert.strictEqual(id(), 'strongest');
  T.act(st, { fan, ui }); up();
  assert.strictEqual(id(), 'toBattle2');
  ui.tab = 'battle'; up();
  assert.strictEqual(id(), 'chest');
  T.act(st, { fan, ui }); up();
  assert.strictEqual(id(), 'claimChest');
  Fan.claimSupply(fan, 1e12 + 3600e3); up();
  assert.strictEqual(id(), 'gainOk');
  T.act(st, { fan, ui }); up();
  assert.strictEqual(id(), 'end');
  const dia0 = fan.cur.dia;
  T.next(st, { fan }); T.next(st, { fan });
  assert.strictEqual(T.mainActive(st), false);
  assert.strictEqual(fan.cur.dia - dia0, T.REWARD.dia);
  assert.strictEqual(fan.auto.push, true, '끝나면 자동 진행');
  assert.strictEqual(T.step(st), null);
});

test('건너뛰기: 보상은 준다(한 번만), 자동 진행 켬, 미룬 합류를 돌려준다', () => {
  const { st, fan } = mk();
  T.start(st, fan);
  T.deferJoin(st, 'rashi');
  const dia0 = fan.cur.dia;
  const r = T.skip(st, fan);
  assert.deepStrictEqual(P(r.joins), ['rashi']);
  assert.strictEqual(fan.cur.dia - dia0, T.REWARD.dia);
  assert.strictEqual(fan.auto.push, true);
  assert.strictEqual(T.mainActive(st), false);
  // 다시 보기: 처음부터, 보상은 다시 안 준다
  T.replay(st);
  assert.strictEqual(T.mainActive(st), true);
  assert.strictEqual(T.step(st).id, 'hello');
  T.skip(st, fan);
  assert.strictEqual(fan.cur.dia - dia0, T.REWARD.dia);
});

test('다시 보기(진행한 저장): 이미 된 조건 · 갈 곳 없는 단계는 건너뛰고 막히지 않는다', () => {
  const { st, fan, ui, up, id } = mk();
  T.skip(st, fan);
  for (const s of ['1-1', '1-2', '1-3']) Fan.clearStage(fan, s, 0);
  fan.stage = '1-4';
  T.replay(st); T.start(st, fan);
  T.next(st, { fan }); T.next(st, { fan }); up();
  assert.strictEqual(id(), 'watch');
  up([{ type: 'fanFarm', stage: '1-3', rewards: { gold: 5, xp: 5 } }]);
  assert.strictEqual(id(), 'reward');
  T.act(st, { fan, ui }); ui.tab = 'heroes'; up();
  ui.sel = 'sunny'; fan.cur.gold = 0; up();
  assert.strictEqual(id(), 'toBattle', '돈이 없으면 레벨업 단계는 건너뛴다');
  ui.tab = 'battle'; ui.sel = null; up();
  assert.strictEqual(id(), 'nextStage');
  Fan.challenge(fan); up();
  up([{ type: 'fanClear', stage: '1-4', rewards: {} }]);
  assert.strictEqual(id(), 'toForm', '미룬 합류가 없으면 합류 단계는 건너뛴다');
});

test('관전 중 이기기 전 사건(패배)으로는 넘어가지 않는다', () => {
  const { st, fan, up, id } = mk();
  T.next(st, { fan }); T.next(st, { fan }); up();
  up([{ type: 'fanLose', stage: '1-1' }]);
  assert.strictEqual(id(), 'watch');
});

test('막힘 방지: 대상이 없을 때 next로 행동 단계도 넘길 수 있다', () => {
  const { st, fan, up, id } = mk();
  T.next(st, { fan }); T.next(st, { fan }); up();
  up([{ type: 'fanClear', stage: '1-1', rewards: { gold: 1 } }]);
  assert.strictEqual(id(), 'reward');
  T.next(st, { fan, ui: ui0() }); up();
  assert.strictEqual(id(), 'toHeroes');
});

test('해금 미니 안내: 아는 열쇠만 줄 세우고, 첫 튜토리얼이 끝난 뒤 하나씩', () => {
  const { st, fan, ui, up } = mk();
  T.onUnlock(st, 'recruit'); T.onUnlock(st, 'spire'); T.onUnlock(st, 'rush'); T.onUnlock(st, 'recruit');
  assert.deepStrictEqual(P(st.q), ['recruit', 'spire']);
  up();
  assert.strictEqual(st.cur, null, '첫 튜토리얼 중엔 시작하지 않는다');
  T.skip(st, fan);
  assert.strictEqual(T.busy(st), false, '건너뛴 직후엔 아직 시작 전');
  up();
  assert.strictEqual(st.cur, 'recruit');
  assert.strictEqual(T.busy(st), true);
  assert.strictEqual(T.step(st).id, 'tab');
  assert.strictEqual(T.lineKey(st), 'fan.tut.m.recruit.tab');
  ui.tab = 'recruit'; up();
  assert.strictEqual(T.step(st).id, 'go');
  fan.unlocked.recruit = true; fan.cur.flyer = 5;
  const rng = G.rng(7); Fan.recruit(fan, 1, rng); up();
  assert.strictEqual(st.mini.recruit, true);
  assert.strictEqual(st.cur, 'spire');
  ui.tab = 'adv'; up();
  assert.strictEqual(T.step(st).id, 'card');
  assert.match(T.target(st, { fan, ui }), /data-ac="spire"/);
  ui.adv = 'spire'; up();
  assert.strictEqual(st.cur, null);
  assert.strictEqual(st.mini.spire, true);
  T.onUnlock(st, 'spire');
  assert.deepStrictEqual(P(st.q), [], '본 안내는 다시 줄 서지 않는다');
});

test('미니 안내 건너뛰기: 그 안내만 끝', () => {
  const { st, fan, up } = mk();
  T.skip(st, fan);
  T.onUnlock(st, 'duel'); T.onUnlock(st, 'delve'); up();
  assert.strictEqual(st.cur, 'duel');
  const dia = fan.cur.dia;
  T.skip(st, fan);
  assert.strictEqual(fan.cur.dia, dia);
  assert.strictEqual(st.mini.duel, true);
  up();
  assert.strictEqual(st.cur, 'delve');
});

test('모든 미니 안내 열쇠는 실제 해금 열쇠, 글은 ko · en · zh에 있다', () => {
  for (const k of Object.keys(T.MINI)) assert.ok(k in Fan.UNLOCK, k);
  const keys = [];
  for (const s of T.MAIN) for (const k of T.keysOf(s, 'main')) keys.push(k);
  for (const m in T.MINI) for (const s of T.MINI[m]) for (const k of T.keysOf(s, m)) keys.push(k);
  keys.push('fan.tut.name', 'fan.tut.skip', 'fan.tut.skipQ', 'fan.tut.skipYes', 'fan.tut.skipNo', 'fan.tut.reward', 'fan.tut.claim', 'fan.tut.gift', 'fan.tut.tap', 'set.fanTut', 'set.fanTutOn');
  for (const lang of ['ko', 'en', 'zh']) {
    const miss = keys.filter(k => !G.LANG[lang][k]);
    assert.deepStrictEqual(miss, [], lang);
  }
});

test('바탕화면 안내: 판타지 튜토리얼이 판타지 창에서 도는 동안 숨고, 끝나면 이어서', () => {
  const w = G.Save.newWorld(1, 1e12);
  w.wm = { wins: { fantasy: { open: true } } };
  G.Guide.update(w);
  assert.strictEqual(G.Guide.paused(w), true);
  w.wm.wins.fantasy.open = false;
  assert.strictEqual(G.Guide.paused(w), false, '판타지 창을 닫으면 바탕화면 안내가 다시');
  w.wm.wins.fantasy.open = true;
  T.skip(w.fanTut, w.fan);
  assert.strictEqual(G.Guide.paused(w), false);
  assert.strictEqual(G.Guide.update(w).id, 'shipPay');   // USB 다음 = IDE 칸 1의 첫 작업(결제 우회) 배포
});

test('봇 경로는 그대로: 판타지 상태에 튜토리얼 칸이 없다', () => {
  const fan = Fan.newGame(1, 1);
  assert.strictEqual('tut' in fan, false);
  assert.strictEqual(fan.auto.push, true);
});
