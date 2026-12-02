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

  DK.mount = (root, world, save) => {
    DK.world = world; DK.save = save;
    root.replaceChildren();
    const wall = h('div.wallpaper');
    const bg = G.Assets.img('bg_desktop'); if (bg) wall.style.backgroundImage = `url(${bg.src})`;
    const icons = h('div.desk-icons');
    const wins = h('div.desk-wins');
    const toasts = h('div.toasts');
    const bar = h('footer.taskbar',
      null,
      h('button.start', { title: 'Start' }, G.Assets.iconEl('desk_start', '☯')),
      h('div.tasks'),
      h('div.tray', null,
        h('span.mp', { title: '' }),
        h('select.lang', { 'aria-label': 'language', onchange: e => DK.setLang(e.target.value) },
          h('option', { value: 'ko', text: '한국어' }), h('option', { value: 'en', text: 'EN' }), h('option', { value: 'zh', text: '中文' })),
        h('span.clock')));
    root.append(wall, icons, wins, toasts, bar);
    DK.el = { root, icons, wins, toasts, bar, tasks: bar.querySelector('.tasks'), mp: bar.querySelector('.mp'), clock: bar.querySelector('.clock'), lang: bar.querySelector('.lang') };
    DK.el.lang.value = G.lang;
    G.WM.mountDOM(wins, world, () => { DK.renderTasks(); save(); });
    DK.renderIcons(); DK.renderTasks(); DK.render();
  };

  DK.renderIcons = () => {
    DK.el.icons.replaceChildren(...DK.visibleIcons().map(ic => h('button.desk-icon.di-' + ic.id + (ic.ready ? '' : '.soon'), {
      ondblclick: () => DK.launch(ic), onclick: e => { if (e.detail === 0 || G.WM.isMobile()) DK.launch(ic); },   // 키보드 Enter · 휴대폰은 한 번 누르면
    }, G.Assets.iconEl(ic.img, ic.glyph), h('span', { text: G.t(ic.labelKey) + (ic.ready ? '' : ' (' + G.t('app.soon') + ')') }))));
  };
  DK.launch = ic => { if (ic.ready) G.WM.openApp(ic.id); else DK.toast(G.t('app.soonMsg')); };

  DK.renderTasks = () => {
    const st = DK.world.wm, top = G.WM.top(st);
    const open = Object.keys(st.wins).filter(id => st.wins[id].open && G.WM.apps[id]);
    const solo = open.filter(id => !G.WM.apps[id].group), groups = {};
    for (const id of open) { const g = G.WM.apps[id].group; if (g) (groups[g] = groups[g] || []).push(id); }
    // 묶음 창(다중 실행기 작은 창들)은 단추 하나: 누르면 모두 내리기 / 모두 올리기
    const groupBtn = (g, ids) => {
      const shown = ids.filter(id => !st.wins[id].min);
      return h('button.task.grp' + (shown.length ? '.on' : '.min'), {
        onclick: () => { for (const id of ids) { if (shown.length) G.WM.minimize(st, id); else G.WM.focus(st, id); } G.WM.sync(); DK.renderTasks(); },
      }, G.Assets.iconEl(G.WM.apps[ids[0]].icon, G.WM.apps[ids[0]].glyph), h('span', { text: G.t('dev.inst.group', { n: ids.length }) }));
    };
    DK.el.tasks.replaceChildren(...solo.map(id =>
      h('button.task' + (id === top ? '.on' : '') + (st.wins[id].min ? '.min' : ''), {
        onclick: () => { if (id === top) G.WM.minimize(st, id); else G.WM.focus(st, id); G.WM.sync(); DK.renderTasks(); },
      }, G.Assets.iconEl(G.WM.apps[id].icon, G.WM.apps[id].glyph), h('span', { text: G.WM.apps[id].title ? G.WM.apps[id].title(DK.world) : G.t(G.WM.apps[id].titleKey) }))),
    ...Object.keys(groups).map(g => groupBtn(g, groups[g])));
    if (G.GuideView && G.GuideView.reflow) G.GuideView.reflow();   // 안내 띠는 작업 단추 오른쪽부터
  };

  DK.render = () => {
    DK.el.mp.textContent = G.fmt(Math.floor(DK.world.tr.mp)) + ' MP';
    DK.el.mp.title = G.t('tr.mp');
    const d = new Date(); DK.el.clock.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };

  DK.setLang = l => {
    G.setLang(l); DK.world.lang = l; DK.el.lang.value = l;
    document.documentElement.lang = { zh: 'zh-CN', ko: 'ko', en: 'en' }[l] || l;
    document.title = G.t('dev.title');
    DK.renderIcons(); DK.renderTasks(); G.WM.sync();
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
