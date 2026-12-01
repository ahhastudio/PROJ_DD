'use strict';
// 제련 · 비경 · 천기첨 탭과 그 연출 (보스 대결 · 뽑기 공개)
G.XiuSys = G.XiuSys || {};
(() => {
  const Y = G.XiuSys, h = G.h;
  const mods = w => G.TR.mods(w.tr, Date.now());
  const artName = id => G.t(G.D.ARTIFACTS[id].nameKey);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const prizeName = g => g.kind === 'mat' ? G.t('mat.' + g.item) : g.kind === 'herb' ? G.t(G.D.HERBS[g.item].nameKey) : g.kind === 'pill' ? G.t(G.D.PILLS[g.item].nameKey)
    : g.kind === 'art' ? artName(g.item) : g.kind === 'tech' ? (G.D.tech(g.item) ? G.t(G.D.tech(g.item).nameKey) : G.t('grade.' + g.item) + ' ' + G.t('ui.g.tech')) : '?';
  const prizeQ = g => g.kind === 'mat' ? 'q0' : g.kind === 'tech' && !G.D.tech(g.item) ? 'q3' : G.ItemInfo.rarity(g.kind, g.item);
  const prizeIcon = g => (g.kind === 'mat' ? G.Assets.iconEl('icon_ore', '铁') : g.kind === 'tech' && !G.D.tech(g.item) ? G.Assets.iconEl('icon_tech_' + g.item, '卷') : G.XiuTabs.icon(g.kind, g.item));

  // ── 제련 ──
  Y.refine = (view, w) => {
    const s = w.xiu, box = h('div.tab-refine'), m = mods(w);
    box.append(h('div.sys-head', null, G.Assets.iconEl('icon_ore', '铁'), h('b', { text: G.t('ui.ore', { n: G.fmt((s.mats && s.mats.ore) || 0) }) })), h('p.hint', { text: G.t('ui.refineRule') }));
    const ids = [...new Set(s.artifacts)];
    if (!ids.length) box.append(h('p.empty', { text: G.t('ui.noArt') }));
    for (const id of ids) {
      const L = G.Refine.level(s, id), c = G.Refine.cost(s, id), ch = G.Refine.chance(s, id, m), dmg = s.damaged && s.damaged[id];
      box.append(h('div.row.refine-row' + (dmg ? '.dmg' : ''), { 'data-art': id }, G.XiuTabs.icon('art', id),
        h('span.nm', null, h('span.nm-t.' + G.ItemInfo.rarity('art', id), { text: artName(id) }), h('b.lv', { text: ' ' + G.t('ui.refineLv', { n: L }) }),
          dmg ? h('span.badge.bad', { text: G.t('ui.damaged') }) : null,
          h('small', { text: ' ' + G.t('ui.power', { n: G.Xiu.artPower(s, id).toFixed(2) }) + (L < 12 ? ' · ' + G.t('ui.refineCost', { s: G.fmt(c.stones), o: c.ore }) : '') })),
        L < 12 ? h('span.price', { text: Math.round(ch * 100) + '%' }) : h('span.price', { text: 'MAX' }),
        dmg ? h('button', { disabled: s.stones < G.Refine.repairCost(s, id), onclick: () => { G.Refine.repair(s, id); view.refresh(); } }, G.t('ui.repair', { n: G.fmt(G.Refine.repairCost(s, id)) })) : null,
        h('button.go', { disabled: !G.Refine.can(s, id), onclick: () => Y.doRefine(view, w, id) }, G.t('ui.refineGo'))));
    }
    return box;
  };
  Y.doRefine = (view, w, id) => {
    const s = w.xiu, r = G.Refine.refine(s, id, mods(w), G.rng((s.rs ^ Math.floor(Date.now() / 3)) >>> 0));
    if (!r) return;
    if (r.ok) { G.Sfx.play(r.level >= 9 ? 'break_ok' : 'minor'); view.float(artName(id) + ' +' + r.level, 'stage'); view.scene.fx.flash = r.level >= 9 ? 0.8 : 0.35; }
    else { G.Sfx.play('break_fail'); view.float(r.damaged ? G.t('ui.damaged') + '!' : '−', 'bad'); view.scene.fx.shake = 0.6; if (r.damaged) view.scene.fx.desat = 0.6; }
    view.refresh();
  };

  // ── 비경 ──
  Y.secret = (view, w) => {
    const s = w.xiu, box = h('div.tab-secret'), m = mods(w), K = G.D.KEYS;
    box.append(h('div.sys-head', null, h('b', { text: G.t('ui.keys', { n: s.keys, m: K.MAX }) }), s.keys < K.MAX ? h('small', { text: ' · ' + G.t('ui.keyNext', { d: Math.ceil(K.REGEN_DAYS - (s.keyT || 0)) }) }) : null,
      h('span.cp-mine', { text: G.t('ui.cp') + ' ' + G.fmt(G.Xiu.combatPower(s, m)) })));
    for (const b of G.Secret.list(s).slice().reverse()) {
      const ps = G.Secret.dropChances(b, m), win = G.Secret.chance(s, b.id, m), q = 'q' + Math.min(5, Math.ceil((b.realm + 1) / 2));
      box.append(h('div.boss', null,
        h('div.boss-head', null, h('div.boss-ico.' + q, null, G.Assets.iconEl('boss_' + b.id, '妖')),
          h('div', null, h('b.' + q, { text: G.t(b.nameKey) }), h('small', { text: G.t('realm.' + G.D.REALMS[b.realm].id) + ' · ' + G.t('ui.bossCp', { n: G.fmt(G.Secret.power(b)) }) }), h('p', { text: G.t(b.descKey) })),
          h('div.boss-go', null, h('b', { text: G.t('ui.winP', { p: Math.round(win * 100) }) }), h('button', { disabled: s.keys <= 0 || view.busy, onclick: () => Y.fight(view, w, b.id) }, G.t('ui.fight')),
            G.QoL.canSweep(s, b.id, m) ? h('button.sweep', { onclick: () => Y.sweep(view, w, b.id) }, G.t('ui.sweep', { n: s.keys })) : null)),
        h('div.drops', null, h('span', { text: G.t('ui.drops') }), ...b.drops.map((d, i) => h('span.drop', null, prizeIcon({ kind: d.kind, item: d.item }), (d.n > 1 ? '×' + d.n + ' ' : '') + Math.round(ps[i] * 100) + '%')))));
    }
    return box;
  };
  // 보스 대결 연출: 보스가 나타나 서로 치고받다가 결과 → 드랍 카드
  Y.fight = async (view, w, id) => {
    const s = w.xiu, b = G.Secret.boss(id), m = mods(w);
    if (view.busy) return;
    if (s.keys <= 0) { G.Desktop.toast(G.t('ui.noKey')); return; }
    const r = G.Secret.fight(s, id, m, G.rng((s.rs ^ Math.floor(Date.now() / 5)) >>> 0));
    if (!r) return;
    view.busy = true; view.refresh();
    const img = G.Assets.img('boss_' + id);
    const foe = h('div.fx-boss', null, img ? h('img', { src: img.src, alt: '' }) : h('div.fx-boss-ph', { text: G.t(b.nameKey).slice(0, 1) }), h('div.hp.foe', null, h('i')));
    const me = h('div.hp.me', null, h('i'));
    const title = h('div.fx-caption.warn', { text: G.t(b.nameKey) });
    view.overlay.append(foe, me, title);
    try {
      let hpF = 1, hpM = 1; const rounds = 6;
      for (let i = 0; i < rounds; i++) {
        await sleep(330);
        const last = i === rounds - 1;
        hpF = r.win ? (last ? 0 : Math.max(0.05, hpF - 0.12 - Math.random() * 0.12)) : Math.max(0.15, hpF - Math.random() * 0.08);
        hpM = r.win ? Math.max(0.1, hpM - Math.random() * 0.1) : (last ? 0 : Math.max(0.05, hpM - 0.14 - Math.random() * 0.1));
        foe.querySelector('i').style.width = (hpF * 100) + '%'; me.querySelector('i').style.width = (hpM * 100) + '%';
        foe.classList.remove('hit'); void foe.offsetWidth; foe.classList.add('hit');
        view.float('-' + G.fmt(Math.round(G.Xiu.combatPower(s, m) * (0.1 + Math.random() * 0.2))), 'bad', 55 + Math.random() * 20);
        G.Sfx.play('slash'); view.scene.fx.shake = 0.35;
      }
      await sleep(250);
      title.remove();
      if (r.win) { G.Sfx.play('break_ok'); view.scene.fx.flash = 0.8; foe.classList.add('dead'); } else { G.Sfx.play('break_fail'); view.scene.fx.desat = 0.8; }
      await sleep(500);
      Y.dropsCard(view, r);
    } finally { foe.remove(); me.remove(); view.busy = false; view.refresh(); }
  };
  Y.sweep = (view, w, id) => {
    const s = w.xiu, res = G.QoL.sweep(s, id, mods(w), G.rng((s.rs ^ Math.floor(Date.now() / 13)) >>> 0));
    if (!res) return;
    const drops = res.flatMap(r => r.drops), wins = res.filter(r => r.win).length;
    G.Sfx.play('coin');
    Y.dropsCard(view, { win: wins > 0, drops, sweep: res.length });
    view.refresh();
  };
  Y.dropsCard = (view, r) => {
    const back = h('div.card-back', { onpointerdown: e => { if (e.target === back) back.remove(); } }, h('div.card.' + (r.win ? 'q4' : 'q0'), null,
      h('div.card-name', { text: r.sweep ? G.t('ui.sweepDone', { n: r.sweep }) : r.win ? G.t('ui.win') : G.t('ui.lose') }),
      r.win ? (r.drops.length ? h('div.prizes', null, ...r.drops.map(g => h('div.prize.' + prizeQ(g), null, prizeIcon(g), h('span', { text: prizeName(g) + (g.n > 1 ? ' ×' + g.n : '') })))) : h('p', { text: G.t('ui.gotNothing') }))
        : h('p.card-flavor', { text: G.t('log.injury') }),
      h('div.card-acts', null, h('button', { onclick: () => back.remove() }, G.t('ui.ok')))));
    view.cardHost.append(back);
  };

  // ── 천기첨 ──
  Y.lottery = (view, w) => {
    const s = w.xiu, box = h('div.tab-lottery'), L = G.D.LOTTERY;
    box.append(h('p.hint', { text: G.t('ui.lotteryHint') }),
      h('div.lot-btns', null,
        h('button.lot', { disabled: s.stones < G.Lottery.cost(s, 1) || view.busy, onclick: () => Y.pull(view, w, 1) }, G.t('ui.pull1', { n: G.fmt(G.Lottery.cost(s, 1)) })),
        h('button.lot.ten', { disabled: s.stones < G.Lottery.cost(s, 10) || view.busy, onclick: () => Y.pull(view, w, 10) }, G.t('ui.pull10', { n: G.fmt(G.Lottery.cost(s, 10)) }))),
      h('p.pity', { text: G.t('ui.pity', { n: L.PITY - (s.pity || 0) }) }),
      h('h4', { text: G.t('ui.rates') }),
      h('div.rates', null, ...L.RATES.map(r => h('span.rate.q' + [0, 1, 2, 3, 4][r.tier] + (r.tier === 4 ? '.q5' : ''), { text: G.t('q.' + Math.min(5, r.tier + (r.tier === 4 ? 1 : 0))) + ' ' + (r.p * 100).toFixed(r.p < 0.01 ? 1 : 0) + '%' }))));
    if (Y.last) box.append(h('div.prizes.reveal', null, ...Y.last.map((g, i) => h('div.prize.' + Y.tierQ(g.tier), { style: { animationDelay: (i * 0.09) + 's' } }, prizeIcon(g), h('span', { text: prizeName(g) + (g.n > 1 ? ' ×' + g.n : '') })))));
    return box;
  };
  Y.tierQ = t => 'q' + [0, 1, 2, 3, 5][t];
  Y.pull = (view, w, n) => {
    const s = w.xiu, res = G.Lottery.pull(s, n, mods(w), G.rng((s.rs ^ Math.floor(Date.now() / 11)) >>> 0));
    if (!res) return;
    Y.last = res;
    const best = Math.max(...res.map(r => r.tier));
    G.Sfx.play(best >= 3 ? 'ach' : 'coin');
    if (best >= 3) { view.scene.fx.flash = best >= 4 ? 1 : 0.6; G.XiuFX.banner(view, G.t('q.' + (best >= 4 ? 5 : 4))); }
    view.refresh();
  };
})();
