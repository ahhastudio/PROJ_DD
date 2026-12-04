'use strict';
// 소리: 전부 WebAudio로 합성한다(파일 · 네트워크 없음, file://에서 동작). 브라우저 정책상 첫 클릭 뒤에 소리가 난다.
// 성격: 요즘 개발 도구(빌드 · 배포 · 패치) + 귀여운 모바일 게임. 짧고 또렷한 UI 소리, 동전 「딩」, 반짝임, 글리치 지직, 팡파르.
// 배경음(BGM): 아주 작게 깔리는 로파이 반복 — 부드러운 건반 · 패드 화음 + 가벼운 비트. 설정 bgm을 따른다.
// 공개 API(바꾸지 않음): S.play(name) · S.NAMES · S.apply() · S.startBgm() · S.stopBgm() · S.settings()
//   + S.context() / S.ensure(): 같은 AudioContext를 G.Keys(타건음)가 나눠 쓴다.
G.Sfx = G.Sfx || {};
(() => {
  const S = G.Sfx;
  let ctx = null, master = null, bgmGain = null, sfxGain = null, limiter = null, noiseBuf = null;
  const NAMES = ['click', 'buy', 'coin', 'minor', 'unlock', 'ach', 'event', 'build', 'deploy', 'break_ok', 'break_fail', 'thunder', 'glitch', 'slash', 'env', 'big'];
  S.NAMES = NAMES;
  S.settings = () => (G.world && G.world.settings) || { sound: true, bgm: true, volume: 0.6 };
  const BGM_LEVEL = 0.16;   // 배경음은 아주 작게

  const init = () => {
    if (ctx) return;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return;
    ctx = new AC();
    // 하나의 주 음량 → 리미터(압축기) → 출력
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6; limiter.knee.value = 3; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.15;
    limiter.connect(ctx.destination);
    master = ctx.createGain(); master.connect(limiter);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.8; sfxGain.connect(master);
    bgmGain = ctx.createGain(); bgmGain.gain.value = 0; bgmGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    S.apply();
    S.startBgm();
  };
  S.context = () => ctx;
  S.ensure = () => { init(); if (ctx && ctx.state === 'suspended') ctx.resume(); return ctx; };
  // 첫 사용자 동작에서 소리를 켠다
  if (typeof addEventListener === 'function') {
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => S.ensure(), { capture: true });
  }

  S.apply = () => {
    if (!ctx) return;
    const st = S.settings();
    master.gain.value = st.sound ? st.volume : 0;
    bgmGain.gain.value = st.bgm ? BGM_LEVEL : 0;
  };

  // ── 합성 재료 ──
  // 톤 하나: 짧은 공격 + 지수 감쇠. f1이 있으면 그 음높이로 미끄러진다
  const tone = (out, type, f0, t, dur, vol, f1, att) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const a = att || 0.004;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  };
  // 종(벨): 사인 + 살짝 어긋난 배음 → 맑은 「딩」
  const bell = (out, f, t, dur, vol) => {
    tone(out, 'sine', f, t, dur, vol);
    tone(out, 'sine', f * 2.01, t, dur * 0.5, vol * 0.35);
    tone(out, 'triangle', f * 3.0, t, dur * 0.18, vol * 0.12);
  };
  // 걸러낸 잡음: type = lowpass | highpass | bandpass, f1이 있으면 필터가 쓸려 간다
  const noise = (out, t, dur, vol, type, f0, f1, q) => {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noiseBuf; f.type = type; f.Q.value = q || 0.8;
    f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.02);
    n.onended = () => { n.disconnect(); f.disconnect(); g.disconnect(); };
  };
  // 부드러운 화음(톱니 → 저역 통과): 팡파르 · 패드
  const pad = (out, freqs, t, dur, vol, cut) => {
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = cut || 1800; f.Q.value = 0.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.08, dur * 0.25)); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f.connect(g); g.connect(out);
    const os = freqs.map((fr, i) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = (i % 2 ? 6 : -6); o.connect(f); o.start(t); o.stop(t + dur + 0.02); return o; });
    os[0].onended = () => { os.forEach(o => o.disconnect()); f.disconnect(); g.disconnect(); };
  };
  const N = m => 440 * Math.pow(2, (m - 69) / 12);   // MIDI 번호 → Hz

  // ── 효과음 ──
  const SYN = {
    // 또렷한 UI 클릭: 아주 짧은 톡
    click: (t, o) => { tone(o, 'sine', 1900, t, 0.035, 0.22, 1300, 0.001); noise(o, t, 0.012, 0.08, 'highpass', 5000); },
    // 구매 확인: 위로 두 음 「삐릭」
    buy: (t, o) => { tone(o, 'triangle', N(84), t, 0.09, 0.22); tone(o, 'triangle', N(91), t + 0.07, 0.16, 0.2); tone(o, 'sine', N(103), t + 0.07, 0.1, 0.06); },
    // 동전 「딩」: 높은 두 음 벨
    coin: (t, o) => { bell(o, N(95), t, 0.09, 0.16); bell(o, N(100), t + 0.06, 0.32, 0.18); },
    // 작은 진행: 「뽁」 하고 올라가는 거품
    minor: (t, o) => { tone(o, 'sine', 420, t, 0.09, 0.26, 980, 0.002); bell(o, N(93), t + 0.05, 0.14, 0.07); },
    // 열림: 반짝이는 아르페지오 + 고음 잡음 반짝
    unlock: (t, o) => { [84, 88, 91, 96, 100].forEach((m, i) => bell(o, N(m), t + i * 0.055, 0.32, 0.13)); noise(o, t + 0.1, 0.35, 0.035, 'highpass', 7000); },
    // 업적 팡파르: 빠른 아르페지오 → 큰 화음
    ach: (t, o) => {
      [72, 76, 79].forEach((m, i) => tone(o, 'square', N(m), t + i * 0.08, 0.1, 0.06));
      pad(o, [N(72), N(76), N(79), N(84)], t + 0.24, 0.9, 0.09, 2400);
      [96, 100, 103].forEach((m, i) => bell(o, N(m), t + 0.24 + i * 0.07, 0.5, 0.08));
    },
    // 알림: 메시지 도착 「띵-동」
    event: (t, o) => { bell(o, N(91), t, 0.3, 0.16); bell(o, N(86), t + 0.13, 0.45, 0.14); },
    // 빌드 성공 차임: 올라가는 장3화음 네 음 + 아래 받침
    build: (t, o) => { [72, 76, 79, 84].forEach((m, i) => bell(o, N(m), t + i * 0.075, 0.55, 0.14)); pad(o, [N(60), N(67)], t + 0.2, 0.7, 0.05, 900); },
    // 배포 「슈욱」: 쓸려 올라갔다 내려오는 잡음
    deploy: (t, o) => { noise(o, t, 0.45, 0.2, 'bandpass', 400, 5000, 1.4); noise(o, t + 0.3, 0.3, 0.08, 'bandpass', 5000, 1500, 1.2); tone(o, 'sine', 300, t, 0.4, 0.05, 1200); },
    break_ok: (t, o) => SYN.build(t, o),
    // 빌드 실패: 내려가는 「부부」 + 지직
    break_fail: (t, o) => { tone(o, 'square', 330, t, 0.14, 0.07, 300); tone(o, 'square', 220, t + 0.15, 0.22, 0.07, 190); SYN.glitch(t + 0.02, o, 0.6); },
    // (옛 천둥 자리) 큰 고장: 무거운 지직 + 아래로 떨어지는 톱니
    thunder: (t, o) => { SYN.glitch(t, o, 1.2); tone(o, 'sawtooth', 600, t, 0.5, 0.08, 60); noise(o, t, 0.4, 0.12, 'lowpass', 2000, 200); },
    // 글리치 지직(패치 · 고장): 무작위 사각파 조각
    glitch: (t, o, k) => {
      const m = k || 1;
      for (let i = 0; i < 7; i++) {
        const at = t + i * 0.028 + Math.random() * 0.01, f = 150 + Math.random() * 2400;
        tone(o, 'square', f, at, 0.022, 0.05 * m, f * (0.5 + Math.random()), 0.001);
      }
      noise(o, t, 0.12, 0.08 * m, 'bandpass', 3000, 800, 3);
    },
    // 짧은 「휙」
    slash: (t, o) => noise(o, t, 0.16, 0.16, 'bandpass', 1200, 6000, 1.5),
    // 작업 환경 업그레이드: 배포 슈욱 + 빌드 차임
    env: (t, o) => { SYN.deploy(t, o); SYN.build(t + 0.35, o); bell(o, N(103), t + 0.75, 0.6, 0.06); },
    // 개발 도구 「큰 순간」: 슈욱 + 작은 팡파르
    big: (t, o) => { SYN.slash(t, o); SYN.ach(t + 0.12, o); },
  };
  S._syn = SYN;

  S.play = name => {
    if (!ctx || !S.settings().sound) return;
    if (SYN[name]) SYN[name](ctx.currentTime + 0.01, sfxGain);
  };

  // ── 배경음: 로파이 반복(76 BPM, 4화음 순환) ──
  // Gm9 → C13 → Fmaj9 → Dm9 (부드러운 ii–V–I–vi). 한 마디 = 한 화음.
  const CHORDS = [[55, 58, 62, 65, 69], [48, 58, 64, 67, 69], [53, 57, 60, 64, 67], [50, 57, 60, 64, 65]];
  const BPM = 76, BEAT = 60 / BPM;
  let bgmTimer = null, nextBeat = 0, beatN = 0;
  const keysChord = (out, notes, t) => {   // 둥근 전자 건반: 사인 + 살짝 삼각
    notes.slice(1).forEach((m, i) => { tone(out, 'sine', N(m), t + i * 0.018, BEAT * 3.6, 0.05, 0, 0.01); tone(out, 'triangle', N(m) * 2, t + i * 0.018, BEAT * 1.2, 0.008); });
  };
  const beat = (out, t, n) => {
    const step = n % 8;   // 8분음표 단위
    if (step === 0 || step === 5) tone(out, 'sine', 110, t, 0.22, 0.32, 45, 0.002);                 // 킥
    if (step === 2 || step === 6) noise(out, t, 0.14, 0.09, 'bandpass', 1800, 1200, 0.9);           // 부드러운 스네어(림)
    noise(out, t + (n % 2 ? BEAT * 0.08 : 0), 0.035, n % 2 ? 0.025 : 0.04, 'highpass', 7000);      // 하이햇(살짝 스윙)
  };
  const schedule = () => {
    const st = S.settings();
    if (!ctx || !st.bgm || !st.sound) { if (ctx) nextBeat = ctx.currentTime + 0.1; return; }
    while (nextBeat < ctx.currentTime + 0.3) {
      const n = beatN++, t = nextBeat;
      if (n % 8 === 0) {
        const ch = CHORDS[(n / 8) % CHORDS.length];
        keysChord(bgmGain, ch, t);
        pad(bgmGain, [N(ch[0]), N(ch[0] + 12)], t, BEAT * 4.1, 0.035, 500);   // 아래 받침 패드
      }
      if (n >= 16) beat(bgmGain, t, n);   // 두 마디는 건반만, 그다음 비트
      if (Math.random() < 0.08) noise(bgmGain, t + Math.random() * BEAT, 0.008, 0.03, 'highpass', 3000);   // 레코드 지글
      nextBeat += BEAT / 2;
    }
  };
  S.startBgm = () => {
    if (!ctx || bgmTimer) return;
    nextBeat = ctx.currentTime + 0.2; beatN = 0;
    bgmTimer = setInterval(schedule, 100);
  };
  S.stopBgm = () => { if (bgmTimer) clearInterval(bgmTimer); bgmTimer = null; };
})();
