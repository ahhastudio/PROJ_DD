'use strict';
// 소리: assets/sfx/<이름>.mp3 가 있으면 그 파일, 없으면 WebAudio로 합성한다(고금 느낌의 뜯는 소리 · 징 · 천둥 …).
// 배경음(BGM)은 5음 음계로 천천히 뜯는 생성 음악. 브라우저 정책상 첫 클릭 뒤에 소리가 난다.
G.Sfx = G.Sfx || {};
(() => {
  const S = G.Sfx;
  let ctx = null, master = null, bgmGain = null, sfxGain = null, rev = null;
  const files = {}, NAMES = ['click', 'buy', 'minor', 'break_ok', 'break_fail', 'thunder', 'glitch', 'slash', 'unlock', 'event', 'coin', 'ach'];
  S.settings = () => (G.world && G.world.settings) || { sound: true, bgm: true, volume: 0.6 };

  const init = () => {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.connect(master);
    bgmGain = ctx.createGain(); bgmGain.gain.value = 0.35; bgmGain.connect(master);
    // 간단한 잔향: 짧은 지연 되먹임
    rev = ctx.createDelay(); rev.delayTime.value = 0.23;
    const fb = ctx.createGain(); fb.gain.value = 0.32; const wet = ctx.createGain(); wet.gain.value = 0.25;
    rev.connect(fb); fb.connect(rev); rev.connect(wet); wet.connect(master);
    S.apply();
    for (const n of NAMES) fetch('assets/sfx/' + n + '.mp3').then(r => (r.ok ? r.arrayBuffer() : null)).then(b => b && ctx.decodeAudioData(b)).then(buf => { if (buf) files[n] = buf; }).catch(() => {});
    S.startBgm();
  };
  // 첫 사용자 동작에서 소리를 켠다
  addEventListener('pointerdown', () => { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); }, { capture: true });

  S.apply = () => {
    if (!ctx) return;
    const st = S.settings();
    master.gain.value = st.sound ? st.volume : 0;
    bgmGain.gain.value = st.bgm ? 0.35 : 0;
  };

  // 고금(古琴) 같은 뜯는 소리
  const pluck = (freq, t, dur, vol, out) => {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = freq; o2.frequency.value = freq * 2.003;
    f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 6, t); f.frequency.exponentialRampToValueAtTime(freq * 1.5, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(out); g.connect(rev);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  };
  const noise = (t, dur, vol, lp) => {
    const n = ctx.createBufferSource(), b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    n.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; const g = ctx.createGain(); g.gain.value = vol;
    n.connect(f); f.connect(g); g.connect(sfxGain); g.connect(rev); n.start(t);
  };
  const gong = (freq, t, dur, vol) => {
    for (const [m, v] of [[1, 1], [2.4, 0.5], [3.9, 0.3], [5.6, 0.15]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = freq * m;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * (1.2 - m * 0.12));
      o.connect(g); g.connect(sfxGain); g.connect(rev); o.start(t); o.stop(t + dur);
    }
  };
  const PENTA = [261.6, 293.7, 329.6, 392.0, 440.0];   // 궁상각치우

  const SYN = {
    click: t => pluck(880, t, 0.08, 0.15, sfxGain),
    buy: t => { pluck(659, t, 0.2, 0.25, sfxGain); pluck(988, t + 0.07, 0.3, 0.2, sfxGain); },
    coin: t => { pluck(1318, t, 0.12, 0.18, sfxGain); pluck(1760, t + 0.05, 0.18, 0.14, sfxGain); },
    minor: t => { [0, 2, 4].forEach((k, i) => pluck(PENTA[k] * 2, t + i * 0.07, 0.6, 0.22, sfxGain)); },
    unlock: t => { [0, 2, 4, 3].forEach((k, i) => pluck(PENTA[k] * 2, t + i * 0.09, 0.8, 0.2, sfxGain)); },
    ach: t => { [0, 2, 4].forEach((k, i) => pluck(PENTA[k] * 3, t + i * 0.06, 0.9, 0.18, sfxGain)); gong(392, t + 0.2, 1.4, 0.12); },
    event: t => { pluck(PENTA[4], t, 1.2, 0.25, sfxGain); pluck(PENTA[2], t + 0.18, 1.2, 0.2, sfxGain); },
    break_ok: t => { gong(110, t, 3.2, 0.4); [0, 1, 2, 3, 4].forEach((k, i) => pluck(PENTA[k] * 2, t + 0.3 + i * 0.08, 1.2, 0.18, sfxGain)); },
    break_fail: t => { gong(73, t, 1.8, 0.35); noise(t, 0.4, 0.25, 400); },
    thunder: t => { noise(t, 1.1, 0.6, 900); noise(t + 0.05, 0.25, 0.5, 4000); },
    glitch: t => { for (let i = 0; i < 6; i++) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 200 + Math.random() * 2000; g.gain.value = 0.06; o.connect(g); g.connect(sfxGain); o.start(t + i * 0.04); o.stop(t + i * 0.04 + 0.03); } },
    slash: t => noise(t, 0.18, 0.4, 6000),
    env: t => { [0, 1, 2, 3, 4].forEach((k, i) => pluck(PENTA[k] * 2, t + i * 0.07, 0.9, 0.18, sfxGain)); gong(262, t + 0.38, 2.2, 0.22); [4, 2, 4].forEach((k, i) => pluck(PENTA[k] * 4, t + 0.5 + i * 0.12, 1.3, 0.12, sfxGain)); },   // 작업 환경 업그레이드(템포 2차)
    big: t => { gong(196, t, 2.4, 0.3); [0, 2, 4, 2, 4].forEach((k, i) => pluck(PENTA[k] * (i < 3 ? 2 : 4), t + 0.12 + i * 0.09, 1.1, 0.2, sfxGain)); },   // 개발 도구 「큰 순간」
  };

  S.play = name => {
    if (!ctx || !S.settings().sound) return;
    const t = ctx.currentTime + 0.01;
    if (files[name]) { const n = ctx.createBufferSource(); n.buffer = files[name]; n.connect(sfxGain); n.start(t); return; }
    if (SYN[name]) SYN[name](t);
  };

  // 배경음: assets/sfx/bgm.mp3가 있으면 반복 재생, 없으면 5음 음계 생성 음악
  S.startBgm = () => {
    fetch('assets/sfx/bgm.mp3').then(r => (r.ok ? r.arrayBuffer() : null)).then(b => b && ctx.decodeAudioData(b)).then(buf => {
      if (buf) { const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true; n.connect(bgmGain); n.start(); return; }
      gen();
    }).catch(gen);
  };
  let genOn = false;
  const gen = () => {
    if (genOn) return; genOn = true;
    let i = 0;
    const step = () => {
      if (ctx && S.settings().bgm && S.settings().sound) {
        const t = ctx.currentTime + 0.05, k = Math.floor(Math.random() * 5), oct = Math.random() < 0.3 ? 0.5 : 1;
        pluck(PENTA[k] * oct, t, 2.6, 0.12, bgmGain);
        if (i % 4 === 0) pluck(PENTA[(k + 2) % 5] * 0.5, t + 0.4, 3.2, 0.08, bgmGain);
        i++;
      }
      setTimeout(step, 900 + Math.random() * 1500);
    };
    step();
  };
})();
