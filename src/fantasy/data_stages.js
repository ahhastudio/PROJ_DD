'use strict';
// 캠페인 20장 — 스테이지 목록 · 적 구성 · 권장 전투력 곡선 · 몬스터 · 장 보스.
// 몬스터 키는 그림 키(Task 10)와 같다. 보스는 기본 몸통(body)을 변형해 그리고, 이름은 fan.mon.<key>.
(() => {
  const FD = G.FD;

  // 장마다 스테이지 수: 1장 15 · 2장 25 · 3장 35 · 4장부터 45 → 합 840
  FD.CHAPTERS = 20;
  FD.chapterSize = ch => (ch === 1 ? 15 : ch === 2 ? 25 : ch === 3 ? 35 : 45);

  // 기본 몬스터 9종(1레벨 능력치). 키트는 궁극기 | 액티브 두 개.
  FD.MONSTER_KEYS = ['slime', 'goblin', 'wolf', 'bat', 'spider', 'skeleton', 'shroom', 'golem', 'imp'];
  const MON = {
    slime:    ['tank',    'str', { hp: 1200, atk: 45,  def: 30, spd: 80 },  'dmg@front*1.6 spd_down@front*0.2/3 | dmg@front*1.1'],
    goblin:   ['warrior', 'agi', { hp: 800,  atk: 85,  def: 20, spd: 105 }, 'multi_hit@front*0.6#3 | dmg@weak*1.2'],
    wolf:     ['warrior', 'agi', { hp: 900,  atk: 90,  def: 22, spd: 115 }, 'dmg@weak*2 bleed@weak*0.2/4 | dmg@front*1.2'],
    bat:      ['ranger',  'agi', { hp: 600,  atk: 80,  def: 12, spd: 125 }, 'lifesteal@self*0.3/5 multi_hit@rand*0.5#4 | dmg@back*1.1'],
    spider:   ['ranger',  'agi', { hp: 650,  atk: 85,  def: 15, spd: 105 }, 'poison@foes*0.2/6 | spd_down@back*0.2/3 dmg@back*1'],
    skeleton: ['warrior', 'str', { hp: 950,  atk: 80,  def: 35, spd: 95 },  'dmg@front*1.8 | ~10 undying@self/3'],
    shroom:   ['support', 'int', { hp: 750,  atk: 55,  def: 18, spd: 95 },  'heal@allies*1.2 | blind@front*0.2/3'],
    golem:    ['tank',    'str', { hp: 1600, atk: 50,  def: 55, spd: 70 },  'stun@front/1.5 dmg@front*1.4 | guard@self*0.3/4'],
    imp:      ['mage',    'int', { hp: 620,  atk: 95,  def: 14, spd: 100 }, 'burn@foes*0.25/5 dmg@foes*1 | dmg@rand*1.3'],
  };
  FD.MONSTERS = {};
  for (const k of FD.MONSTER_KEYS) {
    const [role, type, base, kit] = MON[k];
    FD.MONSTERS[k] = { key: k, role, type, base, skills: FD.parseKit(kit) };
  }

  // 장 보스 20(장 순서). pattern = 고유 패턴(무적 · 소환 · 광폭 · 보호막) — 처리는 전투 쪽.
  FD.BOSS_PATTERNS = ['invuln', 'summon', 'enrage', 'shield'];
  const BOSS = [
    ['jelly_king',      'slime',    'shield',  'shield@self*4/8 dmg@foes*1.2 | spd_down@front*0.3/3 dmg@front*1.2'],
    ['chief_tuktuk',    'goblin',   'summon',  'multi_hit@foes*0.6#3 | atk_up@allies*0.15/6'],
    ['silvermane',      'wolf',     'enrage',  'dmg@weak*2.6 bleed@weak*0.3/5 | ~6 dodge@self*0.3/3'],
    ['baron_flutter',   'bat',      'invuln',  'lifesteal@self*0.4/6 multi_hit@foes*0.5#3 | blind@foes*0.2/3'],
    ['queen_spindle',   'spider',   'summon',  'poison@foes*0.3/8 spd_down@foes*0.2/5 | stun@back/1.5'],
    ['captain_rattle',  'skeleton', 'shield',  'dmg@row_f*2 knockback@front*0.5/1 | undying@self/4'],
    ['elder_morel',     'shroom',   'summon',  'heal@allies*2 blind@foes*0.3/4 | poison@front*0.3/5'],
    ['rust_colossus',   'golem',    'invuln',  'stun@row_f/2 dmg@row_f*1.6 | guard@self*0.4/5'],
    ['prince_snicker',  'imp',      'enrage',  'burn@foes*0.35/6 dmg@foes*1.3 | silence@back/2'],
    ['mudflat_horror',  'slime',    'enrage',  'dmg@foes*1.5 spd_down@foes*0.3/5 | pull@back/1.5'],
    ['clock_warden',    'golem',    'shield',  'freeze@rand/2 dmg@foes*1.2 | energy_drain@foes*150'],
    ['sand_wyrm',       'spider',   'invuln',  'dmg@row_b*2 poison@row_b*0.3/6 | knockback@front*1/1'],
    ['frost_hulk',      'golem',    'enrage',  'freeze@row_f/2 dmg@foes*1.4 | def_up@self*0.3/6'],
    ['tinker_king',     'goblin',   'summon',  'chain@rand*1.4#5 | decoy@self*3/8'],
    ['nighthowl',       'wolf',     'enrage',  'dmg@weak*3 execute@weak*1.5%0.3 | atk_up@self*0.2/6'],
    ['spore_mother',    'shroom',   'summon',  'poison@foes*0.4/8 heal_block@foes/5 | heal@allies*1.5'],
    ['bone_organist',   'skeleton', 'shield',  'silence@foes/2 dmg@foes*1.4 | shield@allies*1.5/6'],
    ['imp_banker',      'imp',      'invuln',  'energy_drain@foes*250 dmg@foes*1.5 | mark@strong*0.25/6'],
    ['stormwing',       'bat',      'enrage',  'chain@rand*1.6#6 spd_up@self*0.3/6 | stun@rand/1.5'],
    ['idle_tyrant',     'imp',      'invuln',  'true_dmg@foes*1.8 dispel@foes#2 | ~6 stun@back/2 dmg@back*1.5'],
  ];
  FD.BOSS_KEYS = BOSS.map(b => b[0]);
  // 거대 마수 사냥 4종: FD.BOSSES에는 있지만 BOSS_KEYS(장 보스 20)에는 넣지 않는다 → 캠페인 구성 · 레벨 맞춤은 그대로
  const HUNT = [
    ['moss_titan',   'golem', 'enrage',  'stun@row_f/2 dmg@row_f*1.5 | heal@self*1.2'],
    ['dusk_moth',    'bat',   'invuln',  'blind@foes*0.2/4 multi_hit@foes*0.5#3 | lifesteal@self*0.4/6'],
    ['brood_matron', 'spider','summon',  'poison@foes*0.35/8 dmg@back*1.6 | spd_down@foes*0.25/5'],
    ['cinder_lord',  'imp',   'shield',  'burn@foes*0.4/6 dmg@foes*1.3 | shield@self*3/8'],
  ];
  FD.HUNT_KEYS = HUNT.map(b => b[0]);
  FD.BOSS_MUL = { hp: 2.5, atk: 1.3, def: 1.2 };
  FD.BOSSES = {};
  for (const [key, body, pattern, kit] of BOSS) {
    const m = FD.MONSTERS[body], b = m.base;
    FD.BOSSES[key] = {
      key, body, pattern, role: m.role, type: m.type,
      base: { hp: Math.round(b.hp * FD.BOSS_MUL.hp), atk: Math.round(b.atk * FD.BOSS_MUL.atk), def: Math.round(b.def * FD.BOSS_MUL.def), spd: b.spd },
      skills: FD.parseKit(kit),
    };
  }

  for (const [key, body, pattern, kit] of HUNT) {
    const m = FD.MONSTERS[body], b = m.base;
    FD.BOSSES[key] = {
      key, body, pattern, role: m.role, type: m.type,
      base: { hp: Math.round(b.hp * FD.BOSS_MUL.hp), atk: Math.round(b.atk * FD.BOSS_MUL.atk), def: Math.round(b.def * FD.BOSS_MUL.def), spd: b.spd },
      skills: FD.parseKit(kit),
    };
  }

  // 장마다 나오는 몬스터 무리. 적 진영은 장 지방을 따라 tide → cog → dune → frost 순환.
  const POOLS = [
    ['slime', 'shroom'], ['goblin', 'slime', 'wolf'], ['wolf', 'goblin', 'bat'], ['bat', 'spider', 'slime'],
    ['spider', 'bat', 'goblin'], ['skeleton', 'slime', 'bat'], ['shroom', 'spider', 'slime'], ['golem', 'goblin', 'imp'],
    ['imp', 'bat', 'skeleton'], ['slime', 'skeleton', 'spider'], ['golem', 'imp', 'goblin'], ['spider', 'wolf', 'skeleton'],
    ['golem', 'wolf', 'bat'], ['goblin', 'golem', 'imp'], ['wolf', 'bat', 'spider'], ['shroom', 'spider', 'imp'],
    ['skeleton', 'golem', 'bat'], ['imp', 'goblin', 'shroom'], ['bat', 'golem', 'wolf'], ['imp', 'skeleton', 'golem', 'wolf'],
  ];
  FD.chapterPool = ch => POOLS[ch - 1];
  FD.chapterFaction = ch => FD.BASE_FACTIONS[(ch - 1) % 4];

  // 스테이지 목록(한 번만 만든다)
  let LIST = null, INDEX = null;
  FD.stageList = () => {
    if (!LIST) {
      LIST = []; INDEX = {};
      for (let ch = 1; ch <= FD.CHAPTERS; ch++) {
        const n = FD.chapterSize(ch);
        for (let st = 1; st <= n; st++) {
          const boss = st === n;
          const s = { ch, st, id: ch + '-' + st, boss, elite: st % 4 === 0 && !boss };
          INDEX[s.id] = LIST.length;
          LIST.push(s);
        }
      }
    }
    return LIST.map(s => Object.assign({}, s));
  };
  FD.stageIndex = id => { if (!INDEX) FD.stageList(); return id in INDEX ? INDEX[id] : -1; };

  // 권장 전투력 = 실제 적 무리의 전투력(영웅 전투력과 같은 식 FD.powerOf) × 보정.
  //   예전 곡선(base × 1.0095^i)은 적 능력치와 따로 놀아 1장에선 3배 넘게 낮고 20장에선 20배 넘게 높았다.
  //   보정 REC: 같은 전투력이면 적이 스킬 · 패턴만큼 조금 더 세다(봇 · 시험으로 맞춤) → 권장의 1.1배면 대체로 이긴다.
  //   정예 · 보스는 앞뒤보다 높다(그 뒤 스테이지는 다시 조금 낮을 수 있다). 장 보스끼리는 늘 오른다.
  FD.powerOf = s => Math.round((s.hp || 0) / 10 + (s.atk || 0) * 2 + (s.def || 0) * 3 + (s.spd || 0));
  FD.REC = { mob: 1.1, boss: 1.2 };
  FD.enemyPower = id => (FD.stageEnemies(id) || []).reduce((p, e) => p + FD.powerOf(FD.monsterStats(e.mon, e.lv, e.tier)), 0);
  let REC_CACHE = null;
  FD.resetPower = () => { REC_CACHE = null; };   // 곡선 상수를 바꾼 뒤(봇 조정) 다시 계산
  FD.stagePower = id => {
    const i = FD.stageIndex(id);
    if (i < 0) return 0;
    if (!REC_CACHE) {
      REC_CACHE = [];
      for (const s of LIST) REC_CACHE.push(Math.round(FD.enemyPower(s.id) * (s.boss ? FD.REC.boss : FD.REC.mob)));
    }
    return REC_CACHE[i];
  };

  // 적 구성: 2명에서 시작해 4스테이지마다 1명씩 늘어 5명. 앞줄(0,1)은 탱커 · 전사를 먼저 세운다.
  // tier: mob 보통 · strong 강적(정예 스테이지 앞자리) · escort 보스 호위 · boss 장 보스
  //   호위가 strong(1.6)이던 때는 보스 스테이지가 앞 스테이지의 2배라 며칠짜리 벽이 됐다 → 호위는 따로 둔다
  FD.TIER_MUL = { mob: 1, strong: 1.6, escort: 1, boss: 1 };   // boss는 BOSS_MUL이 이미 들어 있다
  FD.BOSS_LV = 2;   // 보스 레벨 = 스테이지 레벨 + 이것
  // 기준 레벨 = base + perStage × 순번 + perChapter × (장 − 1). 장이 바뀔 때 perChapter만큼 뛴다(장 경계의 벽).
  // 실제 적 레벨은 "몬스터 9종 평균 한 마리가 기준 레벨일 때의 전투력 × 마릿수"에 맞춰 무리마다 고른다.
  //   → 골렘처럼 전투력이 무거운 무리의 장은 레벨이 조금 낮고, 가벼운 무리는 조금 높다(장마다 벽 높이가 고르다).
  FD.ENEMY_LV = { base: 1, perStage: 0.4, perChapter: 7.5 };   // 봇으로 맞춤(2026-12-04, 장 15 · 25 · 35 · 45): 엔딩 중앙 8~9일째
  const noSpd = b => b.hp / 10 + b.atk * 2 + b.def * 3;   // 전투력 식에서 레벨을 타는 부분(속도는 고정)
  // set = 몬스터 9종 또는 장 보스 20종(보스도 몸통마다 무게가 달라 같은 방법으로 고른다)
  const avg = (set, f) => set.KEYS.reduce((a, k) => a + f(set.MAP[k].base), 0) / set.KEYS.length;
  const MOBS = { KEYS: FD.MONSTER_KEYS, MAP: FD.MONSTERS }, BOSS_SET = { KEYS: FD.BOSS_KEYS, MAP: FD.BOSSES };
  const fitLv = (mons, ref, set = MOBS) => {
    const A = avg(set, noSpd), S = avg(set, b => b.spd), gRef = 1 + FD.MON_GROWTH * (ref - 1);
    let a = 0, sp = 0;
    for (const k of mons) { a += noSpd(set.MAP[k].base); sp += set.MAP[k].base.spd; }
    const g = (mons.length * (A * gRef + S) - sp) / a;
    return Math.max(1, Math.round(1 + (g - 1) / FD.MON_GROWTH));
  };
  // 적 구성 본체. s = {ch, st, boss, elite}, i = 무리 수를 정하는 순번, ref = 기준 레벨, fac = 적 진영 표시(첨탑도 쓴다)
  FD.enemiesFor = (s, i, ref, fac) => {
    const pool = FD.chapterPool(s.ch);
    const n = s.boss ? 5 : Math.min(5, 2 + Math.floor(i / 4));
    const melee = pool.filter(k => ['tank', 'warrior'].includes(FD.MONSTERS[k].role));
    const ranged = pool.filter(k => !melee.includes(k));
    const out = [];
    for (let pos = 0; pos < n; pos++) {
      const want = pos < 2 ? (melee.length ? melee : pool) : (ranged.length ? ranged : pool);
      const mon = want[(s.st + pos) % want.length];
      out.push({ mon, lv: 0, tier: 'mob', pos, faction: fac });
    }
    const lv = fitLv((s.boss ? out.slice(1) : out).map(e => e.mon), ref);   // 보스 스테이지는 호위 넷만으로 맞춘다
    for (const e of out) e.lv = lv;
    if (s.boss) {
      out[0] = { mon: FD.BOSS_KEYS[s.ch - 1], lv: fitLv([FD.BOSS_KEYS[s.ch - 1]], ref + FD.BOSS_LV, BOSS_SET), tier: 'boss', pos: 0, faction: fac };
      for (let k = 1; k < out.length; k++) out[k].tier = 'escort';
    } else if (s.elite) {
      out[0].tier = 'strong'; out[0].lv = lv + 2;
    }
    return out;
  };
  FD.stageEnemies = id => {
    const i = FD.stageIndex(id);
    if (i < 0) return null;
    const s = LIST[i], E = FD.ENEMY_LV, ref = E.base + E.perStage * i + E.perChapter * (s.ch - 1);
    const list = FD.enemiesFor(s, i, ref, FD.chapterFaction(s.ch));
    return i === 0 ? list.slice(0, 1) : list;   // 1-1은 튜토리얼: 영웅 하나로 시작하니 적도 한 마리
  };

  // 몬스터 능력치(레벨 · 등급 반영). 성장 계수는 봇으로 맞춘다.
  FD.MON_GROWTH = 0.10;
  FD.monsterStats = (key, lv, tier) => {
    const m = FD.MONSTERS[key] || FD.BOSSES[key];
    if (!m) return null;
    const g = (1 + FD.MON_GROWTH * (lv - 1)) * (FD.TIER_MUL[tier] || 1);
    return { hp: Math.round(m.base.hp * g), atk: Math.round(m.base.atk * g), def: Math.round(m.base.def * g), spd: m.base.spd, crit: 0.05 };
  };

  FD.addTextKeys(FD.MONSTER_KEYS.concat(FD.BOSS_KEYS, FD.HUNT_KEYS).map(k => 'fan.mon.' + k));
  FD.addTextKeys(Array.from({ length: FD.CHAPTERS }, (_, k) => 'fan.ch.' + (k + 1)));
  FD.addTextKeys(FD.BOSS_PATTERNS.map(p => 'fan.pat.' + p));
})();
