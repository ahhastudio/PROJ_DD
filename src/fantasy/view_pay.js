'use strict';
// 결제 우회 연출(2026-12-04 설계서) — 구매 팝업에 ModPal이 「끼어든다」: 글리치 · 번쩍임 · ModPal 초록 파동 → 가격이 ₩0으로 굴러 내려가고(취소선 · 도장)
//   버튼이 「₩0 구매」로. 누르면 「결제 완료 ₩0」 영수증 + 상품을 실제로 준다(규칙은 pay.js Fan.purchase).
//   움직임 줄이기(OS) · 화면 효과 끄기(설정)면 효과 없이 숫자만 바뀐다. 꺼져 있거나 깨졌으면 예전 농담 오류(view_shop.js SV.failModal).
G.FanPayView = G.FanPayView || {};
(() => {
  const PV = G.FanPayView, h = G.h;
  PV.mods = V => G.Clock.fanMods(V.world, Date.now());
  PV.on = V => G.Fan.payOn(PV.mods(V));
  PV.calm = () => (G.Desktop && G.Desktop.fxOff && G.Desktop.fxOff()) || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  // 시간표(ms): 팝업이 뜬 뒤 끼어들기 → 숫자 굴리기 → 도장 · 버튼
  PV.T = { hack: 380, roll: 640, rollMs: 1100, stamp: 1850 };
  const money = (krw, usd) => G.FanShopView.money(krw, usd);
  const ease = t => 1 - Math.pow(1 - t, 3);

  // showOffer가 만든 상자에 우회 상태를 입힌다. el = { box, pr, now, was, off, buy } · o = 상품
  PV.arm = (V, el, o) => {
    const final = () => {
      el.was.textContent = money(o.krw, o.usd);   // 취소선은 원래 낼 돈(₩4,900)
      el.box.classList.add('pb-on');
      el.now.textContent = money(0, 0);
      el.off.textContent = '-100%';
      el.buy.className = 'fan-btn wide buy pb-buy';
      el.buy.textContent = G.t('fan.pay.buy', { p: money(0, 0) });   // 누르기는 showOffer의 buyNow 그대로(지금 우회가 켜져 있나 다시 본다)
      el.box.querySelector('.pb-stamp').hidden = false;
    };
    // 끼어들기 딱지 · 도장 · 파동 자리(처음엔 숨김)
    el.box.append(h('div.pb-tag', null, h('i', null, '▶'), h('b', null, 'ModPal'), h('span', null, G.t('fan.pay.inject'))),
      h('div.pb-stamp', { hidden: true }, h('b', null, money(0, 0)), h('small', null, G.t('fan.pay.stamp'))));
    el.pr.classList.add('pb-pr');
    if (PV.calm()) { el.box.classList.add('pb-calm'); final(); return () => {}; }
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    at(PV.T.hack, () => {
      el.box.classList.add('pb-hack');
      // 번쩍임 · 파동은 글리치(색 비틀기) 바깥 — 팝업 틀에 붙여 ModPal 초록 그대로
      const host = el.box.parentElement || el.box, fx = [h('div.pb-flash'), h('div.pb-ring'), h('div.pb-ring.r2')];
      host.append(...fx);
      at(1400, () => fx.forEach(e => e.remove()));
      if (G.Sfx) G.Sfx.play('glitch');
    });
    at(PV.T.roll, () => {
      el.pr.classList.add('pb-rolling');
      el.was.textContent = money(o.krw, o.usd);
      const from = G.lang === 'ko' ? o.krw : o.usd, t0 = performance.now();
      const step = () => {
        if (!el.box.isConnected) return;
        const k = Math.min(1, (performance.now() - t0) / PV.T.rollMs), v = from * (1 - ease(k));
        el.now.textContent = G.lang === 'ko' ? money(Math.round(v / 100) * 100, 0) : money(0, Math.max(0, v));
        if (k < 1) requestAnimationFrame(step); else { el.now.textContent = money(0, 0); el.pr.classList.remove('pb-rolling'); el.pr.classList.add('pb-zero'); }
      };
      requestAnimationFrame(step);
    });
    at(PV.T.stamp, () => { el.box.classList.remove('pb-hack'); final(); if (G.Sfx) G.Sfx.play('unlock'); });
    return () => timers.forEach(clearTimeout);
  };

  // ── 영수증 ──
  const line = (k, v) => h('div.pb-rl', null, h('span', null, G.t(k)), h('b', null, v));
  PV.receipt = (V, id, r) => {
    const o = G.Fan.OFFERS.find(x => x.id === id), g = r.give;
    const code = 'MP-' + String(100000 + ((V.world.fan.vip.paidN | 0) * 48271) % 900000);
    const got = [];
    for (const k in g.cur) got.push(h('div.pb-got', null, V.icon(V.CUR_ICON[k] || 'chest'), h('span', null, G.t('fan.cur.' + k)), h('b', null, '+' + V.fmt(g.cur[k]))));
    if (g.hero) got.push(h('div.pb-got', null, V.icon('heroes'), h('span', null, g.hero.n > 1 ? G.t('fan.pay.heroCopy', { name: V.heroName(g.hero.id), n: g.hero.n }) : G.t('fan.pay.hero', { name: V.heroName(g.hero.id) })), h('b', null, '★')));
    if (g.premium) got.push(h('div.pb-got', null, V.icon('book'), h('span', null, G.t('fan.pay.premium')), h('b', null, '✓')));
    if (g.vipExp) got.push(h('div.pb-got', null, V.icon('vip'), h('span', null, G.t('fan.pay.vipExp', { n: g.vipExp })), h('b', null, 'VIP')));
    const close = V.modal(h('div.pb-rc', null,
      h('div.pb-rh', null, h('span.ok', null, '✓'), h('b', null, G.t('fan.pay.done')), h('em', null, money(0, 0))),
      h('div.pb-rbody', null,
        line('fan.pay.item', G.t('fan.offer.' + id)),
        h('div.pb-rl', null, h('span', null, G.t('fan.pay.paid')), h('b', null, h('s', null, money(o.krw, o.usd)), ' ', h('i.z', null, money(0, 0)))),
        line('fan.pay.method', G.t('fan.pay.methodV')),
        h('div.pb-rl.sm', null, h('span', null, G.t('fan.pay.auth', { code })))),
      h('div.pb-cut'),
      h('div.pb-gots', null, ...got),
      h('p.pb-thx', null, G.t('fan.pay.thanks')),
      h('button.fan-btn.wide.pb-buy', { onclick: () => close() }, G.t('fan.pay.take'))), { cls: 'pb-receipt' });
    if (G.Sfx) G.Sfx.play('coin');
    return close;
  };

  // 구매 시도(₩0 버튼 · 꺼짐이면 농담 오류). closeOffer = 팝업 닫기(없으면 null)
  PV.buy = (V, id, closeOffer) => {
    const fan = V.world.fan, r = G.Fan.purchase(fan, id, PV.mods(V), G.FanView.gnow());
    G.Desktop.save();
    if (r.ok) { if (closeOffer) closeOffer(); PV.receipt(V, id, r); V.dirty(); return r; }
    if (r.have) { V.toast(G.t(r.err)); return r; }
    if (closeOffer) closeOffer();
    G.FanShopView.failModal(V, r);
    return r;
  };
})();
