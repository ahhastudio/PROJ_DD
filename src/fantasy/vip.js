'use strict';
// VIP 등급표 · 가짜 결제 소품. DOM 없음. 진짜 결제는 없다 — 가짜 재화 「충전 포인트」(fan.vip.exp)는 얻을 길이 없어 정석 등급은 늘 0.
// supply.js보다 먼저 읽는다(보급함 상한 · 긴급 보급 횟수가 호출 때 vipPerks를 읽는다).
// 상태: fan.vip = { exp, mute, offerMute:{id:true}, day, shown, fakeN }
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  // 0~15등급. exp = 가짜 충전 포인트 문턱. perks: supplyH(보급함 상한 +시간) · rushExtra(유료 긴급 보급 +회) · speed3(×3 배속)
  const EXP = [0, 6, 30, 98, 198, 328, 648, 1000, 1600, 2500, 4000, 6000, 10000, 16000, 30000, 60000];
  const SUPPLY_H = [0, 2, 2, 4, 4, 6, 6, 8, 8, 10, 10, 12, 12, 12, 12, 12];
  const RUSH_X = [0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3];
  Fan.VIP = EXP.map((exp, i) => ({ exp, title: 'fan.vip.title.' + i, perks: { supplyH: SUPPLY_H[i], rushExtra: RUSH_X[i], speed3: i >= 4 } }));
  FD.addTextKeys(Fan.VIP.map(v => v.title));

  Fan.newVip = () => ({ exp: 0, mute: false, offerMute: {}, day: '', shown: 0, fakeN: 0 });
  const ensure = fan => { if (!fan.vip || typeof fan.vip !== 'object') fan.vip = Fan.newVip(); return fan.vip; };

  // ModPal vipEdit: 표시 · 효과 등급만 바꾼다(fan.vip.exp는 손대지 않는다)
  Fan.vipLevel = (fan, mods) => {
    if (mods && mods.flag && mods.flag('vipEdit')) {
      const v = Math.round(mods.mul('vipEditLv'));
      return Number.isFinite(v) ? Math.max(0, Math.min(Fan.VIP.length - 1, v)) : 0;
    }
    const e = ensure(fan).exp;
    let lv = 0;
    for (let i = 0; i < Fan.VIP.length; i++) if (Number.isFinite(e) && e >= Fan.VIP[i].exp) lv = i;
    return lv;
  };
  // ModPal whale(큰손 띠): 화면 연출만. 규칙 · 재화는 그대로
  Fan.whaleOn = mods => !!(mods && mods.flag && mods.flag('whale'));
  // vipEdit가 등급을 바꿨는지(화면 표시용 — 정석 등급과 다를 때만 true)
  Fan.vipEdited = (fan, mods) => !!(mods && mods.flag && mods.flag('vipEdit')) && Fan.vipLevel(fan, mods) !== Fan.vipLevel(fan);
  Fan.vipPerks = (fan, mods) => Fan.VIP[Fan.vipLevel(fan, mods)].perks;

  // 배속: 1 · 2, 3은 VIP 혜택이 있을 때만(없으면 2)
  Fan.speedMul = (fan, mods) => {
    const s = fan.auto && fan.auto.speed;
    if (s === 3) return Fan.vipPerks(fan, mods).speed3 ? 3 : 2;   // 혜택 없이 3이면 2로
    return s === 2 ? 2 : 1;
  };
  // 배속 버튼을 한 번 누른 뒤 auto.speed 값: 1 → 2 → (VIP 혜택이 있으면 3) → 1
  Fan.nextSpeed = (fan, mods) => {
    const nx = Fan.speedMul(fan, mods) % 3 + 1;
    return nx === 3 && !Fan.vipPerks(fan, mods).speed3 ? 1 : nx;
  };

  // ── 가짜 상품 ── 가격은 가짜 원화 · 달러
  Fan.OFFERS = [
    { id: 'growth', krw: 9900, usd: 7.99, off: 80, on: ['chapter', 'awakenShort'] },
    { id: 'monthly', krw: 4900, usd: 3.99, off: 75, on: ['lose', 'chapter'] },
    { id: 'firstx2', krw: 1200, usd: 0.99, off: 90, on: ['lose', 'awakenShort', 'chapter'] },
    { id: 'chapterPack', krw: 14900, usd: 11.99, off: 70, on: ['chapter'] },
    { id: 'limitedHero', krw: 29900, usd: 24.99, off: 85, on: ['lose', 'awakenShort'] },
    { id: 'dustBag', krw: 3300, usd: 2.99, off: 60, on: ['awakenShort'] },
    { id: 'journal', krw: 9900, usd: 7.99, off: 50, on: [] },   // 수첩 프리미엄 줄: 수첩 화면에서만 보인다(사건으로는 안 뜬다)
    { id: 'topup', krw: 49000, usd: 39.99, off: 50, on: [] },   // VIP 충전: 결제 우회(pay.js)가 켜져 있을 때 VIP 화면 「충전하기」가 띄운다
  ];
  // 가짜 「원래 가격」(off % 할인 전): 원화는 ×900원 꼴, 달러는 .99 꼴로 올려 그럴듯하게
  Fan.offerWas = id => {
    const o = Fan.OFFERS.find(x => x.id === id);
    if (!o) return null;
    const k = 1 / (1 - o.off / 100);
    return { krw: Math.ceil((o.krw * k + 100) / 1000) * 1000 - 100, usd: Math.round((Math.ceil(o.usd * k) - 0.01) * 100) / 100 };
  };
  // 시계 사건 → 상품 사건: 앞에서 져서 물러남(fanFallback) → 'lose', 장의 마지막 스테이지 첫 클리어(fanClear) → 'chapter'
  Fan.offerEvent = e => {
    if (!e) return null;
    if (e.type === 'fanFallback') return 'lose';
    if (e.type === 'fanClear') {
      const L = FD.stageList(), i = FD.stageIndex(e.stage);
      if (i >= 0 && i + 1 < L.length && L[i + 1].ch !== L[i].ch) return 'chapter';
    }
    return null;
  };
  Fan.OFFER_DAILY_MAX = 3;
  FD.addTextKeys(Fan.OFFERS.map(o => 'fan.offer.' + o.id));
  FD.addTextKeys(Fan.OFFERS.map(o => 'fan.offer.d.' + o.id));

  // 첨탑 전투가 도는 중이면 결제 팝업을 띄우지 않는다(전투 화면을 가리지 않게) — 하루 횟수도 쓰지 않는다
  Fan.offerBlocked = fan => {
    const bt = Fan.spireLive ? Fan.spireLive(fan) : null;
    return !!(bt && !G.FB.over(bt));
  };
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
    if (Fan.payReopen) Fan.payReopen(fan, o.id);   // 결제 우회: 다시 뜬 상품은 다시 살 수 있다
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
    if (Fan.act) Fan.act(fan, 'fakePay', 1);
    return { ok: false, err: 'fan.offer.err.' + k };
  };
})();
