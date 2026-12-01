'use strict';
// 판타지 실시간 결정론 전투 (Task 4): 결정론 · 입력 재현 · 대상 · 상성 · 진영 보너스 · 트레이너 mods · 시간 제한
const test = require('node:test');
const assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const FD = G.FD || {};
const Fan = G.Fan || {};
const FB = G.FB || {};
const NO = Fan.NO_MODS;
const FLAGS = (...on) => ({ mul: () => 1, flag: k => on.includes(k) });
const MODS = (muls, flags = []) => ({ mul: k => (k in muls ? muls[k] : 1), flag: k => flags.includes(k) });

// 시험용 유닛(스킬 없음 · 치명 0)
const U = (over = {}) => Object.assign({
  ref: 'x', faction: 'wanderer', role: 'warrior', type: 'str',
  stats: Object.assign({ hp: 1000, atk: 100, def: 0, spd: 100, crit: 0 }, over.stats || {}),
  skills: [], pos: 0,
}, over, { stats: Object.assign({ hp: 1000, atk: 100, def: 0, spd: 100, crit: 0 }, over.stats || {}) });
const ULT = FD.parseKit ? FD.parseKit('dmg@foes*2')[0] : null;

// 끝날 때까지(또는 sec초) 돌리며 사건을 모은다
const run = (bt, mods = NO, sec = 95) => {
  const ev = [];
  for (let i = 0; i < sec * 10 && !FB.over(bt); i++) ev.push(...FB.step(bt, 0.1, mods));
  return ev;
};
const fanWith = (lv = 30) => {
  const f = Fan.newState(3);
  const ids = FD.HEROES.filter(h => h.rarity === 'ssr').slice(0, 5).map(h => h.id);
  ids.forEach((id, i) => { Fan.addCopy(f, id); f.heroes[id].lv = lv; f.team[i] = id; });
  return f;
};

test('fb_exists', () => {
  for (const k of ['create', 'step', 'useUlt', 'over', 'stats', 'fromStage', 'replay']) assert.equal(typeof FB[k], 'function', k);
  for (const fx of Object.keys(FD.SKILL_FX)) assert.equal(typeof FB.FX[fx], 'function', 'FX.' + fx);
});

test('deterministic: 같은 시드 · 같은 입력이면 사건 목록이 같다', () => {
  const f = fanWith(15);
  const a = run(FB.fromStage(f, '3-20', 11, { autoUlt: true }));
  const b = run(FB.fromStage(f, '3-20', 11, { autoUlt: true }));
  assert.ok(a.length > 20);
  assert.ok(a.some(e => e.t === 'end'));
  assert.ok(a.some(e => e.t === 'ult'), '자동 궁극기가 한 번은 나간다');
  assert.deepEqual(P(a), P(b));
  // 0.1초씩 밟든 한 번에 밟든 같다
  const bt = FB.fromStage(f, '3-20', 11, { autoUlt: true });
  const c = [];
  for (let i = 0; i < 20 && !FB.over(bt); i++) c.push(...FB.step(bt, 5, NO));
  assert.deepEqual(P(c), P(a));
});

test('input_replay: 300틱에 useUlt(0)을 넣은 기록을 다시 돌리면 같은 결과', () => {
  const allies = [U({ ref: 'h', stats: { hp: 1e5, atk: 120 }, skills: [ULT] })];
  const foes = [U({ ref: 'm', stats: { hp: 4000, atk: 30 } }), U({ ref: 'm2', pos: 1, stats: { hp: 4000, atk: 30 } })];
  const mods = FLAGS('ultInstant');
  const bt = FB.create(allies, foes, 5, { autoUlt: false });
  const ev = run(bt, mods, 30);
  assert.equal(bt.tick, 300);
  assert.equal(FB.useUlt(bt, 0), true);
  ev.push(...run(bt, mods, 95));
  assert.deepEqual(P(bt.inputs), [{ tick: 300, a: 0 }]);
  const u = ev.filter(e => e.t === 'ult');
  assert.equal(u.length, 1); assert.equal(u[0].k, 301);
  const again = FB.replay(allies, foes, 5, { autoUlt: false }, bt.inputs, mods);
  assert.deepEqual(P(again), P(ev));
  assert.equal(FB.over(bt), 'win');
  // 입력이 없으면 결과가 다르다
  assert.notDeepEqual(P(FB.replay(allies, foes, 5, { autoUlt: false }, [], mods)), P(ev));
});

