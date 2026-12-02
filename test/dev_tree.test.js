'use strict';
// 노드 트리(Task 8 → v2 53개): 데이터 · 사기 · 배율 가족
const test = require('node:test'), assert = require('node:assert');
const { loadAll, P } = require('./helpers');
const G = loadAll();
const Dev = G.Dev;
const NOW = new Date(2026, 11, 2, 12).getTime();
const world = () => { const w = G.Save.newWorld(3, NOW); w.dev = Dev.newState(); return w; };
const STATES = ['max', 'owned', 'buyable', 'poor', 'locked'];
const condOk = c => c == null || ['firstCrash', 'firstPatch', 'ending', 'soon'].includes(c) ||
  (/^act:/.test(c) && c.slice(4) in G.Fan.UNLOCK) || /^stage:[1-5]$/.test(c);
const refs = list => (list || []).map(r => (typeof r === 'string' ? { id: r, lv: 1 } : r));

test('tree_all_reachable_no_hidden', () => {
  assert.strictEqual(Dev.NODES.length, 53);
  const ids = Dev.NODES.map(n => n.id), cells = {};
  assert.strictEqual(new Set(ids).size, ids.length, 'unique ids');
  const per = {};
  for (const n of Dev.NODES) {
    per[n.br] = (per[n.br] || 0) + 1;
    assert.ok('CSAQPU'.includes(n.br) && n.br.length === 1, n.id + ' br');
    assert.ok(Number.isInteger(n.x) && n.x >= 0 && n.x <= 24 && Number.isInteger(n.y) && n.y >= 0 && n.y <= 14, n.id + ' xy');
    const cell = n.x + ',' + n.y;
    assert.ok(!cells[cell], n.id + ' shares cell with ' + cells[cell]);
    cells[cell] = n.id;
    assert.ok(Number.isInteger(n.tier) && n.tier >= 0 && n.tier <= 7, n.id + ' tier');
    assert.ok(Number.isInteger(n.max) && n.max >= 1, n.id + ' max');
    assert.ok(condOk(n.cond), n.id + ' cond ' + n.cond);
    if ('later' in n) { assert.strictEqual(n.cond, 'soon', n.id + ' later only on soon'); assert.ok(condOk(n.later) && n.later !== 'soon', n.id + ' later'); }
    const all = refs(n.pre).concat(...Object.values(n.lvPre || {}).map(refs));
    for (const r of all) assert.ok(r.feat ? G.Dev.PROJ[r.feat] : Dev.NODE[r.id], n.id + ' ref ' + JSON.stringify(r));
    for (const k of Object.keys(n.lvPre || {})) assert.ok(+k >= 2 && +k <= n.max, n.id + ' lvPre ' + k);
    assert.ok(Array.isArray(n.eff) && n.eff.length > 0, n.id + ' eff');
    for (const e of n.eff) assert.ok(e.flag ? Dev.FAMS[e.flag] === 'flag' : Dev.FAMS[e.fam] && Dev.FAMS[e.fam] !== 'flag', n.id + ' fam ' + JSON.stringify(e));
    for (const lang of ['ko', 'en', 'zh']) for (const k of ['dev.n.' + n.id, 'dev.n.' + n.id + '.d']) assert.ok(G.LANG[lang][k], lang + ' ' + k);
    for (const k of ['dev.n.' + n.id, 'dev.n.' + n.id + '.d']) assert.strictEqual(G.LANG.zh[k], G.LANG.en[k], 'zh=en ' + k);
  }
  assert.deepStrictEqual(Object.assign({}, per), { C: 2, S: 4, A: 13, Q: 10, P: 9, U: 15 });
  // 새 세계: 모든 노드가 상태를 갖고, 잠긴 노드는 까닭 글이 있다
  const w = world();
  for (const n of Dev.NODES) {
    const v = Dev.nodeView(w, n.id);
    assert.ok(STATES.includes(v.state), n.id + ' state ' + v.state);
    assert.ok(v.cost >= 0 && isFinite(v.cost), n.id + ' cost');
    if (v.state === 'locked') {
      assert.ok(v.why && v.why.key, n.id + ' why');
      for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang][v.why.key], lang + ' ' + v.why.key);
    }
  }
  for (const c of ['pre', 'feat', 'soon', 'firstCrash', 'firstPatch', 'ending', 'stage'])
    for (const lang of ['ko', 'en', 'zh']) assert.ok(G.LANG[lang]['dev.cond.' + c], lang + ' dev.cond.' + c);
  assert.strictEqual(Dev.nodeView(w, 'core.laptop').state, 'max');
  // 조건이 모두 참(soon 포함)인 가상 세계: 돈 무한 · 되풀이 사면 모두 끝 레벨(순환 · 고아 없음)
  const orig = Dev.condMet;
  Dev.condMet = () => true;
  try {
    const v = world();
    v.dev.money = 1e300;   // 사실상 무한(num()은 Infinity를 0으로 본다)
    G.MP.unlock(v.mp2, 'gameSpeed', 'dev');
    for (let round = 0; round < 500; round++) {
      let any = false;
      for (const n of Dev.NODES) if (Dev.buy(v, n.id).ok) any = true;
      if (!any) break;
    }
    for (const n of Dev.NODES) assert.strictEqual(Dev.nodeView(v, n.id).state, 'max', n.id + ' reaches max');
  } finally { Dev.condMet = orig; }
  // soon(Phase 2가 지운다): Task 14가 마지막 us.cm · us.meme까지 열었다 — 남은 soon 노드 없음
  const soon = Dev.NODES.filter(n => n.cond === 'soon').map(n => n.id);
  assert.strictEqual(soon.length, 0, soon.join());
  assert.strictEqual(Dev.nodeView(w, 'us.cm').why.key, 'dev.cond.pre');
});

