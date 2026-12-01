'use strict';
// 전술 시험 정답 찾기 도구(개발용 — 게임은 불러오지 않는다).
//   node tools/puzzle_find.js [--ch=6-20] [--slot=1,2] [--quiet] [--timing]
//   (전체 약 10분 — 장을 나눠 여러 프로세스로 돌려도 된다(--ch=6-12 · --ch=13-20). --timing은 칸 2에서 궁극기 타이밍 문제를 먼저 찾는다 — 장마다 1~2분 더 든다.
//    2026-12-02 실행에서는 자동 승리 상한 바로 위 레벨의 손 궁극기 승리가 모두 시드 운(다른 시드 승률 0~1/4)이라
//    구조적인 타이밍 정답이 없었다 → 기본은 끄고, 30문제 모두 진형 문제로 실었다.)
// 장 · 칸마다 결정론으로 후보 영웅 6명 · 적을 만들고, 적 레벨을 이분 탐색해
//   "늘어선 그대로(후보 앞 5명, 자동 궁극기)는 지고 · 진형을 바꾸면(또는 궁극기를 아끼면) 이기는" 문제를 찾아
//   src/fantasy/data_puzzles.js에 붙일 데이터 줄을 찍는다.
//   칸 1 = 진형 문제(무리 전투, 주제를 돌려 가며: 앞줄 · 치유 · 섞임), 칸 2 = 장 보스 문제(먼저 궁극기 타이밍 문제를 찾고, 없으면 진형 문제).
//   진형 문제: 자동 궁극기로 이기는 진형이 몇 개 남는 가장 높은 적 레벨 → 이기는 진형 중 다른 시드에서도 잘 이기는 것을 정답으로.
//   타이밍 문제: 자동 궁극기로는 어떤 진형도 못 이기는 레벨에서, 손 궁극기 방침(아끼기 · 모아 쓰기 · 보스 체력 반 뒤)으로 이기는 것.
//   방침은 시드가 달라도 같은 뜻으로 돌릴 수 있어 "진짜 정답"인지(다른 시드 승률) 함께 잰다. 정답 입력은 데이터 시드에서 기록한 틱.
const path = require('path');
const { loadAll } = require(path.join(__dirname, '..', 'test', 'helpers'));
const G = loadAll();
const FD = G.FD, FB = G.FB, Fan = G.Fan;

const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const range = s => { const out = []; for (const part of String(s).split(',')) { const [a, b] = part.split('-').map(Number); for (let x = a; x <= (b || a); x++) out.push(x); } return out; };
const TIMING = process.argv.includes('--timing');
const CHS = range(arg('ch', '6-20')), SLOTS = range(arg('slot', '1,2')), QUIET = process.argv.includes('--quiet');
const log = (...a) => { if (!QUIET) console.error(...a); };

const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const EXTRA_SEEDS = 4;

// ── 문제 초안 ──
const heroLv = ch => 40 + 10 * (ch - 6);   // 6장 40 … 20장 180
const unit = (id, L) => {
  const max = FD.RARITY[FD.HERO[id].rarity].maxTier;
  let t = FD.TIERS.findIndex(x => x.cap >= L);
  if (t < 0) t = FD.TIERS.length - 1;
  t = Math.min(t, max);
  return { id, lv: Math.min(L, FD.TIERS[t].cap), tier: t };
};
const THEMES = ['front', 'heal', 'mixed'];
const TIMING_PAT = ['shield', 'invuln'], DISPELLER = 'page';
// 주제별 후보 순서(늘어선 그대로가 나쁜 순서) · 적 무리
//   front: 앞에 약한 영웅이 늘어서 있다 / 적은 뒷줄을 노리는 민첩 전사 · 원거리
//   heal : 치유사가 6번째(늘어선 그대로면 빠진다) / 적은 광역 지속 피해
//   mixed: 섞인 순서 / 그 장 무리
const ROLE_ORDER = {
  front: ['mage', 'ranger', 'support', 'warrior', 'x', 'tank'],
  heal: ['tank', 'warrior', 'ranger', 'mage', 'x', 'support'],
  mixed: null,
};
const FOE_SET = {
  front: { melee: ['wolf', 'goblin', 'skeleton'], ranged: ['bat', 'spider', 'imp'] },
  heal: { melee: ['slime', 'golem', 'skeleton'], ranged: ['imp', 'spider', 'shroom'] },
};
const pickFrom = (rng, arr, not) => { const a = arr.filter(x => !not.includes(x)); return a.length ? a[Math.floor(rng.next() * a.length)] : null; };

