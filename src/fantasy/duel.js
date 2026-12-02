'use strict';
// 결투장 — 가짜 서버 순위전. 상대 · 순위표는 모두 가짜(우리 농담 단어로 만든 이름)이고 네트워크는 없다. DOM 없음.
//   상대 3명(내 진형 전투력 × opp[k]) · 하루 5판 · 시작할 때 진 것으로 먼저 적고(횟수 −1 · rating −lose · 메달 lose),
//   이기면 되돌리고 승리 공식을 적용한다 → 도중에 닫아도 진 것.
//   날이 앞으로 바뀌면 사용 · 새로고침 0 + 방어 결과 defense번(rating ±defStep). 주가 앞으로 바뀌면 지난 주 순위로 우편 보상(duelWeek)
//   + rating을 1000 쪽으로 weekKeep만큼 당긴다. 열쇠는 글자 비교(앞으로만), 시드는 fan.seed + 열쇠(fan.rs 안 씀). 다이아 없음.
// 상태: fan.duel = { day, week, used, refresh, rating, def:[5], log:[{at, kind:'atk'|'def', win, d}] (최대 20), wins }
G.Fan = G.Fan || {};
(() => {
  const FD = G.FD, Fan = G.Fan;
  const DAY = 86400000;

  Fan.DUEL = {
    daily: 5, start: 1000, opp: [0.75, 0.9, 1.05], win: { base: 20, per100: 10, min: 8, max: 40 }, lose: 10,
    medal: { win: 12, lose: 4 }, defense: 3, defStep: 8, board: 60, weekKeep: 0.5, logMax: 20, ranks: FD.DUEL_RANKS,
  };
  const D = Fan.DUEL;

  FD.addTextKeys(['fan.mail.duelWeek.t', 'fan.mail.duelWeek.b']);

  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const seedOf = (fan, ...parts) => (Math.imul(fan.seed | 0, 2654435761) ^ hash(parts.join('|'))) >>> 0;
  // 작은 시드 난수(mulberry32)
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  Fan.newDuel = () => ({ day: '', week: '', used: 0, refresh: 0, rating: D.start, def: [null, null, null, null, null], log: [], wins: 0 });
  const ds = fan => fan.duel || (fan.duel = Fan.newDuel());
  const open = fan => !!(fan.unlocked && fan.unlocked.duel);
  const pushLog = (d, e) => { d.log.push(e); while (d.log.length > D.logMax) d.log.shift(); return e; };
  const nameOf = (r, n) => '[S' + n + '] ' + G.t('fan.du.na.' + Math.floor(r() * FD.DUEL_WORDS.a)) + G.t('fan.du.nb.' + Math.floor(r() * FD.DUEL_WORDS.b));

  // ---- 가짜 순위표 ----
  const dayIdx = (wk, now) => {   // 주 월요일 이후 지난 날(0~6)
    const [y, m, d] = wk.split('-').map(Number), n = new Date(now);
    return Math.max(0, Math.min(6, Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - Date.UTC(y, m - 1, d)) / DAY)));
  };
  // 가짜 board명: 1500에서 아래로 줄지어 서고, 날마다 조금(+4 안팎) 오른다
  const bots = (fan, wk, di) => {
    const r = rng(seedOf(fan, 'duelBoard', wk)), out = [];
    for (let i = 0; i < D.board; i++) {
      const base = 1500 - i * 11 + Math.round((r() - 0.5) * 24), grow = 2 + Math.floor(r() * 5);
      out.push({ name: nameOf(r, 1 + Math.floor(r() * FD.DUEL_SERVERS)), rating: base + grow * di });
    }
    return out;
  };
  const rankIn = (fan, wk, di, rating) => {
    const b = bots(fan, wk, di);
    const rank = 1 + b.filter(x => x.rating > rating).length;
    return { rank, bots: b };
  };
  // duelTop(ModPal): 보여 주기만 바꾼다 — 내 줄 1위 · 표시 점수 = 1위 봇 + 17. d.rating · 주간 정산(rankIn)은 진짜 점수 그대로.
  //   가짜 표에도 realRank(진짜 순위)를 실어 「주간 보상 예상」이 진짜 순위를 따르게 한다(Fan.duelRewardRank)
  Fan.duelBoard = (fan, now = Date.now(), mods) => {
    Fan.duelRoll(fan, now);
    const d = ds(fan), wk = Fan.weekKey(now), { rank, bots: b } = rankIn(fan, wk, dayIdx(wk, now), d.rating);
    const all = b.map(x => ({ name: x.name, rating: x.rating, me: false }));
    if (mods && mods.flag && mods.flag('duelTop')) {
      all.sort((x, y) => y.rating - x.rating);
      const shown = (all.length ? all[0].rating : d.rating) + 17;
      return { rank: 1, fake: true, realRank: rank, top: [{ name: '', rating: shown, me: true }].concat(all).slice(0, 10) };
    }
    all.push({ name: '', rating: d.rating, me: true });
    all.sort((x, y) => y.rating - x.rating || (x.me ? -1 : y.me ? 1 : 0));
    return { rank, top: all.slice(0, 10) };
  };
  // 주간 보상 예상에 쓸 순위: 가짜 1위 표면 진짜 순위
  Fan.duelRewardRank = b => (b && b.fake && b.realRank ? b.realRank : b ? b.rank : 1);
  const rewardOf = rank => { for (const [lim, r] of D.ranks) if (rank <= lim) return Object.assign({}, r); return Object.assign({}, D.ranks[D.ranks.length - 1][1]); };

  // ---- 날 · 주 굴림 ----
  Fan.duelRoll = (fan, now = Date.now()) => {
    if (!open(fan)) return;
    const d = ds(fan), wk = Fan.weekKey(now), dk = Fan.dayKey(now);
    if (wk > d.week) {
      if (d.week) {   // 지난 주 마지막 날 순위로 보상 → 우편, rating을 1000 쪽으로
        const { rank } = rankIn(fan, d.week, 6, d.rating);
        if (Fan.mailSend) Fan.mailSend(fan, { key: 'duelWeek', vars: { rank }, rewards: rewardOf(rank), now });
        d.rating = D.start + Math.floor((d.rating - D.start) * D.weekKeep);
      }
      d.week = wk;
    }
    if (dk > d.day) {
      const first = d.day === '';   // 처음 여는 날은 지킬 기록이 없다 → 방어 굴림 없음
      d.day = dk; d.used = 0; d.refresh = 0;
      const r = rng(seedOf(fan, 'duelDef', dk)), p = d.def.some(Boolean) ? 0.5 : 0.3;
      for (let i = 0; i < (first ? 0 : D.defense); i++) {
        const win = r() < p, dd = win ? D.defStep : -D.defStep;
        d.rating = Math.max(0, d.rating + dd);
        pushLog(d, { at: now, kind: 'def', win, d: dd });
      }
    }
  };

  // ---- 상대 ----
  // 영웅 5명(서로 다름)을 고르고, 같은 레벨 · 내 최고 단계로 진형 전투력을 목표에 맞춘다
  const powerOf = (ids, lv, tier) => ids.reduce((s, id) => s + FD.powerOf(Fan.baseStats(id, lv, tier)), 0);
  const makeTeam = (r, target, tier) => {
    const pool = FD.HEROES.map(h => h.id), ids = [];
    while (ids.length < 5 && pool.length) ids.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    ids.sort((a, b) => (['tank', 'warrior'].includes(FD.HERO[b].role) ? 1 : 0) - (['tank', 'warrior'].includes(FD.HERO[a].role) ? 1 : 0));
    let lv = 1, best = Infinity;
    for (let l = 1; l <= 400; l++) { const e = Math.abs(powerOf(ids, l, tier) - target); if (e < best) { best = e; lv = l; } }
    return { team: ids.map((id, pos) => ({ id, lv, tier, pos })), power: Math.round(powerOf(ids, lv, tier)) };
  };
  Fan.duelOpponents = (fan, now = Date.now()) => {
    Fan.duelRoll(fan, now);
    if (!open(fan)) return [];
    const d = ds(fan), my = Fan.teamPower(fan);
    if (!(my > 0)) return [];
    const tier = Math.max(0, ...fan.team.map(id => (id && fan.heroes[id] ? fan.heroes[id].tier : 0)));
    const r = rng(seedOf(fan, 'duelOpp', Fan.dayKey(now), d.refresh));
    return D.opp.map((m, k) => {
      const t = makeTeam(r, my * m, tier);
      return { name: nameOf(r, 1 + Math.floor(r() * FD.DUEL_SERVERS)), server: 0, rating: d.rating + (k - 1) * 100, team: t.team, power: t.power };
    }).map(o => { o.server = Number(/^\[S(\d+)\]/.exec(o.name)[1]); return o; });
  };
  // 새로고침: 무료, 시드만 바뀐다(하루 제한 없음)
  Fan.duelRefresh = (fan, now = Date.now()) => {
    if (!open(fan)) return false;
    Fan.duelRoll(fan, now);
    ds(fan).refresh++;
    return true;
  };

  // ---- 방어 진형 ----
  Fan.duelSetDefense = (fan, team5) => {
    if (!Array.isArray(team5) || team5.length !== 5) return false;
    const ids = team5.filter(Boolean);
    if (new Set(ids).size !== ids.length || !ids.every(id => FD.HERO[id] && fan.heroes[id])) return false;
    ds(fan).def = team5.map(x => x || null);
    return true;
  };

  // ---- 전투 ----
  const winGain = (opp, before) => {
    const W = D.win;
    return Math.max(W.min, Math.min(W.max, Math.round(W.base + W.per100 * (opp - before) / 100)));
  };
  // 시작할 때 진 것으로 먼저 적는다. seed가 정수가 아니면 fan.seed + 날 · 사용 횟수
  Fan.duelBattle = (fan, k, seed, now = Date.now(), mods) => {
    if (!open(fan) || !Number.isInteger(k) || k < 0 || k >= D.opp.length) return null;
    Fan.duelRoll(fan, now);
    const d = ds(fan);
    if (d.used >= D.daily) return null;
    const opp = Fan.duelOpponents(fan, now)[k];
    if (!opp) return null;
    const sp = G.FB.setupSpecs(fan, fan.team, [], { mods });
    if (!sp.allies.length) return null;
    const foes = opp.team.map(t => G.FB.heroSpec(t.id, t.lv, t.tier, t.pos));
    const sd = Number.isInteger(seed) ? seed >>> 0 : seedOf(fan, 'duelBattle', d.day, d.used);
    const bt = G.FB.fromSpecs(sp.allies, foes, sd, Object.assign({}, sp.opts, { foeBonus: true }));
    const before = d.rating;
    d.used++;
    d.rating = Math.max(0, d.rating - D.lose);
    fan.cur.medal = (fan.cur.medal || 0) + D.medal.lose;
    const entry = pushLog(d, { at: now, kind: 'atk', win: false, d: d.rating - before });
    bt.duel = { k, opp, before, lost: before - d.rating, paid: false, entry };
    return Fan.sideStart(fan, 'duel', bt);
  };

  // 끝난 전투 → { win, dRating, medal }. 한 번만(그만두기는 시작 때 적은 패배 그대로)
  Fan.duelFinish = (fan, bt, now = Date.now(), mods) => {
    const m = bt && bt.duel;
    if (!m || m.paid) return null;
    m.paid = true;
    const live = Fan.sideLive(fan);
    if (live && live.bt === bt) Fan.sideClose(fan);
    const d = ds(fan), over = G.FB.over(bt), win = over === 'win' || (!!over && !!(mods && mods.flag && mods.flag('duelWin')));   // duelWin: 끝까지 간 진 싸움도 정상 승리(그만두기는 그대로 패배)
    let out;
    if (win) {
      const gain = winGain(m.opp.rating, m.before), cm = mods && mods.mul ? mods.mul('modeCoin') : 1;
      const medal = Math.round(D.medal.win * (cm > 0 ? cm : 1));
      d.rating = Math.max(0, d.rating + m.lost) + gain;
      fan.cur.medal = (fan.cur.medal || 0) - D.medal.lose + medal;
      d.wins++;
      if (m.entry) { m.entry.win = true; m.entry.d = gain; }
      out = { win: true, dRating: gain, medal };
    } else {
      out = { win: false, dRating: -m.lost, medal: D.medal.lose };
    }
    if (Fan.count) Fan.count(fan, 'duel', 1, now);
    if (Fan.actBattle) Fan.actBattle(fan, bt, now);
    return out;
  };

  // 그만두기(끝나기 전에 닫음): 패배는 시작 때 이미 적혔다 → 상태는 그대로, 분석 사건 duel 1만 내보낸다(임무 집계는 안 셈).
  //   한 전투에 한 번(bt.duel.quit — 살아 있는 전투에만 적고 저장하지 않는다). 끝낸(paid) 전투면 아무것도 안 한다
  Fan.duelQuit = (fan, bt, now) => {
    const m = bt && bt.duel;
    if (!m || m.paid || m.quit) return false;
    m.quit = true;
    if (Fan.act) Fan.act(fan, 'duel', 1, now);
    return true;
  };
})();
