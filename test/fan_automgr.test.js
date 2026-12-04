'use strict';
// 자동 관리(G.FanAuto): 봇과 같은 정책 · ModPal 기능 4개로 켜짐 · 항목 켜기/끄기 · 기록 · 저장 · 시계
const test = require('node:test'), assert = require('node:assert');
const path = require('path'), crypto = require('crypto');
const { loadAll, P } = require('./helpers');
const { runFanBot, makePlayer } = require(path.join(__dirname, '..', 'tools', 'fanbot.js'));

const sha = x => crypto.createHash('sha1').update(JSON.stringify(x)).digest('hex');

// 봇 결과 해시. 게임 데이터를 바꾸면 다시 고정한다(2026-12-03: 장비 드롭 · 영웅 하나로 시작. 2026-12-04: removed commercial-game-derived values — 상용 게임에서 온 값(모집 · 각성 사다리 · 장 크기 · 해금 · 상성 · 진영 보너스 · 방치 · 탐사 · 첨탑 등)을 우리 값으로 바꿈). 정책 코드는 리팩터 전과 같은 값임을 확인했다. 정책을 바꾸면 이 값이 바뀐다 — 바꿨다면 원장에 이유를 적는다
test('automgr_policy_matches_bot', () => {
  assert.strictEqual(sha(runFanBot({ seed: 1, days: 2 })), 'cd6eace2e39354107a7b002572fbdc13faac37b9');
  assert.strictEqual(sha(runFanBot({ seed: 2, days: 2, skip: ['duel', 'charm'] })), '66ba93a4aa90bf3570e50ae182e123069e856f53');
  assert.strictEqual(sha(runFanBot({ seed: 3, days: 2, noStage3: true })), '9f0404f3cd866fcd77dfb83bac3d49aa89c3fc6a');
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

// ── 게임 쪽(2026-12-03: 자동 관리 = ModPal 기능 4개 autoClaim · autoOps · autoGrow · autoSide) ──
const T0 = new Date(2026, 11, 3, 9).getTime();
const MIN = 60000;
const world = () => { const G = loadAll(); const w = G.Save.newWorld(1, T0); return { G, w, fan: w.fan, A: G.FanAuto }; };
// ModPal mods 흉내: 켜진 기능 이름들
const MODS = (...on) => ({ mul: () => 1, flag: k => on.includes(k) });
const ALL = MODS('autoClaim', 'autoOps', 'autoGrow', 'autoSide');
// 실제 ModPal 상태로 켜기(시계 시험): 소유 + 마스터 + 기능
const mpOn = (G, w, ...ids) => { for (const id of ids) G.MP.unlock(w.mp2, id, 'test'); w.mp2.on.master = true; for (const id of ids) w.mp2.on[id] = true; };
// 받은 우편을 다시 안 받은 것으로(받을 거리 만들기)
const unclaimMail = fan => { fan.mail.list.forEach(m => { m.claimed = false; }); };

test('automgr_groups_map_to_modpal_features', () => {
  const { G, A } = world();
  assert.strictEqual(A.GROUPS.map(g => g.items.length).join(), '5,3,6,6');
  assert.deepStrictEqual(P(A.FEAT), { claim: 'autoClaim', ops: 'autoOps', grow: 'autoGrow', side: 'autoSide' });
  for (const g of A.GROUPS) {
    const f = G.MP.feat(A.FEAT[g.id]);
    assert.ok(f && f.kind === 'toggle' && f.cat === 'auto', g.id);
    assert.strictEqual(A.GROUP_OF_FEAT[A.FEAT[g.id]], g.id);
  }
  assert.strictEqual(A.mark, undefined);    // 「처음 한 번 직접」 규칙은 없다
  assert.strictEqual(A.seen, undefined);
});

test('automgr_item_switch_default_on', () => {
  const { fan, A } = world();
  assert.strictEqual(A.isOn(fan, 'mail'), true);    // 항목은 기본 켜짐
  assert.strictEqual(fan.autoMgr, undefined);       // 보기만 해서는 만들지 않는다
  A.setOn(fan, 'mail', false);
  assert.strictEqual(A.isOn(fan, 'mail'), false);
  assert.strictEqual(A.live(fan, 'mail', ALL), false);
  A.setOn(fan, 'mail', true);
  assert.strictEqual(A.live(fan, 'mail', ALL), true);
  assert.strictEqual(A.live(fan, 'mail', MODS('autoOps')), false);   // 그 묶음 기능이 꺼져 있으면
  assert.strictEqual(A.live(fan, 'spire', ALL), false);              // 판타지에서 안 열렸으면
  fan.unlocked.spire = true;
  assert.strictEqual(A.live(fan, 'spire', ALL), true);
});

test('automgr_noop_when_no_feature_on', () => {
  const { G, fan, A } = world();
  const before = JSON.stringify(fan);
  assert.strictEqual(A.tick(fan, T0 + 60 * MIN), null);
  assert.strictEqual(A.tick(fan, T0 + 60 * MIN, G.Fan.NO_MODS), null);
  assert.strictEqual(A.tick(fan, T0 + 60 * MIN, MODS('gold')), null);
  assert.strictEqual(JSON.stringify(fan), before);   // autoMgr도 만들지 않는다
  assert.strictEqual(A.anyOn(MODS('autoSide')), true);
  assert.strictEqual(A.anyOn(G.Fan.NO_MODS), false);
  assert.strictEqual(A.anyOn(null), false);
});

test('automgr_tick_interval', () => {
  const { fan, A } = world();
  const M = MODS('autoClaim');
  assert.ok(A.tick(fan, T0, M));                        // 처음은 바로
  assert.strictEqual(A.tick(fan, T0 + 5 * MIN, M), null);
  assert.ok(A.tick(fan, T0 + 10 * MIN, M));
  // 오래 비워도 한 번만(last = 지금)
  assert.ok(A.tick(fan, T0 + 600 * MIN, M));
  assert.strictEqual(A.st(fan).last, T0 + 600 * MIN);
  assert.strictEqual(A.tick(fan, T0 + 605 * MIN, M), null);
});

test('automgr_run_logs_and_caps_30', () => {
  const { G, fan, A } = world();
  const M = MODS('autoClaim');
  const pend = G.Fan.mailPending(fan);
  assert.ok(pend > 0);
  const ents = A.run(fan, T0, { mods: M });
  assert.strictEqual(G.Fan.mailPending(fan), 0);
  const e = ents.find(x => x.it === 'mail');
  assert.ok(e && e.n === pend);
  assert.ok(A.st(fan).log.slice(0, ents.length).some(x => x.it === 'mail'));
  assert.strictEqual(A.unreadIn(fan, 'claim'), ents.length);   // 새 기록(빨간 점) = 묶음별
  assert.strictEqual(A.unreadIn(fan, 'grow'), 0);
  assert.strictEqual(A.anyUnread(fan), true);
  for (let i = 0; i < 40; i++) A.st(fan).log.push({ t: i, it: 'mail', g: {}, n: 1 });
  unclaimMail(fan);
  A.run(fan, T0 + 3600000, { mods: M });
  assert.strictEqual(A.st(fan).log.length, 30);
  assert.ok(A.todayN(fan, 'mail', T0) >= pend);
  A.readLog(fan, 'claim');
  assert.strictEqual(A.unreadIn(fan, 'claim'), 0);
  assert.strictEqual(A.anyUnread(fan), false);
});

test('automgr_feature_off_skips_group', () => {
  const { G, fan, A } = world();
  const pend = G.Fan.mailPending(fan);
  A.run(fan, T0, { mods: MODS('autoGrow') });
  assert.strictEqual(G.Fan.mailPending(fan), pend);   // 받기 기능이 꺼져 있으면 안 돈다
  A.setOn(fan, 'mail', false);
  A.run(fan, T0, { mods: MODS('autoClaim') });
  assert.strictEqual(G.Fan.mailPending(fan), pend);   // 항목을 끄면 안 돈다
  A.setOn(fan, 'mail', true);
  A.run(fan, T0, { mods: MODS('autoClaim') });
  assert.strictEqual(G.Fan.mailPending(fan), 0);
});

test('automgr_skips_side_when_live', () => {
  const { G, fan, A } = world();
  fan.unlocked.duel = true;
  const fake = { mode: 'delve' };
  G.Fan.sideStart(fan, 'delve', fake);
  const u0 = fan.duel.used || 0;
  A.run(fan, T0, { mods: MODS('autoSide') });
  assert.strictEqual(G.Fan.sideLive(fan).bt, fake);   // 플레이어 전투는 그대로
  assert.strictEqual(fan.duel.used || 0, u0);
  G.Fan.sideClose(fan);
  A.run(fan, T0, { mods: MODS('autoSide') });
  assert.ok(fan.duel.used > u0);                       // 비면 돈다
});

test('automgr_game_no_dia_spend', () => {
  const { fan, A } = world();
  fan.unlocked.recruit = true; fan.unlocked.quests = true;
  fan.cur.dia = 1e6; fan.cur.flyer = 3;
  const ents = A.run(fan, T0, { mods: MODS('autoOps') });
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
  assert.strictEqual(G.FanAuto.tick(back.fan, T0), null);   // 옛 저장: 깨지지 않고, 켜진 기능이 없으니 아무것도 안 한다
  assert.strictEqual(G.FanAuto.st(back.fan).log.length, 0);  // 처음 쓸 때 빈 기본값
  raw.fan.autoMgr = [1, 2];
  back = G.Save.deserialize(JSON.stringify(raw));
  assert.strictEqual(back.fan.autoMgr.log.length, 0);
  // 옛 저장(게임 자동 관리 시절): seen · grp는 버리고 항목 켜기/끄기 · 기록만 이어 쓴다
  raw.fan.autoMgr = { seen: { mail: true, bogus: true, spire: 'x' }, on: { mail: false, bogus: false }, grp: { side: false }, log: Array.from({ length: 1000 }, (_, i) => ({ t: i, it: 'mail', g: { gold: 5 }, n: 1 })).concat([{ it: 9 }]), unread: 7, last: 'x', readT: { claim: 5, nope: 3, side: 'x' } };
  back = G.Save.deserialize(JSON.stringify(raw));
  const m = back.fan.autoMgr;
  assert.strictEqual(m.seen, undefined);
  assert.strictEqual(m.grp, undefined);
  assert.deepStrictEqual(P(m.on), { mail: false });
  assert.strictEqual(m.log.length, 30);
  assert.deepStrictEqual(P(m.readT), { claim: 5 });
  assert.strictEqual(m.last, 0);
  const again = G.Save.deserialize(G.Save.serialize(back));   // 그대로 왕복
  assert.strictEqual(JSON.stringify(again.fan.autoMgr), JSON.stringify(m));
});

test('automgr_i18n_keys', () => {
  const G = loadAll(), A = G.FanAuto;
  const keys = A.ITEMS.map(it => 'fan.am.it.' + it).concat(A.GROUPS.map(g => 'mp.f.' + A.FEAT[g.id]), Object.keys(G.LANG.ko).filter(k => k.startsWith('fan.am.') || k.startsWith('mp.am.')));
  for (const lang of ['ko', 'en', 'zh']) {
    const miss = keys.filter(k => !G.LANG[lang][k]);
    assert.strictEqual(miss.join(), '', lang);
  }
  // 판타지 화면의 자동 관리 카드 · 첫 사용 팝업 글은 없다
  for (const lang of ['ko', 'en', 'zh']) for (const k of ['fan.adv.autoMgr', 'fan.am.unlockT', 'fan.am.cardFirst']) assert.strictEqual(G.LANG[lang][k], undefined, lang + ' ' + k);
});

test('automgr_clock_runs_every_10min', () => {
  const { G, w, fan, A } = world();
  w.wm = { wins: { fantasy: { open: false } } };
  mpOn(G, w, 'autoClaim');
  const pend = G.Fan.mailPending(fan);
  G.Clock.step(w, 11 * MIN, T0);
  assert.strictEqual(G.Fan.mailPending(fan), pend);    // 창이 닫혀 있으면 안 돈다
  w.wm.wins.fantasy.open = true;
  G.Clock.step(w, 11 * MIN, T0);
  assert.strictEqual(G.Fan.mailPending(fan), 0);
  assert.ok(A.st(fan).log.length >= 1);
  // 오프라인 정산(깨어남): 판타지 창이 닫혀 있으면 돌지 않는다(판타지가 안 도는 동안은 자동도 없다)
  unclaimMail(fan);
  const p2 = G.Fan.mailPending(fan);
  w.wm.wins.fantasy.open = false;
  G.Clock.advance(w, T0 + 60 * MIN, T0 + 300 * MIN);
  assert.strictEqual(G.Fan.mailPending(fan), p2);
  // 창이 열려 있으면 정산 때 돈다
  w.wm.wins.fantasy.open = true;
  G.Clock.advance(w, T0 + 300 * MIN, T0 + 600 * MIN);
  assert.strictEqual(G.Fan.mailPending(fan), 0);
});

test('automgr_clock_needs_modpal_master_and_not_broken', () => {
  const { G, w, fan } = world();
  w.wm = { wins: { fantasy: { open: true } } };
  mpOn(G, w, 'autoClaim');
  w.mp2.on.master = false;
  const pend = G.Fan.mailPending(fan);
  G.Clock.step(w, 11 * MIN, T0);
  assert.strictEqual(G.Fan.mailPending(fan), pend);    // 마스터가 꺼져 있으면 안 돈다
  w.mp2.on.master = true;
  G.MP.breakFeat(w.mp2, 'autoClaim');
  G.Clock.step(w, 11 * MIN, T0 + 11 * MIN);
  assert.strictEqual(G.Fan.mailPending(fan), pend);    // 패치로 깨지면 안 돈다
  G.MP.fixFeat(w.mp2, 'autoClaim');
  G.MP.toggle(w.mp2, 'autoClaim', T0, w);
  G.Clock.step(w, 11 * MIN, T0 + 22 * MIN);
  assert.strictEqual(G.Fan.mailPending(fan), 0);
});

test('automgr_force_run_on_open', () => {
  const { G, w, fan } = world();
  w.wm = { wins: { fantasy: { open: true } } };
  assert.strictEqual(G.Clock.fanAuto(w, T0, null, null, true), null);   // 켜진 기능이 없으면 안 돈다
  assert.strictEqual(fan.autoMgr, undefined);
  mpOn(G, w, 'autoClaim');
  const r = G.Clock.fanAuto(w, T0, null, null, true);
  assert.ok(r && r.some(e => e.it === 'mail'));
});

// ── 리뷰 고침 ──
const quiet = (G, fn) => { const e = console.error; console.error = () => {}; try { return fn(); } finally { console.error = e; } };

test('automgr_throw_never_escapes_or_wipes_save', () => {
  const { G, w, fan, A } = world();
  w.wm = { wins: { fantasy: { open: true } } };
  mpOn(G, w, 'autoClaim');
  A.setOn(fan, 'supply', false);
  A.STEPS.mail = () => { throw new Error('boom'); };
  quiet(G, () => {
    const t0 = G.Fan.battle(fan) ? G.Fan.battle(fan).tick : -1;
    assert.doesNotThrow(() => G.Clock.step(w, 11 * MIN, T0));             // 시계는 계속 돈다
    assert.ok(G.Fan.battle(fan) && G.Fan.battle(fan).tick !== t0);
    assert.strictEqual(A.st(fan).last > 0, true);                          // 실패한 차례도 건너뛴 것으로(매 조각 되풀이 안 함)
    let ev;
    assert.doesNotThrow(() => { ev = G.Clock.advance(w, T0 + 20 * MIN, T0 + 200 * MIN); });
    assert.ok(Array.isArray(ev));
    const back = G.Save.deserialize(G.Save.serialize(w));                 // 저장이 버려지지 않는다
    assert.ok(back && back.fan && back.fan.autoMgr.on.supply === false);
  });
});

test('automgr_not_in_save_probe', () => {
  const { G, w, A } = world();
  w.wm = { wins: { fantasy: { open: true } } };
  mpOn(G, w, 'autoClaim');
  let calls = 0;
  A.STEPS.mail = () => { calls++; };
  const back = G.Save.deserialize(G.Save.serialize(w));
  assert.ok(back);
  assert.strictEqual(calls, 0);
});

test('automgr_badge_all_apex_no_throw', () => {
  const { G, fan, A } = world();
  fan.unlocked.recruit = true;
  for (const h of G.FD.HEROES.filter(x => x.rarity === 'ssr')) { G.Fan.addCopy(fan, h.id, 1); fan.heroes[h.id].tier = 8; }
  fan.cur.badge = 500;
  assert.doesNotThrow(() => A.run(fan, T0, { mods: MODS('autoOps') }));
  assert.strictEqual(fan.cur.badge, 500);
});

test('automgr_gear_only_equips_team', () => {
  const { G, fan, A } = world();
  for (let hh = 0; hh < 24; hh++) G.Fan.tick(fan, 3600, G.Fan.NO_MODS, T0 + hh * 3600e3);
  const rr = G.rng(9);
  for (let i = 0; i < 30; i++) fan.gearInv.push(G.Fan.makeGear(fan, '1-5', rr));
  // 진형 밖 영웅이 낀 장비
  const bench = Object.keys(fan.heroes).find(id => !fan.team.includes(id)) || (() => { G.Fan.addCopy(fan, 'mimi', 1); return 'mimi'; })();
  const bu = fan.gearInv[0].uid, slot = fan.gearInv[0].slot;
  fan.heroes[bench].gear[slot] = bu;
  const n0 = fan.gearInv.length;
  for (const it of ['level', 'awaken', 'team', 'bond', 'kit']) A.setOn(fan, it, false);
  A.run(fan, T0 + 24 * 3600e3, { mods: MODS('autoGrow') });
  assert.strictEqual(fan.gearInv.length, n0);                 // 분해 없음
  assert.strictEqual(fan.heroes[bench].gear[slot], bu);       // 진형 밖 장비 그대로
  assert.ok(fan.team.filter(Boolean).some(id => Object.values(fan.heroes[id].gear).some(u => u != null)));
});

test('automgr_no_familiar_pick', () => {
  const { fan, A } = world();
  fan.unlocked.familiar = true;
  A.run(fan, T0, { mods: MODS('autoGrow') });
  assert.ok(!fan.familiar.picked);
});

test('automgr_team_bestTeam_no_restart', () => {
  const { G, fan, A } = world();
  G.Fan.addCopy(fan, 'mimi', 1);
  G.Fan.tick(fan, 1, G.Fan.NO_MODS, T0);
  const bt = G.Fan.battle(fan);
  assert.ok(bt);
  for (const it of ['level', 'awaken', 'gear', 'bond', 'kit']) A.setOn(fan, it, false);
  A.run(fan, T0, { mods: MODS('autoGrow') });
  assert.strictEqual(fan.team.join(), G.Fan.bestTeam(fan).join());
  assert.strictEqual(G.Fan.battle(fan), bt);                  // 지금 전투는 그대로(다음 전투부터 새 진형)
});

test('automgr_charm_keeps_bench', () => {
  const { G, fan, A } = world();
  fan.unlocked.charm = true;
  const rr = G.rng(3);
  for (let i = 0; i < 6; i++) G.Fan.charmGain(fan, undefined, () => rr.next());
  G.Fan.addCopy(fan, 'mimi', 1);
  const bench = Object.keys(fan.heroes).find(id => !fan.team.includes(id));
  const uid = fan.charms.inv[0].uid;
  G.Fan.charmEquip(fan, bench, uid);
  for (const it of ['level', 'awaken', 'team', 'gear', 'bond']) A.setOn(fan, it, false);
  A.run(fan, T0, { mods: MODS('autoGrow') });
  assert.strictEqual(fan.charms.worn[bench], uid);
});

test('automgr_delve_leaves_manual_run', () => {
  const { G, fan, A } = world();
  fan.unlocked.delve = true;
  const run = G.Fan.delveStart(fan, T0);
  assert.ok(run);
  const before = JSON.stringify(fan.delve);
  for (const it of ['spire', 'duel', 'hunt', 'puzzle', 'modeShop']) A.setOn(fan, it, false);
  A.run(fan, T0, { mods: MODS('autoSide') });
  assert.strictEqual(JSON.stringify(fan.delve), before);     // 플레이어가 시작한 판은 건드리지 않는다
  // 새 판(다음 주기)은 자동이 시작하고 자기 것으로 표시
  const later = T0 + 8 * 24 * 3600e3;
  A.run(fan, later, { mods: MODS('autoSide') });
  assert.ok(fan.delve.run && A.st(fan).delveRun === fan.delve.run.key);
});

test('automgr_skip_during_modpal_halt', () => {
  const { G, w, fan } = world();
  w.wm = { wins: { fantasy: { open: true } } };
  mpOn(G, w, 'autoClaim');
  const pend = G.Fan.mailPending(fan);
  w.mp2.haltUntil = T0 + 1e9;
  G.Clock.advance(w, T0, T0 + 300 * MIN);
  assert.strictEqual(G.Fan.mailPending(fan), pend);
});
