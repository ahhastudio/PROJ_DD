'use strict';
// 심층 탐사 — 4층 로그라이크 (Stage 3 Task 2)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, FB = G.FB;
const NOW = new Date(2026, 11, 2, 12).getTime(), DAY = 86400000;

const open = (now = NOW) => {
  const f = Fan.starter(Fan.newGame(1, now), 5);
  f.unlocked.delve = true;
  return f;
};
const started = (now = NOW) => { const f = open(now); assert.ok(Fan.delveStart(f, now)); return f; };
const run = f => f.delve.run;
// 다음 줄 c칸의 종류를 정해 두고 간다(보스 줄은 그대로)
const go = (f, c, kind, now = NOW) => {
  const R = run(f), cell = R.grid[R.r + 1][c];
  if (kind && cell && cell.k !== 'boss') cell.k = kind;
  return Fan.delveMove(f, c, now);
};
// 지금 칸 전투를 열고 이긴 것으로(아군은 그대로) 끝낸다
const winFight = (f, now = NOW) => {
  const bt = Fan.delveBattle(f, now);
  assert.ok(bt, 'battle');
  bt.result = 'win';
  return Fan.delveFinish(f, bt, now);
};
const toEnd = bt => { const ev = []; while (!bt.result) ev.push(...FB.step(bt, 1)); return ev; };
const deadIds = f => Object.keys(run(f).hp).filter(k => run(f).hp[k] === 0);

test('delve_data_tables', () => {
  assert.deepEqual(P(Fan.DELVE.rows), [5, 6, 7, 8]);
  assert.equal(Fan.DELVE.lanes, 3);
  assert.deepEqual(P(Fan.DELVE.kinds), { fight: 46, elite: 12, merchant: 8, spring: 12, revive: 6, boon: 10, helper: 6 });
  assert.deepEqual(P(Fan.DELVE.coin), { fight: 12, elite: 30, boss: [80, 120, 160, 240] });
  assert.deepEqual(P(Fan.DELVE.ess), [{ ess1: 14 }, { ess1: 10, ess2: 8 }, { ess1: 6, ess2: 10, ess3: 5 }, { ess2: 6, ess3: 10 }]);
  assert.equal(Fan.DELVE.pw.length, Fan.DELVE.rows.length);
  assert.equal(FD.BOONS.length, 24);
  const ids = new Set(FD.BOONS.map(b => b.id));
  assert.equal(ids.size, 24);
  const keys = new Set(Fan.EFF_KEYS.concat(['afterWin', 'coinP', 'springP']));
  for (const b of FD.BOONS) {
    assert.ok([1, 2, 3].includes(b.rare), b.id);
    assert.ok(Object.keys(b.eff).length && Object.keys(b.eff).every(k => keys.has(k) && b.eff[k] > 0), b.id);
    if (b.only) assert.ok(FD.BASE_FACTIONS.concat(['wanderer']).includes(b.only.faction) || FD.ROLES.includes(b.only.role), b.id);
    for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang]['fan.boon.' + b.id], lang + ' ' + b.id);
  }
  for (const k of ['afterWin', 'coinP', 'springP']) assert.ok(FD.BOONS.some(b => b.eff[k]), k);
  assert.ok(Fan.COUNT_KEYS.includes('delve'));
});

test('delve_window_3days', () => {
  const k0 = Fan.delveKey(NOW);
  assert.match(k0, /^\d{4}-\d{2}-\d{2}$/);
  // 3일 창: 창의 첫날을 찾는다(이틀 안에 있다)
  let t0 = NOW;
  while (Fan.delveKey(t0 - DAY) === k0) t0 -= DAY;
  assert.ok(NOW - t0 <= 2 * DAY);
  assert.equal(Fan.delveKey(t0 + DAY), k0);
  assert.equal(Fan.delveKey(t0 + 2 * DAY), k0);
  assert.notEqual(Fan.delveKey(t0 + 3 * DAY), k0);
  assert.ok(Fan.delveKey(t0 + 3 * DAY) > k0);

  const f = open(t0);
  assert.equal(Fan.delveStart(Object.assign(open(t0), { unlocked: {} }), t0), null);   // 잠김
  const r1 = Fan.delveStart(f, t0);
  assert.ok(r1 && r1.key === k0 && r1.floor === 0 && r1.r === -1);
  assert.ok(r1.pw > 0);
  const snap = JSON.stringify(r1);
  const r2 = Fan.delveStart(f, t0 + DAY);   // 같은 창: 같은 판
  assert.equal(r2, r1); assert.equal(JSON.stringify(f.delve.run), snap);
  // 같은 창 · 같은 시드는 같은 판(다른 팬에서 만들어도)
  assert.equal(JSON.stringify(Fan.delveStart(open(t0), t0 + DAY).grid), JSON.stringify(r1.grid));
  // 창이 바뀌면 새 판
  const t2 = t0 + 3 * DAY;
  Fan.delveRoll(f, t2);
  assert.equal(f.delve.run, null);
  const r3 = Fan.delveStart(f, t2);
  assert.ok(r3 && r3.key === Fan.delveKey(t2));
  assert.notEqual(JSON.stringify(r3.grid), JSON.stringify(r1.grid));
  // 시계를 되돌리면 그대로
  Fan.delveRoll(f, t0);
  assert.equal(f.delve.run, r3);
  assert.equal(Fan.delveStart(f, t0), r3);
  // 버리면 이 창에는 더 없다
  Fan.delveQuit(f);
  assert.equal(f.delve.run, null);
  assert.equal(Fan.delveStart(f, t2), null);
  assert.ok(Fan.delveStart(f, t2 + 3 * DAY));
});

