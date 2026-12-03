'use strict';
// 판타지 게임 시계(fan.clockOff): 배속(gameSpeed)만큼 게임 시각이 실제보다 앞선다. 앞으로만.
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const NOW = new Date(2026, 11, 2, 12).getTime();
const SL = 250;
const clone = x => JSON.parse(JSON.stringify(x));
const steps = (w, n, t0) => { for (let i = 0; i < n; i++) G.Clock.step(w, SL, t0 + i * SL); };
const noOff = f => { const o = clone(f); delete o.clockOff; return JSON.stringify(o); };
// 진짜 기능: 그 세계에서 gameSpeed를 풀고 v배로 맞춰 켠 채 fn을 돌린 뒤 끈다
const withSpeed = (w, v, fn) => {
  const mp = w.mp2, f = G.MP.feat('gameSpeed');
  mp.owned.gameSpeed = 'test'; mp.caps.gameSpeed = f.steps.length - 1;
  G.MP.setValue(mp, 'gameSpeed', v);
  mp.on.master = true; mp.on.gameSpeed = true;
  try { return fn(); } finally { mp.on.gameSpeed = false; }
};

test('fclock_speed1_identical', () => {
  const a = G.Save.newWorld(7, NOW), b = G.Save.newWorld(7, NOW), c = G.Save.newWorld(7, NOW);
  delete a.fan.clockOff;
  assert.strictEqual(b.fan.clockOff, 0, 'newState에 clockOff:0');
  G.MP.unlock(c.mp2, 'gameSpeed', 'test'); c.mp2.on.gameSpeed = false;   // 소유 · 꺼짐
  steps(a, 600, NOW); steps(b, 600, NOW); steps(c, 600, NOW);
  assert.strictEqual(noOff(b.fan), noOff(a.fan));
  assert.strictEqual(noOff(c.fan), noOff(a.fan));
  assert.strictEqual(b.fan.clockOff, 0); assert.strictEqual(c.fan.clockOff, 0);
  assert.strictEqual(G.Clock.gameMul(b, NOW), 1);
  assert.strictEqual(G.Clock.fanNow(b, NOW), NOW);
  assert.strictEqual(G.Clock.fanNow({}, NOW), NOW, '판타지 없으면 실제 시각');
});

test('fclock_speed_advances_game_time', () => {
  const w = G.Save.newWorld(7, NOW);
  assert.strictEqual(w.fan.supplyAt, NOW);
  withSpeed(w, 4, () => {
    assert.strictEqual(G.Clock.gameMul(w, NOW), 4);
    steps(w, 240, NOW);                                   // 실제 60초
  });
  assert.strictEqual(w.fan.clockOff, 180000);
  const T = NOW + 60000;
  assert.strictEqual(G.Fan.gameNow(w.fan, T), T + 180000);
  assert.strictEqual(G.Clock.fanNow(w, T), T + 180000);
  assert.strictEqual(G.Fan.supplyPending(w.fan, G.Clock.fanNow(w, T)).sec, 240);
  // 튕김 멈춤은 실제 시각: 실제 5초 멈춤 = 배속이 켜져 있어도 실제 5초
  w.mp2.haltUntil = T + 5000;
  withSpeed(w, 4, () => steps(w, 40, T));    // 실제 10초, 앞 5초는 멈춤
  assert.strictEqual(w.mp2.haltUntil, T + 5000, 'haltUntil은 늘지 않는다');
  assert.strictEqual(w.fan.clockOff, 180000 + 3 * 5000, '멈춘 5초 동안은 clockOff 그대로');
});