test('useUlt: 에너지가 1000일 때만 된다', () => {
  const bt = FB.create([U({ skills: [ULT] })], [U({ stats: { hp: 1e6 } })], 1, { autoUlt: false });
  assert.equal(FB.useUlt(bt, 0), false);
  bt.allies[0].energy = 1000;
  assert.equal(FB.useUlt(bt, 0), true);
  // 궁극기가 없는(잠긴) 영웅은 못 쓴다
  const b2 = FB.create([U()], [U({ stats: { hp: 1e6 } })], 1, {});
  b2.allies[0].energy = 1000;
  assert.equal(FB.useUlt(b2, 0), false);
});

test('front_first: 근접 적은 앞줄을 먼저 노린다', () => {
  const allies = [U({ ref: 'back', pos: 3, stats: { hp: 1e6, atk: 1 } }), U({ ref: 'front', pos: 1, stats: { hp: 1e6, atk: 1 } })];
  const foes = [U({ role: 'warrior', type: 'str', stats: { hp: 1e6 } }), U({ role: 'tank', pos: 1, stats: { hp: 1e6 } })];
  const bt = FB.create(allies, foes, 2, {});
  const hits = run(bt, NO, 10).filter(e => e.t === 'hit' && e.src[0] === 'f');
  assert.ok(hits.length > 5);
  for (const h of hits) assert.equal(h.dst, 'a1');
  // 앞줄이 없으면 뒷줄
  const b2 = FB.create([U({ pos: 4, stats: { hp: 1e6, atk: 1 } })], foes, 2, {});
  assert.ok(run(b2, NO, 5).filter(e => e.t === 'hit' && e.src[0] === 'f').every(h => h.dst === 'a0'));
});

test('advantage_25: 상성이면 같은 조건 피해가 1.25배', () => {
  assert.equal(FD.advantage('tide', 'cog'), 1);
  const first = defFac => {
    const bt = FB.create([U({ faction: 'tide', stats: { atk: 1000 } })], [U({ faction: defFac, stats: { hp: 1e7, atk: 0, def: 50 } })], 9, {});
    return run(bt, NO, 3).find(e => e.t === 'hit' && e.src === 'a0').dmg;
  };
  const adv = first('cog'), even = first('dune'), wand = first('wanderer');
  assert.ok(even > 0);
  assert.ok(Math.abs(adv / even - 1.25) < 0.01, adv + ' / ' + even);
  assert.equal(wand, even);
});

test('team_bonus: 5 같은 진영이면 공격 +20%가 능력치에 반영', () => {
  const five = [0, 1, 2, 3, 4].map(pos => U({ faction: 'frost', pos }));
  const bt = FB.create(five, [U()], 1, {});
  assert.equal(bt.allies[0].base.atk, 120);
  assert.equal(bt.allies[0].maxHp, 1250);
  const mixed = ['frost', 'tide', 'cog', 'dune', 'frost'].map((faction, pos) => U({ faction, pos }));
  const b2 = FB.create(mixed, [U()], 1, {});
  assert.equal(b2.allies[0].base.atk, 100);
  // 떠돌이는 아무 진영으로나 친다
  const wild = ['frost', 'frost', 'frost', 'frost', 'wanderer'].map((faction, pos) => U({ faction, pos }));
  assert.equal(FB.create(wild, [U()], 1, {}).allies[4].base.atk, 120);
});

