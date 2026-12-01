'use strict';
// 단약 · 영초 · 요핵 · 법기/법보 · 단방 · 방시 가격 — docs/lore/03_pills_artifacts_market.md [기준값].
// 아이템 阶(tier) = 그 아이템을 쓰는 경지 번호 + 1 (一阶 = 炼气). 가격 단위 = 하품영석.
G.D = G.D || {};
(() => {
  G.D.STONE_RATE = 100;   // 下:中:上 = 1:100:10000

  // kind: xiuwei(수위 = 현재 소경지 need × effect), break(돌파 확률 +effect, breakFor = 들어갈 경지), heal(부상 일수 −), detox(丹毒 −), life(수명 표시 +년)
  const P = (id, tier, kind, effect, price, extra) => Object.assign({ id, tier, kind, effect, price, nameKey: 'pill.' + id, icon: 'pill_' + kind }, extra || {});
  const pills = [
    P('juqi',      1, 'xiuwei', 0.10, 5),
    P('peiyuan',   2, 'xiuwei', 0.10, 60),
    P('ningshen',  3, 'xiuwei', 0.10, 800),
    P('guiyuan',   4, 'xiuwei', 0.10, 1e4),
    P('taiqing',   5, 'xiuwei', 0.10, 1.2e5),
    P('zhujidan',  1, 'break', 0.30, 5000,  { breakFor: 1 }),
    P('ningyuandan', 2, 'break', 0.20, 6e4, { breakFor: 2 }),
    P('huayingdan',  3, 'break', 0.15, 6e5, { breakFor: 3 }),
    P('huashendan',  4, 'break', 0.10, 6e6, { breakFor: 4 }),
    P('pojing5',   5, 'break', 0.08, 5e7,   { breakFor: 5 }),
    P('pojing6',   6, 'break', 0.08, 4e8,   { breakFor: 6 }),
    P('pojing7',   7, 'break', 0.08, 3e9,   { breakFor: 7 }),
    P('pojing8',   8, 'break', 0.08, 2e10,  { breakFor: 8 }),
    P('liaoshang', 1, 'heal',  30,   15),
    P('jiedu',     2, 'detox', 30,   200),
    P('yanshou',   3, 'life',  20,   5e4),
  ];
  G.D.PILLS = {}; pills.forEach(p => { G.D.PILLS[p.id] = p; });
  G.D.PILL_TOXIN = 2;   // 방시 · 일반 단약 = 中品 → 丹毒 +2 (下+3 中+2 上+1 极0 중 中品으로 통일)

  // 영초: 연수(年份)
  G.D.HERBS = {
    herb_100:   { id: 'herb_100',   age: 100,   price: 150,   nameKey: 'herb.100',   icon: 'herb_100' },
    herb_1000:  { id: 'herb_1000',  age: 1000,  price: 2000,  nameKey: 'herb.1000',  icon: 'herb_1000' },
    herb_10000: { id: 'herb_10000', age: 10000, price: 30000, nameKey: 'herb.10000', icon: 'herb_10000' },
  };

  // 요핵/요단 1~9阶 (1~2阶 = 妖核, 3阶+ = 妖丹)
  const CORE_PRICE = [0, 30, 300, 10000, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10];
  G.D.CORES = {};
  for (let t = 1; t <= 9; t++) G.D.CORES['core_' + t] = { id: 'core_' + t, tier: t, price: CORE_PRICE[t], nameKey: t <= 2 ? 'core.low' : 'core.high', icon: t <= 2 ? 'core_low' : 'core_high' };

  // 법기 → 법보 → 영보 (仙器 · 神器는 1단계에 없음). stage 번호: 0 法器(炼气~筑基) 1 法宝(金丹~元婴) 2 灵宝(元婴 후기~化神)
  const A = (id, stage, q, power, price, kind) => ({ id, stage, quality: q, power, price, kind, nameKey: 'art.' + id, icon: (stage === 0 ? 'faqi_' : 'fabao_') + kind });
  const arts = [
    A('faqi_low', 0, 0, 0.10, 120, 'sword'), A('faqi_mid', 0, 1, 0.20, 500, 'shield'),
    A('faqi_high', 0, 2, 0.35, 1500, 'sword'), A('faqi_top', 0, 3, 0.50, 6000, 'shield'),
    A('fabao_low', 1, 0, 1.0, 5e4, 'sword'), A('fabao_mid', 1, 1, 1.5, 1.5e5, 'bell'),
    A('fabao_high', 1, 2, 2.2, 4e5, 'gourd'), A('fabao_top', 1, 3, 3.0, 1e6, 'sword'),
    A('lingbao_low', 2, 0, 5, 0, 'bell'), A('lingbao_mid', 2, 1, 8, 0, 'gourd'), A('lingbao_high', 2, 2, 12, 0, 'sword'),
  ];
  G.D.ARTIFACTS = {}; arts.forEach(a => { G.D.ARTIFACTS[a.id] = a; });
  // 법보의 값: 비매품(영보)은 단계로 추정. 제련 · 수리 · 분해 비용이 모두 이 값을 쓴다
  G.D.artValue = id => { const a = G.D.ARTIFACTS[id]; return a.price || [2000, 2e5, 5e6][a.stage]; };
  // 법보 단계가 맞는 경지 범위 (realm 번호): 범위 위 +1 단계면 위력 50%, +2 이상 장착 불가
  G.D.ART_STAGE_REALM = [0, 2, 3];           // 단계 s를 100% 쓰는 최소 경지
  G.D.EQUIP_SLOTS = [1, 2, 3, 5, 5, 5, 5, 5, 5, 5];   // 경지별 동시 장착 수 (본명법보 별도)
  G.D.WARM_STEPS = [[1.00, 1.00], [0.60, 0.50], [0.30, 0.25], [0.10, 0.10]];  // 온양도 ≥ x 이면 위력 +y

  // 단방: 재료 → 단약. difficulty 0~3 = 기본 성단율 70/50/30/15%
  G.D.RECIPES = [
    { id: 'r_juqi',     pill: 'juqi',        herbs: { herb_100: 1 },               cores: {},           difficulty: 0 },
    { id: 'r_liaoshang',pill: 'liaoshang',   herbs: { herb_100: 1 },               cores: {},           difficulty: 0 },
    { id: 'r_peiyuan',  pill: 'peiyuan',     herbs: { herb_100: 3 },               cores: { core_1: 1 }, difficulty: 1 },
    { id: 'r_jiedu',    pill: 'jiedu',       herbs: { herb_100: 2 },               cores: {},           difficulty: 1 },
    { id: 'r_zhujidan', pill: 'zhujidan',    herbs: { herb_1000: 2 },              cores: { core_1: 2 }, difficulty: 2 },
    { id: 'r_ningshen', pill: 'ningshen',    herbs: { herb_1000: 1 },              cores: { core_2: 1 }, difficulty: 2 },
    { id: 'r_ningyuan', pill: 'ningyuandan', herbs: { herb_1000: 5 },              cores: { core_2: 2 }, difficulty: 3 },
    { id: 'r_huaying',  pill: 'huayingdan',  herbs: { herb_10000: 2 },             cores: { core_3: 2 }, difficulty: 3 },
    { id: 'r_huashen',  pill: 'huashendan',  herbs: { herb_10000: 3 },             cores: { core_4: 2 }, difficulty: 3 },
    { id: 'r_pojing5',  pill: 'pojing5',     herbs: { herb_10000: 4 },             cores: { core_5: 2 }, difficulty: 3 },
    { id: 'r_pojing6',  pill: 'pojing6',     herbs: { herb_10000: 5 },             cores: { core_6: 2 }, difficulty: 3 },
    { id: 'r_pojing7',  pill: 'pojing7',     herbs: { herb_10000: 6 },             cores: { core_7: 2 }, difficulty: 3 },
    { id: 'r_pojing8',  pill: 'pojing8',     herbs: { herb_10000: 8 },             cores: { core_8: 2 }, difficulty: 3 },
  ];
  G.D.BASE_CRAFT = [0.70, 0.50, 0.30, 0.15];

  // 방시 가격표 (아이템 id → 하품영석)
  G.D.PRICES = {};
  for (const tbl of [G.D.PILLS, G.D.HERBS, G.D.CORES, G.D.ARTIFACTS]) for (const k in tbl) G.D.PRICES[k] = tbl[k].price;
})();
