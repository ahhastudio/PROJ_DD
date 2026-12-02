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
    // 품질 가지: 튕김 조율(노드 없으면 모두 기본값)
    tune: w => {
      const d = w && w.dev;
      if (!d || !G.Dev) return null;
      const F = k => G.Dev.fam(d, k);
      // 배속 안정화(spd.halt): 배속이 켜진 채 튕기면 멈춤 시간이 준다(튕기는 순간엔 아직 켜져 있다)
      const mp = w.mp2, spdOn = !!(mp && mp.on && mp.on.master && mp.on.gameSpeed);
      return { rateMul: F('gauge.rate'), spdMul: F('spd.risk'), lumpMul: F('gauge.lump'), decayMul: F('gauge.decay'),
        haltMs: Math.round(Math.max(20000, 60000 + F('halt.ms')) * (spdOn ? F('spd.halt') : 1)), throttle: !!F('throttle') };
    },
    offer: () => ({ ok: false, why: { key: 'mp.why.develop' } }),
    pay: () => false,
    wallet: (st, w) => ({ key: 'money', n: w && w.dev && typeof w.dev.money === 'number' && isFinite(w.dev.money) ? Math.floor(w.dev.money) : 0 }),
  });
})();
