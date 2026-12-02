'use strict';
// 거대 마수 사냥 — 90초 한 판 피해 · 주간 마수 (Stage 3 Task 4)
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD, FB = G.FB;
const at = (y, m, d, h = 12, mi = 0, s = 0) => new Date(y, m - 1, d, h, mi, s).getTime();
const MON = at(2026, 12, 7);   // 월요일
const mk = (now = MON) => {
  const f = Fan.newGame(1, now);
  f.best = '10-5'; Fan.syncUnlocks(f);
  for (const id of ['h_knight', 'h_archer']) void id;
  return f;
};
const withTeam = f => {
  const ids = FD.HEROES.slice(0, 5).map(h => h.id);
  ids.forEach((id, i) => { Fan.addCopy(f, id); f.heroes[id].lv = 30; f.team[i] = id; });
  return f;
};
const fresh = (now = MON) => withTeam(mk(now));
// 끝낸 척: 피해만 정해 둔 bt
const fake = (bt, dmg) => { bt.allies[0].rec.dmg = dmg; return bt; };

test('hunt_data', () => {
  assert.deepEqual(P(FD.HUNT_KEYS), ['moss_titan', 'dusk_moth', 'brood_matron', 'cinder_lord']);
  for (const k of FD.HUNT_KEYS) { assert.ok(FD.BOSSES[k]); assert.ok(!FD.BOSS_KEYS.includes(k)); assert.ok(FD.BOSSES[k].skills.length); }
  assert.equal(FD.BOSS_KEYS.length, 20);
  assert.deepEqual(FD.HUNT_KEYS.map(k => FD.BOSSES[k].body), ['golem', 'bat', 'spider', 'imp']);
  assert.deepEqual(FD.HUNT_KEYS.map(k => FD.BOSSES[k].pattern), ['enrage', 'invuln', 'summon', 'shield']);
  assert.equal(Fan.HUNT.daily, 2); assert.equal(Fan.HUNT.hpMul, 200); assert.equal(Fan.HUNT.tiers.length, 10);
  assert.ok(Fan.COUNT_KEYS.includes('hunt'));
});

test('hunt_weekly_rotation', () => {
  const f = fresh();
  const seen = [];
  for (let w = 0; w < 5; w++) {
    const now = at(2026, 12, 7 + 7 * w);
    Fan.huntRoll(f, now);
    seen.push(f.hunt.boss);
    const lv = f.hunt.lv;
    f.best = '12-30';   // 주 중간에 더 나아가도 레벨은 고정
    Fan.huntRoll(f, at(2026, 12, 7 + 7 * w, 20) + 2 * 86400000);
    assert.equal(f.hunt.lv, lv);
    f.best = '10-5';
  }
  assert.equal(new Set(seen.slice(0, 4)).size, 4);
  assert.equal(seen[4], seen[0]);
  assert.ok(seen.every(k => FD.HUNT_KEYS.includes(k)));
  const idx = seen.map(k => FD.HUNT_KEYS.indexOf(k));
  for (let i = 1; i < 4; i++) assert.equal(idx[i], (idx[i - 1] + 1) % 4);
  // 시계가 뒤로 가도 바뀌지 않는다
  const f2 = fresh(); Fan.huntRoll(f2, MON + 8 * 86400000); const b = f2.hunt.boss, w = f2.hunt.week;
  Fan.huntRoll(f2, MON); assert.equal(f2.hunt.boss, b); assert.equal(f2.hunt.week, w);
});

test('hunt_level_from_best_stage', () => {
  const E = FD.ENEMY_LV, f = fresh();
  Fan.huntRoll(f, MON);
  const i = FD.stageIndex(f.best), ch = FD.stageList()[i].ch;
  assert.equal(f.hunt.lv, Math.max(1, Math.round(E.base + E.perStage * i + E.perChapter * (ch - 1))) + Fan.HUNT.lvPlus);
  const info = Fan.huntInfo(f, MON);
  assert.equal(info.boss, f.hunt.boss);
  assert.equal(info.maxHp, FD.monsterStats(info.boss, info.lv, 'boss').hp * Fan.HUNT.hpMul);
  assert.equal(info.left, 2); assert.deepEqual(P(info.best), { dmg: 0, tier: 0 });
  assert.equal(info.resetAt, at(2026, 12, 14, 0));
});

