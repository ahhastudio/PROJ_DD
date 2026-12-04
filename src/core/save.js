'use strict';
// 저장 · 불러오기. 깨지거나 버전이 다른 저장은 .bak으로 보관하고 새로 시작한다.
G.Save = G.Save || {};
(() => {
  const S = G.Save;
  S.KEY = 'tidle.save.v1';
  S.V = 1;

  // now: 판타지 보급함이 이 시각부터 쌓인다(시험은 넘겨 준다)
  S.newWorld = (seed, now = Date.now()) => {
    if (seed == null) seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    return { v: S.V, xiu: G.Xiu.newState(seed), tr: G.TR.newState(), fan: G.Fan.newGame(seed, now), wm: {}, lang: G.lang || 'ko', ach: {}, seen: {}, tut: 0, settings: S.defaultSettings(), mp2: G.MP ? G.MP.newState() : undefined, dev: G.Dev ? G.Dev.newState() : undefined, fanTut: G.FanTut ? G.FanTut.newState() : undefined };
  };

  S.THEMES = ['tile', 'dock'];   // 바탕화면 테마: 타일(윈도우풍) · 도크(맥풍)
  S.defaultSettings = () => ({ sound: true, bgm: true, volume: 0.6, particles: true, theme: 'tile', fxOff: false });   // fxOff: 화면 효과 끄기(움직임 · 작은 화면 — 사양 업그레이드)
  S.serialize = w => JSON.stringify({ v: S.V, savedAt: Date.now(), xiu: w.xiu, tr: w.tr, fan: w.fan, wm: w.wm || {}, lang: w.lang, ach: w.ach || {}, seen: w.seen || {}, tut: w.tut || 0, settings: w.settings || S.defaultSettings(), help: w.help || {}, achSeen: w.achSeen || 0, mp2: w.mp2, dev: w.dev, fanTut: w.fanTut, usb: w.usb, flow: w.flow });

  // 새로 생긴 필드는 기본값으로 채운다 (한 단계 깊이까지)
  const withDefaults = (def, got) => {
    const out = Object.assign({}, def, got);
    for (const k in def) {
      const d = def[k];
      if (d && typeof d === 'object' && !Array.isArray(d) && got[k] && typeof got[k] === 'object') out[k] = Object.assign({}, d, got[k]);
    }
    return out;
  };

  const isObj = x => x != null && typeof x === 'object' && !Array.isArray(x);
  const OBJ_X = ['roots', 'herbs', 'cores', 'pills', 'tolerance', 'debuff', 'alloc', 'skill', 'acc', 'stats', 'seenEv', 'mats', 'refine', 'refinePity', 'damaged', 'auto'];
  const ARR_X = ['artifacts', 'equipped', 'techs', 'log', 'pending'];
  const OBJ_T = ['owned', 'on', 'values', 'caps'];
  const valid = w => {
    const x = w.xiu, t = w.tr, D = G.D;
    if (!Number.isInteger(x.realm) || x.realm < 0 || x.realm >= D.REALMS.length) return false;
    const nMin = D.REALMS[x.realm].minors.length;
    if (!Number.isInteger(x.minor) || x.minor < 0 || (nMin > 0 && x.minor >= nMin) || (nMin === 0 && x.minor !== 0)) return false;
    if (!D.tech(x.tech)) return false;
    if (!OBJ_X.every(k => isObj(x[k])) || !ARR_X.every(k => Array.isArray(x[k]))) return false;
    for (const k of ['day', 'xiuwei', 'stones', 'toxin', 'injury', 'mpEarned']) if (!Number.isFinite(x[k])) return false;
    if (!OBJ_T.every(k => isObj(t[k])) || !Number.isFinite(t.mp) || !Number.isFinite(t.risk)) return false;
    return true;
  };

  // 판타지 칸 검증: 깨졌으면 그 칸만 새로 만든다(수선은 그대로)
  const fin = n => typeof n === 'number' && Number.isFinite(n);
  // 심층 탐사 칸(옛 저장엔 없다 → 기본값). 진행 중인 판이 깨졌으면 loadFan이 이 칸만 기본값으로 되돌린다
  // 전술 시험 칸(옛 저장엔 없다 → 기본값). done = { 있는 문제 id: true }. 깨졌으면 loadFan이 이 칸만 기본값으로
  const validPuzzle = p => isObj(p) && isObj(p.done) && Object.keys(p.done).every(k => G.FD.PUZZLE[k] && p.done[k] === true);
  // 거대 마수 사냥 칸(옛 저장엔 없다 → 기본값). 깨졌으면 loadFan이 이 칸만 기본값으로
  const validHunt = h => isObj(h) && typeof h.week === 'string' && (h.boss === '' || G.FD.HUNT_KEYS.includes(h.boss)) && Number.isInteger(h.lv) && h.lv >= 0 &&
    typeof h.day === 'string' && Number.isInteger(h.used) && h.used >= 0 && isObj(h.best) && fin(h.best.dmg) && h.best.dmg >= 0 && Number.isInteger(h.best.tier) && h.best.tier >= 0 && h.best.tier <= G.Fan.HUNT.tiers.length &&
    (h.pending === null || (isObj(h.pending) && fin(h.pending.seed) && typeof h.pending.week === 'string' && typeof h.pending.day === 'string' &&
      (h.pending.team === undefined || (Array.isArray(h.pending.team) && h.pending.team.length === 5 && h.pending.team.every(x => x === null || (typeof x === 'string' && G.FD.HERO[x]))))));
  // 결투장 칸(옛 저장엔 없다 → 기본값). 깨졌으면 loadFan이 이 칸만 기본값으로
  const validDuel = u => isObj(u) && typeof u.day === 'string' && typeof u.week === 'string' && Number.isInteger(u.used) && u.used >= 0 && Number.isInteger(u.refresh) && u.refresh >= 0 &&
    Number.isInteger(u.rating) && u.rating >= 0 && Number.isInteger(u.wins) && u.wins >= 0 &&
    Array.isArray(u.def) && u.def.length === 5 && u.def.every(x => x === null || (typeof x === 'string' && G.FD.HERO[x])) &&
    Array.isArray(u.log) && u.log.length <= 20 && u.log.every(e => isObj(e) && fin(e.at) && (e.kind === 'atk' || e.kind === 'def') && typeof e.win === 'boolean' && Number.isInteger(e.d));
  // 부적 칸(옛 저장엔 없다 → 기본값). 깨졌으면 loadFan이 이 칸만 기본값으로
  const validCharms = (c, f) => {
    if (!isObj(c) || !Array.isArray(c.inv) || c.inv.length > G.Fan.CHARM.bag || !Number.isInteger(c.next) || c.next < 1 || !isObj(c.worn)) return false;
    const uids = new Set();
    for (const it of c.inv) {
      if (!isObj(it) || !Number.isInteger(it.uid) || it.uid < 1 || it.uid >= c.next || uids.has(it.uid) || !G.FD.CHARM[it.id] || !Number.isInteger(it.lv) || it.lv < 1 || it.lv > G.Fan.CHARM.maxLv) return false;
      uids.add(it.uid);
    }
    const seen = new Set();
    for (const h in c.worn) {
      const u = c.worn[h];
      if (!f.heroes[h] || !uids.has(u) || seen.has(u)) return false;
      seen.add(u);
    }
    return true;
  };
  // 동반수 칸(옛 저장엔 없다 → 기본값)
  const validFamiliar = m => {
    if (!isObj(m) || typeof m.picked !== 'boolean' || !isObj(m.own)) return false;
    for (const id in m.own) if (!G.FD.FAMILIAR[id] || !Number.isInteger(m.own[id]) || m.own[id] < 1 || m.own[id] > G.Fan.FAMILIAR.maxLv) return false;
    return m.active === null || (typeof m.active === 'string' && !!m.own[m.active]);
  };
  // 애장 무기 칸(옛 저장엔 없다 → 기본값): { 영웅 id: 1~30 }
  const validKeepsake = m => isObj(m) && Object.keys(m).every(id => G.FD.HERO[id] && Number.isInteger(m[id]) && m[id] >= 1 && m[id] <= G.Fan.KEEPSAKE.max);
  // 원정 수첩 · 모드 상점 칸(옛 저장엔 없다 → 기본값)
  const validJournal = j => {
    const J = G.Fan.JOURNAL, lvs = x => isObj(x) && Object.keys(x).every(k => /^\d+$/.test(k) && +k >= 1 && +k <= J.levels && x[k] === true);
    return isObj(j) && typeof j.season === 'string' && Number.isInteger(j.xp) && j.xp >= 0 && j.xp <= J.levels * J.xpPer && lvs(j.free) && lvs(j.prem) && typeof j.premium === 'boolean';
  };
  const validModeShop = m => isObj(m) && typeof m.week === 'string' && isObj(m.bought) &&
    Object.keys(m.bought).every(k => G.Fan.modeShopKeys().includes(k) && Number.isInteger(m.bought[k]) && m.bought[k] >= 0 && m.bought[k] <= G.Fan.modeShopLimit(k));
  const validDelve = (d, f) => {
    const FD = G.FD, D = G.Fan.DELVE, NF = D.rows.length, MID = Math.floor(D.lanes / 2);
    if (!isObj(d) || typeof d.key !== 'string' || !Number.isInteger(d.runs) || d.runs < 0 || !Number.isInteger(d.bestFloor) || d.bestFloor < 0 || d.bestFloor > NF) return false;
    const R = d.run;
    if (R === null) return true;
    if (!isObj(R) || typeof R.key !== 'string' || !Number.isInteger(R.floor) || R.floor < 0 || R.floor >= NF) return false;
    const n = D.rows[R.floor];
    if (!Number.isInteger(R.r) || R.r < -1 || R.r >= n || !Number.isInteger(R.c) || R.c < 0 || R.c >= D.lanes || !fin(R.pw) || R.pw <= 0) return false;
    if (!Array.isArray(R.grid) || R.grid.length !== n) return false;
    for (let r = 0; r < n; r++) {
      const row = R.grid[r];
      if (!Array.isArray(row) || row.length !== D.lanes) return false;
      for (let c = 0; c < D.lanes; c++) {
        const x = row[c];
        if (r === n - 1 && c !== MID) { if (x !== null) return false; continue; }
        if (!isObj(x) || typeof x.gone !== 'boolean') return false;
        if (r === n - 1 ? x.k !== 'boss' : !Object.prototype.hasOwnProperty.call(D.kinds, x.k)) return false;
        if (x.foeHp !== undefined && !(Array.isArray(x.foeHp) && x.foeHp.length <= 5 && x.foeHp.every(v => fin(v) && v >= 0 && v <= 1))) return false;
      }
    }
    if (!Array.isArray(R.helpers) || R.helpers.length > D.helpersMax) return false;
    const hs = new Set();
    for (const h of R.helpers) {
      if (!isObj(h) || !FD.HERO[h.id] || hs.has(h.id) || !Number.isInteger(h.lv) || h.lv < 1 || !Number.isInteger(h.tier) || h.tier < 0 || h.tier >= FD.TIERS.length) return false;
      hs.add(h.id);
    }
    const member = id => typeof id === 'string' && (id.startsWith('h:') ? hs.has(id.slice(2)) : !!(isObj(f.heroes) && f.heroes[id]));
    if (!Array.isArray(R.team) || R.team.length !== 5) return false;
    const ids = R.team.filter(x => x != null);
    if (!ids.every(member) || new Set(ids).size !== ids.length) return false;
    if (!isObj(R.hp) || !Object.keys(R.hp).every(k => fin(R.hp[k]) && R.hp[k] >= 0 && R.hp[k] <= 1)) return false;
    if (!isObj(R.en) || !Object.keys(R.en).every(k => fin(R.en[k]) && R.en[k] >= 0 && R.en[k] <= G.FB.K.E_MAX)) return false;
    const boons = a => Array.isArray(a) && a.every(b => typeof b === 'string' && FD.BOON[b]);
    if (!boons(R.boons) || new Set(R.boons).size !== R.boons.length) return false;
    if (R.offer !== null && !(boons(R.offer) && R.offer.length <= D.boonOffer)) return false;
    if (R.helperOffer !== null && !(Array.isArray(R.helperOffer) && R.helperOffer.length <= 3 && R.helperOffer.every(id => FD.HERO[id]))) return false;
    if (!Number.isInteger(R.revive) || R.revive < 0 || R.revive > 1 || typeof R.revivePick !== 'boolean' || typeof R.done !== 'boolean') return false;
    if (R.fight !== null) {
      const ft = R.fight;
      if (!isObj(ft) || !Number.isInteger(ft.seed) || !Number.isInteger(ft.r) || !Number.isInteger(ft.c) || ft.r < 0 || ft.r >= n || (ft.started !== undefined && typeof ft.started !== 'boolean')) return false;
      const x = R.grid[ft.r][ft.c];
      if (!x || !['fight', 'elite', 'boss'].includes(x.k) || ft.r !== R.r + 1 || Math.abs(ft.c - R.c) > 1) return false;
    }
    return true;
  };
  const validFan = f => {
    const FD = G.FD, GR = FD.GEAR;
    if (!isObj(f) || !isObj(f.heroes) || !isObj(f.cur) || !isObj(f.auto) || !isObj(f.unlocked) || !isObj(f.daily) || !isObj(f.stats) || !isObj(f.focus) || !isObj(f.bag)) return false;
    for (const id in f.heroes) {
      const h = f.heroes[id];
      if (!FD.HERO[id] || !isObj(h) || !fin(h.lv) || h.lv < 1 || !Number.isInteger(h.tier) || h.tier < 0 || h.tier >= FD.TIERS.length || !fin(h.copies) || !fin(h.star) || !isObj(h.gear)) return false;
      for (const s in h.gear) if (!GR.SLOTS.includes(s) || !Number.isInteger(h.gear[s])) return false;
    }
    if (!Array.isArray(f.team) || f.team.length !== 5) return false;
    if (!f.team.every(id => id == null || (typeof id === 'string' && f.heroes[id]))) return false;
    const inTeam = f.team.filter(id => id != null);
    if (new Set(inTeam).size !== inTeam.length) return false;
    for (const k in f.cur) if (!fin(f.cur[k])) return false;
    if (typeof f.stage !== 'string' || FD.stageIndex(f.stage) < 0) return false;
    if (typeof f.best !== 'string' || (f.best !== '0-0' && FD.stageIndex(f.best) < 0)) return false;
    if (!Number.isInteger(f.nextUid) || f.nextUid < 0 || !Array.isArray(f.gearInv)) return false;
    const uids = new Set();
    for (const it of f.gearInv) {
      if (!isObj(it) || !Number.isInteger(it.uid) || it.uid < 1 || it.uid > f.nextUid || uids.has(it.uid)) return false;
      if (!GR.SLOTS.includes(it.slot) || !FD.TYPES.includes(it.type) || !Number.isInteger(it.q) || !GR.QUALITY[it.q]) return false;
      if (!Number.isInteger(it.star) || it.star < 0 || it.star > GR.MAX_STAR) return false;
      if (it.faction != null && !FD.BASE_FACTIONS.includes(it.faction)) return false;
      if (it.set != null && !GR.SETS.some(x => x.id === it.set)) return false;
      uids.add(it.uid);
    }
    const fracOk = x => x === undefined || (isObj(x) && Object.keys(x).every(k => fin(x[k]) && x[k] >= 0));
    if (!fracOk(f.stats.supplyFrac) || !fracOk(f.stats.farmFrac)) return false;
    // 자동 진행 · 자동 재도전(옛 저장엔 없다 → 있으면 참거짓)
    if (f.auto.speed !== undefined && ![1, 2, 3].includes(f.auto.speed)) return false;
    for (const k of ['push', 'retryEvery']) if (f.auto[k] !== undefined && typeof f.auto[k] !== 'boolean') return false;
    if (f.stats.fallback !== undefined && typeof f.stats.fallback !== 'boolean') return false;
    for (const k of ['farmN', 'fights', 'tries']) if (f.stats[k] !== undefined && !(fin(f.stats[k]) && f.stats[k] >= 0)) return false;
    // 첨탑: 깬 층 0~300, 하루 사용량(옛 저장엔 없다 → 기본값으로 채워진다)
    const sp = f.spire, cap = G.Fan.SPIRE.floors;
    if (!isObj(sp) || !isObj(sp.daily) || typeof sp.daily.day !== 'string' || !isObj(sp.daily.used)) return false;
    for (const k of G.Fan.spireKinds()) if (!Number.isInteger(sp[k]) || sp[k] < 0 || sp[k] > cap) return false;
    for (const k in sp.daily.used) if (!Number.isInteger(sp.daily.used[k]) || sp.daily.used[k] < 0) return false;
    // 유대: 칸마다 {id: 가진 영웅|null, cdUntil}, 같은 영웅 두 칸 금지(옛 저장엔 없다 → 빈 칸)
    const bd = f.bond;
    if (!isObj(bd) || !Array.isArray(bd.slots) || bd.slots.length > G.Fan.BOND.slots0 + G.Fan.BOND.moreAt.length) return false;
    const bids = new Set();
    for (const s of bd.slots) {
      if (!isObj(s) || !fin(s.cdUntil) || s.cdUntil < 0) return false;
      if (s.id != null && (typeof s.id !== 'string' || !f.heroes[s.id] || bids.has(s.id))) return false;
      if (s.id != null) bids.add(s.id);
    }
    // 의뢰 게시판: 목록 · 파견 영웅 일치(옛 저장엔 없다 → 빈 게시판)
    const qs = f.quests, QR = G.Fan.QUESTS;
    if (!isObj(qs) || typeof qs.day !== 'string' || !Array.isArray(qs.list) || !isObj(qs.busy)) return false;
    if (!Number.isInteger(qs.xp) || qs.xp < 0 || !Number.isInteger(qs.level) || qs.level < 1 || qs.level > QR.levels.length || !Number.isInteger(qs.nextId) || qs.nextId < 1) return false;
    if (typeof qs.teamDay !== 'string' || !Number.isInteger(qs.rerolls) || qs.rerolls < 0) return false;
    const qids = new Set(), held = {};
    for (const q of qs.list) {
      if (!isObj(q) || typeof q.id !== 'string' || qids.has(q.id) || !Number.isInteger(q.tier) || q.tier < 1 || q.tier > 5) return false;
      qids.add(q.id);
      if (!fin(q.hours) || q.hours <= 0 || !Number.isInteger(q.need) || q.need < 1 || q.need > 3 || !(q.minRar in { r: 1, sr: 1, ssr: 1 })) return false;
      if (q.faction != null && !FD.BASE_FACTIONS.includes(q.faction)) return false;
      if (typeof q.team !== 'boolean' || !isObj(q.reward) || !['gold', 'dust', 'dia', 'flyer', 'badge'].every(k => fin(q.reward[k]) && q.reward[k] >= 0)) return false;
      if (!Array.isArray(q.heroes)) return false;
      if (q.startedAt == null) { if (q.heroes.length) return false; continue; }
      if (!fin(q.startedAt) || q.heroes.length !== q.need) return false;
      for (const id of q.heroes) { if (typeof id !== 'string' || !f.heroes[id] || held[id]) return false; held[id] = q.id; }
    }
    const bk = Object.keys(qs.busy);
    if (bk.length !== Object.keys(held).length || !bk.every(id => held[id] === qs.busy[id])) return false;
    // 임무 · 누적 행동 수 · 판타지 업적 · 출석(옛 저장엔 없다 → 기본값)
    const cnt = x => isObj(x) && Object.keys(x).every(k => fin(x[k]) && x[k] >= 0);
    const flags = x => isObj(x) && Object.keys(x).every(k => x[k] === true);
    const tk = f.tasks;
    if (!isObj(tk) || typeof tk.day !== 'string' || typeof tk.week !== 'string' || !cnt(tk.d) || !cnt(tk.w) || !flags(tk.claimed) || !flags(tk.chest)) return false;
    if (!cnt(f.total) || !flags(f.achDone)) return false;
    const ci = f.checkin;
    if (!isObj(ci) || typeof ci.day !== 'string' || !Number.isInteger(ci.n) || ci.n < 0 || !Number.isInteger(ci.newbie) || ci.newbie < 0 || ci.newbie > G.Fan.CHECKIN.newbie.length) return false;
    // 상점 · 우편(옛 저장엔 없다 → 기본값)
    const sh = f.shop, ml = f.mail, MC = G.Fan.MAIL_CAP;
    if (!isObj(sh) || typeof sh.win !== 'string' || typeof sh.day !== 'string' || !Number.isInteger(sh.rerolls) || sh.rerolls < 0 || !Number.isInteger(sh.refreshN) || sh.refreshN < 0) return false;
    if (!Number.isInteger(sh.ch) || sh.ch < 1 || !isObj(sh.bought) || !Object.keys(sh.bought).every(k => /^[0-7]$/.test(k) && sh.bought[k] === true)) return false;
    if (!isObj(ml) || !Array.isArray(ml.list) || ml.list.length > MC || !Number.isInteger(ml.nextId) || ml.nextId < 1) return false;
    const mids = new Set();
    for (const m of ml.list) {
      if (!isObj(m) || !Number.isInteger(m.id) || m.id < 1 || m.id >= ml.nextId || mids.has(m.id) || typeof m.key !== 'string' || !isObj(m.vars) || !isObj(m.rewards) || !fin(m.at)) return false;
      if (typeof m.read !== 'boolean' || typeof m.claimed !== 'boolean') return false;
      if (!Object.keys(m.rewards).every(k => G.FD.CURRENCIES.includes(k) && fin(m.rewards[k]) && m.rewards[k] > 0)) return false;
      if (!Object.keys(m.vars).every(k => ['string', 'number'].includes(typeof m.vars[k]))) return false;
      mids.add(m.id);
    }
    // VIP · 가짜 결제 소품(옛 저장엔 없다 → 기본값)
    const vp = f.vip;
    if (!isObj(vp) || !Number.isInteger(vp.exp) || vp.exp < 0 || typeof vp.mute !== 'boolean' || !isObj(vp.offerMute) || !flags(vp.offerMute)) return false;
    if (typeof vp.day !== 'string' || !Number.isInteger(vp.shown) || vp.shown < 0 || !Number.isInteger(vp.fakeN) || vp.fakeN < 0) return false;
    if (!validDelve(f.delve, f)) return false;
    if (!validPuzzle(f.puzzle)) return false;
    if (!validHunt(f.hunt)) return false;
    if (!validDuel(f.duel)) return false;
    if (!validCharms(f.charms, f)) return false;
    if (!validFamiliar(f.familiar)) return false;
    if (!validKeepsake(f.keepsake)) return false;
    if (!validJournal(f.journal) || !validModeShop(f.modeShop)) return false;
    if (!fin(f.supplyAt) || !fin(f.rs) || !fin(f.seed)) return false;
    // 게임 시계(옛 저장엔 없다 → 0): 유한수 ≥ 0
    if (f.clockOff !== undefined && !(fin(f.clockOff) && f.clockOff >= 0)) return false;
    return true;
  };
  const loadFan = (got, seed, now) => {
    let f = null;
    if (isObj(got)) {
      const s = fin(got.seed) ? got.seed : seed;
      const raw = Object.assign({}, got, isObj(got.auto) ? { auto: Object.assign({}, got.auto) } : {});
      f = withDefaults(G.Fan.newState(s), G.Fan.migrate(raw));
      if (!validDelve(f.delve, f)) f.delve = G.Fan.newDelve();   // 깨진 탐사 칸만 기본값(팬 · 수선은 그대로)
      if (!validPuzzle(f.puzzle)) f.puzzle = G.Fan.newPuzzle();   // 깨진 시험 칸만 기본값
      if (!validHunt(f.hunt)) f.hunt = G.Fan.newHunt();           // 깨진 사냥 칸만 기본값
      if (!validDuel(f.duel)) f.duel = G.Fan.newDuel();           // 깨진 결투장 칸만 기본값
      if (!validCharms(f.charms, f)) f.charms = G.Fan.newCharms();   // 깨진 부적 칸만 기본값
      if (!validFamiliar(f.familiar)) f.familiar = G.Fan.newFamiliar();   // 깨진 동반수 칸만 기본값
      if (!validJournal(f.journal)) f.journal = G.Fan.newJournal();   // 깨진 수첩 칸만 기본값
      if (!validModeShop(f.modeShop)) f.modeShop = G.Fan.newModeShop();   // 깨진 모드 상점 칸만 기본값
      if (!validKeepsake(f.keepsake)) f.keepsake = {};   // 깨진 애장 무기 칸만 기본값
      if (!(fin(f.clockOff) && f.clockOff >= 0)) f.clockOff = 0;   // 깨진 게임 시계만 0
      if (G.FanAuto && f.autoMgr !== undefined) f.autoMgr = G.FanAuto.clean(f.autoMgr);   // 자동 관리: 틀린 값은 버림(옛 저장엔 없다 → 처음 쓸 때 FanAuto.st가 빈 기본값)
      if (!validFan(f)) f = null;
    }
    if (f) G.Fan.syncUnlocks(f);   // 옛 저장: 이미 지난 해금(첨탑 · 유대 등)을 바로 연다
    // 옛 규칙(지고 멈춤)으로 멈춘 저장: 새 규칙엔 패배 멈춤이 없다 → 푼다. 엔딩 멈춤은 그대로
    if (f && f.stats.stopped && !G.Fan.allCleared(f)) f.stats.stopped = false;
    // 팀이 전부 비면 틱이 영영 멈추므로 채운다(최강 편성, 영웅이 없으면 시작 영웅)
    if (f && !f.team.some(Boolean)) {
      f.team = G.Fan.bestTeam(f);
      if (!f.team.some(Boolean)) G.Fan.starter(f);
      f.stats.stopped = false;
    }
    // 시험 운전: 복사본으로 한 조각 돌려 보고 터지면 이 칸만 새로 만든다(앞으로 생길 다른 터짐도 수선 저장을 버리지 않게)
    if (f) {
      try { G.Fan.tick(JSON.parse(JSON.stringify(f)), G.FB.K.TICK, G.Fan.NO_MODS, now); } catch (e) { f = null; }
    }
    if (!f) f = G.Fan.newGame(seed, now);
    if (!(f.supplyAt > 0)) f.supplyAt = now;   // 처음부터 쌓이게
    return f;
  };
  S.validFan = validFan;
  S.loadFan = loadFan;

  const clone = x => JSON.parse(JSON.stringify(x));
  // ModPal 칸(world.mp2) 검증 — 출처 칸(src.<id>)은 여기서 보지 않는다(loadMP가 그 칸만 따로 고친다)
  // 깨진 기능 칸: 소유한 기능 id → true만. 어긋나면 이 칸만 {}로
  const validBroken = m => isObj(m.broken) && Object.keys(m.broken).every(id => m.broken[id] === true && id !== 'master' && !!G.MP.feat(id) && !!m.owned[id]);
  const validMP = m => {
    const MP = G.MP;
    if (!MP || !isObj(m) || !isObj(m.owned) || !isObj(m.on) || !isObj(m.values) || !isObj(m.caps) || !isObj(m.src)) return false;
    const feat = id => (typeof id === 'string' ? MP.feat(id) : null);
    for (const id in m.owned) if (!feat(id) || typeof m.owned[id] !== 'string' || m.owned[id].length > 16) return false;
    for (const id in m.on) if (!feat(id) || typeof m.on[id] !== 'boolean') return false;
    for (const id in m.values) {
      const f = feat(id), v = m.values[id];
      if (!f) return false;
      if (f.kind === 'value') { if (!f.steps.includes(v)) return false; }
      else if (f.kind === 'edit') { if (!Number.isInteger(v) || v < f.min || v > f.max) return false; }
      else return false;
    }
    for (const id in m.caps) { const f = feat(id); if (!f || !f.steps || !Number.isInteger(m.caps[id]) || m.caps[id] < 0 || m.caps[id] >= f.steps.length) return false; }
    if (!fin(m.gauge) || m.gauge < 0 || m.gauge > 100 || !fin(m.haltUntil) || m.haltUntil < 0) return false;
    if (!Number.isInteger(m.crashes) || m.crashes < 0 || typeof m.srcId !== 'string') return false;
    if (m.stepSrc !== undefined && !(isObj(m.stepSrc) && Object.keys(m.stepSrc).every(k => typeof m.stepSrc[k] === 'string' && m.stepSrc[k].length <= 16))) return false;
    if (!validBroken(m)) return false;
    return isObj(m.ui);
  };
  S.validMP = validMP;
  // 저장된 값을 허용된 단계 · 상한으로 맞춘다: 상한을 넘는 value는 상한 값으로, 안 가진 기능은 끈다
  const normalizeMP = (m, now) => {
    const MP = G.MP;
    // 벽시계가 뒤로 갔던 저장: 멈춤은 지금부터 최대 haltMs까지만
    if (fin(now) && m.haltUntil > now + MP.CFG.haltMs) m.haltUntil = now + MP.CFG.haltMs;
    for (const id in m.on) if (id !== 'master' && (!m.owned[id] || m.broken[id])) delete m.on[id];
    for (const id in m.values) {
      const f = MP.feat(id);
      if (f.kind !== 'value') continue;
      const cap = m.caps[id] || 0;
      if (f.steps.indexOf(m.values[id]) > cap) m.values[id] = f.steps[cap];
    }
  };
  // ModPal 칸 불러오기: 기본값 채우기 → 검사 → 출처 칸 따로 검사 → 시험 운전. 깨지면 이 칸만 새로(수선 · 판타지는 그대로)
  const loadMP = (got, now, fan) => {
    const MP = G.MP;
    if (!MP) return got;   // ModPal이 로드되지 않았으면 그대로 들고만 있는다
    let m = null;
    try {
      if (isObj(got)) {
        m = withDefaults(MP.newState(), clone(got));
        if (!isObj(m.broken) || !validBroken(m)) m.broken = {};   // 깨진 기능 칸만 비운다(산 기능 · 나머지는 그대로)
        if (m.srcId === 'pal' && MP.SOURCES.dev) m.srcId = 'dev';   // 옛 저장: PAL → 개발 출처(산 기능은 그대로, src.pal 칸은 무시)
        if (validMP(m)) {
          for (const id of Object.keys(m.src)) {
            const src = MP.SOURCES[id], st = m.src[id];
            if (src ? !src.valid(st) : !isObj(st)) m.src[id] = src ? src.newState() : undefined;
            if (m.src[id] === undefined) delete m.src[id];
          }
          normalizeMP(m, now);
          const tw = { fan: fan ? clone(fan) : undefined, mp2: clone(m) };
          // 출처 칸마다 따로 시험 운전: 던지는 칸만 새로(owned · 다른 칸은 그대로)
          for (const id of Object.keys(m.src)) {
            const src = MP.SOURCES[id];
            if (!src || !src.tick) continue;
            try { src.tick({ fan: tw.fan, mp2: clone(m), dev: undefined }, clone(m.src[id]), 0.25, now, true); }
            catch (e) { m.src[id] = src.newState(); }
          }
          tw.mp2 = clone(m);
          MP.tick(tw, 0.25, now, true);
          MP.mods(tw.mp2, now);
        } else m = null;
      }
    } catch (e) { m = null; }
    return m || MP.newState();
  };
  // 개발 도구 칸(world.dev) 검증
  const validDev = d => {
    const Dev = G.Dev;
    if (!Dev || !isObj(d) || d.v !== 2) return false;
    const nn = x => fin(x) && x >= 0;
    if (!nn(d.money) || !nn(d.users) || !fin(d.rating) || d.rating < 1 || d.rating > 5) return false;
    if (!Array.isArray(d.slots) || d.slots.length < 1 || d.slots.length > 8) return false;
    for (const s of d.slots) if (!isObj(s) || !(s.p === null || (typeof s.p === 'string' && Dev.PROJ[s.p]))) return false;
    const ps = d.slots.map(s => s.p).filter(p => p !== null);
    if (new Set(ps).size !== ps.length) return false;   // 같은 기능은 한 칸에만(다중 실행기)
    if (!isObj(d.prog)) return false;
    for (const k in d.prog) if (!nn(d.prog[k])) return false;
    if (!Array.isArray(d.queue) || d.queue.length > 3 || d.queue.some(id => typeof id !== 'string' || !Dev.PROJ[id])) return false;
    const ids = (a, max) => Array.isArray(a) && a.length <= max && a.every(id => typeof id === 'string' && Dev.PROJ[id]) && new Set(a).size === a.length;
    if (!ids(d.ready, 30) || !ids(d.fresh, 30)) return false;   // 배포 대기 · ModPal에서 빛나는 기능
    if (!isObj(d.nodes)) return false;
    for (const k in d.nodes) { const n = Dev.NODE[k]; if (!n || !Number.isInteger(d.nodes[k]) || d.nodes[k] < 1 || d.nodes[k] > n.max) return false; }
    if (!Array.isArray(d.inbox) || d.inbox.length > 50) return false;
    if (!Number.isInteger(d.stage) || d.stage < 0 || d.stage > 5) return false;
    if (!isObj(d.patch) || !nn(d.patch.nextAt) || !Number.isInteger(d.patch.n) || d.patch.n < 0 || !fin(d.seed)) return false;
    if (!isObj(d.career) || !fin(d.career.ch) || d.career.ch < 1 || !nn(d.career.knowhow)) return false;
    if (typeof d.ended !== 'boolean') return false;
    if (!isObj(d.ev) || !nn(d.ev.nextAt) || !isObj(d.ev.last) || !(d.ev.cur === null || (typeof d.ev.cur === 'string' && Dev.EVENT && Dev.EVENT[d.ev.cur]))) return false;
    return isObj(d.seen) && isObj(d.flags) && isObj(d.stats) && isObj(d.t) && isObj(d.ui);
  };
  S.validDev = validDev;
  // 정리: 모르는 노드 · 기능 id 버림, 레벨은 max로 자름, 노트북은 늘 1
  const normalizeDev = d => {
    const Dev = G.Dev;
    for (const k of Object.keys(d.nodes)) {
      const n = Dev.NODE[k], v = d.nodes[k];
      if (!n) { delete d.nodes[k]; continue; }
      if (typeof v === 'number' && fin(v)) d.nodes[k] = Math.max(1, Math.min(n.max, Math.floor(v)));
    }
    d.nodes['core.laptop'] = 1;
    for (const k of Object.keys(d.prog)) if (!Dev.PROJ[k.replace(/^fix:/, '').split(':')[0]]) delete d.prog[k];
    // 배포 대기 · 빛남: 모르는 기능 · 겹침은 버린다(그 목록만)
    for (const k of ['ready', 'fresh']) d[k] = Array.isArray(d[k]) ? [...new Set(d[k].filter(id => typeof id === 'string' && Dev.PROJ[id]))].slice(-30) : [];
    // 사건 · 노하우: 모르는 사건은 비우고, 깨진 노하우는 0으로(그 값만)
    if (isObj(d.ev) && d.ev.cur != null && !(typeof d.ev.cur === 'string' && Dev.EVENT && Dev.EVENT[d.ev.cur])) d.ev.cur = null;
    if (isObj(d.career) && !(fin(d.career.knowhow) && d.career.knowhow >= 0)) d.career.knowhow = 0;
    if (!isObj(d.nov) || Array.isArray(d.nov)) d.nov = {};   // 템포: 이미 본 「새로운 것」(깨지면 비운다 — 카드가 한 번 더 뜰 뿐)
    // 개발량 고정 배율(카드마다): 깨진 값 · 진행이 없는 칸은 버린다. 이 칸이 없던 옛 저장은 진행 중 카드를 배율 1로 고정(막대 비율 그대로)
    if (!isObj(d.nlock) || Array.isArray(d.nlock)) { d.nlock = {}; for (const k in d.prog) d.nlock[k] = 1; }
    for (const k of Object.keys(d.nlock)) if (!(k in d.prog) || !(fin(d.nlock[k]) && d.nlock[k] > 0)) delete d.nlock[k];
    if (Dev.envFix && isObj(d.stats)) Dev.envFix(d);   // 내 PC 걸음 · 산 부품 · 플레이어 단계 — 없거나 깨지면 누적 매출로(카드는 다시 안 뜬다)
  };
  // 개발 도구 칸 불러오기: 기본값 채우기 → 정리 → 검사 → 시험 운전. 깨지면 이 칸만 새로
  const loadDev = (got, now, w) => {
    const Dev = G.Dev;
    if (!Dev) return got;   // 규칙이 로드되지 않았으면 그대로 들고만 있는다
    let d = null;
    try {
      if (isObj(got)) {
        d = withDefaults(Dev.newState(), clone(got));
        if (!('env' in got)) delete d.env;   // 옛 저장: 작업 환경은 0이 아니라 누적 매출로 정한다(normalizeDev)
        for (const k of ['parts', 'pb', 'nlock']) if (!(k in got)) delete d[k];   // 2026-12-04 부품 구매 전 저장: 닿은 큰 단계 = 산 것, 플레이어 단계는 매출로(env.js envFix), 진행 중 카드 개발량은 배율 1로 고정
        if (d.v === 1 && Dev.migrate) Dev.migrate(d, w && w.mp2);   // 옛 저장(분석 = 판타지 행동) → v2: 지운 노드는 돈으로, 진행은 비율로
        if (isObj(d.nodes) && isObj(d.prog)) normalizeDev(d);
        if (validDev(d)) {
          const tw = { fan: w && w.fan ? clone(w.fan) : undefined, mp2: w && w.mp2 ? clone(w.mp2) : undefined, dev: clone(d) };
          Dev.tick(tw, 0.25, now, true);
          Dev.statsLine(tw);
        } else d = null;
      }
    } catch (e) { d = null; }
    if (!d) {   // 새 칸: 옛 튕김은 이미 치른 것으로(첫 틱에 한꺼번에 별점이 깎이지 않게)
      d = Dev.newState();
      const c = w && w.mp2 && w.mp2.crashes;
      if (Number.isInteger(c) && c > 0) d.seen.crash = c;
    }
    return d;
  };
  S.loadDev = loadDev;
  S.deserialize = (str, now = Date.now()) => {
    let o;
    try { o = JSON.parse(str); } catch (e) { return null; }
    if (!o || o.v !== S.V || !o.xiu || !o.tr) return null;
    if (typeof o.xiu.seed !== 'number' || !isObj(o.xiu.roots)) return null;
    const w = {
      v: S.V,
      xiu: withDefaults(G.Xiu.newState(o.xiu.seed), o.xiu),
      tr: withDefaults(G.TR.newState(), o.tr),
      fan: loadFan(o.fan, o.xiu.seed, now),
      wm: isObj(o.wm) ? o.wm : {},
      lang: typeof o.lang === 'string' ? o.lang : 'ko',
      ach: isObj(o.ach) ? o.ach : {}, seen: isObj(o.seen) ? o.seen : {}, tut: Number.isInteger(o.tut) ? o.tut : 0,
      settings: (st => { if (!S.THEMES.includes(st.theme)) st.theme = 'tile'; st.fxOff = st.fxOff === true; return st; })(Object.assign(S.defaultSettings(), isObj(o.settings) ? o.settings : {})),
      help: isObj(o.help) ? o.help : {}, achSeen: Number.isInteger(o.achSeen) ? o.achSeen : 0,
      savedAt: Number.isFinite(o.savedAt) ? o.savedAt : null,
    };
    // 책상 장면 USB: 칸이 없는 옛 저장은 꽂힘(G.Usb.clean)
    if (G.Usb) w.usb = G.Usb.clean(o.usb);
    // 첫 실행 흐름(핸드폰 → 결제 실패 → PC): 칸이 없는 옛 저장은 pc(G.Flow.clean)
    if (G.Flow) w.flow = G.Flow.clean(o.flow);
    // 판타지 튜토리얼: 칸이 없는 옛 저장은 「끝남」(G.FanTut.clean) — 이미 하던 사람에게 다시 안 뜬다
    if (G.FanTut) w.fanTut = G.FanTut.clean(o.fanTut);
    w.mp2 = loadMP(o.mp2, now, w.fan);
    if (w.mp2 === undefined) delete w.mp2;
    w.dev = loadDev(o.dev, now, w);
    if (w.dev === undefined) delete w.dev;
    if (!valid(w)) return null;
    // 정리: 진행 중 표시 지우기, 없는 기연 버리기, 중복 법보는 정철로
    const x = w.xiu;
    x.breaking = 0;
    x.pending = x.pending.filter(p => p && G.D.EVENTS.some(e => e.id === p.id));
    for (const k in x.seenEv) if (!G.D.EVENTS.some(e => e.id === k)) delete x.seenEv[k];
    const uniq = [];
    for (const id of x.artifacts) { if (!G.D.ARTIFACTS[id]) continue; if (uniq.includes(id)) x.mats.ore = (x.mats.ore || 0) + G.Refine.dismantleOre(id); else uniq.push(id); }
    x.artifacts = uniq; x.equipped = [...new Set(x.equipped.filter(id => uniq.includes(id)))];
    // 마지막 확인: 한 조각 돌려 보고 터지면 깨진 저장으로 본다
    // ModPal 칸 때문에 터졌다면 그 칸만 새로 하고 한 번 더 본다(수선 · 판타지 저장은 버리지 않는다)
    // 시험 운전에서는 판타지 자동 관리를 돌리지 않는다(C.noAuto) — 자동의 탈이 저장을 버리게 하지 않는다
    const probe = () => { const na = G.Clock.noAuto; G.Clock.noAuto = true; try { G.Clock.step(JSON.parse(JSON.stringify(w)), G.Clock.SLICE_MS, 0); return true; } catch (e) { return false; } finally { G.Clock.noAuto = na; } };
    if (!probe()) {
      if (w.dev && G.Dev) { w.dev = G.Dev.newState(); if (probe()) return w; }   // 개발 칸만 새로(그래도 터지면 ModPal 칸)
      if (!G.MP || !w.mp2) return null;
      w.mp2 = G.MP.newState();
      if (!probe()) return null;
    }
    return w;
  };

  S.load = storage => {
    let raw = null;
    try { raw = storage.getItem(S.KEY); } catch (e) { raw = null; }
    if (raw == null) return S.newWorld();
    const w = S.deserialize(raw);
    if (w) return w;
    try { storage.setItem(S.KEY + '.bak', raw); } catch (e) { /* 저장소가 꽉 찼으면 포기 */ }
    return S.newWorld();
  };

  S.suspended = false;   // 불러오기 · 처음부터 직전엔 저장하지 않는다 (새로 고침 때의 자동 저장이 덮어쓰지 않게)
  S.save = (storage, w) => {
    if (S.suspended) return false;
    try { storage.setItem(S.KEY, S.serialize(w)); return true; } catch (e) { return false; }
  };
})();
