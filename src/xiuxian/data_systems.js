'use strict';
// 상용 수선 게임 참고 시스템의 데이터: 제련 표 · 비경 보스 · 천기첨 확률 (docs/research/03_xianxia_commercial.md, 확률은 제안값)
G.D = G.D || {};
(() => {
  // 재료: 정철(精铁) — 제련 재료. 비경 · 역련 · 방시에서
  G.D.MATS = { ore: { id: 'ore', price: 60, nameKey: 'mat.ore', icon: 'ore' } };
  G.D.PRICES.ore = 60;

  // 제련: 목표 단계(1~12)의 기본 성공률
  G.D.REFINE = {
    MAX: 12,
    CHANCE: [0, 1, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.15, 0.1],
    DROP_FROM: 6,          // 이 단계 이상에서 실패하면 한 단계 하락
    DAMAGE_FROM: 9,        // 이 단계 이상에서 실패하면 DAMAGE_P 확률로 손상(위력 50%)
    DAMAGE_P: 0.10,
    PITY: 0.05,            // 실패할 때마다 다음 확률 +5%p (성공하면 초기화)
    PER_LEVEL: 0.10,       // 단계마다 위력 +10%
  };

  // 비경 보스: 경지 단계마다 하나. power = 그 경지 전투력 기준값 × k
  const B = (id, realm, k, drops) => ({ id, realm, k, nameKey: 'boss.' + id, descKey: 'boss.' + id + '.d', drops });
  const D_ = (kind, item, n, p) => ({ kind, item, n, p });
  G.D.BOSSES = [
    B('wolf',    0, 0.6, [D_('mat', 'ore', 3, 0.9), D_('herb', 'herb_100', 3, 0.7), D_('pill', 'juqi', 3, 0.5), D_('art', 'faqi_mid', 1, 0.08)]),
    B('boar',    1, 0.65, [D_('mat', 'ore', 5, 0.9), D_('herb', 'herb_1000', 1, 0.4), D_('pill', 'zhujidan', 1, 0.06), D_('art', 'faqi_top', 1, 0.06), D_('tech', 'mystic', 1, 0.03)]),
    B('python',  2, 0.7, [D_('mat', 'ore', 8, 0.9), D_('herb', 'herb_1000', 2, 0.5), D_('pill', 'ningyuandan', 1, 0.08), D_('art', 'fabao_low', 1, 0.06), D_('tech', 'mystic', 1, 0.05)]),
    B('crane',   3, 0.75, [D_('mat', 'ore', 12, 0.9), D_('herb', 'herb_10000', 1, 0.2), D_('pill', 'huayingdan', 1, 0.08), D_('art', 'fabao_mid', 1, 0.06), D_('tech', 'earth', 1, 0.03)]),
    B('ghost',   4, 0.8, [D_('mat', 'ore', 18, 0.9), D_('herb', 'herb_10000', 1, 0.35), D_('pill', 'huashendan', 1, 0.08), D_('art', 'fabao_high', 1, 0.06), D_('tech', 'earth', 1, 0.05)]),
    B('jiao',    5, 0.85, [D_('mat', 'ore', 25, 0.9), D_('herb', 'herb_10000', 2, 0.4), D_('pill', 'pojing5', 1, 0.08), D_('art', 'fabao_top', 1, 0.05), D_('tech', 'heaven', 1, 0.02)]),
    B('crow',    6, 0.9, [D_('mat', 'ore', 35, 0.9), D_('herb', 'herb_10000', 3, 0.4), D_('pill', 'pojing6', 1, 0.08), D_('art', 'lingbao_low', 1, 0.04), D_('tech', 'heaven', 1, 0.03)]),
    B('lord',    7, 0.95, [D_('mat', 'ore', 50, 0.9), D_('herb', 'herb_10000', 4, 0.4), D_('pill', 'pojing7', 1, 0.08), D_('art', 'lingbao_mid', 1, 0.04), D_('tech', 'heaven', 1, 0.04)]),
    B('demon',   8, 1.0, [D_('mat', 'ore', 70, 0.9), D_('herb', 'herb_10000', 5, 0.4), D_('pill', 'pojing8', 1, 0.08), D_('art', 'lingbao_high', 1, 0.04), D_('tech', 'heaven', 1, 0.05)]),
  ];
  G.D.KEYS = { MAX: 3, REGEN_DAYS: 30 };

  // 천기첨: 5등급. 상품은 경지에 맞춰 고른다. 50번 안에 극품(3) 이상 보장
  G.D.LOTTERY = {
    RATES: [{ tier: 0, p: 0.70 }, { tier: 1, p: 0.22 }, { tier: 2, p: 0.065 }, { tier: 3, p: 0.013 }, { tier: 4, p: 0.002 }],
    PITY: 50, PITY_TIER: 3,
    COST: 100,             // 한 번 = COST × 경지 power
  };
})();