test('tree_first_click_speed', () => {
  const w = world();
  assert.strictEqual(Dev.card(w, 'gameSpeed').state, 'gated');
  const v = Dev.nodeView(w, 'spd.clock');
  assert.strictEqual(v.state, 'buyable');
  assert.strictEqual(v.cost, 0);
  assert.strictEqual(w.dev.money, 0);
  const r = Dev.buy(w, 'spd.clock');
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(P(r.ev), { type: 'devBuy', id: 'spd.clock', lv: 1 });
  assert.strictEqual(w.dev.nodes['spd.clock'], 1);
  assert.strictEqual(Dev.card(w, 'gameSpeed').state, 'open');
  // 첫 노드는 가운데 노드 바로 위
  const c = Dev.NODE['core.laptop'], s = Dev.NODE['spd.clock'];
  assert.strictEqual(s.x, c.x); assert.strictEqual(s.y, c.y - 1);
});

test('tree_leveled_mostly', () => {
  const one = Dev.NODES.filter(n => n.max === 1);
  assert.ok(one.length * 3 <= Dev.NODES.length, 'single-buy ' + one.length);
  for (const n of one) assert.ok(n.cap || n.eff.some(e => e.flag || e.fam === 'slots'), n.id + ' single-buy opens something');
  // 레벨 노드: 레벨마다 눈에 보이는 변화(+3% 같은 작은 값 없음)
  for (const n of Dev.NODES) if (n.max > 1) for (const e of n.eff) if (e.fam && typeof e.add === 'number' && Dev.FAMS[e.fam] !== 'add')
    assert.ok(Math.abs(e.add) >= 0.1, n.id + ' step too small');
});

