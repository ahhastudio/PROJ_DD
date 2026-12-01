'use strict';
// 영웅 60명 — 진영 × 칸 표. 이름 · 소개 · 스킬 이름은 언어 파일(fan.hero.<id> · fan.bio.<id> · fan.sk.<id>.<n>).
// 키트는 data_skills의 parseKit 문법: 궁극기 | 액티브 | 지속 | 지속.
// 같은 역할 · 진영 안에서는 부품 조합이 겹치지 않는다(시험이 확인).
(() => {
  const FD = G.FD;
  // [id, 진영, 역할, 유형, 등급, 키트]
  const T = [
    // ── 조수 연합 (tide): 항구 · 뱃사람 ──
    ['bram',   'tide', 'tank',    'str', 'ssr', 'taunt@self/4 shield@self*3/6 | knockback@front*1.2/1 | !hurt reflect@self*0.15/3%0.3 | !low guard@self*0.3/8'],
    ['sunny',  'tide', 'tank',    'str', 'sr',  'shield@allies*1.2/6 taunt@self/3 | dmg@front*1.3 atk_down@front*0.15/4 | !start def_up@self*0.2/99 | !low regen@self*0.3/6'],
    ['moro',   'tide', 'warrior', 'str', 'ssr', 'pull@back/1.5 dmg@back*2.4 | dmg@front*1.6 bleed@front*0.2/4 | !kill atk_up@self*0.1/99 | !start dispel@front#1'],
    ['kiki',   'tide', 'warrior', 'agi', 'ssr', 'dmg@weak*3 execute@weak*1%0.3 | ~6 blind@front*0.4/3 dmg@front*1 | !attack bleed@front*0.15/3%0.3 | !start dodge@self*0.25/10'],
    ['pella',  'tide', 'ranger',  'agi', 'ssr', 'multi_hit@rand*0.6#6 | dmg@back*1.5 | !start spd_up@self*0.2/99 | !attack mark@front*0.1/3%0.25'],
    ['orin',   'tide', 'ranger',  'agi', 'ssr', 'pierce@back*3.2 | ~6 charge@self*2.5 | !start crit_up@self*0.1/99 | !attack execute@weak*0.6%0.25'],
    ['toby',   'tide', 'ranger',  'agi', 'r',   'multi_hit@rand*0.5#4 | dmg@front*1.1 spd_down@front*0.1/3 | !start dodge@self*0.1/99 | !start atk_up@self*0.05/99'],
    ['maren',  'tide', 'mage',    'int', 'ssr', 'stun@foes/2 dmg@foes*1.4 | splash@rand*1.6 | !start def_up@allies*0.1/15 | !attack def_down@front*0.15/4%0.3'],
    ['oswin',  'tide', 'mage',    'int', 'ssr', 'dmg@foes*1.8 spd_down@foes*0.25/5 | knockback@front*1.4/1 | !start energy_up@allies*150 | !hurt energy_up@self*60'],
    ['nina',   'tide', 'mage',    'int', 'r',   'dmg@foes*1.2 | dmg@weak*1.3 | !start crit_up@self*0.05/99 | !low dodge@self*0.3/5'],
    ['hallo',  'tide', 'support', 'int', 'ssr', 'heal@allies*1.8 atk_up@allies*0.15/8 | spd_up@allies*0.15/6 | !start energy_up@allies*100 | !low regen@allies*0.2/8'],
    ['dora',   'tide', 'support', 'int', 'sr',  'heal@ally_weak*3.5 | shield@ally_weak*1.5/5 | !attack cleanse@ally_weak%0.2 | !start regen@allies*0.05/20'],
    // ── 태엽 공방 (cog): 발명가 · 기계 ──
    ['heidel', 'cog', 'tank',    'str', 'ssr', 'dmg@foes*1.2 taunt@self/4 | stun@front/1.5 dmg@front*1.1 | !start guard@self*0.2/99 | !low shield@self*4/8'],
    ['grom',   'cog', 'tank',    'str', 'sr',  'shield@allies*1.5/6 | dmg@front*1.4 | !hurt reflect@self*0.2/3%0.25 | !low undying@self/4'],
    ['yvette', 'cog', 'warrior', 'str', 'ssr', 'multi_hit@row_f*0.7#4 bleed@row_f*0.2/5 | dmg@front*1.8 | !start spd_up@self*0.15/99 | !attack bleed@front*0.15/3%0.3'],
    ['pip',    'cog', 'warrior', 'agi', 'ssr', 'multi_hit@back*0.9#5 | ~6 dmg@back*1.6 | !low spd_up@self*0.4/8 | !low heal@self*2.5'],
    ['varda',  'cog', 'ranger',  'agi', 'ssr', 'dmg@foes*2 | splash@front*1.5 | !start crit_up@self*0.15/99 | !attack energy_up@self*40'],
    ['mira',   'cog', 'ranger',  'agi', 'ssr', 'dmg@row_b*2.4 | silence@back/3 dmg@back*1 | !start dodge@self*0.2/99 | !start mark@back*0.15/10'],
    ['dax',    'cog', 'ranger',  'agi', 'sr',  'multi_hit@rand*0.5#8 | dmg@front*1.2 spd_down@front*0.2/4 | !start atk_up@self*0.12/99 | !kill heal@self*1.5'],
    ['amperine', 'cog', 'mage',  'int', 'ssr', 'chain@rand*1.6#5 | stun@rand/1%0.5 dmg@rand*1.2 | !start guard@self*0.15/99 | !kill energy_up@self*250'],
    ['lu',     'cog', 'mage',    'int', 'ssr', 'dmg@foes*1.6 burn@foes*0.25/6 | def_down@front*0.25/5 dmg@front*1.2 | !start crit_up@self*0.12/99 | !hurt dodge@self*0.3/3%0.2'],
    ['quill',  'cog', 'mage',    'int', 'r',   'dmg@foes*1.1 | dmg@rand*1.4 | !start energy_up@self*200 | !kill atk_up@self*0.05/99'],
    ['odd',    'cog', 'support', 'int', 'ssr', 'energy_up@allies*250 spd_up@allies*0.2/6 | ~10 freeze@strong/2.5 | !low heal@allies*1.2 | !attack dispel@front#1%0.2'],
    ['betty',  'cog', 'support', 'int', 'sr',  'heal@allies*1.4 shield@allies*0.8/5 | heal@ally_weak*2.4 | !start decoy@self*2/10 | !hurt regen@self*0.1/4%0.3'],
    // ── 모래 상단 (dune): 사막 대상 ──
    ['baku',   'dune', 'tank',    'str', 'ssr', 'dmg@row_f*1.4 stun@row_f/1.5 | atk_down@strong*0.2/5 | !start def_up@self*0.25/99 | !start shield@allies*0.8/8'],
    ['zara',   'dune', 'tank',    'str', 'ssr', 'dmg@front*2 poison@front*0.3/6 | ~10 stun@front/1.5 pull@back/1 | !start guard@self*0.25/99 | !low regen@self*0.4/8'],
    ['tuko',   'dune', 'tank',    'str', 'r',   'shield@self*2/6 taunt@self/3 | dmg@front*1.1 | !start def_up@self*0.1/99 | !low guard@self*0.2/5'],
    ['nadira', 'dune', 'warrior', 'agi', 'ssr', 'multi_hit@foes*0.5#3 | dmg@back*1.9 | !start dodge@self*0.2/99 | !attack execute@front*0.5%0.3'],
    ['rashi',  'dune', 'warrior', 'str', 'sr',  'dmg@front*2.6 | stun@front/1.2 dmg@front*0.8 | !start lifesteal@self*0.15/99 | !low undying@self/3'],
    ['selim',  'dune', 'ranger',  'agi', 'ssr', 'dmg@weak*2.6 execute@weak*1.2%0.35 | dmg@back*1.4 | !start crit_up@self*0.12/99 | !start mark@weak*0.2/8'],
    ['mimi',   'dune', 'ranger',  'agi', 'r',   'dmg@rand*1.6 | blind@front*0.2/3 | !start spd_up@self*0.05/99 | !low heal@self*1.5'],
    ['elaz',   'dune', 'mage',    'int', 'ssr', 'blind@foes*0.35/5 decoy@self*2.5/8 | dmg@back*1.7 | !start dodge@allies*0.08/15 | !attack dispel@rand#1%0.25'],
    ['saphir', 'dune', 'mage',    'int', 'ssr', 'dmg@foes*1.5 bleed@foes*0.2/6 | burn@rand*0.4/5 dmg@rand*1 | !hurt reflect@self*0.2/3%0.3 | !start atk_up@self*0.15/99'],
    ['ima',    'dune', 'mage',    'int', 'ssr', 'poison@foes*0.35/8 | stun@front/2 | !hurt cleanse@self%0.3 | !attack heal_block@front/4%0.3'],
    ['kasim',  'dune', 'support', 'int', 'ssr', 'atk_up@allies*0.2/8 spd_up@allies*0.1/8 | blind@foes*0.25/3 | !start regen@allies*0.06/15 | !kill energy_up@allies*80'],
    ['nur',    'dune', 'support', 'int', 'sr',  'heal@allies*2.2 | heal@ally_weak*1.8 cleanse@ally_weak | !start shield@allies*0.6/8 | !low heal@allies*1'],
    // ── 서리 고원 (frost): 산악 부족 ──
    ['gunhild', 'frost', 'tank',    'str', 'ssr', 'stun@row_f/2 taunt@self/4 | knockback@front*1.3/1 | !start def_up@self*0.2/99 | !low decoy@self*3/8'],
    ['ole',     'frost', 'tank',    'str', 'sr',  'freeze@front/2.5 dmg@front*1.5 | dmg@front*1.3 | !start regen@self*0.03/99 | !low shield@self*3/6'],
    ['brita',   'frost', 'warrior', 'str', 'ssr', 'dmg@foes*1.7 spd_down@foes*0.2/5 | splash@front*1.6 | !start lifesteal@self*0.12/99 | !low atk_up@self*0.3/10'],
    ['sira',    'frost', 'warrior', 'agi', 'ssr', 'dmg@weak*3.2 dodge@self*0.5/3 | ~6 bleed@back*0.3/5 dmg@back*1.1 | !start dodge@self*0.15/99 | !start mark@weak*0.15/10'],
    ['egil',    'frost', 'warrior', 'str', 'sr',  'dmg@row_f*1.6 knockback@row_f*0.5/1 | dmg@front*1.5 | !start spd_up@self*0.12/99 | !low heal@self*2'],
    ['eira',    'frost', 'ranger',  'agi', 'ssr', 'multi_hit@foes*0.4#3 spd_down@foes*0.15/4 | pierce@row_b*1.5 | !start crit_up@self*0.12/99 | !attack freeze@front/1%0.12'],
    ['torval',  'frost', 'ranger',  'agi', 'ssr', 'multi_hit@back*1.1#2 | atk_down@strong*0.2/5 dmg@strong*1 | !start atk_up@self*0.15/99 | !attack execute@weak*0.5%0.25'],
    ['finn',    'frost', 'ranger',  'agi', 'r',   'multi_hit@rand*0.4#5 | spd_down@front*0.1/3 dmg@front*0.9 | !start dodge@self*0.05/99 | !low def_up@self*0.2/6'],
    ['ilva',    'frost', 'mage',    'int', 'ssr', 'dmg@foes*1.6 silence@foes/2 | dmg@rand*1.5 | !start atk_down@foes*0.1/10 | !attack energy_drain@front*60%0.3'],
    ['halla',   'frost', 'mage',    'int', 'sr',  'dmg@foes*1.3 freeze@foes/1.5%0.3 | pierce@front*1.5 | !attack def_down@front*0.1/4%0.3 | !start shield@ally_weak*1/10'],
    ['miko',    'frost', 'support', 'int', 'ssr', 'heal@allies*2 cleanse@allies | blind@foes*0.2/3 | !start regen@allies*0.05/20 | !low guard@allies*0.2/6'],
    ['volg',    'frost', 'support', 'int', 'ssr', 'atk_up@allies*0.25/8 energy_up@allies*120 | spd_up@allies*0.15/6 | !start regen@allies*0.03/30 | !start crit_up@allies*0.08/99'],
    // ── 떠돌이 (wanderer): 어디에도 속하지 않는 별난 모험가들 ──
    ['chomp',   'wanderer', 'tank',    'str', 'wanderer', 'stun@front/2.5 dmg@front*2.2 | dmg@front*1.5 | !hurt reflect@self*0.25/3%0.3 | !start decoy@self*2/12'],
    ['gramps',  'wanderer', 'tank',    'str', 'wanderer', 'dmg@foes*1.8 burn@foes*0.3/6 | knockback@row_f*1/1 | !start guard@self*0.3/99 | !low regen@self*0.5/8'],
    ['arnaud',  'wanderer', 'tank',    'str', 'wanderer', 'dmg@front*2 stun@front/2 | taunt@self/3 shield@self*2/5 | !start def_up@self*0.25/99 | !low undying@self/5'],
    ['pawsley', 'wanderer', 'warrior', 'agi', 'wanderer', 'multi_hit@weak*0.8#9 | ~6 bleed@front*0.25/4 dmg@front*1 | !start dodge@self*0.3/99 | !low undying@self/3'],
    ['gourmet', 'wanderer', 'warrior', 'str', 'wanderer', 'dmg@foes*1.6 poison@foes*0.3/8 | splash@front*1.7 | !start lifesteal@self*0.2/99 | !kill atk_up@self*0.1/99'],
    ['bael',    'wanderer', 'ranger',  'agi', 'wanderer', 'dmg@back*2.6 stun@back/2 | chain@rand*1.1#3 | !hurt reflect@self*0.15/3%0.3 | !start atk_up@self*0.2/99'],
    ['otto',    'wanderer', 'ranger',  'agi', 'wanderer', 'multi_hit@row_b*1.2#2 | dmg@back*1.6 | !hurt cleanse@self%0.25 | !kill energy_up@self*200'],
    ['page',    'wanderer', 'mage',    'int', 'wanderer', 'true_dmg@foes*1.6 dispel@foes#2 | dmg@rand*1.6 | !low shield@self*3/8 | !start mark@strong*0.2/12'],
    ['mirror',  'wanderer', 'mage',    'int', 'wanderer', 'dmg@foes*1.7 atk_down@foes*0.2/6 | chain@rand*1.3#4 | !hurt reflect@self*0.3/3%0.25 | !start energy_up@self*300'],
    ['jiji',    'wanderer', 'support', 'int', 'wanderer', 'crit_up@allies*0.3/8 atk_up@allies*0.1/8 | stun@rand/2%0.5 | !start dodge@allies*0.1/99 | !kill energy_up@allies*60'],
    ['dozy',    'wanderer', 'support', 'int', 'wanderer', 'stun@foes/2 heal@allies*1.2 | spd_down@foes*0.2/5 | !start regen@allies*0.04/30 | !low shield@allies*1/6'],
    ['margo',   'wanderer', 'support', 'int', 'wanderer', 'spd_up@allies*0.2/8 energy_up@allies*200 | blind@foes*0.2/4 | !hurt cleanse@self%0.3 | !low heal@allies*1.5'],
  ];

  // 영웅마다 조금씩 다른 체격(id 해시로 정해지는 ±6% 체력↔공격 교환, 방어 · 속도 ±2)
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const baseOf = (id, role, rarity) => {
    const b = FD.ROLE_BASE[role], m = FD.RARITY[rarity].mul, h = hash(id);
    const f = ((h % 13) - 6) / 100;
    return {
      hp: Math.round(b.hp * m * (1 + f)),
      atk: Math.round(b.atk * m * (1 - f)),
      def: Math.round(b.def * m) + ((h >>> 4) % 5) - 2,
      spd: b.spd + ((h >>> 8) % 5) - 2,
    };
  };

  FD.HEROES = T.map(([id, faction, role, type, rarity, kit]) => ({
    id, faction, role, type, rarity,
    base: baseOf(id, role, rarity),
    skills: FD.parseKit(kit, 'fan.sk.' + id, FD.SKILL_UNLOCK),
  }));
  FD.HERO = Object.fromEntries(FD.HEROES.map(h => [h.id, h]));

  FD.addTextKeys(FD.HEROES.flatMap(h => ['fan.hero.' + h.id, 'fan.bio.' + h.id, ...h.skills.map(s => s.key)]));
})();
