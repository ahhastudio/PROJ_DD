'use strict';
// 결제 우회(2026-12-04 설계서): ModPal 기능 payBypass가 켜져 있으면 방치 용사단의 가짜 결제가 ₩0으로 「성공」하고 상품 내용을 실제로 준다.
//   꺼져 있거나 패치로 깨졌으면(MP.mods가 flag를 주지 않는다) 예전처럼 Fan.fakePurchase의 농담 오류. 진짜 결제 · 네트워크는 없다. DOM 없음.
//   같은 상품은 다시 뜰 때까지 한 번만(fan.vip.paid[id] — offerTrigger가 그 상품을 다시 띄우면 지운다). 충전(topup)은 게임 날마다 한 번, 수첩은 한 번.
// 상태(늦게 만든다 — 새 세계 · fanbot 해시는 그대로): fan.vip.paid = { offerId: true | dayKey(topup) }, fan.vip.paidN
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  // 상품 내용 — 판타지 진행을 확 당기되 엔딩을 망치지 않는 크기(모집 1회 = 다이아 250 또는 전단 1장, 수첩 무료 줄 시즌 다이아 합 180)
  //   cur: 재화 · hero: 아직 없는 SSR 한 명(다 있으면 같은 영웅 2장) · premium: 수첩 프리미엄 줄 · vipExp: 충전 포인트(정석 VIP 등급이 오른다)
  Fan.PAY_GIVE = {
    growth:      { cur: { dia: 250, gold: 60000, xp: 40000 } },
    monthly:     { cur: { dia: 375, treat: 30 } },
    firstx2:     { cur: { dia: 500 } },
    chapterPack: { cur: { flyer: 5, stone: 200, gold: 100000 } },
    limitedHero: { hero: 1, cur: { flyer: 2 } },
    dustBag:     { cur: { dust: 300 } },
    journal:     { premium: true },
    topup:       { cur: { dia: 815 }, vipExp: 100 },
  };

  // 결제 우회가 지금 먹히나(켜짐 · 마스터 · 깨지지 않음 · 과열 정지 아님 = MP.mods가 flag를 준다)
  Fan.payOn = mods => !!(mods && typeof mods.flag === 'function' && mods.flag('payBypass'));
  // 화면 가격: 우회가 켜져 있으면 0(원래 가격은 줄을 긋는다). 알 수 없는 상품이면 null
  Fan.payPrice = (id, on) => {
    const o = Fan.OFFERS.find(x => x.id === id);
    if (!o) return null;
    return on ? { krw: 0, usd: 0 } : { krw: o.krw, usd: o.usd };
  };

  const vipOf = fan => { if (!fan.vip || typeof fan.vip !== 'object') fan.vip = Fan.newVip(); return fan.vip; };
  const paidOf = v => (v.paid && typeof v.paid === 'object' && !Array.isArray(v.paid) ? v.paid : (v.paid = {}));
  // 그 상품을 지금 받을 수 있나: null = 된다, 아니면 까닭 글 키
  Fan.payWhy = (fan, id, now) => {
    if (!Fan.PAY_GIVE[id]) return 'fan.pay.unknown';
    if (id === 'journal') return fan.journal && fan.journal.premium ? 'fan.pay.have' : null;
    const p = paidOf(vipOf(fan))[id];
    if (id === 'topup') return p === Fan.dayKey(now) ? 'fan.pay.today' : null;
    return p ? 'fan.pay.have' : null;
  };

  // 한정 영웅: 아직 없는 SSR 중 하나(받은 횟수로 돌린다). 다 있으면 null
  Fan.payHero = fan => {
    const L = FD.HEROES.filter(h => h.rarity === 'ssr' && !(fan.heroes && fan.heroes[h.id]));
    return L.length ? L[(vipOf(fan).paidN | 0) % L.length].id : null;
  };
  // 지급 미리 보기(영수증 줄) — 실제로 줄 것과 같다
  Fan.payGive = (fan, id) => {
    const g = Fan.PAY_GIVE[id];
    if (!g) return null;
    const out = { cur: Object.assign({}, g.cur || {}) };
    if (g.hero) {
      const hid = Fan.payHero(fan);
      if (hid) out.hero = { id: hid, n: 1 };
      else { const own = FD.HEROES.find(h => h.rarity === 'ssr'); out.hero = { id: own.id, n: 2 }; }   // 다 있으면 같은 영웅 2장
    }
    if (g.premium) out.premium = true;
    if (g.vipExp) out.vipExp = g.vipExp;
    return out;
  };

  // 구매: 우회가 켜져 있으면 내용을 주고 { ok:true, give, price:0 }, 이미 받았으면 { ok:false, err }, 꺼져 있으면 농담 오류(fakePurchase)
  Fan.purchase = (fan, id, mods, now = Date.now()) => {
    if (!Fan.payOn(mods)) return Fan.fakePurchase(fan, id);
    const why = Fan.payWhy(fan, id, now);
    if (why) return { ok: false, err: why, have: true };
    const give = Fan.payGive(fan, id), v = vipOf(fan);
    if (Object.keys(give.cur).length) Fan.payRewards(fan, give.cur, now);
    if (give.hero) Fan.addCopy(fan, give.hero.id, give.hero.n);
    if (give.premium) { const j = Fan.journalState ? Fan.journalState(fan, now) : fan.journal; if (j) j.premium = true; }
    if (give.vipExp) v.exp = (Number.isFinite(v.exp) ? v.exp : 0) + give.vipExp;
    paidOf(v)[id] = id === 'topup' ? Fan.dayKey(now) : true;
    v.paidN = (v.paidN | 0) + 1;
    return { ok: true, give, price: 0 };
  };
  // 상품이 다시 뜨면(offerTrigger) 다시 살 수 있다
  Fan.payReopen = (fan, id) => { const v = vipOf(fan); if (v.paid && typeof v.paid === 'object') delete v.paid[id]; };
})();
