'use strict';
// 매크로 — 게임을 진짜로 누르지 않고, 그 묶음 행동을 「돌린 셈」 분석 점수만 올린다(설계서 5-4). DOM 없음.
//   G.Dev.MACRO[매크로] = { node, grp(짝 개발 묶음), acts:{행동 키: Lv1 분당 횟수} }
//   한 칸의 매크로 분석/초 = Σ 분당 횟수/60 × 그 기능의 행동 점수 × Lv(ana.macro.<매크로>) × ana.macro(인턴 ×2) × (인턴이면 ana.hand)
//   짝 행동이 판타지에서 안 열렸으면 그 행동은 0(카드 gate와 같은 규칙, 판타지 상태는 읽기만). 창이 닫혀도 · 오프라인에도 돈다.
//   수치는 Task 16 봇으로 맞춘 값: 처음 잡은 값(Lv1 ≈ 분당 15점)의 3/4 — 방치 분석을 0.05/초로 내린 뒤 자동이 손을 2~3시간에 앞지르게(메타 설계서 8절).
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev;
  Dev.MACRO = {
    battle: { node: 'ana.m.battle', grp: 'fight', acts: { battle: 4.5, ult: 2.25 } },
    supply: { node: 'ana.m.supply', grp: 'idle', acts: { claimSupply: 0.5625, rush: 0.15 } },
    gold: { node: 'ana.m.gold', grp: 'res', acts: { levelUp: 1.5, goldEarn: 2.25, goldSpend: 2.25 } },
    recruit: { node: 'ana.m.recruit', grp: 'luck', acts: { recruit: 0.45, awaken: 0.1125 } },
    bounty: { node: 'ana.m.bounty', grp: 'quest', acts: { questSend: 0.5625, quest: 0.5625 } },
    pay: { node: 'ana.m.pay', grp: 'show', acts: { vipView: 0.675, fakePay: 0.15 } },
    duel: { node: 'ana.m.duel', grp: 'duel', acts: { duel: 0.5625 } },
    lose: { node: 'ana.m.lose', grp: 'skip', acts: { bossLose: 0.1875 } },
    chores: { node: 'ana.m.chores', grp: 's3', acts: { hunt: 0.375, delve: 0.375, duel: 0.375, ksUp: 0.5625, feed: 0.75, journalOpen: 1.125 } },
  };
  // 행동 → 그 행동이 생기려면 열려야 하는 판타지 해금(Fan.UNLOCK 키). 없으면 처음부터 열림
  Dev.ACT_GATE = { rush: 'rush', recruit: 'recruit', awaken: 'awaken', questSend: 'quests', quest: 'quests', duel: 'duel',
    hunt: 'hunt', delve: 'delve', ksUp: 'keepsake', feed: 'familiar', journalOpen: 'journal' };
  const BY_GRP = {};
  for (const k in Dev.MACRO) BY_GRP[Dev.MACRO[k].grp] = k;
  Dev.macroOf = id => { const P = Dev.PROJ[id]; return P ? BY_GRP[P.grp] || null : null; };
  const open = (w, act) => { const g = Dev.ACT_GATE[act]; return !g || !!(w && w.fan && w.fan.unlocked && w.fan.unlocked[g]); };

  // 그 기능을 맡은 칸이 매크로로 받는 분석/초(칸 0이든 작은 창이든 같다). 카드가 막혔으면 0
  Dev.macroRate = (w, id) => {
    const dev = w && w.dev, P = Dev.PROJ[id], k = Dev.macroOf(id);
    if (!dev || typeof dev !== 'object' || !P || !k) return 0;
    const lv = Dev.fam(dev, 'ana.macro.' + k);
    if (!(lv > 0)) return 0;
    const nx = Dev.next(w, id);
    if (!nx || Dev.gated(w, id, nx.step)) return 0;
    const M = Dev.MACRO[k].acts;
    let per = 0;
    for (const a in M) if (P.acts[a] && open(w, a)) per += M[a] / 60 * P.acts[a];
    return per * lv * Dev.fam(dev, 'ana.macro') * (Dev.fam(dev, 'intern') ? Dev.fam(dev, 'ana.hand') : 1);
  };
})();
