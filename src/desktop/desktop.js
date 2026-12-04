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
    const envEl = h('div.desk-env');   // 내 PC(사양 업그레이드): 지금 사양 · 가짜 FPS · 다음 부품(구매) · 주변기기
    const crt = h('div.crt', { 'aria-hidden': 'true' });            // 브라운관 겹(주사선 · 둥근 가장자리 · 색 번짐) — 맨 위, 누르기는 통과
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
    root.append(wall, envEl, icons, wins, toasts, menubar, bar, start, crt);
    DK.el = { root, env: envEl, crt, icons, wins, toasts, bar, menubar, start, tray, tasks: bar.querySelector('.tasks'), mp: tray.querySelector('.mp'), clock: tray.querySelector('.clock'), lang: tray.querySelector('.lang'),
      mbApp: menubar.querySelector('.mb-app'), mbMenus: menubar.querySelector('.mb-menus'), mbRight: menubar.querySelector('.mb-right') };
    DK.el.lang.value = G.lang;
    G.WM.mountDOM(wins, world, () => { DK.renderTasks(); save(); });
    if (typeof matchMedia !== 'undefined') matchMedia('(max-width: 760px)').addEventListener('change', () => DK.applyTheme());
    // 브라우저 크기가 바뀌면 화면 틀(Spec.frame)도 다시
    let rt = null;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => DK.applySpec(DK.specShown, false), 150); });
    DK.specShown = null;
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

  // 사양 업그레이드(2026-12-03 템포 설계서 「작업 환경 → 사양 업그레이드로 변경」): 번 돈으로 가짜 PC 사양이 오른다.
  //   단계 → 효과는 G.Spec(spec.js), 끊김은 G.Lag(lag.js), 그림은 css/desktop.css(env-0~6 · crt-on · lag-* · fx-0~3 · body.framed).
  //   DK.specShown = 지금 보이는 단계. 게임 중 단계가 오르면 큰 카드(G.DevBig)가 뜰 때 바뀐다(DK.specReveal — 화면이 커지거나 CRT가 꺼지는 걸 보게).
  //   불러오기 · 오프라인 정산 뒤는 바로. 내 PC 패널은 dev.env가 바뀌면 render가 다시 그린다.
  DK.envKey = null;
  DK.envNow = () => {
    const dev = DK.world && DK.world.dev;
    return G.Dev && G.Dev.envView && dev ? G.Dev.envView(dev) : null;
  };
  DK.fxOff = () => !!(DK.world && DK.world.settings && DK.world.settings.fxOff);
  DK.REVEAL_WAIT = 45000;   // 큰 카드가 줄에 밀려도 이 안에는 바뀐다
  DK.applyEnv = () => {
    if (!DK.el || !DK.el.env) return;
    const v = DK.envNow();
    DK.envKey = DK.envSig();
    const stage = v ? v.stage : 0;
    if (DK.specShown == null || stage < DK.specShown) DK.applySpec(stage, false);
    else if (stage > DK.specShown && DK.specWant !== stage) {
      DK.specWant = stage;
      clearTimeout(DK.specTm);
      DK.specTm = setTimeout(() => DK.specReveal(stage), DK.REVEAL_WAIT);
    }
    DK.renderShelf();
  };
  DK.specReveal = stage => {
    const v = DK.envNow(), now = v ? v.stage : 0;
    if (DK.specShown == null || stage <= DK.specShown || stage > now) return;
    clearTimeout(DK.specTm); DK.specWant = null;
    DK.applySpec(stage, true);
  };
  // 내 PC 패널을 다시 그릴 때: 걸음 · 산 부품 · 다음 부품을 살 수 있나 · 언어가 바뀌면
  DK.envSig = () => {
    const dev = DK.world && DK.world.dev;
    if (!dev || !DK.envNow()) return '-1:' + G.lang;
    const nx = G.Dev.partNext ? G.Dev.partNext(DK.world) : null;
    const kb = G.Keys && G.DeskRule ? G.DeskRule.switchNow(dev, G.Keys.current()) + G.DeskRule.switchesOpen(dev).length : '';
    return [dev.env, dev.parts, nx ? (nx.ok ? 2 : nx.open ? 1 : 0) : 3, G.lang, kb].join(':');
  };
  // 다음 큰 부품 사기(패널 · 칩의 「구매」) — 사건은 개발 도구 창이 받아 큰 순간(사양 업그레이드)으로
  DK.buyPart = () => {
    const w = DK.world, r = G.Dev && G.Dev.buyPart ? G.Dev.buyPart(w) : null;
    if (!r || !r.ok) { G.Sfx && G.Sfx.play('click'); return r; }
    G.Sfx && G.Sfx.play('buy');
    if (G.DevView && G.DevView.onEvents) G.DevView.onEvents([r.ev], w);
    if (G.DevView) G.DevView.sig = null;
    DK.save && DK.save();
    DK.render();
    if (G.DevView && G.DevView.render && w.wm && w.wm.wins && w.wm.wins.devtools && w.wm.wins.devtools.open) G.DevView.render(w);
    return r;
  };
  // 다음 부품 줄: 이름 · 개발 속도 ×10 · 값 [구매](살 수 있으면 빛남) / 아직 안 나옴(나오는 누적 매출) / 다 삼
  DK.partRow = () => {
    const w = DK.world, Dev = G.Dev, nx = Dev && Dev.partNext ? Dev.partNext(w) : null;
    if (!w || !w.dev || !Dev.partNext) return [];
    const fx = n => (n < 1e4 ? Math.round(n).toLocaleString('en-US') : G.fmtS(n));   // ×1,000 · ×100만 · $3990만
    const mulRow = h('div.de-mul', null, h('span', { text: G.t('dev.part.speed', { x: fx(Dev.devMul(w.dev)) }) }));
    if (!nx) return [mulRow, h('div.de-buy.done', null, h('span.de-bt', null, h('b', { text: G.t('dev.part.done') })))];
    const sub = nx.open ? G.t('dev.part.mul', { x: nx.mul }) + ' · $' + fx(nx.price) : G.t('dev.part.soon', { n: '$' + fx(nx.at) });
    const btn = h('button.de-bb', { type: 'button', disabled: !nx.ok, onclick: e => { e.stopPropagation(); DK.buyPart(); } }, G.t('dev.part.buy'));
    return [mulRow, h('div.de-buy' + (nx.ok ? '.ok' : nx.open ? '.poor' : '.soon'), null,
      h('span.de-bg', { text: Dev.ENV_BY[nx.id].glyph }),
      h('span.de-bt', null, h('small', { text: G.t('dev.part.next') }), h('b', { text: G.t('dev.env.' + nx.id) }), h('i', { text: sub })),
      nx.open ? btn : null)];
  };
  // 내 PC 패널: 보이는 단계 이름 + 가짜 FPS + 다음 부품 + 모은 주변기기. 같은 조각을 개발 도구 「내 PC」 칩(펼침)도 쓴다(DK.shelfNodes)
  DK.renderShelf = () => {
    const v = DK.envNow();
    DK.el.env.hidden = !v;
    if (!v) return;
    DK.el.env.replaceChildren(...DK.shelfNodes(v));
  };
  // 지금 보이는 단계(업그레이드 연출 전엔 옛 단계)
  DK.shownStage = v => (DK.specShown == null ? (v ? v.stage : 0) : DK.specShown);
  DK.shelfNodes = v => {
    const st = DK.shownStage(v), lk = G.Spec.look(st, DK.fxOff());
    const fps = lk.label ? h('span.de-fps.' + G.Spec.fpsCls(lk.label), { text: lk.label + ' FPS' }) : null;
    const head = h('div.de-h', null, h('small', { text: G.t('dev.env.title') }), h('b', { text: G.t('dev.env.' + G.Dev.ENV_STAGES[st]) }), fps);
    // 부품 표: 이번 단계에 바뀐 칸이 빛난다
    const P = G.Spec.PARTS[st], P0 = st > 0 ? G.Spec.PARTS[st - 1] : P;
    const val = k => (k === 'gpu' || k === 'cpu' ? G.t('dev.spec.' + k + '.' + P[k]) : P[k]);
    const parts = h('div.de-parts', null, ...G.Spec.PART_KEYS.map(k => h('span.de-p' + (P[k] !== P0[k] ? '.new' : ''), null, h('small', { text: G.t('dev.spec.' + k) }), h('b', { text: val(k) }))));
    return [head, parts, ...DK.partRow(), ...(v.gear.length ? [h('div.de-gear', null, ...v.gear.map(e => h('span.de-g', { title: G.t('dev.env.' + e.id), text: e.glyph })))] : []), ...DK.kbdRow()];
  };
  // 키보드 축 고르기(책상 구도 설계서 5절): 열린 축만 누를 수 있다(소품 · 사양 단계로 하나씩 열림, 보이는 것 · 소리만). 고른 축은 settings.keySwitch
  DK.kbdRow = () => {
    const w = DK.world;
    if (!G.Keys || !G.DeskRule || !w) return [];
    const open = G.DeskRule.switchesOpen(w.dev), cur = G.DeskRule.switchNow(w.dev, G.Keys.current());
    const pick = id => { if (!open.includes(id)) return; G.Keys.setSwitch(id); G.Keys.press('k', { sw: id }); DK.save && DK.save(); DK.renderShelf(); if (G.DevView) G.DevView.sig = null; if (G.Desk && G.Desk.render) G.Desk.render(w); };
    return [h('div.de-kbd', null, h('small', { text: G.t('desk.kbd') + ' · ' + open.length + '/' + G.Keys.SWITCHES.length }),
      h('div.de-sws', null, ...G.Keys.SWITCHES.map(id => {
        const ok = open.includes(id), on = id === cur;
        return h('button.de-sw' + (on ? '.on' : '') + (ok ? '' : '.lock'), { type: 'button', 'data-sw': id, disabled: !ok, 'aria-pressed': on ? 'true' : 'false',
          title: ok ? G.t('keys.snd.' + id) : G.t('desk.kbd.locked'), onclick: e => { e.stopPropagation(); pick(id); } }, G.t('keys.sw.' + id));
      })))];
  };
  // 단계 적용: 클래스 · 끊김 · 화면 틀(넓은 화면만 작게) · 창 다시 맞추기. anim = 업그레이드 순간(CRT 꺼짐 → 화면 커짐)
  DK.specScreen = null;
  DK.applySpec = (stage, anim) => {
    if (!DK.el || !G.Spec) return;
    const root = DK.el.root, off = DK.fxOff();
    stage = G.Spec.clampStage(stage == null ? (DK.envNow() || { stage: 0 }).stage : stage);
    const prev = DK.specShown, lk = G.Spec.look(stage, off), was = prev == null ? null : G.Spec.look(prev, off);
    DK.specShown = stage;
    for (let i = 0; i < G.Spec.N; i++) root.classList.toggle('env-' + i, i === stage);
    for (let i = 0; i <= 3; i++) root.classList.toggle('fx-' + i, i === lk.fx);
    if (G.Lag) G.Lag.set(lk, root);
    const crtOff = anim && was && was.crt && !lk.crt;
    clearTimeout(DK.crtTm);
    root.classList.remove('crt-off');
    if (crtOff) {   // 브라운관이 꺼지고(0.6초) 그 뒤에 화면이 커진다
      root.classList.add('crt-off');
      DK.crtTm = setTimeout(() => { root.classList.remove('crt-off', 'crt-on'); DK.setFrame(stage, true); }, 600);
    } else {
      root.classList.toggle('crt-on', lk.crt);
      DK.setFrame(stage, anim);
    }
    if (G.Desk && G.Desk.on) G.Desk.setLook(stage, anim);   // 책상 장면: 모니터 · 키보드 모양이 단계를 따른다
    DK.renderShelf();
  };
  // 화면 틀: 바탕화면 #desktop 자리 · 크기(인라인) · 테두리 모양(data-screen) — 창은 새 크기에 맞춰 다시 놓는다
  DK.setFrame = (stage, anim) => {
    const root = DK.el.root, wins = DK.el.wins, st = DK.world.wm;
    const desk = !!(G.Desk && G.Desk.on && G.Desk.screenSize());   // 책상 장면: 모니터 화면 크기(틀은 진짜 모니터가 그린다)
    const ds = desk ? G.Desk.screenSize() : null;
    const vw = desk ? ds.w : innerWidth, vh = desk ? ds.h : innerHeight, mobile = G.WM.isMobile();
    const f = desk ? { x: 0, y: 0, w: vw, h: vh, full: true } : G.Spec.frame(stage, vw, vh, DK.fxOff());
    const barH = Math.max(0, root.clientHeight - wins.clientHeight);
    const okV = v => v && v.w > 0 && v.h > 0;
    const from = okV(st.view) ? st.view : { w: wins.clientWidth || vw, h: wins.clientHeight || vh - barH };
    const mounting = !DK.specScreen, wasFull = mounting || DK.specScreen.full;
    root.classList.toggle('spec-anim', !!anim);
    clearTimeout(DK.animTm);
    if (anim) DK.animTm = setTimeout(() => root.classList.remove('spec-anim'), 1300);
    if (desk) { /* 자리 · 크기는 desk.js가 */ }
    else if (f.full) { root.style.left = root.style.top = root.style.width = root.style.height = ''; }
    else Object.assign(root.style, { left: f.x + 'px', top: f.y + 'px', width: f.w + 'px', height: f.h + 'px' });
    root.dataset.screen = f.full ? 'full' : G.Spec.look(stage, DK.fxOff()).screen;
    if (typeof document !== 'undefined') document.body.classList.toggle('framed', !f.full);
    DK.specScreen = f;
    if (mobile) return;   // 휴대폰: 창이 화면을 꽉 채운다(자리 안 씀)
    const to = { w: f.w, h: Math.max(200, f.h - barH) };
    // 시작할 때(저장된 창 자리가 다른 크기 기준이면)와 틀이 바뀔 때만 창을 다시 맞춘다 — 게임 중 전체 화면끼리 브라우저 크기만 바뀌면 지금처럼 둔다
    if ((mounting || !(wasFull && f.full)) && (from.w !== to.w || from.h !== to.h)) {
      const defs = sz => {
        const o = {};
        for (const id in st.wins) {
          const app = G.WM.apps[id];
          try { const r = app && G.WM.rectOf(app, sz.w, sz.h); if (r) o[id] = G.WM.fitRect(r, sz.w, sz.h); } catch (e) { /* 자리 없는 창 */ }
        }
        return o;
      };
      G.WM.rescale(st, from, to, defs(from), defs(to));
      G.WM.sync();
    }
    st.view = to;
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
        appBtn('achievements', null, '✦', G.t('ach.title')), appBtn('settings', null, '⚙', G.t('set.title'))),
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
    if (DK.envSig() !== DK.envKey) DK.applyEnv();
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
    if (G.Desk && G.Desk.on) { G.Desk.relabel(); if (G.FanView && G.FanView.refresh) G.FanView.refresh(); }   // 책상 장면: 방 글 · 핸드폰 게임(창이 아님)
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
