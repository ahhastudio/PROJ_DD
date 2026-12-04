'use strict';
// 심층 탐사 — 칸을 골라 내려가는 4층 로그라이크. DOM 없음. 표는 data_delve.js(FD.DELVE · FD.BOONS).
//   3일 창(Fan.delveKey, DELVE.windowDays)마다 한 판. 창이 앞으로 바뀌면 진행 중이던 판은 끝난다(받은 보상은 그대로).
//   층 = 줄 × 3칸, 마지막 줄은 가운데 보스 한 칸. 지금 칸에서 다음 줄의 이웃 칸(같은 칸 · 좌우 한 칸)으로만 간다.
//   고르면 그 줄의 다른 칸과 지나온 줄은 사라진다(gone). 처음 자리는 r = -1, c = 1(첫 줄 세 칸 어디로든).
//   영웅 hp(비율) · 에너지는 판에 적혀 다음 전투로 이어진다. hp 0 = 쓰러짐(부활 칸 · 물약으로만 돌아온다).
//   전투 칸은 run.fight = {r, c, seed}만 세우고(전투를 처음 열면 started = true → 끝날 때까지 출전 명단 잠금) 전투는 delveBattle이 연다 — 다시 열어도(새로 고침 뒤에도) 같은 시드 · 같은 시작 상태.
//   이기면 그 칸으로 자리를 옮긴다. 지면 쓰러진 영웅 hp 0 · 남은 적 hp를 칸에 적고 같은 칸에 다시 도전할 수 있다.
//   고르기(축복 offer · 도우미 helperOffer · 부활 revivePick)는 다음 칸으로 가면 사라진다(건너뛰기).
//   굴림은 fan.seed + 창 열쇠 + 층 + 칸으로 시드한다(fan.rs는 쓰지 않는다).
// 상태: fan.delve = { key, run, runs(끝까지 깬 판 수), bestFloor(깬 층 최고 0~4) }
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  const D = Fan.DELVE = FD.DELVE;
  const KINDS = Object.keys(D.kinds);
  const FIGHT = { fight: true, elite: true, boss: true };
  const DAY = 86400000, MID = Math.floor(D.lanes / 2), GROUP_I = 12;   // GROUP_I: enemiesFor 순번 → 늘 5마리
  const E_MAX = () => G.FB.K.E_MAX;

  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const seedOf = (fan, ...parts) => (Math.imul(fan.seed | 0, 2654435761) ^ hash(parts.join('|'))) >>> 0;

  // 3일 창 열쇠: 현지 날짜의 날 번호(UTC 자정 기준 정수)를 windowDays로 내린 날의 YYYY-MM-DD
  Fan.delveKey = now => {
    const d = new Date(now), W = D.windowDays;
    const n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
    const e = new Date((n - (((n % W) + W) % W)) * DAY), p = x => String(x).padStart(2, '0');
    return e.getUTCFullYear() + '-' + p(e.getUTCMonth() + 1) + '-' + p(e.getUTCDate());
  };

  Fan.newDelve = () => ({ key: '', run: null, runs: 0, bestFloor: 0 });
  const dv = fan => fan.delve || (fan.delve = Fan.newDelve());
  const runOf = fan => dv(fan).run;

  // ── 적 강도 ──
  const groupSpec = (ch, kind, st = 1) => ({ ch, st, boss: kind === 'boss', elite: kind === 'elite' });
  const groupPower = es => es.reduce((a, e) => a + FD.powerOf(FD.monsterStats(e.mon, e.lv, e.tier)), 0);
  const powerAt = (ch, kind, ref) => groupPower(FD.enemiesFor(groupSpec(ch, kind), GROUP_I, ref, FD.chapterFaction(ch)));
  const REF = new Map();
  // 그 장 무리(5마리, kind = fight · elite · boss 구성)의 전투력이 target에 가장 가까운 기준 레벨(이분 탐색, 캐시)
  Fan.fitRef = (ch, target, kind = 'fight') => {
    target = Math.max(1, Math.round(target));
    const key = ch + '|' + kind + '|' + target;
    if (REF.has(key)) return REF.get(key);
    const pw = ref => powerAt(ch, kind, ref);
    let lo = 1, hi = 2, ref;
    if (pw(lo) >= target) ref = lo;
    else {
      while (pw(hi) < target && hi < 1e6) { lo = hi; hi *= 2; }
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pw(mid) < target) lo = mid; else hi = mid; }
      ref = target - pw(lo) <= pw(hi) - target ? lo : hi;
    }
    if (REF.size > 4000) REF.clear();
    REF.set(key, ref);
    return ref;
  };
  // 칸의 적(결정론): 장 무리 · 순번은 칸 시드, 강도 = 판 전투력 × 층 배율 × 정예 · 보스 배율
  Fan.delveEnemies = (fan, floor, r, c, kind) => {
    const R = runOf(fan);
    if (!R || !FIGHT[kind] || D.pw[floor] == null) return null;
    const rng = G.rng(seedOf(fan, R.key, floor, r, c, 'foe'));
    const ch = rng.int(1, FD.CHAPTERS), st = rng.int(1, 40);
    const mul = kind === 'elite' ? D.elite : kind === 'boss' ? D.boss : 1;
    const ref = Fan.fitRef(ch, R.pw * D.pw[floor] * mul, kind);
    return FD.enemiesFor(groupSpec(ch, kind, st), GROUP_I, ref, FD.chapterFaction(ch));
  };

  // 실제 레벨(유대 공유 레벨 아님) 기준 전투력 상위 5명 [id, 전투력]
  const top5 = fan => Object.keys(fan.heroes).filter(id => FD.HERO[id])
    .map(id => [id, FD.powerOf(Fan.statsAt(fan, id, fan.heroes[id].lv))])
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5);

  const mkGrid = (fan, key, floor) => {
    const n = D.rows[floor], grid = [];
    for (let r = 0; r < n - 1; r++) {
      const row = [];
      for (let c = 0; c < D.lanes; c++) row.push({ k: G.rng(seedOf(fan, key, floor, r, c, 'kind')).weighted(KINDS, k => D.kinds[k]), gone: false });
      grid.push(row);
    }
    const last = new Array(D.lanes).fill(null);
    last[MID] = { k: 'boss', gone: false };
    grid.push(last);
    return grid;
  };

  // ── 판 ──
  // 창이 앞으로 바뀌었으면 판을 끝낸다(시계가 뒤로 가면 그대로)
  Fan.delveRoll = (fan, now = Date.now()) => {
    const d = dv(fan);
    if (d.run && Fan.delveKey(now) > d.run.key) d.run = null;
  };
  // 그 창에 판이 없을 때만 만든다(창마다 한 판). 이미 만든 창이면 지금 판(버렸으면 null)
  Fan.delveStart = (fan, now = Date.now()) => {
    if (!fan.unlocked || !fan.unlocked.delve) return null;
    Fan.delveRoll(fan, now);
    const d = dv(fan), k = Fan.delveKey(now);
    if (k <= d.key) return d.run;
    const pw = top5(fan).reduce((a, x) => a + x[1], 0);
    if (!(pw > 0)) return null;
    d.key = k;
    d.run = {
      key: k, floor: 0, r: -1, c: MID, pw, grid: mkGrid(fan, k, 0),
      team: fan.team.map(id => (id && fan.heroes[id] ? id : null)),
      hp: {}, en: {}, boons: [], offer: null, helpers: [], helperOffer: null,
      revive: 1, revivePick: false, fight: null, done: false,
    };
    return d.run;
  };
  Fan.delveQuit = fan => { dv(fan).run = null; };

  const isHelper = id => typeof id === 'string' && id.startsWith('h:');
  const hpOf = (R, id) => (typeof R.hp[id] === 'number' ? R.hp[id] : 1);
  const isMember = (fan, R, id) => typeof id === 'string' && (isHelper(id) ? R.helpers.some(h => 'h:' + h.id === id) : !!(fan.heroes[id] && FD.HERO[id]));
  const deadList = (fan, R) => Object.keys(R.hp).filter(id => R.hp[id] === 0 && isMember(fan, R, id)).sort();
  const extra = (R, k) => R.boons.reduce((a, id) => a + ((FD.BOON[id] && FD.BOON[id].eff[k]) || 0), 0);
  // 출전 명단 잠금: 그 칸 전투를 한 번 열었으면(run.fight.started) 끝날 때까지 — 새로 고침 뒤 다시 열어도 같은 명단
  const locked = R => !!(R.fight && R.fight.started);

  // 축복 n개(가진 것 빼고, 희귀도 무게, 겹치지 않게)
  const rollBoons = (fan, R, salt, n) => {
    const rng = G.rng(seedOf(fan, R.key, salt, 'boon'));
    const pool = FD.BOONS.filter(b => !R.boons.includes(b.id)), out = [];
    while (out.length < n && pool.length) {
      const b = rng.weighted(pool, x => FD.BOON_RARE_W[x.rare] || 1);
      out.push(b.id); pool.splice(pool.indexOf(b), 1);
    }
    return out;
  };
  // 안 가진 영웅 3명(이미 도우미인 영웅 빼고)
  const rollHelpers = (fan, R, salt) => {
    const rng = G.rng(seedOf(fan, R.key, salt, 'helper'));
    const pool = FD.HEROES.map(h => h.id).filter(id => !fan.heroes[id] && !R.helpers.some(h => h.id === id)), out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
    return out;
  };

  Fan.delveMoves = fan => {
    const R = runOf(fan);
    if (!R || R.done || R.fight) return [];
    const r = R.r + 1, out = [];
    if (r >= R.grid.length) return out;
    for (let c = R.c - 1; c <= R.c + 1; c++) { const x = R.grid[r][c]; if (x && !x.gone) out.push({ r, c }); }
    return out;
  };

  Fan.delveMove = (fan, c, now = Date.now()) => {
    Fan.delveRoll(fan, now);
    const R = runOf(fan);
    if (!R || !Fan.delveMoves(fan).some(m => m.c === c)) return null;
    const r = R.r + 1, cell = R.grid[r][c];
    for (let rr = 0; rr < r; rr++) for (const x of R.grid[rr]) if (x) x.gone = true;
    R.grid[r].forEach((x, cc) => { if (x && cc !== c) x.gone = true; });
    R.offer = null; R.helperOffer = null; R.revivePick = false;
    const res = { kind: cell.k, r, c };
    if (FIGHT[cell.k]) {
      R.fight = { r, c, seed: seedOf(fan, R.key, R.floor, r, c, 'fight') };
      return res;
    }
    R.r = r; R.c = c;
    const salt = R.floor + '|' + r + '|' + c;
    if (cell.k === 'spring') {
      const add = D.spring.hp + extra(R, 'springP');
      for (const id in R.hp) if (R.hp[id] > 0) R.hp[id] = Math.min(1, R.hp[id] + add);
      const ids = R.team.filter(Boolean).concat(R.helpers.map(h => 'h:' + h.id));
      for (const id of new Set(ids)) if (hpOf(R, id) > 0) R.en[id] = Math.min(E_MAX(), (R.en[id] || 0) + D.spring.energy);
    } else if (cell.k === 'revive') {
      res.dead = deadList(fan, R);
      R.revivePick = res.dead.length > 0;
    } else if (cell.k === 'boon') {
      const o = rollBoons(fan, R, salt, D.boonOffer);
      R.offer = o.length ? o : null; res.offer = o.slice();
    } else if (cell.k === 'helper') {
      const o = R.helpers.length < D.helpersMax ? rollHelpers(fan, R, salt) : [];
      R.helperOffer = o.length ? o : null; res.offer = o.slice();
    }
    return res;
  };

  Fan.delvePickBoon = (fan, i) => {
    const R = runOf(fan);
    if (!R || R.done || !R.offer || !Number.isInteger(i) || !R.offer[i]) return false;
    R.boons.push(R.offer[i]);
    R.offer = null;
    return true;
  };
  // 도우미: 상위 5명(실제 레벨) 중 최저 레벨 · 최저 단계로. 진형에는 delveSetTeam으로 'h:<영웅>'을 넣는다
  Fan.delvePickHelper = (fan, i) => {
    const R = runOf(fan);
    if (!R || R.done || locked(R) || !R.helperOffer || !Number.isInteger(i) || !R.helperOffer[i] || R.helpers.length >= D.helpersMax) return false;
    const id = R.helperOffer[i];
    if (fan.heroes[id] || R.helpers.some(h => h.id === id)) return false;
    const top = top5(fan).map(x => fan.heroes[x[0]]);
    const lv = top.length ? Math.min(...top.map(h => h.lv)) : 1, tier = top.length ? Math.min(...top.map(h => h.tier)) : 0;
    R.helpers.push({ id, lv, tier: Math.min(tier, FD.RARITY[FD.HERO[id].rarity].maxTier) });
    R.helperOffer = null;
    return true;
  };
  // 부활 칸에서 쓰러진 영웅 한 명을 고른다
  Fan.delvePickRevive = (fan, id) => {
    const R = runOf(fan);
    if (!R || R.done || locked(R) || !R.revivePick || !deadList(fan, R).includes(id)) return false;
    R.hp[id] = D.revive.hp;
    R.revivePick = false;
    return true;
  };
  // 부활 물약(판마다 1)
  Fan.delveRevive = (fan, id) => {
    const R = runOf(fan);
    if (!R || R.done || locked(R) || !(R.revive > 0) || !deadList(fan, R).includes(id)) return false;
    R.hp[id] = D.revive.hp;
    R.revive--;
    return true;
  };

  // 상인(지금 칸이 상인일 때): 'boon' 축복 1개 · 'heal' 산 영웅 전원 hp +DELVE_HEAL. 탐사 주화로 산다
  Fan.delveBuy = (fan, what) => {
    const R = runOf(fan);
    if (!R || R.done || R.fight || R.r < 0 || (what !== 'boon' && what !== 'heal')) return null;
    const cell = R.grid[R.r][R.c];
    if (!cell || cell.k !== 'merchant') return null;
    const cost = D.merchant[what];
    if (!(fan.cur.coin >= cost)) return null;
    if (what === 'boon') {
      const b = rollBoons(fan, R, 'buy|' + R.floor + '|' + R.r + '|' + R.c + '|' + R.boons.length, 1)[0];
      if (!b) return null;
      fan.cur.coin -= cost;
      R.boons.push(b);
      return { boon: b, cost };
    }
    fan.cur.coin -= cost;
    for (const id in R.hp) if (R.hp[id] > 0) R.hp[id] = Math.min(1, R.hp[id] + FD.DELVE_HEAL);
    return { heal: FD.DELVE_HEAL, cost };
  };

  // 진형: 5칸, 가진 영웅 또는 판의 도우미('h:<영웅>'), 겹침 · 쓰러진(hp 0) 영웅 금지. 그 칸 전투를 연 뒤엔 끝날 때까지 못 바꾼다
  Fan.delveSetTeam = (fan, team) => {
    const R = runOf(fan);
    if (!R || R.done || !Array.isArray(team) || team.length !== 5 || locked(R)) return false;
    const seen = new Set();
    for (const id of team) {
      if (id == null) continue;
      if (!isMember(fan, R, id) || seen.has(id) || hpOf(R, id) <= 0) return false;
      seen.add(id);
    }
    R.team = team.map(id => (id == null ? null : id));
    return true;
  };

  // 축복 → 아군 전체 효과(진영 · 역할 한정 축복은 빼고 — 그건 그 영웅의 spec.mod로)
  Fan.delveAllyMod = fan => {
    const R = runOf(fan);
    return Fan.sumEff((R ? R.boons : []).map(id => FD.BOON[id]).filter(b => b && !b.only).map(b => b.eff));
  };

  // 지금 칸(run.fight) 전투. 쓰러진 영웅 · 쓰러뜨린 적은 나오지 않는다(시작 hp 최소 1 규칙 때문에 빼야 한다)
  Fan.delveBattle = (fan, now = Date.now(), mods) => {
    const R = runOf(fan);
    if (!R || R.done || !R.fight) return null;
    const { r, c, seed } = R.fight, cell = R.grid[r][c];
    const enemies = Fan.delveEnemies(fan, R.floor, r, c, cell.k);
    const fh = Array.isArray(cell.foeHp) ? cell.foeHp : null;
    const idx = enemies.map((_, i) => i).filter(i => !(fh && typeof fh[i] === 'number' && fh[i] <= 0));
    if (!idx.length) return null;
    const own = R.team.map(id => (id && !isHelper(id) && fan.heroes[id] && hpOf(R, id) > 0 ? id : null));
    const allyMod = Fan.delveAllyMod(fan);
    const sp = G.FB.setupSpecs(fan, own, idx.map(i => enemies[i]), { allyMod, mods });
    R.team.forEach((id, pos) => {
      if (!isHelper(id) || hpOf(R, id) <= 0) return;
      const h = R.helpers.find(x => 'h:' + x.id === id);
      const spec = h && G.FB.heroSpec(h.id, h.lv, h.tier, pos, { ref: id });
      if (spec) sp.allies.push(spec);
    });
    if (!sp.allies.length) return null;
    sp.allies.sort((a, b) => a.pos - b.pos);
    const only = R.boons.map(id => FD.BOON[id]).filter(b => b && b.only);
    for (const s of sp.allies) {
      const add = only.filter(b => (b.only.faction ? s.faction === b.only.faction : s.role === b.only.role)).map(b => b.eff);
      if (add.length) s.mod = Object.assign({}, s.mod, Fan.sumEff([s.mod].concat(add)));
    }
    const start = { a: {}, f: idx.map(i => (fh && typeof fh[i] === 'number' ? fh[i] : null)) };
    for (const s of sp.allies) start.a[s.ref] = { hp: hpOf(R, s.ref), energy: R.en[s.ref] || 0 };
    const bt = G.FB.create(sp.allies, sp.foes, seed, Object.assign({}, sp.opts, { start }));
    bt.delve = { key: R.key, floor: R.floor, r, c, kind: cell.k, foeIdx: idx, nFoes: enemies.length, allyMod, claimed: false };
    R.fight.started = true;
    return Fan.sideStart(fan, 'delve', bt);
  };

  const modeMul = mods => { const m = mods && mods.mul ? mods.mul('modeCoin') : 1; return m > 0 ? m : 1; };

  // 전투 끝내기. 끝나지 않은 bt면 "물러나기"(지금 상태를 진 것처럼 적는다). → { win, rewards, floor, done } | null
  Fan.delveFinish = (fan, bt, now = Date.now(), mods) => {
    const R = runOf(fan), m = bt && bt.delve;
    if (!R || R.done || !R.fight || !m || m.claimed) return null;
    if (m.key !== R.key || m.floor !== R.floor || m.r !== R.fight.r || m.c !== R.fight.c) return null;
    m.claimed = true;
    const live = Fan.sideLive(fan);
    if (live && live.bt === bt) Fan.sideClose(fan);
    const es = G.FB.endState(bt), cell = R.grid[m.r][m.c];
    for (const ref in es.a) { R.hp[ref] = es.a[ref].hp; R.en[ref] = es.a[ref].energy; }
    R.fight = null;
    if (Fan.actBattle) Fan.actBattle(fan, bt, now);
    if (G.FB.over(bt) !== 'win') {
      const fh = new Array(m.nFoes).fill(0);
      m.foeIdx.forEach((i, j) => { fh[i] = es.f[j]; });
      cell.foeHp = fh;
      return { win: false, rewards: {}, floor: m.floor, done: false };
    }
    delete cell.foeHp;
    const aw = D.afterWin + extra(R, 'afterWin');
    for (const id in R.hp) if (R.hp[id] > 0) R.hp[id] = Math.min(1, R.hp[id] + aw);
    const coinMul = (1 + extra(R, 'coinP')) * modeMul(mods);
    const rewards = { coin: Math.round((m.kind === 'boss' ? D.coin.boss[m.floor] : D.coin[m.kind]) * coinMul) };
    if (m.kind === 'boss') Object.assign(rewards, D.ess[m.floor]);
    for (const k in rewards) fan.cur[k] = (fan.cur[k] || 0) + rewards[k];
    R.r = m.r; R.c = m.c;
    // 정예는 확률(charmElite), 3층 보스는 꼭 부적 1 — 굴림은 fan.seed + 창 열쇠 + 층 + 칸(fan.rs 안 씀)
    let charm = null;
    const rr = Fan.charmRng(seedOf(fan, 'charm', m.key, m.floor, m.r, m.c));
    if (m.kind === 'elite' ? rr() < D.charmElite : (m.kind === 'boss' && m.floor >= D.rows.length - 1)) {
      const uid = Fan.charmGain(fan, undefined, rr);
      charm = uid ? { uid, id: Fan.charmFind(fan, uid).id } : { uid: null, coin: Fan.CHARM.bagFullCoin };
    }
    if (Fan.count) Fan.count(fan, 'delve', 1, now);
    if (m.kind === 'boss') {
      const d = dv(fan);
      d.bestFloor = Math.max(d.bestFloor, m.floor + 1);
      if (m.floor >= D.rows.length - 1) { R.done = true; d.runs++; }
      else {
        R.floor++; R.grid = mkGrid(fan, R.key, R.floor); R.r = -1; R.c = MID;
        R.offer = null; R.helperOffer = null; R.revivePick = false;
      }
    }
    return { win: true, rewards, floor: m.floor, done: R.done, charm };
  };
})();
