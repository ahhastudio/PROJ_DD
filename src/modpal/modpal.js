'use strict';
// ModPal 규칙 — DOM 없음. 상태는 world.mp2.
G.MP = G.MP || {};
(() => {
  const MP = G.MP, CFG = () => MP.CFG;
  const feat = id => MP.FEATURES.find(f => f.id === id);
  MP.feat = feat;
  MP.SOURCES = MP.SOURCES || {}; // Task 2: { id: { tick(w, sec, now) } }
  MP.newState = () => ({ owned: { master: 'base' }, on: {}, values: {}, caps: {}, gauge: 0, haltUntil: 0, crashes: 0, srcId: 'pal', src: {}, ui: { cat: 'all' } });
  MP.halted = (mp, now) => G.Overload.halted(mp, now);
  const owns = (mp, id) => id === 'master' || !!mp.owned[id];
  MP.toggle = (mp, id, now) => {
    const f = feat(id);
    if (!f || !['toggle', 'value', 'edit', 'master'].includes(f.kind)) return false;
    if (!owns(mp, id) || MP.halted(mp, now)) return false;
    mp.on[id] = !mp.on[id];
    return true;
  };
  const num = v => (typeof v === 'number' && isFinite(v) ? v : null);
  MP.curValue = (mp, id) => {
    const f = feat(id), v = mp.values[id];
    if (f.kind === 'edit') return num(v) == null ? f.min : v;
    return num(v) == null ? f.steps[0] : v;
  };
  MP.setValue = (mp, id, v) => {
    const f = feat(id);
    if (f.kind === 'edit') {
      const n = num(v);
      if (n != null) mp.values[id] = Math.max(f.min, Math.min(f.max, Math.round(n)));
      return MP.curValue(mp, id);
    }
    if (f.kind !== 'value') return undefined;
    const n = num(v);
    if (n != null) {
      const hi = Math.max(0, Math.min(f.steps.length - 1, mp.caps[id] || 0));
      let best = f.steps[0];
      for (let i = 1; i <= hi; i++) if (Math.abs(f.steps[i] - n) < Math.abs(best - n)) best = f.steps[i];
      mp.values[id] = best;
    }
    return MP.curValue(mp, id);
  };
  const stepIdx = (f, v) => Math.max(0, f.steps.indexOf(v));
  MP.rate = mp => {
    if (!mp.on.master) return 0;
    let r = 0;
    for (const f of MP.FEATURES) {
      if (f.kind === 'master' || !mp.on[f.id]) continue;
      if (f.kind === 'toggle') r += f.risk || 0;
      else if (f.kind === 'value') r += f.riskAt[stepIdx(f, MP.curValue(mp, f.id))];
      else if (f.kind === 'edit') r += f.riskPer * MP.curValue(mp, f.id);
    }
    return r;
  };
  MP.mods = (mp, now) => {
    if (!mp || !mp.on || !mp.on.master || MP.halted(mp, now)) return G.Fan.NO_MODS;
    const mul = {}, flag = {};
    for (const f of MP.FEATURES) {
      if (f.kind === 'master' || !mp.on[f.id] || !owns(mp, f.id)) continue;
      if (f.kind === 'value') mul[f.key] = MP.curValue(mp, f.id);
      else if (f.kind === 'toggle') flag[f.key] = true;
      else if (f.kind === 'edit') { flag[f.key] = true; mul[f.key + 'Lv'] = MP.curValue(mp, f.id); }
    }
    return { mul: k => (k in mul ? mul[k] : 1), flag: k => !!flag[k] };
  };
  MP.tick = (w, sec, now, running) => {
    const mp = w.mp2, events = [];
    if (!mp) return events;
    if (running || mp.gauge > 0) {
      if (G.Overload.step(mp, running ? MP.rate(mp) : 0, sec, now, CFG()) === 'crash') {
        for (const k of Object.keys(mp.on)) if (k !== 'master') mp.on[k] = false;
        events.push({ type: 'mpCrash' });
      }
    }
    for (const id of Object.keys(MP.SOURCES)) { const s = MP.SOURCES[id]; if (s && s.tick) { const r = s.tick(w, sec, now); if (r) events.push(...[].concat(r)); } }
    return events;
  };
  MP.matchHotkey = e => {
    if (!e || !e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return null;
    for (const f of MP.FEATURES) if (f.hotkey && e.code === 'Key' + f.hotkey.slice(-1)) return f.id;
    return null;
  };
})();
