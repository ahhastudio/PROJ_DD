'use strict';
// 트레이너 규칙: 영구 구매 · 켜기/끄기 · 배율 칸 · 상한 올리기 · 탐지 위험 · 강제 차단 · G.TR.mods.
// 상태는 저장된다: { owned, on, values, caps, risk, lockedUntil, mp }
(() => {
  const T = G.TR;
  const F = id => T.FEATURES.find(f => f.id === id);

  T.newState = () => ({ owned: { master: true }, on: {}, values: {}, caps: {}, risk: 0, lockedUntil: 0, mp: 0 });
  T.isLocked = (tr, now) => now < tr.lockedUntil;

  // realm = 지금 수선 경지. 강한 기능은 경지가 올라야 살 수 있다
  T.buy = (tr, id, realm) => {
    const f = F(id);
    if (!f || f.locked || tr.owned[id] || tr.mp < f.cost || (realm || 0) < (f.minRealm || 0)) return false;
    tr.mp -= f.cost; tr.owned[id] = true;
    if (f.kind === 'value') { tr.caps[id] = f.cap0; tr.values[id] = f.cap0; }
    return true;
  };

  T.toggle = (tr, id, now) => {
    const f = F(id);
    if (!f || f.locked || !tr.owned[id] || T.isLocked(tr, now)) return false;
    tr.on[id] = !tr.on[id];
    return true;
  };

  T.setValue = (tr, id, raw) => {
    const f = F(id);
    if (!f || f.kind !== 'value') return 1;
    const n = typeof raw === 'string' ? (raw.trim() === '' ? NaN : Number(raw)) : Number(raw);
    let v = G.clamp(Number.isFinite(n) ? n : NaN, 1, tr.caps[id] || f.cap0);
    if (f.steps) v = f.steps.filter(x => x <= v).pop() || f.steps[0];      // 단계형(영근 수정)은 단계값으로만
    tr.values[id] = v;
    return v;
  };

  const stepsOf = f => f.steps || T.CAP_STEPS;
  const stepRealmOf = f => f.stepRealm || T.CAP_REALM;
  T.capCost = (tr, id) => {
    const f = F(id), step = stepsOf(f).indexOf(tr.caps[id] || f.cap0);
    return Math.round(f.capCost * Math.pow(T.CAP_GROWTH, step));
  };
  T.nextCapRealm = (tr, id) => {
    const f = F(id), i = stepsOf(f).findIndex(x => x > (tr.caps[id] || f.cap0));
    return i < 0 ? null : stepRealmOf(f)[i];
  };
  T.raiseCap = (tr, id, realm) => {
    const f = F(id);
    if (!f || f.kind !== 'value' || !tr.owned[id]) return false;
    const cur = tr.caps[id] || f.cap0, i = stepsOf(f).findIndex(x => x > cur), next = stepsOf(f)[i];
    if (!next || next > f.capMax || (realm || 0) < stepRealmOf(f)[i]) return false;
    const cost = T.capCost(tr, id);
    if (tr.mp < cost) return false;
    tr.mp -= cost; tr.caps[id] = next;
    return true;
  };

  // 지금 켜진 기능들의 초당 위험
  T.riskRate = tr => {
    if (!tr.on.master) return 0;
    let r = 0;
    for (const f of T.FEATURES) {
      if (!tr.on[f.id] || f.kind === 'master') continue;
      r += f.kind === 'value' ? (f.risk || 0) + f.riskPerX * ((tr.values[f.id] || 1) - 1) : f.risk;
    }
    return r;
  };

  // idle = 게임이 꺼져 있음 → 위험이 오르지 않고 식기만 한다
  T.tick = (tr, sec, now, idle) => {
    const events = [];
    const r = T.isLocked(tr, now) || idle ? 0 : T.riskRate(tr);
    if (r > 0) tr.risk = Math.min(100, tr.risk + r * sec);
    else tr.risk = Math.max(0, tr.risk - T.RISK_DECAY * sec);
    if (tr.risk >= 100 && !T.isLocked(tr, now)) {
      for (const k in tr.on) if (k !== 'master') tr.on[k] = false;
      tr.lockedUntil = now + T.LOCK_MS;
      tr.detections = (tr.detections || 0) + 1;
      events.push({ type: 'detected', key: 'log.detected', vars: {} });
    }
    return events;
  };

  // 수선 시뮬레이션이 읽는 배율 · 깃발. 主初始化가 꺼져 있거나 차단 중이면 아무 효과 없음
  T.mods = (tr, now) => {
    if (!tr.on.master || T.isLocked(tr, now)) return G.Xiu.NO_MODS;
    const mul = {}, flag = {};
    for (const f of T.FEATURES) {
      if (!tr.on[f.id] || !tr.owned[f.id]) continue;
      if (f.kind === 'value') { mul[f.key] = tr.values[f.id] || 1; flag[f.key + 'On'] = true; }
      else if (f.kind === 'toggle') flag[f.key] = true;
    }
    return { mul: k => mul[k] || 1, flag: k => !!flag[k] };
  };
})();