test('tree_family_add_then_multiply', () => {
  const w = world(), d = w.dev;
  assert.strictEqual(Dev.fam(d, 'dev.speed'), 1);
  d.nodes['ana.postit'] = 2;
  assert.ok(Math.abs(Dev.fam(d, 'dev.speed') - 1.4) < 1e-9);
  d.nodes['ana.logbuf'] = 2;
  assert.ok(Math.abs(Dev.fam(d, 'dev.speed') - 1.6) < 1e-9, '같은 가족은 더한다');
  assert.strictEqual(Dev.fam(d, 'intern'), false);
  d.nodes['ana.intern'] = 1;
  assert.strictEqual(Dev.fam(d, 'intern'), true);
  // cut: 1 − Σ, 바닥 0.1
  d.nodes['pt.diff'] = 3; d.nodes['pt.tracer'] = 3;
  assert.ok(Math.abs(Dev.fam(d, 'need.fix') - 0.4) < 1e-9);
  assert.strictEqual(Dev.famCombine('cut', 1.2), 0.1);
  assert.strictEqual(Dev.famCombine('mul', 1.2), 2.2);
  assert.strictEqual(Dev.famCombine('add', 1.2), 1.2);
  // add 목록(레벨마다 다른 증가): 다중 실행기 칸 2 · 4 · 8
  assert.strictEqual(Dev.fam(d, 'slots'), 0);
  d.nodes['ana.multi'] = 2; assert.strictEqual(1 + Dev.fam(d, 'slots'), 4);
  d.nodes['ana.multi'] = 3; assert.strictEqual(1 + Dev.fam(d, 'slots'), 8);
  // 가족끼리는 곱한다: 사용자 목표 = Σ × users.mul × users.top
  d.nodes['us.button'] = 1; d.nodes['us.thatapp'] = 1;
  assert.ok(Math.abs(Dev.fam(d, 'users.mul') - 1.3) < 1e-9);
  assert.strictEqual(Dev.fam(d, 'users.top'), 2);
  // 모르는 키
  assert.strictEqual(Dev.fam(d, 'logger'), false);
  d.nodes['ana.logger'] = 1;
  assert.strictEqual(Dev.fam(d, 'logger'), true);
});

test('tree_buy_rules', () => {
  const w = world();
  w.dev.money = 10;
  const v = Dev.nodeView(w, 'us.ramen');
  assert.strictEqual(v.state, 'poor');
  const C1 = Dev.CFG.nodeCost[1];
  assert.strictEqual(v.cost, C1);
  const r = Dev.buy(w, 'us.ramen');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(w.dev.money, 10);
  assert.strictEqual(w.dev.nodes['us.ramen'], undefined);
  w.dev.money = C1 + 40;
  assert.strictEqual(Dev.buy(w, 'us.ramen').ok, true);
  assert.strictEqual(w.dev.money, 40);
  assert.strictEqual(w.dev.nodes['us.ramen'], 1);
  assert.strictEqual(Dev.cost(w.dev, 'us.ramen'), C1 * 1.15);
  assert.strictEqual(Dev.nodeView(w, 'us.ramen').state, 'owned', 'has levels, next too dear');
  // 끝 레벨
  w.dev.nodes['ana.logger'] = 1;
  w.dev.money = 1e9;
  assert.strictEqual(Dev.nodeView(w, 'ana.logger').state, 'max');
  const before = JSON.stringify(w.dev);
  assert.strictEqual(Dev.buy(w, 'ana.logger').ok, false);
  assert.strictEqual(JSON.stringify(w.dev), before);
  // 선행 노드 미달
  const pv = Dev.nodeView(w, 'ana.logbuf');
  assert.strictEqual(pv.state, 'buyable', 'logger owned');
  const qv = Dev.nodeView(w, 'us.vault');
  assert.strictEqual(qv.state, 'buyable', 'ramen owned');
  const hv = Dev.nodeView(w, 'us.hype');
  assert.strictEqual(hv.state, 'locked');
  assert.strictEqual(hv.why.key, 'dev.cond.pre');
  assert.strictEqual(hv.why.vars.name, G.t('dev.n.us.button'));
  // lvPre 미달: spd.clock Lv3에는 us.button이 필요
  w.dev.nodes['spd.clock'] = 2;
  G.MP.unlock(w.mp2, 'gameSpeed', 'dev');
  const sv = Dev.nodeView(w, 'spd.clock');
  assert.strictEqual(sv.state, 'locked');
  assert.strictEqual(sv.lv, 2);
  assert.strictEqual(sv.why.key, 'dev.cond.pre');
  assert.strictEqual(sv.why.vars.name, G.t('dev.n.us.button'));
  assert.ok(G.t(sv.why.key, sv.why.vars).includes(G.t('dev.n.us.button')));
  const m = w.dev.money;
  assert.strictEqual(Dev.buy(w, 'spd.clock').ok, false);
  assert.strictEqual(w.dev.nodes['spd.clock'], 2);
  assert.strictEqual(w.dev.money, m);
  w.dev.nodes['us.button'] = 1;
  assert.strictEqual(Dev.nodeView(w, 'spd.clock').state, 'buyable');
  // lvPre 기능: spd.clock Lv2에는 gameSpeed 배포가 필요
  const w2 = world(); w2.dev.nodes['spd.clock'] = 1; w2.dev.money = 1e9;
  const fv = Dev.nodeView(w2, 'spd.clock');
  assert.strictEqual(fv.state, 'locked');
  assert.strictEqual(fv.why.key, 'dev.cond.feat');
  // 조건: ending · act
  assert.strictEqual(Dev.nodeView(w2, 'core.nextgame').why.key, 'dev.cond.ending');
  assert.strictEqual(Dev.condMet(w2, 'act:duel'), false);
  w2.fan.unlocked.duel = true;
  assert.strictEqual(Dev.condMet(w2, 'act:duel'), true);
  assert.strictEqual(Dev.condMet(w2, 'soon'), false);
  assert.strictEqual(Dev.condMet(w2, 'firstCrash'), false);
  w2.dev.flags.firstCrash = true;
  assert.strictEqual(Dev.condMet(w2, 'firstCrash'), true);
  assert.strictEqual(Dev.buy(w2, 'nope').ok, false);
});

