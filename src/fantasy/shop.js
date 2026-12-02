'use strict';
// 잡화 상점 — 8시간(현지 0 · 8 · 16시)마다 바뀌는 8칸. 한 칸 한 번, 하루 무료 새로고침 1번(그 뒤 다이아). DOM 없음.
//   물건은 되팔 수 없다(상점에 파는 곳이 없다). 구성은 fan.seed + 창 열쇠 + 새로고침 횟수에서 결정론(fan.rs와 무관 →
//   다른 행동으로 상점 굴림을 노릴 수 없다). 시계가 뒤로 가도 앞선 창이 남는다(글자 비교로 앞으로만).
// 상태: fan.shop = { win, rerolls, ch, bought:{칸:true}, day, refreshN }
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;

  // 수치는 시작값(Task 9에서 맞춤). 가격은 장(chapter)이 오를수록 gold류만 chGrow씩 커진다
  Fan.SHOP = {
    slots: 8, hours: 8, refreshCost: [30, 50, 80, 120, 160, 200], chGrow: 0.1,
    kinds: ['flyer', 'dust', 'stone', 'gold', 'gear', 'badge'],
    flyer: [{ n: 1, dia: 270 }],   // 모집 회당 300 다이아(Fan.RECRUIT.dia)보다 아주 조금만 싸게. 창마다 1칸
    dust: [{ n: 20, gold: 900 }, { n: 60, gold: 2500 }],
    stone: [{ n: 30, gold: 800 }, { n: 100, gold: 2400 }],
    gold: [{ n: 5000, dia: 25 }, { n: 20000, dia: 90 }],
    gearGold: 6000, gearDia: 120, badge: { n: 1, dia: 80 }, badgeChance: 0.25,
  };
  FD.addTextKeys(['fan.shop.title']);
  FD.addTextKeys(Fan.SHOP.kinds.map(k => 'fan.shop.' + k));
  FD.addTextKeys(Fan.SHOP.kinds.map(k => 'fan.shop.d.' + k));

  Fan.newShop = () => ({ win: '', rerolls: 0, ch: 1, bought: {}, day: '', refreshN: 0 });
  const ensure = fan => { if (!fan.shop || typeof fan.shop !== 'object') fan.shop = Fan.newShop(); return fan.shop; };
  // 창 열쇠 YYYY-MM-DD#0|1|2 (글자 비교 = 시간 순서)
  Fan.shopWindow = now => Fan.dayKey(now) + '#' + Math.floor(new Date(now).getHours() / Fan.SHOP.hours);
  // 다음 창이 열리는 시각(현지 0 · 8 · 16시)
  Fan.shopNextAt = now => {
    const d = new Date(now), H = Fan.SHOP.hours;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), (Math.floor(d.getHours() / H) + 1) * H).getTime();
  };
  // 창 · 날이 앞으로 바뀌었으면 비운다
  const roll = (fan, now) => {
    const s = ensure(fan), wk = Fan.shopWindow(now), dk = Fan.dayKey(now);
    if (typeof s.win !== 'string' || wk > s.win) { s.win = wk; s.rerolls = 0; s.bought = {}; s.ch = Math.max(1, Fan.chapterOf(fan)); }
    if (typeof s.day !== 'string' || dk > s.day) { s.day = dk; s.refreshN = 0; }
    return s;
  };

  const seedOf = (fan, s) => {
    let h = 2166136261;
    for (const c of s.win) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return (Math.imul(fan.seed | 0, 2654435761) ^ h ^ Math.imul(s.rerolls | 0, 40503) ^ 0x5bd1e995) >>> 0;
  };
  // 이 창의 8칸. gear는 미리 만든 장비(uid는 살 때 붙는다)
  const offers = (fan, s) => {
    const S = Fan.SHOP, rng = G.rng(seedOf(fan, s)), m = 1 + S.chGrow * (s.ch - 1);
    const out = [];
    // 묶음: 종류 이름이 곧 받는 재화 이름(flyer · dust · stone · gold)
    const bundle = kind => {
      const o = rng.pick(S[kind]);
      out.push({ kind, give: { [kind]: o.n }, price: o.gold ? { gold: Math.round(o.gold * m) } : { dia: o.dia } });
    };
    bundle('flyer'); bundle('dust'); bundle('stone'); bundle('gold');
    const keep = fan.nextUid;   // 미리보기용 장비: 번호를 쓰지 않는다
    const st = FD.stageIndex(s.ch + '-1') >= 0 ? s.ch + '-1' : '1-1';
    for (let i = 0; i < 2; i++) {
      const g = Fan.makeGear(fan, st, rng); g.uid = 0;
      out.push({ kind: 'gear', gear: g, price: i === 0 ? { gold: Math.round(S.gearGold * m) } : { dia: S.gearDia } });
    }
    fan.nextUid = keep;
    // 남은 두 칸: 증표(드물게, 다이아) 아니면 묶음 하나 더
    if (rng.next() < S.badgeChance) out.push({ kind: 'badge', give: { badge: S.badge.n }, price: { dia: S.badge.dia } });
    else bundle(rng.pick(['dust', 'stone']));
    bundle(rng.pick(['gold', 'dust', 'stone']));   // 되풀이 묶음은 전단이 아니다
    return out;
  };

  // 창 · 새로고침 · 장 서명이 같으면 만들어 둔 칸을 다시 쓴다(화면이 자주 불러도 장비를 다시 안 굴림). 저장하지 않는다
  const CACHE = new WeakMap();
  const slotsOf = (fan, s) => {
    const sig = s.win + '|' + s.rerolls + '|' + s.ch + '|' + fan.seed, c = CACHE.get(fan);
    if (c && c.sig === sig) return c.list;
    const list = offers(fan, s);
    CACHE.set(fan, { sig, list });
    return list;
  };

  // 이 창의 8칸 목록(산 칸 표시 포함). 읽기만 해도 창을 맞춘다
  Fan.shopList = (fan, now = Date.now()) => {
    const s = roll(fan, now);
    return slotsOf(fan, s).map((o, slot) => Object.assign({ slot, id: o.kind + slot, bought: !!s.bought[slot] }, o));
  };

  // 한 칸 한 번. 돈이 모자라거나 이미 샀거나 없는 칸이면 null
  Fan.shopBuy = (fan, slot, now = Date.now()) => {
    const s = roll(fan, now);
    if (!Number.isInteger(slot) || slot < 0 || slot >= Fan.SHOP.slots || s.bought[slot]) return null;
    const o = slotsOf(fan, s)[slot];
    for (const c in o.price) if ((fan.cur[c] || 0) < o.price[c]) return null;
    for (const c in o.price) fan.cur[c] -= o.price[c];
    let gear = null;
    if (o.gear) {
      gear = Object.assign({}, o.gear, { uid: ++fan.nextUid });
      fan.gearInv.push(gear);
    } else Fan.payRewards(fan, o.give, now);
    s.bought[slot] = true;
    if (Fan.count) Fan.count(fan, 'shopBuy', 1, now);
    if (Fan.actGold) Fan.actGold(fan, 'goldSpend', o.price, now);
    return { slot, price: Object.assign({}, o.price), give: o.give ? Object.assign({}, o.give) : null, gear };
  };

  // 다음 새로고침 값: 하루 첫 번째는 무료, 그 뒤 표(마지막 값에서 멈춤)
  Fan.shopRefreshCost = (fan, now = Date.now()) => {
    const s = roll(fan, now), C = Fan.SHOP.refreshCost;
    return s.refreshN < 1 ? 0 : C[Math.min(s.refreshN - 1, C.length - 1)];
  };
  // 새로고침: 같은 창에서 새 8칸(산 표시도 풀림). { free, cost } · 다이아가 모자라면 null
  Fan.shopRefresh = (fan, now = Date.now()) => {
    const cost = Fan.shopRefreshCost(fan, now), s = fan.shop;
    if ((fan.cur.dia || 0) < cost) return null;
    fan.cur.dia -= cost;
    s.refreshN++; s.rerolls++; s.bought = {};
    return { free: cost === 0, cost };
  };
})();
