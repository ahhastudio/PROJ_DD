'use strict';
// 개발 출처 — PAL 자리를 대신하는 획득 출처. 진짜 상태는 world.dev(G.Dev), mp2.src.dev는 자리표시뿐.
// 기능은 사지 않고 개발 도구에서 개발해서 얻는다(획득은 G.Dev.tick이 G.MP.unlock/raise로 직접 넣는다).
(() => {
  if (!G.MP || !G.MP.addSource) return;
  G.MP.addSource({
    id: 'dev', labelKey: 'mp.src.dev',
    newState: () => ({ v: 1 }),
    valid: st => !!st && typeof st === 'object' && !Array.isArray(st) && st.v === 1,
    tick: (w, st, sec, now, running) => (w && w.dev && G.Dev ? G.Dev.tick(w, sec, now, running) : []),
    offer: () => ({ ok: false, why: { key: 'mp.why.develop' } }),
    pay: () => false,
    wallet: (st, w) => ({ key: 'money', n: w && w.dev && typeof w.dev.money === 'number' && isFinite(w.dev.money) ? Math.floor(w.dev.money) : 0 }),
  });
})();