test('tree_cost_levels', () => {
  const w = world(), d = w.dev;
  assert.strictEqual(Dev.knowhowMul(d), 1);
  // T0 노드는 첫 레벨만 공짜, 그 뒤는 T1 값부터
  assert.strictEqual(Dev.cost(d, 'ana.postit'), 0);
  d.nodes['ana.postit'] = 1;
  const C = Dev.CFG.nodeCost;
  assert.strictEqual(Dev.cost(d, 'ana.postit'), C[1] * 1.15);
  // lvPre가 있는 레벨은 그 선행 노드의 단계 값
  d.nodes['spd.clock'] = 4;   // Lv5 → pt.diff (T2)
  assert.ok(Math.abs(Dev.cost(d, 'spd.clock') - C[2] * Math.pow(1.15, 4)) < 1e-6);
  assert.strictEqual(Dev.cost(d, 'ana.logger'), C[1]);
});

test('tree_preview_now_after', () => {
  const w = world();
  const v = Dev.nodeView(w, 'us.ramen');
  assert.deepStrictEqual(P(v.prev), [{ fam: 'price', now: 1, after: 1.25 }]);
  const lg = P(Dev.nodeView(w, 'ana.logger').prev);
  assert.deepStrictEqual(lg, [{ fam: 'logger', now: false, after: true }]);
  w.dev.nodes['ana.logger'] = 1;
  assert.deepStrictEqual(Dev.nodeView(w, 'ana.logger').prev.length, 0);
});

