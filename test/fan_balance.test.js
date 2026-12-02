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

// 2단계 수입원을 봇이 이틀 동안 예외 없이 쓴다: 출석 · 우편 · 의뢰 · 상점 · 첨탑 · 임무 상자 · 업적 · 유대
test('fanbot_smoke_stage2', () => {
  const r = runFanBot({ seed: 2, days: 2 });
  assert.equal(r.byDay.length, 2);
  const d = r.byDay[1];
  for (const k of ['supply', 'checkin', 'dayChest', 'weekChest', 'spire', 'ach', 'notice', 'quest']) assert.ok(d.diaIn[k] > 0, 'dia from ' + k);
  assert.ok(d.diaOut.shop > 0, '상점에서 산다');
  assert.ok(d.spire.main >= 10, '첨탑을 오른다: ' + d.spire.main);
  assert.ok(d.quests >= 2, '의뢰를 끝낸다');
  assert.ok(d.bond >= 1, '유대 칸을 채운다');
  assert.ok(d.dia >= 0 && Number.isFinite(d.dia));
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
  // 반대쪽: 권장의 0.6배 아래인 r/sr 진형(시작 진형)은 진다. (봇 표본: 0.6배에서 4진형 963판 중 13승, 0.5배 0승)
  // 알려진 예외: 스킬이 좋은 ssr 진형은 권장을 넉넉히 잡은 탓에 0.6~0.8배로도 이기는 일이 있다 —
  // 전투력 식이 진영 보너스 · 스킬 레벨을 세지 않기 때문(권장은 약한 r/sr 진형 기준으로 맞췄다).
  for (const st of ['2-6', '4-1', '6-20', '8-40', '11-4', '14-23', '17-40', '20-40']) {
    const fan = Fan.newState(1);
    for (const id of Fan.STARTER) { Fan.addCopy(fan, id); fan.heroes[id].tier = 0; }
    fan.team = Fan.bestTeam(fan);
    const rec = FD.stagePower(st);
    let lv = 1;
    while (Fan.teamPower(fan) < rec * 0.6) { lv++; for (const id of Fan.STARTER) fan.heroes[id].lv = lv; }
    for (const id of Fan.STARTER) fan.heroes[id].lv = Math.max(1, lv - 1);
    assert.ok(Fan.teamPower(fan) < rec * 0.6, st);
    const bt = G.FB.fromStage(fan, st, 77);
    G.FB.step(bt, 200, Fan.NO_MODS);
    assert.equal(G.FB.over(bt), 'lose', 'starter @ ' + st);
  }
  // 시작 진형(1레벨)은 2-6 권장보다 약하다 — 예전엔 권장이 실제 적보다 몇 배 낮아 "이길 듯한데 지는" 스테이지였다
  const f = Fan.newGame(1, 1);
  assert.ok(Fan.teamPower(f) > FD.stagePower('1-1'));
  assert.ok(Fan.teamPower(f) < FD.stagePower('2-6'));
});

// 3단계 모드를 봇이 사흘 동안 예외 없이 쓴다: 탐사 · 시험 · 사냥 · 결투 · 부적 · 동반수 · 수첩(시험 다이아는 출처 'puzzle')
test('fanbot_smoke_stage3', () => {
  const r = runFanBot({ seed: 1, days: 3 });
  const s = r.byDay[2].s3;
  assert.ok(s.delveFights > 0, '탐사 전투');
  assert.ok(s.puzzles > 0 && r.byDay[2].diaIn.puzzle === s.puzzles * 50, '시험 첫 클리어 다이아');
  assert.ok(s.duel[1] === 15, '결투 하루 5번: ' + s.duel[1]);
  assert.ok(s.huntTier.length === 2 && s.huntTier.every(t => t >= 1 && t < 10), '사냥 단계(최고 단계에 바로 닿지 않는다): ' + s.huntTier);
  assert.ok(s.charms > 0 && s.charmLv.length > 0, '부적을 낀다');
  assert.ok(s.famLv > 1, '동반수 먹이');
  assert.ok(s.journalXp > 0);
  // 3단계를 끄면 3단계 기록이 비어 있다
  const z = runFanBot({ seed: 1, days: 1, noStage3: true }).byDay[0].s3;
  assert.equal(z.delveFights + z.puzzles + z.duel[1], 0);
});
