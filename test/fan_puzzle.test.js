'use strict';
// 전술 시험 — 정해진 영웅으로 푸는 퍼즐 전투 (Stage 3 Task 3)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, FB = G.FB;
const NOW = new Date(2026, 11, 2, 12).getTime();

const lastOf = ev => { const e = ev.filter(x => x.t === 'end').pop(); return e ? e.result : null; };
const replayPz = (pz, team, auto, inputs) => {
  const sp = Fan.puzzleSpecs(pz, team);
  return lastOf(FB.replay(sp.allies, sp.foes, pz.seed, { autoUlt: auto }, inputs || []));
};
const naiveTeam = pz => pz.heroes.slice(0, 5).map(h => h.id);
// 6장 · 7장까지 깬 팬(해금 포함)
const fanAt = best => {
  const f = Fan.newGame(1, NOW);
  f.best = best;
  Fan.syncUnlocks(f);
  return f;
};
// 정답 입력대로 살아 있는 전투를 끝까지 돌린다
const playLive = (bt, inputs) => {
  const ev = [];
  while (!bt.result && bt.tick <= FB.K.LIMIT) {
    for (const inp of inputs) if (inp.tick === bt.tick) FB.useUlt(bt, inp.a);
    ev.push(...FB.step(bt, FB.K.TICK));
  }
  return ev;
};

test('puzzle_data_valid', () => {
  assert.equal(FD.PUZZLES.length, 30);
  const ids = new Set();
  for (let ch = 6; ch <= 20; ch++) assert.equal(FD.PUZZLES.filter(p => p.ch === ch).length, 2, 'ch ' + ch);
  for (const pz of FD.PUZZLES) {
    assert.ok(/^p\d+_\d$/.test(pz.id), pz.id);
    assert.ok(!ids.has(pz.id), 'dup ' + pz.id); ids.add(pz.id);
    assert.equal(FD.PUZZLE[pz.id], pz);
    assert.ok(Number.isInteger(pz.seed) && pz.seed > 0, pz.id + ' seed');
    assert.ok(pz.heroes.length >= 5 && pz.heroes.length <= 7, pz.id + ' heroes n');
    const cand = pz.heroes.map(h => h.id);
    assert.equal(new Set(cand).size, cand.length, pz.id + ' hero dup');
    for (const h of pz.heroes) {
      assert.ok(FD.HERO[h.id], pz.id + ' hero ' + h.id);
      assert.ok(Number.isInteger(h.lv) && h.lv >= 1 && Number.isInteger(h.tier) && h.tier >= 0 && h.tier < FD.TIERS.length, pz.id + ' hero lv/tier');
    }
    assert.ok(pz.foes.length >= 1 && pz.foes.length <= 5, pz.id + ' foes n');
    const pos = new Set();
    for (const e of pz.foes) {
      assert.ok(FD.MONSTERS[e.mon] || FD.BOSSES[e.mon], pz.id + ' mon ' + e.mon);
      assert.ok(e.tier in FD.TIER_MUL && Number.isInteger(e.lv) && e.lv >= 1, pz.id + ' foe lv/tier');
      assert.ok(Number.isInteger(e.pos) && e.pos >= 0 && e.pos < 5 && !pos.has(e.pos), pz.id + ' foe pos'); pos.add(e.pos);
    }
    const S = pz.solution, team = S.team.filter(Boolean);
    assert.equal(S.team.length, 5, pz.id + ' team len');
    assert.ok(team.length >= 1 && new Set(team).size === team.length, pz.id + ' team dup');
    for (const id of team) assert.ok(cand.includes(id), pz.id + ' not candidate ' + id);
    assert.equal(typeof S.auto, 'boolean');
    assert.equal(pz.auto, S.auto, pz.id + ' auto flag = solution.auto');
    for (const inp of S.inputs) assert.ok(Number.isInteger(inp.tick) && inp.tick >= 0 && Number.isInteger(inp.a) && inp.a >= 0 && inp.a < team.length, pz.id + ' input');
    if (S.auto) assert.equal(S.inputs.length, 0, pz.id + ' auto solution has no inputs');
    assert.equal(pz.reward.dia, 50); assert.equal(pz.reward.flyer, 1); assert.ok(pz.reward.gold > 0);
    for (const lang of ['ko', 'en', 'zh']) for (const k of ['fan.pz.' + pz.id, 'fan.pz.' + pz.id + '.d']) assert.ok(G.LANG[lang][k], lang + ' ' + k);
  }
});

