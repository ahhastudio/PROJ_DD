'use strict';
// 전술 시험 표 — 장(6~20)마다 두 문제, 모두 30개. DOM 없음. 규칙은 puzzle.js.
//   heroes = 후보(늘어선 순서 그대로 앞 5명 + 자동 궁극기는 지도록 골랐다), foes = 적({mon, lv, tier, pos}, 진영은 그 장 지방)
//   solution = 정답(team 5칸 · inputs 손 궁극기 [{tick, a(아군 번호 = 진형에서 빈칸을 뺀 순서)}] · auto 자동 궁극기)
//   auto(= solution.auto) = 자동 궁극기로 풀리는 문제인가(false = 궁극기 타이밍 문제)
//   줄은 tools/puzzle_find.js가 찍는다(결정론 탐색). 주석 = 주제 · 적 레벨 · 탐색 지표
G.FD = G.FD || {};
(() => {
  const FD = G.FD;
  FD.PUZZLES = [
    // front · 적 Lv81 (자동 승리 상한 84) · winners 18/720 canon 3/120 robust 4/4 naiveRobust 0/4
    { id: 'p6_1', ch: 6, seed: 3243510571, heroes: [{ id: 'mirror', lv: 40, tier: 0 }, { id: 'varda', lv: 40, tier: 0 }, { id: 'betty', lv: 40, tier: 0 }, { id: 'pip', lv: 40, tier: 0 }, { id: 'tuko', lv: 40, tier: 0 }, { id: 'arnaud', lv: 40, tier: 0 }],
      foes: [{ mon: 'skeleton', lv: 83, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 81, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 81, tier: 'mob', pos: 2 }, { mon: 'bat', lv: 81, tier: 'mob', pos: 3 }, { mon: 'spider', lv: 81, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['arnaud', 'pip', 'varda', 'betty', 'mirror'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2000 } },
    // boss_t · 적 Lv75 (자동 승리 상한 79) · winners 56/720 canon 6/120 robust 4/4 naiveRobust 0/4
    { id: 'p6_2', ch: 6, seed: 3260288190, heroes: [{ id: 'varda', lv: 40, tier: 0 }, { id: 'nadira', lv: 40, tier: 0 }, { id: 'mira', lv: 40, tier: 0 }, { id: 'page', lv: 40, tier: 0 }, { id: 'grom', lv: 40, tier: 0 }, { id: 'margo', lv: 40, tier: 0 }],
      foes: [{ mon: 'captain_rattle', lv: 75, tier: 'boss', pos: 0 }, { mon: 'skeleton', lv: 75, tier: 'escort', pos: 1 }, { mon: 'bat', lv: 75, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 75, tier: 'escort', pos: 3 }, { mon: 'bat', lv: 75, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['mira', 'grom', 'margo', 'page', 'varda'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2000 } },
    // heal · 적 Lv103 (자동 승리 상한 110) · winners 32/720 canon 8/120 robust 4/4 naiveRobust 0/4
    { id: 'p7_1', ch: 7, seed: 1154200240, heroes: [{ id: 'chomp', lv: 50, tier: 0 }, { id: 'gourmet', lv: 50, tier: 0 }, { id: 'torval', lv: 50, tier: 0 }, { id: 'halla', lv: 50, tier: 0 }, { id: 'brita', lv: 50, tier: 0 }, { id: 'jiji', lv: 50, tier: 0 }],
      foes: [{ mon: 'skeleton', lv: 105, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 103, tier: 'mob', pos: 1 }, { mon: 'shroom', lv: 103, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 103, tier: 'mob', pos: 3 }, { mon: 'spider', lv: 103, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['chomp', 'jiji', 'halla', 'gourmet', 'brita'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2400 } },
    // boss · 적 Lv123 (자동 승리 상한 124) · winners 14/720 canon 2/120 robust 4/4 naiveRobust 0/4
    { id: 'p7_2', ch: 7, seed: 1204533097, heroes: [{ id: 'mirror', lv: 50, tier: 0 }, { id: 'sira', lv: 50, tier: 0 }, { id: 'dozy', lv: 50, tier: 0 }, { id: 'gunhild', lv: 50, tier: 0 }, { id: 'egil', lv: 50, tier: 0 }, { id: 'eira', lv: 50, tier: 0 }],
      foes: [{ mon: 'elder_morel', lv: 123, tier: 'boss', pos: 0 }, { mon: 'slime', lv: 123, tier: 'escort', pos: 1 }, { mon: 'shroom', lv: 123, tier: 'escort', pos: 2 }, { mon: 'spider', lv: 123, tier: 'escort', pos: 3 }, { mon: 'shroom', lv: 123, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['gunhild', 'dozy', 'sira', 'eira', 'mirror'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2400 } },
    // mixed · 적 Lv96 (자동 승리 상한 110) · winners 70/720 canon 16/120 robust 4/4 naiveRobust 0/4
    { id: 'p8_1', ch: 8, seed: 4077539545, heroes: [{ id: 'chomp', lv: 60, tier: 1 }, { id: 'nina', lv: 60, tier: 1 }, { id: 'jiji', lv: 60, tier: 1 }, { id: 'arnaud', lv: 60, tier: 1 }, { id: 'moro', lv: 60, tier: 1 }, { id: 'pella', lv: 60, tier: 1 }],
      foes: [{ mon: 'golem', lv: 98, tier: 'strong', pos: 0 }, { mon: 'goblin', lv: 96, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 96, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 96, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 96, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['chomp', 'pella', 'moro', 'arnaud', 'nina'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2800 } },
    // boss_t · 적 Lv130 (자동 승리 상한 147) · winners 45/720 canon 2/120 robust 4/4 naiveRobust 0/4
    { id: 'p8_2', ch: 8, seed: 4027206688, heroes: [{ id: 'bram', lv: 60, tier: 1 }, { id: 'finn', lv: 60, tier: 1 }, { id: 'page', lv: 60, tier: 1 }, { id: 'sira', lv: 60, tier: 1 }, { id: 'moro', lv: 60, tier: 1 }, { id: 'miko', lv: 60, tier: 1 }],
      foes: [{ mon: 'rust_colossus', lv: 130, tier: 'boss', pos: 0 }, { mon: 'goblin', lv: 130, tier: 'escort', pos: 1 }, { mon: 'imp', lv: 130, tier: 'escort', pos: 2 }, { mon: 'imp', lv: 130, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 130, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['sira', 'miko', 'finn', 'bram', 'page'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2800 } },
    // front · 적 Lv143 (자동 승리 상한 165) · winners 125/720 canon 22/120 robust 4/4 naiveRobust 0/4
    { id: 'p9_1', ch: 9, seed: 1659781237, heroes: [{ id: 'quill', lv: 70, tier: 1 }, { id: 'toby', lv: 70, tier: 1 }, { id: 'betty', lv: 70, tier: 1 }, { id: 'kiki', lv: 70, tier: 1 }, { id: 'varda', lv: 70, tier: 1 }, { id: 'gramps', lv: 70, tier: 1 }],
      foes: [{ mon: 'wolf', lv: 143, tier: 'mob', pos: 0 }, { mon: 'skeleton', lv: 143, tier: 'mob', pos: 1 }, { mon: 'bat', lv: 143, tier: 'mob', pos: 2 }, { mon: 'spider', lv: 143, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 143, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['gramps', 'varda', 'kiki', 'betty', 'quill'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 3200 } },
    // boss · 적 Lv168 (자동 승리 상한 187) · winners 38/720 canon 4/120 robust 4/4 naiveRobust 0/4
    { id: 'p9_2', ch: 9, seed: 360800171, heroes: [{ id: 'maren', lv: 70, tier: 1 }, { id: 'moro', lv: 70, tier: 1 }, { id: 'pella', lv: 70, tier: 1 }, { id: 'grom', lv: 70, tier: 1 }, { id: 'hallo', lv: 70, tier: 1 }, { id: 'kiki', lv: 70, tier: 1 }],
      foes: [{ mon: 'prince_snicker', lv: 168, tier: 'boss', pos: 0 }, { mon: 'skeleton', lv: 168, tier: 'escort', pos: 1 }, { mon: 'imp', lv: 168, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 168, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 168, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['maren', 'kiki', 'pella', 'hallo', 'moro'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 3200 } },
    // heal · 적 Lv261 (자동 승리 상한 262) · winners 12/720 canon 3/120 robust 4/4 naiveRobust 1/4
    { id: 'p10_1', ch: 10, seed: 122704794, heroes: [{ id: 'gramps', lv: 80, tier: 2 }, { id: 'nadira', lv: 80, tier: 2 }, { id: 'otto', lv: 80, tier: 2 }, { id: 'mirror', lv: 80, tier: 2 }, { id: 'heidel', lv: 80, tier: 2 }, { id: 'odd', lv: 80, tier: 2 }],
      foes: [{ mon: 'skeleton', lv: 263, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 261, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 261, tier: 'mob', pos: 2 }, { mon: 'shroom', lv: 261, tier: 'mob', pos: 3 }, { mon: 'spider', lv: 261, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['gramps', 'heidel', 'mirror', 'odd', 'otto'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 3600 } },
    // boss · 적 Lv218 (자동 승리 상한 240) · winners 20/720 canon 5/120 robust 4/4 naiveRobust 0/4
    { id: 'p10_2', ch: 10, seed: 3023460272, heroes: [{ id: 'margo', lv: 80, tier: 2 }, { id: 'gramps', lv: 80, tier: 2 }, { id: 'zara', lv: 80, tier: 2 }, { id: 'rashi', lv: 80, tier: 2 }, { id: 'elaz', lv: 80, tier: 2 }, { id: 'varda', lv: 80, tier: 2 }],
      foes: [{ mon: 'mudflat_horror', lv: 218, tier: 'boss', pos: 0 }, { mon: 'slime', lv: 218, tier: 'escort', pos: 1 }, { mon: 'spider', lv: 218, tier: 'escort', pos: 2 }, { mon: 'spider', lv: 218, tier: 'escort', pos: 3 }, { mon: 'spider', lv: 218, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['gramps', 'elaz', 'varda', 'margo', 'zara'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 3600 } },
    // mixed · 적 Lv268 (자동 승리 상한 280) · winners 42/720 canon 5/120 robust 4/4 naiveRobust 0/4
    { id: 'p11_1', ch: 11, seed: 1675131317, heroes: [{ id: 'ilva', lv: 90, tier: 2 }, { id: 'ole', lv: 90, tier: 2 }, { id: 'otto', lv: 90, tier: 2 }, { id: 'baku', lv: 90, tier: 2 }, { id: 'nadira', lv: 90, tier: 2 }, { id: 'nur', lv: 90, tier: 2 }],
      foes: [{ mon: 'golem', lv: 270, tier: 'strong', pos: 0 }, { mon: 'goblin', lv: 268, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 268, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 268, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 268, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['baku', 'nur', 'nadira', 'ilva', 'otto'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4000 } },
    // boss_t · 적 Lv212 (자동 승리 상한 243) · winners 65/720 canon 11/120 robust 4/4 naiveRobust 0/4
    { id: 'p11_2', ch: 11, seed: 1624798460, heroes: [{ id: 'page', lv: 90, tier: 2 }, { id: 'tuko', lv: 90, tier: 2 }, { id: 'zara', lv: 90, tier: 2 }, { id: 'mimi', lv: 90, tier: 2 }, { id: 'brita', lv: 90, tier: 2 }, { id: 'nur', lv: 90, tier: 2 }],
      foes: [{ mon: 'clock_warden', lv: 212, tier: 'boss', pos: 0 }, { mon: 'golem', lv: 212, tier: 'escort', pos: 1 }, { mon: 'imp', lv: 212, tier: 'escort', pos: 2 }, { mon: 'imp', lv: 212, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 212, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['zara', 'page', 'brita', 'nur', 'mimi'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4000 } },
    // front · 적 Lv289 (자동 승리 상한 305) · winners 30/720 canon 10/120 robust 4/4 naiveRobust 0/4
    { id: 'p12_1', ch: 12, seed: 316504496, heroes: [{ id: 'nina', lv: 100, tier: 3 }, { id: 'otto', lv: 100, tier: 3 }, { id: 'volg', lv: 100, tier: 3 }, { id: 'sira', lv: 100, tier: 3 }, { id: 'brita', lv: 100, tier: 3 }, { id: 'bram', lv: 100, tier: 3 }],
      foes: [{ mon: 'skeleton', lv: 291, tier: 'strong', pos: 0 }, { mon: 'wolf', lv: 289, tier: 'mob', pos: 1 }, { mon: 'spider', lv: 289, tier: 'mob', pos: 2 }, { mon: 'bat', lv: 289, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 289, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['sira', 'otto', 'brita', 'volg', 'bram'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4400 } },
    // boss_t · 적 Lv368 (자동 승리 상한 368) · winners 8/720 canon 1/120 robust 4/4 naiveRobust 0/4
    { id: 'p12_2', ch: 12, seed: 366837353, heroes: [{ id: 'torval', lv: 100, tier: 3 }, { id: 'arnaud', lv: 100, tier: 3 }, { id: 'jiji', lv: 100, tier: 3 }, { id: 'gourmet', lv: 100, tier: 3 }, { id: 'ilva', lv: 100, tier: 3 }, { id: 'page', lv: 100, tier: 3 }],
      foes: [{ mon: 'sand_wyrm', lv: 368, tier: 'boss', pos: 0 }, { mon: 'skeleton', lv: 368, tier: 'escort', pos: 1 }, { mon: 'spider', lv: 368, tier: 'escort', pos: 2 }, { mon: 'spider', lv: 368, tier: 'escort', pos: 3 }, { mon: 'spider', lv: 368, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['arnaud', 'jiji', 'page', 'gourmet', 'ilva'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4400 } },
    // heal · 적 Lv362 (자동 승리 상한 389) · winners 55/720 canon 4/120 robust 4/4 naiveRobust 0/4
    { id: 'p13_1', ch: 13, seed: 2405814827, heroes: [{ id: 'heidel', lv: 110, tier: 3 }, { id: 'pip', lv: 110, tier: 3 }, { id: 'orin', lv: 110, tier: 3 }, { id: 'quill', lv: 110, tier: 3 }, { id: 'yvette', lv: 110, tier: 3 }, { id: 'dozy', lv: 110, tier: 3 }],
      foes: [{ mon: 'skeleton', lv: 362, tier: 'mob', pos: 0 }, { mon: 'golem', lv: 362, tier: 'mob', pos: 1 }, { mon: 'shroom', lv: 362, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 362, tier: 'mob', pos: 3 }, { mon: 'spider', lv: 362, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['pip', 'dozy', 'quill', 'orin', 'heidel'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4800 } },
    // boss · 적 Lv241 (자동 승리 상한 276) · winners 113/720 canon 30/120 robust 4/4 naiveRobust 0/4
    { id: 'p13_2', ch: 13, seed: 624047861, heroes: [{ id: 'pella', lv: 110, tier: 3 }, { id: 'amperine', lv: 110, tier: 3 }, { id: 'nina', lv: 110, tier: 3 }, { id: 'heidel', lv: 110, tier: 3 }, { id: 'margo', lv: 110, tier: 3 }, { id: 'moro', lv: 110, tier: 3 }],
      foes: [{ mon: 'frost_hulk', lv: 241, tier: 'boss', pos: 0 }, { mon: 'wolf', lv: 241, tier: 'escort', pos: 1 }, { mon: 'bat', lv: 241, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 241, tier: 'escort', pos: 3 }, { mon: 'bat', lv: 241, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['margo', 'amperine', 'moro', 'heidel', 'pella'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4800 } },
    // mixed · 적 Lv390 (자동 승리 상한 417) · winners 35/720 canon 3/120 robust 4/4 naiveRobust 0/4
    { id: 'p14_1', ch: 14, seed: 3142700774, heroes: [{ id: 'mira', lv: 120, tier: 4 }, { id: 'rashi', lv: 120, tier: 4 }, { id: 'mirror', lv: 120, tier: 4 }, { id: 'gramps', lv: 120, tier: 4 }, { id: 'zara', lv: 120, tier: 4 }, { id: 'kasim', lv: 120, tier: 4 }],
      foes: [{ mon: 'golem', lv: 392, tier: 'strong', pos: 0 }, { mon: 'goblin', lv: 390, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 390, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 390, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 390, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['gramps', 'mirror', 'mira', 'kasim', 'zara'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 5200 } },
    // boss · 적 Lv288 (자동 승리 상한 313) · winners 48/720 canon 5/120 robust 4/4 naiveRobust 1/4
    { id: 'p14_2', ch: 14, seed: 3125923155, heroes: [{ id: 'odd', lv: 120, tier: 4 }, { id: 'yvette', lv: 120, tier: 4 }, { id: 'grom', lv: 120, tier: 4 }, { id: 'pawsley', lv: 120, tier: 4 }, { id: 'elaz', lv: 120, tier: 4 }, { id: 'mimi', lv: 110, tier: 3 }],
      foes: [{ mon: 'tinker_king', lv: 288, tier: 'boss', pos: 0 }, { mon: 'goblin', lv: 288, tier: 'escort', pos: 1 }, { mon: 'imp', lv: 288, tier: 'escort', pos: 2 }, { mon: 'imp', lv: 288, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 288, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['odd', 'yvette', 'grom', 'elaz', 'pawsley'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 5200 } },
    // front · 적 Lv454 (자동 승리 상한 500) · winners 33/720 canon 4/120 robust 4/4 naiveRobust 0/4
    { id: 'p15_1', ch: 15, seed: 1960162, heroes: [{ id: 'elaz', lv: 130, tier: 4 }, { id: 'mimi', lv: 110, tier: 3 }, { id: 'margo', lv: 130, tier: 4 }, { id: 'gourmet', lv: 130, tier: 4 }, { id: 'brita', lv: 130, tier: 4 }, { id: 'gunhild', lv: 130, tier: 4 }],
      foes: [{ mon: 'goblin', lv: 456, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 454, tier: 'mob', pos: 1 }, { mon: 'spider', lv: 454, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 454, tier: 'mob', pos: 3 }, { mon: 'bat', lv: 454, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['margo', 'elaz', 'brita', 'gourmet', 'gunhild'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 5600 } },
    // boss · 적 Lv445 (자동 승리 상한 533) · winners 19/720 canon 3/120 robust 4/4 naiveRobust 0/4
    { id: 'p15_2', ch: 15, seed: 3288646839, heroes: [{ id: 'gramps', lv: 130, tier: 4 }, { id: 'jiji', lv: 130, tier: 4 }, { id: 'gourmet', lv: 130, tier: 4 }, { id: 'finn', lv: 110, tier: 3 }, { id: 'otto', lv: 130, tier: 4 }, { id: 'elaz', lv: 130, tier: 4 }],
      foes: [{ mon: 'nighthowl', lv: 445, tier: 'boss', pos: 0 }, { mon: 'wolf', lv: 445, tier: 'escort', pos: 1 }, { mon: 'spider', lv: 445, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 445, tier: 'escort', pos: 3 }, { mon: 'spider', lv: 445, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['otto', 'elaz', 'jiji', 'gramps', 'gourmet'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 5600 } },
    // heal · 적 Lv563 (자동 승리 상한 570) · winners 11/720 canon 0/120 robust 4/4 naiveRobust 0/4
    { id: 'p16_1', ch: 16, seed: 1705163868, heroes: [{ id: 'sunny', lv: 140, tier: 5 }, { id: 'egil', lv: 140, tier: 5 }, { id: 'toby', lv: 110, tier: 3 }, { id: 'mirror', lv: 140, tier: 5 }, { id: 'gunhild', lv: 140, tier: 5 }, { id: 'dozy', lv: 140, tier: 5 }],
      foes: [{ mon: 'skeleton', lv: 563, tier: 'mob', pos: 0 }, { mon: 'skeleton', lv: 563, tier: 'mob', pos: 1 }, { mon: 'shroom', lv: 563, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 563, tier: 'mob', pos: 3 }, { mon: 'spider', lv: 563, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['gunhild', 'dozy', 'mirror', 'sunny', 'egil'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6000 } },
    // boss · 적 Lv441 (자동 승리 상한 485) · winners 17/720 canon 3/120 robust 4/4 naiveRobust 0/4
    { id: 'p16_2', ch: 16, seed: 1755496725, heroes: [{ id: 'halla', lv: 140, tier: 5 }, { id: 'brita', lv: 140, tier: 5 }, { id: 'miko', lv: 140, tier: 5 }, { id: 'moro', lv: 140, tier: 5 }, { id: 'pella', lv: 140, tier: 5 }, { id: 'bram', lv: 140, tier: 5 }],
      foes: [{ mon: 'spore_mother', lv: 441, tier: 'boss', pos: 0 }, { mon: 'imp', lv: 441, tier: 'escort', pos: 1 }, { mon: 'shroom', lv: 441, tier: 'escort', pos: 2 }, { mon: 'spider', lv: 441, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 441, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['brita', 'halla', 'bram', 'pella', 'miko'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6000 } },
    // mixed · 적 Lv652 (자동 승리 상한 667) · winners 16/720 canon 5/120 robust 4/4 naiveRobust 0/4
    { id: 'p17_1', ch: 17, seed: 1657384727, heroes: [{ id: 'hallo', lv: 150, tier: 5 }, { id: 'orin', lv: 150, tier: 5 }, { id: 'maren', lv: 150, tier: 5 }, { id: 'kiki', lv: 150, tier: 5 }, { id: 'chomp', lv: 150, tier: 5 }, { id: 'otto', lv: 150, tier: 5 }],
      foes: [{ mon: 'golem', lv: 654, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 652, tier: 'mob', pos: 1 }, { mon: 'bat', lv: 652, tier: 'mob', pos: 2 }, { mon: 'bat', lv: 652, tier: 'mob', pos: 3 }, { mon: 'bat', lv: 652, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['chomp', 'kiki', 'hallo', 'orin', 'maren'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6400 } },
    // boss_t · 적 Lv713 (자동 승리 상한 768) · winners 12/720 canon 1/120 robust 4/4 naiveRobust 0/4
    { id: 'p17_2', ch: 17, seed: 1674162346, heroes: [{ id: 'dozy', lv: 150, tier: 5 }, { id: 'bael', lv: 150, tier: 5 }, { id: 'pawsley', lv: 150, tier: 5 }, { id: 'page', lv: 150, tier: 5 }, { id: 'varda', lv: 150, tier: 5 }, { id: 'sunny', lv: 150, tier: 5 }],
      foes: [{ mon: 'bone_organist', lv: 713, tier: 'boss', pos: 0 }, { mon: 'golem', lv: 713, tier: 'escort', pos: 1 }, { mon: 'bat', lv: 713, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 713, tier: 'escort', pos: 3 }, { mon: 'bat', lv: 713, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['pawsley', 'dozy', 'page', 'sunny', 'bael'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6400 } },
    // front · 적 Lv655 (자동 승리 상한 743) · winners 62/720 canon 8/120 robust 4/4 naiveRobust 1/4
    { id: 'p18_1', ch: 18, seed: 1693405121, heroes: [{ id: 'amperine', lv: 160, tier: 6 }, { id: 'dax', lv: 150, tier: 5 }, { id: 'nur', lv: 150, tier: 5 }, { id: 'gourmet', lv: 160, tier: 6 }, { id: 'otto', lv: 160, tier: 6 }, { id: 'chomp', lv: 160, tier: 6 }],
      foes: [{ mon: 'goblin', lv: 655, tier: 'mob', pos: 0 }, { mon: 'wolf', lv: 655, tier: 'mob', pos: 1 }, { mon: 'spider', lv: 655, tier: 'mob', pos: 2 }, { mon: 'bat', lv: 655, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 655, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['dax', 'otto', 'gourmet', 'chomp', 'amperine'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6800 } },
    // boss_t · 적 Lv559 (자동 승리 상한 603) · winners 47/720 canon 11/120 robust 4/4 naiveRobust 0/4
    { id: 'p18_2', ch: 18, seed: 2419069759, heroes: [{ id: 'betty', lv: 150, tier: 5 }, { id: 'page', lv: 160, tier: 6 }, { id: 'mimi', lv: 110, tier: 3 }, { id: 'rashi', lv: 150, tier: 5 }, { id: 'arnaud', lv: 160, tier: 6 }, { id: 'pawsley', lv: 160, tier: 6 }],
      foes: [{ mon: 'imp_banker', lv: 559, tier: 'boss', pos: 0 }, { mon: 'goblin', lv: 559, tier: 'escort', pos: 1 }, { mon: 'shroom', lv: 559, tier: 'escort', pos: 2 }, { mon: 'imp', lv: 559, tier: 'escort', pos: 3 }, { mon: 'shroom', lv: 559, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['arnaud', 'rashi', 'betty', 'page', 'pawsley'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6800 } },
    // heal · 적 Lv708 (자동 승리 상한 745) · winners 22/720 canon 6/120 robust 4/4 naiveRobust 0/4
    { id: 'p19_1', ch: 19, seed: 2367279885, heroes: [{ id: 'ole', lv: 150, tier: 5 }, { id: 'nadira', lv: 170, tier: 6 }, { id: 'otto', lv: 170, tier: 6 }, { id: 'ima', lv: 170, tier: 6 }, { id: 'arnaud', lv: 170, tier: 6 }, { id: 'miko', lv: 170, tier: 6 }],
      foes: [{ mon: 'golem', lv: 710, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 708, tier: 'mob', pos: 1 }, { mon: 'shroom', lv: 708, tier: 'mob', pos: 2 }, { mon: 'spider', lv: 708, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 708, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['arnaud', 'nadira', 'miko', 'ima', 'otto'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 7200 } },
    // boss · 적 Lv515 (자동 승리 상한 638) · winners 92/720 canon 20/120 robust 4/4 naiveRobust 1/4
    { id: 'p19_2', ch: 19, seed: 1311003755, heroes: [{ id: 'gramps', lv: 170, tier: 6 }, { id: 'nur', lv: 150, tier: 5 }, { id: 'ilva', lv: 170, tier: 6 }, { id: 'pawsley', lv: 170, tier: 6 }, { id: 'mimi', lv: 110, tier: 3 }, { id: 'halla', lv: 150, tier: 5 }],
      foes: [{ mon: 'stormwing', lv: 515, tier: 'boss', pos: 0 }, { mon: 'wolf', lv: 515, tier: 'escort', pos: 1 }, { mon: 'bat', lv: 515, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 515, tier: 'escort', pos: 3 }, { mon: 'bat', lv: 515, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['nur', 'ilva', 'gramps', 'halla', 'pawsley'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 7200 } },
    // mixed · 적 Lv733 (자동 승리 상한 836) · winners 23/720 canon 4/120 robust 4/4 naiveRobust 0/4
    { id: 'p20_1', ch: 20, seed: 3794175313, heroes: [{ id: 'egil', lv: 150, tier: 5 }, { id: 'oswin', lv: 180, tier: 7 }, { id: 'kiki', lv: 180, tier: 7 }, { id: 'hallo', lv: 180, tier: 7 }, { id: 'finn', lv: 110, tier: 3 }, { id: 'gramps', lv: 180, tier: 7 }],
      foes: [{ mon: 'wolf', lv: 735, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 733, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 733, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 733, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 733, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['oswin', 'kiki', 'gramps', 'hallo', 'egil'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 7600 } },
    // boss_t · 적 Lv574 (자동 승리 상한 702) · winners 169/720 canon 30/120 robust 4/4 naiveRobust 0/4
    { id: 'p20_2', ch: 20, seed: 3743842456, heroes: [{ id: 'sira', lv: 180, tier: 7 }, { id: 'torval', lv: 180, tier: 7 }, { id: 'bram', lv: 180, tier: 7 }, { id: 'volg', lv: 180, tier: 7 }, { id: 'kiki', lv: 180, tier: 7 }, { id: 'page', lv: 180, tier: 7 }],
      foes: [{ mon: 'idle_tyrant', lv: 574, tier: 'boss', pos: 0 }, { mon: 'wolf', lv: 574, tier: 'escort', pos: 1 }, { mon: 'imp', lv: 574, tier: 'escort', pos: 2 }, { mon: 'imp', lv: 574, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 574, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['sira', 'page', 'torval', 'bram', 'volg'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 7600 } },
  ];
  FD.PUZZLE = Object.fromEntries(FD.PUZZLES.map(p => [p.id, p]));
  FD.addTextKeys(FD.PUZZLES.flatMap(p => ['fan.pz.' + p.id, 'fan.pz.' + p.id + '.d']));
})();
