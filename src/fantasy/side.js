'use strict';
// 곁 전투 칸 · 효과 어휘 — 3단계 모드(탐사 · 시험 · 사냥 · 결투)가 함께 쓴다. DOM 없음.
//   곁 전투는 캠페인 전투(sim.js)와 따로 돌고, 한 번에 하나만 산다. 새로 시작하면 앞의 것은 닫힌다
//   (닫힌 전투를 어떻게 셈할지 — 버림 · 패배 처리 — 는 각 모드가 정한다). 첨탑은 지금대로 자기 칸(spire.js)을 쓴다.
//   살아 있는 전투는 저장하지 않는다(WeakMap).
G.Fan = G.Fan || {};
(() => {
  const Fan = G.Fan;

  // 축복 · 부적 · 동반수가 쓰는 같은 효과 어휘 → FB의 opts.allyMod · spec.mod
  //   atk · hp · def · spd · crit · shield · steal · healIn = 비율, energy = 시작 에너지 값
  Fan.EFF_KEYS = ['atk', 'hp', 'def', 'spd', 'crit', 'energy', 'shield', 'steal', 'healIn'];
  // 효과 목록을 하나로(같은 키는 더한다, 모르는 키 · 빈 칸은 버린다)
  Fan.sumEff = list => {
    const out = {};
    for (const k of Fan.EFF_KEYS) out[k] = 0;
    for (const e of list || []) {
      if (!e || typeof e !== 'object') continue;
      for (const k of Fan.EFF_KEYS) if (typeof e[k] === 'number' && Number.isFinite(e[k])) out[k] += e[k];
    }
    return out;
  };

  const LIVE = new WeakMap();
  Fan.sideStart = (fan, mode, bt) => { LIVE.set(fan, { mode, bt }); return bt; };
  Fan.sideLive = fan => LIVE.get(fan) || null;
  Fan.sideClose = fan => { LIVE.delete(fan); };
})();
