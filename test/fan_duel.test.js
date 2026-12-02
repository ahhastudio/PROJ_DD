'use strict';
// 결투장 — 가짜 서버 순위전 (Stage 3 Task 5)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, FB = G.FB;
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const MON = at(2026, 12, 7);   // 월요일
const mk = (now = MON) => {
  const f = Fan.newGame(1, now);
  f.best = '10-5'; Fan.syncUnlocks(f);
  const ids = FD.HEROES.slice(0, 8).map(h => h.id);
  ids.forEach((id, i) => { Fan.addCopy(f, id); f.heroes[id].lv = 30; if (i < 5) f.team[i] = id; });
  return f;
};

test('duel_data', () => {
  const D = Fan.DUEL;
  assert.equal(D.daily, 5); assert.equal(D.start, 1000); assert.deepEqual(P(D.opp), [0.75, 0.9, 1.05]);
  assert.equal(D.lose, 10); assert.equal(D.defense, 3); assert.equal(D.board, 60);
  assert.equal(D.ranks.length, 6); assert.equal(D.ranks[5][0], Infinity);
  for (const [, r] of D.ranks) assert.ok(r.medal > 0 && r.gold > 0 && r.dia === undefined);
  assert.ok(Fan.COUNT_KEYS.includes('duel'));
  for (const lang of ['ko', 'en', 'zh']) {
    for (let i = 0; i < 30; i++) for (const p of ['na', 'nb']) assert.ok(G.LANG[lang]['fan.du.' + p + '.' + i], lang + p + i);
    assert.ok(G.LANG[lang]['fan.mail.duelWeek.t'] && G.LANG[lang]['fan.mail.duelWeek.b']);
  }
  assert.equal(new Set(Array.from({ length: 30 }, (_, i) => G.LANG.ko['fan.du.na.' + i])).size, 30);
  assert.equal(new Set(Array.from({ length: 30 }, (_, i) => G.LANG.ko['fan.du.nb.' + i])).size, 30);
});

test('duel_opponents_deterministic', () => {
  const f = mk(); Fan.duelRoll(f, MON);
  const a = Fan.duelOpponents(f, MON), b = Fan.duelOpponents(f, MON);
  assert.equal(a.length, 3);
  assert.deepEqual(P(a), P(b));
  const names = new Set(Array.from({ length: 30 }, (_, i) => G.LANG.ko['fan.du.na.' + i]));
  const nb = new Set(Array.from({ length: 30 }, (_, i) => G.LANG.ko['fan.du.nb.' + i]));
  G.setLang && G.setLang('ko');
  for (const o of a) {
    assert.match(o.name, /^\[S\d+\] /);
    assert.equal(o.team.length, 5);
    assert.equal(new Set(o.team.map(t => t.id)).size, 5);
    assert.ok(o.power > 0);
    const body = o.name.replace(/^\[S\d+\] /, '');
    assert.ok([...names].some(x => body.startsWith(x) && nb.has(body.slice(x.length))), o.name);
  }
  // 진형 전투력 ≈ 내 진형 × opp[k]
  const my = Fan.teamPower(f);
  a.forEach((o, k) => assert.ok(Math.abs(o.power / (my * Fan.DUEL.opp[k]) - 1) < 0.2, k + ': ' + o.power + ' vs ' + my));
  assert.ok(a[0].power < a[2].power);
  assert.deepEqual(a.map(o => o.rating), [900, 1000, 1100]);
  Fan.duelRefresh(f, MON);
  assert.notDeepEqual(P(Fan.duelOpponents(f, MON)), P(a));
  assert.equal(f.duel.refresh, 1);
  const g = mk(); Fan.duelRoll(g, MON);
  assert.deepEqual(P(Fan.duelOpponents(g, MON)), P(a));
  const next = at(2026, 12, 8);
  assert.notDeepEqual(P(Fan.duelOpponents(g, next)), P(a));
});

test('duel_daily_attempts', () => {
  const f = mk();
  for (let i = 0; i < 5; i++) { const bt = Fan.duelBattle(f, 1, null, MON); assert.ok(bt, 'try ' + i); assert.equal(bt.duel.k, 1); }
  assert.equal(Fan.duelBattle(f, 1, null, MON), null);
  assert.equal(f.duel.used, 5);
  assert.ok(Fan.duelBattle(f, 0, null, at(2026, 12, 8)));
  assert.equal(f.duel.used, 1);
  // 시계가 뒤로 가도 횟수가 돌아오지 않는다
  for (let i = 0; i < 4; i++) Fan.duelBattle(f, 0, null, at(2026, 12, 8));
  assert.equal(Fan.duelBattle(f, 0, null, MON), null);
  // 잠긴 상태 · 잘못된 칸
  const g = mk(); g.unlocked = {};
  assert.equal(Fan.duelBattle(g, 0, null, MON), null);
  assert.equal(Fan.duelBattle(mk(), 3, null, MON), null);
});

