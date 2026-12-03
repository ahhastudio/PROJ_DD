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
