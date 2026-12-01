'use strict';
// 영웅 탭: 목록(정렬 · 진영/역할 거르기) · 진형 편집(앞 2 · 뒤 3, 눌러서 놓기 + 최강 자동).
// 영웅 상세(레벨업 · 각성 · 스킬 · 장비 4칸)는 view_hero_detail.js.
G.FanHeroView = G.FanHeroView || {};
(() => {
  const HV = G.FanHeroView, h = G.h;
  const FD = G.FD;
  HV.st = { mode: 'list', sel: null, sort: 'power', fac: 'all', role: 'all', slot: null };
  const RAR_ORDER = { r: 0, sr: 1, ssr: 2, wanderer: 3 };

  HV.open = (V, mode, sel) => { Object.assign(HV.st, { mode, sel: sel || null, slot: null }); V.goto('heroes'); };

  HV.mount = (V, pane) => { HV.el = h('div.fan-scroll'); pane.append(HV.el); };
  HV.render = (V, w) => {
    const fan = w.fan;
    const sig = JSON.stringify([G.lang, HV.st, fan.heroes, fan.team, fan.unlocked, ['gold', 'xp', 'dust', 'stone'].map(c => Math.floor(fan.cur[c])), fan.gearInv.length, V.partsTick]);
    V.rebuild(HV.el, sig, () => {
      if (HV.st.sel && fan.heroes[HV.st.sel]) return G.FanHeroDetail.build(V, fan, HV.st.sel);
      return [modeBar(V), HV.st.mode === 'formation' ? formation(V, fan) : list(V, fan)];
    }, HV.st.sel || HV.st.mode);
  };

  const modeBar = V => h('div.fan-seg', null, ...['list', 'formation'].map(m =>
    h('button' + (HV.st.mode === m ? '.on' : ''), { onclick: () => { HV.st.mode = m; HV.st.slot = null; V.dirty(); } }, G.t('fan.ui.hv.' + m))));

  const sorted = fan => {
    const ids = Object.keys(fan.heroes).filter(id => (HV.st.fac === 'all' || FD.HERO[id].faction === HV.st.fac) && (HV.st.role === 'all' || FD.HERO[id].role === HV.st.role));
    const key = {
      power: id => -G.Fan.power(fan, id),
      level: id => -fan.heroes[id].lv * 100 - fan.heroes[id].tier,
      rarity: id => -RAR_ORDER[FD.HERO[id].rarity] * 1e7 - G.Fan.power(fan, id),
      faction: id => FD.FACTIONS.indexOf(FD.HERO[id].faction) * 1e7 - G.Fan.power(fan, id),
    }[HV.st.sort];
    return ids.sort((a, b) => key(a) - key(b));
  };

  // 영웅 카드(목록 · 진형 공용)
  HV.card = (V, fan, id, opts = {}) => {
    const d = FD.HERO[id], hs = fan.heroes[id];
    const need = G.Fan.awakenNeed(fan, id);
    const up = G.Fan.canLevel(fan, id) || (fan.unlocked.awaken && need != null && hs.copies >= need);
    const slot = fan.team.indexOf(id);
    return h('button.fan-hcard' + (opts.on ? '.on' : '') + (opts.dim ? '.dim' : ''), { style: { '--fc': FD.FACTION_META[d.faction].color, '--rc': V.RAR_COLOR[d.rarity] }, onclick: opts.onclick },
      V.portrait(id, 62),
      h('span.rar', null, G.t('fan.rar.' + d.rarity)),
      h('span.lv', null, 'Lv' + hs.lv),
      hs.star ? h('span.st', null, '★' + hs.star) : hs.tier ? h('span.st', null, '+' + hs.tier) : null,
      slot >= 0 && opts.team !== false ? h('span.tm', null, String(slot + 1)) : null,
      up && opts.up !== false ? h('span.upd', null, V.icon('up')) : null,
      h('span.nm', null, V.shortName(id)));
  };

  const list = (V, fan) => {
    const ids = sorted(fan);
    const chip = (on, label, fn, color) => h('button.fan-chip' + (on ? '.on' : ''), { onclick: fn, style: color ? { '--cc': color } : null }, label);
    return h('div', null,
      h('div.fan-filter', null,
        h('label.fan-sort', null, G.t('fan.ui.sort'), h('select', { onchange: e => { HV.st.sort = e.target.value; e.target.blur(); V.dirty(); } },
          ...['power', 'level', 'rarity', 'faction'].map(k => h('option', { value: k, selected: HV.st.sort === k }, G.t('fan.ui.sort.' + k))))),
        h('span.fan-sub', null, G.t('fan.ui.owned', { n: Object.keys(fan.heroes).length, all: FD.HEROES.length }))),
      h('div.fan-chips', null, chip(HV.st.fac === 'all', G.t('fan.ui.all'), () => { HV.st.fac = 'all'; V.dirty(); }),
        ...FD.FACTIONS.map(f => chip(HV.st.fac === f, V.facName(f), () => { HV.st.fac = f; V.dirty(); }, FD.FACTION_META[f].color))),
      h('div.fan-chips', null, chip(HV.st.role === 'all', G.t('fan.ui.all'), () => { HV.st.role = 'all'; V.dirty(); }),
        ...FD.ROLES.map(r => chip(HV.st.role === r, G.t('fan.role.' + r), () => { HV.st.role = r; V.dirty(); }))),
      ids.length ? h('div.fan-hgrid', null, ...ids.map(id => HV.card(V, fan, id, { onclick: () => { HV.st.sel = id; V.dirty(); } })))
        : h('div.fan-empty', null, G.t('fan.ui.noHero')));
  };

  // ── 진형 편집 ──
  // 최강 자동: 전투력 상위 5명, 앞줄은 탱커 · 전사 우선
  HV.strongest = fan => {
    const ids = Object.keys(fan.heroes).sort((a, b) => G.Fan.power(fan, b) - G.Fan.power(fan, a)).slice(0, 5);
    const melee = ids.filter(id => ['tank', 'warrior'].includes(FD.HERO[id].role));
    const front = melee.slice(0, 2);
    for (const id of ids) if (front.length < 2 && !front.includes(id)) front.push(id);
    const back = ids.filter(id => !front.includes(id));
    const team = [front[0], front[1], back[0], back[1], back[2]].map(x => x || null);
    return team;
  };
  const setTeam = (V, fan, team) => {
    if (!team.some(Boolean)) { V.toast(G.t('fan.ui.needOne')); return; }
    fan.team = team; G.Fan.restart(fan); V.dirty();
  };
  const place = (V, fan, id) => {
    const team = fan.team.slice(), cur = team.indexOf(id);
    let s = HV.st.slot;
    if (s == null) s = team.indexOf(null);
    if (s < 0 || s == null) { V.toast(G.t('fan.ui.pickSlot')); return; }
    if (cur === s) return;
    if (cur >= 0) team[cur] = team[s];   // 이미 진형에 있으면 자리 바꾸기
    team[s] = id;
    HV.st.slot = null;
    setTeam(V, fan, team);
  };

  const formation = (V, fan) => {
    const slotEl = i => {
      const id = fan.team[i], on = HV.st.slot === i;
      return h('button.fan-slot' + (on ? '.on' : '') + (id ? '.full' : ''), {
        style: id ? { '--fc': FD.FACTION_META[FD.HERO[id].faction].color } : null,
        onclick: () => {
          if (on && id) { const t = fan.team.slice(); t[i] = null; HV.st.slot = null; setTeam(V, fan, t); return; }
          HV.st.slot = on ? null : i; V.dirty();
        },
      }, id ? V.portrait(id, 54) : h('span.plus', null, '+'), h('span.pn', null, id ? V.shortName(id) : G.t(i < 2 ? 'fan.ui.front' : 'fan.ui.back')),
        id ? h('span.pw', null, '⚡' + V.fmt(G.Fan.power(fan, id))) : null);
    };
    const facs = fan.team.filter(Boolean).map(id => FD.HERO[id].faction), bonus = FD.teamBonus(facs);
    const cnt = {}; for (const f of facs) cnt[f] = (cnt[f] || 0) + 1;
    const ids = sorted(fan);
    return h('div', null,
      h('div.fan-card.form', null,
        h('div.fan-board', null,
          h('div.col', null, h('div.cl', null, G.t('fan.ui.back')), slotEl(2), slotEl(3), slotEl(4)),
          h('div.col.front', null, h('div.cl', null, G.t('fan.ui.front')), slotEl(0), slotEl(1)),
          h('div.foe', null, '→')),
        h('div.fan-bonus', null,
          h('span', null, '⚡' + V.fmt(G.Fan.teamPower(fan))),
          ...Object.keys(cnt).map(f => h('span.fb', { style: { '--fc': FD.FACTION_META[f].color } }, V.facName(f) + ' ×' + cnt[f])),
          h('span.bn' + (bonus.atk ? '.on' : ''), null, G.t('fan.ui.bonus', { atk: Math.round(bonus.atk * 100), hp: Math.round(bonus.hp * 100) }))),
        h('div.fan-sub', null, G.t(HV.st.slot != null ? 'fan.ui.formHintSel' : 'fan.ui.formHint')),
        h('div.fan-btns', null, h('button.fan-btn.y', { onclick: () => { setTeam(V, fan, HV.strongest(fan)); V.toast(G.t('fan.ui.autoFormed')); } }, G.t('fan.ui.strongest')))),
      h('div.fan-hgrid', null, ...ids.map(id => HV.card(V, fan, id, { up: false, onclick: () => place(V, fan, id), on: fan.team.includes(id) }))));
  };
})();
