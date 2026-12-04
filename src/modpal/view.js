'use strict';
// ModPal 창 — 넓은 현대 앱: 왼쪽 「내 게임」 사이드바, 오른쪽 게임 머리띠 · 주 스위치 · 게이지 · 기능 카드.
// 규칙은 G.MP만 부른다. 획득(해금 · 단계)은 G.MP.offer / acquire / acquireStep / wallet — 출처가 무엇인지 모른다.
G.MPView = G.MPView || {};
(() => {
  const V = G.MPView, MP = G.MP, h = G.h;
  V.sig = null;
  V.shardHero = null;
  const now = () => Date.now();
  const fmtX = v => '×' + (Math.round(v * 100) / 100);
  const toast = (text, cls) => G.Desktop.toast(text, cls);
  const whyText = why => G.t(why.key, why.vars);
  const priceText = p => G.t('mp.price', { cur: G.t('mp.' + p.key), n: G.fmt(p.n) });
  const changed = () => { G.Desktop.save(); V.sig = null; V.busyUntil = 0; V.touching = false; V.render(V.world); };

  // ── 조작 ──
  const blocked = () => {
    const why = MP.blockWhy(V.world, now());
    if (why) { toast(G.t(why), 'bad'); return true; }
    return false;
  };
  // 개발 도구에서 막 배포한 기능은 카드가 빛난다(dev.fresh) — 플레이어가 그 기능을 만지면 꺼진다
  const seen = id => { const d = V.world && V.world.dev; if (d && Array.isArray(d.fresh)) { const i = d.fresh.indexOf(id); if (i >= 0) d.fresh.splice(i, 1); } };
  V.toggle = id => {
    if (blocked()) return false;
    seen(id);
    const mp = V.world.mp2;
    if (!MP.owned(mp, id)) { toast(G.t('mp.why.notOwned'), 'bad'); return false; }
    if (!MP.toggle(mp, id, now(), V.world)) return false;
    G.Sfx.play('click');
    // 자동 관리 기능을 켜면 그 자리에서 한 번 돈다(10분을 기다리지 않게) — 결과는 펼친 줄의 기록으로
    if (mp.on[id] && G.MPAuto && G.MPAuto.grpOf(id) && G.Clock.fanAuto) {
      const r = G.Clock.fanAuto(V.world, now(), null, null, true);
      if (r && r.length) { toast(G.t('mp.am.ran', { n: r.length }), 'unlock'); if (G.FanView) G.FanView.sig = {}; }
    }
    changed();
    return true;
  };
  V.setValue = (id, v) => { if (blocked()) return; seen(id); MP.setValue(V.world.mp2, id, v); G.Sfx.play('click'); changed(); };
  V.act = (id, arg) => {
    if (blocked()) return;
    seen(id);
    const r = MP.act(V.world, id, arg, now());
    if (!r.ok) { toast(whyText(r.why), 'bad'); return; }
    const f = MP.feat(id);
    const msg = id === 'shards' ? G.t('mp.done.shards', { hero: G.t('fan.hero.' + arg), n: f.n })
      : id === 'questRush' ? G.t('mp.done.questRush', { n: r.out.n }) : G.t('mp.done.' + id);
    toast(msg, 'unlock'); G.Sfx.play('coin');
    if (G.FanModFx) G.FanModFx.burst(id);   // 방치 용사단 화면에 주입 연출
    if (r.events && r.events.length) {
      V.onEvents(r.events, V.world);
      if (G.MPCrash) G.MPCrash.onEvents(r.events, V.world);
      if (G.FanView && G.FanView.onEvents) G.FanView.onEvents(r.events, V.world);
    }
    changed();
  };
  V.buy = (id, step) => {
    const r = step ? MP.acquireStep(V.world, id, now()) : MP.acquire(V.world, id, now());
    if (!r.ok) { toast(whyText(r.why), 'bad'); return; }
    toast(G.t(step ? 'mp.stepUp' : 'mp.unlocked', { name: G.t(MP.feat(id).labelKey) }), 'unlock');
    G.Sfx.play(step ? 'buy' : 'unlock');
    changed();
  };
  V.setCat = c => { V.world.mp2.ui = V.world.mp2.ui || {}; V.world.mp2.ui.cat = c; changed(); };

  // ── 조각 ──
  const sw = (on, dis, onclick, label) => h('button.mp-sw' + (on ? '.on' : ''), { role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': label, disabled: dis, onclick }, h('i'));
  const badges = f => [f.pro ? h('span.mp-badge.pro', { text: G.t('mp.pro') }) : null, f.cosmetic ? h('span.mp-badge.cos', { text: G.t('mp.cosmetic') }) : null];

  const valueCtl = (w, f, own, dis) => {
    const mp = w.mp2, cap = own ? MP.capOf(mp, f.id) : -1, cur = own ? MP.curValue(mp, f.id) : null;
    const chips = h('div.mp-chips', null, ...f.steps.map((v, i) => i <= cap
      ? h('button.mp-chip' + (v === cur ? '.cur' : ''), { disabled: dis, onclick: () => V.setValue(f.id, v) }, fmtX(v))
      : h('span.mp-chip.lock', { text: fmtX(v) })));
    const out = [chips];
    const n = own ? MP.nextStep(mp, f.id) : null;
    if (n) {
      const o = MP.offer(w, f.id, n);
      out.push(o.ok
        ? h('button.mp-up' + (wal(w) < o.price.n ? '.poor' : ''), { onclick: () => V.buy(f.id, n) }, '+ ' + fmtX(f.steps[n - 1]) + ' · ' + priceText(o.price))
        : h('span.mp-need', { text: fmtX(f.steps[n - 1]) + ' · ' + whyText(o.why) }));
    } else if (own) out.push(h('span.mp-max', { text: G.t('mp.max') }));
    return out;
  };
  const editCtl = (w, f, own, dis) => {
    const v = own ? MP.curValue(w.mp2, f.id) : f.min;
    return [h('div.mp-edit', null,
      h('button.mp-step', { disabled: dis || !own || v <= f.min, 'aria-label': '-', onclick: () => V.setValue(f.id, v - 1) }, '−'),
      h('b.mp-num', { text: 'VIP ' + v }),
      h('button.mp-step', { disabled: dis || !own || v >= f.max, 'aria-label': '+', onclick: () => V.setValue(f.id, v + 1) }, '+'))];
  };
  const actionCtl = (w, f, own, dis) => {
    if (f.id !== 'shards') return [h('button.mp-act', { disabled: dis || !own, onclick: () => V.act(f.id) }, G.t('mp.use'))];
    const ids = Object.keys((w.fan && w.fan.heroes) || {});
    if (!ids.includes(V.shardHero)) V.shardHero = ids[0] || null;
    const sel = h('select.mp-pick', { 'aria-label': G.t('mp.pick'), disabled: dis || !own || !ids.length, onchange: e => { V.shardHero = e.target.value; } },
      ...(ids.length ? ids.map(id => h('option', { value: id, selected: id === V.shardHero, text: G.t('fan.hero.' + id) })) : [h('option', { text: G.t('mp.noHeroes') })]));
    return [h('div.mp-row', null, sel, h('button.mp-act', { disabled: dis || !own || !ids.length, onclick: () => V.act(f.id, V.shardHero) }, '+' + f.n))];
  };

  // 개발 진행률(안 가진 기능만) — 서명에 넣어 진행이 보이게
  const devSig = w => (G.Dev && w.dev ? Object.keys(w.dev.prog || {}).map(k => k + ':' + Math.floor(w.dev.prog[k] || 0)).join(',') : '');
  const wal = w => { const x = MP.wallet(w); return x ? x.n : 0; };

  V.card = (w, f, dis) => {
    const mp = w.mp2, own = MP.owned(mp, f.id), on = own && !!mp.on[f.id] && !MP.isBroken(mp, f.id);
    const switchable = f.kind === 'toggle' || f.kind === 'value' || f.kind === 'edit';
    const head = h('div.mp-card-top', null,
      h('div.mp-card-title', null, h('b.mp-card-name', { text: G.t(f.labelKey) }), ...badges(f)),
      switchable ? sw(on, dis || !own || MP.isBroken(mp, f.id), () => V.toggle(f.id), G.t(f.labelKey)) : null);
    const ctl = f.kind === 'value' ? valueCtl(w, f, own, dis) : f.kind === 'edit' ? editCtl(w, f, own, dis) : f.kind === 'action' ? actionCtl(w, f, own, dis) : [];
    // 자동 관리 기능: 펼치면 항목 켜기/끄기 · 최근 기록(view_auto.js)
    const auto = G.MPAuto && G.MPAuto.grpOf(f.id), redraw = () => { V.sig = null; V.busyUntil = 0; V.touching = false; V.render(V.world); }, autoOpen = !!(auto && G.MPAuto.open[f.id]);
    if (auto) ctl.push(G.MPAuto.btn(w, f, redraw));
    const foot = [];
    const bk = own && MP.isBroken(mp, f.id);
    if (bk) {
      const dc = G.Dev && w.dev && G.Dev.card(w, f.id);
      const pct = dc && dc.need > 0 ? Math.min(99, Math.floor(dc.pts / dc.need * 100)) : 0;
      foot.push(h('span.mp-need.big.mp-broken', { text: '⚠ ' + G.t('mp.broken', { n: pct }) }));
    }
    if (!own) {
      const o = MP.offer(w, f.id, null);
      foot.push(o.ok
        ? h('button.mp-buy' + (wal(w) < o.price.n ? '.poor' : ''), { onclick: () => V.buy(f.id, null) }, G.t('mp.unlock', { price: priceText(o.price) }))
        : o.why.key === 'mp.why.develop' && G.DevView && G.DevView.focus
          ? h('button.mp-devgo', { title: whyText(o.why), onclick: () => G.DevView.focus(f.id) }, G.t('mp.devGo'))
          : h('span.mp-need.big', { text: '⊘ ' + whyText(o.why) }));
      const dc = G.Dev && w.dev && G.Dev.card(w, f.id);
      if (dc && dc.need > 0) foot.push(h('small.mp-devprog', { text: G.t('mp.devProg', { pts: G.fmt(Math.floor(dc.pts)), need: G.fmt(dc.need) }) }));
    }
    if (f.hotkey) foot.push(h('kbd.mp-key', { text: f.hotkey }));
    const fresh = own && !!(w.dev && Array.isArray(w.dev.fresh) && w.dev.fresh.includes(f.id));
    return h('div.mp-card' + (on ? '.on' : '') + (own ? '' : '.locked') + (bk ? '.broken' : '') + (f.pro ? '.pro' : '') + (fresh ? '.fresh' : '') + (autoOpen ? '.wide' : ''), { 'data-id': f.id },
      h('div.mp-card-body', null, head, h('p.mp-card-desc', { text: G.t(f.descKey) }), h('div.mp-card-ctl', null, ...ctl),
        autoOpen ? G.MPAuto.panel(w, f, () => { G.Desktop.save(); redraw(); }) : null),
      foot.length ? h('div.mp-card-foot', null, ...foot) : null);
  };

  // ── 틀 ──
  V.mount = (body, w) => {
    V.world = w;
    const soon = [1, 2, 3].map(i => h('button.mp-game.soon', { onclick: () => toast(G.t('mp.soonMsg')) },
      h('span.mp-gico', { text: '?' }), h('span.mp-gname', { 'data-k': 'mp.soon.' + i }), h('small.mp-soon-tag', { 'data-k': 'mp.soonTag' })));
    V.el = {};
    V.el.side = h('aside.mp-side', null,
      h('div.mp-logo', null, h('span.mp-mark', { 'aria-hidden': 'true' }), h('span.mp-word', { text: 'ModPal' })),
      h('div.mp-sec', { 'data-k': 'mp.games' }),
      h('div.mp-games', null,
        h('button.mp-game.sel', null, h('span.mp-gico.mp-gico-fan', { text: '⚔' }), h('span.mp-gname', { 'data-k': 'app.fantasy' }), V.el.dot = h('i.mp-dot')),
        ...soon),
      V.el.wallet = h('div.mp-wallet'));
    V.el.conn = h('div.mp-conn');
    V.el.master = h('div.mp-master');
    V.el.gauge = h('div.mp-gauge', null, h('div.mp-g-top', null, h('span.lbl'), h('span.val')), h('div.mp-g-bar', null, h('div.fill')), h('div.mp-g-sub'), h('div.mp-risk'));
    V.el.tabs = h('nav.mp-tabs');
    V.el.grid = h('div.mp-grid');
    V.el.main = h('main.mp-main', null,
      h('header.mp-hero', null, h('div.mp-hero-art', { 'aria-hidden': 'true' }, '⚔'),
        h('div.mp-hero-txt', null, h('h2.mp-hero-name', { 'data-k': 'app.fantasy' }), V.el.conn)),
      h('div.mp-ctrl', null, V.el.master, V.el.gauge),
      V.el.tabs, V.el.grid);
    V.el.root = h('div.modpal', null, V.el.side, V.el.main);
    V.watchScroll(V.el.root);
    body.append(V.el.root);
    V.installKeys();
    V.sig = null;
    V.render(w);
  };

  const labels = () => { for (const e of V.el.root.querySelectorAll('[data-k]')) e.textContent = G.t(e.dataset.k); };
  const editing = () => { const a = document.activeElement; return !!(a && V.el.root.contains(a) && (a.tagName === 'SELECT' || (a.tagName === 'INPUT' && a.type === 'text'))); };

  // 스크롤 · 터치 중에는 카드 목록을 갈아 끼우지 않는다(손가락 아래 카드가 바뀌면 휴대폰이 스크롤을 놓쳐 맨 위로 튄다). 멈추고 0.7초 뒤 다시 그림
  const scrolling = () => performance.now() < (V.busyUntil || 0) || !!V.touching;
  V.watchScroll = el => {
    const busy = () => { V.busyUntil = performance.now() + 700; };
    for (const ev of ['scroll', 'wheel', 'touchmove']) el.addEventListener(ev, busy, { passive: true });
    el.addEventListener('touchstart', () => { V.touching = true; busy(); }, { passive: true });
    for (const ev of ['touchend', 'touchcancel']) el.addEventListener(ev, () => { V.touching = false; busy(); }, { passive: true });
  };
  // 카드 목록을 갈아 끼우기 전 스크롤 자리(바깥 스크롤 상자들 + 펼친 자동 기록 상자)를 적어 두고, 끼운 뒤 되돌리는 함수를 준다
  V.keepScroll = () => {
    const outer = [];
    for (let e = V.el.grid.parentElement; e; e = e.parentElement) if (e.scrollTop > 0) outer.push([e, e.scrollTop]);
    const logs = [...V.el.grid.querySelectorAll('.mp-am-log')].map(e => e.scrollTop);
    return () => {
      for (const [e, y] of outer) e.scrollTop = y;
      V.el.grid.querySelectorAll('.mp-am-log').forEach((e, i) => { if (logs[i]) e.scrollTop = logs[i]; });
    };
  };

  V.render = w => {
    if (!V.el) return;
    const mp = w.mp2;
    if (!mp) return;
    const t = now(), halted = MP.halted(mp, t), run = !!w.fan && (G.Clock.attached ? G.Clock.attached(w) : G.Clock.fanRunning(w)), block = MP.blockWhy(w, t), cat = MP.catOf(mp);
    const wl = MP.wallet(w), src = MP.source(mp);
    const ch = w.fan ? G.Fan.chapterOf(w.fan) : 0;
    const sig = JSON.stringify([G.lang, mp.owned, mp.on, mp.values, mp.caps, cat, halted, run, wl && wl.n, ch, devSig(w), mp.broken, Object.keys((w.fan && w.fan.heroes) || {}), MP.devAll, w.dev && w.dev.fresh, G.MPAuto ? G.MPAuto.sig(w) : '']);
    if (sig !== V.sig && !editing() && !scrolling()) {
      V.sig = sig;
      labels();
      V.el.master.replaceChildren(
        h('div.mp-m-txt', null, h('b', { text: G.t('mp.master') }), h('small', { text: G.t('mp.masterD') })),
        h('div.mp-m-sw', null, sw(!!mp.on.master, !!block, () => V.toggle('master'), G.t('mp.master')), h('kbd.mp-key', { text: MP.feat('master').hotkey })));
      V.el.master.classList.toggle('on', !!mp.on.master);
      V.el.tabs.replaceChildren(...['all', ...MP.CATS].map(c => h('button.mp-tab' + (c === cat ? '.on' : '') + (c === 'auto' && G.MPAuto && G.MPAuto.catDot(w) ? '.dot' : ''), { onclick: () => V.setCat(c) }, G.t('mp.cat.' + c))));
      // 다시 그려도 스크롤 자리는 그대로(같은 묶음일 때)
      const keep = cat === V.lastCat ? V.keepScroll() : null;
      V.el.grid.replaceChildren(...MP.inCat(cat).map(f => V.card(w, f, !!block)));
      if (keep) keep();
      V.lastCat = cat;
      V.el.root.classList.toggle('blocked', !!block);
    }
    // 프레임마다: 연결 · 잔고 · 게이지
    V.el.conn.className = 'mp-conn ' + (run ? 'ok' : 'bad');
    V.el.conn.textContent = run ? '● ' + G.t('mp.connected') : '○ ' + G.t(G.Usb && !G.Usb.on(w) ? 'mp.noUsb' : 'mp.noGame');
    V.el.dot.className = 'mp-dot' + (run ? ' ok' : '');
    V.el.wallet.replaceChildren(
      h('small', { text: G.t('mp.src') + ' · ' + (src ? G.t(src.labelKey) : '—') }),
      wl ? h('div.mp-bal', null, h('span.mp-coin', { text: '◆' }), h('b', { text: G.fmt(wl.n) }), h('span', { text: ' ' + G.t('mp.' + wl.key) })) : null);
    const g = V.el.gauge, gv = Math.max(0, Math.min(100, mp.gauge));
    g.querySelector('.lbl').textContent = G.t('mp.gauge');
    g.querySelector('.val').textContent = Math.floor(gv) + '%';
    g.querySelector('.fill').style.width = gv.toFixed(1) + '%';
    g.classList.toggle('hot', gv >= MP.CFG.warn);
    g.classList.toggle('halt', halted);
    const r = MP.rate(mp, MP.tuneOf(V.world));
    g.querySelector('.mp-g-sub').textContent = halted ? G.t('mp.recover', { s: MP.haltLeft(mp, t) }) : r > 0 && run ? G.t('mp.rate', { r: Math.round(r * 100) / 100 }) : '';
    // 안정성 분석기(개발 도구 qa.stab) 위험 표: 켜진 기능마다 초당 과부하, 큰 순 상위 4개
    const rt = G.Dev && w.dev && G.Dev.riskTable ? G.Dev.riskTable(w) : null, rk = rt ? JSON.stringify([G.lang, rt]) : '';
    const re = g.querySelector('.mp-risk');
    if (re.dataset.k !== rk) {
      re.dataset.k = rk;
      re.replaceChildren(...(rt ? [h('b', { text: G.t('mp.risk.title') }), ...(rt.length ? rt.slice(0, 4).map(x => h('span.mp-risk-row', null, h('span', { text: G.t('mp.f.' + x.id) }), h('i', { text: (Math.round(x.r * 100) / 100) + '%/' + G.t('mp.risk.sec') }))) : [h('span', { text: G.t('mp.risk.none') })])] : []));
    }
  };

  V.onEvents = (events, w) => {
    for (const e of events) if (e.type === 'palGain') toast(G.t('mp.gain.' + e.why, { n: G.fmt(e.n) }), 'mp-gain');
    // mpCrash 연출은 Task 7(crash_view.js)
  };

  // 단축키: Alt+Shift+글자 (G.MP.matchHotkey). ModPal 창이 열려 있을 때만, 글자 입력 중이면 무시, 꾹 눌러도 한 번
  V.installKeys = () => {
    if (V.keysOn) return; V.keysOn = true;
    document.addEventListener('keydown', e => {
      const tg = e.target, tag = tg && tg.tagName;
      if ((tag === 'INPUT' && tg.type === 'text') || tag === 'TEXTAREA' || tag === 'SELECT' || (tg && tg.isContentEditable)) return;
      const id = MP.matchHotkey(e);
      if (!id) return;
      const wi = V.world && V.world.wm.wins.modpal;
      if (!wi || !wi.open) return;
      e.preventDefault();
      if (e.repeat) return;
      if (V.toggle(id)) {
        const st = V.world.mp2.on[id];
        toast(G.t('mp.hk', { name: G.t(MP.feat(id).labelKey), st: G.t(st ? 'mp.st.on' : 'mp.st.off') }), st ? 'unlock' : null);
      }
    });
  };

  V.app = {
    id: 'modpal', titleKey: 'mp.name', icon: 'desk_modpal', glyph: '◆', rect: (vw, vh) => G.WM.layout(vw, vh).modpal,
    mount: (body, w) => V.mount(body, w), render: w => V.render(w), relabel: w => { V.sig = null; V.render(w); },
  };
})();
