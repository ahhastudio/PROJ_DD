'use strict';
// 자동 관리(G.FanAuto): 봇과 같은 정책 · 게임 쪽 열림 · 켜짐 · 기록 · 저장 · 시계
const test = require('node:test'), assert = require('node:assert');
const path = require('path'), crypto = require('crypto');
const { loadAll } = require('./helpers');
const { runFanBot, makePlayer } = require(path.join(__dirname, '..', 'tools', 'fanbot.js'));

const sha = x => crypto.createHash('sha1').update(JSON.stringify(x)).digest('hex');

// 리팩터 전(봇 안에 정책이 있던 때) 결과 해시. 정책을 바꾸면 이 값이 바뀐다 — 바꿨다면 원장에 이유를 적는다
test('automgr_policy_matches_bot', () => {
  assert.strictEqual(sha(runFanBot({ seed: 1, days: 2 })), '5b5e75018838751af28c1f8c5c11d10b03ed847b');
  assert.strictEqual(sha(runFanBot({ seed: 2, days: 2, skip: ['duel', 'charm'] })), '2a8434c6ecee033b3139f65273fc452bbed6b653');
  assert.strictEqual(sha(runFanBot({ seed: 3, days: 2, noStage3: true })), 'cb32a34612f71fd64735d0fe26e4b48432c651a2');
});

test('automgr_bot_uses_module', () => {
  const G = loadAll();
  assert.ok(G.FanAuto && typeof G.FanAuto.manage === 'function');
  const P = makePlayer(G, {});
  assert.strictEqual(P.reachTier, G.FanAuto.reachTier);
  assert.strictEqual(P.pickTeam, G.FanAuto.pickTeam);
  // 봇 manage는 게임 상태에 autoMgr를 만들지 않는다
  const fan = G.Fan.newGame(1, 1e12);
  P.manage(fan, 1e12, G.rng(5));
  assert.strictEqual(fan.autoMgr, undefined);
});

// ── 게임 쪽 ──
const T0 = new Date(2026, 11, 3, 9).getTime();
const MIN = 60000;
const world = () => { const G = loadAll(); const w = G.Save.newWorld(1, T0); return { G, w, fan: w.fan, A: G.FanAuto }; };
// 받은 우편을 다시 안 받은 것으로(받을 거리 만들기)
const unclaimMail = fan => { fan.mail.list.forEach(m => { m.claimed = false; }); };

test('automgr_mark_unlocks_default_on', () => {
  const { fan, A } = world();
  assert.strictEqual(A.isOn(fan, 'mail'), false);
  assert.strictEqual(A.mark(fan, 'mail'), true);    // 처음 → 새로 열림
  assert.strictEqual(A.mark(fan, 'mail'), false);   // 두 번째는 아님
  assert.strictEqual(A.isOn(fan, 'mail'), true);    // 열리면 기본 켜짐
  A.setOn(fan, 'mail', false);
  assert.strictEqual(A.isOn(fan, 'mail'), false);
  assert.strictEqual(A.mark(fan, 'nope'), false);   // 모르는 항목
  assert.strictEqual(A.GROUPS.map(g => g.items.length).join(), '5,3,6,6');
});

test('automgr_noop_when_nothing_seen', () => {
  const { fan, A } = world();
  const before = JSON.stringify(fan);
  assert.strictEqual(A.tick(fan, T0 + 60 * MIN), null);
  assert.strictEqual(JSON.stringify(fan), before);   // autoMgr도 만들지 않는다
});

test('automgr_tick_interval', () => {
  const { fan, A } = world();
  A.mark(fan, 'mail');
  assert.ok(A.tick(fan, T0));                        // 처음은 바로
  assert.strictEqual(A.tick(fan, T0 + 5 * MIN), null);
  assert.ok(A.tick(fan, T0 + 10 * MIN));
  // 오래 비워도 한 번만(last = 지금)
  assert.ok(A.tick(fan, T0 + 600 * MIN));
  assert.strictEqual(A.st(fan).last, T0 + 600 * MIN);
  assert.strictEqual(A.tick(fan, T0 + 605 * MIN), null);
});

test('automgr_run_logs_and_caps_30', () => {
  const { G, fan, A } = world();
  A.mark(fan, 'mail');
  const pend = G.Fan.mailPending(fan);
  assert.ok(pend > 0);
  const ents = A.run(fan, T0);
  assert.strictEqual(G.Fan.mailPending(fan), 0);
  const e = ents.find(x => x.it === 'mail');
  assert.ok(e && e.n === pend);
  assert.strictEqual(A.st(fan).log[0].it, 'mail');
  assert.strictEqual(A.st(fan).unread, ents.length);
  for (let i = 0; i < 40; i++) A.st(fan).log.unshift({ t: i, it: 'mail', g: {}, n: 1 });
  unclaimMail(fan);
  A.run(fan, T0 + 3600000);
  assert.strictEqual(A.st(fan).log.length, 30);
  assert.ok(A.todayN(fan, 'mail', T0) >= pend);
  A.readLog(fan);
  assert.strictEqual(A.st(fan).unread, 0);
});