test('duel_abandon_counts_as_loss', () => {
  const f = mk(); Fan.duelRoll(f, MON);
  const bt = Fan.duelBattle(f, 1, 7, MON);
  assert.ok(bt); assert.equal(Fan.sideLive(f).mode, 'duel');
  assert.equal(f.duel.rating, 990); assert.equal(f.cur.medal, 4); assert.equal(f.duel.used, 1);
  assert.equal(bt.duel.opp.rating, 1000);
  // 지는 마무리도 같은 값, 한 번만
  const r = Fan.duelFinish(f, bt, MON);
  assert.deepEqual(P(r), { win: false, dRating: -10, medal: 4 });
  assert.equal(f.duel.rating, 990); assert.equal(f.cur.medal, 4);
  assert.equal(Fan.duelFinish(f, bt, MON), null);
  assert.equal(Fan.sideLive(f), null);
});

test('duel_win_rating', () => {
  const f = mk(); Fan.duelRoll(f, MON);
  const bt = Fan.duelBattle(f, 2, 7, MON);
  assert.equal(bt.duel.opp.rating, 1100);
  bt.result = 'win';
  const r = Fan.duelFinish(f, bt, MON);
  assert.deepEqual(P(r), { win: true, dRating: 30, medal: 12 });
  assert.equal(f.duel.rating, 1030); assert.equal(f.cur.medal, 12); assert.equal(f.duel.wins, 1);
  assert.equal(Fan.duelFinish(f, bt, MON), null);
  assert.equal(f.total.duel, 1);
  assert.equal(f.duel.log.filter(e => e.kind === 'atk').length, 1);
  assert.equal(f.duel.log[0].win, true);
  // 낮은 상대는 최소 8
  const g = mk(); Fan.duelRoll(g, MON); g.duel.rating = 1500;
  const b2 = Fan.duelBattle(g, 0, 7, MON); b2.result = 'win';
  b2.duel.opp.rating = 0;
  assert.equal(Fan.duelFinish(g, b2, MON).dRating, 8);
  const h = mk(); Fan.duelRoll(h, MON); h.duel.rating = 0;
  const b3 = Fan.duelBattle(h, 2, 7, MON); b3.duel.opp.rating = 5000; b3.result = 'win';
  assert.equal(Fan.duelFinish(h, b3, MON).dRating, 40);
});

test('duel_battle_runs_and_uses_hero_specs', () => {
  const f = mk(); Fan.duelRoll(f, MON);
  const bt = Fan.duelBattle(f, 1, 5, MON);
  assert.equal(bt.allies.length, 5); assert.equal(bt.foes.length, 5);
  let n = 0; while (!FB.over(bt) && n++ < 20000) FB.step(bt, FB.K.TICK, Fan.NO_MODS);
  assert.ok(FB.over(bt));
  const r = Fan.duelFinish(f, bt, MON);
  assert.equal(r.win, FB.over(bt) === 'win');
});

test('duel_defense_on_day_roll', () => {
  const f = mk(); Fan.duelRoll(f, MON);
  const l0 = f.duel.log.length;
  assert.equal(l0, 0);   // 처음 여는 날은 방어 굴림 없음
  Fan.duelRoll(f, MON); assert.equal(f.duel.log.length, l0);
  const r0 = f.duel.rating;
  Fan.duelRoll(f, at(2026, 12, 8));
  const defs = f.duel.log.filter(e => e.kind === 'def');
  assert.equal(defs.length, 3);
  const d = f.duel.log.slice(-3).reduce((s, e) => s + e.d, 0);
  assert.equal(f.duel.rating, r0 + d);
  assert.ok(f.duel.log.slice(-3).every(e => Math.abs(e.d) === 8 && e.d > 0 === e.win));
  assert.equal(f.duel.used, 0);
  const n = f.duel.log.length;
  Fan.duelRoll(f, MON);   // 시계 뒤로
  assert.equal(f.duel.log.length, n);
  // 결정론
  const g = mk(); Fan.duelRoll(g, MON); Fan.duelRoll(g, at(2026, 12, 8));
  assert.deepEqual(P(g.duel.log.map(e => [e.win, e.d])), P(f.duel.log.map(e => [e.win, e.d])));
  // 기록은 최대 20
  for (let i = 9; i < 20; i++) Fan.duelRoll(f, at(2026, 12, i));
  assert.ok(f.duel.log.length <= 20);
});

