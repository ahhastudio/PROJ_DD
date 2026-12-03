'use strict';
// 모험 탭: 입구 카드(첨탑 · 진영 첨탑 · 심층 탐사 · 결투장 · 전술 시험 · 거대 마수 사냥 · 원정 수첩 · 동반수 · 모드 상점 · 의뢰 게시판 · 유대 · 임무 · 출석 · 상점 · 우편 · VIP)와 그 화면들.
// 화면은 A.register(id, mod)로 등록한다 — mod = { mount(V, host) 한 번, render(V, w, host) 매번, enter?(V, arg), leave?(V), beforeLeave?(V, proceed), dot?(fan, now), info?(fan, now) }.
// 화면이 아직 등록되지 않은 카드는 「곧 열려요」 알림만 띄운다(Task 8이 상점 · 임무 · 우편 · 출석 · VIP 화면을 등록한다).
G.FanAdv = G.FanAdv || {};
(() => {
  const A = G.FanAdv, h = G.h;
  A.page = null; A.arg = null; A.from = null;
  A.screens = A.screens || {};
  A.register = (id, mod) => { A.screens[id] = mod; };

  // 카드: unlock = G.Fan.UNLOCK 열쇠(없으면 늘 열림) · screen = 여는 화면(기본 id) · arg = 화면에 넘길 값
  //   dot(fan, now) · info(fan, now) = 빨간 점 · 한 줄 설명(없으면 화면 mod.dot · 기본 설명 키)
  const FD = G.FD;
  // 「3시간 12분」 · 「4일 22시간」 꼴(분 단위라 카드 서명이 1분에 한 번만 바뀐다)
  const hm = A.hm = sec => {
    const m = Math.max(0, Math.ceil(sec / 60)), hh = Math.floor(m / 60);
    return hh >= 24 ? G.t('fan.ui.dh', { d: Math.floor(hh / 24), h: hh % 24 }) : G.t('fan.ui.hm', { h: hh, m: m % 60 });
  };
  A.CARDS = [
    // 자동 관리(view_automgr.js): 늘 열림. 빨간 점 = 새 기록
    { id: 'autoMgr', icon: 'auto', color: '#4a6ee0' },
    { id: 'spire', icon: 'spire', color: '#7b6cf0', unlock: 'spire', arg: 'main',
      dot: (fan, now) => G.Fan.spireReady(fan, 'main', now),
      info: fan => G.t('fan.adv.floorN', { n: (fan.spire ? fan.spire.main : 0) }) },
    { id: 'spireFaction', icon: 'spire', color: '#2fa38a', unlock: 'spireFaction', screen: 'spire', arg: 'faction',
      dot: (fan, now) => FD.BASE_FACTIONS.some(k => G.Fan.spireReady(fan, k, now)),
      info: (fan, now) => G.t('fan.adv.leftAll', { n: FD.BASE_FACTIONS.reduce((a, k) => a + G.Fan.spireLeft(fan, k, now), 0) }) },
    // 3단계 모드: 빨간 점 · 한 줄 설명은 화면 mod.dot · mod.info(view_delve · view_duel · view_puzzle · view_hunt)
    { id: 'delve', icon: 'delve', color: '#8a5a2e', unlock: 'delve' },
    { id: 'duel', icon: 'duel', color: '#d2483c', unlock: 'duel' },
    { id: 'puzzle', icon: 'puzzle', color: '#3fa6b8', unlock: 'puzzle' },
    { id: 'hunt', icon: 'hunt', color: '#6b8a2e', unlock: 'hunt' },
    // 원정 수첩 · 동반수 · 모드 상점(view_journal · view_familiar · view_modeshop). 모드 상점은 가장 먼저 열리는 탐사와 함께 연다
    { id: 'journal', icon: 'book', color: '#b0582e', unlock: 'journal' },
    { id: 'familiar', icon: 'paw', color: '#e0709a', unlock: 'familiar' },
    { id: 'modeShop', icon: 'stall', color: '#8a6ad8', unlock: 'delve' },
    { id: 'quests', icon: 'board', color: '#e07a2e', unlock: 'quests',
      dot: (fan, now) => G.Fan.questClaimable(fan, now) > 0,
      info: (fan, now) => {
        const qs = fan.quests && Array.isArray(fan.quests.list) ? fan.quests.list : [];
        const run = qs.filter(q => q.startedAt != null).length, done = G.Fan.questClaimable(fan, now);
        return done ? G.t('fan.adv.qDone', { n: done }) : G.t('fan.adv.qRun', { n: run });
      } },
    { id: 'bond', icon: 'bond', color: '#3a8ee6', unlock: 'bond',
      dot: (fan, now) => G.Fan.bondReady(fan, now),
      info: fan => G.t('fan.adv.bondLv', { n: G.Fan.bondLevel(fan) }) },
    { id: 'tasks', icon: 'tasks', color: '#34b04a',
      dot: (fan, now) => G.Fan.taskClaimable(fan, now) > 0 || G.Fan.achClaimable(fan) > 0,
      info: (fan, now) => G.t('fan.adv.taskPts', { n: G.Fan.taskPoints(fan, 'd', now) }) },
    { id: 'checkin', icon: 'checkin', color: '#ff6b8a',
      dot: (fan, now) => G.Fan.checkinState(fan, now).can,
      info: (fan, now) => { const c = G.Fan.checkinState(fan, now); return c.can ? G.t('fan.adv.ciReady') : G.t('fan.adv.ciDone', { n: c.n }); } },
    { id: 'shop', icon: 'shop', color: '#f39a1c',
      info: (fan, now) => G.t('fan.adv.shopLeft', { t: hm((G.Fan.shopNextAt(now) - now) / 1000) }) },
    { id: 'mail', icon: 'mail', color: '#5a8bd8',
      dot: fan => G.Fan.mailPending(fan) > 0,
      info: fan => { const n = G.Fan.mailPending(fan); return n ? G.t('fan.adv.mailN', { n }) : null; } },
    { id: 'vip', icon: 'vip', color: '#c79a1c', info: (fan, now) => 'VIP ' + G.Fan.vipLevel(fan, G.FanView.world ? G.Clock.fanMods(G.FanView.world, Date.now()) : null) },
  ];
  const isOpen = (fan, c) => !c.unlock || !!fan.unlocked[c.unlock];
  const screenOf = c => A.screens[c.screen || c.id] || null;
  const dotOf = (fan, c, now) => {
    if (!isOpen(fan, c)) return false;
    if (c.dot) return !!c.dot(fan, now);
    const m = screenOf(c);
    return !!(m && m.dot && m.dot(fan, now));
  };
  // 빨간 점은 값싸지 않은 계산(첨탑 권장 전투력 등)이 섞여 1초 캐시
  let dc = { at: -1e9, v: null };
  A.dots = (fan, now = G.FanView.gnow()) => {
    if (dc.v && now - dc.at < 1000 && now >= dc.at) return dc.v;
    const v = {};
    for (const c of A.CARDS) v[c.id] = dotOf(fan, c, now);
    dc = { at: now, v };
    return v;
  };
  A.anyDot = fan => Object.values(A.dots(fan)).some(Boolean);
  A.forget = () => { dc = { at: -1e9, v: null }; };

  // 화면 열기: from = 돌아갈 탭(영웅 탭에서 유대를 열면 'heroes') · back = 돌아갈 모험 화면 { page, arg }(모드 화면 → 모드 상점)
  A.open = (V, id, arg, from, back) => {
    const m = A.screens[id];
    if (!m) { V.toast(G.t('fan.adv.soon')); return; }
    A.page = id; A.arg = arg == null ? null : arg; A.from = from || null; A.backTo = back || null;
    if (m.enter) m.enter(V, A.arg);
    V.goto('adv');
  };
  // 화면 mod.beforeLeave?(V, proceed) → false면 멈춘다(확인 창을 띄운 뒤 proceed()로 다시 부른다)
  A.back = (V, force) => {
    const m = A.screens[A.page];
    if (!force && m && m.beforeLeave && m.beforeLeave(V, () => A.back(V, true)) === false) return;
    if (m && m.leave) m.leave(V);
    const from = A.from, bk = A.backTo;
    A.page = null; A.arg = null; A.from = null; A.backTo = null;
    if (bk && A.screens[bk.page]) { A.open(V, bk.page, bk.arg, from); return; }
    if (from) V.goto(from); else { A.forget(); V.dirty(); }
  };
  // 탭으로 다시 들어오면 모험 첫 화면. 싸우는 중(곁전투 · 첨탑)이면 그 화면을 지킨다(전투를 잃지 않게)
  A.home = V => {
    if (!A.page) return;
    const fan = V.world && V.world.fan;
    if (fan && (G.Fan.sideLive(fan) || G.Fan.spireLive(fan))) return;
    const m = A.screens[A.page];
    if (m && m.leave) m.leave(V);
    A.page = null; A.arg = null; A.from = null; A.backTo = null; A.forget();
  };
  // 모드 화면 머리의 상점 버튼(뒤로 가면 그 모드 화면)
  A.shopBtn = (V, mode) => h('button.fan-btn.y.sm.fan-msbtn', { title: G.t('fan.ms.' + mode), onclick: () => A.open(V, 'modeShop', mode, A.from, { page: A.page, arg: A.arg }) }, V.icon('stall'));
  // 화면 머리: 뒤로 · 제목 · (오른쪽 덧붙임)
  A.head = (V, title, ...extra) => h('div.fan-advhead', null,
    h('button.fan-btn.b.sm', { onclick: () => A.back(V) }, V.icon('back')), h('b', null, title), h('span.grow'), ...extra);

  const tapCard = (V, fan, c) => {
    if (!isOpen(fan, c)) { V.toast(V.lockMsg(c.unlock)); return; }
    A.open(V, c.screen || c.id, c.arg);
  };

  A.mount = (V, pane) => {
    A.pane = pane; A.hosts = {};
    A.list = h('div.fan-scroll.fan-advlist');
    pane.append(A.list);
  };
  const hostOf = (V, id) => {
    if (A.hosts[id]) return A.hosts[id];
    const host = h('div.fan-advhost');
    A.pane.append(host);
    A.hosts[id] = host;
    A.screens[id].mount(V, host);
    return host;
  };

  A.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow();
    const m = A.page && A.screens[A.page];
    if (A.page && !m) A.page = null;
    A.list.hidden = !!A.page;
    for (const id in A.hosts) A.hosts[id].hidden = id !== A.page;
    if (m) { m.render(V, w, hostOf(V, A.page)); return; }
    const d = A.dots(fan, now);
    const rows = A.CARDS.map(c => {
      const open = isOpen(fan, c), has = !!screenOf(c);
      const infoFn = c.info || (has && screenOf(c).info) || null;
      const aa = open && G.FanAutoView ? G.FanAutoView.cardLine(fan, c.id, now) : null;   // 곁 모드: 「자동 · 오늘 …」
      return { c, open, has, dot: d[c.id], info: open && infoFn ? infoFn(fan, now) : null, aa };
    });
    const sig = JSON.stringify([G.lang, rows.map(r => [r.open, r.has, r.dot, r.info, r.aa])]);
    V.rebuild(A.list, sig, () => [
      h('div.fan-advtitle', null, V.icon('compass'), h('b', null, G.t('fan.adv.title')), h('span.fan-sub', null, G.t('fan.adv.sub'))),
      h('div.fan-advgrid', null, ...rows.map(r => h('button.fan-advcard' + (r.open ? '' : '.lock') + (r.dot ? '.dot' : '') + (r.open && !r.has ? '.soon' : ''), { 'data-ac': r.c.id,
        style: { '--ac': r.c.color }, onclick: () => tapCard(V, fan, r.c),
      }, h('span.ai', null, V.icon(r.open ? r.c.icon : 'lock')),
      h('span.at', null, h('b', null, G.t('fan.adv.' + r.c.id)),
        h('span', null, !r.open ? V.lockMsg(r.c.unlock) : r.info != null ? r.info : G.t(r.has ? 'fan.adv.d.' + r.c.id : 'fan.adv.soonS')),
        r.aa ? h('span.aa', null, r.aa) : null)))),
    ], 'list');
  };
})();
