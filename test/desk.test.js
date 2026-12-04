'use strict';
// 책상 장면(2026-12-04 책상 구도 설계서)의 DOM 없는 규칙: USB 연결(저장 · 옛 저장 · 「붙어 있음」), 사양 단계 → 물리 모양, 키보드 축 열림, 글자 → 키
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll } = require('./helpers');
const G = loadAll();
const same = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);   // 불러온 맥락(vm)의 객체는 원형이 달라 deepStrictEqual이 안 맞는다

test('USB: 새 게임은 빠져 있고 저장을 지나도 그대로, 꽂으면 꽂힘으로 저장된다', () => {
  const w = G.Save.newWorld(1);
  assert.strictEqual(G.Usb.on(w), true, '칸이 없는 세계(봇 · 시험)는 꽂힘');
  G.Usb.newGame(w);
  assert.strictEqual(G.Usb.on(w), false);
  const back = G.Save.deserialize(G.Save.serialize(w));
  same(back.usb, { on: false });
  assert.strictEqual(G.Usb.on(back), false);
  assert.strictEqual(G.Usb.plug(back), true);
  assert.strictEqual(G.Usb.plug(back), false, '이미 꽂힘');
  const back2 = G.Save.deserialize(G.Save.serialize(back));
  assert.strictEqual(G.Usb.on(back2), true);
  assert.strictEqual(G.Usb.unplug(back2), true);
  assert.strictEqual(G.Usb.on(back2), false);
});

test('USB: 칸이 없는 옛 저장 · 깨진 값은 꽂힘으로 본다', () => {
  const w = G.Save.newWorld(2);
  const o = JSON.parse(G.Save.serialize(w));
  delete o.usb;
  const back = G.Save.deserialize(JSON.stringify(o));
  same(back.usb, { on: true });
  for (const bad of [null, 1, 'x', [], { on: 'no' }]) same(G.Usb.clean(bad), { on: true });
  same(G.Usb.clean({ on: false }), { on: false });
});

test('붙어 있음 = USB 연결 AND 게임이 돎: 빠지면 ModPal 조작이 막히고 mods가 비고 개발이 멈춘다', () => {
  const w = G.Save.newWorld(3);
  w.wm = { wins: { fantasy: { open: true } }, topZ: 0 };
  assert.strictEqual(G.Clock.attached(w), true);
  G.Usb.newGame(w);
  assert.strictEqual(G.Clock.fanRunning(w), true, '게임은 핸드폰에서 계속 돈다');
  assert.strictEqual(G.Clock.attached(w), false);
  assert.strictEqual(G.MP.blockWhy(w, Date.now()), 'mp.why.noUsb');
  assert.strictEqual(G.Clock.fanMods(w, Date.now()), G.Fan.NO_MODS);
  // 개발 칸이 돌고 있어도 빠져 있으면(로거 없음) 진행이 없다
  w.dev.nodes['spd.clock'] = 1; w.mp2.owned.gameSpeed = true;
  G.Dev.place(w, 'payBypass');
  const k = G.Dev.next(w, 'payBypass').key, p0 = (w.dev.prog && w.dev.prog[k]) || 0;
  G.Clock.step(w, 5000, Date.now());
  assert.strictEqual((w.dev.prog && w.dev.prog[k]) || 0, p0, '빠진 동안 개발 없음');
  G.Usb.plug(w);
  assert.strictEqual(G.Clock.attached(w), true);
  assert.strictEqual(G.MP.blockWhy(w, Date.now()), null);
  G.Clock.step(w, 5000, Date.now());
  assert.ok(((w.dev.prog && w.dev.prog[k]) || 0) > p0 || (w.dev.ready || []).includes('payBypass') || w.mp2.owned.payBypass, '꽂으면 개발이 돈다');
});

test('사양 단계 0~8 → 물리 모양 4가지(작은 LCD · 와이드 LCD · 27″ · 최고 사양)', () => {
  const L = G.Dev.ENV_STAGES.map((_, i) => G.DeskRule.look(i));
  same(L, ['old', 'lcd', 'lcd', 'lcd', 'lcd', 'wide', 'wide', 'wide', 'top']);
  assert.strictEqual(G.DeskRule.LOOK_OF.length, G.Dev.ENV_STAGES.length);
  // 모니터가 바뀌는 단계(Spec.MONITOR)에서만 모양이 바뀐다
  for (let i = 1; i < L.length; i++) assert.strictEqual(L[i] !== L[i - 1], !!G.Spec.MONITOR[i], 'stage ' + i);
  for (const bad of [-1, 99, NaN, undefined, '3']) assert.ok(G.DeskRule.LOOKS.includes(G.DeskRule.look(bad)));
  assert.strictEqual(G.DeskRule.look(99), 'top');
});

