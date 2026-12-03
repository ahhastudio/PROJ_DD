'use strict';
// 판타지 첫 실행 튜토리얼 · 해금 미니 안내 — 단계 목록과 넘어가는 조건(순수 규칙, DOM 없음). 화면은 view_tutorial.js.
// 상태는 world.fanTut(판타지 상태 밖) — 봇 · 시뮬레이션은 튜토리얼을 모른다.
//   step: 첫 실행 단계 번호 · line: 말풍선 줄 · base: 단계에 들어올 때 찍어 둔 값(레벨업 수 등)
//   rw: 첫 승리 보상(보상 상자에 보여 줄 것) · joins: 튜토리얼 합류 단계까지 미룬 동료
//   mini: 본 미니 안내 · q: 기다리는 미니 안내 · cur/ms: 지금 미니 안내와 그 단계
// 단계 칸: talk(말풍선 줄 수, 눌러 넘김) · target(가리킬 화면 요소, 함수 가능) · tap(그 요소를 누르면 넘어감)
//   done(ctx, base) · snap(fan) · skip(ctx)(들어올 때 할 게 없으면 건너뜀) · hold(전투 멈춤) · finger(false면 손가락 없음) · box(튜토리얼 상자)
// ctx = { fan, ui: { tab, sel, mode, adv }, ev: [시계 사건], st }
G.FanTut = G.FanTut || {};
(() => {
  const T = G.FanTut, Fan = G.Fan, FD = G.FD;
  T.REWARD = { dia: 100 };   // 끝(또는 건너뛰기) 보상 — 한 번만. 환영 우편 다이아와 같은 크기라 밸런스 영향이 거의 없다

  const isObj = x => x != null && typeof x === 'object' && !Array.isArray(x);
  const tab = id => '.fan-tab[data-tab="' + id + '"]';
  const won = c => (c.ev || []).find(e => e.type === 'fanClear' || e.type === 'fanFarm');
  const total = (fan, k) => (fan.total && fan.total[k]) || 0;
  const lead = c => c.ui.sel || c.fan.team.find(Boolean);

  T.MAIN = [
    { id: 'hello', talk: 2, hold: true },
    { id: 'watch', target: '.fan-scene', finger: false, done: c => !!won(c) },
    { id: 'reward', box: 'reward', target: '.fan-tutbox .claim', tap: true, hold: true },
    { id: 'toHeroes', target: tab('heroes'), done: c => c.ui.tab === 'heroes', hold: true },
    { id: 'pickHero', target: c => '.fan-hcard[data-id="' + c.fan.team.find(Boolean) + '"]', done: c => c.ui.tab === 'heroes' && !!c.ui.sel, hold: true },
    { id: 'levelUp', target: '.fan-detail .lvup', snap: f => ({ n: total(f, 'levelUp') }), done: (c, b) => total(c.fan, 'levelUp') > b.n,
      skip: c => !Fan.canLevel(c.fan, lead(c)), hold: true },
    { id: 'toBattle', target: tab('battle'), done: c => c.ui.tab === 'battle', hold: true },
    { id: 'nextStage', target: '.fan-actbar .chal', done: c => !!c.fan.auto.push, skip: c => !Fan.frontier(c.fan), hold: true },
    { id: 'watch2', target: '.fan-scene', finger: false, done: c => !!won(c) },
    { id: 'join', box: 'join', target: '.fan-join .fan-btn', tap: true, skip: c => !c.st.joins.length, hold: true },
    { id: 'toForm', target: tab('heroes'), done: c => c.ui.tab === 'heroes', hold: true },
    { id: 'formation', target: '.fan-seg [data-m="formation"]', done: c => c.ui.tab === 'heroes' && c.ui.mode === 'formation' && !c.ui.sel, hold: true },
    { id: 'strongest', target: '.fan-btn.strongest', tap: true, hold: true },
    { id: 'toBattle2', target: tab('battle'), done: c => c.ui.tab === 'battle', hold: true },
    { id: 'chest', target: '.fan-chest', tap: true, hold: true },
    { id: 'claimChest', target: '.fan-supply .claim', snap: f => ({ n: total(f, 'claimSupply') }), done: (c, b) => total(c.fan, 'claimSupply') > b.n, hold: true },
    { id: 'gainOk', target: '.fan-gain .fan-btn', tap: true, hold: true },
    { id: 'end', talk: 2, box: 'gift', hold: true },
  ];

  // 해금 미니 안내(손가락 1~2단계). 모험 탭 카드는 「탭 → 카드」, 나머지는 따로
  const advMini = key => [
    { id: 'tab', target: tab('adv'), done: c => c.ui.tab === 'adv' && !c.ui.adv },
    { id: 'card', target: '.fan-advcard[data-ac="' + key + '"]', done: c => c.ui.tab === 'adv' && c.ui.adv === key },
  ];
  T.MINI = {
    recruit: [
      { id: 'tab', target: tab('recruit'), done: c => c.ui.tab === 'recruit' },
      { id: 'go', target: '.fan-rbtns .fan-btn', snap: f => ({ n: total(f, 'recruit') }), done: (c, b) => total(c.fan, 'recruit') > b.n },
    ],
    awaken: [{ id: 'tab', target: tab('heroes'), done: c => c.ui.tab === 'heroes' }],
    autoUlt: [
      { id: 'tab', target: tab('battle'), done: c => c.ui.tab === 'battle' },
      { id: 'tog', target: '.fan-ctrl .fan-tog.ult', tap: true },
    ],
    journal: advMini('journal'),
    delve: advMini('delve'),
    spire: advMini('spire'),
    duel: advMini('duel'),
    quests: advMini('quests'),
    puzzle: advMini('puzzle'),
    hunt: advMini('hunt'),
    familiar: advMini('familiar'),
  };

  const JOIN_AT = T.MAIN.findIndex(s => s.id === 'join');
  T.newState = () => ({ v: 1, step: 0, line: 0, done: false, started: false, paid: false, base: null, rw: null, joins: [], mini: {}, q: [], cur: null, ms: 0 });
  // 옛 저장 · 깨진 값: 첫 실행 튜토리얼은 끝난 것으로(이미 하던 사람에게 다시 안 뜬다)
  T.doneState = () => Object.assign(T.newState(), { done: true, started: true, paid: true });
  const int = (x, lo, hi, d) => (Number.isInteger(x) && x >= lo && x <= hi ? x : d);
  T.clean = x => {
    if (!isObj(x)) return T.doneState();
    const s = T.newState();
    s.done = x.done === true; s.started = x.started === true; s.paid = x.paid === true;
    s.step = int(x.step, 0, 1e9, 0); if (s.step >= T.MAIN.length) s.step = T.MAIN.length - 1;
    s.line = int(x.line, 0, 20, 0);
    s.base = isObj(x.base) ? x.base : null;
    if (isObj(x.rw)) { s.rw = {}; for (const k in x.rw) if (FD.CURRENCIES.includes(k) && Number.isFinite(x.rw[k])) s.rw[k] = x.rw[k]; }
    if (Array.isArray(x.joins)) s.joins = [...new Set(x.joins.filter(id => typeof id === 'string' && FD.HERO[id]))];
    if (isObj(x.mini)) for (const k in T.MINI) if (x.mini[k] === true) s.mini[k] = true;
    if (Array.isArray(x.q)) s.q = [...new Set(x.q.filter(k => typeof k === 'string' && T.MINI[k] && !s.mini[k]))];
    if (typeof x.cur === 'string' && T.MINI[x.cur]) { s.cur = x.cur; s.ms = int(x.ms, 0, T.MINI[x.cur].length - 1, 0); }
    return s;
  };

  T.mainActive = st => !!st && !st.done;
  T.busy = st => !!st && (!st.done || !!st.cur);
  T.blocksGuide = st => T.busy(st);   // 첫 실행 튜토리얼 · 미니 안내가 도는 동안(휴대폰에서 바탕화면 안내 띠가 말풍선을 덮지 않게)
  const list = st => (st.done ? (st.cur ? T.MINI[st.cur] : null) : T.MAIN);
  const idx = st => (st.done ? st.ms : st.step);
  T.step = st => { const L = st && list(st); return (L && L[idx(st)]) || null; };
  T.keysOf = (s, scope) => (scope === 'main'
    ? (s.talk ? Array.from({ length: s.talk }, (_, i) => 'fan.tut.' + s.id + '.' + (i + 1)) : ['fan.tut.' + s.id])
    : ['fan.tut.m.' + scope + '.' + s.id]);
  T.lineKey = st => {
    const s = T.step(st);
    if (!s) return null;
    const ks = T.keysOf(s, st.done ? st.cur : 'main');
    return ks[Math.min(st.line, ks.length - 1)];
  };
  T.target = (st, ctx) => { const s = T.step(st); if (!s || !s.target) return null; return typeof s.target === 'function' ? s.target(Object.assign({ st }, ctx)) : s.target; };

  // 첫 실행: 자동 진행을 끈다(「다음 스테이지」를 직접 누르게). 한 번만
  T.start = (st, fan) => {
    if (!T.mainActive(st) || st.started) return;
    st.started = true;
    if (fan && fan.auto) fan.auto.push = false;
  };
  const pay = (st, fan) => {
    if (st.paid || !fan) return;
    st.paid = true;
    for (const k in T.REWARD) fan.cur[k] = (fan.cur[k] || 0) + T.REWARD[k];
  };
  // 첫 실행 끝(마지막 줄 · 건너뛰기): 보상(한 번만) · 자동 진행 켬. 미뤄 둔 합류를 돌려준다(화면이 팝업으로)
  const finishMain = (st, fan) => {
    pay(st, fan);
    if (fan && fan.auto) fan.auto.push = true;
    st.done = true; st.started = true; st.line = 0; st.base = null; st.rw = null;
    const joins = st.joins; st.joins = [];
    return { joins };
  };
  const finishMini = st => { if (st.cur) st.mini[st.cur] = true; st.cur = null; st.ms = 0; st.line = 0; st.base = null; };

  // 다음 단계로(들어갈 때 값 찍기)
  const enter = (st, ctx) => {
    const s = T.step(st);
    st.line = 0;
    st.base = s && s.snap && ctx && ctx.fan ? s.snap(ctx.fan) : null;
  };
  const advance = (st, ctx) => {
    if (!st.done) {
      if (st.step === JOIN_AT) st.joins = [];   // 합류 팝업을 보여 줬다
      if (st.step + 1 >= T.MAIN.length) return finishMain(st, ctx && ctx.fan);
      st.step++;
    } else if (st.cur) {
      if (st.ms + 1 >= T.MINI[st.cur].length) { finishMini(st); return null; }
      st.ms++;
    }
    enter(st, ctx);
    return null;
  };
  const C = (st, ctx) => Object.assign({ ui: {}, ev: [] }, ctx, { st, ui: Object.assign({ tab: null, sel: null, mode: null, adv: null }, ctx && ctx.ui) });

  // 매 화면 갱신: 조건을 채웠으면 넘어간다(들어간 단계도 이미 채웠거나 할 게 없으면 계속). 지금 단계를 돌려준다
  T.update = (st, ctx) => {
    if (!st) return null;
    let c = C(st, ctx);
    // 첫 실행이 끝났고 미니 안내가 없으면 줄의 다음 것
    if (st.done && !st.cur && st.q.length) { st.cur = st.q.shift(); st.ms = 0; enter(st, c); }
    for (let guard = 0; guard < 50; guard++) {
      const s = T.step(st);
      if (!s) return null;
      if (st.base == null && s.snap) st.base = s.snap(c.fan);
      const skip = !!s.skip && s.skip(c);
      const done = !s.talk && s.done && s.done(c, st.base || {});
      if (!skip && !done) return s;
      if (done && s.id.startsWith('watch')) { const e = won(c); st.rw = e && e.rewards ? Object.assign({}, e.rewards) : st.rw; }
      const r = advance(st, c);
      c = Object.assign({}, c, { ev: [] });   // 사건은 한 번만 센다(다음 단계가 같은 승리로 넘어가지 않게)
      if (r) return null;
      if (st.done && !st.cur && st.q.length) { st.cur = st.q.shift(); st.ms = 0; enter(st, c); }
    }
    return T.step(st);
  };

  // 가리킨 요소를 눌렀다(tap 단계)
  T.act = (st, ctx) => {
    const s = T.step(st);
    if (!s || !s.tap) return false;
    advance(st, C(st, ctx));
    return true;
  };
  // 말풍선 누름: 다음 줄 → 마지막 줄이면 다음 단계(첫 실행 마지막이면 끝). 막힘 방지로 행동 단계도 넘긴다
  T.next = (st, ctx) => {
    const s = T.step(st);
    if (!s) return null;
    if (s.talk && st.line + 1 < s.talk) { st.line++; return null; }
    return advance(st, C(st, ctx));
  };
  // 건너뛰기: 첫 실행이면 끝(보상은 준다) · 미니 안내면 그것만 끝
  T.skip = (st, fan) => {
    if (T.mainActive(st)) return finishMain(st, fan);
    if (st && st.cur) finishMini(st);
    return { joins: [] };
  };
  // 설정 「튜토리얼 다시 보기」: 처음부터(보상은 다시 안 준다)
  T.replay = st => { Object.assign(st, { step: 0, line: 0, done: false, started: false, base: null, rw: null, joins: [], cur: null, ms: 0 }); };

  T.onUnlock = (st, key) => {
    if (!st || !T.MINI[key] || st.mini[key] || st.q.includes(key) || st.cur === key) return false;
    st.q.push(key);
    return true;
  };
  // 동료 합류 팝업을 튜토리얼 합류 단계까지 미룬다. 미뤘으면 true
  T.deferJoin = (st, id) => {
    if (!T.mainActive(st) || st.step >= JOIN_AT || !FD.HERO[id]) return false;
    if (!st.joins.includes(id)) st.joins.push(id);
    return true;
  };
})();
