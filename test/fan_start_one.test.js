'use strict';
const test = require('node:test'), assert = require('node:assert');
const { loadAll } = require('./helpers');
const G = loadAll(), Fan = G.Fan, FD = G.FD;
const winRate = (fan, id, n = 10) => {
  let w = 0;
  for (let s = 1; s <= n; s++) {
    const bt = G.FB.fromSetup(fan, fan.team, FD.stageEnemies(id), s * 7919, {});
    for (let t = 0; t < 300 && !G.FB.over(bt); t += 0.1) G.FB.step(bt, 0.1);
    if (G.FB.over(bt) === 'win') w++;
  }
  return w / n;
};

test('새 게임은 영웅 하나(써니)로 시작', () => {
  const fan = Fan.newGame(1, 1);
  assert.strictEqual(Object.keys(fan.heroes).join(), 'sunny');
  assert.strictEqual(fan.team.filter(Boolean).join(), 'sunny');
});
test('1-1은 적 한 마리 — 혼자서도 깬다', () => {
  assert.strictEqual(FD.stageEnemies('1-1').length, 1);
  assert.strictEqual(winRate(Fan.newGame(1, 1), '1-1'), 1);
});
test('첫 클리어마다 동료 합류: 1-1 라시 · 1-2 토비 · 1-3 니나 · 1-5 도라 (진형에 자동)', () => {
  const fan = Fan.newGame(1, 1), got = [];
  for (const id of ['1-1', '1-2', '1-3', '1-4', '1-5']) got.push(id + ':' + (Fan.clearStage(fan, id, 0).joins || []).join('+'));
  assert.strictEqual(got.join(' '), '1-1:rashi 1-2:toby 1-3:nina 1-4: 1-5:dora');
  assert.strictEqual(fan.team.filter(Boolean).length, 5);
  assert.strictEqual(Fan.clearStage(fan, '1-1', 0).joins, undefined);   // 이미 깬 곳은 아무 일 없음
});
test('합류 순서대로면 1-2 ~ 1-6을 모두 깬다', () => {
  const fan = Fan.newGame(1, 1);
  for (const id of ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6']) {
    assert.strictEqual(winRate(fan, id), 1, id + ' 팀 ' + fan.team.filter(Boolean).length + '명');
    Fan.clearStage(fan, id, 0);
  }
});
test('이미 영웅이 있는 옛 저장은 합류로 겹치지 않는다', () => {
  const fan = Fan.newGame(1, 1);
  for (const id of Fan.STARTER) if (!fan.heroes[id]) Fan.addCopy(fan, id);
  const c0 = fan.heroes.rashi.copies;
  Fan.clearStage(fan, '1-1', 0);
  assert.strictEqual(fan.heroes.rashi.copies, c0);
});