test('delve_grid_shape', () => {
  const f = started();
  const R = run(f);
  assert.equal(R.grid.length, Fan.DELVE.rows[0]);
  const last = R.grid[R.grid.length - 1];
  assert.equal(last.filter(Boolean).length, 1);
  assert.equal(last[1].k, 'boss');
  for (const row of R.grid.slice(0, -1)) {
    assert.equal(row.length, 3);
    for (const cell of row) assert.ok(Object.keys(Fan.DELVE.kinds).includes(cell.k) && cell.gone === false);
  }
  // 처음엔 첫 줄 세 칸 어디로든
  assert.deepEqual(P(Fan.delveMoves(f)), [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }]);
});

test('delve_adjacent_only', () => {
  const f = started();
  const res = go(f, 0, 'spring');
  assert.equal(res.kind, 'spring');
  const R = run(f);
  assert.equal(R.r, 0); assert.equal(R.c, 0);
  assert.equal(R.grid[0][1].gone, true); assert.equal(R.grid[0][2].gone, true);
  assert.deepEqual(P(Fan.delveMoves(f)), [{ r: 1, c: 0 }, { r: 1, c: 1 }]);
  assert.equal(Fan.delveMove(f, 2, NOW), null);   // 두 칸 건너뛰기 금지
  assert.equal(R.r, 0);
  go(f, 1, 'spring');
  assert.ok(R.grid[0].every(x => x.gone), '지나온 줄은 사라진다');
  assert.equal(R.grid[1][0].gone, true); assert.equal(R.grid[1][2].gone, true);
  assert.equal(R.grid[1][1].gone, false);
  assert.deepEqual(P(Fan.delveMoves(f)), [{ r: 2, c: 0 }, { r: 2, c: 1 }, { r: 2, c: 2 }]);
  // 전투 칸: 이기기 전엔 자리가 안 바뀌고 이동도 막힌다
  const fr = go(f, 2, 'fight');
  assert.equal(fr.kind, 'fight');
  assert.deepEqual(P(R.fight), { r: 2, c: 2, seed: R.fight.seed });
  assert.equal(R.r, 1);
  assert.deepEqual(P(Fan.delveMoves(f)), []);
  assert.equal(Fan.delveMove(f, 2, NOW), null);
  winFight(f);
  assert.equal(R.r, 2); assert.equal(R.c, 2); assert.equal(R.fight, null);
});

test('delve_hp_energy_carry', () => {
  const f = started();
  go(f, 1, 'fight');
  const bt = Fan.delveBattle(f, NOW);
  const u = bt.allies[0], id = u.ref;
  u.hp = u.maxHp * 0.6; u.energy = 400;
  bt.result = 'win';
  const res = Fan.delveFinish(f, bt, NOW);
  assert.equal(res.win, true);
  assert.equal(res.rewards.coin, Fan.DELVE.coin.fight);
  assert.equal(f.cur.coin, Fan.DELVE.coin.fight);
  assert.ok(Math.abs(run(f).hp[id] - 0.7) < 1e-9);
  assert.equal(run(f).en[id], 400);
  assert.equal(Fan.delveFinish(f, bt, NOW), null);   // 같은 전투로 두 번 못 받는다
  assert.equal(f.cur.coin, Fan.DELVE.coin.fight);
  go(f, 1, 'fight');
  const bt2 = Fan.delveBattle(f, NOW);
  const u2 = bt2.allies.find(x => x.ref === id);
  assert.equal(u2.hp, Math.round(u2.maxHp * 0.7));
  assert.equal(u2.energy, 400);
  for (const x of bt2.allies) if (x.ref !== id) assert.equal(x.hp, x.maxHp);
});