test('puzzle_solutions_win', () => {
  for (const pz of FD.PUZZLES) {
    assert.equal(replayPz(pz, pz.solution.team, pz.solution.auto, pz.solution.inputs), 'win', pz.id);
  }
});

test('puzzle_not_trivial', () => {
  const lose = FD.PUZZLES.filter(pz => replayPz(pz, naiveTeam(pz), true, []) !== 'win');
  assert.ok(lose.length * 2 >= FD.PUZZLES.length, 'naive loses only ' + lose.length + ' / ' + FD.PUZZLES.length);
});

// 살아 있는 전투(퍼즐 화면이 쓰는 길)도 정답대로 하면 이긴다
test('puzzle_live_battle_matches_replay', () => {
  const f = fanAt('20-40');
  for (const pz of FD.PUZZLES) {
    const bt = Fan.puzzleBattle(f, pz.id, pz.solution.team, { auto: pz.solution.auto });
    assert.ok(bt, pz.id);
    assert.equal(Fan.sideLive(f).mode, 'puzzle');
    assert.equal(Fan.sideLive(f).bt, bt);
    playLive(bt, pz.solution.inputs);
    assert.equal(FB.over(bt), 'win', pz.id);
  }
});

test('puzzle_fixed_units', () => {
  const pz = FD.PUZZLES[0], team = pz.solution.team;
  const f = fanAt('6-40');
  const run = () => { const bt = Fan.puzzleBattle(f, pz.id, team, { auto: true }); return JSON.stringify(playLive(bt, [])); };
  const a = run();
  // 후보 영웅을 팬이 가지고 · 레벨을 올리고 · 장비를 달아도 같은 전투
  for (const h of pz.heroes) { Fan.addCopy(f, h.id); f.heroes[h.id].lv = 200; f.heroes[h.id].tier = 8; }
  Fan.rollGear(f, 12);
  for (const it of f.gearInv.slice()) for (const h of pz.heroes) if (Fan.equip(f, h.id, it.uid)) break;
  f.team = team.slice();
  assert.ok(pz.heroes.some(h => Object.keys(f.heroes[h.id].gear).length > 0), 'gear worn');
  assert.equal(run(), a);
});

test('puzzle_gate', () => {
  const f0 = Fan.newGame(1, NOW);
  assert.equal(Fan.puzzleBattle(f0, 'p6_1', FD.PUZZLE.p6_1.solution.team), null);
  assert.ok(Fan.puzzleList(f0).every(x => !x.open));
  const f = fanAt('6-40');
  assert.equal(f.unlocked.puzzle, true);
  const L = Fan.puzzleList(f);
  assert.equal(L.length, 30);
  assert.deepEqual(P(L.filter(x => x.open).map(x => x.id)), ['p6_1', 'p6_2']);
  assert.ok(Fan.puzzleBattle(f, 'p6_1', FD.PUZZLE.p6_1.solution.team));
  assert.equal(Fan.puzzleBattle(f, 'p7_1', FD.PUZZLE.p7_1.solution.team), null);
  f.best = '7-39';
  assert.equal(Fan.puzzleBattle(f, 'p7_1', FD.PUZZLE.p7_1.solution.team), null);
  f.best = '7-40';
  assert.ok(Fan.puzzleBattle(f, 'p7_1', FD.PUZZLE.p7_1.solution.team));
  assert.equal(Fan.puzzleBattle(f, 'nope', FD.PUZZLE.p6_1.solution.team), null);
});

