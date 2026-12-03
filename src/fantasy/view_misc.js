'use strict';
// 보급함 받기 창 · 긴급 보급 · 가방(재화 · 부적 · 장비 분해) · 장비 정보 창 · 부적 정보 · 고르기 창 · 「강해지는 법」 카드.
G.FanMisc = G.FanMisc || {};
(() => {
  const M = G.FanMisc, h = G.h;
  const wmods = () => (G.FanView && G.FanView.world ? G.Clock.fanMods(G.FanView.world, Date.now()) : G.Fan.NO_MODS);   // V 없이 부르는 곳(조언 · 점)용
  const FD = G.FD;

  // 장비 uid → 낀 영웅 id
  M.wornMap = fan => {
    const m = {};
    for (const id in fan.heroes) for (const s in fan.heroes[id].gear) m[fan.heroes[id].gear[s]] = id;
    return m;
  };

  // ── 원정 보급함 ──
  const ROWS = [['gold', 'gold'], ['xp', 'xp'], ['dust', 'dust'], ['dia', 'dia'], ['gear', 'weapon']];
  M.supply = V => {
    const fan = V.world.fan;
    const time = h('b.st'), bar = h('i'), vals = {};
    const rows = ROWS.map(([k, ico]) => h('div.fan-rwrow', null, V.icon(ico), h('span.lb', null, G.t(k === 'gear' ? 'fan.ui.gearDrop' : 'fan.cur.' + k)), vals[k] = h('b')));
    const upd = () => {
      const m = G.Clock.fanMods(V.world, Date.now()), p = G.Fan.supplyPending(fan, G.FanView.gnow(), m);
      const cap = m.flag('idleUncap') ? Math.max(G.Fan.SUPPLY.cap, p.sec) : G.Fan.SUPPLY.cap + G.Fan.vipPerks(fan, m).supplyH * 3600;
      time.textContent = V.dur(p.sec) + ' / ' + V.dur(cap);
      bar.style.width = Math.min(100, 100 * p.sec / cap) + '%';
      for (const [k] of ROWS) vals[k].textContent = '+' + V.fmt(p[k]);
      claim.disabled = p.sec < 1;
      const rate = G.Fan.supplyRate(fan);
      rateEl.textContent = G.t('fan.ui.rate', { gold: V.fmt(rate.gold * 3600), xp: V.fmt(rate.xp * 3600) });
    };
    const rateEl = h('div.fan-sub');
    const claim = h('button.fan-btn.g.wide.claim', { onclick: () => {
      const p = G.Fan.claimSupply(fan, G.FanView.gnow(), G.Clock.fanMods(V.world, Date.now()));
      G.FanView.autoMark('supply');
      G.Sfx && G.Sfx.play('coin');
      showGain(V, p, G.t('fan.ui.claimed'));
      close(); V.dirty();
    } }, G.t('fan.ui.claim'));
    const box = h('div.fan-supply', null,
      h('div.fan-mh', null, V.icon('chest', 'big'), h('div', null, h('b', null, G.t('fan.ui.supply')), h('div.fan-sub', null, G.t('fan.ui.supplyD')))),
      h('div.fan-cap', null, time, h('div.cbar', null, bar)),
      rateEl,
      h('div.fan-rw', null, ...rows),
      claim,
      rushBlock(V, () => close()));
    upd();
    const tm = setInterval(upd, 1000);
    const close = V.modal(box, { onClose: () => clearInterval(tm) });
  };

  const rushBlock = (V, close) => {
    const fan = V.world.fan, now = G.FanView.gnow();
    if (!fan.unlocked.rush) return h('div.fan-rush.locked', null, V.icon('lock'), h('div', null, h('b', null, G.t('fan.ui.rush')), h('div.fan-sub', null, V.lockMsg('rush'))));
    const cost = G.Fan.rushCost(fan, now, G.Clock.fanMods(V.world, Date.now()));
    return h('div.fan-rush', null,
      h('div', null, h('b', null, G.t('fan.ui.rush')), h('div.fan-sub', null, G.t('fan.ui.rushD', { h: G.Fan.RUSH.hours, n: fan.daily.rush || 0 }))),
      cost == null ? h('button.fan-btn.b', { disabled: true }, G.t('fan.ui.rushDone')) : h('button.fan-btn.b', { disabled: fan.cur.dia < cost, onclick: () => {
        const r = G.Fan.rush(fan, G.FanView.gnow(), G.Clock.fanMods(V.world, Date.now()));
        if (!r.ok) { V.toast(G.t('fan.ui.noDia')); return; }
        G.FanView.autoMark('supply'); G.Sfx && G.Sfx.play('coin');
        showGain(V, r.gain, G.t('fan.ui.rushed'));
        close(); V.dirty();
      } }, cost ? V.cost(fan, 'dia', cost) : G.t('fan.ui.free')));
  };

  // 받은 것 보여 주기(아이콘이 하나씩 튀어 오른다)
  const GAIN_ROWS = [['gold', 'gold'], ['xp', 'xp'], ['dust', 'dust'], ['dia', 'dia'], ['flyer', 'flyer'], ['stone', 'stone'], ['badge', 'badge'], ['gear', 'weapon'],
    ['coin', 'coin'], ['trophy', 'trophy'], ['medal', 'medal'], ['treat', 'treat'], ['ess1', 'ess1'], ['ess2', 'ess2'], ['ess3', 'ess3']];
  const showGain = M.gain = (V, p, title) => {
    const items = GAIN_ROWS.filter(([k]) => p[k] > 0);
    const close = V.modal(h('div.fan-gain', null, h('div.fan-mh', null, h('b', null, title)),
      h('div.fan-gainrow', null, ...items.map(([k, ico], i) => h('div.gi', { style: { animationDelay: i * 0.12 + 's' } }, V.icon(ico, 'big'), h('b', null, '+' + V.fmt(p[k]))))),
      items.length ? null : h('div.fan-sub', null, G.t('fan.ui.nothing')),
      h('button.fan-btn.y.wide', { onclick: () => close() }, G.t('fan.ui.ok'))), { cls: 'pop' });
  };

  // ── 「강해지는 법」: 지금 가장 모자란 쪽을 먼저 권한다 ──
  const advice = fan => {
    const team = fan.team.filter(Boolean), out = [];
    const owned = Object.keys(fan.heroes), bench = owned.filter(id => !fan.team.includes(id));
    const weakest = team.length ? Math.min(...team.map(id => G.Fan.power(fan, id))) : 0;
    if ((team.length < 5 && bench.length) || bench.some(id => G.Fan.power(fan, id) > weakest * 1.05)) out.push('formation');
    if (team.some(id => G.Fan.canAwaken(fan, id))) out.push('awaken');
    if (fan.gearInv.length) {
      const c = JSON.parse(JSON.stringify(fan));
      for (const id of team) G.Fan.autoEquip(c, id);
      if (G.Fan.teamPower(c) > G.Fan.teamPower(fan)) out.push('gear');
    }
    if (team.some(id => G.Fan.canLevel(fan, id))) out.push('level');
    if (G.Fan.supplyPending(fan, G.FanView.gnow(), wmods()).sec >= 600) out.push('supply');
    if (fan.unlocked.recruit && (fan.cur.flyer > 0 || fan.cur.dia >= G.Fan.RECRUIT.dia)) out.push('recruit');
    if (!out.length) out.push('wait');
    return out.slice(0, 3);
  };
  // 조언 계산(복사 + 자동 장착 흉내)은 무겁다 → 값싼 서명이 바뀔 때만 다시 계산
  let tipCache = { key: null, out: null };
  const adviceCached = fan => {
    const key = JSON.stringify([fan.stage, fan.stats.tries, fan.stats.stopped, fan.team, fan.gearInv.length, fan.unlocked, fan.bond,
      Object.keys(fan.heroes).map(id => { const x = fan.heroes[id]; return x.lv + '.' + x.tier + '.' + x.copies + '.' + Object.values(x.gear).join(','); }),
      ['gold', 'xp', 'dust', 'dia', 'flyer'].map(c => Math.floor(Math.log2(fan.cur[c] + 1))),
      Math.floor(G.Fan.supplyPending(fan, G.FanView.gnow(), wmods()).sec / 600)]);
    if (tipCache.key !== key) tipCache = { key, out: advice(fan) };
    return tipCache.out;
  };
  M.tipSig = fan => adviceCached(fan).join();
  M.tips = (V, w) => {
    const fan = w.fan;
    const go = {
      formation: () => { G.FanHeroView.open(V, 'formation'); },
      awaken: () => { G.FanHeroView.open(V, 'list'); },
      gear: () => { const g0 = JSON.stringify(fan.team.map(id => id && fan.heroes[id].gear)); for (const id of fan.team) if (id) G.Fan.autoEquip(fan, id); G.Fan.restart(fan); if (JSON.stringify(fan.team.map(id => id && fan.heroes[id].gear)) !== g0) G.FanView.autoMark('gear'); V.toast(G.t('fan.ui.autoEquipped')); V.dirty(); },
      level: () => { G.FanHeroView.open(V, 'list'); },
      supply: () => M.supply(V),
      recruit: () => V.goto('recruit'),
      wait: null,
    };
    return h('div.fan-card.tips', null,
      h('div.fan-h', null, V.icon('up'), G.t('fan.ui.howStrong')),
      ...adviceCached(fan).map((k, i) => h('div.fan-tip' + (i === 0 ? '.first' : ''), null,
        h('div', null, h('b', null, G.t('fan.ui.tip.' + k)), h('div.fan-sub', null, G.t('fan.ui.tip.' + k + '.d'))),
        go[k] ? h('button.fan-btn.' + (i === 0 ? 'y' : 'b') + '.sm', { onclick: go[k] }, G.t(k === 'gear' ? 'fan.ui.autoEquip' : 'fan.ui.go')) : null)));
  };

  // ── 장비 정보 창 ──
  M.gearInfo = (V, it, opts = {}) => {
    const fan = V.world.fan, worn = M.wornMap(fan)[it.uid];
    const GR = FD.GEAR, cost = it.star < GR.MAX_STAR ? GR.starCost(it.q, it.star + 1) : null;
    const set = it.set ? GR.SETS.find(s => s.id === it.set) : null;
    const fac = opts.hero ? FD.HERO[opts.hero].faction : worn ? FD.HERO[worn].faction : null;
    const close = V.modal(h('div.fan-ginfo', null,
      h('div.fan-mh', null, V.gearEl(it), h('div', null, h('b', { style: { color: V.Q_COLOR[it.q] } }, V.gearName(it)),
        h('div.fan-sub', null, G.t('fan.type.' + it.type) + ' · ' + G.t('fan.slot.' + it.slot) + (it.star ? ' · ★' + it.star : '')))),
      h('div.fan-stline', null, V.statLine(G.Fan.itemStats(it, fac))),
      it.faction ? h('div.fan-sub', null, V.facDot(it.faction), ' ' + G.t('fan.ui.gearFac', { fac: V.facName(it.faction) })) : null,
      set ? h('div.fan-sub', null, G.t('fan.ui.gearSet', { set: G.t('fan.set.' + set.id) })) : null,
      worn ? h('div.fan-sub', null, G.t('fan.ui.wornBy', { name: V.heroName(worn) })) : null,
      h('div.fan-btns', null,
        ...(opts.actions || []).map(a => h('button.fan-btn.' + (a.cls || 'g'), { onclick: () => { a.fn(); close(); } }, a.label)),
        cost ? h('button.fan-btn.b', { disabled: fan.cur.stone < cost.stone || fan.cur.gold < cost.gold, onclick: () => { if (G.Fan.starUp(fan, it.uid)) { close(); V.dirty(); M.gearInfo(V, it, opts); } } },
          '★+1 ', V.cost(fan, 'stone', cost.stone), V.cost(fan, 'gold', cost.gold)) : null,
        !worn ? h('button.fan-btn.r', { onclick: () => { const r = G.Fan.dismantle(fan, [it.uid]); V.toast(G.t('fan.ui.dismantled', { n: r.stone })); close(); V.dirty(); } }, G.t('fan.ui.dismantle')) : null)));
  };

  // ── 부적 ──
  // 부적 하나의 지금 효과 { 효과 키: 값 } (lv를 주면 그 레벨)
  M.charmEff = (c, lv) => G.Fan.charmEffAt(c.id, lv || c.lv) || {};
  M.charmWorn = fan => { const m = {}, w = (fan.charms && fan.charms.worn) || {}; for (const id in w) m[w[id]] = id; return m; };
  const scopeTag = d => h('span.fan-cmscope.' + d.scope, null, G.t('fan.cm.' + d.scope));
  const teamHint = d => (d.scope === 'team' ? h('div.fan-sub.fan-cmhint', null, G.t('fan.cm.teamHint')) : null);
  M.charmCost = (V, fan, lv) => { const c = G.Fan.charmUpCost(lv); return [V.cost(fan, 'gold', c.gold), V.cost(fan, 'coin', c.coin)]; };
  // 부적 정보: 효과(지금 → 다음) · 낀 영웅 · 강화
  M.charmInfo = (V, uid) => {
    const fan = V.world.fan, c = G.Fan.charmFind(fan, uid);
    if (!c) return;
    const d = FD.CHARM[c.id], worn = M.charmWorn(fan)[uid], max = c.lv >= G.Fan.CHARM.maxLv, cost = G.Fan.charmUpCost(c.lv);
    const close = V.modal(h('div.fan-cminfo', null,
      h('div.fan-mh', null, V.itemCv(c.id, 56), h('div', null, h('b', null, G.t('fan.cm.' + c.id)), h('div.fan-sub', null, 'Lv ' + c.lv + ' / ' + G.Fan.CHARM.maxLv, ' ', scopeTag(d)))),
      h('div.fan-stline', null, V.effText(M.charmEff(c))),
      !max ? h('div.fan-sub', null, G.t('fan.cm.next', { fx: V.effText(M.charmEff(c, c.lv + 1)) })) : h('div.fan-sub', null, G.t('fan.cm.max')),
      teamHint(d),
      worn ? h('div.fan-sub', null, G.t('fan.ui.wornBy', { name: V.heroName(worn) })) : null,
      h('div.fan-btns', null,
        !max ? h('button.fan-btn.b', { disabled: fan.cur.gold < cost.gold || (fan.cur.coin || 0) < cost.coin, onclick: () => {
          if (!G.Fan.charmUp(fan, uid)) { V.toast(G.t('fan.cm.short')); return; }
          G.FanView.autoMark('kit');
          G.Sfx && G.Sfx.play('minor'); close(); V.dirty(); M.charmInfo(V, uid);
        } }, G.t('fan.cm.up'), ...M.charmCost(V, fan, c.lv)) : null,
        h('button.fan-btn.y', { onclick: () => close() }, G.t('fan.ui.ok')))));
  };
  // 영웅에게 낄 부적 고르기(레벨 높은 순)
  M.charmPicker = (V, heroId) => {
    const fan = V.world.fan, worn = M.charmWorn(fan), cur = G.Fan.charmOf(fan, heroId);
    const inv = ((fan.charms && fan.charms.inv) || []).slice().sort((a, b) => b.lv - a.lv || FD.CHARMS.indexOf(FD.CHARM[a.id]) - FD.CHARMS.indexOf(FD.CHARM[b.id]));
    const close = V.modal(h('div.fan-picker', null,
      h('div.fan-mh', null, V.itemCv('charm_bag', 40), h('b', null, G.t('fan.cm.pick', { name: V.heroName(heroId) }))),
      inv.length ? h('div.fan-plist', null, ...inv.map(c => {
        const d = FD.CHARM[c.id], mine = cur && cur.uid === c.uid;
        return h('div.fan-prow' + (mine ? '.cur' : ''), null,
          h('button.fan-cmslot', { onclick: () => { close(); M.charmInfo(V, c.uid); } }, V.itemCv(c.id, 40), h('span.lv', null, 'Lv' + c.lv)),
          h('div.t', null, h('b', null, G.t('fan.cm.' + c.id), ' ', scopeTag(d)), h('div.fan-sub', null, V.effText(M.charmEff(c))),
            worn[c.uid] && worn[c.uid] !== heroId ? h('div.fan-sub', null, G.t('fan.ui.wornBy', { name: V.heroName(worn[c.uid]) })) : null),
          mine ? h('button.fan-btn.r.sm', { onclick: () => { G.Fan.charmUnequip(fan, heroId); close(); V.dirty(); } }, G.t('fan.ui.unequip'))
            : h('button.fan-btn.g.sm', { onclick: () => { const ok = G.Fan.charmEquip(fan, heroId, c.uid); close(); V.dirty(); if (ok) G.FanView.autoMark('kit'); } }, G.t('fan.ui.equip')));
      })) : h('div.fan-empty', null, G.t('fan.cm.none'))));
  };
  // 가방 속 부적 목록
  const charmBag = (V, fan) => {
    if (!fan.unlocked.charm) return null;
    const worn = M.charmWorn(fan), inv = ((fan.charms && fan.charms.inv) || []).slice().sort((a, b) => b.lv - a.lv || a.uid - b.uid);
    return h('div.fan-card', null,
      h('div.fan-h', null, V.itemCv('charm_bag', 22), ' ', G.t('fan.cm.title') + ' (' + inv.length + '/' + G.Fan.CHARM.bag + ')'),
      inv.length ? h('div.fan-cmgrid', null, ...inv.map(c => h('button.fan-cmslot' + (worn[c.uid] ? '.worn' : ''), { title: G.t('fan.cm.' + c.id), onclick: () => M.charmInfo(V, c.uid) },
        V.itemCv(c.id, 40), h('span.lv', null, 'Lv' + c.lv), worn[c.uid] ? h('span.gw', null, G.t('fan.ui.worn')) : null)))
        : h('div.fan-empty', null, G.t('fan.cm.none')));
  };

  // ── 가방 탭 ──
  const BG = { sel: new Set(), mode: false };
  M.bag = {
    home: () => { BG.mode = false; BG.sel.clear(); },
    mount: (V, pane) => { BG.el = h('div.fan-scroll'); pane.append(BG.el); },
    render: (V, w) => {
      const fan = w.fan;
      const sig = JSON.stringify([G.lang, fan.cur, fan.gearInv.length, fan.gearInv.map(x => x.star).join(''), BG.mode, [...BG.sel], Object.values(fan.heroes).map(x => x.gear), fan.charms, fan.unlocked.charm]);
      V.rebuild(BG.el, sig, () => build(V, fan));
    },
  };
  const build = (V, fan) => {
    const worn = M.wornMap(fan);
    const inv = fan.gearInv.slice().sort((a, b) => b.q - a.q || b.star - a.star || a.slot.localeCompare(b.slot));
    for (const uid of [...BG.sel]) if (!fan.gearInv.some(x => x.uid === uid) || worn[uid]) BG.sel.delete(uid);
    const gain = G.Fan.dismantle(JSON.parse(JSON.stringify(fan)), [...BG.sel]).stone;
    return [
      h('div.fan-card', null, h('div.fan-h', null, V.icon('bag'), G.t('fan.ui.currencies')),
        h('div.fan-curgrid', null, ...FD.CURRENCIES.map(c => h('div.fan-curcell', { title: G.t('fan.ui.cur.' + c) }, V.icon(V.CUR_ICON[c], 'big'), h('div', null, h('b', null, V.fmt(fan.cur[c] || 0)), h('span', null, G.t('fan.cur.' + c))))))),
      charmBag(V, fan),
      h('div.fan-card', null,
        h('div.fan-h', null, V.icon('weapon'), G.t('fan.ui.gearInv') + ' (' + inv.length + ')', h('span.grow'),
          h('button.fan-btn.sm.' + (BG.mode ? 'y' : 'b'), { onclick: () => { BG.mode = !BG.mode; BG.sel.clear(); V.dirty(); } }, G.t(BG.mode ? 'fan.ui.cancel' : 'fan.ui.dismantleMode'))),
        BG.mode ? h('div.fan-btns', null,
          h('button.fan-btn.sm.b', { onclick: () => { for (const it of inv) if (it.q <= 1 && !worn[it.uid]) BG.sel.add(it.uid); V.dirty(); } }, G.t('fan.ui.selLow')),
          h('button.fan-btn.sm.r', { disabled: !BG.sel.size, onclick: () => { const r = G.Fan.dismantle(fan, [...BG.sel]); BG.sel.clear(); V.toast(G.t('fan.ui.dismantled', { n: r.stone })); V.dirty(); } },
            G.t('fan.ui.dismantleN', { n: BG.sel.size }), ' ', V.icon('stone'), '+' + gain)) : null,
        inv.length ? h('div.fan-ggrid', null, ...inv.map(it => V.gearEl(it, {
          worn: !!worn[it.uid], sel: BG.sel.has(it.uid),
          onclick: () => {
            if (!BG.mode) { M.gearInfo(V, it); return; }
            if (worn[it.uid]) { V.toast(G.t('fan.ui.wornNo')); return; }
            if (BG.sel.has(it.uid)) BG.sel.delete(it.uid); else BG.sel.add(it.uid);
            V.dirty();
          },
        }))) : h('div.fan-empty', null, G.t('fan.ui.noGear'))),
    ];
  };
})();
