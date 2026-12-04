'use strict';
// 첨탑 · 진영 첨탑 (Stage 2 Task 1)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD;
const NOW = new Date(2026, 11, 2, 12).getTime(), DAY = 86400000;

const open = (kind = 'main') => {
  const f = Fan.newGame(1, NOW);
  f.unlocked.spire = true; f.unlocked.spireFaction = true;
  return f;
};
// 시험 전용: 지금 층 전투를 만들고 이긴 것으로 끝낸다(spireWin은 이긴 bt 없이는 안 오른다)
const won = (f, kind, now = NOW) => { const bt = Fan.spireBattle(f, kind, 1, now); if (bt) bt.result = 'win'; return bt; };
const win = (f, kind, now = NOW) => Fan.spireWin(f, kind, won(f, kind, now), now);
const hero = (f, id, lv = 1) => { Fan.addCopy(f, id); f.heroes[id].lv = lv; };

test('spire_unlock', () => {
  const f = Fan.newGame(1, NOW);
  assert.equal(Fan.spireBattle(f, 'main', 1, NOW), null);
  assert.equal(Fan.UNLOCK.spire, '2-15'); assert.equal(Fan.UNLOCK.spireFaction, '10-1');
  f.best = '2-14'; Fan.clearStage(f, '2-15');
  assert.ok(f.unlocked.spire);
  assert.ok(Fan.spireBattle(f, 'main', 1, NOW));
  assert.equal(Fan.spireBattle(f, 'tide', 1, NOW), null);   // 진영 첨탑은 10-1부터
});

test('spire_floor_enemies_deterministic_and_rising', () => {
  assert.deepEqual(P(Fan.spireFloorEnemies('main', 7)), P(Fan.spireFloorEnemies('main', 7)));
  let prev = 0;
  for (const fl of [1, 10, 50, 100, 200, 250]) {
    const p = Fan.spirePower('main', fl);
    assert.ok(p > prev, 'floor ' + fl); prev = p;
  }
  assert.ok(Fan.spirePower('main', 1) <= FD.stagePower('3-1') && Fan.spirePower('main', 1) >= FD.stagePower('2-1') * 0.8);
  assert.ok(Fan.spirePower('main', 250) > FD.stagePower('20-45'));
  assert.equal(Fan.spireFloorEnemies('main', 251), null);
  assert.equal(Fan.spireFloorEnemies('main', 10).some(e => e.tier === 'boss'), true);
  for (const k of FD.BASE_FACTIONS) assert.ok(Fan.spireFloorEnemies(k, 1).length >= 2);
  assert.equal(Fan.spireFloorEnemies('bogus', 1), null);
});

test('spire_reward_once', () => {
  const f = open();
  const bt = Fan.spireBattle(f, 'main', 1, NOW);
  const g0 = f.cur.gold, d0 = f.cur.dust;
  bt.result = 'win';
  const r = Fan.spireWin(f, 'main', bt);
  assert.equal(f.spire.main, 1);
  assert.ok(f.cur.gold > g0 && f.cur.dust > d0);
  const g1 = f.cur.gold;
  assert.equal(Fan.spireWin(f, 'main', bt), null);   // 같은 전투로 두 번 못 받는다
  assert.equal(f.spire.main, 1); assert.equal(f.cur.gold, g1);
  assert.ok(r.rewards.gold > 0);
  const lost = Fan.spireBattle(f, 'main', 2, NOW); lost.result = 'lose';
  assert.equal(Fan.spireWin(f, 'main', lost), null);
  assert.equal(Fan.spireWin(f, 'main'), null);   // bt 없이는 못 오른다
  assert.equal(Fan.spireWin(f, 'main', Fan.spireBattle(f, 'main', 1, NOW)), null);   // 아직 안 이긴 전투
  assert.equal(f.spire.main, 1);
});

