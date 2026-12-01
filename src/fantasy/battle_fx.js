'use strict';
// 판타지 전투 — 효과 부품 40종 처리 함수. FX[fx](bt, src, targets, part)
// part = {fx, tgt, v, dur, n, p} (v는 스킬 레벨이 이미 반영됨). targets는 살아 있는 대상만 온다.
(() => {
  const FB = G.FB, FD = G.FD;
  const atk = u => FB._eff(u, 'atk');
  // 한 명을 노리는 부품인가(대상 수가 아니라 고르기 종류로 정한다 → 미끼 판정)
  const one = p => FB.SINGLE.has(p.tgt);
  const st = fx => (bt, src, tg, p) => { for (const t of tg) FB.addSt(bt, src, t, fx, p.v, p.dur); };
  const hit = (o = {}) => (bt, src, tg, p) => { for (const t of tg) FB.strike(bt, src, t, p.v == null ? 1 : p.v, Object.assign({ single: one(p) }, o)); };
  const dot = fx => (bt, src, tg, p) => { for (const t of tg) FB.addSt(bt, src, t, fx, atk(src) * (p.v || 0), p.dur); };

  // 같은 줄 옆 칸
  const sameRow = (a, b) => FD.FRONT.includes(a.pos) === FD.FRONT.includes(b.pos);
  const FX = {
    // ── 피해 ──
    dmg: hit(),
    pierce: hit({ pierce: 0.5 }),
    true_dmg: hit({ pierce: 1 }),
    multi_hit: (bt, src, tg, p) => {
      for (const t of tg) for (let k = 0; k < (p.n || 2) && t.alive; k++) FB.strike(bt, src, t, p.v == null ? 1 : p.v, { single: one(p) });
    },
    splash: (bt, src, tg, p) => {
      for (const t of tg) {
        const side = FB._enemiesOf(bt, src).filter(x => x !== t && sameRow(x, t) && Math.abs(x.pos - t.pos) === 1);
        FB.strike(bt, src, t, p.v, { single: one(p) });
        for (const x of side) FB.strike(bt, src, x, p.v);
      }
    },
    chain: (bt, src, tg, p) => {
      let cur = tg[0], v = p.v == null ? 1 : p.v;
      for (let k = 0; k < (p.n || 3) && cur; k++) {
        FB.strike(bt, src, cur, v, { single: k === 0 ? one(p) : true });
        v *= FB.K.CHAIN_DECAY;
        const next = FB._enemiesOf(bt, src).filter(x => x !== cur);
        cur = next.length ? bt.rng.pick(next) : null;
      }
    },
    execute: (bt, src, tg, p) => {
      for (const t of tg) if (t.hp / t.maxHp <= (p.p == null ? 0.3 : p.p)) FB.strike(bt, src, t, p.v == null ? 1 : p.v, { single: one(p) });
    },
    burn: dot('burn'),
    poison: dot('poison'),
    bleed: dot('bleed'),
    lifesteal: st('lifesteal'),
    // ── 회복 · 방어 ──
    heal: (bt, src, tg, p) => { for (const t of tg) FB.heal(bt, src, t, atk(src) * (p.v || 0)); },
    regen: (bt, src, tg, p) => { for (const t of tg) FB.addSt(bt, src, t, 'regen', atk(src) * (p.v || 0), p.dur); },
    shield: (bt, src, tg, p) => { for (const t of tg) FB.addSt(bt, src, t, 'shield', atk(src) * (p.v || 0), p.dur); },
    cleanse: (bt, src, tg) => { for (const t of tg) t.st = t.st.filter(s => !FB.DEBUFF.has(s.fx)); },
    taunt: st('taunt'),
    reflect: st('reflect'),
    guard: st('guard'),
    dodge: st('dodge'),
    undying: (bt, src, tg, p) => {   // 전투당 1번
      for (const t of tg) if (!t.undyingUsed) { t.undyingUsed = true; FB.addSt(bt, src, t, 'undying', 0, p.dur); }
    },
    // ── 강화 ──
    atk_up: st('atk_up'), def_up: st('def_up'), spd_up: st('spd_up'), crit_up: st('crit_up'),
    energy_up: (bt, src, tg, p) => { for (const t of tg) if (!FB._has(t, 'freeze')) t.energy = Math.min(FB.K.E_MAX, t.energy + (p.v || 0)); },
    // ── 약화 · 제어 ──
    atk_down: st('atk_down'), def_down: st('def_down'), spd_down: st('spd_down'),
    stun: st('stun'),
    freeze: st('freeze'),
    silence: st('silence'),
    blind: st('blind'),
    mark: st('mark'),
    energy_drain: (bt, src, tg, p) => { for (const t of tg) t.energy = Math.max(0, t.energy - (p.v || 0)); },
    heal_block: st('heal_block'),
    knockback: (bt, src, tg, p) => {
      for (const t of tg) { FB.strike(bt, src, t, p.v == null ? 1 : p.v, { single: one(p) }); FB.addSt(bt, src, t, 'stun', 0, p.dur); }
    },
    dispel: (bt, src, tg, p) => {   // 최근 것부터 n개
      for (const t of tg) {
        let n = p.n || 1;
        for (let k = t.st.length - 1; k >= 0 && n > 0; k--) if (FB.BUFF.has(t.st[k].fx)) { t.st.splice(k, 1); n--; }
      }
    },
    // ── 특수 ──
    charge: (bt, src, tg, p) => { for (const t of tg) t.charge = Math.max(t.charge, p.v || 1); },
    decoy: (bt, src, tg, p) => {   // 대상 편 앞에 미끼 하나(한 대만 노리는 공격을 대신 맞는다)
      const t = tg[0];
      bt.decoy[t.side] = { hp: Math.round(atk(src) * (p.v || 1)), left: p.dur == null ? FB.K.DEF_DUR : p.dur, by: src.key };
      FB._emit(bt, { t: 'decoy', src: src.key, side: t.side, hp: bt.decoy[t.side].hp });
    },
    pull: (bt, src, tg, p) => {   // 뒷줄을 앞으로 끌어와 기절
      for (const t of tg) {
        if (!FB._isFront(t)) FB.addSt(bt, src, t, 'pull', 0, p.dur);
        FB.addSt(bt, src, t, 'stun', 0, p.dur);
      }
    },
  };
  FB.FX = FX;
})();
