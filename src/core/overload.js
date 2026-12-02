'use strict';
// 과부하 엔진 — DOM 없음. st = { gauge, haltUntil, crashes }
G.Overload = (() => {
  const halted = (st, now) => now < st.haltUntil;
  const crash = (st, now, cfg) => { st.haltUntil = now + cfg.haltMs; st.crashes++; return 'crash'; };
  const step = (st, rate, sec, now, cfg) => {
    if (halted(st, now) || !(rate > 0)) { st.gauge = Math.max(0, st.gauge - cfg.decay * sec); return null; }
    st.gauge = Math.min(100, st.gauge + rate * sec);
    return st.gauge >= 100 ? crash(st, now, cfg) : null;
  };
  const bump = (st, n, now, cfg) => {
    if (halted(st, now)) return null;
    st.gauge = Math.min(100, st.gauge + n);
    return st.gauge >= 100 ? crash(st, now, cfg) : null;
  };
  return { step, bump, halted };
})();