test('fclock_forward_only', () => {
  const T0 = new Date(2026, 11, 2, 23, 58).getTime();
  const w = G.Save.newWorld(7, T0);
  w.fan.unlocked.quests = true;
  const day0 = G.Fan.dayKey(T0);
  withSpeed(w, 8, () => steps(w, 240, T0));   // 실제 60초 → 게임 480초 → 다음 날 00:06
  const T1 = T0 + 60000, off = w.fan.clockOff;
  assert.strictEqual(off, 7 * 60000);
  const day1 = G.Fan.dayKey(G.Clock.fanNow(w, T1));
  assert.ok(day1 > day0, '게임 날짜가 넘어갔다');
  assert.strictEqual(G.Fan.dayKey(T1), day0, '실제 날짜는 아직 그대로');
  assert.strictEqual(w.fan.day, day1, 'tick이 게임 시각으로 하루를 굴렸다');
  // 배속 끔: clockOff 그대로, 게임 날짜 뒤로 안 감
  steps(w, 40, T1);
  const T2 = T1 + 10000, fn = G.Clock.fanNow(w, T2);
  assert.strictEqual(w.fan.clockOff, off);
  assert.ok(G.Fan.dayKey(fn) >= day1);
  assert.strictEqual(w.fan.day, day1);
  // 하루 한 번짜리는 두 번째가 실패
  assert.strictEqual(G.Fan.questRoll(w.fan, fn), true);
  assert.strictEqual(G.Fan.questRoll(w.fan, fn), false);
  assert.strictEqual(G.Fan.questRoll(w.fan, T2), false, '실제 시각(어제)으로도 되돌리지 않는다');
  assert.ok(G.Fan.checkinClaim(w.fan, fn));
  assert.strictEqual(G.Fan.checkinClaim(w.fan, fn), null);
  assert.strictEqual(G.Fan.checkinClaim(w.fan, T2), null);
  const p1 = G.Fan.claimSupply(w.fan, fn);
  assert.ok(p1.gold > 0);
  const gold = w.fan.cur.gold;
  const p2 = G.Fan.claimSupply(w.fan, fn);
  assert.strictEqual(p2.gold, 0); assert.strictEqual(w.fan.cur.gold, gold);
  assert.strictEqual(G.Fan.supplyPending(w.fan, T2).sec, 0, '실제 시각은 보급 시각보다 앞이라 0');
});

test('fclock_not_running_no_gain', () => {
  const C = G.Clock;
  {
    const w1 = G.Save.newWorld(7, NOW);
    w1.wm = { wins: { xiuxian: { open: true }, fantasy: { open: false } } };
    withSpeed(w1, 4, () => steps(w1, 40, NOW));
    assert.strictEqual(w1.fan.clockOff, 0, '창 닫힘');
    const w2 = G.Save.newWorld(7, NOW), pu = C.fanPauseUntil;
    C.fanPauseUntil = C.mono() + 1e9;
    try { withSpeed(w2, 4, () => steps(w2, 40, NOW)); } finally { C.fanPauseUntil = pu; }
    assert.strictEqual(w2.fan.clockOff, 0, '화면 멈춤');
    const w3 = G.Save.newWorld(7, NOW);
    w3.mp2.haltUntil = NOW + 60000;
    withSpeed(w3, 4, () => steps(w3, 40, NOW));
    assert.strictEqual(w3.fan.clockOff, 0, '튕김');
  }
});

test('fclock_catchup_respects_halt', () => {
  const w = G.Save.newWorld(7, NOW);
  steps(w, 4, NOW - 4 * SL);
  w.mp2.haltUntil = NOW + 60000;
  const f0 = JSON.stringify(w.fan);
  G.Clock.catchingUp = true;
  try { withSpeed(w, 4, () => G.Clock.step(w, 30000, NOW)); } finally { G.Clock.catchingUp = false; }
  assert.strictEqual(w.fan.clockOff, 0);
  assert.strictEqual(JSON.stringify(w.fan), f0);
});

