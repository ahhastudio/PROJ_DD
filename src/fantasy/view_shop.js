'use strict';
// 잡화 상점(8칸 · 교체까지 남은 시간 · 새로 고침) · VIP 화면(등급표 · 「충전」→ 가짜 오류) · 가짜 결제 팝업(가짜 상품 카드).
// 규칙은 shop.js(shopList · shopBuy · shopReroll …) · vip.js(VIP · vipLevel · OFFERS · offerTrigger · offerMute · fakePurchase).
// 진짜 결제는 없다: 「구매」는 늘 우스운 오류로 끝난다.
G.FanShopView = G.FanShopView || {};
G.FanVipView = G.FanVipView || {};
(() => {
  const SV = G.FanShopView, VV = G.FanVipView, h = G.h, A = G.FanAdv;
  const KIND_ICON = { flyer: 'flyer', dust: 'dust', stone: 'stone', gold: 'gold', badge: 'badge' };
  const KIND_COLOR = { flyer: '#ffcf8a', dust: '#d9b8ff', stone: '#c8d6e6', gold: '#ffe79a', badge: '#ffb3a6', gear: '#bfe3ff' };

  // 가짜 돈 표기: 한국어는 원, 나머지는 달러
  const money = (krw, usd) => (G.lang === 'ko' ? '₩' + krw.toLocaleString('en-US') : '$' + usd.toFixed(2));
  SV.money = money;

  // ───────── 상점 ─────────
  SV.mount = (V, host) => {
    SV.head = h('div');
    SV.body = h('div.fan-scroll.fan-shbody');
    host.append(SV.head, SV.body);
  };

  SV.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow();
    const list = G.Fan.shopList(fan, now), cost = G.Fan.shopRerollCost(fan, now);
    const left = A.hm((G.Fan.shopNextAt(now) - now) / 1000);
    V.rebuild(SV.head, JSON.stringify([G.lang]), () => A.head(V, G.t('fan.shop.title')));
    const sig = JSON.stringify([G.lang, list.map(o => [o.id, o.bought, o.gear && o.gear.q]), fan.shop.win, fan.shop.rerolls, cost, left,
      Object.values(list).map(o => Object.keys(o.price).map(c => fan.cur[c] >= o.price[c]))]);
    V.rebuild(SV.body, sig, () => shopBody(V, fan, list, cost, left));
  };

  const itemName = o => (o.gear ? G.FanView.gearName(o.gear) : G.t('fan.shop.' + o.kind));
  const priceEl = (V, fan, o) => { const c = Object.keys(o.price)[0]; return V.cost(fan, c, o.price[c]); };
  const art = (V, o) => (o.gear ? V.gearEl(o.gear) : h('div.fan-sharticon', null, V.icon(KIND_ICON[o.kind], 'big')));

  const shopBody = (V, fan, list, cost, left) => [
    h('div.fan-card.fan-shtop', null, h('div.fan-row', null,
      h('div.fan-shkeeper', null, V.icon('shop', 'big')),
      h('div.grow', null, h('b', null, G.t('fan.shop.hello')), h('div.fan-sub', null, V.icon('clock'), ' ', G.t('fan.shop.next', { t: left }))),
      h('button.fan-btn.b.sm', { disabled: fan.cur.dia < cost, onclick: () => {
        const r = G.Fan.shopReroll(fan, G.FanView.gnow());
        if (!r) { V.toast(G.t('fan.ui.noDia')); return; }
        G.Sfx && G.Sfx.play('minor');
        V.toast(G.t('fan.shop.refreshed')); V.dirty();
      } }, G.t('fan.qb.refresh'), cost ? V.cost(fan, 'dia', cost) : h('span.fan-cost', null, G.t('fan.ui.free'))))),
    h('div.fan-shgrid', null, ...list.map(o => h('button.fan-shslot' + (o.bought ? '.sold' : ''), {
      style: { '--kc': KIND_COLOR[o.kind] || '#eee' }, onclick: () => (o.bought ? V.toast(G.t('fan.shop.soldT')) : confirmBuy(V, fan, o)),
    }, h('div.art', null, art(V, o), o.give ? h('span.n', null, '×' + V.fmt(Object.values(o.give)[0])) : null),
    h('span.nm', null, itemName(o)),
    o.bought ? h('span.fan-shsold', null, G.t('fan.shop.sold')) : priceEl(V, fan, o)))),
    h('div.fan-sub.hint', null, G.t('fan.shop.hint')),
  ];

  const confirmBuy = (V, fan, o) => {
    const go = () => {
      const r = G.Fan.shopBuy(fan, o.slot, G.FanView.gnow());
      if (!r) { V.toast(G.t(o.price.dia ? 'fan.ui.noDia' : 'fan.shop.noGold')); return; }
      close();
      G.Sfx && G.Sfx.play('coin');
      V.toast(G.t('fan.shop.bought', { name: itemName(o) }));
      V.dirty();
    };
    const close = V.modal(h('div.fan-shbuy', null,
      h('div.fan-mh', null, h('b', null, G.t('fan.shop.buyQ'))),
      h('div.fan-row', null, h('div.art', { style: { '--kc': KIND_COLOR[o.kind] || '#eee' } }, art(V, o)),
        h('div.grow', null, h('b', null, itemName(o)), o.give ? h('div', null, '×' + V.fmt(Object.values(o.give)[0])) : null,
          o.gear ? h('div.fan-sub', null, V.statLine(G.Fan.itemStats(o.gear, null))) : h('div.fan-sub', null, G.t('fan.shop.d.' + o.kind)))),
      h('div.fan-btns', null, h('button.fan-btn.b', { onclick: () => close() }, G.t('fan.ui.cancel')),
        h('button.fan-btn.y', { onclick: go }, G.t('fan.shop.buy'), priceEl(V, fan, o)))));
  };
  A.register('shop', SV);

  // ───────── 가짜 결제 오류 ─────────
  // 결제 우회(view_pay.js · pay.js)가 켜져 있으면 VIP 충전 · 수첩 프리미엄은 결제 팝업(₩0 연출)을 띄운다. 아니면 농담 오류
  SV.fail = (V, offerId) => {
    if (G.FanPayView && G.FanPayView.on(V) && (offerId === 'topup' || offerId === 'journal')) { SV.showOffer(V, offerId); return; }
    SV.failModal(V, G.Fan.fakePurchase(V.world.fan, offerId));
  };
  // 결제 우회로 이끄는 한 줄: 없으면 개발 도구로 · 꺼졌으면 ModPal에서 켜기 · 패치로 깨졌으면 브라우저 요청 글에서 고치기
  const payHint = V => {
    const mp = V.world.mp2;
    if (!mp || !mp.owned || !G.MP) return null;
    if (G.Flow && !G.Flow.pc(V.world)) return null;   // 첫 실행 흐름: PC로 넘어가기 전엔 PC 안내 없음(창을 닫으면 책상으로)
    const k = !mp.owned.payBypass ? 'fan.pay.hintDev' : G.MP.isBroken(mp, 'payBypass') ? 'fan.pay.hintBroken' : 'fan.pay.hintOn';
    const web = k === 'fan.pay.hintBroken' && G.WebView && G.WM && G.WM.apps && G.WM.apps.browser;
    const go = () => (web ? G.WebView.focus('payBypass') : G.WM.openApp(k === 'fan.pay.hintOn' ? 'modpal' : 'devtools'));
    return h('div.fan-payhint', null, h('i', null, '◆'), h('span', null, G.t(k)),
      G.WM && G.WM.openApp ? h('button', { onclick: go }, (k === 'fan.pay.hintOn' ? G.t('app.modpal') : web ? G.t('web.open') : G.t('fan.pay.goDev')) + ' →') : null);
  };
  SV.failModal = (V, r) => {
    G.Desktop.save();
    G.Sfx && G.Sfx.play('break_fail');
    const code = 'E-' + String(1000 + (V.world.fan.vip.fakeN * 7919) % 9000);
    const close = V.modal(h('div.fan-payerr', null,
      h('div.ic', null, '!'),
      h('b', null, G.t('fan.pay.fail')),
      h('p', null, G.t(r.err)),
      h('div.fan-sub', null, G.t('fan.pay.code', { code })),
      payHint(V),
      h('button.fan-btn.y.wide', { onclick: () => close() }, G.t('fan.pay.ok'))), { cls: 'err' });
  };

  // ───────── 가짜 결제 팝업 ─────────
  // ev = 'lose' | 'chapter' | 'awakenShort'. 창이 안 보이거나 이미 떠 있으면 건너뛴다(빈도 · 끄기는 offerTrigger가 지킨다)
  //   결제 우회 첫 만남: 아직 한 번도 결제를 못 해 봤으면(fakeN 0) 가려져서 못 띄운 팝업을 몇 초 뒤 다시 시도한다(첫 실패는 꼭 본다)
  SV.offer = (V, ev, tries = 0) => {
    const fan = V.world.fan;
    if (!V.shown() || V.root.querySelector('.fan-ov') || G.Fan.offerBlocked(fan)) {
      const first = !(fan.vip && fan.vip.fakeN > 0) && !(V.world.mp2 && V.world.mp2.owned && V.world.mp2.owned.payBypass);
      if (first && tries < 40) setTimeout(() => SV.offer(V, ev, tries + 1), 3000);
      return;
    }
    const id = G.Fan.offerTrigger(fan, ev, G.FanView.gnow());
    G.Desktop.save();
    if (!id) return;
    SV.showOffer(V, id);
  };
  // 상품 그림: 재화 아이콘 더미(상품마다 다르게)
  const OFFER_ART = { growth: ['up', 'dia', 'xp'], monthly: ['checkin', 'dia', 'gold'], firstx2: ['dia', 'dia', 'star'], chapterPack: ['map', 'flyer', 'chest'],
    limitedHero: ['heroes', 'crown', 'flyer'], dustBag: ['dust', 'dust', 'bag'], journal: ['book', 'medal', 'star'], topup: ['dia', 'vip', 'dia'] };
  SV.showOffer = (V, id) => {
    const fan = V.world.fan, o = G.Fan.OFFERS.find(x => x.id === id), was = G.Fan.offerWas(id);
    if (!o) return;
    let left = 59 * 60 + 59;
    const clock = h('b.cd', null, V.dur(left));
    const t = setInterval(() => { left = left > 0 ? left - 1 : 59 * 60 + 59; clock.textContent = V.dur(left); }, 1000);
    const icons = OFFER_ART[id] || ['dia'];
    const PV = G.FanPayView, on = !!(PV && PV.on(V));
    // 버튼: 지금 우회가 켜져 있으면 ₩0 결제(받은 상품이면 알림), 아니면 농담 오류
    const buyNow = () => { if (PV && PV.on(V)) PV.buy(V, id, close); else { close(); SV.fail(V, id); } };
    const el = {};
    el.off = h('span.off', null, '-' + o.off + '%');
    el.was = h('s', null, money(was.krw, was.usd));
    el.now = h('b', null, money(o.krw, o.usd));
    el.pr = h('div.pr', null, el.was, el.now);
    el.buy = h('button.fan-btn.r.wide.buy', { onclick: buyNow }, G.t('fan.pay.buy', { p: money(o.krw, o.usd) }));
    el.box = h('div.fan-offer', null,
      h('div.rib', null, G.t('fan.pay.limited')),
      h('button.x', { title: G.t('fan.pay.close'), onclick: () => close() }, '✕'),
      h('div.art', null, h('div.rays'), ...icons.map((ic, i) => h('span.oi.i' + i, null, V.icon(ic, 'big'))), el.off),
      h('div.nm', null, G.t('fan.offer.' + id)),
      h('div.ds', null, G.t('fan.offer.d.' + id)),
      el.pr,
      h('div.tm', null, V.icon('clock'), G.t('fan.pay.only'), clock),
      el.buy,
      o.on.length ? h('div.mute', null,
        h('button', { onclick: () => { G.Fan.offerMute(fan, id); G.Desktop.save(); close(); V.toast(G.t('fan.pay.mutedOne')); } }, G.t('fan.pay.muteOne')),
        h('button', { onclick: () => { G.Fan.offerMute(fan, null); G.Desktop.save(); close(); V.toast(G.t('fan.pay.mutedAll')); } }, G.t('fan.pay.muteAll'))) : null);
    let stop = () => {}, armed = on, watch = null;
    const close = V.modal(el.box, { cls: 'offer', onClose: () => { clearInterval(t); clearInterval(watch); stop(); } });
    if (on) stop = PV.arm(V, el, o);
    // 열어 둔 팝업: 결제 우회가 배포돼 켜지면 그 자리에서 ₩0 연출(핸드폰이 보일 때 — 모니터만 보고 있으면 돌아올 때까지 기다린다)
    if (!on && PV) watch = setInterval(() => {
      if (armed || !el.box.isConnected) { clearInterval(watch); return; }
      if (PV.on(V) && !(G.Desk && G.Desk.on && G.Desk.mode === 'monitor')) { armed = true; clearInterval(watch); stop = PV.arm(V, el, o); }
    }, 1000);
    // 첫 실행 흐름(G.Flow): 핸드폰 단계에서 구매 팝업이 처음 뜨면 바로 카메라가 책상으로(누를 필요 없음 · 대사 없음).
    //   팝업은 핸드폰에 그대로 열어 둔다 — 결제 우회를 배포하면 이 팝업이 ₩0으로 바뀐다
    if (G.Flow && G.Flow.onOffer(V.world)) { G.Desktop.save(); if (G.Desk && G.Desk.on && G.Desk.wake) setTimeout(() => G.Desk.wake(), 1100); }
  };

  // ───────── VIP ─────────
  VV.enter = V => G.Fan.act(V.world.fan, 'vipView', 1, G.FanView.gnow());   // 분석 사건(읽기 전용)
  VV.mount = (V, host) => {
    VV.head = h('div');
    VV.body = h('div.fan-scroll.fan-vipbody');
    host.append(VV.head, VV.body);
  };
  VV.render = (V, w) => {
    const fan = w.fan, md = G.Clock.fanMods(V.world, Date.now()), lv = G.Fan.vipLevel(fan, md);
    const show = { whale: G.Fan.whaleOn(md), edited: G.Fan.vipEdited(fan, md) };
    V.rebuild(VV.head, JSON.stringify([G.lang]), () => A.head(V, G.t('fan.adv.vip')));
    V.rebuild(VV.body, JSON.stringify([G.lang, lv, fan.vip.exp, fan.vip.mute, show]), () => vipBody(V, fan, lv, show));
  };
  const perkList = p => [
    p.supplyH ? G.t('fan.vip.p.supply', { n: p.supplyH }) : null,
    p.rushExtra ? G.t('fan.vip.p.rush', { n: p.rushExtra }) : null,
    p.speed3 ? G.t('fan.vip.p.speed') : null,
  ].filter(Boolean);
  const vipBody = (V, fan, lv, show = {}) => {
    const T = G.Fan.VIP, next = T[lv + 1], exp = fan.vip.exp || 0;
    return [
      h('div.fan-vipcard' + (show.whale ? '.whale' : ''), null,
        h('div.lv', null, h('small', null, 'VIP'), h('b', null, String(lv))),
        h('div.grow', null, h('b', null, G.t(T[lv].title)),
          next ? h('div.fan-prog', null, h('i', { style: { width: Math.min(100, 100 * exp / next.exp) + '%' } }), h('em', null, exp + ' / ' + next.exp)) : null,
          h('div.sm', null, next ? G.t('fan.vip.next', { n: Math.max(0, next.exp - exp), lv: lv + 1 }) : G.t('fan.vip.max')),
          show.edited ? h('div.sm.fan-vipedit', null, G.t('fan.vip.edited')) : null)),
      h('button.fan-btn.y.wide.fan-viptop', { onclick: () => SV.fail(V, 'topup') }, V.icon('dia'), G.t('fan.vip.topup')),
      h('div.fan-sub.hint', null, G.t('fan.vip.hint')),
      fan.vip.mute ? h('div.fan-sub.hint', null, G.t('fan.vip.muted')) : null,
      h('div.fan-viplist', null, ...T.slice(1).map((v, i) => {
        const n = i + 1, ps = perkList(v.perks), prev = perkList(T[n - 1].perks);
        return h('div.fan-viprow' + (n === lv ? '.cur' : n < lv ? '.got' : ''), null,
          h('span.vl', null, 'VIP', h('b', null, String(n))),
          h('div.vm', null, h('b', null, G.t(v.title)), h('span.fan-sub', null, G.t('fan.vip.need', { n: V.fmt(v.exp) })),
            h('ul', null, ...ps.map(p => h('li' + (prev.includes(p) ? '' : '.new'), null, p)))));
      })),
    ];
  };
  A.register('vip', VV);
})();