test('hunt_locked_before_8_1', () => {
  const f = withTeam(Fan.newGame(1, MON)); f.best = '7-40'; Fan.syncUnlocks(f);
  assert.equal(Fan.huntBattle(f, 5, MON), null);
  f.best = '8-1'; Fan.syncUnlocks(f);
  assert.ok(Fan.huntBattle(f, 5, MON));
});

test('hunt_daily_attempts', () => {
  const f = fresh();
  assert.equal(Fan.huntInfo(f, MON).left, 2);
  const bt = Fan.huntBattle(f, 11, MON);
  assert.ok(bt);
  assert.equal(Fan.huntInfo(f, MON).left, 1);   // 시작만 해도 줄어든다
  assert.equal(bt.foes.length, 1); assert.equal(bt.foes[0].pos, 0);
  assert.equal(bt.hunt.boss, f.hunt.boss); assert.equal(bt.hunt.lv, f.hunt.lv); assert.equal(bt.hunt.week, f.hunt.week);
  assert.equal(Fan.sideLive(f).mode, 'hunt');
  assert.equal(FB.K.LIMIT, 900);
  assert.ok(Fan.huntBattle(f, 12, MON + 1000));
  assert.equal(Fan.huntInfo(f, MON).left, 0);
  assert.equal(Fan.huntBattle(f, 13, MON + 2000), null);
  const next = MON + 86400000;
  assert.equal(Fan.huntInfo(f, next).left, 2);
  assert.ok(Fan.huntBattle(f, 14, next));
});

test('hunt_boss_hp_is_x40', () => {
  const f = fresh(); const bt = Fan.huntBattle(f, 3, MON);
  assert.equal(bt.foes[0].maxHp, Fan.huntInfo(f, MON).maxHp);
});

test('hunt_tier_from_damage', () => {
  const f = fresh(), H = Fan.HUNT;
  let bt = Fan.huntBattle(f, 1, MON); const max = Fan.huntInfo(f, MON).maxHp;
  let r = Fan.huntFinish(f, fake(bt, Math.ceil(max * 0.06)), MON);
  assert.equal(r.tier, 3);
  assert.deepEqual(P(r.rewards), { trophy: 50, gold: 6000, treat: 6, stone: 15 });
  assert.equal(f.cur.trophy, 50); assert.equal(f.cur.gold >= 6000, true); assert.equal(f.cur.dia, 0);
  assert.deepEqual(P(Fan.huntInfo(f, MON).best), { dmg: Math.ceil(max * 0.06), tier: 3 });
  // 0.5% → 단계 0 · 보상 없음
  bt = Fan.huntBattle(f, 2, MON); const t0 = f.cur.trophy;
  r = Fan.huntFinish(f, fake(bt, Math.floor(max * 0.005)), MON);
  assert.equal(r.tier, 0); assert.deepEqual(P(r.rewards), {}); assert.equal(f.cur.trophy, t0);
  assert.equal(Fan.huntInfo(f, MON).best.tier, 3);   // 더 낮은 기록으로는 안 고친다
  // 문턱 바로 아래 · 위
  const g = fresh();
  for (let i = 0; i < 10; i++) {
    const day = MON + (i + 1) * 0; void day;
  }
  const t = (frac, d) => { const h = fresh(MON + d * 86400000); const b = Fan.huntBattle(h, 1, MON + d * 86400000); return Fan.huntFinish(h, fake(b, Math.ceil(Fan.huntInfo(h, MON + d * 86400000).maxHp * frac)), MON + d * 86400000).tier; };
  H.tiers.forEach((fr, i) => assert.equal(t(fr, 0), i + 1, 'tier ' + (i + 1)));
  assert.equal(t(0.001, 0), 0);
  assert.equal(g.cur.trophy, 0);
});

test('hunt_huntDmg_mod', () => {
  const f = fresh(); const bt = Fan.huntBattle(f, 1, MON); const max = Fan.huntInfo(f, MON).maxHp;
  const mods = { mul: k => (k === 'huntDmg' ? 2 : 1), flag: () => false };
  const r = Fan.huntFinish(f, fake(bt, Math.ceil(max * 0.03)), MON, mods);
  assert.equal(r.tier, 3);   // 3% x2 = 6% 문턱 (배율 없이는 2)
});

