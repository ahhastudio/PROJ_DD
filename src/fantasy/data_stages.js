'use strict';
// 캠페인 20장 — 스테이지 목록 · 적 구성 · 권장 전투력 곡선 · 몬스터 · 장 보스.
// 몬스터 키는 그림 키(Task 10)와 같다. 보스는 기본 몸통(body)을 변형해 그리고, 이름은 fan.mon.<key>.
(() => {
  const FD = G.FD;

  // 장마다 스테이지 수: 1장 12 · 2장 28 · 3장 36 · 4장부터 40 → 합 756
  FD.CHAPTERS = 20;
  FD.chapterSize = ch => (ch === 1 ? 12 : ch === 2 ? 28 : ch === 3 ? 36 : 40);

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
  FD.BOSS_MUL = { hp: 5, atk: 1.6, def: 1.4 };
  FD.BOSSES = {};
  for (const [key, body, pattern, kit] of BOSS) {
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

  // 권장 전투력: 스테이지마다 0.95%, 장이 바뀔 때 4% 더(장 경계의 벽). 봇으로 맞춘다.
  FD.POWER = { base: 600, perStage: 1.0095, perChapter: 1.04 };
  FD.stagePower = id => {
    const i = FD.stageIndex(id);
    if (i < 0) return 0;
    const ch = LIST[i].ch;
    return Math.round(FD.POWER.base * Math.pow(FD.POWER.perStage, i) * Math.pow(FD.POWER.perChapter, ch - 1));
  };

  // 적 구성: 2명에서 시작해 4스테이지마다 1명씩 늘어 5명. 앞줄(0,1)은 탱커 · 전사를 먼저 세운다.
  // tier: mob 보통 · strong 강적(정예 스테이지 · 보스 호위) · boss 장 보스
  FD.TIER_MUL = { mob: 1, strong: 1.6, boss: 1 };   // boss는 BOSS_MUL이 이미 들어 있다
  FD.stageEnemies = id => {
    const i = FD.stageIndex(id);
    if (i < 0) return null;
    const s = LIST[i], pool = FD.chapterPool(s.ch), fac = FD.chapterFaction(s.ch);
    const lv = 1 + Math.floor(i / 3);
    const n = s.boss ? 5 : Math.min(5, 2 + Math.floor(i / 4));
    const melee = pool.filter(k => ['tank', 'warrior'].includes(FD.MONSTERS[k].role));
    const ranged = pool.filter(k => !melee.includes(k));
    const out = [];
    for (let pos = 0; pos < n; pos++) {
      const want = pos < 2 ? (melee.length ? melee : pool) : (ranged.length ? ranged : pool);
      const mon = want[(s.st + pos) % want.length];
      out.push({ mon, lv, tier: 'mob', pos, faction: fac });
    }
    if (s.boss) {
      out[0] = { mon: FD.BOSS_KEYS[s.ch - 1], lv: lv + 5, tier: 'boss', pos: 0, faction: fac };
      for (let k = 1; k < out.length; k++) out[k].tier = 'strong';
    } else if (s.elite) {
      out[0].tier = 'strong'; out[0].lv = lv + 2;
    }
    return out;
  };

  // 몬스터 능력치(레벨 · 등급 반영). 성장 계수는 봇으로 맞춘다.
  FD.MON_GROWTH = 0.10;
  FD.monsterStats = (key, lv, tier) => {
    const m = FD.MONSTERS[key] || FD.BOSSES[key];
    if (!m) return null;
    const g = (1 + FD.MON_GROWTH * (lv - 1)) * (FD.TIER_MUL[tier] || 1);
    return { hp: Math.round(m.base.hp * g), atk: Math.round(m.base.atk * g), def: Math.round(m.base.def * g), spd: m.base.spd, crit: 0.05 };
  };

  FD.addTextKeys(FD.MONSTER_KEYS.concat(FD.BOSS_KEYS).map(k => 'fan.mon.' + k));
  FD.addTextKeys(Array.from({ length: FD.CHAPTERS }, (_, k) => 'fan.ch.' + (k + 1)));
  FD.addTextKeys(FD.BOSS_PATTERNS.map(p => 'fan.pat.' + p));
})();