test('delve_dead_stay_dead', () => {
  const f = started();
  go(f, 1, 'fight');
  const bt = Fan.delveBattle(f, NOW);
  const id = bt.allies[0].ref, n0 = bt.allies.length;
  const v = bt.allies[0]; v.alive = false; v.hp = 0;
  bt.foes[0].hp = bt.foes[0].maxHp * 0.25;
  bt.result = 'lose';
  const res = Fan.delveFinish(f, bt, NOW);
  assert.equal(res.win, false);
  const R = run(f);
  assert.equal(R.hp[id], 0);
  assert.equal(R.fight, null);
  assert.equal(R.r, -1);   // 진 칸에 그대로 다시 도전할 수 있다
  assert.ok(Math.abs(R.grid[0][1].foeHp[0] - 0.25) < 1e-9);
  assert.deepEqual(P(Fan.delveMoves(f)), [{ r: 0, c: 1 }]);
  // 쓰러진 영웅은 진형에 못 넣고, 전투에도 안 나간다
  const t = R.team.slice();
  assert.equal(Fan.delveSetTeam(f, t), false);
  const t2 = t.map(x => (x === id ? null : x));
  assert.equal(Fan.delveSetTeam(f, t2), true);
  R.team = t;   // 진형에 남아 있어도 전투엔 못 나간다
  go(f, 1);
  const b2 = Fan.delveBattle(f, NOW);
  assert.equal(b2.allies.length, n0 - 1);
  assert.ok(!b2.allies.some(x => x.ref === id));
  assert.equal(b2.foes[0].hp, Math.round(b2.foes[0].maxHp * 0.25));
  b2.result = 'win';
  Fan.delveFinish(f, b2, NOW);
  assert.equal(R.hp[id], 0, '이겨도 쓰러진 영웅은 그대로');
  // 부활 칸: 고르면 hp 1
  const rv = go(f, 1, 'revive');
  assert.equal(rv.kind, 'revive');
  assert.deepEqual(P(rv.dead), [id]);
  assert.equal(Fan.delvePickRevive(f, 'nobody'), false);
  assert.equal(Fan.delvePickRevive(f, id), true);
  assert.equal(R.hp[id], 1);
  assert.equal(Fan.delvePickRevive(f, id), false);
  // 물약: 판마다 1
  R.hp[id] = 0;
  assert.equal(Fan.delveRevive(f, id), true);
  assert.equal(R.hp[id], 1); assert.equal(R.revive, 0);
  R.hp[id] = 0;
  assert.equal(Fan.delveRevive(f, id), false);
  assert.equal(R.hp[id], 0);
  // 부활 칸에 쓰러진 영웅이 없으면 아무것도
  R.hp[id] = 1;
  const rv2 = go(f, 1, 'revive');
  assert.deepEqual(P(rv2.dead), []);
  assert.equal(Fan.delvePickRevive(f, id), false);
});

test('delve_boon_pick_1_of_4', () => {
  const f = started();
  const res = go(f, 1, 'boon');
  assert.equal(res.kind, 'boon');
  const R = run(f);
  assert.equal(R.offer.length, 4);
  assert.equal(new Set(R.offer).size, 4);
  for (const b of R.offer) assert.ok(FD.BOONS.some(x => x.id === b));
  const offer = R.offer.slice();
  assert.equal(Fan.delvePickBoon(f, 5), false);
  assert.equal(Fan.delvePickBoon(f, 1), true);
  assert.deepEqual(P(R.boons), [offer[1]]);
  assert.equal(R.offer, null);
  assert.equal(Fan.delvePickBoon(f, 0), false);
  // 다음 전투의 allyMod = 고른 축복(진영 · 역할 한정이 아닌 것)
  go(f, 1, 'fight');
  const want = Fan.sumEff(R.boons.map(id => FD.BOONS.find(b => b.id === id)).filter(b => !b.only).map(b => b.eff));
  const bt = Fan.delveBattle(f, NOW);
  assert.deepEqual(P(bt.delve.allyMod), P(want));
  // 알려진 축복으로 실제 능력치 반영 확인
  R.boons = [];
  const atk0 = Fan.delveBattle(f, NOW).allies[0].base.atk;
  R.boons = ['ember_vow'];
  const b1 = Fan.delveBattle(f, NOW);
  assert.ok(b1.delve.allyMod.atk > 0);
  assert.ok(b1.allies[0].base.atk > atk0);
});

