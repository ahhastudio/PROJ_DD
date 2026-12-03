'use strict';
// 가짜 PC 바탕화면: 배경 · 아이콘 · 작업 표시줄 · 알림(토스트)
G.Desktop = G.Desktop || {};
(() => {
  const DK = G.Desktop, h = G.h;
  // 바탕화면 아이콘. ready:false = 준비 중
  DK.ICONS = [
    { id: 'xiuxian', img: 'desk_xiuxian', glyph: '仙', labelKey: 'app.xiuxian', ready: true, hidden: true },
    { id: 'trainer', img: 'desk_trainer', glyph: '月', labelKey: 'app.trainer', ready: true, hidden: true },
    { id: 'fantasy', img: 'desk_fantasy', glyph: '⚔', labelKey: 'app.fantasy', ready: true },
    { id: 'modpal', img: 'desk_modpal', glyph: '◆', labelKey: 'app.modpal', ready: true },
    { id: 'devtools', img: 'desk_devtools', glyph: '⌨', labelKey: 'app.devtools', ready: true },
    { id: 'defense', img: 'desk_defense', glyph: '塔', labelKey: 'app.defense', ready: false, hidden: true },
  ];

  // 이번 출시에서 숨긴 앱(줄 · 코드 · 저장은 그대로). ?legacy=1이면 보인다.
  DK.legacy = false;
  DK.isHidden = id => { const ic = DK.ICONS.find(i => i.id === id); return !!(ic && ic.hidden && !DK.legacy); };
  DK.visibleIcons = () => DK.ICONS.filter(ic => !DK.isHidden(ic.id));
  // 옛 저장에서 숨긴 앱의 창이 열려 있으면 시작 때 닫는다(창 위치 · 상태는 남김). 닫힌 수선 창은 시계가 안 돈다.
  DK.closeHidden = world => {
    const wins = world && world.wm && world.wm.wins; if (!wins) return;
    for (const id in wins) if (DK.isHidden(id) && wins[id].open) G.WM.close(world.wm, id);
  };

  // 테마: 타일(윈도우풍 · 아래 가운데 작업 표시줄) / 도크(맥풍 · 위 메뉴 막대 + 아래 독). 로고 · 이름 · 실제 그림은 쓰지 않는다.
  DK.theme = () => (DK.world && DK.world.settings && DK.world.settings.theme) || 'tile';
  const pinned = () => DK.visibleIcons().filter(ic => ic.ready && G.WM.apps[ic.id]);

  DK.mount = (root, world, save) => {
    DK.world = world; DK.save = save;
    root.replaceChildren();
    const wall = h('div.wallpaper', null, h('div.wall-deco'));
    const envEl = h('div.desk-env', { 'aria-hidden': 'true' });   // 작업 환경(템포 2차): 단계 이름 · 책상 소품
    const bg = G.Assets.img('bg_desktop'); if (bg) wall.style.backgroundImage = `url(${bg.src})`;
    const icons = h('div.desk-icons');
    const wins = h('div.desk-wins');
    const toasts = h('div.toasts');
    const tray = h('div.tray', null,
      h('span.mp', { title: '' }),
      h('select.lang', { 'aria-label': 'language', onchange: e => DK.setLang(e.target.value) },
        h('option', { value: 'ko', text: '한국어' }), h('option', { value: 'en', text: 'EN' }), h('option', { value: 'zh', text: '中文' })),
      h('span.clock'));
    const bar = h('footer.taskbar', null,
      h('button.start', { title: G.t('desk.menu'), onclick: e => { e.stopPropagation(); DK.toggleStart(); } }, G.Assets.iconEl('desk_start', '☯')),
      h('div.tasks'), tray);
    const menubar = h('header.menubar', null,
      h('button.mb-logo', { title: G.t('desk.menu'), onclick: e => { e.stopPropagation(); DK.toggleStart(); } }, '◆'),
      h('b.mb-app'), h('span.mb-menus'), h('span.mb-right'));
    const start = h('div.startmenu', { hidden: true, onclick: e => e.stopPropagation() });
    document.addEventListener('click', () => { if (!start.hidden) DK.toggleStart(false); });
    root.append(wall, envEl, icons, wins, toasts, menubar, bar, start);
    DK.el = { root, env: envEl, icons, wins, toasts, bar, menubar, start, tray, tasks: bar.querySelector('.tasks'), mp: tray.querySelector('.mp'), clock: tray.querySelector('.clock'), lang: tray.querySelector('.lang'),
      mbApp: menubar.querySelector('.mb-app'), mbMenus: menubar.querySelector('.mb-menus'), mbRight: menubar.querySelector('.mb-right') };
    DK.el.lang.value = G.lang;
    G.WM.mountDOM(wins, world, () => { DK.renderTasks(); save(); });
    if (typeof matchMedia !== 'undefined') matchMedia('(max-width: 760px)').addEventListener('change', () => DK.applyTheme());
    DK.applyTheme();
  };

  // 테마 적용: 바탕 class · 트레이 자리(도크 + 넓은 화면이면 메뉴 막대 오른쪽) · 단추 다시 그림
  DK.applyTheme = () => {
    const t = DK.theme(), root = DK.el.root;
    for (const x of G.Save.THEMES) root.classList.toggle('theme-' + x, x === t);
    const inBar = t === 'dock' && !G.WM.isMobile();
    (inBar ? DK.el.mbRight : DK.el.bar).append(DK.el.tray);
    DK.el.mbMenus.replaceChildren(...['file', 'edit', 'view', 'window', 'help'].map(k => h('span', { text: G.t('desk.m.' + k) })));
    DK.toggleStart(false);
    DK.renderIcons(); DK.renderTasks(); DK.applyEnv(); DK.render();
  };

  // 작업 환경(2026-12-03 템포 설계서 2차): 번 돈으로 가짜 PC가 바뀐다 — 바탕 · 창 꾸밈 · 작업 표시줄/독은 class env-0~6(css/desktop.css),
  //   책상 소품은 바탕화면 구석 선반. dev.env가 바뀌면 render가 다시 그린다(틱 · 오프라인 정산 · 불러오기 모두)
  DK.envKey = null;
  DK.envNow = () => {
    const dev = DK.world && DK.world.dev;
    return G.Dev && G.Dev.envView && dev ? G.Dev.envView(dev) : null;
  };
  DK.applyEnv = () => {
    if (!DK.el || !DK.el.env) return;
    const v = DK.envNow(), n = G.Dev && G.Dev.ENV_STAGES ? G.Dev.ENV_STAGES.length : 0;
    DK.envKey = (v ? DK.world.dev.env : -1) + ':' + G.lang;
    for (let i = 0; i < n; i++) DK.el.root.classList.toggle('env-' + i, !!v && v.stage === i);
    DK.el.env.hidden = !v;
    if (!v) return;
    const head = h('div.de-h', null, h('small', { text: G.t('dev.env.title') }), h('b', { text: G.t('dev.env.' + v.name) }));
    DK.el.env.replaceChildren(head, ...(v.gear.length ? [h('div.de-gear', null, ...v.gear.map(e => h('span.de-g', { title: G.t('dev.env.' + e.id), text: e.glyph })))] : []));
  };
  DK.setTheme = t => { DK.world.settings.theme = G.Save.THEMES.includes(t) ? t : 'tile'; DK.applyTheme(); DK.save(); };

  DK.renderIcons = () => {
    DK.el.icons.replaceChildren(...DK.visibleIcons().map(ic => h('button.desk-icon.di-' + ic.id + (ic.ready ? '' : '.soon'), {
      ondblclick: () => DK.launch(ic), onclick: e => { if (e.detail === 0 || G.WM.isMobile()) DK.launch(ic); },   // 키보드 Enter · 휴대폰은 한 번 누르면
    }, G.Assets.iconEl(ic.img, ic.glyph), h('span', { text: G.t(ic.labelKey) + (ic.ready ? '' : ' (' + G.t('app.soon') + ')') }))));
  };
  DK.launch = ic => { if (ic.ready) G.WM.openApp(ic.id); else DK.toast(G.t('app.soonMsg')); };

  // 시작 메뉴(타일) · 로고 메뉴(도크): 고정 앱 · 설정 · 사용자 줄
  DK.toggleStart = force => {
    const el = DK.el.start, open = force != null ? force : el.hidden;
    el.hidden = !open;
    if (!open) return;
    const go = id => { DK.toggleStart(false); G.WM.openApp(id); };
    const appBtn = (id, icon, glyph, label) => h('button.sm-app.tk-' + id, { onclick: () => go(id) }, G.Assets.iconEl(icon, glyph), h('span', { text: label }));
    el.replaceChildren(
      h('div.sm-h', { text: G.t('desk.pinned') }),
      h('div.sm-grid', null, ...pinned().map(ic => appBtn(ic.id, ic.img, ic.glyph, G.t(ic.labelKey))),
        appBtn('settings', null, '⚙', G.t('set.title'))),
      h('div.sm-foot', null, h('span.sm-user', null, h('i', { text: '◆' }), G.t('desk.user')),
        h('button.sm-power', { title: G.t('desk.power'), onclick: () => { DK.toggleStart(false); DK.toast(G.t('desk.powerMsg')); } }, h('i'))));
  };

  const appTitle = id => G.WM.apps[id].title ? G.WM.apps[id].title(DK.world) : G.t(G.WM.apps[id].titleKey);
  DK.renderTasks = () => {
    const st = DK.world.wm, top = G.WM.top(st);
    const open = Object.keys(st.wins).filter(id => st.wins[id].open && G.WM.apps[id]);
    const solo = open.filter(id => !G.WM.apps[id].group), groups = {};
    for (const id of open) { const g = G.WM.apps[id].group; if (g) (groups[g] = groups[g] || []).push(id); }
    const press = id => { const w = st.wins[id]; if (!w || !w.open) G.WM.openApp(id); else if (id === top && !w.min) G.WM.minimize(st, id); else G.WM.focus(st, id); G.WM.sync(); DK.renderTasks(); };
    // 묶음 창(다중 실행기 작은 창들)은 단추 하나: 누르면 모두 내리기 / 모두 올리기
    const groupBtn = (g, ids) => {
      const shown = ids.filter(id => !st.wins[id].min);
      return h('button.task.grp.open' + (shown.length ? '.on' : '.min'), { title: G.t('dev.inst.group', { n: ids.length }),
        onclick: () => { for (const id of ids) { if (shown.length) G.WM.minimize(st, id); else G.WM.focus(st, id); } G.WM.sync(); DK.renderTasks(); },
      }, G.Assets.iconEl(G.WM.apps[ids[0]].icon, G.WM.apps[ids[0]].glyph), h('span', { text: G.t('dev.inst.group', { n: ids.length }) }));
    };
    const btn = id => {
      const w = st.wins[id], isOpen = !!(w && w.open);
      return h('button.task.tk-' + id + (isOpen ? '.open' : '') + (isOpen && id === top && !w.min ? '.on' : '') + (isOpen && w.min ? '.min' : ''), { title: appTitle(id), onclick: () => press(id) },
        G.Assets.iconEl(G.WM.apps[id].icon, G.WM.apps[id].glyph), h('span', { text: appTitle(id) }));
    };
    // 넓은 화면: 고정 앱(늘 보임) + 고정 밖 실행 중 앱. 휴대폰: 지금처럼 열린 창만(글자 단추)
    const ids = G.WM.isMobile() ? solo : [...pinned().map(ic => ic.id), ...solo.filter(id => !pinned().some(ic => ic.id === id))];
    DK.el.tasks.replaceChildren(...ids.map(btn), ...Object.keys(groups).map(g => groupBtn(g, groups[g])));
    DK.el.mbApp.textContent = top && st.wins[top] && st.wins[top].open && !st.wins[top].min && G.WM.apps[top] ? appTitle(top) : G.t('desk.finder');
    if (G.GuideView && G.GuideView.reflow) G.GuideView.reflow();
  };

  DK.render = () => {
    const ev = DK.envNow();
    if ((ev ? DK.world.dev.env : -1) + ':' + G.lang !== DK.envKey) DK.applyEnv();
    DK.el.mp.textContent = G.fmt(Math.floor(DK.world.tr.mp)) + ' MP';
    DK.el.mp.title = G.t('tr.mp');
    const d = new Date(), loc = { ko: 'ko-KR', en: 'en-US', zh: 'zh-CN' }[G.lang] || 'ko-KR';
    const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    let txt;
    if (DK.theme() === 'dock') {
      try { txt = d.toLocaleString(loc, { month: 'short', day: 'numeric', weekday: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { txt = hm; }
      if (DK.el.clock.textContent !== txt) DK.el.clock.textContent = txt;
    } else {
      const ymd = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (DK.el.clock.dataset.k !== hm + ymd) { DK.el.clock.dataset.k = hm + ymd; DK.el.clock.replaceChildren(h('b', { text: hm }), h('small', { text: ymd })); }
    }
  };

  DK.setLang = l => {
    G.setLang(l); DK.world.lang = l; DK.el.lang.value = l;
    document.documentElement.lang = { zh: 'zh-CN', ko: 'ko', en: 'en' }[l] || l;
    document.title = G.t('dev.title');
    DK.applyTheme(); G.WM.sync();
    // 떠 있는 알림 중 글 키가 있는 것(첫 실행 안내 등)도 새 언어로
    for (const t of DK.el.toasts.children) if (t.dataset && t.dataset.key) t.textContent = G.t(t.dataset.key);
    for (const id in G.WM.els) { const app = G.WM.apps[id]; if (app.relabel) app.relabel(DK.world); }
    G.WM.renderAll(); DK.render(); DK.save();
  };

  // key를 주면 언어를 바꿀 때 글을 다시 쓴다
  DK.toast = (text, cls, key) => {
    const t = h('div.toast' + (cls ? '.' + cls : ''), { text });
    if (key) t.dataset.key = key;
    DK.el.toasts.append(t);
    while (DK.el.toasts.children.length > 3) DK.el.toasts.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 3200);
    setTimeout(() => t.remove(), 3800);
  };
})();