test('hunt_no_dia', () => {
  const f = fresh(); const bt = Fan.huntBattle(f, 1, MON);
  const r = Fan.huntFinish(f, fake(bt, Fan.huntInfo(f, MON).maxHp), MON);
  assert.equal(r.tier, 10);
  assert.equal(r.rewards.dia, undefined); assert.equal(f.cur.dia, 0);
  assert.deepEqual(Object.keys(r.rewards).sort(), ['ess2', 'ess3', 'gold', 'stone', 'treat', 'trophy']);   // 10단계는 애장 정수 소량도 준다
  for (const t of Fan.HUNT.tiers.keys()) assert.equal(Fan.HUNT.reward.dia, undefined, String(t));
});

test('hunt_finish_once_and_stop', () => {
  const f = fresh(); const bt = Fan.huntBattle(f, 1, MON);
  FB.step(bt, 10 * FB.K.TICK);   // 그만하기: 끝나지 않은 bt
  assert.ok(!bt.result);
  const r = Fan.huntFinish(f, bt, MON);
  assert.ok(r && r.dmg >= 0);
  assert.equal(Fan.sideLive(f), null);   // 곁 전투도 닫힌다
  assert.equal(f.hunt.pending, null);
  assert.equal(Fan.huntFinish(f, bt, MON), null);   // 두 번 받을 수 없다
});

test('hunt_real_fight_runs', () => {
  const f = fresh(); const bt = Fan.huntBattle(f, 77, MON);
  while (!bt.result && bt.tick <= FB.K.LIMIT) FB.step(bt, FB.K.TICK);
  assert.ok(FB.damageDealt(bt) > 0);
  const r = Fan.huntFinish(f, bt, MON);
  assert.ok(r.dmg === Math.round(FB.damageDealt(bt)) || r.dmg === FB.damageDealt(bt));
});

test('hunt_week_boundary_mid_fight', () => {
  const sun = at(2026, 12, 13, 23, 59, 30), mon = at(2026, 12, 14, 0, 0, 40);
  const f = fresh(at(2026, 12, 8));
  const bt = Fan.huntBattle(f, 9, sun);
  const startBoss = bt.hunt.boss, startWeek = f.hunt.week;
  assert.equal(Fan.huntInfo(f, sun).left, 1);
  const max = Fan.huntInfo(f, sun).maxHp;
  const r = Fan.huntFinish(f, fake(bt, Math.ceil(max * 0.06)), mon);
  assert.equal(r.tier, 3);
  assert.equal(f.cur.trophy, 50);   // 시작 마수로 한 번
  assert.notEqual(f.hunt.week, startWeek);
  assert.notEqual(f.hunt.boss, startBoss);
  const i = Fan.huntInfo(f, mon);
  assert.equal(i.left, 2);
  assert.deepEqual(P(i.best), { dmg: 0, tier: 0 });
  assert.equal(f.hunt.pending, null);
  assert.equal(Fan.huntFinish(f, bt, mon), null);
  assert.equal(f.cur.trophy, 50);
});

test('hunt_reload_resume', () => {
  const f = fresh();
  const bt = Fan.huntBattle(f, 0, MON);
  const seed = f.hunt.pending.seed;
  assert.deepEqual(P({ w: f.hunt.pending.week, d: f.hunt.pending.day }), { w: f.hunt.week, d: f.hunt.day });
  const xs = G.Xiu.newState(1);
  const s = G.Save.deserialize(G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: f }), MON);
  const g = s.fan;
  assert.equal(Fan.sideLive(g), null);
  assert.equal(Fan.huntInfo(g, MON).left, 1);
  const bt2 = Fan.huntResume(g, MON);
  assert.ok(bt2);
  assert.equal(Fan.huntInfo(g, MON).left, 1);   // 횟수 그대로
  assert.equal(g.hunt.pending.seed, seed);
  assert.equal(bt2.hunt.boss, bt.hunt.boss);
  // 같은 시드 = 같은 전투
  FB.step(bt, 50 * FB.K.TICK); FB.step(bt2, 50 * FB.K.TICK);
  assert.equal(FB.damageDealt(bt), FB.damageDealt(bt2));
  assert.equal(Fan.huntResume(g, MON), null);   // 살아 있는 전투가 있으면 null
  assert.ok(Fan.huntFinish(g, bt2, MON));
  assert.equal(Fan.huntResume(g, MON), null);   // 끝난 뒤 null
  // 주가 바뀐 pending은 버린다
  const h = fresh(); Fan.huntBattle(h, 0, MON);
  const s2 = G.Save.deserialize(G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: h }), MON).fan;
  assert.equal(Fan.huntResume(s2, MON + 7 * 86400000), null);
  assert.equal(s2.hunt.pending, null);
});

