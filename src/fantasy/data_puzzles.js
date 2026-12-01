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
    // front · 적 Lv73 (자동 승리 상한 74) · winners 22/720 canon 6/120 robust 4/4 naiveRobust 0/4
    { id: 'p6_1', ch: 6, seed: 3243510571, heroes: [{ id: 'mirror', lv: 40, tier: 0 }, { id: 'varda', lv: 40, tier: 0 }, { id: 'betty', lv: 40, tier: 0 }, { id: 'pip', lv: 40, tier: 0 }, { id: 'tuko', lv: 40, tier: 0 }, { id: 'arnaud', lv: 40, tier: 0 }],
      foes: [{ mon: 'skeleton', lv: 75, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 73, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 73, tier: 'mob', pos: 2 }, { mon: 'bat', lv: 73, tier: 'mob', pos: 3 }, { mon: 'spider', lv: 73, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['arnaud', 'pip', 'varda', 'mirror', 'betty'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2000 } },
    // boss_t · 적 Lv67 (자동 승리 상한 73) · winners 33/720 canon 5/120 robust 4/4 naiveRobust 0/4
    { id: 'p6_2', ch: 6, seed: 3260288190, heroes: [{ id: 'varda', lv: 40, tier: 0 }, { id: 'nadira', lv: 40, tier: 0 }, { id: 'mira', lv: 40, tier: 0 }, { id: 'page', lv: 40, tier: 0 }, { id: 'grom', lv: 40, tier: 0 }, { id: 'margo', lv: 40, tier: 0 }],
      foes: [{ mon: 'captain_rattle', lv: 67, tier: 'boss', pos: 0 }, { mon: 'skeleton', lv: 67, tier: 'escort', pos: 1 }, { mon: 'bat', lv: 67, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 67, tier: 'escort', pos: 3 }, { mon: 'bat', lv: 67, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['grom', 'margo', 'mira', 'page', 'varda'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2000 } },
    // heal · 적 Lv99 (자동 승리 상한 108) · winners 67/720 canon 12/120 robust 4/4 naiveRobust 0/4
    { id: 'p7_1', ch: 7, seed: 1154200240, heroes: [{ id: 'chomp', lv: 50, tier: 0 }, { id: 'gourmet', lv: 50, tier: 0 }, { id: 'torval', lv: 50, tier: 0 }, { id: 'halla', lv: 50, tier: 0 }, { id: 'brita', lv: 50, tier: 0 }, { id: 'jiji', lv: 50, tier: 0 }],
      foes: [{ mon: 'skeleton', lv: 101, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 99, tier: 'mob', pos: 1 }, { mon: 'shroom', lv: 99, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 99, tier: 'mob', pos: 3 }, { mon: 'spider', lv: 99, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['chomp', 'jiji', 'halla', 'gourmet', 'brita'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2400 } },
    // boss · 적 Lv120 (자동 승리 상한 123) · winners 12/720 canon 2/120 robust 4/4 naiveRobust 0/4
    { id: 'p7_2', ch: 7, seed: 1204533097, heroes: [{ id: 'mirror', lv: 50, tier: 0 }, { id: 'sira', lv: 50, tier: 0 }, { id: 'dozy', lv: 50, tier: 0 }, { id: 'gunhild', lv: 50, tier: 0 }, { id: 'egil', lv: 50, tier: 0 }, { id: 'eira', lv: 50, tier: 0 }],
      foes: [{ mon: 'elder_morel', lv: 120, tier: 'boss', pos: 0 }, { mon: 'slime', lv: 120, tier: 'escort', pos: 1 }, { mon: 'shroom', lv: 120, tier: 'escort', pos: 2 }, { mon: 'spider', lv: 120, tier: 'escort', pos: 3 }, { mon: 'shroom', lv: 120, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['gunhild', 'dozy', 'sira', 'mirror', 'eira'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2400 } },
    // mixed · 적 Lv81 (자동 승리 상한 97) · winners 100/720 canon 23/120 robust 4/4 naiveRobust 0/4
    { id: 'p8_1', ch: 8, seed: 4077539545, heroes: [{ id: 'chomp', lv: 60, tier: 0 }, { id: 'nina', lv: 60, tier: 0 }, { id: 'jiji', lv: 60, tier: 0 }, { id: 'arnaud', lv: 60, tier: 0 }, { id: 'moro', lv: 60, tier: 0 }, { id: 'pella', lv: 60, tier: 0 }],
      foes: [{ mon: 'golem', lv: 83, tier: 'strong', pos: 0 }, { mon: 'goblin', lv: 81, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 81, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 81, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 81, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['chomp', 'moro', 'arnaud', 'nina', 'pella'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2800 } },
    // boss_t · 적 Lv110 (자동 승리 상한 118) · winners 65/720 canon 9/120 robust 4/4 naiveRobust 0/4
    { id: 'p8_2', ch: 8, seed: 4027206688, heroes: [{ id: 'bram', lv: 60, tier: 0 }, { id: 'finn', lv: 60, tier: 0 }, { id: 'page', lv: 60, tier: 0 }, { id: 'sira', lv: 60, tier: 0 }, { id: 'moro', lv: 60, tier: 0 }, { id: 'miko', lv: 60, tier: 0 }],
      foes: [{ mon: 'rust_colossus', lv: 110, tier: 'boss', pos: 0 }, { mon: 'goblin', lv: 110, tier: 'escort', pos: 1 }, { mon: 'imp', lv: 110, tier: 'escort', pos: 2 }, { mon: 'imp', lv: 110, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 110, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['sira', 'finn', 'miko', 'moro', 'page'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 2800 } },
    // front · 적 Lv147 (자동 승리 상한 177) · winners 105/720 canon 16/120 robust 4/4 naiveRobust 0/4
    { id: 'p9_1', ch: 9, seed: 1659781237, heroes: [{ id: 'quill', lv: 70, tier: 1 }, { id: 'toby', lv: 70, tier: 1 }, { id: 'betty', lv: 70, tier: 1 }, { id: 'kiki', lv: 70, tier: 1 }, { id: 'varda', lv: 70, tier: 1 }, { id: 'gramps', lv: 70, tier: 1 }],
      foes: [{ mon: 'wolf', lv: 147, tier: 'mob', pos: 0 }, { mon: 'skeleton', lv: 147, tier: 'mob', pos: 1 }, { mon: 'bat', lv: 147, tier: 'mob', pos: 2 }, { mon: 'spider', lv: 147, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 147, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['gramps', 'varda', 'betty', 'kiki', 'quill'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 3200 } },
    // boss · 적 Lv163 (자동 승리 상한 184) · winners 57/720 canon 9/120 robust 4/4 naiveRobust 0/4
    { id: 'p9_2', ch: 9, seed: 360800171, heroes: [{ id: 'maren', lv: 70, tier: 1 }, { id: 'moro', lv: 70, tier: 1 }, { id: 'pella', lv: 70, tier: 1 }, { id: 'grom', lv: 70, tier: 1 }, { id: 'hallo', lv: 70, tier: 1 }, { id: 'kiki', lv: 70, tier: 1 }],
      foes: [{ mon: 'prince_snicker', lv: 163, tier: 'boss', pos: 0 }, { mon: 'skeleton', lv: 163, tier: 'escort', pos: 1 }, { mon: 'imp', lv: 163, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 163, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 163, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['maren', 'moro', 'hallo', 'pella', 'kiki'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 3200 } },
    // heal · 적 Lv226 (자동 승리 상한 233) · winners 16/720 canon 3/120 robust 4/4 naiveRobust 0/4
    { id: 'p10_1', ch: 10, seed: 122704794, heroes: [{ id: 'gramps', lv: 80, tier: 1 }, { id: 'nadira', lv: 80, tier: 1 }, { id: 'otto', lv: 80, tier: 1 }, { id: 'mirror', lv: 80, tier: 1 }, { id: 'heidel', lv: 80, tier: 1 }, { id: 'odd', lv: 80, tier: 1 }],
      foes: [{ mon: 'skeleton', lv: 228, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 226, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 226, tier: 'mob', pos: 2 }, { mon: 'shroom', lv: 226, tier: 'mob', pos: 3 }, { mon: 'spider', lv: 226, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['gramps', 'heidel', 'mirror', 'odd', 'otto'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 3600 } },
    // boss · 적 Lv208 (자동 승리 상한 215) · winners 13/720 canon 3/120 robust 4/4 naiveRobust 1/4
    { id: 'p10_2', ch: 10, seed: 105927175, heroes: [{ id: 'rashi', lv: 80, tier: 1 }, { id: 'nadira', lv: 80, tier: 1 }, { id: 'otto', lv: 80, tier: 1 }, { id: 'saphir', lv: 80, tier: 1 }, { id: 'dozy', lv: 80, tier: 1 }, { id: 'zara', lv: 80, tier: 1 }],
      foes: [{ mon: 'mudflat_horror', lv: 208, tier: 'boss', pos: 0 }, { mon: 'slime', lv: 208, tier: 'escort', pos: 1 }, { mon: 'spider', lv: 208, tier: 'escort', pos: 2 }, { mon: 'spider', lv: 208, tier: 'escort', pos: 3 }, { mon: 'spider', lv: 208, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['rashi', 'otto', 'nadira', 'dozy', 'saphir'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 3600 } },
    // mixed · 적 Lv270 (자동 승리 상한 280) · winners 49/720 canon 7/120 robust 4/4 naiveRobust 0/4
    { id: 'p11_1', ch: 11, seed: 1675131317, heroes: [{ id: 'ilva', lv: 90, tier: 2 }, { id: 'ole', lv: 90, tier: 2 }, { id: 'otto', lv: 90, tier: 2 }, { id: 'baku', lv: 90, tier: 2 }, { id: 'nadira', lv: 90, tier: 2 }, { id: 'nur', lv: 90, tier: 2 }],
      foes: [{ mon: 'golem', lv: 272, tier: 'strong', pos: 0 }, { mon: 'goblin', lv: 270, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 270, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 270, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 270, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['baku', 'ilva', 'nadira', 'nur', 'otto'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4000 } },
    // boss_t · 적 Lv212 (자동 승리 상한 238) · winners 76/720 canon 12/120 robust 4/4 naiveRobust 0/4
    { id: 'p11_2', ch: 11, seed: 1624798460, heroes: [{ id: 'page', lv: 90, tier: 2 }, { id: 'tuko', lv: 90, tier: 2 }, { id: 'zara', lv: 90, tier: 2 }, { id: 'mimi', lv: 90, tier: 2 }, { id: 'brita', lv: 90, tier: 2 }, { id: 'nur', lv: 90, tier: 2 }],
      foes: [{ mon: 'clock_warden', lv: 212, tier: 'boss', pos: 0 }, { mon: 'golem', lv: 212, tier: 'escort', pos: 1 }, { mon: 'imp', lv: 212, tier: 'escort', pos: 2 }, { mon: 'imp', lv: 212, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 212, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['zara', 'nur', 'page', 'mimi', 'brita'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4000 } },
    // front · 적 Lv265 (자동 승리 상한 275) · winners 15/720 canon 7/120 robust 4/4 naiveRobust 0/4
    { id: 'p12_1', ch: 12, seed: 316504496, heroes: [{ id: 'nina', lv: 100, tier: 2 }, { id: 'otto', lv: 100, tier: 2 }, { id: 'volg', lv: 100, tier: 2 }, { id: 'sira', lv: 100, tier: 2 }, { id: 'brita', lv: 100, tier: 2 }, { id: 'bram', lv: 100, tier: 2 }],
      foes: [{ mon: 'skeleton', lv: 267, tier: 'strong', pos: 0 }, { mon: 'wolf', lv: 265, tier: 'mob', pos: 1 }, { mon: 'spider', lv: 265, tier: 'mob', pos: 2 }, { mon: 'bat', lv: 265, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 265, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['sira', 'otto', 'brita', 'volg', 'bram'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4400 } },
    // boss_t · 적 Lv340 (자동 승리 상한 341) · winners 3/720 canon 1/120 robust 4/4 naiveRobust 0/4
    { id: 'p12_2', ch: 12, seed: 366837353, heroes: [{ id: 'torval', lv: 100, tier: 2 }, { id: 'arnaud', lv: 100, tier: 2 }, { id: 'jiji', lv: 100, tier: 2 }, { id: 'gourmet', lv: 100, tier: 2 }, { id: 'ilva', lv: 100, tier: 2 }, { id: 'page', lv: 100, tier: 2 }],
      foes: [{ mon: 'sand_wyrm', lv: 340, tier: 'boss', pos: 0 }, { mon: 'skeleton', lv: 340, tier: 'escort', pos: 1 }, { mon: 'spider', lv: 340, tier: 'escort', pos: 2 }, { mon: 'spider', lv: 340, tier: 'escort', pos: 3 }, { mon: 'spider', lv: 340, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['arnaud', 'page', 'ilva', 'gourmet', 'jiji'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4400 } },
    // heal · 적 Lv365 (자동 승리 상한 386) · winners 42/720 canon 6/120 robust 4/4 naiveRobust 0/4
    { id: 'p13_1', ch: 13, seed: 2405814827, heroes: [{ id: 'heidel', lv: 110, tier: 3 }, { id: 'pip', lv: 110, tier: 3 }, { id: 'orin', lv: 110, tier: 3 }, { id: 'quill', lv: 110, tier: 3 }, { id: 'yvette', lv: 110, tier: 3 }, { id: 'dozy', lv: 110, tier: 3 }],
      foes: [{ mon: 'skeleton', lv: 365, tier: 'mob', pos: 0 }, { mon: 'golem', lv: 365, tier: 'mob', pos: 1 }, { mon: 'shroom', lv: 365, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 365, tier: 'mob', pos: 3 }, { mon: 'spider', lv: 365, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['heidel', 'yvette', 'pip', 'dozy', 'orin'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4800 } },
    // boss · 적 Lv472 (자동 승리 상한 518) · winners 14/720 canon 1/120 robust 4/4 naiveRobust 0/4
    { id: 'p13_2', ch: 13, seed: 573715004, heroes: [{ id: 'orin', lv: 110, tier: 3 }, { id: 'gourmet', lv: 110, tier: 3 }, { id: 'grom', lv: 110, tier: 3 }, { id: 'maren', lv: 110, tier: 3 }, { id: 'dozy', lv: 110, tier: 3 }, { id: 'mirror', lv: 110, tier: 3 }],
      foes: [{ mon: 'frost_hulk', lv: 472, tier: 'boss', pos: 0 }, { mon: 'golem', lv: 472, tier: 'escort', pos: 1 }, { mon: 'bat', lv: 472, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 472, tier: 'escort', pos: 3 }, { mon: 'bat', lv: 472, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['grom', 'gourmet', 'maren', 'orin', 'dozy'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 4800 } },
    // mixed · 적 Lv353 (자동 승리 상한 372) · winners 38/720 canon 2/120 robust 4/4 naiveRobust 0/4
    { id: 'p14_1', ch: 14, seed: 3142700774, heroes: [{ id: 'mira', lv: 120, tier: 3 }, { id: 'rashi', lv: 120, tier: 3 }, { id: 'mirror', lv: 120, tier: 3 }, { id: 'gramps', lv: 120, tier: 3 }, { id: 'zara', lv: 120, tier: 3 }, { id: 'kasim', lv: 120, tier: 3 }],
      foes: [{ mon: 'golem', lv: 355, tier: 'strong', pos: 0 }, { mon: 'goblin', lv: 353, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 353, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 353, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 353, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['gramps', 'mira', 'kasim', 'zara', 'mirror'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 5200 } },
    // boss · 적 Lv254 (자동 승리 상한 327) · winners 83/720 canon 13/120 robust 4/4 naiveRobust 1/4
    { id: 'p14_2', ch: 14, seed: 3125923155, heroes: [{ id: 'odd', lv: 120, tier: 3 }, { id: 'yvette', lv: 120, tier: 3 }, { id: 'grom', lv: 120, tier: 3 }, { id: 'pawsley', lv: 120, tier: 3 }, { id: 'elaz', lv: 120, tier: 3 }, { id: 'mimi', lv: 120, tier: 3 }],
      foes: [{ mon: 'tinker_king', lv: 254, tier: 'boss', pos: 0 }, { mon: 'goblin', lv: 254, tier: 'escort', pos: 1 }, { mon: 'imp', lv: 254, tier: 'escort', pos: 2 }, { mon: 'imp', lv: 254, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 254, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['odd', 'yvette', 'grom', 'elaz', 'pawsley'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 5200 } },
    // front · 적 Lv445 (자동 승리 상한 489) · winners 45/720 canon 5/120 robust 4/4 naiveRobust 0/4
    { id: 'p15_1', ch: 15, seed: 1960162, heroes: [{ id: 'elaz', lv: 130, tier: 4 }, { id: 'mimi', lv: 120, tier: 3 }, { id: 'margo', lv: 130, tier: 4 }, { id: 'gourmet', lv: 130, tier: 4 }, { id: 'brita', lv: 130, tier: 4 }, { id: 'gunhild', lv: 130, tier: 4 }],
      foes: [{ mon: 'goblin', lv: 447, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 445, tier: 'mob', pos: 1 }, { mon: 'spider', lv: 445, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 445, tier: 'mob', pos: 3 }, { mon: 'bat', lv: 445, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['margo', 'elaz', 'gunhild', 'gourmet', 'brita'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 5600 } },
    // boss · 적 Lv412 (자동 승리 상한 485) · winners 146/720 canon 29/120 robust 4/4 naiveRobust 1/4
    { id: 'p15_2', ch: 15, seed: 917945064, heroes: [{ id: 'ole', lv: 130, tier: 4 }, { id: 'saphir', lv: 130, tier: 4 }, { id: 'pawsley', lv: 130, tier: 4 }, { id: 'dozy', lv: 130, tier: 4 }, { id: 'ilva', lv: 130, tier: 4 }, { id: 'bael', lv: 130, tier: 4 }],
      foes: [{ mon: 'nighthowl', lv: 412, tier: 'boss', pos: 0 }, { mon: 'wolf', lv: 412, tier: 'escort', pos: 1 }, { mon: 'spider', lv: 412, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 412, tier: 'escort', pos: 3 }, { mon: 'spider', lv: 412, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['dozy', 'ilva', 'ole', 'bael', 'pawsley'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 5600 } },
    // heal · 적 Lv510 (자동 승리 상한 559) · winners 33/720 canon 9/120 robust 4/4 naiveRobust 0/4
    { id: 'p16_1', ch: 16, seed: 1705163868, heroes: [{ id: 'sunny', lv: 140, tier: 4 }, { id: 'egil', lv: 140, tier: 4 }, { id: 'toby', lv: 120, tier: 3 }, { id: 'mirror', lv: 140, tier: 4 }, { id: 'gunhild', lv: 140, tier: 4 }, { id: 'dozy', lv: 140, tier: 4 }],
      foes: [{ mon: 'skeleton', lv: 510, tier: 'mob', pos: 0 }, { mon: 'skeleton', lv: 510, tier: 'mob', pos: 1 }, { mon: 'shroom', lv: 510, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 510, tier: 'mob', pos: 3 }, { mon: 'spider', lv: 510, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['gunhild', 'egil', 'mirror', 'sunny', 'dozy'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6000 } },
    // boss · 적 Lv369 (자동 승리 상한 480) · winners 108/720 canon 16/120 robust 4/4 naiveRobust 0/4
    { id: 'p16_2', ch: 16, seed: 1755496725, heroes: [{ id: 'halla', lv: 140, tier: 4 }, { id: 'brita', lv: 140, tier: 4 }, { id: 'miko', lv: 140, tier: 4 }, { id: 'moro', lv: 140, tier: 4 }, { id: 'pella', lv: 140, tier: 4 }, { id: 'bram', lv: 140, tier: 4 }],
      foes: [{ mon: 'spore_mother', lv: 369, tier: 'boss', pos: 0 }, { mon: 'imp', lv: 369, tier: 'escort', pos: 1 }, { mon: 'shroom', lv: 369, tier: 'escort', pos: 2 }, { mon: 'spider', lv: 369, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 369, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['brita', 'bram', 'halla', 'miko', 'pella'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6000 } },
    // mixed · 적 Lv655 (자동 승리 상한 665) · winners 16/720 canon 1/120 robust 4/4 naiveRobust 0/4
    { id: 'p17_1', ch: 17, seed: 1657384727, heroes: [{ id: 'hallo', lv: 150, tier: 5 }, { id: 'orin', lv: 150, tier: 5 }, { id: 'maren', lv: 150, tier: 5 }, { id: 'kiki', lv: 150, tier: 5 }, { id: 'chomp', lv: 150, tier: 5 }, { id: 'otto', lv: 150, tier: 5 }],
      foes: [{ mon: 'golem', lv: 657, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 655, tier: 'mob', pos: 1 }, { mon: 'bat', lv: 655, tier: 'mob', pos: 2 }, { mon: 'bat', lv: 655, tier: 'mob', pos: 3 }, { mon: 'bat', lv: 655, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['chomp', 'kiki', 'otto', 'hallo', 'maren'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6400 } },
    // boss_t · 적 Lv714 (자동 승리 상한 777) · winners 14/720 canon 5/120 robust 4/4 naiveRobust 0/4
    { id: 'p17_2', ch: 17, seed: 1674162346, heroes: [{ id: 'dozy', lv: 150, tier: 5 }, { id: 'bael', lv: 150, tier: 5 }, { id: 'pawsley', lv: 150, tier: 5 }, { id: 'page', lv: 150, tier: 5 }, { id: 'varda', lv: 150, tier: 5 }, { id: 'sunny', lv: 150, tier: 5 }],
      foes: [{ mon: 'bone_organist', lv: 714, tier: 'boss', pos: 0 }, { mon: 'golem', lv: 714, tier: 'escort', pos: 1 }, { mon: 'bat', lv: 714, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 714, tier: 'escort', pos: 3 }, { mon: 'bat', lv: 714, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['pawsley', 'page', 'varda', 'dozy', 'bael'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6400 } },
    // front · 적 Lv635 (자동 승리 상한 670) · winners 45/720 canon 5/120 robust 4/4 naiveRobust 0/4
    { id: 'p18_1', ch: 18, seed: 1693405121, heroes: [{ id: 'amperine', lv: 160, tier: 5 }, { id: 'dax', lv: 160, tier: 5 }, { id: 'nur', lv: 160, tier: 5 }, { id: 'gourmet', lv: 160, tier: 5 }, { id: 'otto', lv: 160, tier: 5 }, { id: 'chomp', lv: 160, tier: 5 }],
      foes: [{ mon: 'goblin', lv: 635, tier: 'mob', pos: 0 }, { mon: 'wolf', lv: 635, tier: 'mob', pos: 1 }, { mon: 'spider', lv: 635, tier: 'mob', pos: 2 }, { mon: 'bat', lv: 635, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 635, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['amperine', 'dax', 'gourmet', 'chomp', 'otto'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6800 } },
    // boss_t · 적 Lv556 (자동 승리 상한 611) · winners 42/720 canon 6/120 robust 4/4 naiveRobust 0/4
    { id: 'p18_2', ch: 18, seed: 2419069759, heroes: [{ id: 'betty', lv: 160, tier: 5 }, { id: 'page', lv: 160, tier: 5 }, { id: 'mimi', lv: 120, tier: 3 }, { id: 'rashi', lv: 160, tier: 5 }, { id: 'arnaud', lv: 160, tier: 5 }, { id: 'pawsley', lv: 160, tier: 5 }],
      foes: [{ mon: 'imp_banker', lv: 556, tier: 'boss', pos: 0 }, { mon: 'goblin', lv: 556, tier: 'escort', pos: 1 }, { mon: 'shroom', lv: 556, tier: 'escort', pos: 2 }, { mon: 'imp', lv: 556, tier: 'escort', pos: 3 }, { mon: 'shroom', lv: 556, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['rashi', 'pawsley', 'betty', 'arnaud', 'page'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 6800 } },
    // heal · 적 Lv715 (자동 승리 상한 789) · winners 27/720 canon 3/120 robust 4/4 naiveRobust 0/4
    { id: 'p19_1', ch: 19, seed: 2367279885, heroes: [{ id: 'ole', lv: 160, tier: 5 }, { id: 'nadira', lv: 170, tier: 6 }, { id: 'otto', lv: 170, tier: 6 }, { id: 'ima', lv: 170, tier: 6 }, { id: 'arnaud', lv: 170, tier: 6 }, { id: 'miko', lv: 170, tier: 6 }],
      foes: [{ mon: 'golem', lv: 717, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 715, tier: 'mob', pos: 1 }, { mon: 'shroom', lv: 715, tier: 'mob', pos: 2 }, { mon: 'spider', lv: 715, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 715, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['arnaud', 'nadira', 'miko', 'otto', 'ima'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 7200 } },
    // boss · 적 Lv641 (자동 승리 상한 752) · winners 73/720 canon 11/120 robust 4/4 naiveRobust 1/4
    { id: 'p19_2', ch: 19, seed: 2316947028, heroes: [{ id: 'pawsley', lv: 170, tier: 6 }, { id: 'dozy', lv: 170, tier: 6 }, { id: 'brita', lv: 170, tier: 6 }, { id: 'selim', lv: 170, tier: 6 }, { id: 'gunhild', lv: 170, tier: 6 }, { id: 'halla', lv: 160, tier: 5 }],
      foes: [{ mon: 'stormwing', lv: 641, tier: 'boss', pos: 0 }, { mon: 'wolf', lv: 641, tier: 'escort', pos: 1 }, { mon: 'bat', lv: 641, tier: 'escort', pos: 2 }, { mon: 'bat', lv: 641, tier: 'escort', pos: 3 }, { mon: 'bat', lv: 641, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['pawsley', 'selim', 'brita', 'gunhild', 'dozy'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 7200 } },
    // mixed · 적 Lv698 (자동 승리 상한 782) · winners 28/720 canon 3/120 robust 4/4 naiveRobust 0/4
    { id: 'p20_1', ch: 20, seed: 3794175313, heroes: [{ id: 'egil', lv: 160, tier: 5 }, { id: 'oswin', lv: 180, tier: 6 }, { id: 'kiki', lv: 180, tier: 6 }, { id: 'hallo', lv: 180, tier: 6 }, { id: 'finn', lv: 120, tier: 3 }, { id: 'gramps', lv: 180, tier: 6 }],
      foes: [{ mon: 'wolf', lv: 700, tier: 'strong', pos: 0 }, { mon: 'skeleton', lv: 698, tier: 'mob', pos: 1 }, { mon: 'imp', lv: 698, tier: 'mob', pos: 2 }, { mon: 'imp', lv: 698, tier: 'mob', pos: 3 }, { mon: 'imp', lv: 698, tier: 'mob', pos: 4 }],
      auto: true, solution: { team: ['gramps', 'oswin', 'egil', 'kiki', 'hallo'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 7600 } },
    // boss_t · 적 Lv573 (자동 승리 상한 634) · winners 72/720 canon 12/120 robust 4/4 naiveRobust 0/4
    { id: 'p20_2', ch: 20, seed: 3743842456, heroes: [{ id: 'sira', lv: 180, tier: 6 }, { id: 'torval', lv: 180, tier: 6 }, { id: 'bram', lv: 180, tier: 6 }, { id: 'volg', lv: 180, tier: 6 }, { id: 'kiki', lv: 180, tier: 6 }, { id: 'page', lv: 180, tier: 6 }],
      foes: [{ mon: 'idle_tyrant', lv: 573, tier: 'boss', pos: 0 }, { mon: 'wolf', lv: 573, tier: 'escort', pos: 1 }, { mon: 'imp', lv: 573, tier: 'escort', pos: 2 }, { mon: 'imp', lv: 573, tier: 'escort', pos: 3 }, { mon: 'imp', lv: 573, tier: 'escort', pos: 4 }],
      auto: true, solution: { team: ['page', 'torval', 'kiki', 'sira', 'volg'], inputs: [], auto: true }, reward: { dia: 50, flyer: 1, gold: 7600 } },
  ];
  FD.PUZZLE = Object.fromEntries(FD.PUZZLES.map(p => [p.id, p]));
  FD.addTextKeys(FD.PUZZLES.flatMap(p => ['fan.pz.' + p.id, 'fan.pz.' + p.id + '.d']));
})();