test('duel_weekly_mail_once', () => {
  const f = mk(); Fan.duelRoll(f, MON);
  f.duel.rating = 1400;
  const before = f.mail.list.length;
  Fan.duelRoll(f, at(2026, 12, 8));
  assert.equal(f.mail.list.length, before);   // 같은 주
  const nxt = at(2026, 12, 14);
  const rating = f.duel.rating;
  Fan.duelRoll(f, nxt);
  const ms = f.mail.list.filter(m => m.key === 'duelWeek');
  assert.equal(ms.length, 1);
  assert.ok(ms[0].rewards.medal > 0 && ms[0].rewards.gold > 0);
  assert.equal(ms[0].rewards.dia, undefined);
  assert.ok(ms[0].vars.rank >= 1);
  assert.ok(f.duel.rating >= 1000 && f.duel.rating <= 1000 + Math.floor((rating - 1000) * 0.5) + 24 + 1);
  Fan.duelRoll(f, nxt);
  Fan.duelRoll(f, at(2026, 12, 15));
  assert.equal(f.mail.list.filter(m => m.key === 'duelWeek').length, 1);
  // 시계가 뒤로 가도 새 우편이 없다
  Fan.duelRoll(f, MON);
  assert.equal(f.mail.list.filter(m => m.key === 'duelWeek').length, 1);
  // rating 반 줄어듦(방어 굴림 제외하고 직접)
  const g = mk(); Fan.duelRoll(g, MON); g.duel.rating = 1400; g.duel.week = '2026-12-07'; g.duel.day = '2026-12-13';
  Fan.duelRoll(g, nxt);
  const own = g.duel.log.slice(-3).reduce((s, e) => s + e.d, 0);
  assert.equal(g.duel.rating, 1200 + own);
});

test('duel_board_and_defense_setting', () => {
  const f = mk(); Fan.duelRoll(f, MON);
  const b = Fan.duelBoard(f, MON);
  assert.ok(b.rank >= 1 && b.rank <= 61);
  assert.equal(b.top.length, 10);
  for (let i = 1; i < 10; i++) assert.ok(b.top[i - 1].rating >= b.top[i].rating);
  assert.deepEqual(P(Fan.duelBoard(f, MON)), P(b));
  f.duel.rating = 99999;
  assert.equal(Fan.duelBoard(f, MON).rank, 1);
  assert.ok(Fan.duelBoard(f, MON).top[0].me);
  f.duel.rating = 0; assert.equal(Fan.duelBoard(f, MON).rank, 61);
  // 날마다 조금 오른다
  const g = mk(); Fan.duelRoll(g, MON);
  const sum = bb => bb.top.reduce((s, x) => s + x.rating, 0);
  assert.ok(sum(Fan.duelBoard(g, at(2026, 12, 10))) > sum(Fan.duelBoard(g, MON)));
  // 방어 진형
  const t = f.team.slice();
  assert.equal(Fan.duelSetDefense(f, t), true);
  assert.deepEqual(P(f.duel.def), P(t));
  assert.equal(Fan.duelSetDefense(f, ['nope', null, null, null, null]), false);
  assert.equal(Fan.duelSetDefense(f, [t[0], t[0], null, null, null]), false);
  assert.equal(Fan.duelSetDefense(f, [t[0]]), false);
});

test('save_compat_duel', () => {
  const f = mk();
  const def = { day: '', week: '', used: 0, refresh: 0, rating: 1000, def: [null, null, null, null, null], log: [], wins: 0 };
  assert.deepEqual(P(Fan.newGame(1, MON).duel), def);
  const old = JSON.parse(JSON.stringify(f)); delete old.duel; old.cur.gold = 4321;
  const xs = G.Xiu.newState(1); xs.xiuwei = 888;
  const ser = fan => G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan });
  const s = G.Save.deserialize(ser(old), MON);
  assert.ok(s);
  assert.deepEqual(P(s.fan.duel), def);
  assert.equal(s.fan.cur.gold, 4321); assert.equal(s.xiu.xiuwei, 888);
  const bads = [{ day: 3 }, { used: -1 }, { used: 1.5 }, { refresh: 'x' }, { rating: NaN }, { rating: -5 }, { def: [null] }, { def: ['zzz', null, null, null, null] },
    { log: [{ at: 1, kind: 'zz', win: true, d: 1 }] }, { log: 'x' }, { wins: -1 }, 'x', null];
  for (const bad of bads) {
    const b = JSON.parse(JSON.stringify(f)); b.duel = (bad && typeof bad === 'object') ? Object.assign({}, def, bad) : bad; b.cur.gold = 999;
    const s2 = G.Save.deserialize(ser(b), MON);
    assert.ok(s2, JSON.stringify(bad));
    assert.deepEqual(P(s2.fan.duel), def, JSON.stringify(bad));
    assert.equal(s2.fan.cur.gold, 999); assert.equal(s2.xiu.xiuwei, 888);
  }
  const g = JSON.parse(JSON.stringify(f));
  g.duel = { day: '2026-12-07', week: '2026-12-07', used: 2, refresh: 1, rating: 1042, def: [f.team[0], null, null, null, null], log: [{ at: 5, kind: 'atk', win: true, d: 20 }], wins: 3 };
  assert.deepEqual(P(G.Save.deserialize(ser(g), MON).fan.duel), g.duel);
});