test('delve_helper_pick', () => {
  const f = started();
  const res = go(f, 1, 'helper');
  assert.equal(res.kind, 'helper');
  const R = run(f);
  assert.ok(R.helperOffer.length === 3);
  for (const id of R.helperOffer) assert.ok(FD.HERO[id] && !f.heroes[id]);
  const hid = R.helperOffer[0];
  assert.equal(Fan.delvePickHelper(f, 0), true);
  assert.equal(R.helpers.length, 1);
  const lvs = Object.keys(f.heroes).map(id => f.heroes[id].lv);
  assert.equal(R.helpers[0].id, hid);
  assert.equal(R.helpers[0].lv, Math.min(...lvs));
  assert.equal(R.helperOffer, null);
  // 진형에 넣어 싸운다(진형 id 'h:<영웅>')
  const team = R.team.slice(); team[team.indexOf(null) >= 0 ? team.indexOf(null) : 4] = 'h:' + hid;
  assert.equal(Fan.delveSetTeam(f, team), true);
  assert.equal(Fan.delveSetTeam(f, ['h:nobody', null, null, null, null]), false);
  assert.equal(Fan.delveSetTeam(f, team.concat([null])), false);
  go(f, 1, 'fight');
  const bt = Fan.delveBattle(f, NOW);
  assert.ok(bt.allies.some(u => u.ref === 'h:' + hid));
  // 판에 2명까지
  R.helpers.push({ id: 'x', lv: 1, tier: 0 });
  R.helperOffer = ['sunny'];
  assert.equal(Fan.delvePickHelper(f, 0), false);
});

test('delve_reload_resumes_same_fight', () => {
  const f = started();
  go(f, 0, 'fight');
  const bt1 = Fan.delveBattle(f, NOW);
  assert.ok(Fan.sideLive(f) && Fan.sideLive(f).mode === 'delve');
  const fight = P(run(f).fight);
  const s = G.Save.deserialize(G.Save.serialize({ xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: f }), NOW);
  assert.ok(s);
  const f2 = s.fan;
  assert.equal(Fan.sideLive(f2), null);
  assert.deepEqual(P(f2.delve.run.fight), fight);
  assert.deepEqual(P(Fan.delveMoves(f2)), []);
  assert.equal(Fan.delveMove(f2, 0, NOW), null);
  const bt2 = Fan.delveBattle(f2, NOW);
  assert.ok(bt2);
  assert.equal(bt2.seed, bt1.seed);
  assert.deepEqual(P(bt2.allies.map(u => [u.ref, u.hp, u.energy])), P(bt1.allies.map(u => [u.ref, u.hp, u.energy])));
  assert.deepEqual(P(bt2.foes.map(u => [u.ref, u.hp])), P(bt1.foes.map(u => [u.ref, u.hp])));
  const e1 = toEnd(bt1), e2 = toEnd(bt2);
  assert.equal(bt2.result, bt1.result); assert.equal(bt2.tick, bt1.tick);
  assert.deepEqual(P(e2), P(e1));
});

// 끝까지 간다: 보스가 아닌 칸은 kind로, 전투는 이긴 것으로
const playOut = (f, kind) => {
  let guard = 0;
  while (!run(f).done && guard++ < 100) {
    const mv = Fan.delveMoves(f);
    assert.ok(mv.length, 'moves');
    const res = go(f, mv[0].c, kind);
    assert.ok(res, 'move');
    if (run(f).fight) winFight(f);
    if (run(f).offer) Fan.delvePickBoon(f, 0);
    if (run(f).helperOffer) Fan.delvePickHelper(f, 0);
    if (res.kind === 'merchant') { Fan.delveBuy(f, 'boon'); Fan.delveBuy(f, 'heal'); }
  }
  assert.ok(run(f).done);
};

