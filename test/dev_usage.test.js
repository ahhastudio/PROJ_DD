'use strict';
// 사용률 엔딩: 트레이너 사용자는 본편 플레이어 수(basePlayers)를 넘지 못하고, 사용률 100%(≥ 99.5%)면 엔딩 단계
const test = require('node:test'), assert = require('node:assert');
const { load, ORDER } = require('./helpers');
const G = load(ORDER.concat(['src/desktop/wm.js', 'src/dev/view_tree.js', 'src/dev/view.js']));
const Dev = G.Dev;
const NOW = new Date(2026, 11, 3, 12).getTime();
const world = o => {
  const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState();
  w.dev.seed = 777; w.dev.stats.done = 1; w.dev.stage = 1;
  Object.assign(w.dev, o || {});
  return w;
};
const withFam = (over, fn) => {
  const orig = Dev.fam;
  Dev.fam = (d, k) => (k in over ? over[k] : orig(d, k));
  try { fn(); } finally { Dev.fam = orig; }
};
const own = w => { for (const id of ['gold', 'xp', 'idle', 'gameSpeed', 'enemyHp']) { G.MP.unlock(w.mp2, id, 'dev'); w.mp2.caps[id] = 3; } };

test('usage_base_players_is_last_stage', () => {
  assert.strictEqual(Dev.CFG.basePlayers, 60000);
  assert.strictEqual(Dev.CFG.stageUsers[Dev.CFG.stageUsers.length - 1], Dev.CFG.basePlayers);
});

test('usage_target_never_exceeds_base', () => {
  const w = world(); own(w);
  withFam({ 'users.mul': 50, 'users.cap': 100, 'users.top': 2 }, () => {
    assert.strictEqual(Dev.usersTarget(w), Dev.CFG.basePlayers);
    for (let i = 0; i < 200; i++) Dev.econTick(w, 60);
    assert.ok(w.dev.users <= Dev.CFG.basePlayers, 'users ' + w.dev.users);
    assert.ok(w.dev.users >= Dev.CFG.basePlayers * 0.995, 'reaches 100%: ' + w.dev.users);
    // 배포 덤(us.vote · us.howto)도 넘지 못한다
    w.dev.users = Dev.CFG.basePlayers - 10;
    withFam({ 'users.mul': 50, 'users.cap': 100, 'users.top': 2, vote: true, 'users.burst': 1 }, () => Dev.onShip(w, 'godMode', 1));
    assert.ok(w.dev.users <= Dev.CFG.basePlayers, 'after ship ' + w.dev.users);
    const fc = Dev.forecast(w, 'stageSkip');
    if (fc) assert.ok(fc.capped, 'forecast says capped');
  });
});

test('usage_event_users_capped', () => {
  const w = world({ users: Dev.CFG.basePlayers * 0.99 });
  w.dev.ev.cur = 'stream';
  Dev.choose(w, 'a');   // 사용자 +15%
  assert.ok(w.dev.users <= Dev.CFG.basePlayers, 'event users ' + w.dev.users);
});

test('usage_ratio_helper', () => {
  const B = Dev.CFG.basePlayers;
  assert.strictEqual(Dev.usage(world({ users: 0 })), 0);
  assert.ok(Math.abs(Dev.usage(world({ users: B * 0.37 })) - 0.37) < 1e-9);
  assert.strictEqual(Dev.usage(world({ users: B * 0.995 })), 1, '99.5% counts as 100%');
  assert.ok(Dev.usage(world({ users: B * 0.994 })) < 1);
  assert.strictEqual(Dev.usage(world({ users: B * 2 })), 1);
  assert.strictEqual(Dev.usage(null), 0);
});

test('usage_stage_of_at_995', () => {
  const B = Dev.CFG.basePlayers, last = Dev.CFG.stageUsers.length - 1;
  const w = world({ users: B * 0.995 });
  assert.strictEqual(Dev.stageOf(w), last - 1, 'without us.thatapp stops before the end');
  w.dev.nodes['us.thatapp'] = 1;
  assert.strictEqual(Dev.stageOf(w), last, '99.5% with us.thatapp = ending stage');
  w.dev.users = B * 0.99;
  assert.strictEqual(Dev.stageOf(w), last - 1);
  // 실제 tick에서 엔딩 사건이 뜬다
  const x = world({ users: B * 0.996, stage: 4 }); x.dev.nodes['us.thatapp'] = 1;
  Dev.tick(x, 0, NOW, true);
  assert.strictEqual(x.dev.stage, last);
  assert.strictEqual(x.dev.ev.cur, 'ending');
});

test('usage_kpi_text', () => {
  const F = G.DevView.fmt, B = Dev.CFG.basePlayers;
  G.setLang('ko');
  let k = F.usage(B * 0.37, B);
  assert.strictEqual(k.v, G.t('dev.kpi.usage', { p: 37 }));
  assert.ok(k.v.includes('37%'), k.v);
  assert.strictEqual(k.pct, 37);
  assert.strictEqual(F.usage(22000, B).sub, '2.2만 / 6만');
  assert.strictEqual(F.usage(B * 0.995, B).pct, 100);
  assert.strictEqual(F.usage(B * 0.994, B).pct, 99, 'floors until 99.5%');
  assert.strictEqual(F.usage(500, B).sub, '500 / 6만');
  G.setLang('en');
  assert.strictEqual(F.usage(22000, B).sub, '22K / 60K');
  assert.ok(F.usage(22000, B).v.includes('36%'));
  G.setLang('zh');
  assert.strictEqual(F.usage(22000, B).sub, '2.2万 / 6万');
  G.setLang('ko');
});

test('usage_ending_copy_no_more_than_base', () => {
  for (const L of ['ko', 'en', 'zh']) {
    G.setLang(L);
    const d = G.t('dev.ev.ending.d');
    assert.ok(!/본편보다|than the (base )?game|比本体/.test(d), L + ': ' + d);
    assert.ok(G.t('dev.kpi.usage', { p: 5 }).includes('5%'), L);
  }
  G.setLang('ko');
});
