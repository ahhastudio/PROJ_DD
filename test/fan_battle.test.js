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

test('advantage_30: 상성이면 같은 조건 피해가 1.3배', () => {
  assert.equal(FD.advantage('tide', 'cog'), 1);
  const first = defFac => {
    const bt = FB.create([U({ faction: 'tide', stats: { atk: 1000 } })], [U({ faction: defFac, stats: { hp: 1e7, atk: 0, def: 50 } })], 9, {});
    return run(bt, NO, 3).find(e => e.t === 'hit' && e.src === 'a0').dmg;
  };
  const adv = first('cog'), even = first('dune'), wand = first('wanderer');
  assert.ok(even > 0);
  assert.ok(Math.abs(adv / even - 1.3) < 0.01, adv + ' / ' + even);
  assert.equal(wand, even);
});

test('team_bonus: 5 같은 진영이면 공격 +24% · 체력 +30%가 능력치에 반영', () => {
  const five = [0, 1, 2, 3, 4].map(pos => U({ faction: 'frost', pos }));
  const bt = FB.create(five, [U()], 1, {});
  assert.equal(bt.allies[0].base.atk, 124);
  assert.equal(bt.allies[0].maxHp, 1300);
  const mixed = ['frost', 'tide', 'cog', 'dune', 'frost'].map((faction, pos) => U({ faction, pos }));
  const b2 = FB.create(mixed, [U()], 1, {});
  assert.equal(b2.allies[0].base.atk, 105);   // 같은 진영 2명 +5%
  const all4 = ['frost', 'tide', 'cog', 'dune', null].map((faction, pos) => faction && U({ faction, pos })).filter(Boolean);
  assert.equal(FB.create(all4, [U()], 1, {}).allies[0].base.atk, 100);
  // 떠돌이는 아무 진영으로나 친다
  const wild = ['frost', 'frost', 'frost', 'frost', 'wanderer'].map((faction, pos) => U({ faction, pos }));
  assert.equal(FB.create(wild, [U()], 1, {}).allies[4].base.atk, 124);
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

// ── 효과 부품 동작(리뷰 1회차) ──
const kit = s => FD.parseKit(s)[0];
const quiet = (over = {}) => U(Object.assign({ stats: { hp: 1e6, atk: 0 } }, over));

test('fx_control: 기절 · 빙결은 행동을 멈추고 빙결은 에너지도 막는다 · 침묵은 궁극기를 막는다', () => {
  const bt = FB.create([U({ stats: { hp: 1e6, atk: 50 } })], [U({ stats: { hp: 1e6, atk: 50 } })], 1, { autoUlt: true });
  FB.addSt(bt, bt.foes[0], bt.allies[0], 'stun', 0, 5);
  const ev = FB.step(bt, 3, NO);
  assert.ok(!ev.some(e => e.t === 'hit' && e.src === 'a0'), '기절 중 공격 없음');
  assert.ok(ev.some(e => e.t === 'hit' && e.src === 'f0'));
  // 빙결: 맞아도 에너지가 차지 않는다
  const b2 = FB.create([U({ stats: { hp: 1e6, atk: 50 } })], [U({ stats: { hp: 1e6, atk: 50 } })], 1, {});
  FB.addSt(b2, b2.foes[0], b2.allies[0], 'freeze', 0, 5);
  const e2 = FB.step(b2, 3, NO);
  assert.ok(!e2.some(e => e.t === 'hit' && e.src === 'a0'));
  assert.ok(e2.some(e => e.t === 'hit' && e.dst === 'a0'));
  assert.equal(b2.allies[0].energy, 0);
  FB.step(b2, 3, NO);
  assert.ok(b2.allies[0].energy > 0, '풀리면 다시 찬다');
  // 침묵: 에너지가 가득이어도 궁극기를 못 쓴다
  const b3 = FB.create([U({ skills: [ULT] })], [quiet()], 1, { autoUlt: true });
  FB.addSt(b3, b3.foes[0], b3.allies[0], 'silence', 0, 5);
  b3.allies[0].energy = 1000;
  assert.equal(FB.useUlt(b3, 0), false);
  assert.ok(!FB.step(b3, 2, NO).some(e => e.t === 'ult'));
  assert.ok(FB.step(b3, 4, NO).some(e => e.t === 'ult' && e.src === 'a0'), '침묵이 풀리면 쓴다');
});

test('fx_target: 도발은 공격을 끌어오고 끌어오기는 뒷줄을 앞줄로 만든다', () => {
  const allies = [quiet({ pos: 0 }), quiet({ pos: 3 })];
  const bt = FB.create(allies, [U({ stats: { hp: 1e6 } })], 1, {});
  FB.addSt(bt, bt.allies[1], bt.allies[1], 'taunt', 0, 50);
  const hits = run(bt, NO, 5).filter(e => e.t === 'hit' && e.src === 'f0');
  assert.ok(hits.length > 2 && hits.every(h => h.dst === 'a1'));
  // 끌어오기
  const b2 = FB.create([U({ stats: { hp: 1e6 } })], [quiet({ pos: 3 }), quiet({ pos: 2 })], 1, {});
  assert.equal(FB.pick(b2, b2.allies[0], 'row_f').length, 2, '앞줄이 비면 전부');
  const c = FB.create([U()], [quiet({ pos: 0 }), quiet({ pos: 3 })], 1, {});
  assert.deepEqual(FB.pick(c, c.allies[0], 'row_f').map(u => u.key), ['f0']);
  FB.FX.pull(c, c.allies[0], [c.foes[1]], { fx: 'pull', tgt: 'back', dur: 2 });
  assert.deepEqual(FB.pick(c, c.allies[0], 'row_f').map(u => u.key).sort(), ['f0', 'f1']);
  assert.ok(FB._has(c.foes[1], 'stun'));
});

test('fx_status: 정화는 해로운 것만, 해제는 이로운 것 n개 · 처형 기준 · low는 한 번', () => {
  const bt = FB.create([U()], [quiet()], 1, {});
  const a = bt.allies[0], f = bt.foes[0];
  for (const fx of ['burn', 'stun', 'atk_down']) FB.addSt(bt, f, a, fx, 0.1, 5);
  for (const fx of ['atk_up', 'shield', 'dodge']) FB.addSt(bt, a, a, fx, 0.1, 5);
  FB.FX.cleanse(bt, a, [a], { fx: 'cleanse', tgt: 'self' });
  assert.deepEqual(a.st.map(s => s.fx).sort(), ['atk_up', 'dodge', 'shield']);
  FB.FX.dispel(bt, f, [a], { fx: 'dispel', tgt: 'front', n: 2 });
  assert.deepEqual(a.st.map(s => s.fx), ['atk_up']);
  // 처형: 체력 비율이 p 이하일 때만
  f.hp = f.maxHp * 0.5;
  bt.ev = [];
  FB.FX.execute(bt, a, [f], { fx: 'execute', tgt: 'weak', v: 1, p: 0.3 });
  assert.equal(bt.ev.filter(e => e.t === 'hit').length, 0);
  f.hp = f.maxHp * 0.2;
  FB.FX.execute(bt, a, [f], { fx: 'execute', tgt: 'weak', v: 1, p: 0.3 });
  assert.equal(bt.ev.filter(e => e.t === 'hit').length, 1);
  // low: 50% 아래에서 딱 한 번
  const b3 = FB.create([U({ stats: { hp: 1e6, atk: 100 } })], [quiet({ stats: { hp: 10000, atk: 0 }, skills: [Object.assign(kit('!low atk_up@self*0.1/99'), { kind: 'passive' })] })], 1, {});
  run(b3, NO, 80);
  assert.ok(b3.foes[0].hp < 3000, '50% 아래를 한참 지났다');
  assert.equal(b3.foes[0].st.filter(s => s.fx === 'atk_up').length, 1);
});

test('invuln_blocks_dot: 무적(경감 100%)은 지속 피해도 막는다', () => {
  const bt = FB.create([U({ stats: { atk: 1000 } })], [quiet({ pattern: 'invuln' })], 1, {});
  const a = bt.allies[0], f = bt.foes[0];
  FB.FX.burn(bt, a, [f], { fx: 'burn', tgt: 'front', v: 0.5, dur: 5 });
  FB.addSt(bt, f, f, 'guard', 1, 3);
  a.atkCd = 1e9;   // 일반 공격은 멈춰 둔다
  const ev = FB.step(bt, 2.5, NO);
  assert.ok(!ev.some(e => e.t === 'hit' && e.dst === 'f0'), '무적 중 화상 0');
  assert.equal(f.hp, f.maxHp);
  const e2 = FB.step(bt, 2, NO);
  assert.ok(e2.some(e => e.t === 'hit' && e.dst === 'f0' && e.fx === 'burn' && e.dmg > 0), '풀리면 다시 탄다');
});

test('decoy: 다 막으면 진짜 대상은 맞지도 · 에너지도 · 피격 발동도 없고, 광역은 미끼가 막지 않는다', () => {
  const hurt = Object.assign(kit('!hurt energy_up@self*300'), { kind: 'passive' });
  const bt = FB.create([quiet({ skills: [hurt] })], [U({ stats: { atk: 100 } })], 1, {});
  bt.foes[0].atkCd = 1e9;
  FB.FX.decoy(bt, bt.allies[0], [bt.allies[0]], { fx: 'decoy', tgt: 'self', v: 1e6, dur: 50 });
  bt.decoy.a.hp = 1e6;   // quiet의 공격력이 0이라 미끼 체력을 직접 넉넉히
  bt.ev = [];
  FB.FX.dmg(bt, bt.foes[0], [bt.allies[0]], { fx: 'dmg', tgt: 'front', v: 1 });
  assert.ok(bt.ev.some(e => e.t === 'decoy_hit' && e.abs > 0));
  assert.ok(!bt.ev.some(e => e.t === 'hit'), '진짜 대상 hit 없음');
  assert.equal(bt.allies[0].energy, 0, '에너지도 · hurt 발동도 없음');
  assert.equal(bt.allies[0].rec.taken, 0);
  // 광역(foes)은 적이 하나 남아도 미끼를 지나친다
  bt.ev = [];
  FB.FX.dmg(bt, bt.foes[0], [bt.allies[0]], { fx: 'dmg', tgt: 'foes', v: 1 });
  assert.ok(!bt.ev.some(e => e.t === 'decoy_hit'));
  assert.ok(bt.ev.some(e => e.t === 'hit' && e.dst === 'a0' && e.dmg > 0));
  // 미끼가 일부만 막으면 나머지만 진짜 대상에게
  bt.decoy.a.hp = 10;
  bt.ev = [];
  FB.FX.dmg(bt, bt.foes[0], [bt.allies[0]], { fx: 'dmg', tgt: 'front', v: 1 });
  const h = bt.ev.find(e => e.t === 'hit');
  assert.ok(h && h.dmg > 0 && !h.abs);
  assert.equal(bt.decoy.a.hp, 0);
});