test('duel_win_flag', () => {
  const W = { flag: k => k === 'duelWin', mul: () => 1 };
  const mkLoss = () => { const f = mk(); Fan.duelRoll(f, MON); const bt = Fan.duelBattle(f, 2, 7, MON); bt.result = 'lose'; return { f, bt }; };
  const a = mkLoss();
  const r = Fan.duelFinish(a.f, a.bt, MON, W);
  assert.equal(r.win, true); assert.equal(r.dRating, 30);
  assert.equal(a.f.duel.rating, 1030); assert.equal(a.f.cur.medal, 12); assert.equal(a.f.duel.wins, 1);
  const b = mkLoss();
  assert.equal(Fan.duelFinish(b.f, b.bt, MON, Fan.NO_MODS).win, false);
  assert.equal(b.f.duel.rating, 990);
  const c = mkLoss();
  assert.equal(Fan.duelFinish(c.f, c.bt, MON).win, false);
});

test('duel_top_cosmetic', () => {
  const T = { flag: k => k === 'duelTop', mul: () => 1 };
  const f = mk(); Fan.duelRoll(f, MON); f.duel.rating = 1000;
  const real = Fan.duelBoard(f, MON), top = Fan.duelBoard(f, MON, T), none = Fan.duelBoard(f, MON, Fan.NO_MODS);
  assert.deepEqual(P(none), P(real));
  assert.ok(real.rank > 1 && !real.fake);
  assert.equal(top.rank, 1); assert.equal(top.fake, true);
  assert.ok(top.top[0].me);
  assert.equal(top.top[0].rating, top.top[1].rating + 17);
  assert.equal(f.duel.rating, 1000);
  // 주간 정산은 진짜 순위
  const g = mk(); Fan.duelRoll(g, MON); g.duel.rating = 1000;
  Fan.duelBoard(g, MON, T);
  Fan.duelRoll(g, at(2026, 12, 14));
  const m = g.mail.list.filter(x => x.key === 'duelWeek')[0];
  assert.ok(m.vars.rank > 1);
});

test('duel_top_cosmetic_rank_61', () => {
  const T = { flag: k => k === 'duelTop', mul: () => 1 };
  const f = mk(); Fan.duelRoll(f, MON); f.duel.rating = 0;
  const real = Fan.duelBoard(f, MON);
  assert.equal(real.rank, 61); assert.ok(!real.fake);
  const b = Fan.duelBoard(f, MON, T);
  assert.equal(b.rank, 1); assert.equal(b.fake, true);
  assert.ok(b.top[0].me);
  assert.equal(b.top[0].rating, b.top[1].rating + 17);
  assert.equal(b.top.length, 10);
  assert.equal(f.duel.rating, 0);
  assert.equal(Fan.duelBoard(f, MON, Fan.NO_MODS).rank, 61);
  // 주간 정산은 진짜 순위
  Fan.duelBoard(f, at(2026, 12, 13), T);
  Fan.duelRoll(f, at(2026, 12, 14));
  const ms = f.mail.list.filter(m => m.key === 'duelWeek');
  assert.equal(ms.length, 1);
  assert.equal(ms[0].vars.rank, 61);
});

test('duel_top_reward_rank_is_real', () => {
  const T = { flag: k => k === 'duelTop', mul: () => 1 };
  const f = mk(); Fan.duelRoll(f, MON); f.duel.rating = 0;
  const real = Fan.duelBoard(f, MON), top = Fan.duelBoard(f, MON, T);
  assert.equal(top.realRank, real.rank);
  assert.equal(Fan.duelRewardRank(top), 61);
  assert.equal(Fan.duelRewardRank(real), 61);
  assert.equal(real.realRank, undefined);
});
