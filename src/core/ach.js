'use strict';
// 업적. DOM 없음. 기록은 world.ach = { id: 달성 표시 } 하나에 둔다(옛 수선 업적 id와 겹치지 않는다).
//   G.Ach.LIST   출시판 업적(개발 도구 · ModPal · 방치 용사단 · 내 PC). 보상 없음 — 나중에 Steamworks 다리가 api 이름으로 그대로 옮긴다.
//                { id, api: 'ACH_…'(Steam API 이름, 바꾸지 말 것), key: 'ach.r.<id>'(이름, 설명은 key + '.d'), hidden, test(w, rt) }
//   G.Ach.check(w, now)  새로 달성한 출시판 업적 목록. done[id] = 달성 시각(ms). 시계 사건마다 main.js가 부른다(오프라인 정산 뒤에도)
//   G.Ach.XIU · G.Ach.checkXiu(w)  숨긴 수선 모드(?legacy=1) 업적 — 예전 그대로(MP 보상 · 도감). 수선이 보일 때만 main.js가 부른다
//   옛 저장: 이미 받은 수선 업적(realm1 …)은 그대로 남고, 출시판 업적은 다음 확인 때 지금 상태로 한꺼번에 채점된다
//   결제 우회(src/fantasy/pay.js): 처음 ₩0 결제 성공 = fan.vip.paidN ≥ 1(숨김). 책상 USB(src/core/desk_rules.js): 처음 꽂기 = w.usb.ever
//   (옛 저장 · 봇 세계처럼 칸 없이 「꽂힘」으로 보는 세계는 직접 꽂은 적이 없으니 열리지 않는다)
G.Ach = G.Ach || {};
G.Codex = G.Codex || {};
(() => {
  const A = G.Ach, C = G.Codex;
  const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
  const obj = v => (v && typeof v === 'object' ? v : {});

  // ───────── 출시판 업적 ─────────
  const dev = w => obj(w && w.dev), mp = w => obj(w && w.mp2), fan = w => obj(w && w.fan);
  // 사용자 문턱: 사용률 100%와 같은 너그러움(Dev.CFG.usageDone) — 사용자는 목표에 점점 다가가기만 해서 1억에 「딱」 닿지 않는다
  const usersAt = n => w => num(dev(w).users) >= n * ((G.Dev && G.Dev.CFG && G.Dev.CFG.usageDone) || 1);
  const incomeAt = n => w => !!(G.Dev && G.Dev.income && w && w.dev) && G.Dev.income(w) >= n;
  // 장 n을 다 깼나: 가장 멀리 깬 스테이지가 그 장 마지막 스테이지 이상
  const lastOfCh = n => { const L = G.FD.stageList(); let k = -1; for (let i = 0; i < L.length; i++) if (L[i].ch === n) k = i; return k; };
  const chClear = n => w => { const f = fan(w); if (!G.FD || !f.best) return false; const k = lastOfCh(n); return k >= 0 && G.FD.stageIndex(f.best) >= k; };
  const owned = (m, id) => !!(m.owned && m.owned[id]);
  const feats = cat => (G.MP && G.MP.FEATURES ? G.MP.FEATURES.filter(f => f.kind !== 'master' && (cat == null || f.cat === cat)) : []);
  const isSSR = id => { const h = G.FD && G.FD.HERO[id]; return !!h && (h.rarity === 'ssr' || h.rarity === 'wanderer'); };
  const vip = w => obj(fan(w).vip);
  const EDGE_HI = 90, EDGE_LO = 50;   // 아슬아슬: 게이지 90% 이상 → 튕기지 않고 50% 아래로

  const L = [];
  const add = (id, api, test, hidden) => L.push({ id, api, key: 'ach.r.' + id, hidden: !!hidden, test });
  // 처음
  add('firstShip', 'ACH_FIRST_DEPLOY', w => num(dev(w).stats && dev(w).stats.done) >= 1);
  add('firstFix', 'ACH_FIRST_PATCH_FIX', w => num(dev(w).stats && dev(w).stats.fixed) >= 1);
  add('firstCrash', 'ACH_FIRST_CRASH', w => num(mp(w).crashes) >= 1);
  // 사용자
  add('users1k', 'ACH_USERS_1K', usersAt(1e3));
  add('users10k', 'ACH_USERS_10K', usersAt(1e4));
  add('users100k', 'ACH_USERS_100K', usersAt(1e5));
  add('users1m', 'ACH_USERS_1M', usersAt(1e6));
  add('users10m', 'ACH_USERS_10M', usersAt(1e7));
  add('users100m', 'ACH_USERS_100M', usersAt(1e8));
  // 초당 수입($)
  add('income100', 'ACH_INCOME_100', incomeAt(100));
  add('income10k', 'ACH_INCOME_10K', incomeAt(1e4));
  add('income100k', 'ACH_INCOME_100K', incomeAt(1e5));
  // 내 PC
  add('partFirst', 'ACH_PC_FIRST_PART', w => num(dev(w).parts) >= 1);
  add('partsAll', 'ACH_PC_ALL_PARTS', w => num(dev(w).parts) >= ((G.Dev && G.Dev.PARTS && G.Dev.PARTS.length) || 8));
  // 트레이너
  add('mpGroup', 'ACH_TRAINER_GROUP', w => { const m = mp(w); return !!G.MP && G.MP.CATS.some(c => { const fs = feats(c); return fs.length > 0 && fs.every(f => owned(m, f.id)); }); });
  add('mpAll', 'ACH_TRAINER_ALL', w => { const m = mp(w), fs = feats(null); return fs.length > 0 && fs.every(f => owned(m, f.id)); });
  add('mpEdge', 'ACH_TRAINER_EDGE', (w, rt) => !!rt.edge, true);
  add('autoAll', 'ACH_AUTO_ALL', w => {
    const m = mp(w), ids = G.FanAuto && G.FanAuto.FEAT ? Object.values(G.FanAuto.FEAT) : [];
    return ids.length > 0 && !!(m.on && m.on.master) && ids.every(id => m.on[id] === true && !(m.broken && m.broken[id] === true));
  });
  // 방치 용사단
  add('fanSSR', 'ACH_FAN_FIRST_SSR', w => Object.keys(obj(fan(w).heroes)).some(isSSR));
  add('fanCh5', 'ACH_FAN_CHAPTER_5', chClear(5));
  add('fanCh10', 'ACH_FAN_CHAPTER_10', chClear(10));
  add('fanCh20', 'ACH_FAN_CHAPTER_20', chClear(20));
  add('ending', 'ACH_ENDING', w => dev(w).ended === true);
  // 책상: 핸드폰을 처음 USB로 꽂다
  add('usbFirst', 'ACH_USB_FIRST', w => !!(w && w.usb && w.usb.ever === true));
  // 숨김 · 장난
  add('payFail5', 'ACH_FAKE_PAY_FAIL_5', w => num(vip(w).fakeN) >= 5, true);
  add('offerMute', 'ACH_OFFER_MUTE', w => vip(w).mute === true || Object.keys(obj(vip(w).offerMute)).length > 0, true);
  add('payBypass', 'ACH_PAY_BYPASS', w => num(vip(w).paidN) >= 1, true);   // 처음 ₩0 결제(결제 우회로 상품을 받음)
  A.LIST = L;
  A.BY = {};
  for (const a of L) A.BY[a.id] = a;
  A.API = {};   // Steam API 이름 → id
  for (const a of L) A.API[a.api] = a.id;

  // 실행 상태(저장 안 함): 아슬아슬 판정 — 게이지가 90% 이상이 된 순간의 튕김 수를 기억하고, 그 뒤 튕김 없이 50% 아래로 내려오면 성공
  const RT = new WeakMap();
  const rtOf = w => { let r = RT.get(w); if (!r) RT.set(w, r = { hiCrashes: null, edge: false }); return r; };
  const watch = (w, rt) => {
    const m = mp(w), g = num(m.gauge), c = num(m.crashes);
    if (rt.hiCrashes != null && c !== rt.hiCrashes) rt.hiCrashes = null;   // 튕겼다 — 무효
    if (g >= EDGE_HI && rt.hiCrashes == null) rt.hiCrashes = c;
    else if (g < EDGE_LO && rt.hiCrashes != null) { rt.edge = true; rt.hiCrashes = null; }
  };

  A.isDone = (w, id) => !!(w && w.ach && w.ach[id]);
  A.doneCount = w => L.filter(a => A.isDone(w, a.id)).length;
  // 새로 달성한 출시판 업적(이미 받은 것은 다시 주지 않는다). now = 기록할 시각(ms)
  A.onUnlock = null;   // 나중에 Steamworks 다리: a => SetAchievement(a.api)
  A.check = (w, now) => {
    if (!w || typeof w !== 'object') return [];
    if (!w.ach || typeof w.ach !== 'object') w.ach = {};
    const done = w.ach, got = [], rt = rtOf(w), at = typeof now === 'number' && isFinite(now) && now > 0 ? Math.floor(now) : 1;
    watch(w, rt);
    for (const a of L) {
      if (done[a.id]) continue;
      let ok = false;
      try { ok = !!a.test(w, rt); } catch (e) { ok = false; }   // 깨진 저장 한 칸이 업적 전체를 멈추지 않게
      if (ok) { done[a.id] = at; got.push(a); if (A.onUnlock) try { A.onUnlock(a); } catch (e) { /* 다리 오류 무시 */ } }
    }
    return got;
  };
  // Steam에 넘길 이름(받은 것만) — 다리가 시작할 때 한 번 맞춘다
  A.steamUnlocked = w => L.filter(a => A.isDone(w, a.id)).map(a => a.api);

  // ───────── 숨긴 수선 모드 업적(?legacy=1) ─────────
  const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const X = [];
  const addX = (id, mp, test) => X.push({ id, key: 'ach.' + id, mp, test });
  for (let r = 1; r <= 9; r++) addX('realm' + r, 200 * r * r, w => w.xiu.realm >= r);
  addX('firstFail', 150, w => (w.xiu.failStreak || 0) >= 1 || (w.xiu.stats.fails || 0) >= 1);
  addX('fail5', 800, w => (w.xiu.failStreak || 0) >= 5);
  addX('firstCraft', 200, w => sum(w.xiu.skill) >= 1);
  addX('firstArtifact', 150, w => w.xiu.artifacts.length >= 1);
  addX('natal', 1500, w => !!w.xiu.natal);
  addX('stones1w', 300, w => w.xiu.stones >= 1e4);
  addX('stones1y', 5000, w => w.xiu.stones >= 1e8);
  addX('firstTrainer', 100, w => Object.keys(w.tr.owned).length >= 2);
  addX('rootsCheat', 600, w => !!w.tr.on.roots);
  addX('tribCheat', 1500, w => !!w.tr.owned.trib100);
  addX('detected', 300, w => (w.tr.detections || 0) >= 1);
  addX('events10', 500, w => (w.xiu.stats.events || 0) >= 10);
  addX('mystic', 800, w => w.xiu.techs.some(id => id.startsWith('mystic_') || id.startsWith('earth_') || id.startsWith('heaven_')));
  A.XIU = X;
  A.xiuDone = w => X.filter(a => A.isDone(w, a.id)).length;

  // 도감 기록 (가진 적 있는 것)
  C.record = w => {
    const seen = w.seen || (w.seen = {}), s = w.xiu;
    for (const id in s.pills) if (s.pills[id] > 0) seen['pill:' + id] = 1;
    for (const id in s.herbs) if (s.herbs[id] > 0) seen['herb:' + id] = 1;
    for (const id in s.cores) if (s.cores[id] > 0) seen['core:' + id] = 1;
    for (const id of s.artifacts) seen['art:' + id] = 1;
    for (const id of s.techs) seen['tech:' + id] = 1;
    for (const id in (s.seenEv || {})) seen['ev:' + id] = 1;
    for (let r = 0; r <= s.realm; r++) seen['realm:' + r] = 1;
  };
  C.seen = (w, kind, id) => !!(w.seen && w.seen[kind + ':' + id]);
  C.count = (w, kind) => Object.keys(w.seen || {}).filter(k => k.startsWith(kind + ':')).length;

  // 수선: 새로 달성한 업적 목록(MP는 바로 지급, 기록 값은 수선 날짜)
  A.checkXiu = w => {
    C.record(w);
    const done = w.ach || (w.ach = {}), got = [];
    for (const a of X) if (!done[a.id] && a.test(w)) { done[a.id] = Math.floor(w.xiu.day) || 1; w.tr.mp += a.mp; got.push(a); }
    return got;
  };
})();
