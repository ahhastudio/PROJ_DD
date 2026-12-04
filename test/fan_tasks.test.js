'use strict';
// 일일 · 주간 임무 · 업적 · 출석 (Stage 2 Task 4)
const test = require('node:test');
const assert = require('node:assert');
const BT = require('./banned_terms');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Fan = G.Fan, FD = G.FD;
const NOW = new Date(2026, 11, 2, 12).getTime(), HOUR = 3600000, DAY = 86400000;   // 2026-12-02 수요일
const at = (d, h = 0, m = 0) => new Date(2026, 11, d, h, m).getTime();
const task = (f, id, now = NOW) => Fan.taskList(f, now).find(t => t.id === id);

test('count_updates_daily_weekly_total', () => {
  const f = Fan.newGame(1, NOW);
  Fan.count(f, 'win', 3, NOW);
  Fan.count(f, 'win', undefined, NOW);   // n 기본 1
  assert.equal(f.tasks.d.win, 4); assert.equal(f.tasks.w.win, 4); assert.equal(f.total.win, 4);
  assert.equal(task(f, 'd_win').have, 4);
  assert.equal(task(f, 'w_win').have, 4);
  // 잘못된 n은 무시
  Fan.count(f, 'win', -2, NOW); Fan.count(f, 'win', NaN, NOW);
  assert.equal(f.total.win, 4);
  // shopBuy 키는 미리 있다(Task 5)
  assert.ok(Fan.COUNT_KEYS.includes('shopBuy'));
  const l = Fan.taskList(f, NOW);
  assert.ok(l.filter(t => t.which === 'd').length >= 8 && l.filter(t => t.which === 'w').length >= 6);
  for (const w of ['d', 'w']) assert.ok(l.filter(t => t.which === w).reduce((s, t) => s + t.pts, 0) >= 100, w);
  for (const t of l) for (const k of ['id', 'key', 'need', 'have', 'done', 'claimed', 'pts']) assert.ok(k in t, k);
});

test('hooks_count_actions', () => {
  const f = Fan.newGame(1, NOW);
  f.unlocked.recruit = true; f.unlocked.rush = true;
  f.cur.flyer = 20; f.cur.gold = 1e9; f.cur.xp = 1e9; f.cur.dust = 1e9; f.cur.dia = 1e6; f.cur.stone = 1e6;
  Fan.claimSupply(f, NOW + HOUR);
  Fan.rush(f, NOW + HOUR);
  Fan.recruit(f, 10, G.rng(5));
  Fan.levelUp(f, 'sunny'); Fan.levelUp(f, 'sunny');
  const id = Object.keys(f.heroes).find(h => Fan.awakenNeed(f, h) != null);
  f.heroes[id].copies = 99; Fan.awaken(f, id);
  Fan.rollGear(f, 2);
  Fan.starRise(f, f.gearInv[0].uid);
  Fan.dismantle(f, [f.gearInv[1].uid]);
  f.best = '1-1'; Fan.clearStage(f, '1-2');
  const T = f.total;
  assert.equal(T.claimSupply, 1); assert.equal(T.rush, 1); assert.equal(T.recruit, 10);
  assert.equal(T.levelUp, 2); assert.equal(T.awaken, 1); assert.equal(T.starRise, 1); assert.equal(T.dismantle, 1); assert.equal(T.clear, 1);
  // 실패한 행동은 세지 않는다
  f.cur.flyer = 0; f.cur.dia = 0; Fan.recruit(f, 10, G.rng(5));
  assert.equal(T.recruit, 10);
  // 전투 승리 · 반복(틱)
  const g = Fan.newGame(3, NOW); g.best = '1-5'; g.stage = '1-1'; g.auto.push = false;
  for (const h in g.heroes) g.heroes[h].lv = 60;
  for (let i = 0; i < 2000 && !(g.total.farm >= 2); i++) Fan.tick(g, 1, Fan.NO_MODS, NOW);
  assert.ok(g.total.farm >= 2 && g.total.win >= g.total.farm);
});