const draft = (ch, slot, v = 0) => {
  const id = 'p' + ch + '_' + slot, seed = hash('pz|' + id + (v ? '|' + v : '')) || 1;
  const rng = G.rng(hash('draft|' + id + (v ? '|' + v : '')));
  // 칸 2: 장 보스가 보호막 · 무적 패턴이면 타이밍 주제(보스 강화를 벗기는 궁극기 — 페이지의 dispel — 를 후보에 넣는다)
  const bossPat = FD.BOSSES[FD.BOSS_KEYS[ch - 1]].pattern;
  const theme = slot === 1 ? THEMES[(ch - 6) % 3] : TIMING_PAT.includes(bossPat) ? 'boss_t' : 'boss';
  const facs = [FD.chapterFaction(ch), FD.BASE_FACTIONS[ch % 4], 'wanderer'];
  const pool = FD.HEROES.filter(h => facs.includes(h.faction));
  const roleOrder = ROLE_ORDER[theme] || ['tank', 'warrior', 'ranger', 'mage', 'support', 'x'];
  const chosen = [];
  for (const r of roleOrder) {
    const role = r === 'x' ? pickFrom(rng, ['tank', 'warrior', 'ranger', 'mage'], []) : r;
    const h = theme === 'boss_t' && r === 'mage' ? DISPELLER : pickFrom(rng, pool.filter(x => x.role === role && x.id !== DISPELLER).map(x => x.id), chosen);
    if (h) chosen.push(h);
  }
  let order = chosen;
  if (!ROLE_ORDER[theme]) {   // 섞임 · 보스: 결정론 섞기
    order = chosen.slice();
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  }
  const L = heroLv(ch), heroes = order.map(h => unit(h, L));
  let foes;
  if (theme === 'boss' || theme === 'boss_t') {
    const es = FD.enemiesFor({ ch, st: rng.int(1, 40), boss: true }, 20, 10, FD.chapterFaction(ch));
    foes = es.map(e => ({ mon: e.mon, lv: 1, tier: e.tier, pos: e.pos }));
  } else if (theme === 'mixed') {
    const es = FD.enemiesFor({ ch, st: rng.int(1, 40), elite: true }, 20, 10, FD.chapterFaction(ch));
    foes = es.map(e => ({ mon: e.mon, lv: 1, tier: e.tier, pos: e.pos }));
  } else {
    const S = FOE_SET[theme], mons = [];
    for (let p = 0; p < 5; p++) mons.push(pickFrom(rng, p < 2 ? S.melee : S.ranged, p < 2 ? [] : mons.slice(2)) || S.ranged[0]);
    foes = mons.map((mon, pos) => ({ mon, lv: 1, tier: pos === 0 && rng.next() < 0.5 ? 'strong' : 'mob', pos }));
  }
  return { id, ch, seed, theme, heroes, foes };
};
const withLv = (pz, lv) => Object.assign({}, pz, { foes: pz.foes.map(e => Object.assign({}, e, { lv: e.tier === 'strong' ? lv + 2 : lv })) });

// ── 전투 ──
const bossOf = bt => bt.foes.find(u => u.tier === 'boss') || null;
// policy(bt, ctx) → 이번 틱에 쓸 아군 번호들(손 궁극기). null이면 자동 궁극기
const fight = (pz, team, seed, policy) => {
  const sp = Fan.puzzleSpecs(pz, team);
  const bt = FB.fromSpecs(sp.allies, sp.foes, seed, { autoUlt: !policy });
  const ctx = {};
  while (!bt.result && bt.tick <= FB.K.LIMIT) {
    if (policy) for (const i of policy(bt, ctx)) FB.useUlt(bt, i);
    FB.step(bt, FB.K.TICK);
  }
  const fh = bt.foes.reduce((a, u) => a + (u.alive ? u.hp / u.maxHp : 0), 0) / bt.foes.length;
  return { win: bt.result === 'win', fh, tick: bt.tick, inputs: bt.inputs.map(x => ({ tick: x.tick, a: x.a })) };
};
const ready = u => u.alive && u.ult && u.energy >= FB.K.E_MAX;
const guarded = bt => bt.foes.some(u => u.alive && FB._sum(u, 'guard') >= 0.99);
// 보스가 패턴 강화(보호막 · 무적)를 두르고 있나
const bossBuffed = bt => { const b = bossOf(bt); return !!b && b.alive && b.st.some(x => (x.fx === 'shield' && x.v > 0) || x.fx === 'guard'); };
const minAllyHp = bt => bt.allies.reduce((m, u) => (u.alive ? Math.min(m, u.hp / u.maxHp) : m), 1);
const bossHp = bt => { const b = bossOf(bt); return b && b.alive ? b.hp / b.maxHp : 0; };
const bossEn = bt => { const b = bossOf(bt); return b && b.alive ? b.energy : 0; };
// 손 궁극기 방침(사람이 화면에서 따라 할 수 있는 말로): 한 영웅만 조건을 기다리고 나머지는 차는 대로 쓴다
const POLICIES = n => {
  const out = [];
  const asap = (bt, skip) => bt.allies.map((u, i) => i).filter(i => !skip(i) && ready(bt.allies[i]));
  out.push({ name: 'asap', f: bt => asap(bt, () => false) });
  for (let h = 0; h < n; h++) {
    for (let T = 60; T <= 480; T += 60) out.push({ name: 'hold:' + h + '@' + T, h, T, f: bt => asap(bt, i => i === h && bt.tick < T) });
    out.push({ name: 'bossHalf:' + h, h, f: bt => asap(bt, i => i === h && bossHp(bt) > 0.5) });
    out.push({ name: 'noGuard:' + h, h, f: bt => asap(bt, i => i === h && guarded(bt)) });
    out.push({ name: 'bossBuff:' + h, h, f: bt => asap(bt, i => i === h && !bossBuffed(bt)) });
    for (const r of [0.6, 0.4]) out.push({ name: 'needHeal:' + h + '@' + r, h, f: bt => asap(bt, i => i === h && minAllyHp(bt) > r) });
    for (const e of [700, 850]) out.push({ name: 'bossEnergy:' + h + '@' + e, h, f: bt => asap(bt, i => i === h && bossOf(bt) && bossEn(bt) < e) });
  }
  out.push({ name: 'bossHalfAll', f: bt => asap(bt, () => bossHp(bt) > 0.5) });
  out.push({ name: 'noGuardAll', f: bt => asap(bt, () => guarded(bt)) });
  for (const k of [2, 3]) out.push({ name: 'sync' + k, f: bt => { const r = asap(bt, () => false); return r.length >= Math.min(k, bt.allies.filter(u => u.alive && u.ult).length) ? r : []; } });
  return out;
};
const polByName = (n, name) => POLICIES(n).find(x => x.name === name);

