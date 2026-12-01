'use strict';
// 방시(坊市) 사고팔기 · 경매 · 법보 장착 · 본명법보 온양 — docs/lore/03 §3 · §5.
G.Market = G.Market || {};
(() => {
  const X = G.Xiu, D = G.D, M = G.Market;
  M.REFRESH_DAYS = 30;          // 매물 · 경매가 바뀌는 주기
  M.SELL_RATE = 0.4;
  M.ZHUJI_CHANCE = 0.03;        // 축기단 매물 확률 (有价无市)
  M.AUCTION_MYSTIC = 0.35;      // 경매에 玄阶 공법이 나올 확률
  M.AUCTION_EARTH = 0.10;       // (金丹+) 地阶
  M.AUCTION_HEAVEN = 0.05;      // (元婴+) 天阶

  const offer = (kind, item, price, extra) => Object.assign({ id: kind + ':' + item, kind, item, price: Math.round(price) }, extra || {});

  M.period = s => Math.floor(s.day / M.REFRESH_DAYS);
  const boughtKey = (s, id) => M.period(s) + ':' + id;
  M.list = s => {
    if (!X.unlocked(s, 'market')) return [];
    const out = [], tier = s.realm + 1;
    for (const t of D.TECHS) if (t.grade === 'yellow') out.push(offer('tech', t.id, D.TECH_PRICE['yellow_' + t.sub]));
    for (const id in D.PILLS) {
      const p = D.PILLS[id];
      if (p.kind !== 'break' && p.tier <= tier) out.push(offer('pill', id, p.price));
    }
    out.push(offer('mat', 'ore', D.PRICES.ore));
    for (const id in D.HERBS) if (id !== 'herb_10000' && (id === 'herb_100' || s.realm >= 1)) out.push(offer('herb', id, D.HERBS[id].price));
    for (const id in D.ARTIFACTS) {
      const a = D.ARTIFACTS[id];
      if (a.price > 0 && (a.stage === 0 || s.realm >= 1)) out.push(offer('art', id, a.price));
    }
    // 주기마다 바뀌는 귀한 매물 · 경매 (결정적: 씨앗 + 주기 번호)
    const rng = G.rng((s.seed * 7919 + M.period(s)) >>> 0);
    if (rng.next() < M.ZHUJI_CHANCE) out.push(offer('pill', 'zhujidan', D.PILLS.zhujidan.price, { rare: true }));
    for (const id of ['ningyuandan', 'huayingdan']) if (D.PILLS[id].breakFor <= s.realm + 1 && rng.next() < M.ZHUJI_CHANCE) out.push(offer('pill', id, D.PILLS[id].price, { rare: true }));
    const auction = X.unlocked(s, 'auction');
    if (auction && rng.next() < M.AUCTION_MYSTIC) {
      const t = rng.pick(D.TECHS.filter(x => x.grade === 'mystic'));
      out.push(offer('tech', t.id, D.TECH_PRICE['mystic_' + t.sub], { auction: true }));
    }
    if (auction && s.realm >= 2 && rng.next() < M.AUCTION_EARTH) {
      const t = rng.pick(D.TECHS.filter(x => x.grade === 'earth'));
      out.push(offer('tech', t.id, D.TECH_PRICE['earth_' + t.sub], { auction: true }));
    }
    if (auction && s.realm >= 3 && rng.next() < M.AUCTION_HEAVEN) {
      const t = rng.pick(D.TECHS.filter(x => x.grade === 'heaven'));
      out.push(offer('tech', t.id, D.TECH_PRICE['heaven_' + t.sub], { auction: true }));
    }
    // 귀한 매물 · 경매품은 주기마다 한 번만
    return out.filter(o => !((o.rare || o.auction) && (s.bought || {})[boughtKey(s, o.id)]));
  };

  M.buy = (s, offerId) => {
    const o = M.list(s).find(x => x.id === offerId);
    if (!o || s.stones < o.price) return false;
    return M.buyOffer(s, o);
  };
  M.buyOffer = (s, o) => {
    if (s.stones < o.price) return false;
    if (o.kind === 'tech' && (s.techs || []).includes(o.item)) return false;
    if (o.kind === 'art' && s.artifacts.includes(o.item)) return false;
    s.stones -= o.price;
    if (o.rare || o.auction) {
      s.bought = s.bought || {};
      for (const k in s.bought) if (+k.split(':')[0] < M.period(s)) delete s.bought[k];   // 지난 주기 기록은 버린다
      s.bought[boughtKey(s, o.id)] = true;
    }
    if (o.kind === 'tech') (s.techs = s.techs || []).push(o.item);
    else if (o.kind === 'pill') s.pills[o.item] = (s.pills[o.item] || 0) + 1;
    else if (o.kind === 'herb') s.herbs[o.item] = (s.herbs[o.item] || 0) + 1;
    else if (o.kind === 'art') s.artifacts.push(o.item);
    else if (o.kind === 'mat') { s.mats = s.mats || {}; s.mats[o.item] = (s.mats[o.item] || 0) + 1; }
    return true;
  };

  M.sell = (s, itemId, n) => {
    const bag = s.cores[itemId] != null ? s.cores : s.herbs[itemId] != null ? s.herbs : null;
    if (!bag) return 0;
    n = Math.min(n || 1, bag[itemId]);
    if (!(n > 0)) return 0;
    const each = Math.round(D.PRICES[itemId] * M.SELL_RATE);
    bag[itemId] -= n; s.stones += each * n;
    return each * n;
  };

  // ── 법보 ──
  // 단계 s는 ART_STAGE_REALM[s] 경지부터 100%, 한 경지 모자라면 50%, 그보다 모자라면 못 쓴다
  const stageFactor = (s, id) => {
    const a = D.ARTIFACTS[id], need = D.ART_STAGE_REALM[a.stage];
    return s.realm >= need ? 1 : s.realm === need - 1 ? 0.5 : 0;
  };
  const warmBonus = w => { for (const [x, y] of D.WARM_STEPS) if (w >= x) return y; return 0; };
  X.artPower = (s, id) => {
    const p = D.ARTIFACTS[id].power * stageFactor(s, id) * (G.Refine ? G.Refine.mult(s, id) : 1);
    return id === s.natal ? p * (1 + warmBonus(s.warm)) : p;
  };
  X.equippedPower = s => s.equipped.reduce((t, id) => t + X.artPower(s, id), 0) + (s.natal ? X.artPower(s, s.natal) : 0);
  X.armor = s => D.REALMS[s.realm].power * (1 + X.equippedPower(s));

  // 법보는 종류마다 하나만 가진다. 이미 있으면 정철로 바꿔 준다 (제련 단계가 종류별이라서)
  X.giveArtifact = (s, id) => {
    if (s.artifacts.includes(id)) { const ore = G.Refine.dismantleOre(id); s.mats = s.mats || {}; s.mats.ore = (s.mats.ore || 0) + ore; return { converted: true, ore }; }
    s.artifacts.push(id); return { converted: false };
  };
  const owned = (s, id) => s.artifacts.filter(x => x === id).length - s.equipped.filter(x => x === id).length - (s.natal === id ? 1 : 0);
  X.equip = (s, id) => {
    if (!X.unlocked(s, 'artifact') || !D.ARTIFACTS[id] || owned(s, id) <= 0) return false;
    if (s.equipped.length >= D.EQUIP_SLOTS[Math.min(s.realm, D.EQUIP_SLOTS.length - 1)]) return false;
    if (stageFactor(s, id) === 0) return false;
    s.equipped.push(id); return true;
  };
  X.unequip = (s, id) => { const i = s.equipped.indexOf(id); if (i < 0) return false; s.equipped.splice(i, 1); return true; };
  X.setNatal = (s, id) => {
    if (s.realm < 2 || !D.ARTIFACTS[id] || D.ARTIFACTS[id].stage < 1) return false;
    X.unequip(s, id);
    if (owned(s, id) <= 0) return false;
    if (s.natal !== id) s.warm = 0;
    s.natal = id; return true;
  };
  // 전투력(战力): 경지 · 소경지 · 법보 · 영근 · 공법을 한 숫자로 (보는 재미용, 규칙에는 안 쓴다)
  X.combatPower = (s, mods) => {
    const r = Math.min(s.realm, D.REALMS.length - 1), base = D.REALMS[r].power * 100 * (1 + s.minor * 0.25);
    const m = mods || X.NO_MODS;
    return Math.round(base * (1 + X.equippedPower(s)) * X.rootEff(s, m).mul * D.tech(s.tech).speed);
  };
  // 온양: 본명법보가 있으면 시간에 비례해 자란다
  X.hooks.push((s, d) => { if (s.natal) s.warm = Math.min(1, s.warm + d * 0.001 * (1 + s.alloc.meditate)); });
})();