test('daily_reset_midnight', () => {
  const f = Fan.newGame(1, NOW);
  Fan.count(f, 'claimSupply', 2, NOW);
  assert.ok(task(f, 'd_supply').done);
  assert.ok(Fan.taskClaim(f, 'd_supply', NOW));
  const before = at(2, 23, 59), after = at(3, 0, 0);
  assert.equal(task(f, 'd_supply', before).have, 2);
  assert.ok(task(f, 'd_supply', before).claimed);
  const t = task(f, 'd_supply', after);
  assert.equal(t.have, 0); assert.equal(t.claimed, false);
  assert.equal(f.tasks.day, Fan.dayKey(after));
  assert.equal(f.tasks.w.claimSupply, 2);   // 주간은 그대로(같은 주)
  assert.equal(f.total.claimSupply, 2);
  // 자정 넘어 센 것은 새 날 몫
  const g = Fan.newGame(1, NOW);
  Fan.count(g, 'win', 5, before); Fan.count(g, 'win', 1, after);
  assert.equal(task(g, 'd_win', after).have, 1);
  assert.equal(task(g, 'w_win', after).have, 6);
});

test('weekly_reset_monday', () => {
  assert.equal(Fan.weekKey(NOW), '2026-11-30');               // 수요일 → 그 주 월요일
  assert.equal(Fan.weekKey(at(6, 23, 59)), '2026-11-30');     // 일요일 밤까지 같은 주
  assert.equal(Fan.weekKey(at(7, 0, 0)), '2026-12-07');       // 월요일 0시부터 새 주
  assert.equal(Fan.weekKey(at(1)), '2026-11-30');   // 12-01(화)
  const f = Fan.newGame(1, NOW);
  Fan.count(f, 'win', 7, NOW);
  Fan.taskClaim(f, 'w_win', NOW);
  assert.equal(task(f, 'w_win', at(6, 23, 59)).have, 7);
  const t = task(f, 'w_win', at(7, 0, 0));
  assert.equal(t.have, 0); assert.equal(t.claimed, false);
  assert.equal(f.tasks.week, '2026-12-07');
  assert.equal(f.total.win, 7);
});

test('task_claim_once', () => {
  const f = Fan.newGame(1, NOW);
  assert.equal(Fan.taskClaim(f, 'd_win', NOW), null);         // 아직 못 함
  Fan.count(f, 'win', 10, NOW);
  const r = Fan.taskClaim(f, 'd_win', NOW);
  assert.ok(r && r.pts > 0);
  assert.equal(Fan.taskPoints(f, 'd', NOW), r.pts);
  assert.equal(Fan.taskClaim(f, 'd_win', NOW), null);         // 두 번은 안 된다
  assert.equal(Fan.taskPoints(f, 'd', NOW), r.pts);
  assert.equal(Fan.taskClaim(f, 'nope', NOW), null);
  assert.ok(task(f, 'd_win').claimed);
});