test('save_compat_clockoff', () => {
  const w = G.Save.newWorld(3, NOW); G.Clock.step(w, 20000, NOW);
  const o = JSON.parse(G.Save.serialize(w));
  const base = noOff(G.Save.deserialize(JSON.stringify(o), NOW + 20000).fan);
  const ok = clone(o); ok.fan.clockOff = 12345;
  assert.strictEqual(G.Save.deserialize(JSON.stringify(ok), NOW + 20000).fan.clockOff, 12345, '정상 값은 그대로');
  const miss = clone(o); delete miss.fan.clockOff;
  const m = G.Save.deserialize(JSON.stringify(miss), NOW + 20000);
  assert.strictEqual(m.fan.clockOff, 0); assert.strictEqual(noOff(m.fan), base);
  for (const bad of [-5, 'x']) {
    const b = clone(o); b.fan.clockOff = bad;
    const back = G.Save.deserialize(JSON.stringify(b), NOW + 20000);
    assert.strictEqual(back.fan.clockOff, 0, String(bad)); assert.strictEqual(noOff(back.fan), base, '나머지 fan 그대로');
  }
  // Infinity는 JSON으로 못 실어 나르므로 loadFan · validFan을 직접 본다
  const inf = Object.assign(clone(o.fan), { clockOff: Infinity });
  assert.strictEqual(G.Save.validFan(inf), false);
  const li = G.Save.loadFan(inf, 3, NOW + 20000);
  assert.strictEqual(li.clockOff, 0); assert.strictEqual(noOff(li), base);
  for (const bad of [-5, 'x', NaN]) assert.strictEqual(G.Save.validFan(Object.assign(clone(o.fan), { clockOff: bad })), false);
  const old = clone(o.fan); delete old.clockOff;
  assert.ok(G.Save.validFan(old), '옛 칸(clockOff 없음)도 통과');
});