test('hunt_seed_not_from_rs', () => {
  const a = fresh(), b = fresh(); b.rs = 99999;
  Fan.huntBattle(a, null, MON); Fan.huntBattle(b, null, MON);
  assert.equal(a.hunt.pending.seed, b.hunt.pending.seed);
});

test('save_compat_hunt', () => {
  const f = fresh();
  const def = { week: '', boss: '', lv: 0, day: '', used: 0, best: { dmg: 0, tier: 0 }, pending: null };
  assert.deepEqual(P(Fan.newGame(1, MON).hunt), def);
  const old = JSON.parse(JSON.stringify(f)); delete old.hunt; old.cur.gold = 4321;
  const xs = G.Xiu.newState(1); xs.xiuwei = 888;
  const ser = fan => G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan });
  const s = G.Save.deserialize(ser(old), MON);
  assert.ok(s);
  assert.deepEqual(P(s.fan.hunt), def);
  assert.equal(s.fan.cur.gold, 4321); assert.equal(s.xiu.xiuwei, 888);
  const bads = [{ week: 3 }, { boss: 'nope' }, { lv: -1 }, { used: 1.5 }, { best: { dmg: 'x', tier: 0 } }, { best: { dmg: 0, tier: 11 } }, { pending: { seed: 'a', week: '', day: '' } }, 'x', null];
  for (const bad of bads) {
    const b = JSON.parse(JSON.stringify(f)); b.hunt = (bad && typeof bad === 'object') ? Object.assign({}, def, bad) : bad; b.cur.gold = 999;
    const s2 = G.Save.deserialize(ser(b), MON);
    assert.ok(s2, JSON.stringify(bad));
    assert.deepEqual(P(s2.fan.hunt), def, JSON.stringify(bad));
    assert.equal(s2.fan.cur.gold, 999); assert.equal(s2.xiu.xiuwei, 888);
  }
  const g = JSON.parse(JSON.stringify(f));
  g.hunt = { week: '2026-12-07', boss: 'dusk_moth', lv: 90, day: '2026-12-08', used: 1, best: { dmg: 500, tier: 2 }, pending: { seed: 123, week: '2026-12-07', day: '2026-12-08' } };
  assert.deepEqual(P(G.Save.deserialize(ser(g), MON).fan.hunt), g.hunt);
});

test('hunt_resume_uses_start_team', () => {
  const f = fresh();
  const team0 = f.team.slice();
  const bt = Fan.huntBattle(f, 0, MON);
  assert.deepEqual(P(f.hunt.pending.team), team0);
  const xs = G.Xiu.newState(1);
  const g = G.Save.deserialize(G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: f }), MON).fan;
  assert.deepEqual(P(g.hunt.pending.team), team0);
  g.team = [team0[0], null, null, null, null];   // 팀을 바꿔도
  const bt2 = Fan.huntResume(g, MON);
  assert.ok(bt2);
  assert.deepEqual(bt2.allies.map(a => a.ref).sort(), team0.slice().sort());
  assert.equal(bt2.allies.length, bt.allies.length);
});

test('hunt_resume_old_pending_without_team_dropped', () => {
  const f = fresh(); Fan.huntBattle(f, 0, MON);
  delete f.hunt.pending.team;
  const xs = G.Xiu.newState(1);
  const g = G.Save.deserialize(G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: f }), MON).fan;
  assert.equal(Fan.huntResume(g, MON), null);
  assert.equal(g.hunt.pending, null);
});

test('hunt_resume_refuses_other_day', () => {
  const f0 = fresh(); Fan.huntBattle(f0, 0, MON);
  const f = G.Save.deserialize(G.Save.serialize({ xiu: G.Xiu.newState(1), tr: G.TR.newState(), fan: f0 }), MON).fan;
  assert.equal(Fan.huntResume(f, MON + 86400000), null);
  assert.equal(f.hunt.pending, null);
});
