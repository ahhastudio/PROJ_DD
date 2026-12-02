'use strict';
// 판타지 실시간 결정론 전투 — 0.1초 틱. DOM 없음.
// 난수는 모두 G.rng(seed)에서 나온다(Date · Math.random 금지). 수동 궁극기는 틱 번호와 함께 기록돼 재현된다.
// 효과 부품 처리 함수(FX[fx])는 battle_fx.js에 있다.
// 트레이너 mods: flag('godMode') · mul('enemyHp')(만들 때와 매 틱) · flag('ultInstant'). battleSpeed는 바깥(Task 8)이 dt에 곱한다.
// 3단계 확장(옵션을 안 주면 한 틱도 다르지 않다):
//   opts.start = { a: {ref: {hp 0~1, energy 0~1000}}, f: [hp 비율|null] } — 시작 체력(최소 1) · 에너지 이어받기
//   opts.allyMod(아군 전체) · spec.mod(그 유닛만) = { atk, hp, def, spd, crit, energy, shield, steal, healIn } (G.Fan.EFF_KEYS)
//     atk · hp · def · spd는 1 + 진영 보너스 + allyMod + mod를 더해 한 배율, crit은 더하기, energy는 시작 에너지 +,
//     shield = 시작 보호막(최대 체력 비율), steal = 시작부터 흡혈(99초), healIn = 받는 회복 +비율
//   spec.ks = { ultMul, energy } — 애장 무기(궁극기 크기 배율 · 시작 에너지)
//   opts.familiar = { id, parts, every(초), atk(시전자 공격력) } — 대상이 되지 않는 아군 시전자 bt.fam(key 'fam'), every초마다 parts
G.FB = G.FB || {};
(() => {
  const FD = G.FD, FB = G.FB;
  const NO = { mul: () => 1, flag: () => false };

  // 전투 상수(봇으로 조정)
  const K = {
    TICK: 0.1,          // 틱 길이(초)
    LIMIT: 900,         // 90초 = 900틱. 넘으면 패배
    E_MAX: 1000,        // 궁극기 에너지
    E_ATK: 150,         // 공격(일반 · 액티브) 한 번에 +
    E_HURT: 600,        // 맞으면 + (받은 피해 / 최대 체력) × 이 값
    E_HURT_CAP: 200,    // 한 번 맞을 때 상한
    ATK_GAP: 1.0,       // 속도 100일 때 공격 간격(초)
    CRIT_MUL: 1.5,      // 치명 배율
    DEF_K: 1,           // 피해 = 공격 × v × 공격 / (공격 + 방어 × DEF_K)
    SKILL_LV: 0.10,     // 스킬 레벨 1 위로 레벨마다 크기 값(v) +10%
    CHAIN_DECAY: 0.8,   // 튕길 때마다 ×0.8
    DEF_DUR: 3,         // dur 없는 상태 효과의 기본 지속(초)
    POISON_HEAL: 0.3,   // 독에 걸리면 회복 -30%
    ACTIVE_FIRST: 0.5,  // 액티브 첫 쿨타임 = cd × 0.5
    LOW: 0.5,           // 'low' 발동 체력 비율
    DEPTH: 4,           // 지속 효과가 지속 효과를 부르는 깊이 상한
  };
  FB.K = K;

  // 스킬 레벨이 키우는 '크기' 부품(피해 · 회복 · 보호막 · 지속 피해). 비율형(강화 · 약화 · 확률)은 그대로 둔다.
  FB.SCALE_FX = new Set(['dmg', 'pierce', 'true_dmg', 'multi_hit', 'splash', 'chain', 'execute', 'burn', 'poison', 'bleed',
    'heal', 'regen', 'shield', 'knockback', 'charge', 'decoy']);
  // 해로운 상태(정화 대상) · 이로운 상태(해제 대상)
  FB.DEBUFF = new Set(['burn', 'poison', 'bleed', 'stun', 'freeze', 'silence', 'blind', 'mark', 'heal_block', 'atk_down', 'def_down', 'spd_down', 'pull']);
  FB.BUFF = new Set(['shield', 'taunt', 'reflect', 'guard', 'dodge', 'undying', 'regen', 'lifesteal', 'atk_up', 'def_up', 'spd_up', 'crit_up']);
  const DOT = new Set(['burn', 'poison', 'bleed']);

  // 일반 공격 대상(역할별 표). 민첩 전사는 암살형이라 뒷줄을 노린다.
  FB.ROLE_TARGET = { tank: 'front', warrior: 'front', ranger: 'weak', mage: 'rand', support: 'front' };
  FB.TYPE_TARGET = { 'warrior.agi': 'back' };
  const attackTarget = u => FB.TYPE_TARGET[u.role + '.' + u.type] || FB.ROLE_TARGET[u.role] || 'front';

  // 장 보스 고유 패턴 → 지속 효과(데이터). 체력 50% 아래에서 한 번.
  FB.PATTERN = {
    enrage: 'atk_up@self*0.5/99 spd_up@self*0.3/99',
    shield: 'shield@self*8/10',
    invuln: 'guard@self*1/3 cleanse@self',
    summon: 'heal@allies*3 atk_up@allies*0.2/10',   // 부하를 불러 모은다
  };

  // ── 작은 도우미 ──
  const emit = (bt, e) => { e.k = bt.tick; bt.ev.push(e); return e; };
  const sum = (u, fx) => { let s = 0; for (const x of u.st) if (x.fx === fx) s += x.v; return s; };
  const has = (u, fx) => u.st.some(x => x.fx === fx);
  const eff = (u, k) => {
    const b = u.base;
    if (k === 'atk') return b.atk * Math.max(0.1, 1 + sum(u, 'atk_up') - sum(u, 'atk_down'));
    if (k === 'def') return b.def * Math.max(0, 1 + sum(u, 'def_up') - sum(u, 'def_down'));
    if (k === 'spd') return b.spd * Math.max(0.2, 1 + sum(u, 'spd_up') - sum(u, 'spd_down'));
    if (k === 'crit') return b.crit + sum(u, 'crit_up');
    return b[k];
  };
  const disabled = u => has(u, 'stun') || has(u, 'freeze');
  const isFront = u => FD.FRONT.includes(u.pos) || has(u, 'pull');
  const enemiesOf = (bt, u) => (u.side === 'a' ? bt.foes : bt.allies).filter(x => x.alive);
  const friendsOf = (bt, u) => (u.side === 'a' ? bt.allies : bt.foes).filter(x => x.alive);
  const ratio = u => u.hp / u.maxHp;
  const minBy = (arr, f) => arr.reduce((m, x) => (m == null || f(x) < f(m) ? x : m), null);
  const maxBy = (arr, f) => arr.reduce((m, x) => (m == null || f(x) > f(m) ? x : m), null);
  Object.assign(FB, { _emit: emit, _sum: sum, _has: has, _eff: eff, _isFront: isFront, _enemiesOf: enemiesOf });

  // 대상 고르기 → 배열. 도발한 적이 있으면 한 명을 노리는 고르기는 그쪽으로 간다.
  const SINGLE = FB.SINGLE = new Set(['front', 'back', 'rand', 'weak', 'strong']);
  FB.pick = (bt, u, tgt) => {
    const E = enemiesOf(bt, u), A = friendsOf(bt, u);
    if (SINGLE.has(tgt)) {
      if (!E.length) return [];
      const taunt = E.find(x => has(x, 'taunt'));
      if (taunt) return [taunt];
    }
    const rowF = E.filter(isFront), rowB = E.filter(x => !isFront(x));
    const byPos = arr => arr.slice().sort((a, b) => a.pos - b.pos);
    switch (tgt) {
      case 'front': return [byPos(rowF.length ? rowF : E)[0]];
      case 'back': return [bt.rng.pick(rowB.length ? rowB : E)];
      case 'rand': return [bt.rng.pick(E)];
      case 'weak': return [minBy(E, ratio)];
      case 'strong': return [maxBy(E, x => eff(x, 'atk'))];
      case 'foes': return E;
      case 'row_f': return rowF.length ? rowF : E;
      case 'row_b': return rowB.length ? rowB : E;
      case 'self': return u.alive ? [u] : [];
      case 'allies': return A;
      case 'ally_weak': return A.length ? [minBy(A, ratio)] : [];
      case 'ally_strong': return A.length ? [maxBy(A, x => eff(x, 'atk'))] : [];
      case 'ally_front': { const f = A.filter(isFront); return f.length ? f : A; }
      case 'ally_back': { const b = A.filter(x => !isFront(x)); return b.length ? b : A; }
    }
    return [];
  };

  // 상태 효과 붙이기. 같은 출처 · 같은 효과의 짧은 상태는 쌓지 않고 새로 고친다(99초짜리는 쌓인다).
  FB.addSt = (bt, src, u, fx, v, dur) => {
    if (!u.alive) return;
    const left = dur == null ? K.DEF_DUR : dur;
    if (left < 99) {
      const old = u.st.find(x => x.fx === fx && x.src === src && x.left < 99);
      if (old) { old.left = Math.max(old.left, left); old.v = Math.max(old.v, v || 0); return; }
    }
    u.st.push({ fx, v: v || 0, left, src, acc: 0 });
  };

  // 회복
  FB.heal = (bt, src, u, amt) => {
    if (!u.alive || has(u, 'heal_block')) return 0;
    if (has(u, 'poison')) amt *= 1 - K.POISON_HEAL;
    if (u.healIn) amt *= 1 + u.healIn;
    const v = Math.min(Math.round(amt), u.maxHp - u.hp);
    if (v <= 0) return 0;
    u.hp += v;
    src.rec.heal += v;
    emit(bt, { t: 'heal', src: src.key, dst: u.key, v });
    return v;
  };

  const gainEnergy = (u, v) => { if (u.alive && !has(u, 'freeze')) u.energy = Math.min(K.E_MAX, u.energy + v); };

  // 정해진 양의 피해를 넣는다(미끼 · 보호막 → 체력). o = {crit, fx, single, dot, noReflect}
  FB.applyDmg = (bt, src, dst, d, o = {}) => {
    if (!dst.alive || d <= 0 || dst.isFam) return 0;   // 동반수는 맞지 않는다(반사도)
    // 무적(경감 100%) 같은 경감은 지속 피해에도 먹는다(일반 피해는 strike에서 이미 반영)
    if (o.dot) { d = Math.round(d * Math.max(0, 1 - sum(dst, 'guard'))); if (d <= 0) return 0; }
    // 미끼는 한 명을 노리는 공격만 대신 맞는다. 다 막으면 진짜 대상에게는 아무 일도 없다.
    const decoy = bt.decoy[dst.side];
    if (o.single && decoy && decoy.hp > 0) {
      const a = Math.min(decoy.hp, d);
      decoy.hp -= a; d -= a;
      emit(bt, { t: 'decoy_hit', src: src.key, side: dst.side, abs: a, left: decoy.hp });
      if (d <= 0) return 0;
    }
    let abs = 0;
    for (const s of dst.st) {
      if (d <= 0) break;
      if (s.fx === 'shield' && s.v > 0) { const a = Math.min(s.v, d); s.v -= a; abs += a; d -= a; }
    }
    dst.st = dst.st.filter(s => !(s.fx === 'shield' && s.v <= 0));
    const floor = (dst.side === 'a' && bt.mods.flag('godMode')) || has(dst, 'undying') ? 1 : 0;
    const dealt = Math.max(0, Math.min(d, dst.hp - floor));
    dst.hp -= dealt;
    src.rec.dmg += dealt; dst.rec.taken += dealt;
    const e = { t: 'hit', src: src.key, dst: dst.key, dmg: dealt, crit: !!o.crit };
    if (abs) e.abs = abs;
    if (o.fx) e.fx = o.fx;
    emit(bt, e);
    gainEnergy(dst, Math.min(K.E_HURT_CAP, Math.round(K.E_HURT * (dealt + abs) / dst.maxHp)));
    if (!o.dot && src.alive && dealt > 0) { const ls = sum(src, 'lifesteal'); if (ls > 0) FB.heal(bt, src, src, dealt * ls); }
    if (!o.noReflect && !o.dot && src.alive && src !== dst) {
      const r = sum(dst, 'reflect');
      if (r > 0) FB.applyDmg(bt, dst, src, Math.round((dealt + abs) * r), { noReflect: true, fx: 'reflect' });
    }
    if (dst.hp <= 0) die(bt, dst, src);
    else {
      if (!dst.lowDone && ratio(dst) <= K.LOW) { dst.lowDone = true; trigger(bt, dst, 'low'); }
      if (dealt + abs > 0) trigger(bt, dst, 'hurt');
    }
    return dealt;
  };

  // 공식대로 친다: 명중 → 공격/방어 → 치명 → 상성 → 표식 · 경감. o = {pierce(0~1), crit(true=반드시), single, fx}
  FB.strike = (bt, src, dst, v, o = {}) => {
    if (!dst.alive || !src) return 0;
    const adv = FD.advantage(src.faction, dst.faction);
    const miss = sum(src, 'blind') + sum(dst, 'dodge') - (adv ? FD.ADV.hit : 0);
    if (miss > 0 && bt.rng.next() < miss) { emit(bt, { t: 'miss', src: src.key, dst: dst.key }); return 0; }
    const atk = eff(src, 'atk'), def = eff(dst, 'def') * (1 - (o.pierce || 0)) * K.DEF_K;
    let d = atk + def > 0 ? atk * v * atk / (atk + def) : 0;
    const crit = o.crit === true || bt.rng.next() < eff(src, 'crit');
    if (crit) d *= K.CRIT_MUL;
    if (adv) d *= 1 + FD.ADV.dmg;
    d *= 1 + sum(dst, 'mark');
    d *= Math.max(0, 1 - sum(dst, 'guard'));
    d = Math.round(d);
    if (d <= 0) return 0;
    return FB.applyDmg(bt, src, dst, d, { crit, single: o.single, fx: o.fx });
  };

  const die = (bt, u, killer) => {
    u.alive = false; u.hp = 0; u.st = []; u.energy = 0;
    emit(bt, { t: 'die', who: u.key });
    if (killer && killer !== u && killer.alive) trigger(bt, killer, 'kill');
  };

  // 스킬 실행: 부품마다 FX 처리 함수. 같은 고르기(tgt)는 한 번 시전 안에서 같은 대상을 쓴다.
  // p는 발동 확률(execute만 체력 비율 기준이라 FX가 직접 본다).
  // mul: 크기 부품에 더 곱하는 배율(애장 무기의 궁극기 배율)
  const cast = (bt, u, sk, mul) => {
    if (bt.depth >= K.DEPTH) return;
    bt.depth++;
    let lvMul = 1 + K.SKILL_LV * ((sk.lv || 1) - 1);
    if (mul && mul !== 1) lvMul *= mul;
    const memo = {};
    for (const part of sk.parts) {
      if (!u.alive && part.tgt === 'self') continue;
      if (part.p != null && part.fx !== 'execute' && bt.rng.next() >= part.p) continue;
      const tg = memo[part.tgt] || (memo[part.tgt] = FB.pick(bt, u, part.tgt).filter(Boolean));
      const live = tg.filter(x => x.alive);
      if (!live.length) continue;
      const p = Object.assign({}, part);
      if (p.v != null && FB.SCALE_FX.has(p.fx)) p.v *= lvMul;
      FB.FX[p.fx](bt, u, live, p);
    }
    bt.depth--;
  };
  FB.cast = cast;

  const trigger = (bt, u, on) => {
    for (const sk of u.passives) {
      if (sk.on !== on || !u.alive) continue;
      if (on !== 'attack' && on !== 'hurt') emit(bt, { t: 'skill', src: u.key, key: sk.key, kind: 'passive' });
      cast(bt, u, sk);
    }
  };

  const canUlt = u => u.alive && !!u.ult && u.energy >= K.E_MAX && !disabled(u) && !has(u, 'silence');
  const ULTS = new WeakMap();   // 전투별 아군 궁극기 수(분석 사건용, 상태 · 난수와 무관)
  FB.ultCount = bt => ULTS.get(bt) || 0;
  const ult = (bt, u) => {
    if (u.side === 'a') ULTS.set(bt, (ULTS.get(bt) || 0) + 1);
    u.energy = 0;
    emit(bt, { t: 'ult', src: u.key, key: u.ult.key });
    cast(bt, u, u.ult, u.ultMul);
  };

  // 일반 공격: 역할별 대상 v1(충전이면 v배 + 반드시 치명) → 'attack' 지속 효과
  const attack = (bt, u) => {
    const tg = FB.pick(bt, u, attackTarget(u))[0];
    if (!tg) return;
    let v = 1, crit;
    if (u.charge) { v = u.charge; crit = true; u.charge = 0; }
    FB.strike(bt, u, tg, v, { crit, single: true });
    trigger(bt, u, 'attack');
  };

  // ── 유닛 만들기 ──
  const EMPTY = {};
  const num = (o, k) => (o && typeof o[k] === 'number' && Number.isFinite(o[k]) ? o[k] : 0);
  // team = 그 편 전체 효과(allyMod, 적 편은 빈 것), st0 = 시작 상태(아군 {hp, energy} · 적 hp 비율)
  const mkUnit = (spec, side, i, bonus, hpMul, team = EMPTY, st0) => {
    const s = spec.stats || {}, M = spec.mod || EMPTY, ks = spec.ks || EMPTY;
    const add = k => num(team, k) + num(M, k);
    const hp = Math.round((s.hp || 1) * (1 + bonus.hp + add('hp')));
    const defMul = 1 + add('def'), spdMul = 1 + add('spd');
    const skills = (spec.skills || []).filter(sk => sk && sk.lv !== 0);
    const u = {
      key: side + i, side, i, ref: spec.ref, faction: spec.faction, role: spec.role, type: spec.type,
      pos: spec.pos == null ? i : spec.pos, tier: spec.tier, pattern: spec.pattern,
      base: {
        hp, atk: Math.round((s.atk || 0) * (1 + bonus.atk + add('atk'))),
        def: defMul === 1 ? s.def || 0 : Math.round((s.def || 0) * defMul),
        spd: spdMul === 1 ? s.spd || 100 : (s.spd || 100) * spdMul,
        crit: (s.crit || 0) + add('crit'),
      },
      maxHp0: hp, maxHp: side === 'f' ? hp * hpMul : hp, hp: 0,
      energy: 0, alive: true, st: [], charge: 0, lowDone: false, undyingUsed: false,
      skills,
      ult: skills.find(sk => sk.kind === 'ult') || null,
      active: skills.find(sk => sk.kind === 'active') || null,
      passives: skills.filter(sk => sk.kind === 'passive'),
      rec: { dmg: 0, heal: 0, taken: 0 },
    };
    u.hp = u.maxHp;
    // 시작 상태 · 시작 효과(옵션이 없으면 모두 건너뛴다)
    const hpR = side === 'f' ? st0 : st0 && st0.hp;
    if (typeof hpR === 'number' && Number.isFinite(hpR)) u.hp = Math.max(1, Math.round(u.maxHp * Math.min(1, Math.max(0, hpR))));
    const en = num(side === 'a' ? st0 : null, 'energy') + add('energy') + num(ks, 'energy');
    if (en) u.energy = Math.min(K.E_MAX, Math.max(0, en));
    const sh = add('shield'), steal = add('steal'), healIn = add('healIn');
    if (sh > 0) u.st.push({ fx: 'shield', v: Math.round(u.maxHp * sh), left: 99, src: u, acc: 0 });
    if (steal > 0) u.st.push({ fx: 'lifesteal', v: steal, left: 99, src: u, acc: 0 });
    if (healIn) u.healIn = healIn;
    if (num(ks, 'ultMul') > 0 && ks.ultMul !== 1) u.ultMul = ks.ultMul;
    if (u.pattern && FB.PATTERN[u.pattern]) {
      u.passives.push({ kind: 'passive', on: 'low', key: 'fan.pat.' + u.pattern, parts: FD.parseKit(FB.PATTERN[u.pattern])[0].parts });
    }
    return u;
  };

  const enemyMul = mods => { const m = mods.mul('enemyHp'); return m > 0 ? m : 0.01; };

  FB.create = (allies, foes, seed, opts = {}) => {
    const mods = opts.mods || NO;
    const m = enemyMul(mods);
    const facs = list => list.map(x => x.faction);
    const aB = FD.teamBonus(facs(allies)), fB = opts.foeBonus ? FD.teamBonus(facs(foes)) : { atk: 0, hp: 0 };
    const start = opts.start || EMPTY, sa = start.a || EMPTY, sf = Array.isArray(start.f) ? start.f : [];
    const bt = {
      tick: 0, acc: 0, seed, rng: G.rng(seed), opts: { autoUlt: !!opts.autoUlt },
      allies: allies.map((s, i) => mkUnit(s, 'a', i, aB, 1, opts.allyMod || EMPTY, s.ref != null ? sa[s.ref] : null)),
      foes: foes.map((s, i) => mkUnit(s, 'f', i, fB, m, EMPTY, sf[i])),
      enemyMul: m, mods, inputs: [], queue: [], decoy: { a: null, f: null },
      result: null, ev: [], depth: 0,
    };
    bt.units = bt.allies.concat(bt.foes);
    for (const u of bt.units) {
      u.atkCd = K.ATK_GAP * (0.3 + 0.5 * bt.rng.next());
      u.acd = u.active ? u.active.cd * K.ACTIVE_FIRST : 0;
    }
    const fm = opts.familiar;
    if (fm && Array.isArray(fm.parts) && fm.every > 0) {
      const gap = Math.max(1, Math.round(fm.every / K.TICK));
      bt.fam = {
        key: 'fam', side: 'a', i: -1, ref: fm.id, id: fm.id, isFam: true, pos: -1,
        base: { hp: 1, atk: fm.atk > 0 ? fm.atk : 0, def: 0, spd: 100, crit: 0 }, maxHp: 1, hp: 1,
        energy: 0, alive: true, st: [], charge: 0, skills: [], passives: [], ult: null, active: null,
        rec: { dmg: 0, heal: 0, taken: 0 },
        sk: { kind: 'fam', key: fm.id, lv: 1, parts: fm.parts }, gap, next: gap,
      };
    }
    return bt;
  };

  // 동반수: 정해진 틱마다 시전(첫 시전 = every초). 아군 목록 밖이라 대상이 되지 않는다.
  const famTick = bt => {
    const f = bt.fam;
    if (!f || bt.tick < f.next) return;
    f.next += f.gap;
    emit(bt, { t: 'fam', src: 'fam', key: f.id });
    cast(bt, f, f.sk);
  };

  // 적 최대 체력 배율을 다시 읽는다. 잃은 체력(최대 − 현재)은 그대로 두고 최대치만 바꾼다.
  const rescale = bt => {
    const m = enemyMul(bt.mods);
    if (m === bt.enemyMul) return;
    bt.enemyMul = m;
    for (const u of bt.foes) {
      if (!u.alive) continue;
      const lost = u.maxHp - u.hp;
      u.maxHp = u.maxHp0 * m;
      u.hp = u.maxHp - lost;
      if (u.hp <= 0) die(bt, u, null);
    }
  };

  const allDead = list => list.every(u => !u.alive);
  const checkEnd = bt => {
    if (bt.result) return true;
    const r = allDead(bt.allies) ? 'lose' : allDead(bt.foes) ? 'win' : bt.tick >= K.LIMIT ? 'lose' : null;
    if (r) { bt.result = r; emit(bt, { t: 'end', result: r }); }
    return !!r;
  };

  // 상태 시간 흐름 · 지속 피해/회복(1초마다)
  const tickStatus = (bt, u) => {
    for (const s of u.st.slice()) {
      if (!u.alive) return;
      s.left -= K.TICK;
      if (DOT.has(s.fx) || s.fx === 'regen') {
        s.acc += K.TICK;
        if (s.acc >= 1 - 1e-9) {
          s.acc -= 1;
          if (s.fx === 'regen') FB.heal(bt, s.src, u, s.v);
          else FB.applyDmg(bt, s.src, u, Math.round(s.v), { fx: s.fx, dot: true, noReflect: true });
        }
      }
    }
    if (u.alive) u.st = u.st.filter(s => s.left > 1e-9);
  };

  const act = (bt, u) => {
    if (!u.alive || disabled(u)) return;
    if ((u.side === 'f' || bt.opts.autoUlt) && canUlt(u)) ult(bt, u);
    if (!u.alive || disabled(u)) return;
    if (u.active) u.acd -= K.TICK;
    u.atkCd -= K.TICK * eff(u, 'spd') / 100;
    if (u.atkCd > 1e-9) return;
    u.atkCd += K.ATK_GAP;
    if (u.active && u.acd <= 1e-9 && !has(u, 'silence')) {
      u.acd = u.active.cd;
      emit(bt, { t: 'skill', src: u.key, key: u.active.key, kind: 'active' });
      cast(bt, u, u.active);
    } else attack(bt, u);
    gainEnergy(u, K.E_ATK);
  };

  const tick = bt => {
    bt.tick++;
    rescale(bt);
    if (bt.mods.flag('ultInstant')) for (const u of bt.allies) if (u.alive) u.energy = K.E_MAX;
    if (bt.tick === 1) for (const u of bt.units) trigger(bt, u, 'start');
    for (const i of bt.queue) { const u = bt.allies[i]; if (canUlt(u)) ult(bt, u); }
    bt.queue = [];
    famTick(bt);
    if (checkEnd(bt)) return;
    for (const side of ['a', 'f']) {
      const d = bt.decoy[side];
      if (d) { d.left -= K.TICK; if (d.left <= 1e-9 || d.hp <= 0) bt.decoy[side] = null; }
    }
    for (const u of bt.units) tickStatus(bt, u);
    if (checkEnd(bt)) return;
    for (const u of bt.units) { act(bt, u); if (checkEnd(bt)) return; }
    checkEnd(bt);
  };

  // dt초만큼 0.1초 틱을 돌린다 → 이번에 생긴 사건
  FB.step = (bt, dt, mods) => {
    bt.mods = mods || NO;
    bt.ev = [];
    if (bt.result) return bt.ev;
    bt.acc += dt * 10;
    while (bt.acc >= 1 - 1e-6 && !bt.result) { bt.acc -= 1; tick(bt); }
    return bt.ev;
  };

  // 수동 궁극기: 에너지가 가득일 때만. 다음 틱 처음에 나가고, 틱 번호와 함께 기록된다.
  FB.useUlt = (bt, i) => {
    const u = bt.allies[i];
    if (!u || bt.result || !canUlt(u) || bt.queue.includes(i)) return false;
    bt.queue.push(i);
    bt.inputs.push({ tick: bt.tick, a: i });
    return true;
  };

  FB.over = bt => bt.result;

  // 끝(또는 지금) 상태: 아군 ref별 체력 비율 · 에너지, 적 체력 비율 — 다음 싸움의 opts.start로 이어 준다
  FB.endState = bt => {
    const a = {};
    for (const u of bt.allies) a[u.ref] = { hp: u.alive ? u.hp / u.maxHp : 0, energy: u.alive ? u.energy : 0 };
    return { a, f: bt.foes.map(u => (u.alive ? u.hp / u.maxHp : 0)) };
  };
  // 아군(동반수 포함)이 넣은 피해 합
  FB.damageDealt = bt => bt.allies.reduce((s, u) => s + u.rec.dmg, 0) + (bt.fam ? bt.fam.rec.dmg : 0);

  FB.stats = bt => {
    const row = u => ({ key: u.key, ref: u.ref, dmg: u.rec.dmg, heal: u.rec.heal, taken: u.rec.taken });
    return { allies: bt.allies.map(row), foes: bt.foes.map(row) };
  };

  // 기록 재생: inputs = [{tick, a}], mods는 객체 또는 tick → mods 함수
  FB.replay = (allies, foes, seed, opts, inputs, mods) => {
    const at = t => (typeof mods === 'function' ? mods(t) : mods) || NO;
    const bt = FB.create(allies, foes, seed, Object.assign({}, opts, { mods: at(0) }));
    const ev = [];
    while (!bt.result && bt.tick <= K.LIMIT) {
      for (const inp of inputs) if (inp.tick === bt.tick) FB.useUlt(bt, inp.a);
      ev.push(...FB.step(bt, K.TICK, at(bt.tick)));
    }
    return ev;
  };

  // 팬 상태 없이 영웅 유닛 명세(능력치 = Fan.statsAt과 같은 식 · 장비 없음, 스킬 레벨 = 레벨 규칙). extra는 덮어쓴다(mod · ks 등)
  FB.heroSpec = (id, lv, tier, pos, extra) => {
    const h = FD.HERO[id];
    if (!h) return null;
    const spec = {
      ref: id, faction: h.faction, role: h.role, type: h.type,
      stats: G.Fan.baseStats(id, lv, tier),
      skills: h.skills.map((sk, n) => Object.assign({}, sk, { lv: G.Fan.skillLevelAt(lv, n) })),
    };
    if (pos != null) spec.pos = pos;
    return extra ? Object.assign(spec, extra) : spec;
  };
  // 명세 목록끼리(퍼즐 · 결투 · 탐사). 적 쪽에도 영웅 명세가 올 수 있다(결투 — opts.foeBonus로 진영 보너스)
  FB.fromSpecs = (allySpecs, foeSpecs, seed, opts = {}) => FB.create(allySpecs || [], foeSpecs || [], seed, opts);

  // 우리 진형 대 스테이지 적. 잠긴 스킬(레벨 0)은 빠진다.
  FB.fromStage = (fan, stageId, seed, opts = {}) => FB.fromSetup(fan, fan.team, FD.stageEnemies(stageId), seed, opts);
  // 진형(team: 영웅 id 5칸) 대 적 목록(stageEnemies 모양). 첨탑도 이것으로 만든다.
  FB.fromSetup = (fan, team, enemies, seed, opts = {}) => {
    const s = FB.setupSpecs(fan, team, enemies, opts);
    return FB.create(s.allies, s.foes, seed, s.opts);
  };
  // fromSetup의 명세 단계 → { allies, foes, opts }(탐사가 도우미 명세를 더해 FB.create로 만든다)
  FB.setupSpecs = (fan, team, enemies, opts = {}) => {
    const allies = [];
    team.forEach((id, pos) => {
      const h = id && FD.HERO[id];
      if (!h || !fan.heroes[id]) return;
      const spec = {
        ref: id, faction: h.faction, role: h.role, type: h.type, pos,
        stats: G.Fan.stats(fan, id),
        skills: h.skills.map((sk, n) => Object.assign({}, sk, { lv: G.Fan.skillLevel(fan, id, n) })),
      };
      // 영웅 개인 효과(부적 특수 효과 · 애장 무기 — Task 6 · 8). hm.ks가 있으면 애장 무기 단계 효과
      const hm = G.Fan.heroMod ? G.Fan.heroMod(fan, id) : null;
      if (hm) { spec.mod = hm; if (hm.ks) spec.ks = hm.ks; }
      allies.push(spec);
    });
    // 팀 효과(팀 부적 · 동반수 버프 — Task 6 · 7)는 opts.allyMod에 더하고, 동반수 시전자는 opts.familiar로(null이면 끈다)
    const tm = G.Fan.teamMods ? G.Fan.teamMods(fan, team) : null;
    if (tm) opts = Object.assign({}, opts, { allyMod: G.Fan.sumEff([opts.allyMod, tm]) });
    if (opts.familiar === undefined && G.Fan.familiarOpts) {
      const fo = G.Fan.familiarOpts(fan, team);
      if (fo) opts = Object.assign({}, opts, { familiar: fo });
    }
    const foes = (enemies || []).map(e => {
      const m = FD.MONSTERS[e.mon] || FD.BOSSES[e.mon];
      return {
        ref: e.mon, faction: e.faction, role: m.role, type: m.type, pos: e.pos, tier: e.tier, pattern: m.pattern,
        stats: FD.monsterStats(e.mon, e.lv, e.tier),
        skills: m.skills.map(sk => Object.assign({}, sk, { lv: 1 })),
      };
    });
    return { allies, foes, opts };
  };
})();
