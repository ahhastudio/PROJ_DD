'use strict';
// 아이템 정보: 이름 · 품질(색) · 설명 글 · 효과 줄. 효과는 데이터와 지금 상태(내성 · 영근 · 경지)에서 계산한다. DOM 없음.
// 품질 색 단계(중국 게임 표준): q0 흰 · q1 초록 · q2 파랑 · q3 보라 · q4 주황 · q5 빨강
G.ItemInfo = G.ItemInfo || {};
(() => {
  const I = G.ItemInfo, D = () => G.D, t = (k, v) => G.t(k, v);
  const realmName = r => t(G.D.REALMS[Math.min(r, G.D.REALMS.length - 1)].nameKey);
  const pct = x => Math.round(x * 100);
  // 법기 하·중 = 초록, 상·극 = 파랑 / 법보 하·중 = 보라, 상·극 = 주황 / 영보 하 = 주황, 중·상 = 빨강
  const ART_Q = [[1, 1, 2, 2], [3, 3, 4, 4], [4, 5, 5]];

  // 품질: 공법은 대품계, 단약 · 법보 · 재료는 阶와 품질에서
  I.rarity = (kind, id) => {
    if (kind === 'tech') { const g = G.D.tech(id).grade; return 'q' + ({ none: 0, yellow: 1, mystic: 3, earth: 4, heaven: 5 }[g]); }
    if (kind === 'art') { const a = G.D.ARTIFACTS[id]; return 'q' + ART_Q[a.stage][a.quality]; }
    if (kind === 'pill') { const p = G.D.PILLS[id]; return 'q' + Math.min(5, p.kind === 'break' ? 2 + Math.floor(p.tier / 3) : Math.ceil(p.tier / 2)); }
    if (kind === 'herb') return 'q' + { herb_100: 1, herb_1000: 3, herb_10000: 4 }[id];
    if (kind === 'core') return 'q' + Math.min(5, Math.ceil(G.D.CORES[id].tier / 2));
    if (kind === 'mat') return 'q1';
    return 'q0';
  };

  const name = (kind, id) => {
    if (kind === 'tech') return t(G.D.tech(id).nameKey);
    if (kind === 'mat') return t(G.D.MATS[id].nameKey);
    return t({ pill: G.D.PILLS, herb: G.D.HERBS, core: G.D.CORES, art: G.D.ARTIFACTS }[kind][id].nameKey);
  };
  const subtitle = (kind, id) => {
    if (kind === 'tech') { const x = G.D.tech(id); return (x.r === 0 ? t('grade.none') : t('grade.' + x.grade) + ' ' + t('sub.' + x.sub)) + ' · ' + t('elem.' + x.element); }
    if (kind === 'pill') { const p = G.D.PILLS[id]; return t('eff.tierFor', { tier: p.tier, realm: realmName(p.tier - 1) }) + ' · ' + t('pk.' + p.kind); }
    if (kind === 'core') { const c = G.D.CORES[id]; return t('eff.tierFor', { tier: c.tier, realm: realmName(c.tier - 1) }); }
    return t('q.' + I.rarity(kind, id).slice(1));
  };
  const flavor = (kind, id) => {
    if (kind === 'tech') { const x = G.D.tech(id); return x.r === 0 ? t('desc.tech.basic') : t('desc.tech.elem.' + x.element) + ' ' + t('desc.tech.grade.' + x.grade); }
    if (kind === 'core') return t(G.D.CORES[id].tier <= 2 ? 'desc.core.low' : 'desc.core.high');
    return t(`desc.${kind}.${id}`);
  };

  const usedIn = (kind, id) => G.D.RECIPES.filter(r => (kind === 'herb' ? r.herbs[id] : r.cores[id])).map(r => t(G.D.PILLS[r.pill].nameKey));

  I.effects = (kind, id, s) => {
    const out = [];
    if (kind === 'pill') {
      const p = G.D.PILLS[id], mult = Math.max(0.2, Math.pow(0.8, (s && s.tolerance[id]) || 0));
      if (p.kind === 'xiuwei') out.push(t('eff.xiuwei', { p: pct(p.effect * mult) }));
      if (p.kind === 'break') out.push(t('eff.break', { realm: realmName(p.breakFor), p: pct(p.effect) }));
      if (p.kind === 'heal') out.push(t('eff.heal', { d: Math.round(p.effect * mult) }));
      if (p.kind === 'detox') out.push(t('eff.detox', { n: p.effect }));
      if (p.kind === 'life') out.push(t('eff.life', { n: Math.round(p.effect * mult) }));
      if (p.kind !== 'break' && p.kind !== 'detox') out.push(t('eff.toxin', { n: G.D.PILL_TOXIN }));
      if (p.kind !== 'break' && p.kind !== 'detox') { out.push(t('eff.tolerance', { p: pct(mult) })); out.push(t('eff.toleranceReset')); }
      out.push(t('eff.price', { n: G.fmt(p.price) }));
    } else if (kind === 'mat') {
      out.push(t('eff.matUse')); out.push(t('eff.price', { n: G.fmt(G.D.MATS[id].price) }));
    } else if (kind === 'herb' || kind === 'core') {
      if (kind === 'core') { const c = G.D.CORES[id]; out.push(t('eff.coreTier', { tier: c.tier, realm: realmName(c.tier - 1) })); }
      const u = usedIn(kind, id);
      out.push(u.length ? t('eff.usedIn', { list: u.join(', ') }) : t('eff.notUsed'));
      out.push(t('eff.sell', { n: G.fmt(Math.round(G.D.PRICES[id] * G.Market.SELL_RATE)) }));
    } else if (kind === 'tech') {
      const x = G.D.tech(id);
      out.push(t('eff.techSpeed', { n: x.speed.toFixed(2) }));
      if (s) { const af = G.Xiu.affinity(s.roots, x); out.push(t('eff.affinity', { n: af.toFixed(2), m: (x.speed * af).toFixed(2) })); }
      out.push(x.cap ? t('eff.cap', { stage: G.Xiu.stageText(x.cap.realm, x.cap.minor) }) : t('eff.noCap'));
      if (x.cap && x.cap.realm + 1 < G.D.REALMS.length) out.push(t('eff.capBreak', { realm: realmName(x.cap.realm + 1) }));
      out.push(t('eff.techSource.' + (x.source === 'event' ? 'event' : 'market')));
    } else if (kind === 'art') {
      const a = G.D.ARTIFACTS[id];
      out.push(t('eff.artPower', { n: a.power.toFixed(2), m: s ? G.Xiu.artPower(s, id).toFixed(2) : a.power.toFixed(2) }));
      out.push(t('eff.artStage', { realm: realmName(G.D.ART_STAGE_REALM[a.stage]) }));
      out.push(t('eff.artUse'));
      if (s && G.Refine && G.Refine.level(s, id) > 0) out.push(t('eff.refine', { n: G.Refine.level(s, id), m: G.Refine.mult(s, id).toFixed(2) }));
      if (s && s.natal === id) out.push(t('eff.natalNow', { p: pct(s.warm) }));
      else if (a.stage >= 1) out.push(t('eff.natal'));
      if (a.price > 0) out.push(t('eff.price', { n: G.fmt(a.price) }));
    }
    return out;
  };

  I.describe = (kind, id, s) => ({
    kind, id, name: name(kind, id), subtitle: subtitle(kind, id), rarity: I.rarity(kind, id), flavor: flavor(kind, id), effects: I.effects(kind, id, s),
  });

  I.realmDesc = r => t('desc.realm.' + r);
})();