test('god_mode: 아군이 죽지 않는다', () => {
  const allies = [U({ stats: { hp: 300, atk: 1 } }), U({ pos: 3, stats: { hp: 300, atk: 1 } })];
  const foes = [U({ stats: { hp: 1e6, atk: 500 } }), U({ pos: 2, role: 'mage', stats: { hp: 1e6, atk: 500 } })];
  const bt = FB.create(allies, foes, 4, {});
  const ev = run(bt, FLAGS('godMode'));
  assert.ok(!ev.some(e => e.t === 'die' && e.who[0] === 'a'));
  for (const a of bt.allies) assert.ok(a.hp >= 1 && a.alive);
  assert.equal(FB.over(bt), 'lose');   // 시간 제한
  // 끄면 죽는다
  const b2 = FB.create(allies, foes, 4, {});
  run(b2, NO);
  assert.equal(FB.over(b2), 'lose');
  assert.ok(b2.allies.every(a => !a.alive));
});

test('mods_off_midbattle: 200틱에 mods를 끄면 적 체력이 원래 최대치 기준, 이미 깎인 피해는 유지', () => {
  const allies = [U({ stats: { hp: 200, atk: 300 } }), U({ pos: 2, role: 'mage', stats: { hp: 200, atk: 300 } })];
  const foes = [U({ stats: { hp: 1e6, atk: 400 } }), U({ pos: 3, role: 'ranger', stats: { hp: 1e6, atk: 400 } })];
  const on = MODS({ enemyHp: 0.5 }, ['godMode']);
  const bt = FB.create(allies, foes, 8, { mods: on });
  assert.equal(bt.foes[0].maxHp, 5e5, '만들 때 읽는다');
  run(bt, on, 20);
  assert.equal(bt.tick, 200);
  const st = FB.stats(bt);
  bt.foes.forEach((f, i) => {
    assert.equal(f.maxHp, 5e5);
    assert.ok(st.foes[i].taken > 0);
    assert.ok(Math.abs(f.hp - (5e5 - st.foes[i].taken)) < 1e-6);
  });
  assert.equal(bt.allies[0].hp, 1);   // 무적 중(맞은 쪽은 1에서 멈춘다)
  for (const a of bt.allies) assert.ok(a.alive && a.hp >= 1);
  FB.step(bt, 0.1, NO);
  const st2 = FB.stats(bt);
  bt.foes.forEach((f, i) => {
    assert.equal(f.maxHp, 1e6, '원래 최대치');
    assert.ok(Math.abs(f.hp - (1e6 - st2.foes[i].taken)) < 1e-6, '깎인 피해는 그대로');
  });
  run(bt, NO, 5);
  assert.ok(bt.allies.every(a => !a.alive), '무적도 바로 꺼진다');
  assert.equal(FB.over(bt), 'lose');
});

test('enemyHp: 도중에 낮추면 그 틱부터 줄어든 최대치', () => {
  const bt = FB.create([U({ stats: { hp: 1e6, atk: 10 } })], [U({ stats: { hp: 1000, atk: 0 } })], 1, {});
  run(bt, NO, 2);
  const lost = bt.foes[0].maxHp - bt.foes[0].hp;
  assert.ok(lost > 0);
  FB.step(bt, 0.1, MODS({ enemyHp: 0.5 }));
  assert.equal(bt.foes[0].maxHp, 500);
  assert.ok(bt.foes[0].hp <= 500 - lost);
});

test('ultInstant: 아군 에너지가 늘 1000', () => {
  const bt = FB.create([U({ skills: [ULT] })], [U({ stats: { hp: 1e7 } })], 1, { autoUlt: false });
  FB.step(bt, 0.5, FLAGS('ultInstant'));
  assert.equal(bt.allies[0].energy, 1000);
  assert.ok(bt.foes[0].energy < 1000);
});

