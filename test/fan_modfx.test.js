'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll();
const mods = (mul, flag) => ({ mul: k => (k in mul ? mul[k] : 1), flag: k => !!(flag || {})[k] });

test('꺼져 있으면 효과 없음', () => {
  assert.strictEqual(G.FanModFx.active(G.Fan.NO_MODS).join(), '');
});
test('켜진 기능 → 화면 효과 열쇠 (배속은 둘 중 큰 값)', () => {
  const st = G.FanModFx.state(mods({ gameSpeed: 2, battleSpeed: 4, gold: 3, enemyHp: 0.5 }, { godMode: true }));
  assert.strictEqual(st.speed, 4);
  assert.strictEqual(st.gold, 3);
  assert.strictEqual(st.enemyHp, 0.5);
  assert.strictEqual(st.god, true);
  assert.strictEqual(st.xp, 0);
  assert.strictEqual(G.FanModFx.active(mods({ gameSpeed: 2, battleSpeed: 4, gold: 3, enemyHp: 0.5 }, { godMode: true })).join(), 'speed,gold,enemyHp,god');
});
test('새로 켜진 것만 「주입」 대상', () => {
  assert.strictEqual(G.FanModFx.added(['speed'], ['speed', 'gold', 'ult']).join(), 'gold,ult');
  assert.strictEqual(G.FanModFx.added(['speed', 'gold'], ['gold']).join(), '');
});
test('2차: 할인 · 모드 코인 · 깃발 → 모험 카드 딱지', () => {
  const st = G.FanModFx.state(mods({ ksCost: 0.5, feedCost: 0.25, modeCoin: 2 }, { ssr100: true, journalPremium: true, vipEdit: true }));
  assert.strictEqual(st.ks, 0.5); assert.strictEqual(st.feed, 0.25); assert.strictEqual(st.coin, 2);
  const t = G.FanModFx.cardTags(st);
  assert.strictEqual([t.delve, t.hunt, t.duel, t.familiar, t.journal, t.vip].join('|'), 'MOD ×2|MOD ×2|MOD ×2|MOD −75%|MOD|MOD');
  assert.strictEqual(G.FanModFx.cardTags(G.FanModFx.state(G.Fan.NO_MODS)).delve, '');
});

// ── 크게 보이기(2026-12-03): 오버레이 줄 · 파티클 수 · 주입 머리글 · 배속 세기 ──
test('오버레이 줄: 켜진 효과마다 한 줄, 이름은 mp.f 글 재사용', () => {
  G.lang = 'ko';
  const st = G.FanModFx.state(mods({ gameSpeed: 4, gold: 5, enemyHp: 0.5, feedCost: 0.25 }, { godMode: true }));
  const L = G.FanModFx.lines(st);
  assert.strictEqual(L.map(l => l.k).join(), 'speed,gold,enemyHp,god,feed');
  assert.strictEqual(L.map(l => l.text).join('|'), '게임 배속 ×4|골드 배율 ×5|적 체력 낮추기 −50%|무적 ON|먹이 할인 −75%');
  assert.strictEqual(G.FanModFx.lines(G.FanModFx.state(G.Fan.NO_MODS)).length, 0);
});
test('오버레이 줄: 결투는 켜진 쪽 이름, 전투 속도만 켜면 그 이름', () => {
  G.lang = 'ko';
  assert.strictEqual(G.FanModFx.lines(G.FanModFx.state(mods({}, { duelWin: true }))).map(l => l.text).join(), '결투 승리 ON');
  assert.strictEqual(G.FanModFx.lines(G.FanModFx.state(mods({}, { duelTop: true }))).map(l => l.text).join(), '결투장 1위 표시 ON');
  assert.strictEqual(G.FanModFx.lines(G.FanModFx.state(mods({ battleSpeed: 3 }))).map(l => l.text).join(), '전투 속도 ×3');
});
test('파티클: 배율에 비례, 한 번 상한 · 화면 상한 120', () => {
  const n = G.FanModFx.burstCount;
  assert.strictEqual(n(0), 0);
  assert.ok(n(2) < n(5) && n(5) < n(10));
  assert.strictEqual(n(1e6), G.FanModFx.CAP_KILL);
  assert.strictEqual(G.FanModFx.CAP, 120);
  assert.strictEqual(G.FanModFx.room(110, 30), 10);
  assert.strictEqual(G.FanModFx.room(200, 30), 0);
  assert.strictEqual(G.FanModFx.room(0, 30), 30);
});
test('주입 머리글: 하나면 「이름 ×N 주입」, 여럿이면 「효과 N개 주입」', () => {
  G.lang = 'ko';
  const st = G.FanModFx.state(mods({ gold: 5, xp: 3 }, { godMode: true }));
  assert.strictEqual(G.FanModFx.injectHead(['gold'], st), '골드 배율 ×5 주입');
  assert.strictEqual(G.FanModFx.injectHead(['gold', 'xp', 'god'], st), '효과 3개 주입');
  G.lang = 'en';
  assert.strictEqual(G.FanModFx.injectHead(['god'], st), 'INJECTED · God mode ON');
  assert.strictEqual(G.FanModFx.injectHead(['gold', 'xp'], st), 'INJECTED · 2 mods');
  G.lang = 'ko';
});
test('배속 세기: 0 → 0, 클수록 진하게(0..1), 잔상 2~3개', () => {
  const s = G.FanModFx.speedFx;
  assert.strictEqual(s(0).k, 0); assert.strictEqual(s(0).trails, 0);
  assert.ok(s(2).k < s(8).k && s(8).k <= 1);
  assert.strictEqual(s(2).trails, 2); assert.strictEqual(s(10).trails, 3);
});
