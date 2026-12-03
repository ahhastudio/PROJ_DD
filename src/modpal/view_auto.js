'use strict';
// ModPal 자동 관리 줄(2026-12-03 설계서 「자동 관리 → 트레이너 기능」): 자동 기능 카드(autoClaim · autoOps · autoGrow · autoSide)를 펼치면
//   그 묶음 항목 켜기/끄기 + 그 묶음 최근 기록(받은 보상 포함). 빨간 점 = 그 묶음 새 기록(카드 단추 · 「자동」 탭).
//   규칙은 G.FanAuto(src/fantasy/automgr.js) — 여기는 그리기만. 불러올 때 DOM을 만지지 않는다(시험 순서에 들어 있다).
G.MPAuto = G.MPAuto || {};
(() => {
  const M = G.MPAuto;
  const FA = () => G.FanAuto;
  M.open = {};    // 펼친 기능(실행 상태 · 저장 안 함)
  M.fresh = {};   // 펼친 순간의 「읽은 시각」 — 그 뒤 기록은 이번 화면에서 강조

  M.grpOf = id => (FA() && FA().GROUP_OF_FEAT[id]) || null;
  const fanOf = w => (w && w.fan) || null;
  M.dot = (w, id) => { const g = M.grpOf(id), fan = fanOf(w); return !!(g && fan && !M.open[id] && FA().unreadIn(fan, g) > 0); };
  M.catDot = w => !!(FA() && FA().GROUPS.some(g => M.dot(w, FA().FEAT[g.id])));
  // ModPal 화면 서명에 넣는 값(기록 · 항목 켜기/끄기 · 열림 · 펼침이 바뀌면 다시 그린다)
  M.sig = w => {
    const fan = fanOf(w);
    if (!fan || !FA()) return '';
    const m = fan.autoMgr || {}, log = Array.isArray(m.log) ? m.log : [];
    return JSON.stringify([m.on || {}, m.readT || {}, log.length, log.length ? log[0].t : 0, M.open, fan.unlocked]);
  };
  // 펼치기/접기: 펼치면 그 묶음 기록을 읽은 것으로(이번 화면에서는 새 기록을 강조)
  M.toggleOpen = (w, id) => {
    const g = M.grpOf(id), fan = fanOf(w);
    if (!g) return;
    if (M.open[id]) { delete M.open[id]; return; }
    M.open[id] = true;
    if (fan) {
      const m = fan.autoMgr;
      M.fresh[id] = m && m.readT && typeof m.readT[g] === 'number' ? m.readT[g] : -Infinity;
      FA().readLog(fan, g);
    }
  };

  // ── 글 · 조각 ──
  const itemName = it => G.t('fan.am.it.' + it);
  const nText = (it, n) => (n > 0 && G.LANG[G.lang] && G.LANG[G.lang]['fan.am.n.' + it] ? G.t('fan.am.n.' + it, { n: G.fmt(n) }) : '');
  const hhmm = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()); };
  const FV = () => G.FanView || {};
  const curIcon = k => (FV().CUR_ICON && FV().CUR_ICON[k] && FV().icon ? FV().icon(FV().CUR_ICON[k]) : null);

  // 카드 아래 단추: 「항목 · 기록 ▾」(새 기록이면 빨간 점)
  M.btn = (w, f, onToggle) => {
    const h = G.h, open = !!M.open[f.id];
    return h('button.mp-am-more' + (open ? '.open' : '') + (M.dot(w, f.id) ? '.dot' : ''), { 'aria-expanded': open ? 'true' : 'false', onclick: () => { M.toggleOpen(w, f.id); onToggle(); } },
      G.t(open ? 'mp.am.less' : 'mp.am.more'), h('i.mp-am-car', { text: open ? '▴' : '▾' }));
  };

  // 펼친 칸: 항목 줄(이름 · 오늘 한 일 · 스위치 / 잠김) + 그 묶음 최근 기록
  M.panel = (w, f, onChange) => {
    const h = G.h, g = M.grpOf(f.id), fan = fanOf(w);
    if (!g || !fan || !M.open[f.id]) return null;
    const A = FA(), grp = A.GROUPS.find(x => x.id === g), now = G.Clock && G.Clock.fanNow ? G.Clock.fanNow(w, Date.now()) : Date.now();
    const rows = grp.items.map(it => {
      const avail = A.avail(fan, it), on = A.isOn(fan, it), x = nText(it, A.todayN(fan, it, now));
      const key = A.UNLOCK_KEY[it];
      const right = !avail
        ? h('span.mp-am-lock', { text: (key && G.Fan.UNLOCK[key] ? G.t('mp.am.lockAt', { stage: G.Fan.UNLOCK[key] }) : G.t('mp.am.locked')) })
        : h('button.mp-sw.sm' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': itemName(it), onclick: () => { A.setOn(fan, it, !on); onChange(); } }, h('i'));
      return h('div.mp-am-it' + (avail ? '' : '.dim') + (avail && !on ? '.off' : ''), null,
        h('span.nm', { text: itemName(it) }), x ? h('small.td', { text: G.t('mp.am.today', { x }) }) : null, h('span.sp'), right);
    });
    const log = A.logIn(fan, g), since = M.fresh[f.id] == null ? Infinity : M.fresh[f.id];
    const logRows = log.map(e => {
      const x = nText(e.it, e.n);
      const heroes = e.h && e.h.length && FV().shortName ? G.t('mp.am.newHero', { names: e.h.map(FV().shortName).join(', ') }) : '';
      const gains = Object.keys(e.g).map(k => h('span.mp-am-g' + (e.g[k] < 0 ? '.neg' : ''), null, curIcon(k), (e.g[k] > 0 ? '+' : '−') + G.fmt(Math.floor(Math.abs(e.g[k])))));
      return h('div.mp-am-row' + (e.t > since ? '.new' : ''), null,
        h('span.tm', { text: hhmm(e.t) }),
        h('span.tx', null, h('b', { text: itemName(e.it) }), x ? ' ' + x : '', heroes ? h('span.hr', { text: ' · ' + heroes }) : null),
        gains.length ? h('span.gs', null, ...gains) : null);
    });
    return h('div.mp-am', null,
      h('div.mp-am-h', null, h('b', { text: G.t('mp.am.items') }), h('small', { text: G.t('mp.am.every') })),
      h('div.mp-am-items', null, ...rows),
      h('div.mp-am-h', null, h('b', { text: G.t('mp.am.log') })),
      logRows.length ? h('div.mp-am-log', null, ...logRows) : h('p.mp-am-empty', { text: G.t('mp.am.empty') }));
  };
})();
