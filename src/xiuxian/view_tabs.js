'use strict';
// 수선 창 탭: 坊市(방시) · 行囊(가방) · 功法(공법) · 炼丹(연단)
G.XiuTabs = G.XiuTabs || {};
(() => {
  const T = G.XiuTabs, h = G.h;
  const name = (kind, id) => G.t(kind === 'tech' ? 'tech.' + id.replace(/^tech\./, '') : G.D[{ pill: 'PILLS', herb: 'HERBS', art: 'ARTIFACTS', core: 'CORES' }[kind]][id].nameKey);
  const techLabel = id => { const t = G.D.tech(id); return t.r === 0 ? G.t('grade.none') : G.t('grade.' + t.grade) + G.t('sub.' + t.sub); };
  const icon = (kind, id) => {
    if (kind === 'tech') { const t = G.D.tech(id); return G.Assets.iconEl(t.r === 0 ? 'icon_tech_yellow' : 'icon_tech_' + t.grade, '卷'); }
    const tbl = G.D[{ pill: 'PILLS', herb: 'HERBS', art: 'ARTIFACTS', core: 'CORES' }[kind]][id];
    const im = G.Assets.itemIcon(id, tbl.icon); if (im) { const e = im.cloneNode(); e.className = 'ico'; return e; }
    return G.h('span.ico.ico-ph', { text: { pill: '丹', herb: '草', art: '器', core: '核' }[kind] });
  };

  T.market = (view, w) => {
    const s = w.xiu, box = h('div.tab-market');
    const offers = G.Market.list(s);
    const groups = [['tech', 'ui.g.tech'], ['pill', 'ui.g.pill'], ['herb', 'ui.g.herb'], ['art', 'ui.g.art']];
    const rare = offers.filter(o => o.rare || o.auction);
    if (rare.length) box.append(h('h4.rare', { text: G.t('ui.g.rare') }), ...rare.map(o => T.offerRow(view, w, o)));
    for (const [k, key] of groups) {
      const list = offers.filter(o => o.kind === k && !o.rare && !o.auction);
      if (list.length) box.append(h('h4', { text: G.t(key) }), ...list.map(o => T.offerRow(view, w, o)));
    }
    const sell = [...Object.entries(s.cores), ...Object.entries(s.herbs)].filter(([, n]) => n > 0);
    if (sell.length) box.append(h('h4', { text: G.t('ui.g.sell') }), ...sell.map(([id, n]) => {
      const kind = s.cores[id] != null ? 'core' : 'herb';
      return h('div.row', null, icon(kind, id), h('span.nm', { text: name(kind, id) + (kind === 'core' ? ` (${G.D.CORES[id].tier}${G.t('ui.tier')})` : '') }), h('span.qty', { text: '×' + n }),
        h('button', { onclick: () => { G.Market.sell(s, id, 1); view.refresh(); } }, G.t('ui.sell1')),
        h('button', { onclick: () => { G.Market.sell(s, id, n); view.refresh(); } }, G.t('ui.sellAll')));
    }));
    return box;
  };
  T.offerRow = (view, w, o) => {
    const s = w.xiu, owned = o.kind === 'tech' && s.techs.includes(o.item);
    return h('div.row' + (o.auction ? '.auction' : ''), null, icon(o.kind, o.item),
      h('span.nm', null, name(o.kind, o.item), o.kind === 'tech' ? h('small', { text: ' ' + techLabel(o.item) + ' · ' + G.t('elem.' + G.D.tech(o.item).element) }) : null),
      h('span.price', { text: '◆ ' + G.fmt(o.price) }),
      h('button', { disabled: owned || s.stones < o.price, onclick: () => { if (G.Market.buy(s, o.id)) view.refresh(); } }, owned ? G.t('ui.owned') : G.t('ui.buy')));
  };

  T.bag = (view, w) => {
    const s = w.xiu, box = h('div.tab-bag'), mods = () => G.TR.mods(w.tr, Date.now());
    const pills = Object.entries(s.pills).filter(([, n]) => n > 0);
    box.append(h('h4', { text: G.t('ui.g.pill') }));
    if (!pills.length) box.append(h('p.empty', { text: G.t('ui.empty') }));
    for (const [id, n] of pills) {
      const p = G.D.PILLS[id];
      box.append(h('div.row', null, icon('pill', id), h('span.nm', null, G.t(p.nameKey), h('small', { text: ` ${p.tier}${G.t('ui.tier')} · ${G.t('pk.' + p.kind)}` })), h('span.qty', { text: '×' + n }),
        p.kind === 'break' ? h('span.note', { text: G.t('ui.forBreak') }) :
          h('button', { onclick: () => { const r = G.Xiu.takePill(s, id, mods()); if (r.refused) G.Desktop.toast(G.t('ui.toxinFull')); else if (!r.gained) G.Desktop.toast(G.t('ui.noEffect')); view.refresh(); } }, G.t('ui.use'))));
    }
    box.append(h('h4', { text: G.t('ui.g.art') }));
    if (!s.artifacts.length) box.append(h('p.empty', { text: G.t('ui.empty') }));
    const seen = {};
    for (const id of s.artifacts) {
      seen[id] = (seen[id] || 0) + 1;
      const eq = s.equipped.filter(x => x === id).length >= seen[id], natal = s.natal === id && seen[id] === 1;
      box.append(h('div.row' + (eq || natal ? '.on' : ''), null, icon('art', id), h('span.nm', null, G.t(G.D.ARTIFACTS[id].nameKey), natal ? h('small.natal', { text: ' ' + G.t('ui.natal') + ' ' + Math.round(s.warm * 100) + '%' }) : null),
        h('span.price', { text: G.t('ui.power', { n: G.Xiu.artPower(s, id).toFixed(2) }) }),
        natal ? null : h('button', { onclick: () => { if (eq) G.Xiu.unequip(s, id); else if (!G.Xiu.equip(s, id)) G.Desktop.toast(G.t('ui.cantEquip')); view.refresh(); } }, eq ? G.t('ui.unequip') : G.t('ui.equip')),
        !natal && s.realm >= 2 && G.D.ARTIFACTS[id].stage >= 1 ? h('button', { onclick: () => { G.Xiu.setNatal(s, id); view.refresh(); } }, G.t('ui.setNatal')) : null));
    }
    return box;
  };

  T.tech = (view, w) => {
    const s = w.xiu, box = h('div.tab-tech'), cur = G.D.tech(s.tech);
    const capTxt = t => (t.cap ? G.t('ui.capTo', { stage: G.Xiu.stageText(t.cap.realm, t.cap.minor) }) : G.t('ui.noCap'));
    box.append(h('div.cur-tech', null, icon('tech', s.tech), h('b', { text: G.t(cur.nameKey) }), h('small', { text: ` ${techLabel(s.tech)} · ${G.t('elem.' + cur.element)} · ${capTxt(cur)}` }),
      h('p', { text: G.t('ui.techSpeed', { n: (cur.speed * G.Xiu.affinity(s.roots, cur)).toFixed(2) }) })));
    for (const id of s.techs.filter(x => x !== s.tech)) {
      const t = G.D.tech(id);
      box.append(h('div.row', null, icon('tech', id), h('span.nm', null, G.t(t.nameKey), h('small', { text: ` ${techLabel(id)} · ${G.t('elem.' + t.element)} · ${capTxt(t)} · ×${(t.speed * G.Xiu.affinity(s.roots, t)).toFixed(2)}` })),
        h('button', { onclick: () => { G.Xiu.setTech(s, id); view.refresh(); } }, G.t('ui.switch'))));
    }
    return box;
  };

  T.alchemy = (view, w) => {
    const s = w.xiu, box = h('div.tab-alchemy');
    box.append(h('p.hint', { text: G.t('ui.alchemyHint', { p: Math.round(s.alloc.alchemy * 100) }) }));
    for (const r of G.D.RECIPES) {
      const p = G.D.PILLS[r.pill];
      if (p.tier > s.realm + 2) continue;
      const mats = [...Object.entries(r.herbs).map(([k, n]) => `${G.t(G.D.HERBS[k].nameKey)} ${s.herbs[k] || 0}/${n}`), ...Object.entries(r.cores).map(([k, n]) => `${G.t(G.D.CORES[k].nameKey)}(${G.D.CORES[k].tier}${G.t('ui.tier')}) ${s.cores[k] || 0}/${n}`)];
      box.append(h('label.row' + (s.recipe === r.id ? '.on' : ''), null, h('input', { type: 'radio', name: 'recipe', checked: s.recipe === r.id, onchange: () => { s.recipe = r.id; s.craftProgress = 0; view.refresh(); } }),
        icon('pill', r.pill), h('span.nm', null, G.t(p.nameKey), h('small', { text: ' ' + mats.join(' · ') })), h('span.price', { text: Math.round(G.Xiu.craftChance(s, r.id) * 100) + '%' })));
    }
    return box;
  };
})();