// ── 진형 나열 ──
const perms = arr => arr.length <= 1 ? [arr.slice()] : arr.flatMap((x, i) => perms(arr.slice(0, i).concat(arr.slice(i + 1))).map(p => [x].concat(p)));
const combos = (arr, k) => k === 0 ? [[]] : arr.length < k ? [] : combos(arr.slice(1), k - 1).map(c => [arr[0]].concat(c)).concat(combos(arr.slice(1), k));
// canon: 뒷줄 순서는 후보 순서로 고정(120개) — 이분 탐색용. full: 720개
const teams = (ids, canon) => {
  const out = [];
  for (const five of combos(ids, Math.min(5, ids.length))) {
    for (const front of combos(five, 2)) for (const f of perms(front)) {
      const back = five.filter(x => !front.includes(x));
      for (const b of canon ? [back] : perms(back)) out.push(f.concat(b));
    }
  }
  return out;
};

const naive = pz => pz.heroes.slice(0, 5).map(h => h.id);
const winsAt = (pz, lv, list) => { const p = withLv(pz, lv); return list.filter(t => fight(p, t, pz.seed, null).win).length; };
const robust = (pz, team, policy) => { let w = 0; for (let k = 1; k <= EXTRA_SEEDS; k++) if (fight(pz, team, pz.seed + k * 7919, policy).win) w++; return w; };

