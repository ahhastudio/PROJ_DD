'use strict';
// 타건음: 키보드 축(스위치) 10종을 WebAudio로 합성한다(파일 없음, file://에서 동작). 설계: docs/superpowers/specs/2026-12-04-desk-frame-design.md 4~5절
//
// 부르는 법(화면 쪽에서 — 아직 아무 화면에도 붙이지 않았다):
//   G.Keys.press(ch)          개발 코드가 한 글자 타이핑될 때마다 그 글자로 부른다(ch = 'a', '{', ' ' …). 공백은 ' ' 또는 'Space'.
//   G.Keys.press('Enter')     빌드가 끝날 때(줄바꿈 글자 '\n'도 Enter로 친다).
//   G.Keys.setSwitch('blue')  「내 PC」 키보드 칸에서 고른 축. G.world.settings.keySwitch 에 남는다(저장은 settings 그대로 따라감).
//   G.Keys.current() · G.Keys.info(id) → { nameKey, soundKey }(언어 키) · G.Keys.SWITCHES(열리는 순서)
// press는 곧바로 돌아온다. 소리가 아직 안 켜졌거나(첫 클릭 · 키 입력 전) 설정 sound가 꺼져 있으면 아무것도 안 한다.
// 빠른 연타(긁기 ×2): G.Keys.rate — 너무 붙은 누름은 minGap 간격으로 살짝 밀어 치고, maxAhead보다 밀리면 버린다.
//   동시에 울리는 목소리는 maxVoices(12)까지, 넘치면 가장 오래된 것을 끊는다. 연타가 빽빽하면 조금 작게 친다. 끝난 노드는 끊어 버린다.
//
// 순수 함수(DOM · 오디오 없음, 시험 가능): G.Keys.params(id, seed, ch) → 누름 한 번의 숫자 조리법
//   { id, ch, stab, level, dur, parts: [{ role, k: 'noise'|'osc', t, a, d, g, f, … }] }
//   role: pre(걸림) · clack(키캡) · bottom(바닥) · body(울림) · click(클릭) · ring(쇠 울림) · release(올라옴) · rattle(스태빌 덜걱) · ding(줄 끝 종)
//   G.Keys.schedule(ctx, out, recipe, t) 는 그 조리법을 아무 AudioContext(OfflineAudioContext 포함)에 올린다.
G.Keys = G.Keys || {};
(() => {
  const K = G.Keys;
  const SWITCHES = ['membrane', 'red', 'black', 'brown', 'blue', 'white', 'silent', 'ec', 'thock', 'typewriter'];
  K.SWITCHES = SWITCHES;
  K.info = id => ({ nameKey: 'keys.sw.' + id, soundKey: 'keys.snd.' + id });

  // ── 축별 바탕 조리법 ──
  // n(필터 잡음): [필터, 주파수, Q, 세기, 감쇠] · o(톤): [파형, 주파수, 세기, 감쇠, 끝 음높이 비율]
  // 감쇠 = -60dB까지 걸리는 초. tr = 바닥에 닿기까지(초), rt = 손을 떼어 올라오는 때(초).
  const B = {
    membrane: { level: 1.5, tr: 0.010, rt: 0.090,
      clack: ['lowpass', 1500, 0.7, 0.42, 0.05], bottom: ['lowpass', 330, 0.9, 0.62, 0.08], body: ['triangle', 170, 0.26, 0.07, 0.8],
      rel: ['lowpass', 1100, 0.7, 0.14, 0.04], relBody: 0.06 },
    red: { level: 1.55, tr: 0.006, rt: 0.065,
      clack: ['bandpass', 3400, 1.1, 0.55, 0.035], bottom: ['bandpass', 950, 0.9, 0.36, 0.05], body: ['sine', 430, 0.15, 0.05, 0.9],
      rel: ['bandpass', 2900, 1.2, 0.24, 0.03], relBody: 0.05 },
    black: { level: 0.92, tr: 0.009, rt: 0.080,
      clack: ['bandpass', 2500, 1.0, 0.4, 0.04], bottom: ['lowpass', 480, 1.2, 0.78, 0.09], body: ['sine', 250, 0.32, 0.08, 0.85],
      rel: ['bandpass', 2000, 1.0, 0.34, 0.04], relBody: 0.13 },
    brown: { level: 1.55, tr: 0.009, rt: 0.070,
      pre: ['bandpass', 1500, 2.0, 0.2, 0.02], clack: ['bandpass', 2900, 1.0, 0.44, 0.035], bottom: ['bandpass', 700, 0.9, 0.42, 0.06], body: ['sine', 360, 0.18, 0.06, 0.9],
      rel: ['bandpass', 2400, 1.1, 0.22, 0.03], relBody: 0.05 },
    blue: { level: 0.83, tr: 0.013, rt: 0.075,
      click: { f: 2400, nf: 4200, g: 0.55, bg: 0.3, d: 0.014 },
      clack: ['bandpass', 3000, 1.0, 0.36, 0.03], bottom: ['bandpass', 820, 0.9, 0.32, 0.05], body: ['sine', 450, 0.12, 0.04, 0.9],
      rel: ['bandpass', 3200, 1.1, 0.2, 0.025], relBody: 0.03, relClick: 0.45 },
    white: { level: 1.29, tr: 0.010, rt: 0.065,
      click: { f: 3700, nf: 6500, g: 0.42, bg: 0.18, d: 0.008 },
      clack: ['bandpass', 3900, 1.2, 0.34, 0.028], bottom: ['bandpass', 1050, 0.9, 0.26, 0.04], body: ['sine', 560, 0.09, 0.035, 0.92],
      rel: ['bandpass', 3700, 1.2, 0.16, 0.022], relBody: 0.02, relClick: 0.35 },
    silent: { level: 1.35, tr: 0.008, rt: 0.075,
      clack: ['lowpass', 900, 0.7, 0.12, 0.03], bottom: ['lowpass', 280, 0.8, 0.2, 0.055], body: ['sine', 160, 0.08, 0.05, 0.85],
      rel: ['lowpass', 700, 0.7, 0.05, 0.03], relBody: 0.02 },
    ec: { level: 1.12, tr: 0.009, rt: 0.060,
      clack: ['bandpass', 1900, 2.2, 0.5, 0.045], bottom: ['lowpass', 380, 1.0, 0.55, 0.08], body: ['triangle', 230, 0.3, 0.09, 0.75],
      rel: ['bandpass', 1500, 2.0, 0.44, 0.05], relBody: 0.16, noRattle: true },
    thock: { level: 0.6, tr: 0.008, rt: 0.075,
      clack: ['lowpass', 1200, 0.9, 0.36, 0.045], bottom: ['lowpass', 230, 1.4, 0.75, 0.11], body: ['sine', 135, 0.46, 0.12, 0.7],
      rel: ['lowpass', 900, 0.8, 0.1, 0.045], relBody: 0.08, noRattle: true },
    typewriter: { level: 0.79, tr: 0.016, rt: 0.105,
      lever: ['bandpass', 1400, 1.5, 0.22, 0.03],
      click: { f: 1800, nf: 3000, g: 0.55, bg: 0.22, d: 0.02 },
      clack: ['bandpass', 2200, 3.0, 0.5, 0.045], bottom: ['lowpass', 300, 1.0, 0.3, 0.06], body: ['sine', 210, 0.2, 0.08, 0.85],
      ring: { f: 1320, g: 0.12, d: 0.11 },
      rel: ['bandpass', 1800, 2.5, 0.3, 0.04], relBody: 0.05, ding: { f: 2093, g: 0.3, d: 0.9 } },
  };
  K._base = B;

  // 씨앗 난수(mulberry32) · 글자 해시 — 같은 키는 비슷한 높이, 매번 조금씩 다르게
  const rng = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const keyName = ch => (ch === ' ' || ch === 'Space' ? 'Space' : ch === '\n' || ch === '\r' || ch === 'Enter' ? 'Enter' : ch == null ? '' : String(ch));
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

  // 누름 한 번의 조리법. opts.duck: 빽빽한 연타일 때 곱하는 세기(0.5~1)
  K.params = (id, seed, ch, opts) => {
    const base = B[id] || B.membrane, sw = B[id] ? id : 'membrane';
    const r = rng(seed == null ? 1 : seed), key = keyName(ch), stab = key === 'Space' || key === 'Enter';
    const off = key ? (hash(key) % 1000) / 500 - 1 : 0;             // 글자마다 -1..1
    const pitch = (1 + 0.035 * off) * (1 + 0.05 * (r() * 2 - 1));   // 높이 흔들림
    const lvl = base.level * (opts && opts.duck ? clamp(opts.duck, 0.5, 1) : 1);
    const vary = () => 1 + 0.12 * (r() * 2 - 1);                    // 세기 흔들림 ±12%
    const jit = () => r() * 0.003;                                   // 때 흔들림 0~3ms
    const S = stab ? { f: 0.72, lf: 0.75, g: 1.15, d: 1.35 } : { f: 1, lf: 1, g: 1, d: 1 };
    const parts = [];
    const n = (role, spec, t, mf, mg, md) => parts.push({ role, k: 'noise', t, a: 0.0015, d: spec[4] * (md || 1), g: spec[3] * (mg || 1) * vary(), f: spec[1] * pitch * (mf || 1), q: spec[2], ft: spec[0] });
    const o = (role, wave, f, g, d, bend, t, a) => parts.push({ role, k: 'osc', t, a: a || 0.002, d, g: g * vary(), f: f * pitch, wave, bend: bend || 1 });
    const tr = base.tr * (1 + 0.15 * (r() * 2 - 1));
    if (base.lever) n('clack', base.lever, 0, 1, 1, 1);
    if (base.pre) n('pre', base.pre, 0, 1, 1, 1);
    if (base.click) {
      const c = base.click, tc = base.lever ? tr : 0.001;
      n('click', ['highpass', c.nf, 0.8, c.g, c.d], tc, 1, 1, 1);
      o('click', 'square', c.f, c.bg, c.d * 0.8, 0.85, tc, 0.0008);
    }
    const tClack = base.lever ? tr + jit() : (base.click ? tr : base.pre ? 0.004 : 0) + jit();
    n('clack', base.clack, tClack, S.f, 1, S.d);
    const tBot = tr + jit();
    n('bottom', base.bottom, tBot, S.lf, S.g, S.d);
    o('body', base.body[0], base.body[1] * S.f * (stab ? 0.85 : 1), base.body[2] * S.g, base.body[3] * S.d, base.body[4], tBot);
    if (base.ring) { o('ring', 'triangle', base.ring.f, base.ring.g, base.ring.d, 1, tBot); o('ring', 'triangle', base.ring.f * 2.71, base.ring.g * 0.5, base.ring.d * 0.7, 1, tBot); }
    const rattle = stab && !base.noRattle;
    if (rattle) for (const dt of [0.008, 0.017, 0.027]) parts.push({ role: 'rattle', k: 'noise', t: tBot + dt + jit(), a: 0.001, d: 0.012, g: 0.16 * base.clack[3] / 0.4 * vary(), f: 4200 * pitch, q: 3, ft: 'bandpass' });
    // 올라옴(손을 뗄 때)
    const tRel = base.rt * (stab ? 1.15 : 1) * (1 + 0.12 * (r() * 2 - 1));
    n('release', base.rel, tRel, S.f, stab ? 1.1 : 1, 1);
    if (base.relBody) o('release', base.body[0], base.body[1] * 1.15 * S.f, base.relBody, base.body[3] * 0.6, 0.95, tRel);
    if (base.relClick) n('release', ['highpass', base.click.nf * 0.9, 0.8, base.click.g * base.relClick, base.click.d], tRel + 0.004, 1, 1, 1);
    if (rattle) for (const dt of [0.006, 0.015]) parts.push({ role: 'rattle', k: 'noise', t: tRel + dt + jit(), a: 0.001, d: 0.01, g: 0.1 * base.clack[3] / 0.4 * vary(), f: 3800 * pitch, q: 3, ft: 'bandpass' });
    // 타자기 Enter: 줄 끝 「땡」 + 캐리지 톱니
    if (base.ding && key === 'Enter') {
      const d = base.ding, td = 0.03;
      parts.push({ role: 'ding', k: 'osc', t: td, a: 0.001, d: d.d, g: d.g, f: d.f, wave: 'sine', bend: 1 });
      parts.push({ role: 'ding', k: 'osc', t: td, a: 0.001, d: d.d * 0.45, g: d.g * 0.35, f: d.f * 2.76, wave: 'sine', bend: 1 });
      parts.push({ role: 'ding', k: 'osc', t: td, a: 0.001, d: d.d * 0.2, g: d.g * 0.15, f: d.f * 5.4, wave: 'sine', bend: 1 });
      for (let i = 0; i < 6; i++) parts.push({ role: 'rattle', k: 'noise', t: 0.13 + i * 0.026 + jit(), a: 0.001, d: 0.014, g: 0.14 * vary(), f: 3500, q: 2.5, ft: 'bandpass' });
    }
    let dur = 0;
    for (const p of parts) { p.g = clamp(p.g * lvl, 0, 0.95); p.t = Math.max(0, p.t); dur = Math.max(dur, p.t + p.a + p.d); }
    return { id: sw, ch: key, stab, level: lvl, dur, parts };
  };

  // ── 오디오 ──
  const noiseOf = new WeakMap();   // AudioContext마다 1초짜리 흰 잡음 하나를 나눠 쓴다
  const noiseBuf = c => {
    let b = noiseOf.get(c); if (b) return b;
    b = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = b.getChannelData(0); let s = 12345;
    for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; d[i] = s / 2147483648 - 1; }
    noiseOf.set(c, b); return b;
  };
  // 조리법을 ctx에 올린다. 돌려주는 것: { gain(목소리 음량 노드), nodes, srcs, end }
  K.schedule = (c, out, rec, t0) => {
    const vg = c.createGain(); vg.gain.value = 1; vg.connect(out);
    const nodes = [vg], srcs = [], buf = noiseBuf(c);
    for (const p of rec.parts) {
      const t = t0 + p.t, g = c.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p.g, t + p.a); g.gain.exponentialRampToValueAtTime(0.001 * p.g + 1e-6, t + p.a + p.d);
      g.connect(vg); nodes.push(g);
      let src;
      if (p.k === 'noise') {
        src = c.createBufferSource(); src.buffer = buf;
        const f = c.createBiquadFilter(); f.type = p.ft; f.frequency.value = clamp(p.f, 40, 16000); f.Q.value = p.q;
        src.connect(f); f.connect(g); nodes.push(f);
        src.start(t, (p.f * 7.13 + p.t * 997) % 0.9);
      } else {
        src = c.createOscillator(); src.type = p.wave; src.frequency.setValueAtTime(p.f, t);
        if (p.bend !== 1) src.frequency.exponentialRampToValueAtTime(p.f * p.bend, t + p.a + p.d);
        src.connect(g); src.start(t);
      }
      src.stop(t + p.a + p.d + 0.01); nodes.push(src); srcs.push(src);
    }
    return { gain: vg, nodes, srcs, end: t0 + rec.dur + 0.02 };
  };

  // ── 실제 재생(브라우저) ──
  K.rate = { maxVoices: 12, minGap: 0.016, maxAhead: 0.12, window: 0.25, duckFrom: 5 };
  let ctx = null, master = null, limiter = null, sw = null, last = 0, seedN = 1;
  const voices = [], recent = [];
  const settings = () => (G.Sfx && G.Sfx.settings ? G.Sfx.settings() : (G.world && G.world.settings) || { sound: true, volume: 0.6 });
  const init = () => {
    if (ctx) return ctx;
    let c = G.Sfx && G.Sfx.ensure ? G.Sfx.ensure() : null;   // 효과음과 같은 AudioContext
    if (!c) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return null;
      c = new AC();
    }
    ctx = c;
    limiter = ctx.createDynamicsCompressor();   // 리미터: 빽빽한 연타도 깨지지 않게
    limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.08;
    limiter.connect(ctx.destination);
    master = ctx.createGain(); master.connect(limiter);
    return ctx;
  };
  K.unlock = () => { const c = init(); if (c && c.state === 'suspended') c.resume(); return !!c; };
  if (typeof addEventListener === 'function') for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => K.unlock(), { capture: true });
  K.unlocked = () => !!ctx && ctx.state !== 'closed';

  K.current = () => {
    const s = G.world && G.world.settings && G.world.settings.keySwitch;
    if (SWITCHES.includes(s)) return s;
    return sw || SWITCHES[0];
  };
  K.setSwitch = id => {
    if (!SWITCHES.includes(id)) return false;
    sw = id; if (G.world && G.world.settings) G.world.settings.keySwitch = id;
    return true;
  };

  const kill = v => {
    try { v.gain.gain.cancelScheduledValues(ctx.currentTime); v.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.004); } catch (e) { /* 무시 */ }
    for (const s of v.srcs) { try { s.stop(ctx.currentTime + 0.03); } catch (e) { /* 이미 멈춤 */ } }
  };
  const drop = v => { for (const n of v.nodes) { try { n.disconnect(); } catch (e) { /* 이미 끊김 */ } } const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); };

  K.press = (ch, opts) => {
    if (!ctx || ctx.state !== 'running') return false;
    const st = settings(); if (!st.sound) return false;
    const R = K.rate, now = ctx.currentTime;
    const t = Math.max(now + 0.003, last + R.minGap);
    if (t > now + R.maxAhead) return false;           // 너무 밀림 → 버림
    last = t;
    while (recent.length && recent[0] < now - R.window) recent.shift();
    recent.push(now);
    const duck = recent.length > R.duckFrom ? Math.max(0.6, 1 - 0.05 * (recent.length - R.duckFrom)) : 1;
    master.gain.value = (st.volume == null ? 0.6 : st.volume) * 0.9;
    const rec = K.params((opts && opts.sw) || K.current(), (seedN = (seedN * 48271) % 2147483647), ch, { duck });
    while (voices.length >= R.maxVoices) { const v = voices.shift(); kill(v); setTimeout(() => drop(v), 60); }
    const v = K.schedule(ctx, master, rec, t);
    voices.push(v);
    setTimeout(() => drop(v), (v.end - now) * 1000 + 80);
    return true;
  };
  K.voices = () => voices.length;
})();