test('spire_milestone_10', () => {
  const f = open();
  f.spire.main = 8;
  let r = win(f, 'main'); assert.equal(f.spire.main, 9); assert.equal(r.rewards.dia || 0, 0);
  const n0 = f.gearInv.length, d0 = f.cur.dia, fl0 = f.cur.flyer;
  r = win(f, 'main'); assert.equal(f.spire.main, 10);
  assert.ok(r.rewards.dia > 0 && r.rewards.flyer > 0 && r.rewards.gear >= 1);
  assert.equal(f.cur.dia - d0, r.rewards.dia); assert.ok(f.cur.flyer - fl0 >= r.rewards.flyer);
  assert.equal(f.gearInv.length - n0, r.rewards.gear);
  f.spire.main = 19; r = win(f, 'main'); assert.ok(r.rewards.dia > 0);
});

test('spire_ceiling_chapter_clamp', () => {
  // 235~250층도 20장 무리(1장 몬스터로 돌아가지 않는다)
  const pool = FD.chapterPool(20);
  for (const fl of [236, 245, 249]) assert.ok(Fan.spireFloorEnemies('main', fl).every(e => pool.includes(e.mon)), 'floor ' + fl);
});

test('spire_250_cap', () => {
  const f = open();
  f.spire.main = 249;
  const btTop = won(f, 'main');
  assert.ok(Fan.spireWin(f, 'main', btTop, NOW));
  assert.equal(f.spire.main, 250);
  assert.equal(Fan.spireBattle(f, 'main', 1, NOW), null);
  assert.equal(Fan.spireWin(f, 'main', btTop, NOW), null);
  assert.equal(f.spire.main, 250);
});

test('faction_spire_team_filter', () => {
  const f = open();
  const ids = Object.keys(FD.HERO);
  const of = fac => ids.filter(i => FD.HERO[i].faction === fac);
  const [t1, t2] = of('tide'), c1 = of('cog')[0], w1 = of('wanderer')[0];
  for (const i of [t1, t2, c1, w1]) hero(f, i);
  f.team = [t1, c1, w1, t2, null];
  const bt = Fan.spireBattle(f, 'tide', 1, NOW);
  const refs = bt.allies.map(u => u.ref).sort();
  assert.deepEqual(refs, [t1, t2, w1].sort());
  assert.ok(!refs.includes(c1));
  const mb = Fan.spireBattle(f, 'main', 1, NOW);
  assert.equal(mb.allies.length, 4);
  assert.deepEqual(P(f.team), [t1, c1, w1, t2, null]);   // 편성은 그대로
});

test('faction_spire_daily_limit', () => {
  const f = open();
  const L = Fan.SPIRE.dailyFaction;
  assert.equal(Fan.spireLeft(f, 'tide', NOW), L);
  for (let k = 0; k < L; k++) assert.ok(win(f, 'tide', NOW), 'win ' + k);
  assert.equal(Fan.spireLeft(f, 'tide', NOW), 0);
  assert.equal(Fan.spireBattle(f, 'tide', 1, NOW), null);
  assert.equal(win(f, 'tide', NOW), null);
  assert.equal(f.spire.tide, L);
  assert.equal(Fan.spireLeft(f, 'cog', NOW), L);           // 진영마다 따로
  assert.equal(Fan.spireLeft(f, 'tide', NOW + DAY), L);
  assert.ok(Fan.spireBattle(f, 'tide', 1, NOW + DAY));
  assert.ok(win(f, 'tide', NOW + DAY));
  assert.equal(f.spire.tide, L + 1);
  assert.equal(Fan.spireLeft(f, 'main', NOW), Infinity);   // 본 첨탑은 한도 없음
});

test('spire_live_separate_from_campaign', () => {
  const f = open();
  Fan.tick(f, 1, Fan.NO_MODS, NOW);
  const stage = f.stage;
  const bt = Fan.spireBattle(f, 'main', 1, NOW);
  assert.equal(Fan.spireLive(f), bt);
  G.FB.step(bt, 5, Fan.NO_MODS);
  assert.equal(f.stage, stage);
  Fan.spireClose(f);
  assert.equal(Fan.spireLive(f), null);
});