test('tree_consumers_wired', () => {
  // need.new · need.step → Dev.next
  const w = world();
  const N1 = Dev.CFG.need[1], N0 = Dev.CFG.need[0], ST = Dev.CFG.needStep, PR = Dev.CFG.price0;
  w.dev.nodes['spd.clock'] = 1;
  assert.strictEqual(Dev.next(w, 'gold').need, N1);
  w.dev.nodes['ana.pattern'] = 3;
  assert.strictEqual(Dev.next(w, 'gold').need, Math.round(N1 * 0.7));
  G.MP.unlock(w.mp2, 'gold', 'dev'); w.mp2.caps.gold = 0;
  assert.strictEqual(Dev.next(w, 'gold').need, Math.round(N1 * ST));
  w.dev.nodes['ana.dict'] = 2;
  assert.strictEqual(Dev.next(w, 'gold').need, Math.round(Math.round(N1 * ST) * 0.7));
  // queue 가족 → 대기열
  w.dev.nodes['ana.queue'] = 1;
  assert.strictEqual(Dev.enqueue(w, 'xp').ok, true);
  // price.pro: 별점 4 미만이면 절반
  const p = world();
  p.dev.users = 100;
  p.dev.nodes['us.proplus'] = 2;   // price.pro 2
  p.dev.rating = 4.2;
  assert.ok(Math.abs(Dev.income(p) - 100 * PR * 2) < 1e-9);
  p.dev.rating = 3.9;
  assert.ok(Math.abs(Dev.income(p) - 100 * PR * 1.5) < 1e-9);
  // us.lifetime: 새 사용자마다 일시금(최고 기록을 넘은 사용자만)
  const l = world();
  G.MP.unlock(l.mp2, 'gold', 'dev');
  l.dev.nodes['us.lifetime'] = 1;
  Dev.econTick(l, 10);
  const u = l.dev.users, lump = u * Dev.unitPrice(l) * Dev.fam(l.dev, 'users.lump');
  assert.ok(lump > 0);
  assert.ok(Math.abs(l.dev.money - (lump + Dev.income(l) * 10)) < 1e-6, 'money ' + l.dev.money);
  l.dev.users = 0; const m0 = l.dev.money;
  Dev.econTick(l, 1);
  assert.ok(Math.abs(l.dev.money - m0 - Dev.income(l) * 1) < 1e-9, 'regained users pay no lump');
  // us.howto · us.vote: 배포 때 사용자가 한꺼번에
  const h = world();
  h.dev.nodes['spd.clock'] = 1;
  h.dev.nodes['us.howto'] = 3;
  h.dev.nodes['ana.deploy'] = 1;   // 자동 배포: 완성 = 배포
  Dev.assign(h, 0, 'gameSpeed');
  h.dev.prog['gameSpeed:1'] = N0 - 0.5;
  const ev = Dev.tick(h, 1, NOW, true);
  assert.ok(ev.some(e => e.type === 'devDone'));
  assert.ok(h.dev.users > 0.9 * Dev.usersTarget(h) * 0.99, 'burst users ' + h.dev.users);
  const n = world();
  n.dev.nodes['spd.clock'] = 1;
  n.dev.nodes['ana.deploy'] = 1;
  Dev.assign(n, 0, 'gameSpeed');
  n.dev.prog['gameSpeed:1'] = N0 - 0.5;
  Dev.tick(n, 1, NOW, true);
  assert.ok(n.dev.users < h.dev.users * 0.5, 'no burst without howto');
  const vv = world();
  vv.dev.nodes['us.vote'] = 1;
  vv.dev.nodes['spd.clock'] = 1;
  vv.dev.nodes['ana.deploy'] = 1;
  Dev.assign(vv, 0, 'gameSpeed');
  vv.dev.prog['gameSpeed:1'] = N0 - 0.5;
  const ev2 = Dev.tick(vv, 1, NOW, true);
  assert.ok(ev2.some(e => e.type === 'devDone'));
  assert.ok(!ev2.some(e => e.type === 'devVote'), 'gameSpeed is not the most requested');
  // 남은 카드 중 사용자 가중이 가장 큰 기능(godMode 등 3)을 배포하면 보너스
  const vw = world();
  vw.dev.nodes['us.vote'] = 1;
  const top = Object.keys(Dev.PROJ).reduce((a, b) => (Dev.PROJ[b].users > Dev.PROJ[a].users ? b : a));
  const evs = Dev.onShip(vw, top, 1);
  assert.ok(evs.some(e => e.type === 'devVote' && e.id === top));
  assert.ok(vw.dev.users > 0);
});

test('tree_stats_line', () => {
  const w = world();
  w.dev.nodes['ana.postit'] = 2;
  w.dev.users = 100;
  w.dev.nodes['spd.clock'] = 1;
  Dev.assign(w, 0, 'gold');
  const s = Dev.statsLine(w);
  assert.ok(Math.abs(s.dev.speed - 1.4 * Dev.CFG.devRate) < 1e-9);
  assert.strictEqual(s.dev.slots, 1);
  assert.strictEqual(s.dev.focus, 1);
  assert.ok(Math.abs(s.dev.total - Dev.slotRate(w, 0, 'gold')) < 1e-9);
  for (const k of ['speed', 'focus', 'slots', 'total']) assert.ok(isFinite(s.dev[k]), k);
  assert.ok(Math.abs(s.money.total - 100 * Dev.CFG.price0) < 1e-9);
  assert.strictEqual(s.money.users, 100);
  assert.ok(Math.abs(s.money.price - Dev.CFG.price0) < 1e-12);
  // 깨진 상태에서도 던지지 않는다
  assert.doesNotThrow(() => Dev.statsLine({ dev: { nodes: 5, slots: 'x' } }));
  assert.doesNotThrow(() => Dev.statsLine({}));
});