test('키보드 축: 멤브레인부터, 소품 · 사양이 늘면 하나씩 열리고 끝에는 10종 모두', () => {
  same(G.DeskRule.SWITCH_OPEN.map(o => o.id), [...G.Keys.SWITCHES], 'G.Keys 순서와 같다');
  for (const o of G.DeskRule.SWITCH_OPEN) if (o.gear) assert.ok(G.Dev.ENV_BY[o.gear] && !G.Dev.ENV_BY[o.gear].big, '작은 소품: ' + o.gear);
  const dev = G.Dev.newState();
  same(G.DeskRule.switchesOpen(dev), ['membrane']);
  let prev = 1;
  for (let steps = 0; steps <= G.Dev.ENV.length; steps++) {
    dev.env = steps; dev.parts = G.Dev.envStageOf(steps);
    const n = G.DeskRule.switchesOpen(dev).length;
    assert.ok(n >= prev, 'never closes');
    prev = n;
  }
  assert.strictEqual(prev, 10);
  // 열린 순서 = 목록 순서(앞의 것이 먼저 열린다)
  dev.env = 0; dev.parts = 0;
  const order = [];
  for (let steps = 0; steps <= G.Dev.ENV.length; steps++) { dev.env = steps; dev.parts = G.Dev.envStageOf(steps); for (const id of G.DeskRule.switchesOpen(dev)) if (!order.includes(id)) order.push(id); }
  same(order, [...G.Keys.SWITCHES]);
  // 안 열린 축을 골라 두었으면 열린 것 중 마지막
  const d0 = G.Dev.newState();
  assert.strictEqual(G.DeskRule.switchNow(d0, 'blue'), 'membrane');
  assert.strictEqual(G.DeskRule.switchNow(d0, 'membrane'), 'membrane');
});

test('키보드 축은 경제에 영향이 없다(고른 축 · 열린 축이 시계 결과를 바꾸지 않는다)', () => {
  const run = sw => { const w = G.Save.newWorld(7, 0); w.settings.keySwitch = sw; for (let i = 0; i < 40; i++) G.Clock.step(w, 1000, i * 1000); return JSON.stringify([w.dev.money, w.fan.cur, w.fan.stage]); };
  assert.strictEqual(run('membrane'), run('typewriter'));
});

test('글자 → 누를 키(대문자 · 기호는 Shift, 한글은 초성 자리, 줄바꿈은 Enter)', () => {
  const k = G.Desk.keyFor;
  same(k('a'), ['a']);
  same(k('Q'), ['q', 'shift']);
  same(k('{'), ['[', 'shift']);
  same(k('\n'), ['enter']);
  same(k('Enter'), ['enter']);
  same(k(' '), [' ']);
  same(k('가'), ['r']);
  same(k('까'), ['r', 'shift']);
  assert.strictEqual(k('€').length, 1);
});

test('개발 코드가 친 글자: 진행 글자 수 a → b 사이(줄바꿈 포함)', () => {
  const doc = G.DevCode.doc('gameSpeed', { step: 1 });
  const all = doc.add.join('\n');
  assert.strictEqual(G.DevCode.typedText(doc, 0, 5), all.slice(0, 5));
  assert.strictEqual(G.DevCode.typedText(doc, 5, 5), '');
  assert.ok(G.DevCode.typedText(doc, 0, doc.total).length <= doc.total);
});

test('새 화면 파일이 index.html · 시험 ORDER에 있고 실존 상표 이름이 없다', () => {
  const ROOT = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const f of ['css/desk.css', 'src/core/desk_rules.js', 'src/desktop/desk.js']) assert.ok(html.includes(f), f);
  const { ORDER } = require('./helpers');
  for (const f of ['src/core/desk_rules.js', 'src/desktop/desk.js']) assert.ok(ORDER.includes(f), f);
  const src = ['css/desk.css', 'src/desktop/desk.js', 'src/core/desk_rules.js'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  for (const brand of [/cherry/i, /logitech/i, /razer/i, /corsair/i, /iphone/i, /samsung/i, /galaxy/i, /windows/i, /macos/i, /android/i, /gateron/i, /topre/i]) assert.ok(!brand.test(src), String(brand));
});
