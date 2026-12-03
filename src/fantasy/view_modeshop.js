'use strict';
// 모드 상점 화면: 세 탭(탐사 · 사냥 · 결투) · 칸(그림 · 이름 · 가격 · 이번 주 남은 수) · 월요일 초기화까지 남은 시간.
// 규칙은 modeshop.js(MODE_SHOP · modeShopList · modeShopBuy). 모드 화폐는 자기 상점에서만 쓴다(다이아로 바뀌지 않는다).
// 모험 카드(arg 없음 → 열린 첫 탭)와 각 모드 화면 머리의 상점 버튼(arg = 모드, 뒤로 가면 그 모드 화면)이 연다.
G.FanModeShopView = G.FanModeShopView || {};
(() => {
  const MV = G.FanModeShopView, h = G.h, A = G.FanAdv, Fan = G.Fan, FD = G.FD;
  const MODES = ['delve', 'hunt', 'duel'];
  const S = { tab: 'delve' };

  MV.mount = (V, host) => {
    S.head = h('div');
    S.body = h('div.fan-scroll.fan-shbody.fan-msbody');
    host.append(S.head, S.body);
  };
  MV.enter = (V, arg) => {
    const fan = V.world.fan;
    S.tab = MODES.includes(arg) ? arg : MODES.find(m => fan.unlocked[m]) || 'delve';
  };
  MV.info = fan => G.t('fan.ms.open', { n: MODES.filter(m => fan.unlocked[m]).length });

  // 다음 월요일 0시(weekKey와 같은 지역 시각)
  const nextWeek = now => { const d = new Date(now), back = (d.getDay() + 6) % 7; return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back + 7).getTime(); };
  const itemArt = (V, it) => {
    if (it.give.charm) return V.itemCv('charm_bag', 40);
    if (it.give.egg) return V.itemCv('egg', 40);
    if (it.give.gear) return V.icon('weapon', 'big');
    const k = Object.keys(it.give)[0];
    return /^ess[123]$/.test(k) ? V.itemCv(k, 40) : V.icon(V.CUR_ICON[k], 'big');
  };
  const itemName = it => G.t('fan.ms.item.' + it.id);

  MV.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow(), cur = Fan.MODE_SHOP[S.tab].cur;
    V.rebuild(S.head, JSON.stringify([G.lang, S.tab, Math.floor(fan.cur[cur] || 0)]), () => A.head(V, G.t('fan.ms.title'),
      h('span.fan-cost', { title: G.t('fan.cur.' + cur) }, V.icon(V.CUR_ICON[cur]), V.fmt(fan.cur[cur] || 0))));
    const list = Fan.modeShopList(fan, S.tab, now);
    const sig = JSON.stringify([G.lang, S.tab, fan.unlocked, list, Math.floor(fan.cur[cur] || 0), A.hm((nextWeek(now) - now) / 1000)]);
    V.rebuild(S.body, sig, () => body(V, fan, list, now));
  };

  const buy = (V, fan, it) => {
    if (!it.avail) { V.toast(G.t('fan.ms.egg')); return; }
    if (it.left <= 0) { V.toast(G.t('fan.ms.soldOut')); return; }
    if ((fan.cur[it.cur] || 0) < it.price) { V.toast(G.t('fan.ms.short', { cur: G.t('fan.cur.' + it.cur) })); return; }
    const owned = Object.keys((fan.familiar && fan.familiar.own) || {}), inv = fan.charms ? fan.charms.inv.length : 0;
    if (!Fan.modeShopBuy(fan, S.tab, it.id, G.FanView.gnow())) { V.toast(G.t('fan.ms.locked')); return; }
    G.FanView.autoMark('modeShop');
    G.Sfx && G.Sfx.play('coin');
    // 무엇이 나왔는지 알려 준다(알 · 부적은 굴림)
    if (it.give.egg) {
      const got = Object.keys(fan.familiar.own).find(id => !owned.includes(id));
      V.toast(G.t('fan.ms.gotFam', { name: G.t('fan.fm.' + got) }), 'unlock');
    } else if (it.give.charm) {
      const c = fan.charms && fan.charms.inv.length > inv ? fan.charms.inv[fan.charms.inv.length - 1] : null;
      V.toast(c ? G.t('fan.ms.gotCharm', { name: G.t('fan.cm.' + c.id) }) : G.t('fan.ms.charmFull', { n: Fan.CHARM.bagFullCoin }));
    } else V.toast(G.t('fan.ms.bought', { name: itemName(it) }));
    V.dirty();
  };

  const body = (V, fan, list, now) => {
    const open = !!fan.unlocked[S.tab];
    return [
      h('div.fan-seg', null, ...MODES.map(m => h('button' + (S.tab === m ? '.on' : ''), { onclick: () => { S.tab = m; V.dirty(); } },
        fan.unlocked[m] ? null : V.icon('lock'), G.t('fan.ms.' + m)))),
      ...(!open ? [h('div.fan-card.center', null, V.icon('lock', 'big'), h('b', null, G.t('fan.ms.locked')), h('div.fan-sub', null, V.lockMsg(S.tab)))] : [
        h('div.fan-card.fan-shtop', null, h('div.fan-row', null,
          h('div.fan-shkeeper.ms', null, V.icon('stall', 'big')),
          h('div.grow', null, h('b', null, G.t('fan.ms.hello.' + S.tab)),
            h('div.fan-sub', null, V.icon('clock'), ' ', G.t('fan.ms.reset', { t: A.hm((nextWeek(now) - now) / 1000) }))))),
        h('div.fan-shgrid', null, ...list.map(it => {
          const out = it.left <= 0 || !it.avail, n = Object.values(it.give)[0];
          return h('button.fan-shslot.fan-msslot' + (out ? '.sold' : ''), { onclick: () => buy(V, fan, it) },
            h('div.art', null, itemArt(V, it), n > 1 ? h('span.n', null, '×' + V.fmt(n)) : null),
            h('span.nm', null, itemName(it)),
            h('span.left', null, !it.avail ? G.t('fan.ms.egg') : it.left > 0 ? G.t('fan.ms.left', { n: it.left }) : G.t('fan.ms.soldOut')),
            out ? h('span.fan-shsold', null, G.t('fan.ms.soldOut')) : V.cost(fan, it.cur, it.price));
        })),
        h('div.fan-sub.hint', null, G.t('fan.ms.hint')),
      ]),
    ];
  };

  A.register('modeShop', MV);
})();
