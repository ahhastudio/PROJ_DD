'use strict';
// 수선 창(修仙挂机): 장면 · 머리 표시 · 수위 막대 · 탭 · 로그를 묶고 창 관리자에 등록한다.
G.XiuView = G.XiuView || {};
(() => {
  const V = G.XiuView, h = G.h;
  V.sig = {}; V.tab = 'cultivate'; V.busy = false; V.scrambleUntil = 0; V.pickPills = [];
  const TABS = [
    { id: 'cultivate', key: 'tab.cultivate', open: () => true, build: (v, w) => G.XiuPanel.cultivateTab(v, w) },
    { id: 'market', key: 'tab.market', open: s => G.Xiu.unlocked(s, 'market'), build: (v, w) => G.XiuTabs.market(v, w) },
    { id: 'bag', key: 'tab.bag', open: () => true, build: (v, w) => G.XiuTabs.bag(v, w) },
    { id: 'tech', key: 'tab.tech', open: s => G.Xiu.unlocked(s, 'market'), build: (v, w) => G.XiuTabs.tech(v, w) },
    { id: 'alchemy', key: 'tab.alchemy', open: s => G.Xiu.unlocked(s, 'alchemy'), build: (v, w) => G.XiuTabs.alchemy(v, w) },
    { id: 'refine', key: 'tab.refine', open: s => G.Xiu.unlocked(s, 'artifact'), build: (v, w) => G.XiuSys.refine(v, w) },
    { id: 'secret', key: 'tab.secret', open: s => G.Xiu.unlocked(s, 'secret'), build: (v, w) => G.XiuSys.secret(v, w) },
    { id: 'lottery', key: 'tab.lottery', open: s => G.Xiu.unlocked(s, 'market'), build: (v, w) => G.XiuSys.lottery(v, w) },
    { id: 'info', key: 'tab.info', open: () => true, build: (v, w) => G.XiuInfo.info(v, w) },
    { id: 'codex', key: 'tab.codex', open: () => true, build: (v, w) => G.XiuInfo.codex(v, w) },
  ];

  V.mount = (body, w) => {
    V.world = w;
    V.root = body.closest('.win') || body;
    const stage = h('div.xiu-stage');
    V.overlay = h('div.xiu-overlay');
    stage.append(V.overlay, G.XiuPanel.hud(V));
    V.hudEl.querySelector('.realm').addEventListener('click', () => G.ItemCard.openRealm(V.cardHost, V.world.xiu));
    V.scene = G.XiuScene.create(stage);
    stage.prepend(V.scene.canvas);
    V.nav = h('nav.xiu-tabs');
    V.tabBody = h('div.xiu-tabbody');
    const xiu = h('div.xiu', null, stage, G.XiuPanel.bar(V), V.nav, V.tabBody, G.XiuPanel.log(V));
    body.append(xiu);
    V.cardHost = xiu;
    V.hold = false;
    V.tabBody.addEventListener('pointerdown', () => { V.hold = true; });
    addEventListener('pointerup', () => { V.hold = false; }); addEventListener('pointercancel', () => { V.hold = false; });
    G.XiuEvent.badge(V);
    V.loop();
    V.render(w);
  };

  // 장면 그리기: 창이 보일 때만
  V.loop = () => {
    const step = now => {
      const w = V.world, win = w.wm.wins.xiuxian;
      if (win && win.open && !win.min && !document.hidden) {
        const s = w.xiu, mods = G.TR.mods(w.tr, Date.now());
        const flow = s.bottleneck || s.capped || s.ascended ? 0.1 : Math.min(1, 0.2 + s.alloc.meditate * 0.5 * Math.log10(1 + mods.mul('xiuwei') * mods.mul('speed') * 3));
        G.XiuScene.frame(V.scene, now, { realm: s.ascended ? 9 : s.realm, flow });
        V.maybeBeast(now);
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // 역련 중 가끔 요수가 지나간다 → 누르면 영석 (클릭 보너스)
  V.nextBeast = 0;
  V.maybeBeast = now => {
    const s = V.world.xiu;
    if (V.busy || s.alloc.train <= 0 || now < V.nextBeast) return;
    V.nextBeast = now + 15000 + Math.random() * 25000;
    const kinds = ['beast_wolf', 'beast_boar', 'beast_python', 'beast_crane'], img = G.Assets.img(kinds[Math.min(3, Math.floor(s.realm / 2))]);
    let done = false;
    const el = h('button.fx-beast', { 'aria-label': 'beast', onpointerdown: e => {
      e.stopPropagation(); if (done) return; done = true; el.classList.add('slain');
      const gain = Math.round(20 * G.D.REALMS[s.realm].power * G.TR.mods(V.world.tr, Date.now()).mul('stones'));
      s.stones += gain; G.Sfx.play('coin'); G.Desktop.toast('◆ +' + G.fmt(gain)); setTimeout(() => el.remove(), 400);
    } }, img ? h('img', { src: img.src, alt: '' }) : h('span.fx-beast-ph', { text: '兽' }));
    V.overlay.append(el);
    setTimeout(() => el.remove(), 7000);
  };

  V.tabSig = w => {
    const s = w.xiu, tr = w.tr;
    return JSON.stringify([V.tab, G.lang, V.busy, V.pickPills, s.realm, s.minor, s.bottleneck, s.capped, s.ascended, s.tech, s.techs, s.pills, s.herbs, s.cores,
      s.artifacts, s.equipped, s.natal, Math.round(s.warm * 100), s.alloc, s.failStreak, s.tribRetry, s.recipe, Object.keys(s.skill).length && Object.values(s.skill).reduce((a, b) => a + b, 0),
      Math.floor(Math.log10(s.stones + 1) * 20), G.Market.period(s), tr.on, s.auto, tr.lockedUntil > Date.now(), s.unlocks, s.mats, s.refine, s.damaged, s.keys, s.pity, s.toxin >= 60, w.achSeen, Object.keys(w.ach || {}).length, G.XiuSys.last && G.XiuSys.last.length, tr.values]);
  };

  // 탭 묶음: 수련 / 장비 / 바깥 / 기록 (상용 게임의 하단 메뉴처럼)
  const GROUPS = [
    { id: 'cult', key: 'grp.cult', tabs: ['cultivate', 'alchemy'] },
    { id: 'gear', key: 'grp.gear', tabs: ['bag', 'refine', 'tech'] },
    { id: 'out', key: 'grp.out', tabs: ['market', 'secret', 'lottery'] },
    { id: 'rec', key: 'grp.rec', tabs: ['info', 'codex'] },
  ];
  const groupOf = tab => GROUPS.find(g => g.tabs.includes(tab));
  V.goto = (w, tab) => {
    V.tab = tab; V.sig.tab = null;
    w.help = w.help || {};
    if (!w.help[tab] && G.LANG[G.lang]['help.' + tab]) { w.help[tab] = 1; G.ItemCard.open(V.cardHost, { name: G.t('tab.' + tab), subtitle: G.t('help.title'), rarity: 'q2', flavor: G.t('help.' + tab), effects: [] }, h('span.ico.ico-ph', { text: '?' }), [{ label: G.t('ui.ok'), onclick: () => {} }]); }
    V.render(w);
  };

  V.render = w => {
    if (!V.hudEl) return;
    G.XiuPanel.renderHud(V, w);
    G.XiuPanel.renderBar(V, w);
    const s = w.xiu, tab = id => TABS.find(t => t.id === id);
    if (!tab(V.tab).open(s)) V.tab = 'cultivate';
    if (V.tab === 'codex') w.achSeen = Object.keys(w.ach || {}).length;
    const dots = G.Dots.compute(w), gdots = G.Dots.groups(dots), cur = groupOf(V.tab);
    const navSig = G.lang + TABS.map(t => t.open(s)).join() + V.tab + JSON.stringify(dots);
    if (V.sig.nav !== navSig) {
      V.sig.nav = navSig;
      const groups = GROUPS.filter(g => g.tabs.some(id => tab(id).open(s)));
      V.nav.replaceChildren(
        h('div.grp', null, ...groups.map(g => h('button' + (g === cur ? '.on' : '') + (gdots[g.id] && g !== cur ? '.dot' : ''), { onclick: () => V.goto(w, g.tabs.find(id => tab(id).open(s))) }, G.t(g.key)))),
        h('div.sub', null, ...cur.tabs.filter(id => tab(id).open(s)).map(id => h('button' + (id === V.tab ? '.on' : '') + (dots[id] && id !== V.tab ? '.dot' : ''), { onclick: () => V.goto(w, id) }, G.t(tab(id).key)))));
    }
    const sig = V.tabSig(w), act = document.activeElement;
    const busyUI = V.hold || (act && V.tabBody.contains(act) && (act.tagName === 'SELECT' || (act.tagName === 'INPUT' && act.type === 'range')));
    G.XiuPanel.live(V, w);
    if (V.sig.tab !== sig && !busyUI) { V.sig.tab = sig; const sc = V.tabBody.scrollTop; V.tabBody.replaceChildren(TABS.find(t => t.id === V.tab).build(V, w)); V.tabBody.scrollTop = sc; }
    G.XiuPanel.renderLog(V, w);
    G.XiuEvent.render(V, w);
  };

  // 장면 위로 떠오르는 글 (+수위 · 소경지 상승 등)
  V.float = (text, cls, x) => {
    if (!V.overlay || (V.world.settings && V.world.settings.particles === false && cls === 'gain')) return;
    const el = h('div.fx-float' + (cls ? '.' + cls : ''), { text, style: { left: (x == null ? 50 + (Math.random() - 0.5) * 30 : x) + '%' } });
    V.overlay.append(el); setTimeout(() => el.remove(), 1600);
  };
  // 시계에서 온 사건에 맞춰 연출 · 소리
  V.lastX = null; V.lastT = 0;
  V.onEvents = (events, w) => {
    const win = w.wm.wins.xiuxian, visible = win && win.open && !win.min;
    for (const e of events) {
      if (e.type === 'minor') { if (visible) { V.float(G.Xiu.stageText(e.vars.stage[0], e.vars.stage[1]), 'stage'); V.scene.fx.flash = Math.max(V.scene.fx.flash, 0.25); } G.Sfx && G.Sfx.play('minor'); }
      if (e.type === 'unlock') G.Sfx && G.Sfx.play('unlock');
      if (e.type === 'injury' && visible) V.float(G.t('log.injury'), 'bad');
    }
    // 1.5초마다 쌓인 수위를 "+N"으로 띄운다
    const now = Date.now(), s = w.xiu;
    if (visible && now - V.lastT > 1500) {
      const key = s.realm * 100 + s.minor;
      if (V.lastX && V.lastX.key === key && s.xiuwei > V.lastX.v) V.float('+' + G.fmt(Math.round(s.xiuwei - V.lastX.v)), 'gain', 30 + Math.random() * 40);
      V.lastX = { key, v: s.xiuwei }; V.lastT = now;
    }
  };
  V.refresh = () => { V.sig.tab = null; V.render(V.world); G.Desktop.save(); };

  V.doBreak = () => {
    const w = V.world, s = w.xiu;
    if (V.busy) return;
    const a = G.Xiu.startBreak(s, G.TR.mods(w.tr, Date.now()), V.pickPills.slice());
    if (!a) return;
    if (a.blocked) { G.Desktop.toast(G.t('ui.techBlocks', { realm: G.t(G.D.REALMS[a.target].nameKey) })); return; }
    V.pickPills = [];
    G.XiuFX.breakthrough(V, w, a).then(() => { V.refresh(); G.Desktop.renderTasks(); });
  };

  V.glitch = () => { if (V.overlay && V.world.wm.wins.xiuxian && V.world.wm.wins.xiuxian.open) { G.XiuFX.glitch(V); V.sig.tab = null; } };

  V.app = {
    id: 'xiuxian', titleKey: 'app.xiuxian', icon: 'desk_xiuxian', glyph: '仙', rect: { x: 36, y: 24, w: 600, h: 680 },
    mount: (body, w) => V.mount(body, w), render: w => V.render(w), relabel: w => { V.sig = {}; V.render(w); },
  };
})();
