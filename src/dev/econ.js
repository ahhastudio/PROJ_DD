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

  const ratingF = dev => 0.4 + 0.15 * (clampR(num(dev && dev.rating, CFG().rating0)) - 1);
  Dev.usersTarget = w => {
    const dev = w && w.dev, mp = w && w.mp2;
    if (!dev) return 0;
    let sum = 0;
    if (mp && mp.owned) for (const id in mp.owned) {
      const P = Dev.PROJ[id];
      if (!P) continue;
      sum += CFG().usersPerFeat * P.users * Math.pow(1.5, (mp.caps && mp.caps[id]) || 0);
    }
    return Math.min(sum * fam(dev, 'users.mul') * ratingF(dev), CFG().usersCap * fam(dev, 'users.cap'));
  };
  Dev.income = w => {
    const dev = w && w.dev;
    return dev ? Math.max(0, num(dev.users, 0)) * CFG().price0 * fam(dev, 'price') : 0;
  };
  const brokenCount = dev => (dev.broken && typeof dev.broken === 'object' ? Object.keys(dev.broken).length : 0);

  // tick(Dev.tick이 부른다): 별점 → 사용자 → 돈. 사건 목록을 돌려준다
  Dev.econTick = (w, sec) => {
    const ev = [], dev = w && w.dev;
    if (!dev || typeof dev !== 'object') return ev;
    if (!(typeof sec === 'number' && sec > 0 && isFinite(sec))) sec = 0;
    dev.seen = dev.seen || { crash: 0, patch: 0 };
    dev.flags = dev.flags || {};
    dev.stats = dev.stats || { earned: 0, hand: 0, auto: 0, done: 0 };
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
    const min = sec / 60, bk = brokenCount(dev);
    if (bk > 0) r -= bk * C.brokenHitMin * min;
    else if (!hit && r < C.ratingAim) r = Math.min(C.ratingAim, r + C.recoverMin * fam(dev, 'rating.rec') * min);
    r = clampR(r);
    dev.rating = r;
    if (before - r >= 0.1 - 1e-9) ev.push({ type: 'devRating', d: before - r });
    if (sec > 0) {
      const tgt = Dev.usersTarget(w), u = num(dev.users, 0);
      dev.users = u + (tgt - u) * Math.min(1, sec * fam(dev, 'users.grow') / C.usersEase);
      const m = Dev.income(w) * sec;
      dev.money = num(dev.money, 0) + m;
      dev.stats.earned = num(dev.stats.earned, 0) + m;
    }
    return ev;
  };

  // 오프라인: 돈(지금 사용자 · 단가) + logger면 칸마다 방치 분석 × closedMul(완성 직전까지만, 안 넘친다)
  Dev.offline = (w, awayMs) => {
    const dev = w && w.dev;
    if (!dev || !(typeof awayMs === 'number' && isFinite(awayMs)) || awayMs < 60000) return null;
    const C = CFG();
    const sec = Math.min(awayMs, (C.offlineH + fam(dev, 'offline.h')) * 3600000) / 1000;
    const money = Dev.income(w) * sec;
    dev.money = num(dev.money, 0) + money;
    dev.stats = dev.stats || { earned: 0, hand: 0, auto: 0, done: 0 };
    dev.stats.earned = num(dev.stats.earned, 0) + money;
    let pts = 0;
    if (fam(dev, 'logger') && Array.isArray(dev.slots)) {
      dev.prog = dev.prog || {};
      for (const s of dev.slots) {
        if (!s || s.p == null) continue;
        const P = Dev.PROJ[s.p], nx = P && Dev.next(w, s.p);
        if (!nx) continue;
        if (Dev.gated && Dev.gated(w, s.p, nx.step)) continue;
        const rate = s.p === 'gameSpeed' ? P.acts.idleSec * fam(dev, 'ana.hand') : C.idleRate * fam(dev, 'ana.idle');
        const cur = dev.prog[nx.key] || 0;
        const add = Math.max(0, Math.min(rate * C.closedMul * sec, nx.need - cur));
        if (add > 0) { dev.prog[nx.key] = cur + add; pts += add; dev.stats.auto = num(dev.stats.auto, 0) + add; }
      }
    }
    return { sec, money, pts };
  };
})();