test('timeout_lose: 90초를 넘기면 lose', () => {
  const bt = FB.create([U({ stats: { hp: 1e9, atk: 1 } })], [U({ stats: { hp: 1e9, atk: 1 } })], 1, {});
  FB.step(bt, 89.9, NO);
  assert.equal(FB.over(bt), null);
  const ev = FB.step(bt, 0.2, NO);
  assert.equal(FB.over(bt), 'lose');
  assert.ok(ev.some(e => e.t === 'end' && e.result === 'lose'));
  assert.deepEqual(P(FB.step(bt, 1, NO)), [], '끝나면 더 돌지 않는다');
});

test('auto_ult_off: autoUlt:false면 궁극기를 스스로 쓰지 않는다', () => {
  const mk = auto => FB.create([U({ skills: [ULT], stats: { hp: 1e6 } })], [U({ stats: { hp: 1e7 } })], 1, { autoUlt: auto });
  const off = run(mk(false), FLAGS('ultInstant'), 30);
  assert.ok(!off.some(e => e.t === 'ult'));
  const on = run(mk(true), FLAGS('ultInstant'), 30);
  assert.ok(on.some(e => e.t === 'ult' && e.src === 'a0'));
});

test('stats: 영웅별 피해 · 치유 · 받은 피해', () => {
  const f = fanWith(40);
  const bt = FB.fromStage(f, '3-20', 3, { autoUlt: true });
  const ev = run(bt);
  const st = FB.stats(bt);
  assert.equal(st.allies.length, 5);
  for (const k of ['ref', 'dmg', 'heal', 'taken']) assert.ok(k in st.allies[0], k);
  const sum = src => ev.filter(e => e.t === 'hit' && e.src === src).reduce((s, e) => s + e.dmg, 0);
  assert.ok(Math.abs(st.allies[0].dmg - sum('a0')) < 1e-6);
  assert.ok(st.allies.some(a => a.dmg > 0));
});

test('fromStage: 진형 · 잠긴 스킬 제외 · 스테이지 적', () => {
  const f = fanWith(1);
  const bt = FB.fromStage(f, '1-1', 1, {});
  assert.equal(bt.allies.length, 5);
  assert.equal(bt.allies[0].ref, f.team[0]);
  assert.equal(bt.allies[0].skills.length, 1, '1레벨은 궁극기만');
  const en = FD.stageEnemies('1-1');
  assert.equal(bt.foes.length, en.length);
  assert.equal(bt.foes[0].ref, en[0].mon);
  assert.equal(bt.foes[0].maxHp, FD.monsterStats(en[0].mon, en[0].lv, en[0].tier).hp);
  // 빈 칸은 건너뛴다
  f.team[2] = null;
  assert.equal(FB.fromStage(f, '1-1', 1, {}).allies.length, 4);
  // 센 진형은 1-1을 이긴다, 보스 스테이지도 돈다
  assert.equal(FB.over((b => (run(b), b))(FB.fromStage(fanWith(40), '1-1', 1, { autoUlt: true }))), 'win');
  const boss = FB.fromStage(fanWith(60), '1-12', 1, { autoUlt: true });
  run(boss);
  assert.ok(FB.over(boss));
});

test('every fx runs without throwing', () => {
  for (const fx of Object.keys(FD.SKILL_FX)) {
    const sk = FD.parseKit(fx + '@front*1/2#2%0.5 | ' + fx + '@allies*1/2#2%0.5')[0];
    const bt = FB.create([U({ skills: [sk], stats: { hp: 1e5 } }), U({ pos: 2, stats: { hp: 1e5 } })],
      [U({ stats: { hp: 1e5 } }), U({ pos: 3, stats: { hp: 1e5 } })], 1, { autoUlt: true });
    assert.doesNotThrow(() => run(bt, FLAGS('ultInstant'), 5), fx);
  }
});