test('puzzle_team_rules', () => {
  const f = fanAt('6-40'), pz = FD.PUZZLE.p6_1, c = pz.heroes.map(h => h.id);
  assert.equal(Fan.puzzleBattle(f, pz.id, [c[0], c[0], null, null, null]), null);        // 중복
  assert.equal(Fan.puzzleBattle(f, pz.id, [null, null, null, null, null]), null);         // 빈 진형
  const outsider = FD.HEROES.map(h => h.id).find(id => !c.includes(id));
  assert.equal(Fan.puzzleBattle(f, pz.id, [outsider, c[1], null, null, null]), null);     // 후보 밖
  assert.equal(Fan.puzzleBattle(f, pz.id, [c[0], c[1]]), null);                           // 5칸이 아님
  const bt = Fan.puzzleBattle(f, pz.id, [null, c[1], null, c[0], null]);
  assert.ok(bt);
  assert.deepEqual(P(bt.allies.map(u => [u.ref, u.pos])), [[c[1], 1], [c[0], 3]]);
  assert.equal(bt.seed, pz.seed);
  assert.equal(bt.opts.autoUlt, false);
  assert.equal(Fan.puzzleBattle(f, pz.id, [null, c[1], null, c[0], null], { auto: true }).opts.autoUlt, true);
});

test('puzzle_reward_once', () => {
  const f = fanAt('6-40'), pz = FD.PUZZLE.p6_1;
  const win = () => { const bt = Fan.puzzleBattle(f, pz.id, pz.solution.team, { auto: pz.solution.auto }); playLive(bt, pz.solution.inputs); return bt; };
  const dia0 = f.cur.dia, fl0 = f.cur.flyer, g0 = f.cur.gold;
  // 진 전투 · 끝나지 않은 전투는 받지 않는다
  const lose = Fan.puzzleBattle(f, pz.id, pz.solution.team);
  assert.equal(Fan.puzzleWin(f, pz.id, lose), null);
  lose.result = 'lose';
  assert.equal(Fan.puzzleWin(f, pz.id, lose), null);
  const bt1 = win();
  const r1 = Fan.puzzleWin(f, pz.id, bt1);
  assert.deepEqual(P(r1.rewards), P(pz.reward));
  assert.equal(r1.first, true);
  assert.equal(f.cur.dia, dia0 + 50); assert.equal(f.cur.flyer, fl0 + 1); assert.equal(f.cur.gold, g0 + pz.reward.gold);
  assert.equal(f.puzzle.done[pz.id], true);
  assert.equal(Fan.puzzleWin(f, pz.id, bt1), null);                 // 같은 bt 두 번
  assert.equal(Fan.puzzleWin(f, 'p6_2', win()), null);              // 다른 시험의 bt
  const r2 = Fan.puzzleWin(f, pz.id, win());                         // 다시 풀기: 보상 없음
  assert.equal(r2.first, false);
  assert.deepEqual(P(r2.rewards), {});
  assert.equal(f.cur.dia, dia0 + 50); assert.equal(f.cur.flyer, fl0 + 1);
  assert.ok(Fan.puzzleList(f).find(x => x.id === pz.id).done);
  // 집계: 처음 깰 때만 1
  assert.ok(Fan.COUNT_KEYS.includes('puzzle'));
  assert.equal(f.total.puzzle, 1);
});

test('save_compat_puzzle', () => {
  const f = Fan.newGame(1, NOW);
  assert.deepEqual(P(f.puzzle), { done: {} });
  const old = JSON.parse(JSON.stringify(f)); delete old.puzzle;
  old.cur.gold = 4321;
  const xs = G.Xiu.newState(1); xs.xiuwei = 888;
  const ser = fan => G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan });
  const s = G.Save.deserialize(ser(old), NOW);
  assert.ok(s);
  assert.deepEqual(P(s.fan.puzzle), { done: {} });
  assert.equal(s.fan.cur.gold, 4321); assert.equal(s.xiu.xiuwei, 888);
  // 깨진 칸 → 시험 칸만 기본값
  for (const bad of [{ done: { nope: true } }, { done: [] }, { done: { p6_1: 1 } }, 'x', { done: null }]) {
    const b = JSON.parse(JSON.stringify(f)); b.puzzle = bad; b.cur.gold = 999;
    const s2 = G.Save.deserialize(ser(b), NOW);
    assert.ok(s2, JSON.stringify(bad));
    assert.deepEqual(P(s2.fan.puzzle), { done: {} });
    assert.equal(s2.fan.cur.gold, 999); assert.equal(s2.xiu.xiuwei, 888);
  }
  // 좋은 칸은 그대로
  const g = JSON.parse(JSON.stringify(f)); g.puzzle = { done: { p6_1: true, p9_2: true } };
  assert.deepEqual(P(G.Save.deserialize(ser(g), NOW).fan.puzzle), { done: { p6_1: true, p9_2: true } });
});
