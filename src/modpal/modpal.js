'use strict';
// ModPal 규칙 — DOM 없음. 상태는 world.mp2.
G.MP = G.MP || {};
(() => {
  const MP = G.MP, CFG = () => MP.CFG;
  const feat = id => MP.FEATURES.find(f => f.id === id);
  MP.feat = feat;
  MP.SOURCES = MP.SOURCES || {};
  MP.devAll = false; // 실행 깃발(저장 안 함) — 모두 소유, value는 모든 단계 열림
  MP.newState = () => ({ owned: { master: 'base' }, on: {}, values: {}, caps: {}, gauge: 0, haltUntil: 0, crashes: 0, broken: {}, srcId: 'dev', src: {}, ui: { cat: 'all' } });
  MP.halted = (mp, now) => G.Overload.halted(mp, now);
  // 획득 층: 소유는 mp.owned만 본다. 출처가 등록돼 있는지는 보지 않는다.
  MP.owned = (mp, id) => id === 'master' || MP.devAll === true || !!(mp && mp.owned && mp.owned[id]);
  const owns = MP.owned;
  MP.capOf = (mp, id) => {
    const f = feat(id);
    if (!f || !f.steps) return 0;
    return MP.devAll === true ? f.steps.length - 1 : Math.max(0, Math.min(f.steps.length - 1, mp.caps[id] || 0));
  };
  const offAll = mp => { for (const k of Object.keys(mp.on)) if (k !== 'master') mp.on[k] = false; mp.thr = {}; };
  // 출처 조율(tune): 출처가 안 주면 null = 지금과 같다. 숫자가 아니면 그 칸은 기본값
  const fin = v => typeof v === 'number' && isFinite(v);
  MP.tuneOf = w => {
    const mp = w && w.mp2, src = MP.source(mp);
    if (!src || typeof src.tune !== 'function') return null;
    let t;
    try { t = src.tune(w, srcState(mp, src)); } catch (e) { return null; }
    if (!t || typeof t !== 'object') return null;
    const pos = (v, d) => (fin(v) && v > 0 ? v : d);
    return { rateMul: pos(t.rateMul, 1), spdMul: pos(t.spdMul, 1), lumpMul: fin(t.lumpMul) && t.lumpMul >= 0 ? t.lumpMul : 1, decayMul: pos(t.decayMul, 1),
      haltMs: fin(t.haltMs) && t.haltMs >= 0 ? t.haltMs : null, throttle: t.throttle === true };
  };
  MP.cfgOf = w => {
    const t = MP.tuneOf(w);
    return t ? Object.assign({}, CFG(), t.haltMs == null ? {} : { haltMs: t.haltMs }, { decay: CFG().decay * t.decayMul }) : Object.assign({}, CFG());
  };
  const srcName = s => (typeof s === 'string' && s ? s.slice(0, 16) : 'src');
  MP.unlock = (mp, id, source) => {
    const f = feat(id);
    if (!f || id === 'master' || (mp.owned && mp.owned[id])) return false;
    mp.owned[id] = srcName(source);
    if (f.kind === 'value') { mp.caps[id] = 0; mp.values[id] = f.steps[0]; }
    else if (f.kind === 'edit') mp.values[id] = f.min;
    // startOn(결제 우회): 배포하면 켜진 채로 시작한다 — 마스터도 함께 켠다(꺼 둔 마스터 탓에 「켜졌는데 안 먹는」 일이 없게)
    if (f.startOn && mp.on) { mp.on[id] = true; mp.on.master = true; }
    return true;
  };
  MP.raise = (mp, id, source, now, w, events) => {
    const f = feat(id);
    if (!f || f.kind !== 'value' || !(mp.owned && mp.owned[id])) return false;
    const c = (mp.caps[id] || 0) + 1;
    if (c >= f.steps.length) return false;
    mp.caps[id] = c;
    mp.stepSrc = mp.stepSrc || {};
    mp.stepSrc[id + ':' + c] = srcName(source);
    // 켜진 채 단계를 올리면 새 단계 위험 × lumpSec를 한 번 얹는다(켰다 끄기 꼼수 방지와 같은 규칙)
    const t = MP.tuneOf(w);
    if (mp.on && mp.on.master && mp.on[id] && f.riskAt[c] > 0 && G.Overload.bump(mp, f.riskAt[c] * CFG().lumpSec * (t ? t.lumpMul : 1), typeof now === 'number' ? now : Date.now(), MP.cfgOf(w)) === 'crash') {
      offAll(mp);
      if (Array.isArray(events)) events.push({ type: 'mpCrash' });
    }
    return true;
  };
  // 패치로 깨진 기능: 소유 · 단계 · 값은 그대로, 효과(mods)만 빠지고 켜지지 않는다. 수리하면 꺼진 채로 돌아온다
  MP.isBroken = (mp, id) => !!(mp && mp.broken && mp.broken[id] === true);
  MP.breakFeat = (mp, id) => {
    const f = feat(id);
    if (!mp || !f || f.kind === 'master' || !(mp.owned && mp.owned[id]) || MP.isBroken(mp, id)) return false;
    mp.broken = mp.broken || {};
    mp.broken[id] = true;
    if (mp.on) mp.on[id] = false;
    if (mp.thr) delete mp.thr[id];
    return true;
  };
  MP.fixFeat = (mp, id) => {
    if (!MP.isBroken(mp, id)) return false;
    delete mp.broken[id];
    return true;
  };
  MP.addSource = src => { MP.SOURCES[src.id] = src; };
  MP.source = mp => (mp && MP.SOURCES[mp.srcId]) || null;
  const srcState = (mp, src) => {
    mp.src = mp.src || {};
    if (!mp.src[src.id] || !src.valid(mp.src[src.id])) mp.src[src.id] = src.newState();
    return mp.src[src.id];
  };
  const acq = (w, id, now, step) => {
    const mp = w && w.mp2, src = MP.source(mp), f = feat(id);
    if (!src) return { ok: false, why: { key: 'mp.why.noSource' } };
    if (!f || f.kind === 'master') return { ok: false, why: { key: 'mp.why.unknown' } };
    const st = srcState(mp, src), o = src.offer(w, st, f, step);
    if (!o.ok) return { ok: false, why: o.why };
    if (!src.pay(w, st, f, step)) return { ok: false, why: { key: 'mp.why.afford' } };
    if (step == null) MP.unlock(mp, id, src.id); else MP.raise(mp, id, src.id, now, w);
    return { ok: true };
  };
  MP.acquire = (w, id, now) => {
    const mp = w && w.mp2;
    if (mp && mp.owned[id]) return { ok: false, why: { key: 'mp.why.owned' } };
    return acq(w, id, now, null);
  };
  MP.acquireStep = (w, id, now) => {
    const mp = w && w.mp2, f = feat(id);
    if (!mp || !f || f.kind !== 'value') return { ok: false, why: { key: 'mp.why.unknown' } };
    if (!mp.owned[id]) return { ok: false, why: { key: 'mp.why.notOwned' } };
    const n = (mp.caps[id] || 0) + 2; // 1-based 단계 (단계 1 = 해금 때 얻은 첫 값)
    if (n > f.steps.length) return { ok: false, why: { key: 'mp.why.max' } };
    return acq(w, id, now, n);
  };
  MP.toggle = (mp, id, now, w) => {
    const f = feat(id);
    if (!f || !['toggle', 'value', 'edit', 'master'].includes(f.kind)) return false;
    if (!owns(mp, id) || MP.halted(mp, now) || MP.isBroken(mp, id)) return false;
    mp.on[id] = !mp.on[id];
    if (mp.thr) delete mp.thr[id];   // 플레이어가 만지면 자동 차단 기록은 지운다
    if (mp.on[id]) {
      const t = MP.tuneOf(w);
      // 켤 때 덩어리: 위험률 × lumpSec. 마스터를 켜면 이미 켜 둔 기능 전체의 비율만큼(마스터 자체는 위험 없음)
      const rate = id === 'master' ? MP.rate(mp) : mp.on.master ? featRate(mp, f) : 0;
      if (rate > 0 && G.Overload.bump(mp, rate * CFG().lumpSec * (t ? t.lumpMul : 1), now, MP.cfgOf(w)) === 'crash') offAll(mp);
    }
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
      const hi = MP.capOf(mp, id);
      let best = f.steps[0];
      for (let i = 1; i <= hi; i++) if (Math.abs(f.steps[i] - n) < Math.abs(best - n)) best = f.steps[i];
      mp.values[id] = best;
    }
    return MP.curValue(mp, id);
  };
  const stepIdx = (f, v) => Math.max(0, f.steps.indexOf(v));
  const featRate = (mp, f) => {
    if (f.kind === 'toggle') return f.risk || 0;
    if (f.kind === 'value') return f.riskAt[stepIdx(f, MP.curValue(mp, f.id))];
    if (f.kind === 'edit') return f.riskPer * MP.curValue(mp, f.id);
    return 0;
  };
  const risky = (mp, t, f) => featRate(mp, f) * (t && f.id === 'gameSpeed' ? t.spdMul : 1);
  // 기능 하나가 게이지를 초당 채우는 양(켜져 있다고 보고, 품질 조율 반영) — 개발 도구 「위험 표」용
  MP.riskOf = (mp, id, t) => { const f = feat(id); return f && f.kind !== 'master' && f.kind !== 'action' ? risky(mp, t, f) * (t ? t.rateMul : 1) : 0; };
  MP.rate = (mp, t) => {
    if (!mp.on.master) return 0;
    let r = 0;
    for (const f of MP.FEATURES) if (f.kind !== 'master' && mp.on[f.id] && !MP.isBroken(mp, f.id)) r += risky(mp, t, f);
    return r * (t ? t.rateMul : 1);
  };
  MP.mods = (mp, now) => {
    if (!mp || !mp.on || !mp.on.master || MP.halted(mp, now)) return G.Fan.NO_MODS;
    const mul = {}, flag = {};
    for (const f of MP.FEATURES) {
      if (f.kind === 'master' || !mp.on[f.id] || !owns(mp, f.id) || MP.isBroken(mp, f.id)) continue;
      if (f.kind === 'value') mul[f.key] = MP.curValue(mp, f.id);
      else if (f.kind === 'toggle') flag[f.key] = true;
      else if (f.kind === 'edit') { flag[f.key] = true; mul[f.key + 'Lv'] = MP.curValue(mp, f.id); }
    }
    return { mul: k => (k in mul ? mul[k] : 1), flag: k => !!flag[k] };
  };
  // 과열 자동 차단: 게이지가 warn 이상이면 켜진 기능 중 위험이 가장 큰 것부터 하나씩 끄고, 40 아래로 내려오면 그것만 다시 켠다
  const throttle = (mp, now, events, t) => {
    if (!mp.on.master || MP.halted(mp, now)) return;
    mp.thr = mp.thr || {};
    if (mp.gauge >= CFG().warn) {
      let best = null, hi = 0;
      for (const f of MP.FEATURES) {
        if (f.kind === 'master' || !mp.on[f.id]) continue;
        const r = risky(mp, t, f);
        if (r > hi) { hi = r; best = f.id; }
      }
      if (best) { mp.on[best] = false; mp.thr[best] = true; events.push({ type: 'mpThrottle', id: best, on: false }); }
    } else if (mp.gauge < 40) {
      for (const id of Object.keys(mp.thr)) {
        delete mp.thr[id];
        if (mp.thr && owns(mp, id) && !mp.on[id]) { mp.on[id] = true; events.push({ type: 'mpThrottle', id, on: true }); }
      }
    }
  };
  MP.tick = (w, sec, now, running) => {
    const mp = w.mp2, events = [];
    if (!mp) return events;
    const t = MP.tuneOf(w);
    if (running || mp.gauge > 0) {
      if (G.Overload.step(mp, running ? MP.rate(mp, t) : 0, sec, now, MP.cfgOf(w)) === 'crash') {
        offAll(mp);
        events.push({ type: 'mpCrash' });
      }
    }
    if (t && t.throttle) throttle(mp, now, events, t);
    const src = MP.source(mp);
    if (src && src.tick) {
      // 출처가 던져도 시계 전체가 서지 않게: 그 출처 칸만 새로 만들고 계속 간다
      try { const r = src.tick(w, srcState(mp, src), sec, now, !!running); if (r) events.push(...[].concat(r)); }
      catch (e) { mp.src[src.id] = src.newState(); }
    }
    return events;
  };
  // 한 번 쓰는 기능. 효과는 G.Fan 공개 함수로만. 효과 뒤 덩어리만큼 게이지 — 튕겨도 효과는 이미 들어갔다
  MP.act = (w, id, arg, now) => {
    const mp = w && w.mp2, f = feat(id), no = key => ({ ok: false, why: { key } });
    if (!mp || !f || f.kind !== 'action') return no('mp.why.unknown');
    if (!owns(mp, id)) return no('mp.why.notOwned');
    if (MP.isBroken(mp, id)) return no('mp.why.broken');
    if (!mp.on.master) return no('mp.why.masterOff');
    if (MP.halted(mp, now)) return no('mp.why.halted');
    if (!w.fan || !G.Clock.fanRunning(w)) return no('mp.why.noGame');
    if (G.Usb && !G.Usb.on(w)) return no('mp.why.noUsb');
    const fan = w.fan, gnow = G.Clock.fanNow(w, now);   // 판타지 규칙엔 게임 시각, 튕김 · 게이지는 실제 시각(now)
    let out = {}, fanEvents = [];
    if (id === 'shards') {
      if (typeof arg !== 'string' || !fan.heroes[arg]) return no('mp.why.noHero');
      G.Fan.addCopy(fan, arg, f.n);
    } else if (id === 'stageSkip') {
      const r = G.Fan.skipStage(fan, gnow);
      if (!r) return no('mp.why.noSkip');
      out = r; fanEvents = r.events || [];
    } else if (id === 'questRush') {
      const n = G.Fan.questRush(fan, gnow);
      if (!n) return no('mp.why.noQuest');
      out = { n };
    } else return no('mp.why.unknown');
    const events = fanEvents.slice();
    const t = MP.tuneOf(w);
    if (G.Overload.bump(mp, f.lump * (t ? t.lumpMul : 1), now, MP.cfgOf(w)) === 'crash') {
      offAll(mp);
      events.push({ type: 'mpCrash' });
    }
    return { ok: true, out, events };
  };
  // ── 화면 도우미 (DOM 없음) — 화면은 출처를 직접 보지 않고 이것만 부른다 ──
  // 값만 보는 제안(돈은 안 낸다). step: null = 해금, n = value n단계(1-based)
  MP.offer = (w, id, step) => {
    const mp = w && w.mp2, src = MP.source(mp), f = feat(id);
    if (!src) return { ok: false, why: { key: 'mp.why.noSource' } };
    if (!f || f.kind === 'master') return { ok: false, why: { key: 'mp.why.unknown' } };
    return src.offer(w, srcState(mp, src), f, step == null ? null : step);
  };
  // 다음에 살 value 단계(1-based). 없거나 끝이면 null
  MP.nextStep = (mp, id) => {
    const f = feat(id);
    if (!mp || !f || f.kind !== 'value' || !owns(mp, id)) return null;
    const n = MP.capOf(mp, id) + 2;
    return n > f.steps.length ? null : n;
  };
  // 출처 잔고 표시 { key, n } — 출처가 wallet을 안 주면 null
  MP.wallet = w => {
    const mp = w && w.mp2, src = MP.source(mp);
    return src && src.wallet ? src.wallet(srcState(mp, src), w) : null;
  };
  // 조작(켜기 · 값 · 행동)을 막는 까닭. 해금은 막지 않는다
  MP.blockWhy = (w, now) => {
    const mp = w && w.mp2;
    if (!mp) return 'mp.why.unknown';
    if (MP.halted(mp, now)) return 'mp.why.halted';
    if (!w.fan || !G.Clock.fanRunning(w)) return 'mp.why.noGame';
    if (G.Usb && !G.Usb.on(w)) return 'mp.why.noUsb';   // 책상 장면: 핸드폰이 빠져 있다
    return null;
  };
  MP.haltLeft = (mp, now) => Math.max(0, Math.ceil((((mp && mp.haltUntil) || 0) - now) / 1000));
  MP.catOf = mp => { const c = mp && mp.ui && mp.ui.cat; return c === 'all' || MP.CATS.includes(c) ? c : 'all'; };
  MP.inCat = cat => MP.FEATURES.filter(f => f.kind !== 'master' && (cat === 'all' || f.cat === cat));
  MP.matchHotkey = e => {
    if (!e || !e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return null;
    for (const f of MP.FEATURES) if (f.hotkey && e.code === 'Key' + f.hotkey.slice(-1)) return f.id;
    return null;
  };
})();
