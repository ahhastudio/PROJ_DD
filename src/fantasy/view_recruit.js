'use strict';
// 모집소 탭: 1 · 10회 모집(전단 먼저, 모자라면 다이아) · 카드 뒤집기 · SSR 빛기둥 · 관심 명단 · 모집 증표 교환.
G.FanRecruitView = G.FanRecruitView || {};
(() => {
  const R = G.FanRecruitView, h = G.h;
  const FD = G.FD;
  R.st = { fac: 'tide' };
  const BIG = new Set(['ssr', 'wanderer']);

  R.mount = (V, pane) => { R.el = h('div.fan-scroll'); pane.append(R.el); };
  R.render = (V, w) => {
    const fan = w.fan;
    const sig = JSON.stringify([G.lang, fan.unlocked.recruit, fan.unlocked.focus, fan.cur.flyer, fan.cur.dia, fan.cur.badge, fan.focus, R.st, V.partsTick]);
    V.rebuild(R.el, sig, () => build(V, fan));
  };

  const doRecruit = (V, fan, n) => {
    const rng = G.rng(fan.rs);
    const r = G.Fan.recruit(fan, n, rng, G.Clock.fanMods(V.world, Date.now()));
    if (!r.ok) { V.toast(G.t('fan.ui.noDia')); return; }
    fan.rs = rng.state();
    G.FanView.autoMark('recruit');
    V.dirty();
    reveal(V, r.got);
  };

  // 오늘의 얼굴: 날짜로 ssr 셋을 고른다(관심 명단이 있으면 그중에서)
  const faces = fan => {
    const focus = Object.values(fan.focus).flat();
    const pool = focus.length >= 3 ? focus : FD.HEROES.filter(x => x.rarity === 'ssr').map(x => x.id);
    const day = Math.floor(G.FanView.gnow() / 864e5);
    return [0, 1, 2].map(k => pool[(day * 7 + k * 11) % pool.length]);
  };

  const banner = (V, fan, locked) => {
    const R_ = G.Fan.RATES;
    return h('div.fan-banner' + (locked ? '.locked' : ''), null,
      h('div.faces', null, ...faces(fan).map((id, i) => V.heroCv(id, i === 1 ? 112 : 88, 'face' + (i === 1 ? '.mid' : '')))),
      h('div.bt', null, h('b', null, G.t('fan.ui.recruit')), h('span', null, G.t('fan.ui.recruitD'))),
      h('div.rates', null, G.t('fan.ui.rates', { r: (R_.r * 100).toFixed(1), sr: (R_.sr * 100).toFixed(1), ssr: (R_.ssr * 100).toFixed(2) })));
  };

  const build = (V, fan) => {
    if (!fan.unlocked.recruit) return [banner(V, fan, true), h('div.fan-card.locked.center', null, V.icon('lock', 'big'), h('b', null, G.t('fan.ui.recruit')), h('div.fan-sub', null, V.lockMsg('recruit')))];
    const btn = (n, cls) => {
      const c = G.Fan.recruitCost(fan, n), ok = fan.cur.dia >= c.dia;
      return h('button.fan-btn.big.' + cls, { disabled: !ok, onclick: () => doRecruit(V, fan, n) },
        h('b', null, G.t(n === 1 ? 'fan.ui.recruit1' : 'fan.ui.recruit10')),
        h('span.cl', null, c.flyer ? V.cost(fan, 'flyer', c.flyer) : null, c.dia ? V.cost(fan, 'dia', c.dia) : null));
    };
    return [
      banner(V, fan),
      h('div.fan-have', null, h('span.fan-cost', null, V.icon('flyer'), V.fmt(fan.cur.flyer)), h('span.fan-cost', null, V.icon('dia'), V.fmt(fan.cur.dia))),
      h('div.fan-rbtns', null, btn(1, 'b'), btn(10, 'y')),
      badgeCard(V, fan),
      focusCard(V, fan),
    ];
  };

  const badgeCard = (V, fan) => {
    const need = G.Fan.RECRUIT.badgeNeed, n = fan.cur.badge;
    return h('div.fan-card', null,
      h('div.fan-h', null, V.icon('badge'), G.t('fan.ui.badge'), h('span.grow'), h('span.fan-sub', null, G.t('fan.ui.badgeD', { n: need }))),
      h('div.fan-row', null,
        h('div.fan-prog' + (n >= need ? '.full' : ''), null, h('i', { style: { width: Math.min(100, 100 * n / need) + '%' } }), h('em', null, n + ' / ' + need)),
        h('button.fan-btn.y.sm', { disabled: n < need, onclick: () => badgePicker(V, fan) }, G.t('fan.ui.pickHero'))));
  };

  const badgePicker = (V, fan) => {
    const list = FD.HEROES.filter(x => x.rarity === 'ssr' && FD.BASE_FACTIONS.includes(x.faction));
    const close = V.modal(h('div.fan-picker', null, h('div.fan-mh', null, V.icon('badge', 'big'), h('b', null, G.t('fan.ui.pickHero'))),
      h('div.fan-hgrid.sm', null, ...list.map(x => h('button.fan-hcard', { style: { '--fc': FD.FACTION_META[x.faction].color, '--rc': V.RAR_COLOR.ssr }, onclick: () => {
        if (G.Fan.badgePick(fan, x.id)) { close(); V.dirty(); reveal(V, [{ id: x.id, rarity: x.rarity, isNew: false }]); G.FanView.autoMark('recruit'); }
      } }, V.portrait(x.id, 54), h('span.nm', null, V.shortName(x.id)), fan.heroes[x.id] ? h('span.lv', null, '✓') : null)))));
  };

  const focusCard = (V, fan) => {
    if (!fan.unlocked.focus) return h('div.fan-card.locked', null, h('div.fan-h', null, V.icon('lock'), G.t('fan.ui.focus'), h('span.grow'), h('span.fan-sub', null, V.lockMsg('focus'))));
    const f = R.st.fac, cur = fan.focus[f] || [], max = G.Fan.RECRUIT.focusMax;
    const list = FD.HEROES.filter(x => x.faction === f && x.rarity === 'ssr');
    const toggle = id => {
      const next = cur.includes(id) ? cur.filter(x => x !== id) : cur.concat(id);
      if (next.length > max) { V.toast(G.t('fan.ui.focusFull', { n: max })); return; }
      G.Fan.setFocus(fan, f, next); V.dirty();
    };
    return h('div.fan-card', null,
      h('div.fan-h', null, V.icon('star'), G.t('fan.ui.focus'), h('span.grow'), h('span.fan-sub', null, cur.length + ' / ' + max)),
      h('div.fan-sub', null, G.t('fan.ui.focusD')),
      h('div.fan-chips', null, ...FD.BASE_FACTIONS.map(x => h('button.fan-chip' + (x === f ? '.on' : ''), { style: { '--cc': FD.FACTION_META[x].color }, onclick: () => { R.st.fac = x; V.dirty(); } },
        V.facName(x) + ' ' + (fan.focus[x] || []).length))),
      h('div.fan-hgrid.sm', null, ...list.map(x => h('button.fan-hcard' + (cur.includes(x.id) ? '.on' : '.dim'), { style: { '--fc': FD.FACTION_META[x.faction].color, '--rc': V.RAR_COLOR.ssr }, onclick: () => toggle(x.id) },
        V.portrait(x.id, 54), h('span.nm', null, V.shortName(x.id)), cur.includes(x.id) ? h('span.tm', null, '♥') : null))));
  };

  R.reveal = (V, got) => reveal(V, got);
  // ── 결과: 카드가 차례로 뒤집힌다. ssr · 떠돌이는 빛기둥이 먼저 선다 ──
  const reveal = (V, got) => {
    const timers = [];
    const cards = got.map(g => {
      const d = FD.HERO[g.id];
      return h('div.fan-rcard.r-' + g.rarity, { style: { '--fc': FD.FACTION_META[d.faction].color, '--rc': V.RAR_COLOR[g.rarity] } },
        h('div.in', null,
          h('div.bk', null, h('span', null, '?')),
          h('div.fr', null, V.heroCv(g.id, 84, 'rc'), h('span.rar', null, G.t('fan.rar.' + g.rarity)), g.isNew ? h('span.new', null, G.t('fan.ui.new')) : null, h('span.nm', null, V.shortName(g.id)))),
        h('div.pillar'));
    });
    let t = 300;
    cards.forEach((c, i) => {
      const big = BIG.has(got[i].rarity);
      if (big) { timers.push(setTimeout(() => c.classList.add('beam'), t)); t += 650; }
      timers.push(setTimeout(() => { c.classList.add('flip'); if (big) G.Sfx && G.Sfx.play('unlock'); }, t));
      t += got.length > 1 ? 160 : 0;
    });
    const all = () => { for (const x of timers) clearTimeout(x); cards.forEach(c => c.classList.add('flip')); };
    const best = got.some(g => BIG.has(g.rarity));
    const close = V.modal(h('div.fan-reveal' + (best ? '.gold' : ''), null,
      h('div.fan-mh', null, h('b', null, G.t('fan.ui.result'))),
      h('div.fan-rgrid' + (got.length === 1 ? '.one' : ''), null, ...cards),
      h('div.fan-btns', null, h('button.fan-btn.b', { onclick: all }, G.t('fan.ui.revealAll')), h('button.fan-btn.y', { onclick: () => { all(); close(); } }, G.t('fan.ui.ok')))),
    { cls: 'dark', sticky: true, onClose: () => timers.forEach(clearTimeout) });
  };
})();
