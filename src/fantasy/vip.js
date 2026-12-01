'use strict';
// VIP 등급표 · 가짜 결제 소품. DOM 없음. 진짜 결제는 없다 — 가짜 재화 「충전 포인트」(fan.vip.exp)는 얻을 길이 없어 정석 등급은 늘 0.
// supply.js보다 먼저 읽는다(보급함 상한 · 긴급 보급 횟수가 호출 때 vipPerks를 읽는다).
// 상태: fan.vip = { exp, mute, offerMute:{id:true}, day, shown, fakeN }
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  // 0~15등급. exp = 가짜 충전 포인트 문턱. perks: supplyH(보급함 상한 +시간) · rushExtra(유료 긴급 보급 +회) · speed3(×3 배속) · shopSlots(상점 칸 +, 표시만)
  const EXP = [0, 6, 30, 98, 198, 328, 648, 1000, 1600, 2500, 4000, 6000, 10000, 16000, 30000, 60000];
  const SUPPLY_H = [0, 2, 2, 4, 4, 6, 6, 8, 8, 10, 10, 12, 12, 12, 12, 12];
  const RUSH_X = [0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3];
  const SHOP_X = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2];
  Fan.VIP = EXP.map((exp, i) => ({ exp, title: 'fan.vip.title.' + i, perks: { supplyH: SUPPLY_H[i], rushExtra: RUSH_X[i], speed3: i >= 4, shopSlots: SHOP_X[i] } }));
  FD.addTextKeys(Fan.VIP.map(v => v.title));

  Fan.newVip = () => ({ exp: 0, mute: false, offerMute: {}, day: '', shown: 0, fakeN: 0 });
  const ensure = fan => { if (!fan.vip || typeof fan.vip !== 'object') fan.vip = Fan.newVip(); return fan.vip; };

  // mods는 트레이너가 붙을 자리(지금은 쓰지 않는다)
  Fan.vipLevel = (fan, mods) => {
    const e = ensure(fan).exp;
    let lv = 0;
    for (let i = 0; i < Fan.VIP.length; i++) if (Number.isFinite(e) && e >= Fan.VIP[i].exp) lv = i;
    return lv;
  };
  Fan.vipPerks = (fan, mods) => Fan.VIP[Fan.vipLevel(fan, mods)].perks;

  // 배속: 1 · 2, 3은 VIP 혜택이 있을 때만(없으면 1)
  Fan.speedMul = fan => {
    const s = fan.auto && fan.auto.speed;
    if (s === 2) return 2;
    if (s === 3 && Fan.vipPerks(fan).speed3) return 3;
    return 1;
  };

  // ── 가짜 상품 ── 가격은 가짜 원화 · 달러
  Fan.OFFERS = [
    { id: 'growth', krw: 9900, usd: 7.99, on: ['chapter', 'awakenShort'] },
    { id: 'monthly', krw: 4900, usd: 3.99, on: ['lose', 'chapter'] },
    { id: 'firstx2', krw: 1200, usd: 0.99, on: ['lose', 'awakenShort', 'chapter'] },
    { id: 'chapterPack', krw: 14900, usd: 11.99, on: ['chapter'] },
    { id: 'limitedHero', krw: 29900, usd: 24.99, on: ['lose', 'awakenShort'] },
    { id: 'dustBag', krw: 3300, usd: 2.99, on: ['awakenShort'] },
  ];
  Fan.OFFER_DAILY_MAX = 3;
  FD.addTextKeys(Fan.OFFERS.map(o => 'fan.offer.' + o.id));

  // 사건(lose · chapter · awakenShort)에서 띄울 상품 id. 하루 3번 · 전체/상품별 「다시 보지 않기」를 지킨다. 없으면 null
  Fan.offerTrigger = (fan, event, now) => {
    const v = ensure(fan), dk = Fan.dayKey(now);
    if (v.mute) return null;
    if (typeof v.day !== 'string' || dk > v.day) { v.day = dk; v.shown = 0; }
    if (v.shown >= Fan.OFFER_DAILY_MAX) return null;
    const pool = Fan.OFFERS.filter(o => o.on.includes(event) && !(v.offerMute && v.offerMute[o.id]));
    if (!pool.length) return null;
    const o = pool[(v.fakeN + v.shown) % pool.length];   // 정해진 순서로 돌려 같은 것만 뜨지 않게
    v.shown++;
    return o.id;
  };
  // id가 null이면 전체, 아니면 그 상품만 다시 보지 않기
  Fan.offerMute = (fan, id) => {
    const v = ensure(fan);
    if (id == null) v.mute = true; else { if (!v.offerMute || typeof v.offerMute !== 'object') v.offerMute = {}; v.offerMute[id] = true; }
  };

  // 가짜 결제: 늘 실패한다. 오류 문구만 돌린다(재화 · 등급은 건드리지 않는다)
  Fan.ERRS = ['module', 'region', 'maint', 'gods', 'coin', 'queue'];
  FD.addTextKeys(Fan.ERRS.map(k => 'fan.offer.err.' + k));
  Fan.fakePurchase = (fan, offerId) => {
    const v = ensure(fan);
    const k = Fan.ERRS[(v.fakeN | 0) % Fan.ERRS.length];
    v.fakeN = (v.fakeN | 0) + 1;
    return { ok: false, err: 'fan.offer.err.' + k };
  };
})();
