'use strict';
// 판타지 밸런스 — 짧은 연기 시험만(긴 30일 표는 node tools/fanbot.js로 따로 잰다)
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { loadAll } = require('./helpers');
const { runFanBot, chapterTable } = require(path.join(__dirname, '..', 'tools', 'fanbot.js'));

test('fanbot_smoke', () => {
  const r = runFanBot({ seed: 1, days: 1 });
  assert.equal(r.byDay.length, 1);
  assert.ok(r.reach[2] === 1, '1일째에 1장을 넘긴다');
  const d = r.byDay[0];
  for (const k of ['day', 'chapter', 'stage', 'power', 'heroesAwakened', 'dia', 'flyers']) assert.ok(k in d, k);
  assert.ok(d.chapter >= 2 && d.power > 0);
  assert.equal(chapterTable([r])[0].med, 1);
  assert.throws(() => runFanBot({ seed: 1, days: 1, trainer: true }));   // 트레이너 봇은 아직 없다
});

// 권장 전투력이 승패를 말해 준다: 권장의 1.3배인 진형은 장마다 고른 스테이지를 이긴다
test('fan_power_predicts_outcome', () => {
  const G = loadAll(), Fan = G.Fan, FD = G.FD;
  const teams = [Fan.STARTER, FD.HEROES.filter(h => h.rarity === 'ssr').slice(10, 15).map(h => h.id)];
  const stages = ['1-6', '2-6', '3-36', '4-1', '6-20', '8-40', '11-4', '14-23', '17-40', '20-40'];
  for (const team of teams) for (const st of stages) {
    const fan = Fan.newState(1);
    for (const id of team) { Fan.addCopy(fan, id); fan.heroes[id].tier = 4; }
    fan.team = Fan.bestTeam(fan);
    const rec = FD.stagePower(st);
    let lv = 1;
    while (Fan.teamPower(fan) < rec * 1.3) { lv++; for (const id of team) fan.heroes[id].lv = lv; }
    const bt = G.FB.fromStage(fan, st, 77);
    G.FB.step(bt, 200, Fan.NO_MODS);
    assert.equal(G.FB.over(bt), 'win', team[0] + ' @ ' + st);
  }
  // 시작 진형(1레벨)은 2-6 권장보다 약하다 — 예전엔 권장이 실제 적보다 몇 배 낮아 "이길 듯한데 지는" 스테이지였다
  const f = Fan.newGame(1, 1);
  assert.ok(Fan.teamPower(f) > FD.stagePower('1-1'));
  assert.ok(Fan.teamPower(f) < FD.stagePower('2-6'));
});