// ── Task 2: 화면 · 봇이 게임 시각을 쓴다 ──
const fs = require('fs'), path = require('path');
// 판타지 화면에서 Date.now()가 남아도 되는 곳: ModPal mods(실제 시각 — 튕김 멈춤) · 게임 시각 계산 자체 · 튕김 멈춤 검사
const NOW_OK = [
  /G\.Clock\.fanMods\([^()]*,\s*Date\.now\(\)\)/g,        // ModPal mods는 실제 시각
  /G\.Clock\.fanNow\([^()]*,\s*Date\.now\(\)\)/g,          // 게임 시각 = 실제 + clockOff
  /G\.Clock\.fanAuto\([^()]*,\s*Date\.now\(\)/g,           // 자동 관리 입구: 실제 시각을 받아 안에서 게임 시각으로(튕김 멈춤 · mods는 실제 시각)
];
const NOW_LINE_OK = ['G.MP.halted(V.world.mp2, wall)'];   // view_side: 튕김 멈춤은 실제 시각
test('fan_views_use_game_now', () => {
  const dir = path.join(__dirname, '..', 'src', 'fantasy');
  const bad = [];
  for (const f of fs.readdirSync(dir).filter(n => /^view.*\.js$/.test(n))) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    // 브리프 꼴: G.Fan.<함수>(…Date.now()…) — 같은 줄에서 판타지 규칙에 실제 시각을 바로 넘김
    src.split('\n').forEach((line, i) => {
      if (/(^|[^.\w])(G\.)?Fan\.\w+\((?:(?!G\.Clock\.)[^;])*?[^.\w]Date\.now\(\)/.test(line.replace(NOW_OK[0], 'M').replace(NOW_OK[1], 'N'))) bad.push(f + ':' + (i + 1) + ' rule');
      let rest = line;
      for (const re of NOW_OK) rest = rest.replace(re, '');
      if (/Date\.now\(\)/.test(rest) && !NOW_LINE_OK.some(s => line.includes(s))) bad.push(f + ':' + (i + 1) + ' ' + line.trim().slice(0, 80));
    });
  }
  assert.deepStrictEqual(bad, []);
});

test('fan_task_reset_label_game_time', () => {
  const T = new Date(2026, 11, 2, 20).getTime(), H = 3600000;
  const w = G.Save.newWorld(7, T);
  w.fan.clockOff = 10 * H;
  const g = G.Clock.fanNow(w, T);
  assert.strictEqual(g - T, 10 * H);
  // 실제 20시 → 내일 0시까지 4시간, 게임 06시(다음 날) → 그다음 0시까지 18시간
  assert.strictEqual(G.Fan.taskResetAt('d', T) - T, 4 * H);
  assert.strictEqual(G.Fan.taskResetAt('d', g) - g, 18 * H);
  assert.strictEqual(G.Fan.taskResetAt('d', g) - G.Fan.taskResetAt('d', T), 24 * H);
  // 남은 시간 글(화면이 쓰는 값)은 게임 시각 기준: 10시간 앞선 시계
  assert.strictEqual((G.Fan.taskResetAt('d', g) - g) - (G.Fan.taskResetAt('d', T) - T), 14 * H);
});

test('mp_act_uses_game_now', () => {
  // ModPal 행동(의뢰 즉시 완료)은 판타지 규칙에 게임 시각을 넘긴다 — 튕김 · 게이지는 실제 시각 그대로
  const T = new Date(2026, 11, 2, 12).getTime(), H = 3600000;
  const w = G.Save.newWorld(5, T);
  w.wm = { wins: { fantasy: { open: true } } };
  w.fan.unlocked.quests = true;
  w.mp2.on.master = true; w.mp2.owned.questRush = 'base';
  w.fan.clockOff = 10 * H;
  const g = G.Clock.fanNow(w, T);
  G.Fan.questRoll(w.fan, g);
  const q = w.fan.quests.list.find(x => !x.team && G.Fan.questAuto(w.fan, x.id));
  assert.ok(q && G.Fan.questStart(w.fan, q.id, G.Fan.questAuto(w.fan, q.id), g));
  const r = G.MP.act(w, 'questRush', null, T);
  assert.ok(r.ok);
  assert.strictEqual(q.startedAt, g - q.hours * H, '게임 시각 기준으로 끝낸다');
  assert.ok(G.Fan.questDone(q, g));
});


// I2: 잠자기 · 탭 멈춤에서 깨어나면(실제 간격 > 따라잡기 상한) 새로고침과 같게: 상한까지만 따라잡고(판타지 ×1) 나머지는 Dev.offline
test('clock_resume_after_sleep_settles_dev_offline', () => {
  const H = 3600000, GAP = 8 * H, CAP = G.Clock.MAX_CATCHUP_MS;
  const mk = () => { const w = G.Save.newWorld(7, NOW); w.dev = G.Dev.newState(); w.dev.users = 1 / G.Dev.CFG.price0; return w; };
  const a = mk(), b = mk(), c = mk();
  const ev = G.Clock.advance(a, NOW, NOW + GAP);
  // 기준: 상한만큼 따라잡기 + 나머지 시간 오프라인 정산(새로고침과 같은 규칙) — 두 번 세지 않는다
  G.Clock.step(b, CAP, NOW);
  const off = G.Dev.offline(b, GAP - CAP);
  assert.ok(off && off.money > 0);
  assert.ok(Math.abs(a.dev.money - b.dev.money) < 1e-6, a.dev.money + ' vs ' + b.dev.money);
  // 예전 동작(상한만 따라잡고 나머지는 버림)보다 오프라인 수입만큼 많다
  G.Clock.step(c, CAP, NOW);
  assert.ok(a.dev.money - c.dev.money > 0.99 * off.money);
  const e = ev.find(x => x.type === 'resumeOffline');
  assert.ok(e && e.dev && Math.abs(e.dev.money - off.money) < 1e-6, 'offline result reported for the window');
  // 짧은 간격(상한 이하)은 예전처럼 따라잡기만 — 오프라인 정산 없음
  const d = mk();
  const ev2 = G.Clock.advance(d, NOW, NOW + 5 * 60000);
  assert.ok(!ev2.some(x => x.type === 'resumeOffline'));
});

test('clock_resume_catchup_runs_fantasy_x1', () => {
  const w = G.Save.newWorld(7, NOW);
  withSpeed(w, 4, () => {
    assert.strictEqual(G.Clock.gameMul(w, NOW), 4);
    G.Clock.advance(w, NOW, NOW + 3 * 3600000);
  });
  assert.strictEqual(w.fan.clockOff, 0, 'catch-up of an offline gap does not run game speed');
  // 평소 틱(짧은 간격)은 여전히 배속
  withSpeed(w, 4, () => G.Clock.advance(w, NOW, NOW + 1000));
  assert.strictEqual(w.fan.clockOff, 3000);
});