test('automgr_group_switch', () => {
  const { G, fan, A } = world();
  A.mark(fan, 'mail');
  A.setGroup(fan, 'claim', false);
  assert.strictEqual(A.groupOn(fan, 'claim'), false);
  const pend = G.Fan.mailPending(fan);
  A.run(fan, T0);
  assert.strictEqual(G.Fan.mailPending(fan), pend);   // 묶음이 꺼지면 안 돈다
  A.setGroup(fan, 'claim', true);
  A.run(fan, T0);
  assert.strictEqual(G.Fan.mailPending(fan), 0);
});

test('automgr_skips_side_when_live', () => {
  const { G, fan, A } = world();
  fan.unlocked.duel = true;
  A.mark(fan, 'duel');
  const fake = { mode: 'delve' };
  G.Fan.sideStart(fan, 'delve', fake);
  const u0 = fan.duel.used || 0;
  A.run(fan, T0);
  assert.strictEqual(G.Fan.sideLive(fan).bt, fake);   // 플레이어 전투는 그대로
  assert.strictEqual(fan.duel.used || 0, u0);
  G.Fan.sideClose(fan);
  A.run(fan, T0);
  assert.ok(fan.duel.used > u0);                       // 비면 돈다
});

test('automgr_game_no_dia_spend', () => {
  const { fan, A } = world();
  fan.unlocked.recruit = true; fan.unlocked.quests = true;
  fan.cur.dia = 1e6; fan.cur.flyer = 3;
  for (const k of ['recruit', 'shop', 'quests']) A.mark(fan, k);
  const ents = A.run(fan, T0);
  assert.strictEqual(fan.cur.dia, 1e6);               // 다이아는 그대로
  assert.strictEqual(fan.cur.flyer, 0);               // 전단은 썼다
  const r = ents.find(x => x.it === 'recruit');
  assert.ok(r && r.n === 3 && (r.h === undefined || Array.isArray(r.h)));   // 결과만 기록(연출 없음)
});

test('automgr_save_sanitize', () => {
  const { G, w } = world();
  const raw = JSON.parse(G.Save.serialize(w));
  delete raw.fan.autoMgr;
  let back = G.Save.deserialize(JSON.stringify(raw));
  assert.strictEqual(G.FanAuto.tick(back.fan, T0), null);   // 옛 저장: 깨지지 않고, 열린 것이 없으니 아무것도 안 한다
  assert.strictEqual(G.FanAuto.st(back.fan).log.length, 0);  // 처음 쓸 때 빈 기본값
  assert.strictEqual(Object.keys(back.fan.autoMgr.seen).length, 0);
  raw.fan.autoMgr = [1, 2];
  back = G.Save.deserialize(JSON.stringify(raw));
  assert.strictEqual(back.fan.autoMgr.log.length, 0);
  raw.fan.autoMgr = { seen: { mail: true, bogus: true, spire: 'x' }, on: { mail: false }, grp: { side: false }, log: Array.from({ length: 1000 }, (_, i) => ({ t: i, it: 'mail', g: { gold: 5 }, n: 1 })).concat([{ it: 9 }]), unread: -3, last: 'x' };
  back = G.Save.deserialize(JSON.stringify(raw));
  const m = back.fan.autoMgr;
  assert.strictEqual(Object.keys(m.seen).join(), 'mail');
  assert.strictEqual(m.on.mail, false);
  assert.strictEqual(m.grp.side, false);
  assert.strictEqual(m.log.length, 30);
  assert.strictEqual(m.unread, 0);
  assert.strictEqual(m.last, 0);
  const again = G.Save.deserialize(G.Save.serialize(back));   // 그대로 왕복
  assert.strictEqual(JSON.stringify(again.fan.autoMgr), JSON.stringify(m));
});

test('automgr_i18n_keys', () => {
  const G = loadAll(), A = G.FanAuto;
  const keys = ['fan.adv.autoMgr', 'fan.adv.d.autoMgr'].concat(A.ITEMS.map(it => 'fan.am.it.' + it), A.GROUPS.map(g => 'fan.am.grp.' + g.id),
    Object.keys(G.LANG.ko).filter(k => k.startsWith('fan.am.')));
  for (const lang of ['ko', 'en', 'zh']) {
    const miss = keys.filter(k => !G.LANG[lang][k]);
    assert.strictEqual(miss.join(), '', lang);
  }
});

test('automgr_clock_runs_every_10min', () => {
  const { G, w, fan, A } = world();
  w.wm = { wins: { fantasy: { open: false } } };
  A.mark(fan, 'mail');
  const pend = G.Fan.mailPending(fan);
  G.Clock.step(w, 11 * MIN, T0);
  assert.strictEqual(G.Fan.mailPending(fan), pend);    // 창이 닫혀 있으면 안 돈다
  w.wm.wins.fantasy.open = true;
  G.Clock.step(w, 11 * MIN, T0);
  assert.strictEqual(G.Fan.mailPending(fan), 0);
  assert.ok(A.st(fan).log.length >= 1);
  // 오프라인 정산(깨어남): 따라잡기 상한을 넘는 틈에도 한 번 돈다
  unclaimMail(fan);
  w.wm.wins.fantasy.open = false;
  G.Clock.advance(w, T0 + 60 * MIN, T0 + 300 * MIN);
  assert.strictEqual(G.Fan.mailPending(fan), 0);
});