test('save_compat_spire', () => {
  const w = G.Save.newWorld ? G.Save.newWorld(1, NOW) : null;
  const f = Fan.newGame(1, NOW);
  assert.ok(f.spire && f.spire.main === 0);
  const old = JSON.parse(JSON.stringify(f)); delete old.spire;
  const s = G.Save.deserialize(G.Save.serialize({ xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: old }), NOW);
  assert.ok(s, 'loads');
  assert.equal(s.fan.spire.main, 0);
  assert.ok(s.fan.heroes && Object.keys(s.fan.heroes).length > 0);
  // 깨진 spire만 fan 칸 리셋, xiuxian은 그대로
  const bad = JSON.parse(JSON.stringify(f)); bad.spire = { main: -3, daily: 5 };
  const xs = G.Xiu.newState(1); xs.xiuwei = 777;
  const s2 = G.Save.deserialize(G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: bad }), NOW);
  assert.ok(s2); assert.equal(s2.xiu.xiuwei, 777); assert.equal(s2.fan.spire.main, 0);
  const good = JSON.parse(JSON.stringify(f)); good.spire.main = 42; good.spire.tide = 3;
  const s3 = G.Save.deserialize(G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: good }), NOW);
  assert.equal(s3.fan.spire.main, 42); assert.equal(s3.fan.spire.tide, 3);
});

test('spire_view_helpers', () => {
  const f = open();
  assert.equal(Fan.spireNext(f, 'main'), 1);
  assert.equal(Fan.spireMilestone(1), 10); assert.equal(Fan.spireMilestone(10), 10); assert.equal(Fan.spireMilestone(11), 20);
  assert.equal(Fan.spireMilestone(250), 250); assert.equal(Fan.spireMilestone(251), null);
  assert.equal(Fan.spireTeamPower(f, 'main'), Fan.teamPower(f));
  // 진영 첨탑 진형은 그 진영 + 떠돌이만
  for (const k of FD.BASE_FACTIONS) for (const id of Fan.spireTeam(f, k)) if (id) assert.ok([k, 'wanderer'].includes(FD.HERO[id].faction));
  // 준비: 전투력이 권장 이상이면 true, 잠기면 false
  for (const id in f.heroes) f.heroes[id].lv = 200;
  assert.equal(Fan.spireReady(f, 'main', NOW), true);
  f.unlocked.spire = false;
  assert.equal(Fan.spireReady(f, 'main', NOW), false);
  f.unlocked.spire = true; f.spire.main = 250;
  assert.equal(Fan.spireNext(f, 'main'), null); assert.equal(Fan.spireReady(f, 'main', NOW), false);
});

test('offer_blocked_during_spire_fight', () => {
  const f = open();
  hero(f, Object.keys(FD.HERO)[0]); f.team = [Object.keys(f.heroes)[0], null, null, null, null];
  assert.equal(Fan.offerBlocked(f), false);
  const bt = Fan.spireBattle(f, 'main', 1, NOW);
  assert.ok(bt);
  assert.equal(Fan.offerBlocked(f), true);   // 첨탑 전투 중: 결제 팝업을 띄우지 않는다
  bt.result = 'lose';
  assert.equal(Fan.offerBlocked(f), false);
  Fan.spireClose(f);
  assert.equal(Fan.offerBlocked(f), false);
});

test('spire_daily_clock_backwards_no_reset', () => {
  const f = open();
  const lim = Fan.SPIRE.dailyFaction;
  for (let i = 0; i < lim; i++) assert.ok(win(f, 'tide', NOW), 'win ' + i);
  assert.equal(Fan.spireLeft(f, 'tide', NOW - 2 * DAY), 0);
  assert.equal(won(f, 'tide', NOW - 2 * DAY), null);
});
