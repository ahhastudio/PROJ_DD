'use strict';
// 노드 트리(Task 8 → v2 53개 → 2026-12-03 작은 노드 · 깊은 레벨 약 100개): 데이터 · 사기 · 배율 가족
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
// 작은 노드를 붙이기 전(2026-12-03) 노드 53개와 그 max — 옛 저장이 들고 있을 수 있는 레벨
const ORIG = { 'core.laptop': 1, 'core.nextgame': 1, 'spd.clock': 7, 'spd.smooth': 3, 'spd.auto': 1, 'spd.stable': 3,
  'ana.postit': 5, 'ana.logger': 1, 'ana.logbuf': 5, 'ana.queue': 3, 'ana.pattern': 3, 'ana.dict': 3, 'ana.reuse': 3, 'ana.stuck': 3, 'ana.focus': 3,
  'ana.deploy': 1, 'ana.multi': 3, 'ana.intern': 1, 'ana.night': 3, 'ana.tap': 2, 'ana.tapsec': 3,
  'qa.trycatch': 3, 'qa.restart': 2, 'qa.throttle': 1, 'qa.testbot': 3, 'qa.stab': 3, 'qa.buffer': 2, 'qa.beta': 1, 'qa.changelog': 3, 'qa.replies': 2, 'qa.feature': 1,
  'pt.diff': 3, 'pt.tracer': 3, 'pt.scan': 3, 'pt.notice': 1, 'pt.hotfix': 2, 'pt.repairfirst': 1, 'pt.autofix': 3, 'pt.skipupdate': 2, 'pt.ahead': 1,
  'us.button': 3, 'us.ramen': 5, 'us.vault': 5, 'us.hype': 3, 'us.vote': 1, 'us.howto': 3, 'us.lang1': 2, 'us.pro': 3, 'us.mirror': 3, 'us.cm': 1,
  'us.lifetime': 3, 'us.proplus': 2, 'us.lang2': 2, 'us.meme': 1, 'us.thatapp': 1 };
// 그때의 가족별 전체 효과(Σ max × add, 숫자 add만) — 쪼갠 뒤에도 가족마다 ±10%
const FAM_TOTAL = { 'spd.open': 7, 'spd.risk': 0.45, 'spd.halt': 0.75, 'dev.speed': 1.5, queue: 3, 'need.new': 0.3, 'need.step': 0.45, 'need.reuse': 0.6,
  'dev.high': 0.9, 'dev.focus': 1.5, 'dev.offH': 3, 'gauge.rate': 0.6, 'halt.ms': -40000, 'rating.hit': 0.6, 'gauge.lump': 0.5, 'rating.rec': 1.5,
  'event.hit': 0.5, 'gauge.decay': 1, 'need.fix': 0.6, 'patch.break': 0.3, 'patch.loss': 0.5, 'fix.idle': 3, 'patch.rating': 0.5, 'users.mul': 0.9,
  price: 2.75, 'offline.h': 2.5, 'users.grow': 1.5, 'users.burst': 0.9, 'users.cap': 6, 'users.lump': 90, 'price.pro': 1, 'users.top': 1,
  'tap.mul': 2, 'tap.ms': 3000 };   // 두드리기 가속 노드(2026-12-04 polish): 받침대 + 연습 키캡 = +2(×4), 메트로놈 = +3초
const famsOf = n => n.eff.map(e => e.flag || e.fam).sort().join(',');