test('chest_tiers', () => {
  const f = Fan.newGame(1, NOW);
  assert.deepEqual(P(Fan.TASK_CHEST.tiers), [20, 40, 60, 80, 100]);
  assert.equal(Fan.taskChest(f, 'd', 20, NOW), null);         // 점수 없음
  // 모든 일일 임무를 채우고 받는다
  for (const t of Fan.TASKS.d) Fan.count(f, t.key, t.need, NOW);
  for (const t of Fan.TASKS.d) assert.ok(Fan.taskClaim(f, t.id, NOW), t.id);
  assert.ok(Fan.taskPoints(f, 'd', NOW) >= 100);
  assert.equal(Fan.taskChest(f, 'd', 30, NOW), null);         // 없는 단계
  const dia0 = f.cur.dia, gold0 = f.cur.gold;
  for (const tier of Fan.TASK_CHEST.tiers) {
    const r = Fan.taskChest(f, 'd', tier, NOW);
    assert.ok(r, 'tier ' + tier);
    assert.equal(Fan.taskChest(f, 'd', tier, NOW), null);     // 한 번만
  }
  assert.ok(f.cur.dia > dia0 && f.cur.gold > gold0);
  // 다음 날 상자도 새로
  assert.equal(Fan.taskChest(f, 'd', 20, at(3, 1)), null);    // 점수가 0으로
  // 주간 상자: 점수가 모자라면 그 단계만 막힌다
  const g = Fan.newGame(1, NOW);
  const wt = Fan.TASKS.w[0];
  Fan.count(g, wt.key, wt.need, NOW); Fan.taskClaim(g, wt.id, NOW);
  const p = Fan.taskPoints(g, 'w', NOW);
  for (const tier of Fan.TASK_CHEST.tiers) assert.equal(!!Fan.taskChest(g, 'w', tier, NOW), tier <= p, 'w ' + tier);
  // 보상 표: 다이아 · 전단 · 골드 · 가루만
  for (const w of ['d', 'w']) for (const tier of Fan.TASK_CHEST.tiers) {
    const r = Fan.TASK_CHEST[w][tier];
    assert.ok(Object.keys(r).length && Object.keys(r).every(k => ['dia', 'flyer', 'gold', 'dust'].includes(k)));
  }
});

test('ach_progress_and_claim_once', () => {
  const f = Fan.newGame(1, NOW);
  const L = Fan.achList(f);
  assert.ok(L.length >= 28 && L.length <= 40, 'count ' + L.length);
  assert.equal(new Set(L.map(a => a.id)).size, L.length);
  for (const a of L) for (const k of ['id', 'have', 'need', 'done', 'claimed', 'dia']) assert.ok(k in a, k);
  const ach = id => Fan.achList(f).find(a => a.id === id);
  // 장 도달
  assert.equal(ach('ch2').done, false);
  f.best = '2-1';
  assert.ok(ach('ch2').done); assert.equal(ach('ch2').have, 2);
  assert.equal(Fan.achClaim(f, 'ch5'), null);                 // 아직
  const d0 = f.cur.dia, r = Fan.achClaim(f, 'ch2');
  assert.ok(r && r.dia > 0); assert.equal(f.cur.dia, d0 + r.dia);
  assert.equal(Fan.achClaim(f, 'ch2'), null);                 // 한 번만
  assert.ok(ach('ch2').claimed); assert.equal(f.achDone.ch2, true);
  // 누적 카운터
  Fan.count(f, 'recruit', 10, NOW);
  assert.ok(ach('recruit1').done);
  // 첨탑 층 · 영웅 수 · 유대 칸
  f.spire.main = 10; assert.ok(ach('spire1').done);
  assert.equal(ach('heroes1').have, Object.keys(f.heroes).length);
  f.bond.slots = [{ id: 'sunny', cdUntil: 0 }];
  assert.equal(ach('bond1').have, 1);
  assert.equal(Fan.achClaim(f, 'nope'), null);
  // xiuxian 업적과 섞이지 않는다
  assert.equal(f.achDone.ch2, true); assert.ok(!('ach' in f));
});

test('checkin_once_per_day', () => {
  const f = Fan.newGame(1, NOW);
  let s = Fan.checkinState(f, NOW);
  assert.equal(s.can, true); assert.equal(s.day, 1);
  const r = Fan.checkinClaim(f, NOW);
  assert.ok(r && r.day === 1);
  assert.equal(Fan.checkinClaim(f, NOW + HOUR), null);
  assert.equal(Fan.checkinClaim(f, at(2, 23, 59)), null);
  s = Fan.checkinState(f, at(3, 0, 1));
  assert.equal(s.can, true); assert.equal(s.day, 2);
  assert.ok(Fan.checkinClaim(f, at(3, 0, 1)));
  assert.equal(f.total.checkin, 2);
  // 며칠 걸러도 다음 칸(달력은 받은 횟수로 센다), 30일 뒤엔 1일째로
  f.checkin.n = 29;
  const r30 = Fan.checkinClaim(f, at(10));
  assert.equal(r30.day, 30);
  assert.equal(Fan.checkinState(f, at(11)).day, 1);
  assert.equal(Fan.checkinClaim(f, at(11)).day, 1);
  assert.equal(Fan.CHECKIN.cal.length, 30);
});

