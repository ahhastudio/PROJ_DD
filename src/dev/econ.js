'use strict';
// 개발 도구 경제 — 사용자 · 수익 · 별점 · 오프라인 수입. DOM 없음. 메타 경제는 실제 시각(sec)으로 흐른다.
// 모든 값은 world.dev에만 쓴다. 판타지 · mp2는 읽기만 한다(mp2.crashes, mp2.owned, mp2.caps).
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev, CFG = () => Dev.CFG;
  Dev.FAMS = Object.assign({ 'users.mul': 'mul', 'users.cap': 'mul', 'users.grow': 'mul', price: 'mul', 'rating.hit': 'cut', 'rating.rec': 'mul', 'offline.h': 'add' }, Dev.FAMS || {});
  const fam = (dev, key) => Dev.fam(dev, key);
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const clampR = r => Math.max(1, Math.min(5, r));

  // 본편 플레이어 수(env.js 단계 — 없으면 CFG.basePlayers) · 사용자 쪽 배율(플레이어 수 / 6만: 기능당 사용자 · 상한이 함께 커진다)
  const baseOf = w => (Dev.basePlayersOf ? Dev.basePlayersOf(w) : CFG().basePlayers);
  const pbMul = w => (Dev.pbMul ? Dev.pbMul(w && w.dev) : 1);
  // 사용자는 본편 플레이어 수를 넘지 못한다
  const capB = (v, w) => Math.min(v, baseOf(w));
  Dev.capUsers = capB;
  // 사용률(0~1): 사용자 / 본편 플레이어. 목표에 점점 다가가므로 usageDone(99.5%) 이상은 100%로 본다
  Dev.usage = w => {
    const u = num(w && w.dev && w.dev.users, 0), r = Math.max(0, u) / baseOf(w);
    return r >= CFG().usageDone ? 1 : r;
  };
  const ratingF = dev => 0.4 + 0.15 * (clampR(num(dev && dev.rating, CFG().rating0)) - 1);
  Dev.usersTarget = w => {
    const dev = w && w.dev, mp = w && w.mp2;
    if (!dev) return 0;
    let sum = 0;
    if (mp && mp.owned) for (const id in mp.owned) {
      const P = Dev.PROJ[id];
      if (!P) continue;
      let part = CFG().usersPerFeat * pbMul(w) * P.users * Math.pow(1.5, (mp.caps && mp.caps[id]) || 0);
      if (mp.broken && mp.broken[id] === true) part *= 1 - fam(dev, 'patch.loss');   // 깨진 기능: 그 몫이 빠진다(pt.hotfix가 줄인다)
      sum += part;
    }
    const top = fam(dev, 'users.top');   // us.thatapp: 상한까지 함께 키운다(막힌 ×2는 죽은 노드)
    return capB(Math.min(sum * fam(dev, 'users.mul') * top * ratingF(dev), CFG().usersCap * pbMul(w) * fam(dev, 'users.cap') * top), w);
  };
  // 사용자 상한(판매 가지 · us.thatapp) — 본편 플레이어 수를 넘지 않는다
  Dev.usersCapOf = w => capB(CFG().usersCap * pbMul(w) * fam(w && w.dev, 'users.cap') * fam(w && w.dev, 'users.top'), w);
  // 1인당 초당 단가: price0 × price × price.pro(별점 4 미만이면 price.pro 효과 절반 — us.proplus)
  Dev.unitPrice = w => {
    const dev = w && w.dev;
    if (!dev) return 0;
    const pro = fam(dev, 'price.pro');
    return CFG().price0 * fam(dev, 'price') * (num(dev.rating, CFG().rating0) < 4 ? 1 + (pro - 1) / 2 : pro);
  };
  Dev.income = w => {
    const dev = w && w.dev;
    return dev ? Math.max(0, num(dev.users, 0)) * Dev.unitPrice(w) : 0;
  };
  // 배포 순간(Dev.tick이 부른다): us.howto = 목표까지 남은 사용자의 일부가 한꺼번에,
  //   us.vote = 남은 요청 중 가장 많이 원한(사용자 가중이 가장 큰) 기능을 내면 그 기능 몫의 사용자가 덤으로(목표 위로 솟았다 내려온다)
  Dev.onShip = (w, id, step) => {
    const ev = [], dev = w && w.dev, P = Dev.PROJ[id];
    if (!dev || typeof dev !== 'object' || !P) return ev;
    if (fam(dev, 'beta')) dev.rating = clampR(num(dev.rating, CFG().rating0) + 0.1);   // qa.beta: 배포 때 별점 +0.1
    const u0 = Math.max(0, num(dev.users, 0));
    const burst = Math.min(1, fam(dev, 'users.burst'));
    if (burst > 0) {
      const gap = Dev.usersTarget(w) - u0;
      if (gap > 0) { dev.users = capB(u0 + gap * burst, w); ev.push({ type: 'devBurst', id, n: gap * burst }); }
    }
    if (fam(dev, 'vote')) {
      let best = 0;
      for (const o in Dev.PROJ) if (o !== id && Dev.next(w, o)) best = Math.max(best, Dev.PROJ[o].users);
      if (P.users >= best) {
        const v0 = Math.max(0, num(dev.users, 0)), n = Math.max(0, capB(v0 + CFG().usersPerFeat * pbMul(w) * P.users * fam(dev, 'users.mul'), w) - v0);
        dev.users = v0 + n;
        ev.push({ type: 'devVote', id, n });
      }
    }
    return ev;
  };
  // 예상(게시판 카드): 다음 단계를 개발하는 데 걸리는 초(돌고 있을 때) · 출시하면 목표 사용자 +X · 수익 +$Y/초.
  //   지금 세계 기준, 그 단계 하나를 더 출시한(수리 카드면 고친) 세계와의 차이. capped = 출시해도 사용자 상한에 걸림 · full = 그 상한이 본편 플레이어 수(사용률 100%)
  Dev.forecast = (w, id) => {
    const dev = w && w.dev, nx = Dev.PROJ[id] && Dev.next(w, id);
    if (!dev || !nx) return null;
    const mp = (w.mp2 && typeof w.mp2 === 'object') ? w.mp2 : {};
    const m2 = { owned: Object.assign({}, mp.owned || {}), caps: Object.assign({}, mp.caps || {}), broken: Object.assign({}, mp.broken || {}) };
    if (nx.fix) delete m2.broken[id];
    else if (nx.step === 1) { m2.owned[id] = 'dev'; m2.caps[id] = 0; }
    else m2.caps[id] = nx.step - 1;
    const t0 = Dev.usersTarget(w), t1 = Dev.usersTarget(Object.assign({}, w, { mp2: m2 }));
    const cap = Dev.usersCapOf(w);
    const users = Math.max(0, t1 - t0);
    const out = { sec: Dev.etaOf ? Dev.etaOf(w, id) : null, users, money: users * Dev.unitPrice(w), step: nx.step };
    if (t1 >= cap - 1e-6) out.capped = true;
    if (t1 >= baseOf(w) - 1e-6) out.full = true;   // 본편 플레이어 전원 — 상한을 올려도 더 못 늘어난다
    if (nx.fix) out.fix = true;
    return out;
  };
  // 사용자 변화/초(지금): econTick과 같은 식 — 목표까지 남은 사용자 × users.grow / usersEase. 화면 KPI 「+N/분」용
  Dev.usersRate = w => {
    const dev = w && w.dev;
    if (!dev) return 0;
    return (Dev.usersTarget(w) - num(dev.users, 0)) * Math.min(1, fam(dev, 'users.grow') / CFG().usersEase);
  };
  // 깨진 기능은 ModPal(mp2.broken)에 산다
  const brokenCount = w => (w && w.mp2 && w.mp2.broken && typeof w.mp2.broken === 'object' ? Object.keys(w.mp2.broken).filter(k => w.mp2.broken[k] === true).length : 0);

  // tick(Dev.tick이 부른다): 별점 → 사용자 → 돈. 사건 목록을 돌려준다
  Dev.econTick = (w, sec) => {
    const ev = [], dev = w && w.dev;
    if (!dev || typeof dev !== 'object') return ev;
    if (!(typeof sec === 'number' && sec > 0 && isFinite(sec))) sec = 0;
    dev.seen = dev.seen || { crash: 0, patch: 0 };
    dev.flags = dev.flags || {};
    dev.stats = dev.stats || { earned: 0, dev: 0, done: 0 };
    const C = CFG(), before = num(dev.rating, C.rating0);
    let r = before, hit = false;
    const cr = (w.mp2 && typeof w.mp2.crashes === 'number' && isFinite(w.mp2.crashes)) ? w.mp2.crashes : 0;
    if (cr > dev.seen.crash) {
      const n = cr - dev.seen.crash;
      dev.seen.crash = cr;
      dev.flags.firstCrash = true;
      r -= n * C.crashHit * fam(dev, 'rating.hit');
      hit = true;
    } else if (cr < dev.seen.crash) dev.seen.crash = cr;
    // 과열 경고(게이지 warn 이상)도 첫 튕김으로 친다 — 게이지를 조심해서 한 번도 안 튕긴 사람도 품질 가지를 연다(Task 16 봇이 찾은 함정)
    if (w.mp2 && G.MP && G.MP.CFG && typeof w.mp2.gauge === 'number' && w.mp2.gauge >= G.MP.CFG.warn) dev.flags.firstCrash = true;
    const min = sec / 60, bk = brokenCount(w);
    if (bk > 0) r -= bk * C.brokenHitMin * fam(dev, 'patch.rating') * min;
    else if (!hit && r < C.ratingAim) r = Math.min(C.ratingAim, r + C.recoverMin * fam(dev, 'rating.rec') * min);
    r = clampR(r);
    if (fam(dev, 'feature')) r = Math.max(r, 3.5);   // qa.feature: 별점 하한
    dev.rating = r;
    if (before - r >= 0.1 - 1e-9) ev.push({ type: 'devRating', d: before - r });
    if (sec > 0) {
      const tgt = Dev.usersTarget(w), u = num(dev.users, 0);
      dev.users = capB(u + (tgt - u) * Math.min(1, sec * fam(dev, 'users.grow') / C.usersEase), w);
      // us.lifetime: 최고 기록을 넘은 새 사용자마다 일시금(단가 × users.lump초). 노드가 없어도 기록은 따라간다
      const peak = num(dev.stats.peak, 0);
      if (dev.users > peak) {
        const lump = (dev.users - peak) * Dev.unitPrice(w) * fam(dev, 'users.lump');
        if (lump > 0) { dev.money = num(dev.money, 0) + lump; dev.stats.earned = num(dev.stats.earned, 0) + lump; }
        dev.stats.peak = dev.users;
      }
      const m = Dev.income(w) * sec;
      dev.money = num(dev.money, 0) + m;
      dev.stats.earned = num(dev.stats.earned, 0) + m;
    }
    return ev;
  };

  // 오프라인: 돈(지금 사용자 · 단가, 상한 offlineH + 정산 금고) + 개발(밤샘 인턴이면 100%, 전엔 offlineDevMul · 상한 devOffH + 야간 빌드).
  //   개발은 완성 · 배포 대기 · 다음 칸 채우기까지 그대로 돈다(Dev.offlineDev). 결과 { sec, money, pts, devSec, done, fixed }
  Dev.offlineDevSec = (w, awayMs) => {
    const dev = w && w.dev, C = CFG();
    if (!dev) return 0;
    const mul = fam(dev, 'intern') ? 1 : num(C.offlineDevMul, 0);
    return Math.min(awayMs, (num(C.devOffH, 1) + fam(dev, 'dev.offH')) * 3600000) / 1000 * mul;
  };
  Dev.offline = (w, awayMs, now) => {
    const dev = w && w.dev;
    if (!dev || !(typeof awayMs === 'number' && isFinite(awayMs)) || awayMs < 60000) return null;
    const C = CFG();
    const sec = Math.min(awayMs, (C.offlineH + fam(dev, 'offline.h')) * 3600000) / 1000;
    const money = Dev.income(w) * sec;
    dev.money = num(dev.money, 0) + money;
    dev.stats = dev.stats || { earned: 0, dev: 0, done: 0 };
    dev.stats.earned = num(dev.stats.earned, 0) + money;
    let fixed = [];
    if (Dev.autofix && w.mp2) {   // pt.autofix: 오프라인에도 상한(sec) 안에서 저절로 수리
      const ev = [];
      Dev.autofix(w, sec, ev);
      fixed = ev.map(e => e.id);
    }
    const devSec = Dev.offlineDevSec(w, awayMs);
    const r = Dev.offlineDev ? Dev.offlineDev(w, devSec, typeof now === 'number' ? now : Date.now()) : { pts: 0, ev: [] };
    for (const e of r.ev) if (e.type === 'devFixed') fixed.push(e.id);
    const done = r.ev.filter(e => e.type === 'devDone' || e.type === 'devReady').map(e => e.id);
    if (Dev.envTick) r.ev.push(...Dev.envTick(w));   // 오프라인 수입으로 넘은 플레이어 단계 · 소품도 돌아오면 카드
    return { sec, money, pts: r.pts, devSec, done, fixed, ev: r.ev };   // ev: 템포 카드(새로운 것)가 오프라인 배포도 센다
  };
})();
