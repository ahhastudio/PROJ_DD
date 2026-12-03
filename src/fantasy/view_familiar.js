'use strict';
// 동반수 화면: 처음 한 마리 고르기(공짜) · 4종 목록(가진 것 · 못 가진 것) · 고른 동반수의 팀 버프 · 기술 · 먹이 주기 · 데려가기/쉬게.
// 규칙은 familiar.js(familiarPick · familiarSet · familiarFeed · familiarBuff · familiarEvery). 진형 화면의 동반수 칩과 모험 카드가 연다.
G.FanFamView = G.FanFamView || {};
(() => {
  const FV = G.FanFamView, h = G.h, A = G.FanAdv, FD = G.FD, Fan = G.Fan;
  const S = { sel: null };
  const mods = V => G.Clock.fanMods(V.world, Date.now());

  FV.mount = (V, host) => {
    S.head = h('div');
    S.body = h('div.fan-scroll.fan-fmbody');
    host.append(S.head, S.body);
  };
  FV.enter = () => { S.sel = null; };
  // 빨간 점: 아직 고르지 않았거나, 먹이가 넉넉하다(지금 비용의 3번어치 — 한 번 줄 수 있을 때마다 켜지면 너무 자주 뜬다)
  FV.dot = fan => {
    const s = fan.familiar;
    if (!s || !s.picked) return true;
    const lv = s.active ? Fan.familiarLv(fan, s.active) : 0;
    return !!lv && lv < Fan.FAMILIAR.maxLv && (fan.cur.treat || 0) >= Fan.familiarCost(lv, G.FanView && G.FanView.world ? G.Clock.fanMods(G.FanView.world, Date.now()) : undefined) * 3;
  };
  FV.info = fan => {
    const s = fan.familiar;
    if (!s || !s.picked) return G.t('fan.fm.pickNow');
    return s.active ? G.t('fan.fm.' + s.active) + ' Lv' + Fan.familiarLv(fan, s.active) : G.t('fan.fm.resting');
  };

  // 효과 값(레벨 lv)
  const buffAt = (d, lv) => Fan.familiarBuffAt(d.id, lv) || {};
  const skillText = (d, lv) => G.t('fan.fm.every', { n: Math.round(Fan.familiarEvery(lv) * 10) / 10 }) + ' · ' + d.parts.map(G.FanHeroDetail.partText).join(' / ');

  FV.render = (V, w) => {
    const fan = w.fan, s = fan.familiar || Fan.newFamiliar();
    V.rebuild(S.head, JSON.stringify([G.lang, fan.cur.treat || 0]), () => A.head(V, G.t('fan.fm.title'),
      h('span.fan-cost', { title: G.t('fan.cur.treat') }, V.icon('treat'), V.fmt(fan.cur.treat || 0))));
    const sig = JSON.stringify([G.lang, s, S.sel, fan.cur.treat || 0, fan.unlocked.familiar]);
    V.rebuild(S.body, sig, () => (s.picked ? owned(V, fan, s) : pick(V, fan)));
  };

  // ── 처음 고르기 ──
  const pick = (V, fan) => [
    h('div.fan-card.fan-fmintro', null, h('div.fan-h', null, V.icon('paw'), G.t('fan.fm.pickT')), h('div.fan-sub', null, G.t('fan.fm.pickD'))),
    h('div.fan-fmgrid', null, ...FD.FAMILIARS.map(d => h('div.fan-fmcard', null,
      V.famCv(d.id, 84),
      h('b', null, G.t('fan.fm.' + d.id)),
      h('div.fan-sub', null, G.t('fan.fm.buff'), ' ', V.effText(buffAt(d, 1))),
      h('div.fan-sub.sk', null, skillText(d, 1)),
      h('button.fan-btn.y.sm', { onclick: () => {
        if (!Fan.familiarPick(fan, d.id)) { V.toast(G.t('fan.ms.locked')); return; }
        G.Sfx && G.Sfx.play('unlock');
        V.toast(G.t('fan.fm.picked', { name: G.t('fan.fm.' + d.id) }), 'unlock'); S.sel = d.id; V.dirty();
      } }, G.t('fan.fm.pick'))))),
  ];

  // ── 목록 + 고른 동반수 ──
  const owned = (V, fan, s) => {
    const sel = S.sel && FD.FAMILIAR[S.sel] ? S.sel : s.active || (FD.FAMILIARS.find(d => s.own[d.id]) || FD.FAMILIARS[0]).id;
    const d = FD.FAMILIAR[sel], lv = Fan.familiarLv(fan, sel), has = lv > 0;
    const cost = has && lv < Fan.FAMILIAR.maxLv ? Fan.familiarCost(lv, mods(V)) : 0;
    const feed = () => {
      if (!Fan.familiarFeed(fan, mods(V), sel)) { V.toast(G.t('fan.fm.noTreat')); return; }
      G.Sfx && G.Sfx.play('minor'); V.dirty(); G.FanView.autoMark('kit');
    };
    return [
      h('div.fan-fmlist', null, ...FD.FAMILIARS.map(x => {
        const l = Fan.familiarLv(fan, x.id);
        return h('button.fan-fmpick' + (x.id === sel ? '.on' : '') + (l ? '' : '.dim'), { onclick: () => { S.sel = x.id; V.dirty(); } },
          V.famCv(x.id, 52), h('span.nm', null, G.t('fan.fm.' + x.id)),
          h('span.lv', null, l ? 'Lv' + l : G.t('fan.fm.notOwned')),
          s.active === x.id ? h('span.act', null, G.t('fan.fm.active')) : null);
      })),
      h('div.fan-card.fan-fmdetail', null,
        h('div.fan-row', null,
          h('div.fan-fmstage' + (has ? '' : '.dim'), null, V.famCv(sel, 108)),
          h('div.grow', null,
            h('b.nm', null, G.t('fan.fm.' + sel)),
            h('div.fan-sub', null, has ? 'Lv ' + lv + ' / ' + Fan.FAMILIAR.maxLv : G.t('fan.fm.notOwned')),
            has ? h('div.fan-prog', null, h('i', { style: { width: (100 * lv / Fan.FAMILIAR.maxLv) + '%' } })) : null,
            s.active === sel ? h('span.fan-cmscope.team', null, G.t('fan.fm.active')) : null)),
        h('div.fan-fmfx', null, h('b', null, G.t('fan.fm.buff')), V.effText(buffAt(d, Math.max(1, lv)))),
        h('div.fan-fmfx', null, h('b', null, G.t('fan.fm.skill')), skillText(d, Math.max(1, lv))),
        h('div.fan-sub', null, G.t('fan.fm.skillD')),
        has ? h('div.fan-btns', null,
          s.active === sel ? h('button.fan-btn.b', { onclick: () => { Fan.familiarSet(fan, null); V.dirty(); } }, G.t('fan.fm.rest'))
            : h('button.fan-btn.y', { onclick: () => { Fan.familiarSet(fan, sel); V.toast(G.t('fan.fm.set', { name: G.t('fan.fm.' + sel) })); V.dirty(); } }, G.t('fan.fm.take')),
          lv < Fan.FAMILIAR.maxLv ? h('button.fan-btn.g', { disabled: (fan.cur.treat || 0) < cost, onclick: feed }, G.t('fan.fm.feed'), V.cost(fan, 'treat', cost), G.FanModFx ? G.FanModFx.was(V, Fan.familiarCost(lv, G.Fan.NO_MODS), cost) : null)
            : h('span.fan-sub', null, G.t('fan.fm.max')))
          : h('div.fan-sub.fan-cmhint', null, G.t('fan.fm.eggHint'))),
    ];
  };

  A.register('familiar', FV);
})();
