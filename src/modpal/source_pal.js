'use strict';
// 임시 획득 출처 PAL 포인트 — 이 파일만 바꾸면 교체 끝. 소유 기록은 modpal.js(획득 층)가 가진다.
G.MP = G.MP || {};
(() => {
  const MP = G.MP;
  const PAL = MP.PAL = { perMin: 1, stuckMin: 20, stuckMul: 3, chBonus: 100, awaken: 30, spire10: 150, start: 200,
    tierCost: [0, 200, 600, 1500, 4000], tierCh: [0, 1, 3, 6, 9], stepCh: [1, 3, 6, 9, 12, 15], stepMul: 0.6 };
  const fin = v => typeof v === 'number' && isFinite(v) && v >= 0;
  const snap = fan => ({ ch: G.Fan.chapterOf(fan), awaken: (fan.total && fan.total.awaken) || 0, spire10: Math.floor(((fan.spire && fan.spire.main) || 0) / 10), best: fan.best });
  const tick = (w, st, sec, now, running) => {
    const fan = w.fan, ev = [];
    if (!fan) return ev;
    const cur = snap(fan);
    if (!st.init) {
      Object.assign(st, cur, { init: 1, stuckSec: 0 }); st.pts += PAL.start;
      return ev;
    }
    const gain = (why, n) => { if (n > 0) { st.pts += n; ev.push({ type: 'palGain', why, n }); } };
    for (let c = st.ch + 1; c <= cur.ch; c++) gain('ch', PAL.chBonus * c);
    gain('awaken', PAL.awaken * Math.max(0, cur.awaken - st.awaken));
    gain('spire', PAL.spire10 * Math.max(0, cur.spire10 - st.spire10));
    st.ch = Math.max(st.ch, cur.ch); st.awaken = cur.awaken; st.spire10 = cur.spire10;
    if (running) {
      if (cur.best !== st.best) { st.best = cur.best; st.stuckSec = 0; }
      const lim = PAL.stuckMin * 60, normal = Math.min(sec, Math.max(0, lim - st.stuckSec));
      st.frac += PAL.perMin * (normal + (sec - normal) * PAL.stuckMul) / 60;
      st.stuckSec += sec;
      const whole = Math.floor(st.frac + 1e-9);
      st.pts += whole; st.frac = Math.max(0, st.frac - whole);
    } else st.best = cur.best;
    return ev;
  };
  const price = (f, step) => {
    const base = PAL.tierCost[f.tier] || 0;
    return step == null ? base : Math.round(base * PAL.stepMul * Math.pow(2, step - 1));
  };
  const offer = (w, st, f, step) => {
    const need = step == null ? PAL.tierCh[f.tier] : PAL.stepCh[step - 1];
    const ch = w.fan ? G.Fan.chapterOf(w.fan) : 0;
    if (ch < need) return { ok: false, why: { key: 'mp.why.chapter', vars: { ch: need } } };
    return { ok: true, price: { key: 'pal', n: price(f, step) } };
  };
  const pay = (w, st, f, step) => {
    const n = price(f, step);
    if (st.pts < n) return false;
    st.pts -= n; return true;
  };
  MP.addSource({
    id: 'pal', labelKey: 'mp.src.pal',
    newState: () => ({ pts: 0, frac: 0, ch: 0, awaken: 0, spire10: 0, best: 0, stuckSec: 0, init: 0 }),
    valid: st => !!st && typeof st === 'object' && fin(st.pts) && fin(st.frac) && fin(st.ch) && fin(st.awaken) && fin(st.spire10) && fin(st.stuckSec),
    tick, offer, pay,
    wallet: st => ({ key: 'pal', n: Math.floor(st.pts) }),
  });
})();