test('tree_all_reachable_no_hidden', () => {
  assert.ok(Dev.NODES.length >= 95 && Dev.NODES.length <= 115, 'nodes ' + Dev.NODES.length);
  const ids = Dev.NODES.map(n => n.id), cells = {};
  assert.strictEqual(new Set(ids).size, ids.length, 'unique ids');
  const per = {};
  for (const n of Dev.NODES) {
    per[n.br] = (per[n.br] || 0) + 1;
    assert.ok('CSAQPU'.includes(n.br) && n.br.length === 1, n.id + ' br');
    assert.ok(Number.isInteger(n.x) && n.x >= 0 && n.x <= 36 && Number.isInteger(n.y) && n.y >= 0 && n.y <= 28, n.id + ' xy');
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
  // 옛 53개 + 작은 노드(S 4 · A 11 · Q 10 · P 7 · U 15) + 두드리기 가속(큰 2 · 작은 1)
  assert.deepStrictEqual(Object.assign({}, per), { C: 2, S: 4 + 4, A: 15 + 12, Q: 10 + 10, P: 9 + 7, U: 15 + 15 });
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
  // 레벨 노드: 레벨마다 눈에 보이는 변화(+3% 같은 작은 값 없음). 작은 노드 · 깊은 레벨로 효과를 쪼갠 뒤 바닥은 +5%
  for (const n of Dev.NODES) if (n.max > 1) for (const e of n.eff) if (e.fam && Dev.FAMS[e.fam] !== 'add')
    for (const a of [].concat(e.add)) assert.ok(Math.abs(a) >= 0.05 - 1e-9, n.id + ' step too small');
});

test('tree_family_add_then_multiply', () => {
  const w = world(), d = w.dev;
  assert.strictEqual(Dev.fam(d, 'dev.speed'), 1);
  d.nodes['ana.postit'] = 2;   // 깊은 레벨: 앞 레벨은 옛 값(+20%씩)
  assert.ok(Math.abs(Dev.fam(d, 'dev.speed') - 1.4) < 1e-9);
  d.nodes['ana.logbuf'] = 2;
  assert.ok(Math.abs(Dev.fam(d, 'dev.speed') - 1.5) < 1e-9, '같은 가족은 더한다');
  d.nodes['ana.ssd'] = 1;
  assert.ok(Math.abs(Dev.fam(d, 'dev.speed') - 1.55) < 1e-9, '작은 노드도 같은 가족');
  assert.strictEqual(Dev.fam(d, 'intern'), false);
  d.nodes['ana.intern'] = 1;
  assert.strictEqual(Dev.fam(d, 'intern'), true);
  // cut: 1 − Σ, 바닥 0.1
  d.nodes['pt.diff'] = 3; d.nodes['pt.tracer'] = 3; d.nodes['pt.archive'] = 3;   // 큰 노드 + 작은 노드 = 옛 큰 노드 전체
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
  const C1 = Math.round(Dev.CFG.nodeCost[1] * Dev.CFG.nodeInf[Dev.nodeEra('us.ramen')]);   // 뻥튀기 경제: 시대 배율(2026-12-04)
  assert.strictEqual(v.cost, C1);
  const r = Dev.buy(w, 'us.ramen');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(w.dev.money, 10);
  assert.strictEqual(w.dev.nodes['us.ramen'], undefined);
  w.dev.money = C1 + 40;
  assert.strictEqual(Dev.buy(w, 'us.ramen').ok, true);
  assert.strictEqual(w.dev.money, 40);
  assert.strictEqual(w.dev.nodes['us.ramen'], 1);
  assert.strictEqual(Dev.cost(w.dev, 'us.ramen'), Math.round(C1 * Dev.NODE['us.ramen'].costGrow), 'deep node: slow price growth');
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
  assert.strictEqual(Dev.cost(d, 'ana.postit'), C[1] * Dev.NODE['ana.postit'].costGrow);
  d.nodes['ana.logbuf'] = 1;
  const inf = (id, lv) => Dev.CFG.nodeInf[Dev.nodeEra(id, lv)];   // 뻥튀기 경제: 시대 배율 · 값은 반올림(2026-12-04)
  assert.strictEqual(Dev.cost(d, 'ana.logbuf'), Math.round(C[1] * 1.15 * inf('ana.logbuf', 1)), 'plain node: 1.15 per level');
  // lvPre가 있는 레벨은 그 선행 노드의 단계 값(시대도 그 선행 노드 쪽)
  d.nodes['spd.clock'] = 4;   // Lv5 → pt.diff (T2)
  assert.strictEqual(Dev.nodeEra('spd.clock', 4), Dev.nodeEra('pt.diff'));
  assert.strictEqual(Dev.cost(d, 'spd.clock'), Math.round(C[2] * Math.pow(1.15, 4) * inf('spd.clock', 4)));
  assert.strictEqual(Dev.cost(d, 'ana.logger'), Dev.NODE['ana.logger'].cost0, 'cost0: first level overrides the tier price');
  assert.ok(Dev.NODE['ana.logger'].cost0 < C[1], 'logger is cheaper than T1 (first automation ~0:07)');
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
  w.dev.nodes['ana.pattern'] = 3; w.dev.nodes['ana.study'] = 3;
  assert.strictEqual(Dev.next(w, 'gold').need, Math.round(N1 * 0.7));
  G.MP.unlock(w.mp2, 'gold', 'dev'); w.mp2.caps.gold = 0;
  assert.strictEqual(Dev.next(w, 'gold').need, Math.round(N1 * ST));
  w.dev.nodes['ana.dict'] = 2; w.dev.nodes['ana.notes'] = 2;
  assert.strictEqual(Dev.next(w, 'gold').need, Math.round(Math.round(N1 * ST) * 0.8));
  // queue 가족 → 대기열
  w.dev.nodes['ana.queue'] = 1;
  assert.strictEqual(Dev.enqueue(w, 'xp').ok, true);
  // price.pro: 별점 4 미만이면 절반
  const p = world();
  p.dev.users = 100;
  p.dev.nodes['us.proplus'] = 2; p.dev.nodes['us.vip'] = 3; p.dev.nodes['us.merch'] = 3;   // price.pro 2 (큰 노드 + 작은 노드)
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
  h.dev.nodes['us.howto'] = 3; h.dev.nodes['us.blog'] = 3;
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

test('tree_total_levels_300', () => {
  const total = Dev.NODES.reduce((s, n) => s + n.max, 0);
  assert.ok(total >= 300, 'levels ' + total);
  // 옛 노드는 모두 남고, max는 줄지 않는다(옛 저장의 레벨이 잘리지 않게)
  for (const id in ORIG) { assert.ok(Dev.NODE[id], 'kept ' + id); assert.ok(Dev.NODE[id].max >= ORIG[id], id + ' max not lowered'); }
  // 깊은 레벨: 첫 줄 반복 구매 노드. 앞 레벨은 옛 값 그대로(초반 걸음이 같게), 뒤는 +5%씩 · 값이 천천히 오른다
  for (const id of ['ana.postit', 'us.ramen']) {
    const n = Dev.NODE[id], e = n.eff[0];
    assert.ok(n.max >= 15 && n.max <= 25, id + ' deep ' + n.max);
    assert.ok(Array.isArray(e.add) && e.add.length === n.max, id + ' add list per level');
    assert.ok(n.costGrow > 1 && n.costGrow < Dev.CFG.nodeCostMul, id + ' slower price growth');
  }
  assert.strictEqual(Dev.NODE['ana.postit'].eff[0].add.slice(0, 3).join(','), '0.2,0.2,0.2');
  assert.strictEqual(Dev.NODE['us.ramen'].eff[0].add.slice(0, 4).join(','), '0.25,0.25,0.25,0.25');
});

test('minor_nodes_follow_rules', () => {
  const minors = Dev.NODES.filter(n => !(n.id in ORIG));
  assert.ok(minors.length >= 40, 'minor nodes ' + minors.length);
  const kids = {};
  for (const n of minors) {
    assert.ok(Array.isArray(n.pre) && n.pre.length === 1 && typeof n.pre[0] === 'string', n.id + ' pre is one parent (Lv1)');
    const p = Dev.NODE[n.pre[0]];
    assert.ok(p && p.id in ORIG, n.id + ' parent is an original node');
    kids[p.id] = (kids[p.id] || 0) + 1;
    assert.strictEqual(n.br, p.br, n.id + ' same branch');
    assert.strictEqual(famsOf(n), famsOf(p), n.id + ' same family');
    assert.ok(!n.eff.some(e => e.flag) && !n.cap && !n.lvPre && n.cond == null, n.id + ' plain node');
    assert.ok(!p.eff.some(e => e.flag) && !p.cap && !p.lvPre && p.max > 1, n.id + ' parent is a leveled plain node');
    assert.strictEqual(n.tier, Math.max(0, p.tier - 2), n.id + ' tier: two steps cheaper than the parent (floor 0)');
    assert.ok(n.max >= 3 && n.max <= 5, n.id + ' max');
    assert.strictEqual(Math.abs(n.x - p.x) + Math.abs(n.y - p.y), 1, n.id + ' right next to its parent');
  }
  for (const id in kids) assert.ok(kids[id] <= 2, id + ' has at most two minor nodes');
});

test('split_keeps_totals', () => {
  const t = {};
  for (const n of Dev.NODES) for (const e of n.eff) if (e.fam && e.fam !== 'slots') t[e.fam] = (t[e.fam] || 0) + (Array.isArray(e.add) ? e.add.reduce((a, b) => a + b, 0) : e.add * n.max);
  assert.strictEqual(Object.keys(t).sort().join(','), Object.keys(FAM_TOTAL).sort().join(','), 'no new families');
  for (const k in FAM_TOTAL) assert.ok(Math.abs(t[k] / FAM_TOTAL[k] - 1) <= 0.1 + 1e-9, `${k}: ${t[k]} vs ${FAM_TOTAL[k]}`);
  // 목록 add(다중 실행기 칸)는 쪼개지 않는다
  assert.strictEqual(Dev.NODE['ana.multi'].eff[0].add.join(','), '1,2,4');
});

test('every_node_has_text', () => {
  for (const n of Dev.NODES) for (const lang of ['ko', 'en', 'zh']) for (const k of ['dev.n.', 'dev.ns.', 'dev.x.']) {
    assert.ok(G.LANG[lang][k + n.id], lang + ' ' + k + n.id);
    if (k === 'dev.n.') assert.ok(G.LANG[lang][k + n.id + '.d'], lang + ' ' + k + n.id + '.d');
  }
  for (const n of Dev.NODES) for (const k of ['dev.n.' + n.id, 'dev.n.' + n.id + '.d', 'dev.ns.' + n.id, 'dev.x.' + n.id]) assert.strictEqual(G.LANG.zh[k], G.LANG.en[k], 'zh=en ' + k);
  // 같은 낱말이 이름에 두 번 들어가지 않는다(옛 버그: 「밈 계정 운영자 채용 운영자 채용」) · 이름끼리 겹치지 않는다
  for (const lang of ['ko', 'en']) {
    const seen = {};
    for (const n of Dev.NODES) {
      const name = G.LANG[lang]['dev.n.' + n.id], words = name.replace(/[「」"'()]/g, '').split(/\s+/).filter(x => x.length >= 2).map(x => x.toLowerCase());
      assert.strictEqual(new Set(words).size, words.length, lang + ' repeated word in ' + name);
      assert.ok(!seen[name], lang + ' same name ' + n.id + ' / ' + seen[name]);
      seen[name] = n.id;
      const sn = G.LANG[lang]['dev.ns.' + n.id];
      assert.ok(!seen['ns:' + sn], lang + ' same short name ' + n.id + ' / ' + seen['ns:' + sn]);
      seen['ns:' + sn] = n.id;
    }
  }
});
