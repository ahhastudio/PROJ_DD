'use strict';
// 정보 탭(캐릭터 정보창) · 도감 탭(업적 · 아이템 · 기연)
G.XiuInfo = G.XiuInfo || {};
(() => {
  const N = G.XiuInfo, h = G.h;
  const ELEM_COLOR = { metal: '#b9a46a', wood: '#4f8a5b', water: '#3d6f9e', fire: '#b8452f', earth: '#8a6a3c' };

  N.info = (view, w) => {
    const s = w.xiu, mods = G.TR.mods(w.tr, Date.now()), tech = G.D.tech(s.tech), real = G.Xiu.rootGrade(s.roots), eff = G.Xiu.rootEff(s, mods);
    const box = h('div.tab-info');
    box.append(h('div.cp-big', null, h('span', { text: G.t('ui.cp') }), h('b', { text: G.fmt(G.Xiu.combatPower(s, mods)) })));
    // 영근 오행
    box.append(h('h4', { text: G.t('ui.roots') + ' · ' + G.t(real.gradeKey) }));
    box.append(h('div.roots-bars', null, ...G.D.ROOTS.elements.map(e => h('div.rb' + (s.roots[e] >= G.D.ROOTS.THRESH ? '.on' : ''), null,
      h('span.rb-n', { text: G.t('elem.' + e) }), h('div.rb-bar', null, h('div', { style: { width: s.roots[e] + '%', background: ELEM_COLOR[e] } })), h('span.rb-v', { text: s.roots[e] })))));
    // 수련 속도 내역
    const rows = [
      [G.t('ui.f.base'), '×' + G.fmt(G.Xiu.XIU_BASE)],
      [G.t('ui.f.realm'), '×' + G.fmt(Math.pow(G.Xiu.REALM_RATE_K, s.realm))],
      [G.t('ui.f.roots'), '×' + eff.mul + (eff.mul > real.mul ? ' (' + G.t('ui.f.cheat') + ')' : '')],
      [G.t('ui.f.tech'), '×' + tech.speed.toFixed(2)],
      [G.t('ui.f.aff'), '×' + G.Xiu.affinity(s.roots, tech).toFixed(2)],
      [G.t('ui.f.trainer'), '×' + mods.mul('xiuwei') + (mods.mul('speed') > 1 ? ' · ' + G.t('tr.speed') + ' ×' + mods.mul('speed') : '')],
      [G.t('ui.f.alloc'), Math.round(s.alloc.meditate * 100) + '%'],
      [G.t('ui.f.total'), G.t('ui.rate', { n: G.fmt(G.Xiu.rate(s, mods) * mods.mul('speed')) })],
    ];
    box.append(h('h4', { text: G.t('ui.f.title') }), h('table.facts', null, ...rows.map(([a, b]) => h('tr', null, h('td', { text: a }), h('td', { text: b })))));
    // 상태
    const st = [
      [G.t('ui.age'), Math.floor(G.Xiu.age(s)) + ' / ' + (isFinite(G.D.REALMS[s.realm].life) ? G.D.REALMS[s.realm].life + (s.lifeBonus || 0) : '∞')],
      [G.t('ui.toxinL'), Math.round(s.toxin) + ' / 100'], [G.t('ui.injuryL'), Math.ceil(s.injury) + G.t('ui.days')],
      [G.t('ui.armor'), G.fmt(Math.round(G.Xiu.armor(s)))], [G.t('ui.equipL'), s.equipped.map(id => G.t(G.D.ARTIFACTS[id].nameKey)).join(', ') || '—'],
      [G.t('ui.natal'), s.natal ? G.t(G.D.ARTIFACTS[s.natal].nameKey) + ' · ' + Math.round(s.warm * 100) + '%' : '—'],
      [G.t('ui.statEvents'), (s.stats.events || 0)], [G.t('ui.statFails'), (s.stats.fails || 0)],
    ];
    box.append(h('h4', { text: G.t('ui.state') }), h('table.facts', null, ...st.map(([a, b]) => h('tr', null, h('td', { text: a }), h('td', { text: String(b) })))));
    return box;
  };

  N.sub = 'ach';
  N.codex = (view, w) => {
    const box = h('div.tab-codex');
    const subs = [['ach', 'ui.c.ach'], ['item', 'ui.c.item'], ['ev', 'ui.c.ev']];
    box.append(h('div.subtabs', null, ...subs.map(([id, k]) => h('button' + (N.sub === id ? '.on' : ''), { onclick: () => { N.sub = id; view.refresh(); } }, G.t(k)))));
    if (N.sub === 'ach') {
      const done = w.ach || {};
      box.append(h('p.hint', { text: G.t('ui.c.achN', { a: Object.keys(done).length, b: G.Ach.LIST.length }) }));
      for (const a of G.Ach.LIST) box.append(h('div.ach' + (done[a.id] ? '.done' : ''), null,
        h('span.ach-ico', { text: done[a.id] ? '✦' : '◇' }), h('div', null, h('b', { text: G.t(a.key) }), h('small', { text: G.t(a.key + '.d') })), h('span.ach-mp', { text: '+' + G.fmt(a.mp) + ' MP' })));
    } else if (N.sub === 'item') {
      const groups = [['pill', Object.keys(G.D.PILLS)], ['herb', Object.keys(G.D.HERBS)], ['art', Object.keys(G.D.ARTIFACTS)], ['tech', G.D.TECHS.filter(t => t.r === 0 || t.element !== 'none' || t.grade !== 'yellow').map(t => t.id)]];
      const grid = h('div.codex-grid');
      for (const [kind, ids] of groups) for (const id of ids) {
        const seen = G.Codex.seen(w, kind, id), info = seen ? G.ItemInfo.describe(kind, id, w.xiu) : null;
        grid.append(h('button.cx' + (seen ? '.' + info.rarity : '.unknown'), { title: seen ? info.name : '?', onclick: () => { if (seen) G.XiuTabs.card(view, w, kind, id); } },
          seen ? G.XiuTabs.icon(kind, id) : h('span.ico.ico-ph', { text: '?' })));
      }
      box.append(h('p.hint', { text: G.t('ui.c.itemN', { a: ['pill', 'herb', 'art', 'tech'].reduce((t, k) => t + G.Codex.count(w, k), 0) }) }), grid);
    } else {
      for (const ev of G.D.EVENTS) {
        const seen = G.Codex.seen(w, 'ev', ev.id);
        box.append(h('div.ev-row' + (seen ? '' : '.unknown'), null, h('span.ev-num', { text: ev.id.slice(2) }), h('span', { text: seen ? G.t(ev.textKey) : '？？？' })));
      }
    }
    return box;
  };
})();