const solveDraft = pz0 => {
  const ids = pz0.heroes.map(h => h.id), slot = +pz0.id.split('_')[1];
  const canon = teams(ids, true), full = teams(ids, false);
  // 자동 궁극기로 이기는 진형이 하나라도 있는 가장 높은 레벨 La(이분 탐색, canon)
  let lo = 1, hi = 2;
  while (winsAt(pz0, hi, canon) > 0 && hi < 4000) { lo = hi; hi *= 2; }
  if (winsAt(pz0, lo, canon) === 0) return { fail: 'no win at lv 1' };
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (winsAt(pz0, mid, canon) > 0) lo = mid; else hi = mid; }
  const La = lo;
  log(pz0.id, pz0.theme, 'La', La);

  // 칸 2: 타이밍 문제 먼저 — 자동으로는 어떤 진형도 못 이기는 레벨에서 손 궁극기 방침으로 이긴다
  if (slot === 2 && TIMING) {
    let keep = null;
    for (let lv = La + 1; lv <= La + Math.max(12, Math.round(La * 0.08)); lv++) {
      const p = withLv(pz0, lv);
      const rows = canon.map(t => ({ t, r: fight(p, t, pz0.seed, null) }));
      if (rows.some(x => x.r.win)) continue;
      rows.sort((a, b) => a.r.fh - b.r.fh);
      if (rows[0].r.fh > 0.6) break;
      let best = null;
      for (const { t } of rows.slice(0, 12)) {
        const n = t.filter(Boolean).length;
        for (const pol of POLICIES(n)) {
          if (pol.name === 'asap') continue;
          const r = fight(p, t, pz0.seed, pol.f);
          if (!r.win) continue;
          const rb = robust(p, t, pol.f), arb = robust(p, t, null);
          let near = 0;
          if (pol.T != null) for (const d of [-60, 60]) { const q = polByName(n, 'hold:' + pol.h + '@' + (pol.T + d)); if (q && fight(p, t, pz0.seed, q.f).win) near++; }
          const score = (rb - arb) * 10 + near * 3 + (pol.T != null ? 0 : 5);
          if (!best || score > best.score) best = { t, pol, r, rb, arb, near, score };
        }
        if (best && best.rb - best.arb >= 3) break;
      }
      if (best) log('   lv', lv, best.pol.name, 'rb', best.rb, 'arb', best.arb, 'near', best.near);
      if (best && best.rb - best.arb >= 2 && (!keep || best.score > keep.best.score)) keep = { lv, p, best };
      if (keep && keep.best.rb - keep.best.arb >= 3) break;
    }
    if (keep && full.every(t => !fight(keep.p, t, pz0.seed, null).win)) {
      const b = keep.best;
      return { pz: keep.p, lv: keep.lv, La, team: b.t, auto: false, inputs: b.r.inputs, policy: b.pol.name,
        note: b.pol.name + ' robust ' + b.rb + '/' + EXTRA_SEEDS + ' (auto ' + b.arb + '/' + EXTRA_SEEDS + ') near ' + b.near };
    }
    log(pz0.id, 'no timing answer → formation');
  }

  // 진형 문제: La에서 아래로 — 늘어선 그대로는 (다른 시드에서도) 지고, 다른 시드에서도 다 이기는 진형이 있는 가장 높은 레벨.
  //   이기는 진형이 너무 많아지면(canon 30개 넘음) 그만 내려간다
  for (let lv = La; lv >= Math.max(1, Math.round(La * 0.6)); lv--) {
    const p = withLv(pz0, lv);
    if (fight(p, naive(pz0), pz0.seed, null).win) continue;
    const nrb = robust(p, naive(pz0), null);
    if (nrb > 1) continue;
    const w = canon.filter(t => fight(p, t, pz0.seed, null).win).length;
    if (w > 30) break;
    const winners = full.map(t => ({ t, r: fight(p, t, pz0.seed, null) })).filter(x => x.r.win);
    if (!winners.length) continue;
    winners.sort((a, b) => a.r.tick - b.r.tick);
    let W = null;
    for (const x of winners.slice(0, 60)) { x.rb = robust(p, x.t, null); if (x.rb === EXTRA_SEEDS) { W = x; break; } }
    if (!W) continue;
    return { pz: p, lv, La, team: W.t, auto: true, inputs: [],
      note: 'winners ' + winners.length + '/720 canon ' + w + '/120 robust ' + W.rb + '/' + EXTRA_SEEDS + ' naiveRobust ' + nrb + '/' + EXTRA_SEEDS };
  }
  return { fail: 'no formation answer' };
};
// 초안이 안 풀리면 다른 섞기(v)로 다시
const solve = (ch, slot) => {
  for (let v = 0; v < 4; v++) {
    const s = solveDraft(draft(ch, slot, v));
    if (!s.fail) return s;
    log('p' + ch + '_' + slot, 'v' + v, s.fail);
  }
  return { fail: 'all variants failed' };
};

const gold = ch => 2000 + 400 * (ch - 6);
const row = s => {
  const p = s.pz;
  const H = p.heroes.map(h => `{ id: '${h.id}', lv: ${h.lv}, tier: ${h.tier} }`).join(', ');
  const F = p.foes.map(e => `{ mon: '${e.mon}', lv: ${e.lv}, tier: '${e.tier}', pos: ${e.pos} }`).join(', ');
  const T = s.team.map(x => (x ? `'${x}'` : 'null')).join(', ');
  const I = s.inputs.map(x => `{ tick: ${x.tick}, a: ${x.a} }`).join(', ');
  return `    // ${p.theme} · 적 Lv${s.lv} (자동 승리 상한 ${s.La}) · ${s.note}\n` +
    `    { id: '${p.id}', ch: ${p.ch}, seed: ${p.seed}, heroes: [${H}],\n      foes: [${F}],\n      auto: ${s.auto}, solution: { team: [${T}], inputs: [${I}], auto: ${s.auto} }, reward: { dia: 50, flyer: 1, gold: ${gold(p.ch)} } },`;
};

const t0 = Date.now();
for (const ch of CHS) for (const slot of SLOTS) {
  const s = solve(ch, slot);
  if (s.fail) { console.log(`    // p${ch}_${slot}: 실패 — ${s.fail}`); continue; }
  console.log(row(s));
  log('  ', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
