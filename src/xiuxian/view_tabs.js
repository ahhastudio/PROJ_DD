'use strict';
// 수선 창 탭: 坊市(방시) · 行囊(가방) · 功法(공법) · 炼丹(연단)
G.XiuTabs = G.XiuTabs || {};
(() => {
  const T = G.XiuTabs, h = G.h;
  const name = (kind, id) => (kind === 'mat' ? G.t(G.D.MATS[id].nameKey) : G.t(kind === 'tech' ? 'tech.' + id.replace(/^tech\./, '') : G.D[{ pill: 'PILLS', herb: 'HERBS', art: 'ARTIFACTS', core: 'CORES' }[kind]][id].nameKey));
  const techLabel = id => { const t = G.D.tech(id); return t.r === 0 ? G.t('grade.none') : G.t('grade.' + t.grade) + G.t('sub.' + t.sub); };
  const icon = (kind, id) => {
    if (kind === 'tech') { const t = G.D.tech(id); return G.Assets.iconEl(t.r === 0 ? 'icon_tech_yellow' : 'icon_tech_' + t.grade, '卷'); }
    if (kind === 'mat') return G.Assets.iconEl('icon_' + id, '铁');
    const tbl = G.D[{ pill: 'PILLS', herb: 'HERBS', art: 'ARTIFACTS', core: 'CORES' }[kind]][id];
    const im = G.Assets.itemIcon(id, tbl.icon); if (im) { const e = im.cloneNode(); e.className = 'ico'; return e; }
    return G.h('span.ico.ico-ph', { text: { pill: '丹', herb: '草', art: '器', core: '核' }[kind] });
  };

  // 아이콘 · 이름을 누르면 상세 카드
  const KIND = { pill: 'pill', herb: 'herb', art: 'art', core: 'core', tech: 'tech' };
  T.card = (view, w, kind, id, actions) => G.ItemCard.open(view.cardHost, G.ItemInfo.describe(kind, id, w.xiu), icon(kind, id), actions || []);
  const nameCell = (view, w, kind, id, extra, actions) => h('button.nm.' + G.ItemInfo.rarity(kind, id), { onclick: () => T.card(view, w, kind, id, actions && actions()) },
    h('span.nm-t', { text: name(kind, id) }), extra || null);
  const iconCell = (view, w, kind, id, actions) => h('button.ic', { 'aria-label': name(kind, id), onclick: () => T.card(view, w, kind, id, actions && actions()) }, icon(kind, id));
  T.icon = icon;
  T.market = (view, w) => {
    const s = w.xiu, box = h('div.tab-market');
    const offers = G.Market.list(s);
    const groups = [['tech', 'ui.g.tech'], ['pill', 'ui.g.pill'], ['mat', 'ui.g.mat'], ['herb', 'ui.g.herb'], ['art', 'ui.g.art']];
    const rare = offers.filter(o => o.rare || o.auction);
    if (rare.length) box.append(h('h4.rare', { text: G.t('ui.g.rare') }), ...rare.map(o => T.offerRow(view, w, o)));
    for (const [k, key] of groups) {
      const list = offers.filter(o => o.kind === k && !o.rare && !o.auction);
      if (list.length) box.append(h('h4', { text: G.t(key) }), ...list.map(o => T.offerRow(view, w, o)));
    }
    const sell = [...Object.entries(s.cores), ...Object.entries(s.herbs)].filter(([, n]) => n > 0);
    if (sell.length) box.append(h('h4', { text: G.t('ui.g.sell') }), G.QoL.junk(s).length ? h('button.sell-junk', { onclick: () => { const list = G.QoL.junk(s).map(([id, n]) => name(s.cores[id] != null ? 'core' : 'herb', id) + ' ×' + n).join(', '); if (!confirm(G.t('ui.sellJunkQ', { list }))) return; const got = G.QoL.sellJunk(s); G.Sfx.play('coin'); G.Desktop.toast('◆ +' + G.fmt(got)); view.refresh(); } }, G.t('ui.sellJunk')) : null, ...sell.map(([id, n]) => {
      const kind = s.cores[id] != null ? 'core' : 'herb';
      const acts = () => [{ label: G.t('ui.sellAll'), onclick: () => { G.Market.sell(s, id, s[kind === 'core' ? 'cores' : 'herbs'][id]); view.refresh(); } }];
      return h('div.row', null, iconCell(view, w, kind, id, acts), nameCell(view, w, kind, id, kind === 'core' ? h('small', { text: ` ${G.D.CORES[id].tier}${G.t('ui.tier')}` }) : null, acts), h('span.qty', { text: '×' + n }),
        h('button', { onclick: () => { G.Market.sell(s, id, 1); view.refresh(); } }, G.t('ui.sell1')),
        h('button', { onclick: () => { G.Market.sell(s, id, n); view.refresh(); } }, G.t('ui.sellAll')));
    }));
    return box;
  };
  T.offerRow = (view, w, o) => {
    const s = w.xiu, owned = o.kind === 'tech' && s.techs.includes(o.item);
    const acts = () => [{ label: owned ? G.t('ui.owned') : G.t('ui.buy') + ' ◆' + G.fmt(o.price), disabled: owned || s.stones < o.price, onclick: () => { if (G.Market.buy(s, o.id)) view.refresh(); } }];
    return h('div.row' + (o.auction ? '.auction' : ''), null, iconCell(view, w, o.kind, o.item, acts),
      nameCell(view, w, o.kind, o.item, o.kind === 'tech' ? h('small', { text: ' ' + techLabel(o.item) + ' · ' + G.t('elem.' + G.D.tech(o.item).element) }) : null, acts),
      h('span.price', { text: '◆ ' + G.fmt(o.price) }),
      h('button', { disabled: owned || s.stones < o.price, onclick: () => { if (G.Market.buy(s, o.id)) { G.Sfx.play('buy'); view.refresh(); } } }, owned ? G.t('ui.owned') : G.t('ui.buy')),
      ['pill', 'herb', 'mat'].includes(o.kind) && !o.rare ? h('button', { disabled: s.stones < o.price * 10, onclick: () => { if (G.QoL.buyN(s, o.id, 10)) { G.Sfx.play('buy'); view.refresh(); } } }, '×10') : null,
      ['pill', 'herb', 'mat'].includes(o.kind) && !o.rare ? h('button', { disabled: s.stones < o.price, onclick: () => { const n = G.QoL.buyN(s, o.id, Infinity); if (n) { G.Sfx.play('buy'); G.Desktop.toast(G.t('ui.boughtN', { n })); view.refresh(); } } }, G.t('ui.max')) : null);
  };

  T.bag = (view, w) => {
    const s = w.xiu, box = h('div.tab-bag'), mods = () => G.TR.mods(w.tr, Date.now());
    const pills = Object.entries(s.pills).filter(([, n]) => n > 0);
    box.append(h('h4', { text: G.t('ui.g.pill') }));
    if (!pills.length) box.append(h('p.empty', { text: G.t('ui.empty') }));
    for (const [id, n] of pills) {
      const p = G.D.PILLS[id];
      const use = () => { const r = G.Xiu.takePill(s, id, mods()); if (r.refused) G.Desktop.toast(G.t('ui.toxinFull')); else if (!r.gained) G.Desktop.toast(G.t('ui.noEffect')); view.refresh(); };
      const acts = () => (p.kind === 'break' ? [] : [{ label: G.t('ui.use'), onclick: use }]);
      box.append(h('div.row', null, iconCell(view, w, 'pill', id, acts), nameCell(view, w, 'pill', id, h('small', { text: ` ${p.tier}${G.t('ui.tier')} · ${G.t('pk.' + p.kind)}` }), acts), h('span.qty', { text: '×' + n }),
        p.kind === 'break' ? h('span.note', { text: G.t('ui.forBreak') }) :
          h('button', { onclick: use }, G.t('ui.use')),
          p.kind === 'xiuwei' ? h('button', { onclick: () => { const r = G.QoL.takeAll(s, id, mods()); G.Desktop.toast(G.t('ui.tookN', { n: r.n })); view.refresh(); } }, G.t('ui.useAll')) : null));
    }
    box.append(h('h4', { text: G.t('ui.g.art') }));
    if (!s.artifacts.length) box.append(h('p.empty', { text: G.t('ui.empty') }));
    const seen = {};
    for (const id of s.artifacts) {
      seen[id] = (seen[id] || 0) + 1;
      const eq = s.equipped.filter(x => x === id).length >= seen[id], natal = s.natal === id && seen[id] === 1;
      box.append(h('div.row' + (eq || natal ? '.on' : ''), null, iconCell(view, w, 'art', id), nameCell(view, w, 'art', id, natal ? h('small.natal', { text: ' ' + G.t('ui.natal') + ' ' + Math.round(s.warm * 100) + '%' }) : null),
        h('span.price', { text: G.t('ui.power', { n: G.Xiu.artPower(s, id).toFixed(2) }) }),
        natal ? null : h('button', { onclick: () => { if (eq) G.Xiu.unequip(s, id); else if (!G.Xiu.equip(s, id)) G.Desktop.toast(G.t('ui.cantEquip')); view.refresh(); } }, eq ? G.t('ui.unequip') : G.t('ui.equip')),
        !natal && s.realm >= 2 && G.D.ARTIFACTS[id].stage >= 1 ? h('button', { onclick: () => { G.Xiu.setNatal(s, id); view.refresh(); } }, G.t('ui.setNatal')) : null,
        G.Refine.unused(s, id) ? h('button', { title: G.t('ui.dismantleT'), onclick: () => { if (!confirm(G.t('ui.dismantleQ', { name: G.t(G.D.ARTIFACTS[id].nameKey), n: G.Refine.dismantleOre(id) }))) return; if (G.Refine.dismantle(s, id)) { G.Sfx.play('coin'); view.refresh(); } } }, G.t('ui.dismantle', { n: G.Refine.dismantleOre(id) })) : null));
    }
    return box;
  };

  T.tech = (view, w) => {
    const s = w.xiu, box = h('div.tab-tech'), cur = G.D.tech(s.tech);
    const capTxt = t => (t.cap ? G.t('ui.capTo', { stage: G.Xiu.stageText(t.cap.realm, t.cap.minor) }) : G.t('ui.noCap'));
    box.append(h('div.cur-tech', null, iconCell(view, w, 'tech', s.tech), nameCell(view, w, 'tech', s.tech), h('small', { text: ` ${techLabel(s.tech)} · ${G.t('elem.' + cur.element)} · ${capTxt(cur)}` }),
      h('p', { text: G.t('ui.techSpeed', { n: (cur.speed * G.Xiu.affinity(s.roots, cur)).toFixed(2) }) })));
    for (const id of s.techs.filter(x => x !== s.tech)) {
      const t = G.D.tech(id);
      const acts = () => [{ label: G.t('ui.switch'), onclick: () => { G.Xiu.setTech(s, id); view.refresh(); } }];
      box.append(h('div.row', null, iconCell(view, w, 'tech', id, acts), nameCell(view, w, 'tech', id, h('small', { text: ` ${techLabel(id)} · ${G.t('elem.' + t.element)} · ${capTxt(t)} · ×${(t.speed * G.Xiu.affinity(s.roots, t)).toFixed(2)}` }), acts),
        h('button', { onclick: () => { G.Xiu.setTech(s, id); view.refresh(); } }, G.t('ui.switch'))));
    }
    return box;
  };

  T.alchemy = (view, w) => {
    const s = w.xiu, box = h('div.tab-alchemy');
    box.append(h('p.hint', { text: G.t('ui.alchemyHint', { p: Math.round(s.alloc.alchemy * 100) }) }), G.XiuPanel.craftBar(s));
    for (const r of G.D.RECIPES) {
      const p = G.D.PILLS[r.pill];
      if (p.tier > s.realm + 2) continue;
      const mats = [...Object.entries(r.herbs).map(([k, n]) => `${G.t(G.D.HERBS[k].nameKey)} ${s.herbs[k] || 0}/${n}`), ...Object.entries(r.cores).map(([k, n]) => `${G.t(G.D.CORES[k].nameKey)}(${G.D.CORES[k].tier}${G.t('ui.tier')}) ${s.cores[k] || 0}/${n}`)];
      box.append(h('label.row' + (s.recipe === r.id ? '.on' : ''), null, h('input', { type: 'radio', name: 'recipe', checked: s.recipe === r.id, onchange: () => { s.recipe = r.id; s.craftProgress = 0; view.refresh(); } }),
        iconCell(view, w, 'pill', r.pill), nameCell(view, w, 'pill', r.pill, h('small', { text: ' ' + mats.join(' · ') })), h('span.price', { text: Math.round(G.Xiu.craftChance(s, r.id) * 100) + '%' })));
    }
    return box;
  };
})();