test('checkin_newbie_7', () => {
  const f = Fan.newGame(1, NOW);
  assert.equal(Fan.CHECKIN.newbie.length, 7);
  for (let i = 0; i < 7; i++) {
    const s = Fan.checkinState(f, at(2 + i));
    assert.equal(s.newbie, i + 1);
    const before = Object.assign({}, f.cur);
    const r = Fan.checkinClaim(f, at(2 + i));
    assert.ok(r.newbie, 'day ' + i);
    for (const k in r.newbie) assert.ok(f.cur[k] >= before[k] + r.newbie[k]);
  }
  assert.equal(f.checkin.newbie, 7);
  const s8 = Fan.checkinState(f, at(9));
  assert.equal(s8.newbie, null);
  assert.equal(Fan.checkinClaim(f, at(9)).newbie, null);
  // 신규 보너스가 일반 칸보다 크다(다이아 환산)
  const val = r => (r.dia || 0) + (r.flyer || 0) * 300 + (r.gold || 0) / 100 + (r.dust || 0) * 5;
  assert.ok(Fan.CHECKIN.newbie.every((r, i) => val(r) > val(Fan.CHECKIN.cal[i])));
});

test('texts_ko_en_zh', () => {
  const keys = [];
  for (const w of ['d', 'w']) for (const t of Fan.TASKS[w]) keys.push('fan.task.' + t.id);
  for (const a of Fan.FAN_ACH) keys.push('fan.ach.' + a.id, 'fan.achd.' + a.kind);
  keys.push('fan.checkin.title', 'fan.checkin.day', 'fan.checkin.newbie', 'fan.task.daily', 'fan.task.weekly', 'fan.task.chest', 'fan.ach.title');
  for (const lang of ['ko', 'en', 'zh']) {
    const miss = keys.filter(k => !G.LANG[lang][k]);
    assert.deepEqual(miss, [], lang);
  }
  // 금지어는 해시로만(test/banned_terms.js) — 다른 게임 고유 용어 11개
  const bad = ['3.528d829bd4dd5110', '6.e3677635d58ff95e', '6.34a7065a2e12eb81', '7.0f9d030be8b90597', '7.60a0f78b507f6249', '9.d9e15dc426dd9979',
    '6.721152d9d7ea07f8', '11.1a4fd7346a750f02', '8.cfee7c93184525ae', '9.0cbb043abe19b54d', '8.4b20b1dbf49b1077'];
  for (const k of keys) assert.deepStrictEqual(BT.findSub(G.LANG.en[k], bad), [], k);
});

test('old_star_counter_key_migrates', () => {
  const f = Fan.newGame(1, NOW);
  Fan.taskRoll(f, NOW);
  f.total.starUp = 4; f.tasks.d.starUp = 2;
  Fan.taskRoll(f, NOW);
  assert.equal(f.total.starRise, 4); assert.equal(f.tasks.d.starRise, 2);
  assert.ok(!('starUp' in f.total) && !('starUp' in f.tasks.d));
});

