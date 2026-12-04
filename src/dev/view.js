'use strict';
// 개발 도구 창 — 우리식 개발 프로그램(IDE 패러디): 판매 대시보드(돈 · 수익 · 사용자 · 별점) · 왼쪽 활동 막대 · 탐색기(개발 칸 · 대기열) ·
// 가운데 편집기 탭(요청 게시판 / 도구 트리 맵 — 휴대폰은 가지별 목록) · 안내 한 줄 · 오른쪽 속성 패널 · 아래 통계 줄 · 상태 표시줄(게임 연결 · 개발 속도).
// 규칙은 G.Dev.*만 부른다(card · assign · enqueue · dequeue · nodeView · buy · statsLine · income · usersTarget).
// 다시 그리기는 상태 서명이 바뀔 때만, 숫자(진행 막대 · 상태 줄)는 시계 프레임마다 그 자리만 고친다.
G.DevView = G.DevView || {};
(() => {
  const V = G.DevView, h = (...a) => G.h(...a);
  const Dev = () => G.Dev;
  const BR = ['S', 'A', 'Q', 'P', 'U'];
  const GRPS = ['pay', 'spd', 'res', 'idle', 'fight', 'luck', 'show', 'duel', 'skip', 'quest', 's3', 'auto'];

  // ── DOM 없는 글 도우미(시험 대상) ──
  const F = V.fmt = {};
  const r2 = v => Math.round(v * 100) / 100;
  F.money = n => '$' + (n >= 100 || Number.isInteger(n) ? G.fmt(Math.floor(n)) : (Math.floor(n * 100) / 100).toFixed(2));
  F.rate = n => G.fmt(n >= 100 ? Math.round(n) : r2(n));
  // 가족 값 → 글: mul · cut = ×값, add = 수(단위), flag = 켜짐/꺼짐
  F.fam = (key, v) => {
    const t = G.Dev.FAMS[key];
    if (t === 'flag') return G.t(v ? 'dev.on' : 'dev.off');
    if (t === 'mul' || t === 'cut') return '×' + r2(v);
    if (key === 'offline.h') return G.t('dev.unit.h', { n: r2(v) });
    if (key === 'halt.ms') return G.t('dev.unit.s', { n: r2(v / 1000) });
    if (key === 'users.lump') return G.t('dev.unit.s', { n: r2(v) });
    if (key === 'users.burst') return Math.round(v * 100) + '%';
    return String(r2(v));
  };
  F.famLabel = key => G.t('dev.fam.' + key);
  // 통계 한 줄(Dev.statsLine 결과 → 글 두 줄)
  F.stats = st => {
    const a = st.dev, m = st.money;
    const ana = G.t('dev.stats.dev', { total: F.rate(a.total), speed: F.rate(a.speed), n: a.slots, focus: r2(a.focus) });
    const money = G.t('dev.stats.money', { total: F.money(m.total), users: G.fmt(Math.floor(m.users)), price: '$' + r2(m.price * 1000) / 1000 });
    return { ana, money };
  };
  // 큰 수(요청 사용자 수 등)는 1,000 단위 쉼표로
  const bigN = vars => { const o = {}; for (const k in vars || {}) o[k] = typeof vars[k] === 'number' && vars[k] >= 1000 ? Math.round(vars[k]).toLocaleString('en-US') : vars[k]; return o; };
  F.why = why => (why ? G.t(why.key, bigN(why.vars)) : '');
  F.featName = id => G.t('mp.f.' + id);
  // 다음 단계의 값 글: value 기능은 ×값, 나머지는 「해금」
  F.stepText = (id, step) => {
    const f = G.MP && G.MP.feat ? G.MP.feat(id) : null;
    if (f && f.kind === 'value' && f.steps[step - 1] != null) return (step === 1 ? G.t('dev.card.unlock') + ' · ' : '') + '×' + f.steps[step - 1];
    return G.t('dev.card.unlock');
  };
  // 사건 선택지 효과 → 칩 [{cls, text}] (숨기지 않는다: 고르기 전에 무엇이 바뀌는지 보인다)
  F.evEffs = (id, pick, dev) => {
    const e = G.Dev.EVENT[id], out = [];
    if (!e) return out;
    const eff = e[pick].eff, sg = v => (v > 0 ? '+' : '−');
    if (id === 'ending') out.push({ cls: 'end', text: G.t('dev.ev.eff.ending') });
    if (eff.money) out.push({ cls: eff.money > 0 ? 'up' : 'down', text: G.t('dev.ev.eff.money', { v: sg(eff.money) + G.t('dev.ev.eff.moneyN', { n: Math.abs(eff.money) }) }) });
    if (eff.users) out.push({ cls: eff.users > 0 ? 'up' : 'down', text: G.t('dev.ev.eff.users', { v: sg(eff.users) + Math.round(Math.abs(eff.users) * 100) + '%' }) });
    if (eff.rating) {
      const v = eff.rating < 0 ? eff.rating * G.Dev.fam(dev, 'event.hit') : eff.rating;
      out.push({ cls: v > 0 ? 'up' : 'down', text: G.t('dev.ev.eff.rating', { v: sg(v) + r2(Math.abs(v)) }) });
    }
    if (eff.pts) out.push({ cls: eff.pts > 0 ? 'up' : 'down', text: G.t('dev.ev.eff.pts', { v: sg(eff.pts) + Math.round(Math.abs(eff.pts) * 100) + '%' }) });
    if (eff.stageNudge) out.push({ cls: 'warn', text: G.t('dev.ev.eff.stage', { n: eff.stageNudge }) });
    if (id === 'bomb' && G.Dev.fam(dev, 'meme')) out.push({ cls: 'meme', text: G.t('dev.ev.eff.meme') });
    return out;
  };
  // 엔딩 화면 통계(이번 장)
  F.endStats = dev => {
    let lv = 0;
    for (const k in dev.nodes || {}) if (Number.isInteger(dev.nodes[k])) lv += dev.nodes[k];
    const st = dev.stats || {};
    return [
      ['time', F.dur((dev.t && dev.t.online) || 0)], ['done', G.fmt(st.done || 0)], ['earned', F.money(st.earned || 0)],
      ['peak', G.fmt(Math.floor(st.peak || 0))], ['nodes', G.fmt(lv)], ['patch', G.fmt((dev.patch && dev.patch.n) || 0)], ['events', G.fmt((dev.ev && dev.ev.n) || 0)],
    ];
  };
  F.dur = sec => { const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60); return hh ? G.t('dev.unit.hm', { h: hh, m: mm }) : G.t('dev.unit.m', { m: Math.max(1, mm) }); };

  // ── 노드 설명(Dev.explain 결과 → 글) ──
  // 숫자: 크기에 맞춰 자릿수(작은 배율 차이도 보이게)
  F.num = v => {
    const a = Math.abs(v);
    if (a >= 1000) return G.fmt(Math.round(v));
    if (a >= 100) return String(Math.round(v));
    if (a >= 10) return String(Math.round(v * 10) / 10);
    if (a >= 1) return String(r2(v));
    return String(Math.round(v * 1000) / 1000);
  };
  F.cash = n => (n >= 100 ? '$' + G.fmt(Math.floor(n)) : n >= 1 ? '$' + n.toFixed(2) : n > 0 ? '$' + Number(n.toPrecision(2)) : '$0');
  F.hours = hrs => { const m = Math.round(hrs * 60), hh = Math.floor(m / 60), mm = m % 60; return mm ? (hh ? G.t('dev.unit.hm', { h: hh, m: mm }) : G.t('dev.unit.m', { m: mm })) : G.t('dev.unit.h', { n: hh }); };
  F.eta = sec => {
    if (sec == null) return G.t('dev.live.none');
    const s = Math.ceil(sec);
    if (s < 60) return G.t('dev.live.u.sec', { n: s });
    if (s < 3600) return s % 60 ? G.t('dev.live.u.ms', { m: Math.floor(s / 60), s: s % 60 }) : G.t('dev.unit.m', { m: s / 60 });
    return F.dur(s);
  };
  const PS = new Set(['ana', 'closed', 'rate', 'autofix']);
  F.liveVal = (k, v) => {
    if (k === 'eta') return F.eta(v);
    if (v == null) return G.t('dev.live.none');
    if (k === 'offPct') return Math.round(v * 100) + '%';
    if (k === 'offDevH') return F.hours(v);
    if (k === 'haltSpd') return G.t('dev.live.u.sec', { n: F.num(v) });
    if (PS.has(k)) return G.t('dev.live.u.ps', { n: F.num(v) });
    if (k === 'gauge' || k === 'decay') return G.t('dev.live.u.pcts', { n: F.num(v) });
    if (k === 'halt') return G.t('dev.live.u.sec', { n: F.num(v) });
    if (k === 'crash') return '★−' + F.num(v);
    if (k === 'rec') return G.t('dev.live.u.pm', { n: '★+' + F.num(v) });
    if (k === 'money' || k === 'price') return G.t('dev.live.u.ps', { n: F.cash(v) });
    if (k === 'lump') return F.cash(v);
    if (k === 'burst') return Math.round(v * 100) + '%';
    if (k === 'offH') return F.hours(v);
    if (k === 'need' || k === 'fix' || k === 'fixIf' || k === 'usersT' || k === 'usersCap') return G.fmt(Math.round(v));
    return F.num(v);
  };
  const ctxVars = c => (c ? { card: c.card ? F.featName(c.card) : '' } : {});
  // → { what: 효과 한 줄, live: [{label, now, after}] }
  F.explain = x => {
    const vars = Object.assign({}, x.what.vars);
    return {
      what: G.t(x.what.key, vars),
      live: x.live.map(r => ({ k: r.k, label: G.t('dev.live.' + r.k, ctxVars(r.ctx)), now: F.liveVal(r.k, r.now), after: F.liveVal(r.k, r.after) })),
    };
  };
  // 개발 도구 터미널 한 줄: 「빌드 완료: 이름 Lv — 효과」 + 가장 앞 숫자 하나
  F.buildLine = (id, lv, x) => {
    const t = F.explain(x), pri = ['money', 'ana', 'usersT', 'offH', 'slots', 'queue', 'eta'];
    const l = t.live.slice().sort((a, b) => (pri.indexOf(a.k) + 1 || 99) - (pri.indexOf(b.k) + 1 || 99))[0];
    return G.t('dev.term.build', { name: G.t('dev.n.' + id), lv, what: t.what }) + (l ? '  (' + l.label + ' ' + l.now + ' → ' + l.after + ')' : '');
  };
  // 상태 표시줄 전 → 후(사기 직전 · 직후 Dev.snap): [{k: 상태 칸, txt}]
  F.pops = (a, b) => {
    const out = [], ch = (x, y) => Math.abs(y - x) > 1e-9 * Math.max(1, Math.abs(x));
    if (ch(a.ana, b.ana)) out.push({ k: 'ana', txt: G.t('dev.pop.ana', { a: F.num(a.ana), b: F.num(b.ana) }) });
    if (ch(a.money, b.money)) out.push({ k: 'income', txt: G.t('dev.pop.money', { a: F.cash(a.money), b: F.cash(b.money) }) });
    if (ch(a.usersT, b.usersT)) out.push({ k: 'users', txt: G.t('dev.pop.users', { a: G.fmt(Math.round(a.usersT)), b: G.fmt(Math.round(b.usersT)) }) });
    if (ch(a.offH, b.offH)) out.push({ k: 'offline', txt: G.t('dev.pop.offline', { a: F.hours(a.offH), b: F.hours(b.offH) }) });
    return out;
  };

  // 게시판 카드 예상 한 줄(Dev.forecast 결과): 「개발 N분 · 출시하면 사용자 +X명 · 수익 +$Y/초」
  // 짧은 수(사용률 칸): 2.2만 · 6만 / 22K · 60K — 1만(10K) 밑은 그대로
  F.short = n => {
    n = Math.max(0, Math.floor(n));
    const en = G.lang === 'en', unit = en ? 1e3 : 1e4;
    if (n < 1e4) return String(n);
    const x = Math.round(n / unit * 10) / 10;
    return (x >= 100 ? String(Math.round(x)) : String(x)) + (en ? 'K' : G.lang === 'ko' ? '만' : '万');
  };
  // 사용률 칸: 「사용률 37%」 · 「2.2만 / 6만」 · 막대 %. 99.5% 미만은 내림(100%는 엔딩 문턱과 같게)
  F.usage = (users, base) => {
    const r = Math.max(0, users) / base, pct = r >= G.Dev.CFG.usageDone ? 100 : Math.min(99, Math.floor(r * 100));
    return { pct, v: G.t('dev.kpi.usage', { p: pct }), sub: F.short(Math.min(users, base)) + ' / ' + F.short(base) };
  };
  F.forecast = fc => {
    if (!fc) return '';
    const vars = { t: fc.sec == null ? G.t('dev.live.none') : F.eta(fc.sec), u: G.fmt(Math.round(fc.users)), m: F.cash(fc.money) };
    return G.t(fc.fix ? 'dev.card.fcFix' : fc.full ? 'dev.card.fcFull' : fc.capped ? 'dev.card.fcCap' : 'dev.card.fc', vars);
  };
  // 버전 비교기 미리 보기 한 줄(Dev.patchPreview 결과)
  F.preview = pv => (pv ? G.t(pv.ids.length ? 'dev.pv.line' : 'dev.pv.none', { t: F.eta(pv.in), names: pv.ids.map(F.featName).join(', ') }) : '');

  // ── 상태 도우미 ──
  const uiOf = dev => {
    if (!dev.ui || typeof dev.ui !== 'object') dev.ui = {};
    const u = dev.ui;
    if (u.tab !== 'board' && u.tab !== 'tree') u.tab = 'board';
    if (u.side !== 'files' && u.side !== 'board') u.side = 'board';   // 편집기 옆 사이드바: 탐색기(칸 · 대기열) / 요청 게시판
    if (u.sel != null && !Dev().NODE[u.sel]) u.sel = null;
    if (u.hl != null && !BR.includes(u.hl)) u.hl = null;
    if (u.focus != null && !Dev().PROJ[u.focus]) u.focus = null;
    u.stats = !!u.stats;
    u.endOpen = !!u.endOpen;
    u.tapHint = !!u.tapHint;
    if (u.letterOk != null && typeof u.letterOk !== 'string') u.letterOk = null;
    return u;
  };
  const save = () => { if (G.Desktop && G.Desktop.save) G.Desktop.save(); };
  const toast = (t, c) => G.Desktop && G.Desktop.toast(t, c);
  const changed = () => { save(); V.sig = null; V.render(V.world); };
  const queueCap = dev => Dev().queueCap(dev);
  const running = w => !!(G.Clock && (G.Clock.attached ? G.Clock.attached(w) : G.Clock.fanRunning(w)));   // 트레이너가 붙어 있음 = USB 연결 AND 게임이 돎

  // ── 조작 ──
  V.setTab = tab => { uiOf(V.world.dev).tab = tab; G.Sfx && G.Sfx.play('click'); changed(); };
  V.setSide = side => { const u = uiOf(V.world.dev); u.tab = 'board'; u.side = side; G.Sfx && G.Sfx.play('click'); changed(); };
  V.setHl = br => { const u = uiOf(V.world.dev); u.hl = u.hl === br ? null : br; changed(); };
  V.toggleStats = () => { const u = uiOf(V.world.dev); u.stats = !u.stats; changed(); };
  // 카드 누르기: 빈 칸이 있으면 배정. 칸이 다 차 있으면 첫 누름은 고르기(속성 패널), 같은 카드를 한 번 더 누르면 대기열(없으면 칸 1 교체)
  V.pick = id => {
    const w = V.world, dev = w.dev, u = uiOf(dev), c = Dev().card(w, id);
    if (!c) return;
    const again = u.focus === id;
    u.focus = id;
    if (c.state === 'gated') { toast(F.why(c.why), 'bad'); return changed(); }
    if (c.state === 'ready') return V.ship(id);
    if (c.state !== 'open') return changed();
    if (dev.queue.includes(id)) return changed();
    // 빈 칸이 있으면 첫 빈 칸에
    if (dev.slots.some(s => s && s.p == null)) {
      const slot = Dev().place(w, id);
      if (slot >= 0) { toast(G.t('dev.toast.assign', { name: F.featName(id), n: slot + 1 }), 'unlock'); G.Sfx && G.Sfx.play('click'); }
      return changed();
    }
    if (!again) return changed();
    if (queueCap(dev) > 0) return V.enqueue(id);
    return V.assign(0, id);
  };
  V.assign = (slot, id) => {
    const r = Dev().assign(V.world, slot, id);
    if (!r.ok) toast(F.why(r.why), 'bad');
    else if (id) { toast(G.t('dev.toast.assign', { name: F.featName(id), n: slot + 1 }), 'unlock'); G.Sfx && G.Sfx.play('click'); }
    changed();
  };
  // 배포(자동 배포 노드 전): 다 만든 기능을 ModPal에 넣는다
  V.ship = id => {
    const w = V.world, r = Dev().ship(w, id, Date.now());
    if (!r.ok) { toast(F.why(r.why), 'bad'); return changed(); }
    V.onEvents(r.ev, w);
    changed();
    return true;
  };
  V.enqueue = id => {
    const r = Dev().enqueue(V.world, id);
    if (!r.ok) toast(F.why(r.why), 'bad'); else toast(G.t('dev.toast.queued', { name: F.featName(id) }));
    changed();
  };
  // 사건 고르기: 결과 글을 알림으로
  V.choose = pick => {
    const w = V.world, r = Dev().choose(w, pick);
    if (!r.ok) return false;
    toast(G.t('dev.ev.' + r.id + '.r' + pick), r.id === 'ending' ? 'unlock' : null);
    if (r.eff.meme) toast(G.t('dev.toast.meme'), 'unlock');
    if (r.eff.ev) V.onEvents(r.eff.ev, w);
    G.Sfx && G.Sfx.play(r.id === 'ending' ? 'ach' : 'click');
    changed();
    return true;
  };
  V.endOpen = on => { uiOf(V.world.dev).endOpen = !!on; changed(); };
  V.letterOk = key => { uiOf(V.world.dev).letterOk = key; changed(); };
  V.dequeue = i => { Dev().dequeue(V.world, i); changed(); };
  V.buy = id => {
    const w = V.world, s0 = Dev().snap(w), x = Dev().explain(w, id), slots0 = w.dev.slots.length;
    const r = Dev().buy(w, id);
    if (!r.ok) { toast(F.why(r.why), 'bad'); return false; }
    V.onEvents([r.ev], w);
    G.Sfx && G.Sfx.play('buy');
    // 산 순간 보이는 변화: 상태 표시줄 전 → 후 · 터미널 빌드 한 줄 · 새로 생긴 자리 반짝임
    const t = Date.now();
    V.pops = V.pops || {};
    const s1 = Dev().snap(w);
    for (const p of F.pops(s0, s1)) V.pops[p.k] = { txt: p.txt, until: t + 3200 };
    V.log = (V.log || []).concat(F.buildLine(id, r.ev.lv, x)).slice(-3);
    V.logUntil = t + 9000;
    changed();
    V.pulse(['node:' + id].concat(x.ui), slots0);
    return true;
  };
  // 반짝임: 사서 새로 생기거나 바뀐 화면 자리에 잠깐 dv-new(창 밖 ModPal · 작은 창 포함)
  V.pulse = (ui, slots0) => {
    const E = V.el, w = V.world;
    if (!E || typeof document === 'undefined') return;
    const els = [];
    const add = (root, sel) => root && root.querySelectorAll(sel).forEach(el => els.push(el));
    for (const u of ui) {
      if (u.indexOf('node:') === 0) add(E.pane, `.dvm-node[data-id="${u.slice(5)}"]`);
      else if (u.indexOf('card:') === 0) {
        add(E.side, `.dvb-card[data-id="${u.slice(5)}"]`);
        if (uiOf(w.dev).tab !== 'board' || uiOf(w.dev).side !== 'board') add(E.act, '.dv-ab:nth-child(2)');
      }
      else if (u === 'queue') { const q = E.side.querySelectorAll('.dvs-q.free'); if (q.length) els.push(q[q.length - 1]); }
      else if (u === 'slots') E.side.querySelectorAll('.dvs-slot').forEach((el, i) => { if (i >= slots0) els.push(el); });
      else if (u === 'inst') for (let i = Math.max(1, slots0); i < w.dev.slots.length; i++) add(document, '.win-devinst' + i);
      else if (u === 'idle') add(E.side, '.dvs-idle');
      else if (u === 'mp:gauge') add(document, '.mp-gauge');
    }
    for (const el of els) {
      el.classList.remove('dv-new');
      void el.getBoundingClientRect();   // 같은 자리를 또 사면 애니메이션을 처음부터
      el.classList.add('dv-new');
      setTimeout(() => el.classList.remove('dv-new'), 2400);
    }
  };
  // 노드 누르기: 고르기. 고른 노드를 한 번 더 누르면 바로 산다(값이 수입 1시간치를 넘으면 패널 버튼으로만)
  V.pickNode = id => {
    const w = V.world, u = uiOf(w.dev);
    if (u.sel === id) {
      const v = Dev().nodeView(w, id);
      if (v && v.state === 'buyable') {
        if (Dev().panelOnly(w, id)) { toast(G.t('dev.toast.panel')); return; }
        V.buy(id);
        return;
      }
    }
    u.sel = id;
    G.Sfx && G.Sfx.play('click');
    changed();
  };
  // 창 열고 게시판에서 그 카드 강조(ModPal 「개발하기」)
  V.focus = featureId => {
    if (!V.world && G.WM.world) V.world = G.WM.world;
    const w = V.world || G.WM.world;
    if (!w || !w.dev) return;
    G.WM.openApp('devtools');
    const u = uiOf(w.dev);
    u.tab = 'board'; u.side = 'board';
    if (featureId && Dev().PROJ[featureId]) u.focus = featureId;
    V.flash = featureId || null;
    clearTimeout(V.flashT);
    V.flashT = setTimeout(() => { V.flash = null; V.sig = null; }, 2600);
    changed();
    const el = V.el && V.el.side.querySelector(`.dvb-card[data-id="${featureId}"]`);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
  };
  // 맵 칸 크기 지켜보기: 창을 닫으면 끊고, 다시 열면(render) 다시 잇는다
  V.watch = on => {
    if (!V.ro || !V.el || !!V.roOn === on) return;
    if (on) V.ro.observe(V.el.pane); else V.ro.disconnect();
    V.roOn = on;
  };
  V.showOffline = r => { V.offline = r; V.sig = null; };

  // ── 두드려 개발 가속(2026-12-03 설계서) ── 창 안 누르기(pointerdown 한 번 = 한 번, 단추 클릭도 같은 누름) · 창이 맨 앞일 때 키 치기
  //   규칙은 Dev.tap(3초 동안 개발 ×2, 겹치지 않음). 파편(코드 글자 · +)은 「화면 효과 끄기」 · 움직임 줄이기면 없다(배지만)
  const GLYPHS = ['{', '}', ';', '+', '+', '</>', '=>', '()', '01', '+1', '#', '[]'];
  const calm = () => (G.Desktop && G.Desktop.fxOff && G.Desktop.fxOff()) || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  V.tapAt = (x, y) => {
    const w = V.world;
    if (!w || !w.dev || !Dev().tap) return;
    Dev().tap(w, Date.now());
    V.tapFx(x, y);
  };
  V.tapFx = (x, y) => {
    const E = V.el;
    if (!E || !E.fx || calm() || typeof document === 'undefined') return;
    const r = E.root.getBoundingClientRect();
    if (x == null) {   // 키보드: 개발 중인 칸 막대(없으면 코드 칸) 위 아무 데나
      const tg = E.side.querySelector('.dvs-slot:not(.empty) .dv-prog') || E.code || E.root, b = tg.getBoundingClientRect();
      x = b.left + Math.random() * b.width; y = b.top + b.height / 2;
    }
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const g = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      const el = h('span.dv-tapp' + (g[0] === '+' ? '.plus' : ''), { text: g });
      const k = G.uiScale ? G.uiScale(E.root) : 1;
      el.style.left = ((x - r.left) / k) + 'px'; el.style.top = ((y - r.top) / k) + 'px';
      el.style.setProperty('--dx', Math.round(Math.random() * 120 - 60) + 'px');
      el.style.setProperty('--dy', -Math.round(40 + Math.random() * 70) + 'px');
      el.style.setProperty('--rot', Math.round(Math.random() * 60 - 30) + 'deg');
      E.fx.append(el);
      setTimeout(() => el.remove(), 800);
    }
    while (E.fx.childElementCount > 40) E.fx.firstChild.remove();
  };
  V.installTapKeys = () => {
    if (V.tapKeys || typeof document === 'undefined') return;
    V.tapKeys = true;
    document.addEventListener('keydown', e => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;   // 꾹 누르기 · 단축키는 두드림이 아니다
      const w = V.world, ws = w && w.wm && w.wm.wins && w.wm.wins.devtools;
      if (!ws || !ws.open || ws.min || G.WM.top(w.wm) !== 'devtools') return;
      V.tapAt(null, null);
    });
  };
  // ── 「내 PC」 칩: KPI 줄 끝. 누르면 부품표(바탕화면 내 PC 패널과 같은 조각)가 펼쳐지고 다시 누르면 접힌다(실행 상태) ──
  V.pcOpen = false;
  V.pcToggle = () => { V.pcOpen = !V.pcOpen; if (V.el && V.el.chip) V.el.chip.dataset.key = ''; G.Sfx && G.Sfx.play('click'); if (V.world) V.render(V.world); };
  const pcFrame = w => {
    const E = V.el, DK = G.Desktop, v = DK && DK.envNow ? DK.envNow() : null;
    E.chip.hidden = !v;
    if (!v) { E.pc.hidden = true; return; }
    const st = DK.shownStage(v), c = G.Spec.chip(st, DK.fxOff()), nx = Dev().partNext ? Dev().partNext(w) : null;
    const key = [G.lang, st, c.fps, DK.envSig ? DK.envSig() : w.dev.env, V.pcOpen].join(':');
    if (E.chip.dataset.key === key) return;
    E.chip.dataset.key = key;
    E.chip.replaceChildren(...[ico('pc', 'pc'), h('b', { text: G.t('dev.chip.pc') }), h('small', { text: G.t(c.stageKey) }),
      c.fps ? h('span.de-fps.' + c.cls, { text: c.fps + ' FPS' }) : null, nx && nx.ok ? h('span.dvk-pc-buy', { text: '$' }) : null, h('i.dvk-pc-car', { text: V.pcOpen ? '▴' : '▾' })].filter(Boolean));
    E.chip.classList.toggle('can', !!(nx && nx.ok));   // 다음 부품을 살 수 있으면 칩이 빛난다
    E.chip.setAttribute('aria-expanded', V.pcOpen ? 'true' : 'false');
    E.chip.title = G.t('dev.chip.open'); E.chip.setAttribute('aria-label', G.t('dev.chip.open'));
    E.chip.classList.toggle('open', V.pcOpen);
    E.pc.hidden = !V.pcOpen;
    if (V.pcOpen) E.pc.replaceChildren(...DK.shelfNodes(v));
    // 업그레이드 순간: 칩이 잠깐 빛난다(새 칸 강조는 패널과 같다)
    if (V.pcSt != null && st > V.pcSt) {
      E.chip.classList.remove('dv-new'); void E.chip.getBoundingClientRect(); E.chip.classList.add('dv-new');
      clearTimeout(V.pcGlow); V.pcGlow = setTimeout(() => E.chip.classList.remove('dv-new'), 2400);
    }
    V.pcSt = st;
  };

  // ── 아이콘(그림 SVG 글자) ──
  const ICON = {
    board: '<svg viewBox="0 0 24 24"><path d="M5 5h14M5 10h14M5 15h9M5 20h6"/></svg>',
    tree: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/></svg>',
    stats: '<svg viewBox="0 0 24 24"><path d="M17 5H7l6 7-6 7h10"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2"/></svg>',
  };
  ICON.files = '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';
  ICON.code = '<svg viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16"/></svg>';
  ICON.lock = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  ICON.mail = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6l8.5 7 8.5-7"/></svg>';
  ICON.bolt = '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>';
  ICON.flag = '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>';
  ICON.pc = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16v4"/></svg>';
  ICON.phone = '<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M10.5 18.5h3M3 12h2M19 12h2"/></svg>';
  ICON.moon = '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  const ico = (k, cls) => { const s = h('span.dv-ico' + (cls ? '.' + cls : '')); s.innerHTML = ICON[k]; return s; };

  // 결제 우회가 아직 손대지 않은 첫 요청인가(배포 · 개발 칸 · 배포 대기 어디에도 없다)
  const payFirst = w => !!(Dev().PROJ.payBypass && w.mp2 && w.mp2.owned && !w.mp2.owned.payBypass && !(w.dev.slots || []).some(s => s && s.p === 'payBypass') && !(w.dev.ready || []).includes('payBypass'));
  // ── 틀 ──
  V.mount = (body, w) => {
    V.world = w;
    if (!w.dev) { body.append(h('div.dv-empty', { text: '—' })); return; }
    const u = uiOf(w.dev);
    // 처음: 첫 노드(클럭 조작)를 아직 안 샀으면 도구 트리를 열고 그 노드를 고른다
    // 맨 처음 한 번만(그 뒤는 저장된 탭 그대로): 첫 노드를 아직 안 샀으면 도구 트리를 열고 그 노드를 고른다
    //   결제 우회(2026-12-04 설계서)가 아직이면 먼저 요청 게시판의 그 카드(첫 카드)
    if (!u.seen) { u.seen = true; if (payFirst(w)) { u.tab = 'board'; u.focus = 'payBypass'; } else if (!((w.dev.nodes || {})['spd.clock'] > 0)) { u.tab = 'tree'; u.sel = 'spd.clock'; } }
    const E = V.el = {};
    E.act = h('nav.dv-actbar');
    E.side = h('aside.dv-side');
    E.tabs = h('div.dv-tabs');
    E.bar = h('div.dv-tip');   // 안내 한 줄(첫 노드 · 칸 1 비어 있음 · 게시판 사용법 중 하나)
    E.note = h('div.dv-note');
    E.pane = h('div.dv-pane');
    E.term = h('div.dv-term');
    E.code = G.DevCode ? G.DevCode.mount() : h('div');
    E.ed = h('section.dv-ed', null, E.tabs, E.bar, E.note, E.code, E.pane, E.term);   // 편집기 탭: 코드(칸 1 패치) · 작업실 맵
    // 판매 대시보드(KPI): 돈 · 수익/초 · 사용자(+N/분) · 별점 — 창 맨 위, 늘 보인다
    const kpi = (k, cls) => h('div.dvk' + (cls ? '.' + cls : ''), { 'data-k': k }, h('small.dvk-l'), h('b.dvk-v'), h('span.dvk-s'), k === 'users' ? h('i.dvk-bar', null, h('i')) : null);
    E.chip = h('button.dvk-pc', { type: 'button', title: G.t('dev.chip.open'), 'aria-label': G.t('dev.chip.open'), 'aria-expanded': 'false', onclick: () => V.pcToggle() });
    E.pc = h('div.dv-pc', { hidden: true });
    E.kpi = h('div.dv-kpi', null, kpi('money', 'big'), kpi('income'), kpi('users'), kpi('rating'), E.chip, E.pc);
    E.fx = h('div.dv-fx', { 'aria-hidden': 'true' });
    E.insp = h('aside.dv-insp');
    E.status = h('footer.dv-status');
    E.end = h('div.dv-endwrap');
    E.usb = h('div.dv-usb', { hidden: true }, h('div.dv-usb-in', null,
      ico('phone', 'usb'), h('b', { text: G.t('dev.usb.title') }), h('span', { text: G.t('dev.usb.d') }),
      h('button.dv-usb-go', { type: 'button', onclick: e => { e.stopPropagation(); if (G.Desk && G.Desk.on) G.Desk.connect(); else if (G.Usb && G.Usb.plug(V.world)) { save(); V.sig = null; V.render(V.world); } } }, G.t('desk.usb.on'))));
    E.root = h('div.dv', null, E.kpi, h('div.dv-main', null, E.act, E.side, E.ed, E.insp), E.status, E.end, E.fx, E.usb);
    body.append(E.root);
    E.root.addEventListener('pointerdown', e => V.tapAt(e.clientX, e.clientY));
    V.installTapKeys();
    // 맵 칸 크기가 바뀌면(좁은 · 넓은 배치 전환) 다시 맞춘다
    V.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => {
      if (V.el && V.el.pane.isConnected && V.el.pane.clientWidth > 0 && V.world && uiOf(V.world.dev).tab === 'tree') V.render(V.world);
    }) : null;
    V.watch(true);
    V.sig = null;
    V.render(w);
  };

  const sideView = w => {
    const dev = w.dev, cap = queueCap(dev), qmax = Dev().CFG.queueMax;
    const slots = dev.slots.map((s, i) => {
      const id = s && s.p, nx = id && Dev().next(w, id), gate = nx && Dev().gated(w, id, nx.step);
      // 칸 1+ = 다중 실행기 작은 창: 창 보기 단추(창을 닫아도 칸은 돈다)
      const win = i > 0 && G.DevInst ? h('button.dvs-win', { title: G.t('dev.inst.open'), 'aria-label': G.t('dev.inst.open'), onclick: () => G.DevInst.show(i) }, '▣') : null;
      if (!id || !nx) return h('div.dvs-slot.empty', null, h('div.dvs-sh', null, h('span.dvs-n', { text: G.t('dev.slot.n', { n: i + 1 }) }), h('span.dvs-sp'), win), h('p.dvs-empty', { text: G.t(i > 0 ? 'dev.slot.emptyMini' : 'dev.slot.empty') }));
      return h('div.dvs-slot' + (gate ? '.stall' : '') + (i > 0 ? '.mini' : '') + (i === 0 && Dev().fam(dev, 'dev.focus') > 1 ? '.focus' : ''), { 'data-slot': i },
        h('div.dvs-sh', null, h('span.dvs-n', { text: G.t('dev.slot.n', { n: i + 1 }) }), h('b.dvs-name', { text: F.featName(id) }), h('span.dvs-turbo', { text: G.t('dev.tap.badge', { x: Dev().tapBoost ? Dev().tapBoost(w) : 2 }) }), h('span.dvs-step', { text: nx.fix ? G.t('dev.card.fix', { step: F.stepText(id, nx.step) }) : F.stepText(id, nx.step) }),
          win, h('button.dvs-x', { title: G.t('dev.slot.clear'), 'aria-label': G.t('dev.slot.clear'), onclick: () => V.assign(i, null) }, '×')),
        h('div.dv-prog', null, h('i', { 'data-k': 'fill' })),
        h('div.dvs-nums', null, h('span', { 'data-k': 'pts' }), h('span', { 'data-k': 'rate' })),
        gate ? h('p.dvs-stall', { text: '⚠ ' + F.why(gate) }) : null);
    });
    const qs = [];
    for (let i = 0; i < qmax; i++) {
      const id = dev.queue[i];
      if (i >= cap) qs.push(h('div.dvs-q.locked', null, h('span.dvs-qi', { text: (i + 1) + '' }), h('span', { text: G.t('dev.slot.qLocked', { name: G.t('dev.n.ana.queue'), lv: i + 1 }) })));
      else if (id) qs.push(h('div.dvs-q', null, h('span.dvs-qi', { text: (i + 1) + '' }), h('b', { text: F.featName(id) }), h('button.dvs-x', { 'aria-label': G.t('dev.slot.clear'), onclick: () => V.dequeue(i) }, '×')));
      else qs.push(h('div.dvs-q.free', null, h('span.dvs-qi', { text: (i + 1) + '' }), h('span', { text: G.t('dev.slot.qEmpty') })));
    }
    const run = running(w), logger = Dev().fam(dev, 'logger'), intern = Dev().fam(dev, 'intern');
    // 배포 대기: 다 만든 기능 — 배포 한 번 클릭(자동 배포 노드 전)
    const ready = (dev.ready || []).filter(id => Dev().PROJ[id]);
    const readyEls = ready.length ? [h('div.dvs-sec', null, h('div.dvs-h', null, '▾ ', G.t('dev.slot.ready'), h('small', { text: ready.length + '' }))),
      ...ready.map(id => { const c = Dev().card(w, id); return h('div.dvs-ready', null, h('b', { text: F.featName(id) }), h('span.dvs-step', { text: c && c.step ? F.stepText(id, c.step) : '' }),
        h('button.dvs-ship', { onclick: () => V.ship(id) }, '⇪ ' + G.t('dev.slot.ship'))); })] : [];
    return [
      h('div.dv-cap', null, h('span', { text: G.t('dev.side.title') })),
      ...readyEls,
      h('div.dvs-sec', null, h('div.dvs-h', null, '▾ ', G.t('dev.slot.title'), h('small', { text: dev.slots.length + '' }))), ...slots,
      h('p.dvs-idle' + (run || logger ? '' : '.off'), { text: run ? G.t('dev.slot.runOn') : logger ? G.t('dev.slot.runLogger') : G.t('dev.slot.idleOff') }),
      h('p.dvs-idle.sub' + (intern ? '' : '.off'), { text: intern ? G.t('dev.slot.offOn', { h: F.hours(Dev().CFG.devOffH + Dev().fam(dev, 'dev.offH')) }) : G.t('dev.slot.offOff', { name: G.t('dev.n.ana.intern') }) }),
      h('div.dvs-sec', null, h('div.dvs-h', null, '▾ ', G.t('dev.slot.queue'), h('small', { text: cap + '/' + qmax }))), ...qs,
    ];
  };

  // ── 사이드바: 요청 게시판(편집기 옆 목록 — 카드 한 줄, 고르면 오른쪽 속성 패널) ──
  const boardSide = (w, cards) => [
    h('div.dv-cap', null, h('span', { text: G.t('dev.tab.board') })),
    h('p.dvb-hint', { text: '// ' + G.t('dev.board.hint') }),
    h('div.dvb', null, ...boardView(w, cards)),
  ];
  const stateLabel = (c, dev) => {
    const qi = dev.queue.indexOf(c.id);
    if (qi >= 0) return ['queued', G.t('dev.card.st.queued', { n: qi + 1 })];
    if (c.fix && c.state !== 'gated') return ['fix', G.t('dev.card.st.fix')];
    return [c.state, G.t('dev.card.st.' + c.state)];
  };
  const boardView = (w, cards) => {
    const dev = w.dev, u = uiOf(dev), out = [];
    for (const g of GRPS) {
      const ids = Object.keys(Dev().PROJ).filter(id => Dev().PROJ[id].grp === g);
      if (!ids.length) continue;
      out.push(h('div.dvb-grp', null,
        h('div.dvb-gh', null, h('span.dvb-gname', { text: G.t('dev.board.grp.' + g) })),
        h('div.dvb-cards', null, ...ids.map(id => {
          const c = cards[id], nx = Dev().next(w, id), [st, stTxt] = stateLabel(c, dev);
          const foc = u.focus === id;
          const fullSlots = !dev.slots.some(s => s && s.p == null);
          return h('button.dvb-card.st-' + st + (foc ? '.focus' : '') + (V.flash === id ? '.flash' : ''), { 'data-id': id, onclick: () => V.pick(id) },
            h('div.dvb-top', null, h('b.dvb-name', { text: F.featName(id) }), h('span.dvb-badge.st-' + st, { text: stTxt })),
            h('div.dvb-mid', null, h('span.dvb-step', { text: nx ? (nx.fix ? G.t('dev.card.fix', { step: F.stepText(id, nx.step) }) : F.stepText(id, nx.step)) : G.t('dev.card.allDone') }), h('span.dvb-req', { text: G.t('dev.card.req', { n: G.fmt(c.req) }) })),
            c.state === 'done' ? null : h('div.dv-prog.thin', null, h('i', { 'data-k': 'fill', style: { width: (c.need ? Math.min(100, c.pts / c.need * 100) : 0).toFixed(1) + '%' } })),
            c.state === 'ready' ? h('p.dvb-ship', { text: '⇪ ' + G.t('dev.card.ship') }) : c.state === 'done' ? null : h('p.dvb-fc', { 'data-k': 'fc', text: F.forecast(Dev().forecast(w, id)) }),
            c.state === 'gated' ? h('p.dvb-why', null, ico('lock', 'xs'), F.why(c.why)) : null,
            foc && c.state === 'open' && fullSlots && !dev.queue.includes(id) ? h('p.dvb-again', { text: G.t(queueCap(dev) > 0 ? 'dev.card.againQ' : 'dev.card.againSwap') }) : null);
        }))));
    }
    return out;
  };

  // ── 가운데: 도구 트리 ──
  const treeChips = u => [
    h('div.dvt-chips', null,
      h('button.dvt-chip' + (!u.hl ? '.on' : ''), { onclick: () => { uiOf(V.world.dev).hl = null; changed(); } }, G.t('dev.br.all')),
      ...BR.map(b => h('button.dvt-chip.br-' + b + (u.hl === b ? '.on' : ''), { onclick: () => V.setHl(b) }, h('i'), G.t('dev.br.' + b)))),
  ];
  // 맵 아래 범례(살 수 있음 · 돈 모자람 · 잠김 · 보유 · 미확인)
  const legend = () => h('div.dvt-legend', null, ...['buyable', 'poor', 'locked', 'owned', 'fog'].map(k => h('span.lg.st-' + k, null, h('i'), G.t('dev.state.' + k))));
  // 휴대폰(좁은 화면): 맵 대신 가지별 목록
  V.listMode = pw => (typeof innerWidth === 'number' && innerWidth <= 760) || (pw > 0 && pw < 420);
  // 맵이 칸보다 크면(글이 읽히는 최소 배율) 스크롤: 다시 그려도 보던 자리 그대로, 처음엔 고른 노드(없으면 살 수 있는 노드)를 가운데로
  V.scrollMap = (map, keep) => {
    if (map.scrollWidth <= map.clientWidth + 1 && map.scrollHeight <= map.clientHeight + 1) { V.mapAt = null; return; }
    if (keep) { map.scrollLeft = keep[0]; map.scrollTop = keep[1]; }
    else {
      const u = uiOf(V.world.dev), el = (u.sel && map.querySelector(`.dvm-node[data-id="${u.sel}"]`)) || map.querySelector('.dvm-node.st-buyable') || map.querySelector('.dvm-node');
      if (el) {
        const a = map.getBoundingClientRect(), b = el.getBoundingClientRect(), k = G.uiScale ? G.uiScale(map) : 1;
        map.scrollLeft += (b.left + b.width / 2 - (a.left + a.width / 2)) / k;
        map.scrollTop += (b.top + b.height / 2 - (a.top + a.height / 2)) / k;
      }
    }
    V.mapAt = true;
    map.onscroll = () => { V.mapAt = true; };
  };
  // 목록 한 줄: 가지 글자 · 이름 · 효과(잠겼으면 까닭) · 레벨 · 사기 단추
  const treeRow = (w, id, v, u) => {
    const n = Dev().NODE[id], buyable = v.state === 'buyable';
    const sub = v.state === 'locked' ? F.why(v.why) : v.state === 'max' ? '✓ ' + G.t('dev.insp.max') : F.explain(Dev().explain(w, id)).what;
    const right = buyable ? h('button.dvr-buy', { onclick: ev => { ev.stopPropagation(); V.buy(id); } }, G.t('dev.insp.buy') + ' · ' + (v.cost <= 0 ? G.t('dev.insp.free') : F.money(v.cost)))
      : v.state === 'max' ? null : v.state === 'locked' ? ico('lock', 'xs') : h('span.dvr-cost', { text: F.money(v.cost) });
    return h('div.dvr.dvm-node.br-' + n.br + '.st-' + v.state + (v.lv > 0 ? '.has' : '') + (u.sel === id ? '.sel' : ''), {
      'data-id': id, role: 'button', tabindex: 0, onclick: () => { uiOf(V.world.dev).sel = id; G.Sfx && G.Sfx.play('click'); changed(); },
      onkeydown: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.currentTarget.click(); } },
    },
      h('span.dvr-gly', { text: G.DevTree.GLYPH[n.br] }),
      h('span.dvr-txt', null, h('b.dvr-name', { text: G.t('dev.n.' + id) }), h('small.dvr-sub', { text: sub })),
      h('span.dvr-lv', { text: v.lv + '/' + n.max }),
      right);
  };
  const treeList = (w, views, u) => {
    const fog = G.DevMap.fog(views);
    return h('div.dvr-list', null, ...G.DevMap.listGroups(views, fog, u.hl).map(g => h('section.dvr-grp.br-' + g.br, null,
      h('div.dvr-gh', null, h('i'), h('b', { text: G.t('dev.br.' + g.br) }), h('small', { text: g.ids.filter(id => views[id].lv > 0).length + '/' + Dev().NODES.filter(n => n.br === g.br).length })),
      ...g.ids.map(id => treeRow(w, id, views[id], u)),
      g.fog ? h('div.dvr-fog', null, h('span.dvr-gly', { text: '?' }), h('span', { text: G.t('dev.tree.fog', { n: g.fog }) })) : null)));
  };

  // ── 오른쪽: 속성 패널 ──
  const sec = (title, ...kids) => h('div.dvi-sec', null, h('div.dvi-h', { text: title }), ...kids);
  // 지금 숫자 전 → 후 줄(속성 패널 · 1초마다 그 자리만 고친다 — 잰 개발 속도가 바뀌므로)
  const liveRows = live => (live.length ? [h('div.dvi-now', { text: G.t('dev.insp.now') })] : []).concat(live.map(l => h('div.dvi-eff.live', null,
    h('span.dvi-fam', { text: l.label }), h('span.dvi-ch', null, h('span.now', { text: l.now }), h('span.arr', { text: '→' }), h('b.aft', { text: l.after })))));
  const nodeInsp = (w, id, v) => {
    const n = Dev().NODE[id], u = uiOf(w.dev);
    const head = h('div.dvi-head', null,
      h('div.dvi-tags', null, h('span.dvi-br.br-' + n.br, { text: G.t('dev.br.' + n.br) }), h('span.dvi-lv', { text: G.t('dev.insp.lv', { lv: v.lv, max: n.max }) }),
        v.state !== 'max' ? h('span.dvi-tier', { text: 'T' + v.tier }) : null, n.cap ? h('span.dvi-cap', { text: G.t('dev.insp.cap') }) : null),
      h('h3.dvi-name', { text: G.t('dev.n.' + id) }),
      h('p.dvi-joke', { text: '“' + G.t('dev.n.' + id + '.d') + '”' }));
    const parts = [head];
    // 효과: 「사면 무엇이 달라지나」 한 줄(주) + 지금 세계 숫자 전 → 후
    const ex = F.explain(Dev().explain(w, id));
    if (v.state === 'max') { parts.push(h('div.dvi-max', { text: '✓ ' + G.t('dev.insp.max') }), h('p.dvi-what.done', { text: ex.what })); return parts; }
    parts.push(h('div.dvi-sec.eff', null, h('div.dvi-h', { text: G.t('dev.insp.eff', { lv: v.lv + 1 }) }), h('p.dvi-what', { text: ex.what }),
      h('div.dvi-live', { 'data-id': id }, ...liveRows(ex.live))));
    if (v.reqs.length || v.later !== undefined) {
      const rows = v.reqs.map(r => h('div.dvi-req' + (r.ok ? '.ok' : '.no'), null, h('span.mk', { text: r.ok ? '✓' : '✗' }), h('span', { text: G.t(r.key, r.vars) })));
      if (v.later !== undefined) rows.push(h('div.dvi-later', null, h('span.mk', { text: '↳' }), h('span', { text: v.later ? G.t('dev.insp.later', { cond: G.t(v.later.key, v.later.vars) }) : G.t('dev.insp.laterNone') })));
      parts.push(sec(G.t('dev.insp.reqs'), ...rows));
    }
    const free = v.cost <= 0;
    const big = Dev().panelOnly(w, id);
    parts.push(h('div.dvi-buy', null,
      h('div.dvi-cost', null, h('small', { text: G.t('dev.insp.cost') }), h('b', { text: free ? G.t('dev.insp.free') : F.money(v.cost) })),
      h('button.dvi-btn' + (v.state === 'buyable' ? '.go' : ''), { disabled: v.state !== 'buyable', onclick: () => V.buy(id) }, G.t('dev.insp.buy'))));
    if (v.state === 'locked') parts.push(h('p.dvi-why.lock', null, ico('lock', 'xs'), F.why(v.why)));
    else if (v.state === 'poor' || v.state === 'owned') parts.push(h('p.dvi-why', { text: G.t('dev.insp.need', { n: F.money(Math.max(0, v.cost - (w.dev.money || 0))) }) }));
    else if (u.sel === id) parts.push(h('p.dvi-tip', { text: G.t(big ? 'dev.insp.panelOnly' : 'dev.insp.dbl') }));
    return parts;
  };
  const cardInsp = (w, id, c) => {
    const dev = w.dev, nx = Dev().next(w, id), f = G.MP.feat(id), [st, stTxt] = stateLabel(c, dev);
    const P = Dev().PROJ[id];
    const parts = [h('div.dvi-head', null,
      h('div.dvi-tags', null, h('span.dvi-br.grp', { text: G.t('dev.board.grp.' + P.grp) }), h('span.dvb-badge.st-' + st, { text: stTxt })),
      h('h3.dvi-name', { text: F.featName(id) }),
      h('p.dvi-joke', { text: G.t(f.descKey) }))];
    if (nx) parts.push(sec(G.t('dev.insp.next'), h('div.dvi-eff', null, h('span.dvi-fam', { text: F.stepText(id, nx.step) }), h('b.aft', { text: G.fmt(Math.floor(c.pts)) + ' / ' + G.fmt(c.need) }))));
    // 예상: 개발 시간 · 출시하면 사용자 · 수익(지금 세계 기준)
    const fc = c.state !== 'done' && c.state !== 'ready' ? Dev().forecast(w, id) : null;
    if (fc) {
      const row = (k, v) => h('div.dvi-eff', null, h('span.dvi-fam', { text: G.t(k) }), h('b.aft', { text: v }));
      parts.push(sec(G.t('dev.insp.fc'), row('dev.insp.fcTime', fc.sec == null ? G.t('dev.live.none') : F.eta(fc.sec)),
        row('dev.insp.fcUsers', '+' + G.fmt(Math.round(fc.users))), row('dev.insp.fcMoney', '+' + F.cash(fc.money) + G.t('dev.top.perSec')),
        fc.capped ? h('p.dvi-why', { text: G.t(fc.full ? 'dev.insp.fcFull' : 'dev.insp.fcCap') }) : null));
    }
    if (c.state === 'ready') parts.push(h('div.dvi-btns', null, h('button.dvi-btn.go', { onclick: () => V.ship(id) }, '⇪ ' + G.t('dev.slot.ship'))));
    if (c.state === 'gated') parts.push(h('p.dvi-why.lock', null, ico('lock', 'xs'), F.why(c.why)));
    if (c.state === 'open' && !dev.queue.includes(id)) {
      const btns = dev.slots.map((s, i) => h('button.dvi-btn' + (s && s.p == null ? '.go' : ''), { onclick: () => V.assign(i, id) }, G.t(s && s.p ? 'dev.insp.swap' : 'dev.insp.assign', { n: i + 1 })));
      if (queueCap(dev) > 0) btns.push(h('button.dvi-btn', { onclick: () => V.enqueue(id) }, G.t('dev.insp.queue')));
      parts.push(h('div.dvi-btns', null, ...btns));
    }
    return parts;
  };

  // ── 사건 카드(편집기 위 띠) ──
  const eventCard = w => {
    const dev = w.dev, id = dev.ev && dev.ev.cur, e = id && Dev().EVENT[id];
    if (!e) return null;
    const opt = k => h('button.dve-opt.o-' + k, { onclick: () => V.choose(k) },
      h('span.dve-key', { text: k.toUpperCase() }),
      h('span.dve-otxt', null, h('b', { text: G.t('dev.ev.' + id + '.' + k) }),
        h('span.dve-chips', null, ...F.evEffs(id, k, dev).map(c => h('i.dve-chip.' + c.cls, { text: c.text })))));
    const cm = id !== 'ending' && Dev().fam(dev, 'cm');
    return h('div.dv-event' + (id === 'ending' ? '.ending' : ''), null,
      h('div.dve-head', null, ico(id === 'ending' ? 'flag' : 'bolt', 'ic'), h('span.dve-tag', { text: G.t('dev.ev.title') }), h('b.dve-title', { text: G.t('dev.ev.' + id) })),
      h('p.dve-desc', { text: G.t('dev.ev.' + id + '.d') }),
      h('div.dve-opts', null, opt('a'), opt('b')),
      h('p.dve-foot', { 'data-k': cm ? 'cm' : null, text: id === 'ending' ? G.t('dev.ev.cmEnd') : cm ? '' : G.t('dev.ev.wait') }));
  };
  // 게임사 대응 단계 글(편지): 가장 최근 것 하나를 펼쳐 둔다(닫으면 한 줄로)
  const letterKey = m => m.k + '@' + m.at;
  const letterView = m => h('div.dv-letter', null,
    h('div.dvl-env', null, ico('mail', 'ic')),
    h('div.dvl-body', null,
      h('div.dvl-head', null, h('b.dvl-subj', { text: G.t(m.k) }), h('span.dvl-stage', { text: m.k.slice(-1) + ' / 5' })),
      h('div.dvl-from', { text: G.t('dev.mail.from') }),
      h('p.dvl-text', { text: G.t(m.k + '.b') })),
    h('button.dvs-x', { 'aria-label': 'close', onclick: () => V.letterOk(letterKey(m)) }, '×'));
  // ── 엔딩 화면(창 전체를 덮는다, 닫고 계속 놀 수 있다) ──
  const endView = w => {
    const dev = w.dev, pick = (dev.ev && dev.ev.last && dev.ev.last.ending) === 'a' ? 'a' : 'b';
    const kh = dev.career && dev.career.knowhow > 0;
    const soon = [1, 2, 3].map(i => h('div.dve-soon', null, h('span.dve-sq', { text: '?' }), h('b', { text: G.t('mp.soon.' + i) }), h('i.dve-chip.soon', { text: G.t('mp.soonTag') })));
    return h('div.dv-end.p-' + pick, { role: 'dialog' },
      h('div.dvend-card', null,
        h('div.dvend-log', null, h('code', { text: '> ' + G.t('app.fantasy') + ' — chapter_1 … ' }), h('code.ok', { text: 'exit 0' })),
        h('div.dvend-kick', { text: G.t('dev.end.kicker') }),
        h('h2.dvend-title', { text: G.t('dev.end.title.' + pick) }),
        h('p.dvend-text', { text: G.t('dev.ev.ending.r' + pick) }),
        h('div.dvend-h', { text: G.t('dev.end.stats') }),
        h('div.dvend-stats', null, ...F.endStats(dev).map(([k, v]) => h('div.dvend-st', null, h('b', { text: v }), h('small', { text: G.t('dev.end.st.' + k) })))),
        h('div.dvend-h', { text: G.t('dev.end.next') + ': ' + G.t('mp.soonTag') }),
        h('div.dvend-soon', null, ...soon),
        h('p.dvend-note', { text: kh ? G.t('dev.end.knowhow', { n: G.fmt(dev.career.knowhow), m: r2(Dev().knowhowRate(dev.career.knowhow)) }) : G.t('dev.end.nextNote') }),
        h('div.dvend-btns', null, h('button.dvi-btn.go', { onclick: () => V.endOpen(false) }, G.t('dev.end.keep')))));
  };

  const statusItem = (k, cls) => h('span.dvst' + (cls ? '.' + cls : ''), { 'data-k': k });

  V.render = w => {
    const E = V.el;
    if (!E || !w.dev) return;
    V.watch(true);
    const dev = w.dev, u = uiOf(dev);
    const views = {};
    let nsig = '';
    for (const n of Dev().NODES) { const v = Dev().nodeView(w, n.id); views[n.id] = v; nsig += v.state[0] + v.lv; }
    const cards = {};
    let csig = '';
    for (const id in Dev().PROJ) { const c = Dev().card(w, id); cards[id] = c; csig += id + c.state + (c.why ? c.why.key : '') + ';'; }
    const mp = w.mp2 || {};
    const run = running(w);
    const psz = u.tab === 'tree' ? [E.pane.clientWidth, E.pane.clientHeight] : [0, 0];
    const list = u.tab === 'tree' && V.listMode(psz[0]);
    const sig = JSON.stringify([G.lang, u, list, nsig, csig, psz.map(v => Math.round(v / 8)), dev.slots.map(s => s && s.p), dev.queue, mp.owned, mp.caps, mp.broken, (dev.inbox || []).length, dev.ev && dev.ev.cur, dev.ended, run, !!V.offline, V.flash,
      Math.floor(Math.log2(Dev().income(w) * 3600 + 1) * 2)]);   // 1시간 수입(두 번 누르기 문턱)은 굵게만 — 프레임마다 다시 그리지 않게
    if (sig !== V.sig) {
      V.sig = sig;
      E.root.className = 'dv tab-' + u.tab + ' side-' + u.side + (u.stats ? ' stats-on' : '') + (list ? ' tree-list' : '');
      const nReady = (dev.ready || []).filter(id => Dev().PROJ[id]).length;
      E.act.replaceChildren(
        h('button.dv-ab' + (u.tab === 'board' && u.side === 'files' ? '.on' : ''), { title: G.t('dev.side.title'), 'aria-label': G.t('dev.side.title'), onclick: () => V.setSide('files') }, ico('files'),
          nReady ? h('i.dv-ab-badge', { text: nReady + '' }) : null),
        h('button.dv-ab' + (u.tab === 'board' && u.side === 'board' ? '.on' : ''), { title: G.t('dev.tab.board'), 'aria-label': G.t('dev.tab.board'), onclick: () => V.setSide('board') }, ico('board')),
        h('button.dv-ab' + (u.tab === 'tree' ? '.on' : ''), { title: G.t('dev.tab.tree'), 'aria-label': G.t('dev.tab.tree'), onclick: () => V.setTab('tree') }, ico('tree')),
        h('span.dv-ab-sp'),
        h('button.dv-ab' + (u.stats ? '.on' : ''), { title: G.t('dev.stats.btn'), 'aria-label': G.t('dev.stats.btn'), onclick: () => V.toggleStats() }, ico('stats')));
      // 편집기 탭: 칸 1이 고치는 파일(개발 중이면 ● 수정됨) · 작업실 맵
      const busy = !!(dev.slots[0] && dev.slots[0].p);
      E.tabs.replaceChildren(
        h('button.dv-tab.code' + (u.tab === 'board' ? '.on' : '') + (busy ? '.dirty' : ''), { onclick: () => V.setTab('board') },
          ico('code', 'sm'), h('span', { text: G.DevCode ? G.DevCode.tabName(w) : 'sim.js' }), h('em.dv-dot', { text: busy ? '●' : '' })),
        h('button.dv-tab' + (u.tab === 'tree' ? '.on' : ''), { onclick: () => V.setTab('tree') }, ico('tree', 'sm'), h('span', { text: G.t('dev.tab.tree') }), h('em', { text: '.map' })),
        h('span.dv-tabs-sp'), ...(u.tab === 'tree' ? treeChips(u) : []));
      const sideKeep = E.side.scrollTop, sideWas = E.side.dataset.v, sideNow = u.tab === 'board' && u.side === 'board' ? 'board' : 'files';
      E.side.replaceChildren(...(sideNow === 'board' ? boardSide(w, cards) : sideView(w)));
      E.side.dataset.v = sideNow;
      if (sideWas === sideNow) E.side.scrollTop = sideKeep;
      // 안내 한 줄: 첫 노드 안내 > 칸 1 비어 있음(게시판) > 게시판 사용법. 트리 탭은 첫 노드 안내만
      const first = !((dev.nodes || {})['spd.clock'] > 0), idle = !(dev.slots[0] && dev.slots[0].p), pay = payFirst(w);
      if (pay) E.bar.replaceChildren(h('span.dv-tip-ic', { text: '▸' }), h('span.dv-tip-t', { text: G.t('dev.hint.pay', { name: F.featName('payBypass') }) }),
        ...(u.tab !== 'board' ? [h('button.dv-go', { onclick: () => { const x = uiOf(V.world.dev); x.tab = 'board'; x.focus = 'payBypass'; changed(); } }, G.t('dev.tab.board') + ' →')] : []));
      else if (first) E.bar.replaceChildren(h('span.dv-tip-ic', { text: '▸' }), h('span.dv-tip-t', { text: G.t('dev.hint.first', { name: G.t('dev.n.spd.clock') }) }),
        ...(u.tab !== 'tree' ? [h('button.dv-go', { onclick: () => { const x = uiOf(V.world.dev); x.tab = 'tree'; x.sel = 'spd.clock'; changed(); } }, G.t('dev.tab.tree') + ' →')] : []));
      else E.bar.replaceChildren();
      E.bar.className = 'dv-tip' + (first || pay ? ' hint' : '');
      // 알림 띠: 오프라인 수입
      E.note.replaceChildren();
      if (V.offline) {
        const r = V.offline;
        E.note.append(h('div.dv-notice', null, ico('moon', 'ic'),
          h('span', { text: G.t('dev.offline.msg', { t: F.dur(r.sec), m: F.money(r.money), d: r.devSec > 0 ? F.dur(r.devSec) : G.t('dev.offline.none') }) }),
          h('small', { text: G.t('dev.offline.cap', { h: Dev().CFG.offlineH + Dev().fam(dev, 'offline.h') }) }),
          h('button.dvs-x', { 'aria-label': 'close', onclick: () => { V.offline = null; V.sig = null; V.render(V.world); } }, '×')));
      }
      // 버전 비교기: 다음 패치에 깨질 기능 미리 보기
      const pv = Dev().patchPreview(w);
      if (pv) E.note.append(h('div.dv-notice.pv', { 'data-k': 'pv' }, ico('bolt', 'ic'), h('span', { 'data-k': 'pvt', text: F.preview(pv) })));
      // 사건 카드가 맨 위
      const evc = eventCard(w);
      if (evc) E.note.append(evc);
      // 수신함: 가짜 점검 공지 · 게임사 편지(판타지 우편이 아니다) — 최근 3통(사건이 떠 있으면 1통)
      const inbox = Array.isArray(dev.inbox) ? dev.inbox : [];
      const lastLetter = inbox.filter(m => m && typeof m.k === 'string' && m.k.indexOf('dev.mail.stage') === 0).pop();
      for (const m of inbox.slice(evc ? -1 : -3).reverse()) {
        if (!m || typeof m.k !== 'string') continue;
        if (m === lastLetter && !evc && u.letterOk !== letterKey(m)) { E.note.append(letterView(m)); continue; }   // 사건이 떠 있으면 편지는 한 줄로
        const names = (Array.isArray(m.ids) ? m.ids : []).map(F.featName).join(', ');
        E.note.append(h('div.dv-notice.mail', null, ico(m.k.indexOf('dev.mail.stage') === 0 ? 'mail' : 'moon', 'ic'), h('span', { text: G.t(m.k, { n: names || '-' }) })));
      }
      if (u.tab === 'tree' && list) {
        const keep = E.pane.scrollTop;
        E.pane.replaceChildren(treeList(w, views, u));
        E.pane.scrollTop = keep;
      } else if (u.tab === 'tree') {
        const hint = first ? { id: 'spd.clock' } : null, old = E.pane.querySelector('.dvt-map');
        const keep = old && V.mapAt ? [old.scrollLeft, old.scrollTop] : null;
        const map = h('div.dvt-map', null, G.DevTree.render(views, u, hint, V.pickNode, { w: psz[0] - 12, h: psz[1] - 8 }));
        E.pane.replaceChildren(map, legend());
        V.scrollMap(map, keep);
      } else E.pane.replaceChildren();   // 게시판은 사이드바로 옮겼다 — 가운데는 코드 편집기(E.code)
      // 속성 패널
      let insp;
      if (u.tab === 'tree') insp = u.sel ? nodeInsp(w, u.sel, views[u.sel]) : [h('p.dvi-none', { text: G.t('dev.insp.none') })];
      else insp = u.focus ? cardInsp(w, u.focus, cards[u.focus]) : [h('p.dvi-none', { text: G.t('dev.insp.noneCard') })];
      E.insp.replaceChildren(h('div.dv-cap', null, h('span', { text: G.t('dev.insp.title') })), h('div.dvi-body', null, ...insp));
      const log = V.log || [];
      E.term.replaceChildren(h('div.dv-cap', null, h('span', { text: G.t('dev.stats.title') }), h('button.dvs-x', { 'aria-label': 'close', onclick: () => V.toggleStats() }, '×')),
        h('div.dvx-log', { 'aria-live': 'polite' }, ...log.map((l, i) => h('code' + (i === log.length - 1 ? '.last' : ''), { text: '$ ' + l }))),
        h('div.dvx', null, h('code', { 'data-k': 'ana' }), h('code', { 'data-k': 'money' })));
      // 상태 표시줄: 게임 연결 · 개발 속도만(돈 · 수익 · 사용자 · 별점은 위 대시보드에만)
      E.status.replaceChildren(
        h('span.dvst.attach', { 'data-k': 'run' }), statusItem('ana'),
        h('span.dvst-sp'), statusItem('pos', 'dim'), statusItem('offline', 'dim'),
        ...(dev.ended ? [h('button.dvst.btn.end', { onclick: () => V.endOpen(true) }, '⚑ ' + G.t('dev.end.reopen'))] : []),
        h('button.dvst.btn' + (u.stats ? '.on' : ''), { onclick: () => V.toggleStats() }, 'Σ ' + G.t('dev.stats.btn')));
      E.end.replaceChildren(...(dev.ended && u.endOpen ? [endView(w)] : []));
    }
    // ── 프레임마다 ──
    const tapMul = Dev().tapMul ? Dev().tapMul(w, Date.now()) : 1, runMul = Dev().runMul(w, run) * tapMul;
    E.root.classList.toggle('turbo', tapMul > 1 && runMul > 0);
    if (tapMul > 1) { const bt = G.t('dev.tap.badge', { x: tapMul }); for (const el of E.root.querySelectorAll('.dvs-turbo')) if (el.textContent !== bt) el.textContent = bt; }   // ×2 → ×3 → ×4(두드리기 노드)
    // 처음 한 번: 칸에서 개발이 돌기 시작하면 「두드리면 빨라져요」
    if (!u.tapHint && runMul > 0 && dev.slots.some(s => s && s.p) && (dev.nodes || {})['spd.clock'] > 0 && E.root.offsetParent !== null) {
      u.tapHint = true; save();
      toast(G.t('dev.tap.hint'), 'unlock');
    }
    pcFrame(w);
    dev.slots.forEach((s, i) => {
      const el = E.side.querySelector(`[data-slot="${i}"]`), id = s && s.p, nx = id && Dev().next(w, id);
      if (!el || !nx) return;
      const pts = (dev.prog && dev.prog[nx.key]) || 0, r = Dev().gated(w, id, nx.step) ? 0 : Dev().slotRate(w, i, id) * runMul;
      el.querySelector('[data-k=fill]').style.width = Math.min(100, pts / nx.need * 100).toFixed(1) + '%';
      el.querySelector('[data-k=pts]').textContent = G.fmt(Math.floor(pts)) + ' / ' + G.fmt(nx.need);
      el.querySelector('[data-k=rate]').textContent = r > 0 ? G.t('dev.slot.perSec', { n: F.rate(r) }) + ' · ' + F.eta(Math.max(0, nx.need - pts) / r) : G.t('dev.slot.stop');
    });
    if (u.tab === 'board') for (const id in cards) {
      const c = cards[id], el = c.pts > 0 && E.side.querySelector(`.dvb-card[data-id="${id}"] [data-k=fill]`);
      if (el) el.style.width = Math.min(100, c.pts / c.need * 100).toFixed(1) + '%';
    }
    // 1초마다: 카드 예상 줄(남은 시간이 준다) · 패치 미리 보기 시간
    if (Date.now() - (V.fcAt || 0) > 1000) {
      V.fcAt = Date.now();
      if (u.tab === 'board') for (const id in cards) {
        const el = E.side.querySelector(`.dvb-card[data-id="${id}"] [data-k=fc]`);
        if (el) el.textContent = F.forecast(Dev().forecast(w, id));
      }
      const pe = E.note.querySelector('[data-k=pvt]');
      if (pe) pe.textContent = F.preview(Dev().patchPreview(w));
    }
    const st = Dev().statsLine(w), q = k => E.status.querySelector(`[data-k=${k}]`);
    // 판매 대시보드: 글이 바뀔 때만 고친다
    const kp = (k, l, v, sub, cls) => {
      const el = E.kpi.querySelector(`[data-k=${k}]`);
      if (!el) return;
      const set = (sel, t) => { const x = el.querySelector(sel); if (x.textContent !== t) x.textContent = t; };
      set('.dvk-l', l); set('.dvk-v', v); set('.dvk-s', sub);
      const pp = V.pops && V.pops[k], c = 'dvk' + (k === 'money' ? ' big' : '') + (cls ? ' ' + cls : '') + (pp && Date.now() < pp.until ? ' pop' : '') + (v.length >= 10 ? ' long' : '');   // 긴 수(뻥튀기 경제)는 글자를 줄인다
      if (el.className !== c) el.className = c;
    };
    const ur = Dev().usersRate(w) * 60, tgt = Dev().usersTarget(w);
    kp('money', G.t('dev.kpi.money'), F.money(dev.money || 0), G.t('dev.kpi.earned', { n: F.money((dev.stats && dev.stats.earned) || 0) }));
    kp('income', G.t('dev.kpi.income'), '+' + F.cash(st.money.total) + G.t('dev.top.perSec'), G.t('dev.kpi.price', { n: F.cash(st.money.price) }));
    // 사용률 칸: 본편 플레이어 중 내 트레이너를 쓰는 비율(100% = 엔딩) · 작은 줄 = 사용자 / 본편 · 변화/분 · 얇은 막대
    const us = F.usage(dev.users || 0, Dev().basePlayersOf ? Dev().basePlayersOf(w) : Dev().CFG.basePlayers);
    kp('users', G.t('dev.kpi.users'), us.v,
      us.sub + (us.pct < 100 && Math.abs(ur) >= 0.5 ? ' · ' + (ur > 0 ? '+' : '−') + G.fmt(Math.round(Math.abs(ur))) + G.t('dev.kpi.perMin') : ''), us.pct < 100 && ur >= 0.5 ? 'up' : ur <= -0.5 ? 'down' : '');
    const ue = E.kpi.querySelector('[data-k=users]'), bar = ue && ue.querySelector('.dvk-bar > i'), tip = G.t('dev.kpi.target', { n: G.fmt(Math.round(tgt)) });
    if (bar && bar.style.width !== us.pct + '%') bar.style.width = us.pct + '%';
    if (ue && ue.title !== tip) ue.title = tip;
    kp('rating', G.t('dev.kpi.rating'), '★ ' + (Math.round((dev.rating || 0) * 10) / 10).toFixed(1), G.t('dev.kpi.crash', { n: G.fmt((w.mp2 && w.mp2.crashes) || 0) }), (dev.rating || 0) < 3 ? 'down' : '');
    if (G.DevCode) G.DevCode.frame(w, typeof document !== 'undefined' && !document.hidden && E.root.offsetParent !== null);
    const usbOff = !!(G.Usb && !G.Usb.on(w));
    const runT = G.t(run ? 'dev.attach.on' : usbOff ? 'dev.attach.usb' : 'dev.attach.off');
    // 책상 장면: 핸드폰이 빠져 있으면 「기기를 연결하세요」 덮개(단추 = USB 꽂기)
    if (E.usb.hidden !== !usbOff) E.usb.hidden = !usbOff;
    if (usbOff && E.usb.dataset.l !== G.lang) {   // 언어가 바뀌면 덮개 글도
      E.usb.dataset.l = G.lang;
      E.usb.querySelector('b').textContent = G.t('dev.usb.title'); E.usb.querySelector('.dv-usb-in > span:not(.dv-ico)').textContent = G.t('dev.usb.d'); E.usb.querySelector('.dv-usb-go').textContent = G.t('desk.usb.on');
    }
    if (q('run').textContent !== runT) q('run').textContent = runT;
    q('run').classList.toggle('off', !run);
    q('ana').textContent = G.t('dev.top.ana', { r: F.rate(st.dev.total * runMul) });
    const lv = E.insp.querySelector('.dvi-live');
    if (lv && Date.now() - (V.liveAt || 0) > 1000) {
      V.liveAt = Date.now();
      const id = lv.getAttribute('data-id'), x = Dev().NODE[id] && Dev().explain(w, id);
      if (x) { const rows = liveRows(F.explain(x).live), key = rows.map(r => r.textContent).join('|'); if (key !== lv.dataset.key) { lv.dataset.key = key; lv.replaceChildren(...rows); } }
    }
    const cp = G.DevCode && G.DevCode.st && G.DevCode.st.pos, pt = (cp ? G.t('dev.code.pos', { ln: cp.ln, col: cp.col }) + ' · ' : '') + 'UTF-8 · JavaScript';
    if (q('pos').textContent !== pt) q('pos').textContent = pt;
    q('offline').textContent = G.t('dev.top.offline', { h: Dev().CFG.offlineH + Dev().fam(dev, 'offline.h') });
    // 산 직후: 바뀐 칸은 잠깐 「전 → 후」로 반짝, 터미널에 빌드 줄
    const tn = Date.now();
    for (const k in V.pops || {}) {
      // 수익 · 사용자 변화는 대시보드 칸 아래 줄에, 개발 속도 · 오프라인은 상태 표시줄에
      const kq = E.kpi.querySelector(`[data-k=${k}]`), p = V.pops[k], el = kq ? kq.querySelector('.dvk-s') : q(k);

      if (tn < p.until) { if (el) { el.textContent = p.txt; el.classList.add('pop'); } }
      else { if (el) el.classList.remove('pop'); delete V.pops[k]; }
    }
    E.root.classList.toggle('log-on', tn < (V.logUntil || 0));
    if (u.stats) {
      const t = F.stats(st);
      E.term.querySelector('[data-k=ana]').textContent = '› ' + t.ana;
      E.term.querySelector('[data-k=money]').textContent = '› ' + t.money;
    }
    // 커뮤니티 관리자 자동 응답까지 남은 시간
    const cmEl = E.note.querySelector('[data-k=cm]');
    if (cmEl && dev.ev && dev.ev.cur) {
      const left = Math.max(0, 120 - ((dev.t && dev.t.online) || 0) + (dev.ev.at || 0)), pk = dev.ev.last && dev.ev.last[dev.ev.cur] === 'b' ? 'b' : 'a';
      cmEl.textContent = G.t('dev.ev.cm', { t: Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'), pick: G.t('dev.ev.' + dev.ev.cur + '.' + pk) });
    }
    V.tgt = Dev().usersTarget(w);
  };

  V.onEvents = (events, w) => {
    // 템포: 「새로운 것」이 된 사건은 카드 · 큰 순간이 맡는다(같은 일을 작은 알림으로 한 번 더 띄우지 않는다)
    const nov = new Set(), items = [];
    if (Dev().novOf) for (const e of events) { const it = Dev().novOf(w, e); if (it) { nov.add(e); items.push(it); } }
    const toastRaw = toast;
    for (const e of events) {
      const toast = nov.has(e) ? () => {} : toastRaw;
      if ((e.type === 'devReady' || e.type === 'devDone') && G.DevCode) G.DevCode.done(e.id, e);
      if (e.type === 'devReady') {
        toast(G.t('dev.toast.ready', { name: F.featName(e.id) + (e.step > 1 ? ' ' + F.stepText(e.id, e.step) : '') }), 'unlock');
        G.Sfx && G.Sfx.play('unlock');
        V.sig = null;
      } else if (e.type === 'devSpdAuto') toast(G.t('dev.toast.spdAuto'));
      else if (e.type === 'devDone') {
        const n = Math.max(0, Math.round(Dev().usersTarget(w) - (V.tgt || 0)));
        toast(G.t('dev.toast.done', { name: F.featName(e.id) + (e.step > 1 ? ' ' + F.stepText(e.id, e.step) : ''), n: G.fmt(n) }), 'unlock');
        G.Sfx && G.Sfx.play('unlock');
        V.sig = null;
      } else if (e.type === 'devBuy') {
        toast(G.t('dev.toast.buy', { name: G.t('dev.n.' + e.id), lv: e.lv }), 'unlock');
        if (e.id === 'ana.multi' && G.DevInst && G.DevInst.sync(w) > 0) toast(G.t('dev.toast.multi', { n: w.dev.slots.length }), 'unlock');
      }
      else if (e.type === 'devEv') {
        toast(G.t('dev.toast.ev', { name: G.t('dev.ev.' + e.id) }), e.id === 'ending' ? 'unlock' : null);
        G.Sfx && G.Sfx.play('unlock');
        V.sig = null;
      } else if (e.type === 'devEvAuto') {
        toast(G.t('dev.toast.evAuto', { name: G.t('dev.ev.' + e.id), pick: G.t('dev.ev.' + e.id + '.' + e.pick) }));
        if (e.eff && e.eff.meme) toast(G.t('dev.toast.meme'), 'unlock');
        V.sig = null;
      } else if (e.type === 'devStage') { toast(G.t('dev.toast.stage', { n: e.stage }), 'bad'); V.sig = null; }
      else if (e.type === 'devVote') toast(G.t('dev.toast.vote', { n: G.fmt(Math.round(e.n)) }), 'unlock');
      else if (e.type === 'devBurst') toast(G.t('dev.toast.burst', { n: G.fmt(Math.round(e.n)) }));
      else if (e.type === 'devRating') toast(G.t('dev.toast.rating', { d: (Math.round(e.d * 100) / 100).toFixed(2) }), 'bad');
    }
    if (items.length && G.DevNov) G.DevNov.push(items, w);
  };

  V.app = {
    id: 'devtools', titleKey: 'dev.name', icon: 'desk_devtools', glyph: '⌨', rect: (vw, vh) => G.WM.layout(vw, vh).devtools,
    mount: (body, w) => V.mount(body, w), render: w => V.render(w), relabel: w => { V.sig = null; V.render(w); },
    onClose: () => V.watch(false),
  };
})();
