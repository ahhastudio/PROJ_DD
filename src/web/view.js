'use strict';
// 브라우저 창 「누리창」: 탭 · 주소 줄(뒤로 · 앞으로 · 새로 고침은 장식) · 페이지 = 가짜 커뮤니티 「꼼수마당」 기능 요청 게시판.
//   글 = 개발 요청 카드(G.Forum.post). 「개발 시작」 = 예전 IDE 게시판 카드 누르기(G.DevView.pick) — 규칙은 G.Dev 그대로.
//   새 요청 알림: 바탕화면 아이콘 · 작업 표시줄 단추의 점(V.badge, 시계마다) · 글의 NEW.
//   좌표 계산은 없다(누르기는 브라우저가 3D 변환을 지나 맞춘다 — 책상 장면 앉은 시점 · 모니터 초점 모두).
G.WebView = G.WebView || {};
(() => {
  const V = G.WebView, h = (...a) => G.h(...a);
  const Dev = () => G.Dev, Fm = () => G.Forum;
  const DF = () => (G.DevView && G.DevView.fmt) || null;
  V.fresh = new Set();   // 이번에 처음 본 새 요청(창을 닫을 때까지 NEW를 단다)

  const save = () => { if (G.Desktop && G.Desktop.save) G.Desktop.save(); };
  const topNow = w => !!(w && w.wm && G.WM.top(w.wm) === 'browser');

  // ── 조작 ── 「개발 시작」 · 「배포」는 개발 도구 규칙 그대로(DevView.pick · ship). 개발 도구 창을 한 번도 안 열었어도 된다
  const devView = w => { const D = G.DevView; if (D && !D.world) D.world = w; return D; };
  V.start = id => {
    const w = V.world, D = devView(w);
    if (!w || !D || !D.pick) return;
    V.fresh.delete(id);
    D.pick(id);
    V.sig = null; V.render(w);
  };
  V.ship = id => { const w = V.world, D = devView(w); if (!D) return; D.ship(id); V.sig = null; V.render(w); };
  // ModPal 「개발하기」 · IDE 안내 단추: 브라우저를 열고 그 글을 깜빡인다
  V.focus = id => {
    const w = V.world || G.WM.world;
    if (!w || !w.dev) return;
    V.world = w;
    G.WM.openApp('browser');
    V.flash = id || null;
    clearTimeout(V.flashT);
    V.flashT = setTimeout(() => { V.flash = null; V.sig = null; }, 2600);
    V.sig = null; V.render(w);
    const el = V.el && id && V.el.list.querySelector(`.wb-post[data-id="${id}"]`);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
  };

  // ── 새 요청 점 ── 아이콘 · 작업 표시줄 단추는 다시 그려지므로 시계마다 붙인다
  V.badge = w => {
    if (typeof document === 'undefined' || !w || !w.dev || !Fm()) return;
    // 새 게임: 결제 우회를 배포하면 브라우저 아이콘 · 작업 표시줄 단추가 나타난다
    const open = !G.Flow || G.Flow.webOpen(w);
    if (V.webShown !== open) { const was = V.webShown; V.webShown = open; if (was != null && G.Desktop && G.Desktop.el) { G.Desktop.renderIcons(); G.Desktop.renderTasks(); } }
    const n = Fm().newIds(w).length;
    for (const el of document.querySelectorAll('.di-browser, .tk-browser')) {
      el.classList.toggle('wb-has-new', n > 0);
      if (n > 0) el.dataset.n = String(n); else delete el.dataset.n;
    }
  };

  // ── 틀 ──
  const decoBtn = (txt, label) => h('button.wb-nav', { type: 'button', 'aria-label': label, tabindex: -1, onclick: e => e.preventDefault() }, txt);
  V.mount = (body, w) => {
    V.world = w;
    const E = V.el = {};
    E.tabs = h('div.wb-tabs');
    E.addr = h('span.wb-url');
    E.bar = h('div.wb-bar', null, decoBtn('‹', 'back'), decoBtn('›', 'forward'),
      h('button.wb-nav', { type: 'button', 'aria-label': 'reload', tabindex: -1, onclick: () => { V.sig = null; V.render(V.world); } }, '↻'),
      h('div.wb-addr', null, h('span.wb-lock', { text: '⊙' }), E.addr), h('span.wb-star', { text: '☆' }));
    E.site = h('header.wb-site');
    E.boards = h('nav.wb-boards');
    E.head = h('div.wb-bhead');
    E.list = h('div.wb-list');
    E.side = h('aside.wb-side');
    E.page = h('div.wb-page', null, E.site, E.boards, h('div.wb-main', null, h('section.wb-col', null, E.head, E.list), E.side), h('footer.wb-foot'));
    E.root = h('div.wb', null, h('div.wb-chrome', null, E.tabs, E.bar), E.page);
    body.append(E.root);
    V.sig = null;
    V.render(w);
  };

  const tagEl = g => h('span.wb-tag', { text: '#' + G.t('dev.board.grp.' + g) });
  const postEl = (w, p, again) => {
    const f = DF(), id = p.id;
    const st = p.status, isNew = st === 'new' && V.fresh.has(id);
    const stTxt = st === 'queued' ? G.t('web.st.queued', { n: p.queued + 1 }) : G.t('web.st.' + st);
    const nx = Dev().next(w, id);
    const step = f ? (nx ? (nx.fix ? G.t('dev.card.fix', { step: f.stepText(id, nx.step) }) : f.stepText(id, nx.step)) : G.t('dev.card.allDone')) : '';
    let btn;
    if (p.canShip) btn = h('button.wb-go.ship', { type: 'button', onclick: e => { e.stopPropagation(); V.ship(id); } }, '⇪ ' + G.t('web.ship'));
    else if (p.canStart) btn = h('button.wb-go', { type: 'button', onclick: e => { e.stopPropagation(); V.start(id); } }, G.t(p.fix ? 'web.go.fix' : p.owned ? 'web.go.next' : 'web.go'));
    else btn = h('button.wb-go.off', { type: 'button', disabled: true }, G.t(st === 'dev' ? 'web.go.busy' : st === 'queued' ? 'web.go.queued' : p.done ? 'web.go.done' : 'web.go.locked'));
    const showFc = f && !p.done && st !== 'ready' && st !== 'locked' && st !== 'few';
    return h('article.wb-post.s-' + st + (isNew ? '.is-new' : '') + (V.flash === id ? '.flash' : '') + (p.done ? '.done' : ''), { 'data-id': id },
      h('div.wb-vote', null, h('i', { text: '▲' }), h('b', { text: G.fmt(p.up) }), h('small', { text: G.t('web.up') })),
      h('div.wb-pbody', null,
        h('div.wb-ptop', null, tagEl(p.grp), h('span.wb-badge.s-' + st, { text: stTxt }), isNew ? h('span.wb-new', { text: 'NEW' }) : null),
        h('h4.wb-title', { text: G.t(p.titleKey) }),
        h('div.wb-meta', null, h('span.wb-nick', { text: p.nick }), h('span', { text: G.t('web.cm', { n: G.fmt(p.comments) }) }),
          h('span.wb-feat', { text: (f ? f.featName(id) : id) + ' · ' + step })),
        p.pts > 0 && !p.done && st !== 'ready' ? h('div.wb-prog', null, h('i', { 'data-k': 'fill', style: { width: Math.min(100, p.need ? p.pts / p.need * 100 : 0).toFixed(1) + '%' } })) : null,
        showFc ? h('p.wb-fc', { 'data-k': 'fc', text: f.forecast(Dev().forecast(w, id)) }) : null,
        p.why ? h('p.wb-why', null, h('span', { text: st === 'few' ? '… ' : '⊘ ' }), f ? f.why(p.why) : '') : null,
        again ? h('p.wb-again', { text: G.t(Dev().queueCap(w.dev) > 0 ? 'dev.card.againQ' : 'dev.card.againSwap') }) : null),
      h('div.wb-act', null, btn));
  };

  V.render = w => {
    const E = V.el;
    if (!E || !w || !w.dev || !Fm()) return;
    V.world = w;
    const dev = w.dev, ui = dev.ui || {};
    const posts = Fm().posts(w);
    const ws = w.wm && w.wm.wins && w.wm.wins.browser, shown = !!(ws && ws.open && !ws.min) && topNow(w);
    // 맨 앞에 보이면: 새 요청을 본 것으로(NEW는 창을 닫을 때까지 남김)
    if (shown) { const nw = Fm().newIds(w); if (nw.length) { for (const id of nw) V.fresh.add(id); Fm().markSeen(w, nw); save(); } }
    const full = !dev.slots.some(s => s && s.p == null);
    const sig = JSON.stringify([G.lang, posts.map(p => p.id + p.status + p.canStart + (p.why ? p.why.key : '')), [...V.fresh], V.flash, ui.focus, full, dev.slots.length, dev.queue, Dev().queueCap(dev)]);
    if (sig !== V.sig) {
      V.sig = sig;
      const nNew = posts.filter(p => p.status === 'new').length;
      E.tabs.replaceChildren(
        h('div.wb-tab.on', null, h('span.wb-fav', { text: '꼼' }), h('span.wb-tname', { text: G.t('web.site') + ' — ' + G.t('web.board.title') }), h('i.wb-tx', { text: '×' })),
        h('div.wb-tab', null, h('span.wb-fav.dim', { text: '◌' }), h('span.wb-tname', { text: G.t('web.tab.new') })),
        h('span.wb-tadd', { text: '+' }));
      E.addr.replaceChildren(h('span.wb-host', { text: 'kkomsu.test' }), h('span', { text: '/board/request' }));
      E.site.replaceChildren(
        h('div.wb-logo', null, h('span.wb-mark', { text: '꼼' }), h('span.wb-sn', null, h('b', { text: G.t('web.site') }), h('small', { text: 'KKOMSU YARD' }))),
        h('span.wb-tagline', { text: G.t('web.tagline') }),
        h('span.wb-search', { text: G.t('web.search') }),
        h('span.wb-login', { text: G.t('web.login') }));
      E.boards.replaceChildren(...['notice', 'free', 'req', 'guide', 'bug', 'brag'].map(k => h('span.wb-board' + (k === 'req' ? '.on' : ''), null, G.t('web.nav.' + k),
        k === 'req' && nNew ? h('i.wb-cnt', { text: String(nNew) }) : null)));
      E.head.replaceChildren(
        h('div.wb-bt', null, h('h3', { text: G.t('web.board.title') }), h('span.wb-sorts', null, h('b', { text: G.t('web.sort.hot') }), h('span', { text: G.t('web.sort.new') }))),
        h('p.wb-bdesc', { text: G.t('web.board.desc') }),
        h('div.wb-pin', null, h('span.wb-badge.s-pin', { text: G.t('web.pinTag') }), h('span', { text: G.t('web.pin') }), h('small', { text: G.t('web.pinBy') })));
      const keep = E.page.scrollTop;
      E.list.replaceChildren(...posts.map(p => postEl(w, p, ui.focus === p.id && p.canStart && full)));
      E.page.scrollTop = keep;
      const busy = dev.slots.filter(s => s && s.p).length, cap = Dev().queueCap(dev);
      E.side.replaceChildren(
        h('div.wb-box', null, h('b', { text: G.t('web.side.title') }),
          h('p', { text: G.t('web.side.slots', { a: busy, b: dev.slots.length }) }),
          h('p', { text: G.t('web.side.queue', { a: dev.queue.length, b: cap }) }),
          h('p.wb-dim', { text: G.t('web.side.tip') })),
        h('div.wb-box', null, h('b', { text: G.t('web.side.tags') }), h('div.wb-tags', null, ...Fm().GRPS.filter(g => Object.values(Dev().PROJ).some(P => P.grp === g)).map(tagEl))));
      E.page.querySelector('.wb-foot').textContent = G.t('web.foot');
    }
    // 1초마다: 진행 막대 · 예상 줄(남은 시간이 준다)
    if (Date.now() - (V.fcAt || 0) > 1000) {
      V.fcAt = Date.now();
      const f = DF();
      for (const p of posts) {
        const el = E.list.querySelector(`.wb-post[data-id="${p.id}"]`);
        if (!el) continue;
        const fill = el.querySelector('[data-k=fill]');
        if (fill && p.need) fill.style.width = Math.min(100, p.pts / p.need * 100).toFixed(1) + '%';
        const fc = el.querySelector('[data-k=fc]');
        if (fc && f) { const t = f.forecast(Dev().forecast(w, p.id)); if (fc.textContent !== t) fc.textContent = t; }
      }
    }
  };

  V.app = {
    id: 'browser', titleKey: 'web.name', icon: 'desk_browser', glyph: '◎',
    // 보통 창: 모니터 오른쪽 큰 칸(최대화된 개발 도구 위 — 왼쪽 탐색기 · 코드 일부가 보인다)
    rect: (vw, vh) => {
      const ww = G.clamp(Math.round(vw * 0.6), 560, 1000), hh = G.clamp(Math.round(vh * 0.92), 400, Math.max(400, vh - 16));
      return { x: Math.max(8, vw - ww - 16), y: 8, w: ww, h: hh };
    },
    mount: (body, w) => V.mount(body, w), render: w => V.render(w), relabel: w => { V.sig = null; V.render(w); },
    onClose: () => { V.fresh.clear(); V.sig = null; },
  };
})();
