'use strict';
// 사양 업그레이드의 「렉」 — 보이는 것에만(2026-12-03 템포 설계서 「작업 환경 → 사양 업그레이드로 변경」).
//   G.Lag.set(look, root)  Spec.look 결과를 적용: CSS 계단(lag-steps · --lag-steps) · 멈칫 예약
//   G.Lag.frame(key, now)  그림 프레임을 그려도 되나(look.fps로 건너뛰기, 멈칫 중이면 안 그림) — 전투 캔버스가 부른다
//   G.Lag.drag(now)        창 끌기 그림(look.drag)
// 멈칫 = 잠깐(0.15~0.3초) CSS 애니메이션 멈춤(lag-freeze) + 캔버스 그림 멈춤. 클릭 · 입력 · 게임 계산은 건드리지 않는다.
// 비용: 클래스 하나 · 타이머 하나. 매 프레임 필터 없음.
G.Lag = G.Lag || {};
(() => {
  const L = G.Lag, S = () => G.Spec;
  L.look = null;
  L.last = {};
  L.plan = null;
  L.timer = null;
  const mono = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const rnd = Math.random;

  L.set = (look, root) => {
    L.look = look; L.root = root || L.root;
    const el = L.root;
    if (el) {
      el.classList.toggle('lag-steps', !!look.steps);
      if (look.steps) el.style.setProperty('--lag-steps', String(look.steps)); else el.style.removeProperty('--lag-steps');
      el.classList.remove('lag-freeze');
    }
    L.schedule();
  };

  L.schedule = () => {
    if (L.timer) { clearTimeout(L.timer); L.timer = null; }
    const now = mono();
    L.plan = L.look ? S().nextFreeze(now, L.look, rnd()) : null;
    if (!L.plan) return;
    L.timer = setTimeout(() => {
      // 탭이 안 보이면 건너뛴다(돌아와서 바로 멈칫하지 않게)
      if (typeof document !== 'undefined' && document.hidden) return L.schedule();
      const p = L.plan, d = p.until - p.at;
      L.plan = { at: mono(), until: mono() + d };
      if (L.root) L.root.classList.add('lag-freeze');
      L.timer = setTimeout(() => { if (L.root) L.root.classList.remove('lag-freeze'); L.schedule(); }, d);
    }, Math.max(0, L.plan.at - now));
  };

  L.frozen = now => S().frozen(L.plan, now == null ? mono() : now);
  L.frame = (key, now) => {
    const lk = L.look;
    if (!lk) return true;
    if (L.frozen(mono())) return false;
    if (!S().drawOk(L.last[key], now, lk.fps)) return false;
    L.last[key] = now;
    return true;
  };
  L.drag = now => {
    const lk = L.look;
    if (!lk || !lk.drag) return true;
    if (L.frozen(mono())) return false;
    if (!S().drawOk(L.last.drag, now, lk.drag)) return false;
    L.last.drag = now;
    return true;
  };
})();