test('delve_floor_boss_rewards_once', () => {
  const f = started();
  const cur0 = P(f.cur);
  const floors = [];
  let guard = 0;
  while (!run(f).done && guard++ < 100) {
    const fl = run(f).floor, mv = Fan.delveMoves(f);
    const res = go(f, mv[0].c, 'spring');
    if (res.kind === 'boss') {
      const out = winFight(f);
      assert.equal(out.win, true);
      floors.push(fl);
      const want = Object.assign({ coin: Fan.DELVE.coin.boss[fl] }, Fan.DELVE.ess[fl]);
      assert.deepEqual(P(out.rewards), P(want));
      if (fl < 3) { assert.equal(run(f).floor, fl + 1); assert.equal(run(f).r, -1); assert.equal(run(f).grid.length, Fan.DELVE.rows[fl + 1]); }
    }
  }
  assert.deepEqual(floors, [0, 1, 2, 3]);
  assert.equal(f.cur.coin - cur0.coin, 80 + 120 + 160 + 240);
  assert.equal(f.cur.ess1 - cur0.ess1, 30);
  assert.equal(f.cur.ess2 - cur0.ess2, 24);
  assert.equal(f.cur.ess3 - cur0.ess3, 15);
  assert.equal(f.delve.runs, 1); assert.equal(f.delve.bestFloor, 4);
  assert.deepEqual(P(Fan.delveMoves(f)), []);
  assert.equal(Fan.delveMove(f, 1, NOW), null);
  assert.equal(Fan.delveBattle(f, NOW), null);
  const after = P(f.cur);
  assert.equal(Fan.delveStart(f, NOW), run(f));   // 같은 창: 새 판 없음
  assert.deepEqual(P(f.cur), after);
});

test('delve_no_dia', () => {
  for (const kind of [null, 'merchant', 'boon', 'helper', 'elite']) {
    const f = started();
    f.cur.coin = 1000;
    const dia = f.cur.dia;
    playOut(f, kind);
    assert.equal(f.cur.dia, dia, String(kind));
  }
});

test('delve_merchant_buy', () => {
  const f = started();
  assert.equal(Fan.delveBuy(f, 'boon'), null);   // 상인 칸이 아니다
  go(f, 1, 'merchant');
  assert.equal(Fan.delveBuy(f, 'boon'), null);   // 주화 부족
  f.cur.coin = 200;
  const b = Fan.delveBuy(f, 'boon');
  assert.ok(b && FD.BOONS.some(x => x.id === b.boon));
  assert.equal(f.cur.coin, 200 - Fan.DELVE.merchant.boon);
  assert.deepEqual(P(run(f).boons), [b.boon]);
  run(f).hp[Object.keys(f.heroes)[0]] = 0.5;
  assert.ok(Fan.delveBuy(f, 'heal'));
  assert.ok(Math.abs(run(f).hp[Object.keys(f.heroes)[0]] - 0.8) < 1e-9);
  assert.equal(f.cur.coin, 200 - 80 - 40);
  assert.equal(Fan.delveBuy(f, 'junk'), null);
});

test('delve_spring_and_retreat', () => {
  const f = started();
  const R = run(f), id = R.team.find(Boolean);
  R.hp[id] = 0.5; R.en[id] = 900;
  go(f, 1, 'spring');
  assert.ok(Math.abs(R.hp[id] - 0.85) < 1e-9);
  assert.equal(R.en[id], 1000);
  // 끝나지 않은 전투로 부르는 물러나기 = 진 것처럼
  go(f, 1, 'fight');
  const bt = Fan.delveBattle(f, NOW);
  FB.step(bt, 2);
  assert.equal(bt.result, null);
  const res = Fan.delveFinish(f, bt, NOW);
  assert.equal(res.win, false);
  assert.equal(R.fight, null);
  assert.equal(Fan.sideLive(f), null);
  assert.ok(Array.isArray(R.grid[1][1].foeHp));
});

test('delve_enemy_strength_fits', () => {
  const f = open();
  for (const id in f.heroes) f.heroes[id].lv = 20;   // 2-4 해금 무렵 강도(이보다 약하면 기준 레벨 1이 바닥)
  const R = Fan.delveStart(f, NOW);
  for (const [fl, kind] of [[0, 'fight'], [1, 'elite'], [2, 'boss']]) {
    const mul = kind === 'elite' ? Fan.DELVE.elite : kind === 'boss' ? Fan.DELVE.boss : 1;
    const target = R.pw * Fan.DELVE.pw[fl] * mul;
    const es = Fan.delveEnemies(f, fl, 2, 1, kind);
    const p = es.reduce((a, e) => a + FD.powerOf(FD.monsterStats(e.mon, e.lv, e.tier)), 0);
    assert.ok(p > target * 0.9 && p < target * 1.1, kind + ' ' + p + ' vs ' + target);
    assert.deepEqual(P(es), P(Fan.delveEnemies(f, fl, 2, 1, kind)));
  }
  const a = Fan.fitRef(3, 5000), b = Fan.fitRef(3, 20000);
  assert.ok(b > a);
  assert.equal(Fan.fitRef(3, 5000), a);
});