test('save_compat_tasks', () => {
  const fan = Fan.newGame(1, NOW);
  assert.ok(fan.tasks && fan.total && fan.achDone && fan.checkin);
  const xs = G.Xiu.newState(1); xs.xiuwei = 777;
  const ser = x => G.Save.serialize({ xiu: xs, tr: G.TR.newState(), fan: x });
  // 옛 저장: 새 칸이 없다 → 기본값
  const old = JSON.parse(JSON.stringify(fan));
  for (const k of ['tasks', 'total', 'achDone', 'checkin']) delete old[k];
  old.best = '1-3';
  const s = G.Save.deserialize(ser(old), NOW);
  assert.equal(s.fan.best, '1-3');
  assert.deepEqual(P(s.fan.total), {}); assert.deepEqual(P(s.fan.achDone), {});
  assert.equal(s.fan.checkin.n, 0);
  assert.ok(Fan.taskList(s.fan, NOW).length > 0);
  // 깨진 새 칸 → 판타지 칸만 새로(수선은 그대로)
  for (const mut of [
    x => { x.tasks = { day: 5, week: '', d: {}, w: {}, claimed: {}, chest: {} }; },
    x => { x.tasks.d = { win: -1 }; },
    x => { x.total = { win: 'a' }; },
    x => { x.achDone = { ch2: 'yes' }; },
    x => { x.checkin = { day: '', n: -1, newbie: 0 }; },
    x => { x.checkin = { day: '', n: 0, newbie: 9 }; },
  ]) {
    const bad = JSON.parse(JSON.stringify(fan)); bad.best = '1-3'; mut(bad);
    const s2 = G.Save.deserialize(ser(bad), NOW);
    assert.equal(s2.xiu.xiuwei, 777); assert.equal(s2.fan.best, '0-0');
  }
  // 정상 진행 저장은 그대로
  const good = Fan.newGame(1, NOW);
  Fan.count(good, 'win', 10, NOW); Fan.taskClaim(good, 'd_win', NOW); Fan.taskChest(good, 'd', 20, NOW);
  Fan.checkinClaim(good, NOW); good.best = '2-1'; Fan.achClaim(good, 'ch2');
  const s3 = G.Save.deserialize(ser(JSON.parse(JSON.stringify(good))), NOW);
  for (const k of ['tasks', 'total', 'achDone', 'checkin']) assert.deepEqual(P(s3.fan[k]), P(good[k]), k);
});

test('roll_forward_only', () => {
  const f = Fan.newGame(1, NOW);
  Fan.count(f, 'win', 10, at(3, 9));
  assert.ok(Fan.taskClaim(f, 'd_win', at(3, 9)));
  assert.ok(Fan.taskChest(f, 'd', 20, at(3, 9)));
  // 앞선 시각(어제 · 지난주)으로 불러도 비우지 않는다
  Fan.count(f, 'win', 1, at(2, 23));
  assert.equal(f.tasks.day, Fan.dayKey(at(3, 9)));
  assert.ok(task(f, 'd_win', at(1, 12)).claimed);
  assert.equal(Fan.taskChest(f, 'd', 20, at(2, 12)), null);
  assert.equal(Fan.taskClaim(f, 'd_win', at(2, 12)), null);
  assert.equal(f.tasks.week, '2026-11-30');
  assert.equal(task(f, 'w_win', new Date(2026, 10, 25).getTime()).have, 11);
  // 출석도 시계가 뒤로 가면 다시 못 받는다
  assert.ok(Fan.checkinClaim(f, at(3, 9)));
  assert.equal(Fan.checkinClaim(f, at(2, 9)), null);
  assert.equal(Fan.checkinState(f, at(2, 9)).can, false);
});

test('first_clear_counts_with_sim_now', () => {
  const f = Fan.newGame(1, NOW);
  Fan.clearStage(f, '1-1', at(9, 10));
  assert.equal(f.tasks.day, Fan.dayKey(at(9, 10)));
  assert.equal(f.total.clear, 1);
});

test('ach_claim_all', () => {
  const f = Fan.newGame(1, NOW);
  assert.deepEqual(P(Fan.achClaimAll(f)), { count: 0, dia: 0 });
  f.best = '5-1'; f.total.win = 150;
  const n = Fan.achClaimable(f), want = Fan.achList(f).filter(a => a.done && !a.claimed).reduce((s, a) => s + a.dia, 0);
  assert.ok(n >= 2);
  const d0 = f.cur.dia, r = Fan.achClaimAll(f);
  assert.equal(r.count, n); assert.equal(r.dia, want); assert.equal(f.cur.dia - d0, want);
  assert.equal(Fan.achClaimable(f), 0);
  assert.deepEqual(P(Fan.achClaimAll(f)), { count: 0, dia: 0 });   // 두 번 받지 못한다
});