test('save_compat_delve', () => {
  const f = Fan.starter(Fan.newGame(1, NOW), 5);
  assert.deepEqual(P(f.delve), { key: '', run: null, runs: 0, bestFloor: 0 });
  const old = JSON.parse(JSON.stringify(f)); delete old.delve;
  old.cur.gold = 4321;
  const xs = G.Xiu.newState(1); xs.xiuwei = 888;
  const ser = fan => G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan });
  const s = G.Save.deserialize(ser(old), NOW);
  assert.ok(s);
  assert.deepEqual(P(s.fan.delve), P(Fan.newDelve()));
  assert.equal(s.fan.cur.gold, 4321); assert.equal(s.xiu.xiuwei, 888);
  // 깨진 run → 탐사 칸만 기본값(팬 · 수선은 그대로)
  const g = started();
  g.cur.gold = 999;
  for (const breakIt of [R => { R.hp[Object.keys(g.heroes)[0]] = 1.5; }, R => { R.team = [null, null, null, null, null, null]; }, R => { R.floor = 7; }, R => { R.boons = ['nope']; }]) {
    const bad = JSON.parse(JSON.stringify(g));
    breakIt(bad.delve.run);
    const s2 = G.Save.deserialize(ser(bad), NOW);
    assert.ok(s2);
    assert.deepEqual(P(s2.fan.delve), P(Fan.newDelve()));
    assert.equal(s2.fan.cur.gold, 999); assert.equal(s2.xiu.xiuwei, 888);
  }
  // 좋은 판은 그대로
  const s3 = G.Save.deserialize(ser(JSON.parse(JSON.stringify(g))), NOW);
  assert.deepEqual(P(s3.fan.delve), P(g.delve));
});

// 리뷰 1차: 전투가 한 번 열린 칸은 끝날 때까지 진형 · 도우미 · 부활로 출전 명단을 못 바꾼다(새로 고침 뒤에도)
test('delve_team_locked_after_reload', () => {
  const f = started();
  go(f, 0, 'fight');
  const R = run(f), team0 = R.team.slice(), id = team0.find(Boolean);
  // 칸에 올라섰지만 전투를 열기 전: 진형을 고를 수 있다
  const t1 = team0.map(x => (x === id ? null : x));
  assert.equal(Fan.delveSetTeam(f, t1), true);
  assert.equal(Fan.delveSetTeam(f, team0), true);
  const bt1 = Fan.delveBattle(f, NOW);
  assert.equal(R.fight.started, true);
  const s = G.Save.deserialize(G.Save.serialize({ xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: f }), NOW);
  const f2 = s.fan, R2 = f2.delve.run;
  assert.equal(Fan.sideLive(f2), null);
  assert.equal(R2.fight.started, true);
  assert.equal(Fan.delveSetTeam(f2, t1), false);
  // 도우미 · 부활도 같은 잠금
  R2.helperOffer = Object.keys(FD.HERO).filter(h => !f2.heroes[h]).slice(0, 1);
  assert.equal(Fan.delvePickHelper(f2, 0), false);
  R2.hp[id] = 0; R2.revivePick = true;
  assert.equal(Fan.delveRevive(f2, id), false);
  assert.equal(Fan.delvePickRevive(f2, id), false);
  delete R2.hp[id]; R2.revivePick = false; R2.helperOffer = null;
  assert.deepEqual(P(R2.team), P(team0));
  const bt2 = Fan.delveBattle(f2, NOW);
  assert.equal(bt2.seed, bt1.seed);
  assert.deepEqual(P(bt2.allies.map(u => u.ref)), P(bt1.allies.map(u => u.ref)));
  // 끝나면(여기선 물러나기) 다시 풀린다 — 진 칸 재도전 전에 진형을 바꿀 수 있다
  Fan.delveFinish(f2, bt2, NOW);
  assert.equal(R2.fight, null);
  assert.equal(Fan.delveSetTeam(f2, t1), true);
  // 깨진 started는 탐사 칸만 기본값
  go(f2, 0);
  Fan.delveBattle(f2, NOW);
  const bad = JSON.parse(JSON.stringify(f2)); bad.delve.run.fight.started = 'yes';
  const s3 = G.Save.deserialize(G.Save.serialize({ xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: bad }), NOW);
  assert.deepEqual(P(s3.fan.delve), P(Fan.newDelve()));
});
