'use strict';
// 몬스터 그림 — 기본형 9종(점액 · 고블린 · 늑대 · 박쥐 · 거미 · 해골 · 버섯 · 골렘 · 임프) + 장 보스 20종.
// 보스는 기본형에 크기 · 색 · 덧부품(왕관 · 뿔 · 갑옷 · 모자 …)을 바꾼 것이다. 부위별 인형이라 자세는
// 늘이기 · 기울이기 · 부위 회전(팔 · 턱 · 날개 · 다리)으로 만든다. 자세: idle(대기) · attack(공격) · hit(맞기) · dead(쓰러짐).
// 좌표: 가로 100 × 세로 100 단위, 발 = (50, 94). 왼쪽(우리 편 쪽)을 본다 — 오른쪽을 보게 하려면 그릴 때 뒤집는다.
//   G.FanArt.monster(kind, pose, t, size) -> canvas (한 변 = size × 보스 크기, 발은 아래 가운데). 캐시한다.
G.FanArt = G.FanArt || {};
(() => {
  const A = G.FanArt, D = A.draw;
  const { part, fill, line, poly, ell, circ, rrect, tube, rot, add } = D;
  const OL = D.OL;

  // ── 기본 색 (부위 이름 → 색) ──
  const PAL = {
    slime:    { body: '#6fcf5a', dark: '#3f9a3a', hi: '#d4f7b8', eye: '#ffffff' },
    goblin:   { skin: '#8bc34a', dark: '#5f8f2a', cloth: '#9a6a40', cloth2: '#6e4a2c', metal: '#c4ccd4', wood: '#a8743e', eye: '#ffe04a' },
    wolf:     { fur: '#8c8c9a', dark: '#5e5e6c', belly: '#dcd8cf', nose: '#2c2630', eye: '#ffd23a' },
    bat:      { body: '#6a4a8a', dark: '#432c5c', mem: '#9a6ab8', ear: '#e8a0c0', eye: '#ffe04a' },
    spider:   { body: '#4e3c60', dark: '#2e2440', mark: '#e0503e', leg: '#3c2e4c', eye: '#ff5a4a' },
    skeleton: { bone: '#efe8d6', dark: '#b8ae94', eye: '#ff5040', metal: '#a8aeb8', cloth: '#5a4a6a' },
    shroom:   { cap: '#d8463a', capd: '#a32e28', spot: '#fff2e0', stem: '#f2e2c4', stemd: '#d4bf98', eye: '#2a1e22' },
    golem:    { stone: '#9e9a8e', dark: '#6e6a60', moss: '#6aa04a', eye: '#6ae0ff', crack: '#57534a' },
    imp:      { skin: '#d8503a', dark: '#9a2c24', horn: '#f2e2c4', wing: '#7a2a40', eye: '#ffd23a', metal: '#3c3440' },
  };

  // ── 몬스터 정의: 기본형 · 크기 · 색 바꿈 · 덧부품 ──
  const MON_DEF = {
    slime: { base: 'slime' }, goblin: { base: 'goblin' }, wolf: { base: 'wolf' }, bat: { base: 'bat' }, spider: { base: 'spider' },
    skeleton: { base: 'skeleton' }, shroom: { base: 'shroom' }, golem: { base: 'golem' }, imp: { base: 'imp' },
    // 장 보스 (장 순서)
    jelly_king:     { base: 'slime',    scale: 1.5,  pal: { body: '#5aa8e8', dark: '#2f6ab0', hi: '#d0ecff' }, x: ['crown', 'cape'] },
    chief_tuktuk:   { base: 'goblin',   scale: 1.35, pal: { skin: '#7cb342', cloth: '#b04a30', cloth2: '#7a2c20' }, x: ['feathers', 'warpaint', 'bigclub', 'necklace'] },
    silvermane:     { base: 'wolf',     scale: 1.45, pal: { fur: '#c8ccd8', dark: '#8a90a4', belly: '#f2f2f6', eye: '#7ad0ff' }, x: ['mane', 'scar'] },
    baron_flutter:  { base: 'bat',      scale: 1.4,  pal: { body: '#5a3a6a', mem: '#8a3a5a' }, x: ['tophat', 'monocle', 'cape'] },
    queen_spindle:  { base: 'spider',   scale: 1.45, pal: { body: '#2e2a38', dark: '#1a1822', mark: '#e8304a' }, x: ['crown', 'hourglass'] },
    captain_rattle: { base: 'skeleton', scale: 1.35, pal: { cloth: '#2e3e6a' }, x: ['piratehat', 'eyepatch', 'coat', 'cutlass'] },
    elder_morel:    { base: 'shroom',   scale: 1.4,  pal: { cap: '#9a6a42', capd: '#6a4428', spot: '#c89a6a' }, x: ['morel', 'beard', 'cane'] },
    rust_colossus:  { base: 'golem',    scale: 1.55, pal: { stone: '#b8673a', dark: '#7e3f22', moss: '#6a8a8a', eye: '#ffb030', crack: '#5a2e18' }, x: ['rivets', 'chimney'] },
    prince_snicker: { base: 'imp',      scale: 1.3,  pal: { skin: '#e06a3a', wing: '#6a2a70' }, x: ['crownSmall', 'cape'] },
    mudflat_horror: { base: 'slime',    scale: 1.6,  pal: { body: '#8a6a48', dark: '#5a4028', hi: '#c8a882', eye: '#fff4c8' }, x: ['manyeyes', 'tentacles', 'shells'] },
    clock_warden:   { base: 'golem',    scale: 1.5,  pal: { stone: '#c8a24a', dark: '#8a6a24', moss: '#c8a24a', eye: '#7af0d0', crack: '#6a4e1a' }, x: ['clockface', 'gearhead'] },
    sand_wyrm:      { base: 'spider',   scale: 1.5,  pal: { body: '#d8b06a', dark: '#a07a3a', leg: '#b88a4a', mark: '#8a5a2a', eye: '#2a1e22' }, x: ['mandibles', 'segments', 'hornback'] },
    frost_hulk:     { base: 'golem',    scale: 1.6,  pal: { stone: '#b8d8f0', dark: '#7aa0c8', moss: '#ffffff', eye: '#3a7aff', crack: '#5a80aa' }, x: ['icicles', 'snowcap'] },
    tinker_king:    { base: 'goblin',   scale: 1.35, pal: { skin: '#9ccc65', cloth: '#5a6a7a', cloth2: '#3a4652' }, x: ['goggles', 'gearcrown', 'wrench', 'armor'] },
    nighthowl:      { base: 'wolf',     scale: 1.5,  pal: { fur: '#3a3a5a', dark: '#22223a', belly: '#6a6a8a', eye: '#ffe84a' }, x: ['spikes', 'moon'] },
    spore_mother:   { base: 'shroom',   scale: 1.5,  pal: { cap: '#c05ac8', capd: '#86308e', spot: '#ffe0fa', stem: '#f4e4f0', stemd: '#d4b8cc' }, x: ['spores', 'kids'] },
    bone_organist:  { base: 'skeleton', scale: 1.4,  pal: { bone: '#e8e0f0', dark: '#a89ab8', eye: '#a07aff', cloth: '#2a2030' }, x: ['tailcoat', 'pipes'] },
    imp_banker:     { base: 'imp',      scale: 1.3,  pal: { skin: '#6aa860', dark: '#3e6a38', wing: '#2e4a38' }, x: ['tophat', 'monocle', 'coinbag'] },
    stormwing:      { base: 'bat',      scale: 1.55, pal: { body: '#3e5a8a', dark: '#24365a', mem: '#6a9ad8', eye: '#ffffff' }, x: ['bigwings', 'lightning'] },
    idle_tyrant:    { base: 'imp',      scale: 1.7,  pal: { skin: '#8a3ab0', dark: '#5a2078', wing: '#2a1438', horn: '#ffd24a', eye: '#ff4a6a' }, x: ['bigcrown', 'cape', 'bighorns', 'scepter'] },
  };
  // 거대 마수 사냥 4종(주간 돌림) — 장 보스와 다른 색 · 덧부품, 크기 1.6
  Object.assign(MON_DEF, {
    moss_titan:   { base: 'golem',  scale: 1.6, pal: { stone: '#7e8a6a', dark: '#4e5a42', moss: '#5ab04a', eye: '#d8ff6a', crack: '#3a4430' }, x: ['mossback', 'vines'] },
    dusk_moth:    { base: 'bat',    scale: 1.6, pal: { body: '#b89a78', dark: '#6a4e3a', mem: '#e8c8a0', ear: '#f4e0c8', eye: '#ff7a3a' }, x: ['bigwings', 'moonmark'] },
    brood_matron: { base: 'spider', scale: 1.6, pal: { body: '#6a7a3a', dark: '#3a4420', leg: '#4a5a2a', mark: '#f0d84a', eye: '#ffe84a' }, x: ['eggsac', 'crown'] },
    cinder_lord:  { base: 'imp',    scale: 1.6, pal: { skin: '#3a3036', dark: '#1e181c', wing: '#6a1a10', horn: '#ff9a3a', eye: '#ffe04a' }, x: ['flames', 'bighorns'] },
  });
  A.MON_DEF = MON_DEF;
  A.MONSTERS = Object.keys(MON_DEF);

  // ── 자세 → 부위 값 ──
  // dx · dy 몸 옮김, r 기울기(− 앞으로 = 왼쪽), sx · sy 늘이기, arm 팔 휘두름, jaw 입 벌림, wing 날개 각, leg 걸음, eyes 눈 모양
  function poseOf(pose, t) {
    const ph = (t || 0) * Math.PI * 2 / 1.4, s = Math.sin(ph);
    if (pose === 'attack') return { dx: -9, dy: 0, r: -0.14, sx: 1.07, sy: 0.95, arm: -1.25, jaw: 0.7, wing: 0.9, leg: 1, eyes: 'mad', flash: 0, fade: 0 };
    if (pose === 'hit') return { dx: 6, dy: 0, r: 0.16, sx: 0.92, sy: 1.05, arm: 0.6, jaw: 0.35, wing: -0.4, leg: -0.6, eyes: 'hurt', flash: 0.5, fade: 0 };
    if (pose === 'dead') return { dx: 0, dy: 0, r: 0, sx: 1, sy: 1, arm: 0.9, jaw: 0.25, wing: -0.9, leg: 0, eyes: 'x', flash: 0, fade: 0.38, dead: 1 };
    return { dx: 0, dy: -Math.max(0, s) * 1.6, r: 0, sx: 1 - s * 0.025, sy: 1 + s * 0.035, arm: s * 0.12, jaw: 0, wing: s, leg: 0, eyes: 'open', flash: 0, fade: 0, ph };
  }

  // ── 공용 부위 ──
  // 눈: 왼쪽을 보므로 눈동자는 왼쪽으로
  function eye(x, y, r, P, col, opt) {
    const st = P.eyes;
    if (st === 'x') { line([[x - r, y - r], [x + r, y + r]], 1.1); line([[x + r, y - r], [x - r, y + r]], 1.1); return; }
    if (st === 'hurt') { const k = (opt && opt.right) ? -1 : 1; line([[x - r * k, y - r * .8], [x + r * .7 * k, y], [x - r * k, y + r * .8]], 1.1); return; }
    if (opt && opt.glow) { part(circ(x, y, r), col); fill(circ(x - r * .3, y - r * .3, r * .35), '#ffffff'); return; }
    part(ell(x, y, r, r * 1.15), col || '#ffffff');
    fill(ell(x - r * .35, y + r * .1, r * .55, r * .7), OL);
    fill(circ(x - r * .5, y - r * .25, r * .22), '#ffffff');
    if (st === 'mad') line([[x - r * 1.2, y - r * 1.5], [x + r * 1.1, y - r * .9]], 1.2);
  }
  const crown = (cx, top, w, col, gem) => {
    const h = w * .62;
    part(poly([[cx - w / 2, top + h], [cx - w / 2, top + h * .2], [cx - w / 4, top + h * .55], [cx, top], [cx + w / 4, top + h * .55], [cx + w / 2, top + h * .2], [cx + w / 2, top + h]]), col || '#ffd24a');
    part(circ(cx, top + h * .7, w * .09), gem || '#e8304a');
  };
  const tophat = (cx, top, w, band) => {
    part(rrect(cx - w * .7, top + w * .95, w * 1.4, w * .22, w * .1), '#2a2430');
    part(rrect(cx - w / 2, top, w, w, w * .08), '#2a2430');
    fill(D.rrect(cx - w / 2 + .5, top + w * .62, w - 1, w * .2, 1), band || '#c0303a');
  };
  const monocle = (x, y, r) => { X().beginPath(); X().arc(x, y, r, 0, Math.PI * 2); X().strokeStyle = '#ffd24a'; X().lineWidth = D.lw() * .9; X().stroke(); line([[x + r * .7, y + r * .7], [x + r * 1.4, y + r * 3]], .5, '#ffd24a'); };
  const X = () => D.ctx();
  const cape = (x0, y0, x1, y1, col) => part(poly([[x0, y0], [x1, y0], [x1 + 8, y1], [x0 - 2, y1]]), col);

  // ── 기본형 ──
  const BODY = {};

  BODY.slime = (P, C, S) => {
    const h = 44, w = 58, b = 94, cx = 50;
    if (S.has('tentacles')) for (let i = 0; i < 3; i++) { const bx = 64 + i * 7, wv = Math.sin((P.ph || 0) + i) * 3; part(tube([[bx, b - 6], [bx + 6 + wv, b - 18], [bx + 12, b - 26 - i * 3]], [4, 3, 1.8]), C.dark); }
    if (S.has('cape')) part(poly([[cx + 6, b - h + 12], [cx + 30, b - h + 16], [cx + 36, b], [cx + 14, b]]), '#b0303a');
    part(() => {
      X().moveTo(cx - w / 2, b);
      X().bezierCurveTo(cx - w / 2 - 4, b - h * .55, cx - w * .28, b - h, cx, b - h);
      X().bezierCurveTo(cx + w * .28, b - h, cx + w / 2 + 4, b - h * .55, cx + w / 2, b);
      X().quadraticCurveTo(cx, b + 2.5, cx - w / 2, b);
    }, C.body);
    // 아래 그늘 · 반짝임
    fill(() => { X().moveTo(cx - w / 2 + 2, b - 1); X().quadraticCurveTo(cx, b - 10, cx + w / 2 - 2, b - 1); X().quadraticCurveTo(cx, b + 1.5, cx - w / 2 + 2, b - 1); }, C.dark);
    fill(ell(cx - 12, b - h + 11, 7, 4.5, -0.5), C.hi);
    fill(circ(cx - 3, b - h + 7, 2), C.hi);
    if (S.has('shells')) { part(ell(cx + 16, b - 12, 4, 3), '#efe3c4'); part(ell(cx - 18, b - 8, 3, 2.4), '#f0a0a0'); }
    // 얼굴
    if (S.has('manyeyes')) {
      eye(cx - 12, b - 24, 4.2, P, C.eye); eye(cx + 2, b - 28, 5, P, C.eye); eye(cx + 14, b - 20, 3.4, P, C.eye); eye(cx - 2, b - 15, 3, P, C.eye);
    } else { eye(cx - 12, b - 24, 4.4, P, C.eye); eye(cx + 3, b - 24, 4.4, P, C.eye, { right: 1 }); }
    if (P.jaw > .3) part(ell(cx - 5, b - 13, 5, 3.4 * P.jaw + 1), '#5a1e28');
    else line([[cx - 9, b - 14], [cx - 5, b - 12], [cx - 1, b - 14]], .9);
    if (S.has('crown')) crown(cx - 2, b - h - 16, 22);
  };

  BODY.goblin = (P, C, S) => {
    const b = 94, sh = [56, 64];
    const lg = P.leg * 3;
    // 뒷다리 · 뒷팔
    part(tube([[54, 78], [56 - lg, 92]], [4.2, 3.6]), C.dark);
    part(ell(55 - lg, 93, 5.5, 2.6), C.cloth2);
    part(tube([sh, [64, 72]], [3.4, 3]), C.dark);
    // 몸통 (윗옷)
    part(rrect(40, 60, 26, 22, 8), C.cloth);
    if (S.has('armor')) { part(rrect(41, 61, 24, 13, 6), '#a8b0b8'); fill(circ(47, 66, 1.2), OL); fill(circ(59, 66, 1.2), OL); }
    fill(rrect(41, 74, 24, 4, 2), C.cloth2); // 허리띠
    part(rrect(50, 73.5, 5, 5, 1), '#d8b04a');
    if (S.has('necklace')) for (let i = 0; i < 4; i++) part(poly([[44 + i * 5, 62], [46 + i * 5, 62], [45 + i * 5, 67]]), '#f2e8d0');
    // 앞다리
    part(tube([[46, 78], [44 + lg, 92]], [4.4, 3.8]), C.skin);
    part(ell(43 + lg, 93, 6, 2.8), C.cloth2);
    // 머리
    const hx = 50, hy = 44;
    part(poly([[hx + 12, hy - 2], [hx + 30, hy - 10], [hx + 16, hy + 5]]), C.dark); // 뒤 귀
    if (S.has('feathers')) for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.32; const p0 = [hx + 2, hy - 14], tip = add(p0, [Math.sin(a) * 20, -Math.cos(a) * 20]); part(tube([p0, tip], [3, 1.5]), ['#e8403a', '#ffd24a', '#3aa0e0', '#ffd24a', '#e8403a'][i]); }
    part(ell(hx, hy, 18, 15.5), C.skin);
    part(poly([[hx - 12, hy - 4], [hx - 32, hy - 12], [hx - 15, hy + 4]]), C.skin); // 앞 귀
    fill(poly([[hx - 15, hy - 3], [hx - 27, hy - 9], [hx - 16, hy + 1]]), C.dark);
    if (S.has('warpaint')) { fill(rrect(hx - 14, hy - 2, 22, 3, 1.5), '#e8403a'); }
    eye(hx - 8, hy - 2, 3.6, P, C.eye); eye(hx + 3, hy - 2, 3.2, P, C.eye, { right: 1 });
    part(poly([[hx - 11, hy + 2], [hx - 22, hy + 8], [hx - 9, hy + 8]]), C.skin); // 코
    if (P.jaw > .3) { part(ell(hx - 4, hy + 10, 5, 2 + 3 * P.jaw), '#5a1e28'); }
    else { line([[hx - 9, hy + 10], [hx + 2, hy + 10]], .9); part(poly([[hx - 6, hy + 10], [hx - 4.5, hy + 13], [hx - 3, hy + 10]]), '#ffffff'); }
    if (S.has('goggles')) { part(rrect(hx - 14, hy - 14, 26, 5, 2), '#5a4030'); part(circ(hx - 7, hy - 12, 4.5), '#8ad8f0'); part(circ(hx + 4, hy - 12, 4.5), '#8ad8f0'); }
    if (S.has('gearcrown')) { const gx = hx - 2, gy = hy - 20; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; part(rrect(gx + Math.cos(a) * 7 - 2, gy + Math.sin(a) * 7 - 2, 4, 4, 1), '#d8a83a'); } part(circ(gx, gy, 7), '#d8a83a'); fill(circ(gx, gy, 2.5), OL); }
    // 앞팔 + 무기 (어깨를 축으로 돈다)
    const arm = -0.5 + P.arm, hand = add([40, 64], [Math.sin(arm) * -12, Math.cos(arm) * 12]);
    const wa = arm + 0.9; // 무기 방향
    const len = S.has('bigclub') ? 28 : S.has('wrench') ? 22 : 18;
    const tip = add(hand, [-Math.sin(wa) * len, -Math.cos(wa) * len]);
    if (S.has('wrench')) {
      part(tube([hand, tip], [2.2, 2.2]), '#a8b0b8');
      part(circ(tip[0], tip[1], 5.5), '#a8b0b8'); fill(circ(tip[0] - 2, tip[1] - 2, 2.6), C.cloth);
    } else if (S.has('bigclub')) {
      part(tube([hand, tip], [2.6, 7.5]), C.wood);
      for (let i = 0; i < 3; i++) { const p = add(hand, [-Math.sin(wa) * (16 + i * 5), -Math.cos(wa) * (16 + i * 5)]); part(poly([add(p, [-5, 0]), add(p, [-9, -2]), add(p, [-5, -3])]), '#e8e0d0'); }
    } else {
      part(tube([hand, tip], [2.2, 5]), C.wood);
    }
    part(tube([[44, 63], hand], [3.4, 3.2]), C.skin);
    part(circ(hand[0], hand[1], 3.6), C.skin);
  };

  BODY.wolf = (P, C, S) => {
    const b = 94, lg = P.leg * 4, by = 66 + (P.dead ? 0 : 0);
    // 꼬리
    const tw = Math.sin((P.ph || 0) * 1.5) * 3;
    part(tube([[74, by - 4], [84, by - 12 + tw], [90, by - 22 + tw]], [5.5, 5, 3]), C.fur);
    // 뒷다리 둘 (그늘)
    part(tube([[70, by + 4], [74 + lg, by + 16], [72 + lg, b - 1]], [6, 4, 3]), C.dark);
    part(tube([[38, by + 4], [36 - lg, by + 16], [37 - lg, b - 1]], [5, 3.6, 3]), C.dark);
    // 몸통
    if (S.has('spikes')) for (let i = 0; i < 5; i++) part(poly([[46 + i * 6, by - 9], [49 + i * 6, by - 19 + Math.abs(i - 2) * 2], [52 + i * 6, by - 9]]), '#8a7ab8');
    part(ell(56, by, 22, 12.5, -0.05), C.fur);
    fill(ell(52, by + 6, 15, 5, -0.05), C.belly);
    if (S.has('moon')) part(() => { X().arc(60, by - 3, 5, 0, Math.PI * 2); }, '#ffe88a');
    // 앞다리
    part(tube([[66, by + 5], [70 - lg, by + 16], [68 - lg, b - 1]], [6, 4.2, 3.2]), C.fur);
    part(tube([[42, by + 5], [40 + lg, by + 16], [41 + lg, b - 1]], [5.4, 4, 3.2]), C.fur);
    part(ell(66 - lg, b - .5, 4.5, 2.2), C.dark); part(ell(39 + lg, b - .5, 4.5, 2.2), C.dark);
    // 갈기
    if (S.has('mane')) for (let i = 0; i < 7; i++) { const a = -1.9 + i * 0.42, c = [38, by - 6]; part(poly([add(c, [Math.cos(a) * 8, Math.sin(a) * 8]), add(c, [Math.cos(a + .25) * 19, Math.sin(a + .25) * 19]), add(c, [Math.cos(a + .5) * 8, Math.sin(a + .5) * 8])]), C.belly); }
    // 머리 (턱이 돈다)
    const hc = [30, by - 10], jr = P.jaw * 0.5;
    part(poly([[hc[0] + 2, hc[1] - 6], [hc[0] + 4, hc[1] - 20], [hc[0] + 11, hc[1] - 7]]), C.dark); // 뒤 귀
    const J = p => rot(p, [hc[0] + 4, hc[1] + 4], -jr);
    part(poly([J([hc[0] + 2, hc[1] + 3]), J([hc[0] - 16, hc[1] + 5]), J([hc[0] - 15, hc[1] + 9]), J([hc[0] + 3, hc[1] + 9])]), C.dark); // 아래턱
    if (jr > .1) for (let i = 0; i < 3; i++) part(poly([[hc[0] - 13 + i * 4, hc[1] + 2], [hc[0] - 12 + i * 4, hc[1] + 5.5], [hc[0] - 11 + i * 4, hc[1] + 2]]), '#ffffff');
    part(ell(hc[0] + 2, hc[1], 12, 10), C.fur);
    part(poly([[hc[0] - 4, hc[1] - 5], [hc[0] - 20, hc[1] + 0], [hc[0] - 20, hc[1] + 4], [hc[0] - 4, hc[1] + 5]]), C.fur); // 주둥이
    fill(ell(hc[0] - 8, hc[1] + 4, 7, 2), C.belly);
    part(ell(hc[0] - 20, hc[1] + 1, 2.4, 2), C.nose);
    part(poly([[hc[0] - 2, hc[1] - 7], [hc[0] - 1, hc[1] - 22], [hc[0] + 7, hc[1] - 8]]), C.fur); // 앞 귀
    fill(poly([[hc[0], hc[1] - 8], [hc[0] + .5, hc[1] - 17], [hc[0] + 4.5, hc[1] - 8.5]]), C.dark);
    eye(hc[0] - 3, hc[1] - 2, 2.8, P, C.eye);
    if (S.has('scar')) { line([[hc[0] - 6, hc[1] - 8], [hc[0] + 1, hc[1] + 3]], 1.1, '#7a2a2a'); }
  };

  BODY.bat = (P, C, S) => {
    const b = 94, cy = 54 + (P.dead ? 0 : -P.wing * 2), cx = 50;
    if (!P.dead) fill(ell(cx, b - 1, 14, 2.6), 'rgba(0,0,0,0.25)'); // 땅 그림자
    const big = S.has('bigwings') ? 1.15 : 1;
    const wingSide = (dir, col) => {
      const a = (P.dead ? -0.6 : P.wing * 0.55) * dir;
      const sh = [cx + 6 * dir, cy - 2];
      const R = p => rot(p, sh, -a);
      const tipTop = R(add(sh, [30 * big * dir, -18 * big])), tips = [R(add(sh, [36 * big * dir, -2])), R(add(sh, [32 * big * dir, 10 * big])), R(add(sh, [20 * big * dir, 14 * big]))];
      part(() => {
        X().moveTo(sh[0], sh[1] - 4); X().lineTo(tipTop[0], tipTop[1]);
        let prev = tipTop;
        for (const q of tips) { const m = [(prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2]; const c = [m[0] - (m[0] - sh[0]) * .25, m[1] - (m[1] - sh[1]) * .25]; X().quadraticCurveTo(c[0], c[1], q[0], q[1]); prev = q; }
        X().quadraticCurveTo(sh[0] + 6 * dir, sh[1] + 10, sh[0], sh[1] + 5);
      }, col);
      line([sh, tipTop], .7); for (const q of tips) line([add(sh, [3 * dir, -3]), q], .5);
      if (S.has('lightning')) line([add(sh, [10 * dir, -6]), add(sh, [16 * dir, 0]), add(sh, [13 * dir, 2]), add(sh, [22 * dir, 8])], 1.2, '#ffe84a');
    };
    wingSide(1, C.dark);
    if (S.has('cape')) part(poly([[cx - 6, cy - 8], [cx + 10, cy - 8], [cx + 16, cy + 16], [cx - 10, cy + 16]]), '#2a1a30');
    // 발
    part(tube([[cx - 3, cy + 11], [cx - 4, cy + 17]], [1.6, 1.2]), C.dark); part(tube([[cx + 4, cy + 11], [cx + 5, cy + 17]], [1.6, 1.2]), C.dark);
    // 몸 · 귀
    part(poly([[cx - 10, cy - 8], [cx - 13, cy - 22], [cx - 3, cy - 12]]), C.body);
    part(poly([[cx + 3, cy - 12], [cx + 9, cy - 23], [cx + 10, cy - 8]]), C.body);
    fill(poly([[cx - 9.5, cy - 10], [cx - 11, cy - 18], [cx - 5, cy - 12]]), C.ear);
    part(ell(cx, cy, 13, 12.5), C.body);
    fill(ell(cx - 1, cy + 5, 8, 5.5), C.mem);
    eye(cx - 6, cy - 3, 3.4, P, C.eye); eye(cx + 4, cy - 3, 3, P, C.eye, { right: 1 });
    if (P.jaw > .3) { part(ell(cx - 1, cy + 5, 4, 1.5 + 2.5 * P.jaw), '#5a1e28'); }
    else line([[cx - 5, cy + 4], [cx + 3, cy + 4]], .8);
    part(poly([[cx - 4, cy + 4], [cx - 3, cy + 8], [cx - 2, cy + 4]]), '#ffffff'); part(poly([[cx + 1, cy + 4], [cx + 2, cy + 8], [cx + 3, cy + 4]]), '#ffffff');
    if (S.has('monocle')) monocle(cx + 4, cy - 3, 4.2);
    if (S.has('tophat')) tophat(cx - 1, cy - 30, 12);
    if (S.has('moonmark')) { part(circ(cx - 1, cy + 5, 4.6), '#fff2c8'); fill(circ(cx + .6, cy + 4.4, 3.8), C.mem); }
    wingSide(-1, C.mem);
  };

  BODY.spider = (P, C, S) => {
    const b = 94, cy = 74, lg = P.leg;
    // 다리 넷씩: 앞 둘은 앞으로, 뒤 둘은 뒤로 벌린다. 뒤쪽 줄은 어둡게 조금 어긋나게
    const KX = [-17, -8, 9, 19], FX = [-27, -13, 13, 28];
    const legs = (front) => {
      for (let i = 0; i < 4; i++) {
        const o = front ? 0 : 4, bx = 40 + i * 5 + o, k = front ? 1 : 0.85, sw = (i % 2 ? 1 : -1) * lg * 3 + (P.ph ? Math.sin(P.ph + i) * 0.8 : 0);
        const knee = [bx + KX[i] + sw, cy - 18 - (front ? 0 : 2) - (i === 1 || i === 2 ? 3 : 0)], foot = [bx + FX[i] + sw, b - 1];
        part(tube([[bx, cy - 4], knee, foot], [3.6 * k, 2.8 * k, 1.5 * k]), front ? C.leg : C.dark);
      }
    };
    legs(false);
    legs(true);
    if (S.has('segments')) for (let i = 0; i < 3; i++) part(ell(86 + i * 6, cy - 2 - i * 5, 6 - i, 5 - i), C.body);
    // 배 (큰 몸)
    part(ell(64, cy - 8, 22, 17, -0.15), C.body);
    if (S.has('hourglass')) { part(poly([[60, cy - 20], [68, cy - 20], [64, cy - 10], [68, cy + 0], [60, cy + 0], [64, cy - 10]]), C.mark); }
    else fill(ell(66, cy - 14, 9, 4, -0.2), C.mark);
    if (S.has('eggsac')) { for (const [ex, ey, r] of [[78, cy - 4, 5], [84, cy + 2, 4], [74, cy + 3, 3.6]]) { part(ell(ex, ey, r, r * 1.1), '#f4ecc8'); fill(circ(ex - r * .3, ey - r * .3, r * .3), '#ffffff'); } }
    if (S.has('hornback')) for (let i = 0; i < 4; i++) part(poly([[54 + i * 7, cy - 22 + i * 1.5], [58 + i * 7, cy - 34 + i * 2], [61 + i * 7, cy - 21 + i * 1.5]]), '#efe3c4');
    // 머리가슴
    part(ell(38, cy - 2, 13, 11), C.body);
    // 눈 여러 개
    if (P.eyes === 'open' || P.eyes === 'mad') {
      for (const [ex, ey, r] of [[31, cy - 6, 2.6], [37, cy - 7, 2.6], [29, cy - 1, 1.6], [35, cy - 1.5, 1.6], [41, cy - 3, 1.5]]) { part(circ(ex, ey, r), C.eye); fill(circ(ex - r * .3, ey - r * .3, r * .35), '#ffffff'); }
    } else { eye(31, cy - 6, 2.6, P, C.eye); eye(37, cy - 6, 2.4, P, C.eye, { right: 1 }); }
    // 송곳니 · 큰 턱
    const fj = P.jaw * 0.4;
    if (S.has('mandibles')) {
      part(tube([[28, cy + 2], rot([18, cy + 2], [28, cy + 2], -fj), rot([14, cy - 6], [28, cy + 2], -fj)], [3, 2.4, 1.2]), '#efe3c4');
      part(tube([[30, cy + 5], rot([20, cy + 9], [30, cy + 5], fj), rot([14, cy + 4], [30, cy + 5], fj)], [3, 2.4, 1.2]), '#efe3c4');
    } else {
      part(tube([[30, cy + 5], rot([28, cy + 11], [30, cy + 5], fj)], [2, 1]), '#efe3c4');
      part(tube([[35, cy + 6], rot([34, cy + 12], [35, cy + 6], -fj)], [2, 1]), '#efe3c4');
    }
    if (S.has('crown')) crown(40, cy - 26, 16);
  };

  BODY.skeleton = (P, C, S) => {
    const b = 94, lg = P.leg * 3;
    if (S.has('pipes')) for (let i = 0; i < 5; i++) part(rrect(56 + i * 6, 30 - i * 3 + Math.abs(i - 2) * 4, 5, 40 + i * 3 - Math.abs(i - 2) * 4, 2), i % 2 ? '#c8a24a' : '#e0bc5a');
    // 다리 뼈
    part(tube([[55, 76], [57 - lg, 92]], [2.2, 2]), C.dark); part(ell(56 - lg, 93, 5, 2), C.dark);
    // 뒤팔
    part(tube([[58, 60], [64, 72]], [2, 1.8]), C.dark);
    if (S.has('coat') || S.has('tailcoat')) {
      part(poly([[40, 56], [62, 56], [S.has('tailcoat') ? 72 : 66, 86], [52, 80], [38, 84]]), C.cloth);
    }
    // 골반 · 등뼈 · 갈비
    part(rrect(44, 72, 16, 7, 3), C.bone);
    part(rrect(50, 55, 4, 18, 2), C.bone);
    for (let i = 0; i < 3; i++) part(() => { X().moveTo(42, 58 + i * 4.5); X().quadraticCurveTo(52, 54 + i * 4.5, 62, 58 + i * 4.5); X().quadraticCurveTo(52, 61 + i * 4.5, 42, 58 + i * 4.5); }, C.bone);
    if (S.has('coat')) { fill(rrect(44, 56, 4, 24, 1), '#d8b04a'); part(circ(46, 62, 1.2), '#ffd24a'); part(circ(46, 68, 1.2), '#ffd24a'); }
    if (S.has('tailcoat')) { part(poly([[48, 55], [56, 55], [52, 60]]), '#ffffff'); part(poly([[49, 56], [52, 58], [55, 56], [52, 54]]), '#c0303a'); }
    part(tube([[47, 76], [45 + lg, 92]], [2.4, 2.2]), C.bone); part(ell(44 + lg, 93, 5.5, 2.2), C.bone);
    // 해골
    const hx = 50, hy = 40, jr = P.jaw * 0.35;
    const J = p => rot(p, [hx + 8, hy + 8], -jr);
    part(poly([J([hx + 8, hy + 7]), J([hx - 11, hy + 7]), J([hx - 10, hy + 13]), J([hx + 6, hy + 13])]), C.bone);
    for (let i = 0; i < 4; i++) line([J([hx - 8 + i * 4, hy + 7.5]), J([hx - 8 + i * 4, hy + 10])], .6);
    part(ell(hx, hy, 15, 13.5), C.bone);
    fill(ell(hx + 6, hy + 4, 5, 3), C.dark);
    // 눈구멍 (빛나는 눈)
    if (P.eyes === 'x') { eye(hx - 7, hy, 3.4, P, C.eye); eye(hx + 3, hy, 3, P, C.eye); }
    else {
      part(ell(hx - 7, hy, 4.6, 5), '#2a1e26');
      if (!S.has('eyepatch')) part(ell(hx + 3, hy, 4, 4.6), '#2a1e26');
      if (P.eyes !== 'hurt') { fill(circ(hx - 7.5, hy + .5, 2), C.eye); if (!S.has('eyepatch')) fill(circ(hx + 2.5, hy + .5, 1.8), C.eye); }
    }
    part(poly([[hx - 2, hy + 4], [hx - 4, hy + 7.5], [hx, hy + 7.5]]), '#2a1e26');
    if (S.has('eyepatch')) { line([[hx - 14, hy - 8], [hx + 14, hy + 2]], .8); part(ell(hx + 3, hy, 4.4, 4.4), '#2a1e26'); }
    if (S.has('piratehat')) {
      part(() => { X().moveTo(hx - 22, hy - 8); X().quadraticCurveTo(hx, hy - 2, hx + 22, hy - 8); X().quadraticCurveTo(hx + 12, hy - 28, hx, hy - 26); X().quadraticCurveTo(hx - 12, hy - 28, hx - 22, hy - 8); }, '#2a2430');
      fill(rrect(hx - 16, hy - 12, 32, 3, 1.5), '#d8b04a');
      part(circ(hx, hy - 18, 3.4), '#efe8d6'); line([[hx - 3, hy - 14], [hx + 3, hy - 22]], .6); line([[hx + 3, hy - 14], [hx - 3, hy - 22]], .6);
    }
    // 앞팔 + 칼
    const arm = -0.4 + P.arm, sh = [44, 58], hand = add(sh, [Math.sin(arm) * -12, Math.cos(arm) * 12]), wa = arm + 1.0;
    const len = S.has('cutlass') ? 24 : 20, tip = add(hand, [-Math.sin(wa) * len, -Math.cos(wa) * len]);
    if (S.has('pipes')) { /* 오르가니스트: 맨손 (지휘) */ part(tube([hand, add(hand, [-Math.sin(wa) * 12, -Math.cos(wa) * 12])], [.9, .9]), '#2a2430'); }
    else {
      part(S.has('cutlass') ? (() => { X().moveTo(hand[0], hand[1]); X().quadraticCurveTo((hand[0] + tip[0]) / 2 - 6, (hand[1] + tip[1]) / 2 - 2, tip[0], tip[1]); X().quadraticCurveTo((hand[0] + tip[0]) / 2 + 2, (hand[1] + tip[1]) / 2 + 3, hand[0] + 2, hand[1] + 1); }) : tube([hand, tip], [2.4, 1.6]), C.metal);
      part(tube([add(hand, [-Math.cos(wa) * 4, Math.sin(wa) * 4]), add(hand, [Math.cos(wa) * 4, -Math.sin(wa) * 4])], [1.4, 1.4]), '#8a6a3a');
    }
    part(tube([sh, hand], [2.2, 2]), C.bone);
    part(circ(hand[0], hand[1], 2.8), C.bone);
  };

  BODY.shroom = (P, C, S) => {
    const b = 94, lg = P.leg * 2;
    if (S.has('kids')) for (const [kx, kc] of [[80, '#e0a0e8'], [88, '#c05ac8']]) { part(rrect(kx - 3, b - 9, 6, 9, 2), C.stem); part(() => { X().moveTo(kx - 7, b - 8); X().quadraticCurveTo(kx, b - 20, kx + 7, b - 8); X().closePath(); }, kc); }
    // 발
    part(ell(42 + lg, b - 1.5, 6, 3), C.stemd); part(ell(58 - lg, b - 1.5, 6, 3), C.stemd);
    // 줄기 몸
    part(() => { X().moveTo(36, b - 4); X().quadraticCurveTo(34, b - 30, 40, b - 40); X().lineTo(60, b - 40); X().quadraticCurveTo(66, b - 30, 64, b - 4); X().quadraticCurveTo(50, b, 36, b - 4); }, C.stem);
    fill(ell(56, b - 20, 5, 13), C.stemd);
    if (S.has('beard')) part(() => { X().moveTo(36, b - 30); X().quadraticCurveTo(40, b - 8, 48, b - 4); X().quadraticCurveTo(56, b - 8, 60, b - 30); X().quadraticCurveTo(48, b - 22, 36, b - 30); }, '#f4f0e8');
    // 얼굴
    eye(43, b - 30, 3.2, P, C.eye === '#2a1e22' ? '#ffffff' : C.eye); eye(53, b - 30, 3, P, '#ffffff', { right: 1 });
    if (!S.has('beard')) { if (P.jaw > .3) part(ell(47, b - 21, 3.5, 1.5 + 2.5 * P.jaw), '#5a1e28'); else line([[44, b - 22], [47, b - 20], [50, b - 22]], .8); }
    fill(ell(39, b - 25, 2.4, 1.4), 'rgba(230,110,110,0.5)');
    // 팔
    const ar = P.arm;
    part(tube([[38, b - 22], add([38, b - 22], [-8 * Math.cos(ar), 8 * Math.sin(ar) + 4])], [2.6, 2.2]), C.stem);
    if (S.has('cane')) { const h0 = add([38, b - 22], [-8 * Math.cos(ar), 8 * Math.sin(ar) + 4]); part(tube([[h0[0] - 1, h0[1] - 10], [h0[0] - 1, b - 1]], [1.8, 1.8]), '#8a5a2a'); part(() => { X().arc(h0[0] + 3, h0[1] - 10, 4, Math.PI, 0); }, null, { open: 1 }); }
    // 갓 (큰 지붕)
    const top = b - 66 - (P.dead ? 0 : (P.dy || 0) * .4);
    if (S.has('morel')) {
      part(() => { X().moveTo(26, b - 38); X().quadraticCurveTo(28, top - 6, 50, top - 8); X().quadraticCurveTo(72, top - 6, 74, b - 38); X().quadraticCurveTo(50, b - 32, 26, b - 38); }, C.cap);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) fill(ell(34 + c * 10 + (r % 2) * 5, top + 6 + r * 7, 3.2, 2.4), C.capd);
    } else {
      part(() => { X().moveTo(22, b - 40); X().quadraticCurveTo(24, top, 50, top); X().quadraticCurveTo(76, top, 78, b - 40); X().quadraticCurveTo(50, b - 32, 22, b - 40); }, C.cap);
      fill(() => { X().moveTo(24, b - 40); X().quadraticCurveTo(50, b - 33, 76, b - 40); X().quadraticCurveTo(50, b - 37, 24, b - 40); }, C.capd);
      for (const [sx, sy, r] of [[36, top + 10, 4.5], [52, top + 6, 5.5], [66, top + 13, 4], [44, top + 19, 3], [60, top + 21, 2.6]]) part(ell(sx, sy, r, r * .8), C.spot, { k: .6 });
    }
    if (S.has('spores')) for (let i = 0; i < 7; i++) { const a = i * 0.9 + (P.ph || 0) * .3; part(circ(50 + Math.cos(a) * 30, top + 6 + Math.sin(a * 1.3) * 10 - i * 2, 1.8 + (i % 3) * .6), '#f0c0f8', { k: .5 }); }
  };

  BODY.golem = (P, C, S) => {
    const b = 94, lg = P.leg * 3;
    // 뒤팔
    part(rrect(64, 50, 12, 26, 5), C.dark); part(rrect(63, 72, 14, 12, 4), C.dark);
    // 다리
    part(rrect(56 - lg, 78, 12, 16, 3), C.dark); part(rrect(34 + lg, 78, 13, 16, 3), C.stone);
    // 몸통
    if (S.has('chimney')) { part(rrect(58, 22, 8, 22, 1.5), C.dark); fill(circ(62 + Math.sin(P.ph || 0), 16, 4), 'rgba(120,110,110,0.6)'); }
    part(rrect(30, 42, 40, 40, 9), C.stone);
    fill(rrect(32, 70, 36, 10, 6), C.dark);
    line([[40, 48], [44, 56], [41, 62]], .8, C.crack); line([[60, 60], [56, 66]], .8, C.crack);
    if (S.has('rivets')) for (const [rx, ry] of [[35, 47], [65, 47], [35, 76], [65, 76], [50, 47]]) part(circ(rx, ry, 1.8), C.dark, { k: .6 });
    if (S.has('clockface')) {
      part(circ(52, 60, 11), '#f4ecd0'); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line([[52 + Math.cos(a) * 8, 60 + Math.sin(a) * 8], [52 + Math.cos(a) * 9.6, 60 + Math.sin(a) * 9.6]], .5); }
      const a1 = (P.ph || 0) * .2 - 1.6; line([[52, 60], [52 + Math.cos(a1) * 7, 60 + Math.sin(a1) * 7]], .9); line([[52, 60], [55, 55]], 1.1);
    }
    if (!S.has('clockface') && !S.has('icicles')) fill(ell(46, 46, 9, 3.5), C.moss);
    if (S.has('icicles')) for (let i = 0; i < 5; i++) part(poly([[33 + i * 8, 80], [37 + i * 8, 80], [35 + i * 8, 88 - (i % 2) * 3]]), '#e8f6ff', { k: .7 });
    // 머리
    const hy = 30;
    if (S.has('gearhead')) { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + (P.ph || 0) * .2; part(rrect(50 + Math.cos(a) * 9 - 2.5, hy - 6 + Math.sin(a) * 9 - 2.5, 5, 5, 1), C.dark); } }
    part(rrect(38, hy - 8, 24, 20, 6), C.stone);
    if (S.has('mossback')) { for (const [mx, my, r] of [[36, 44, 6], [50, 41, 7], [64, 45, 6], [42, hy - 8, 5], [58, hy - 8, 5]]) part(ell(mx, my, r, r * .55), C.moss, { k: .8 }); }
    if (S.has('vines')) for (const vx of [34, 46, 58, 66]) line([[vx, 50], [vx + 2, 60 + (vx % 3) * 4], [vx - 1, 70 + (vx % 4) * 3]], 1.1, C.moss);
    if (S.has('snowcap')) part(() => { X().moveTo(36, hy - 2); X().quadraticCurveTo(50, hy - 16, 64, hy - 2); X().quadraticCurveTo(50, hy - 6, 36, hy - 2); }, '#ffffff');
    if (P.eyes === 'x' || P.eyes === 'hurt') { eye(44, hy + 2, 2.6, P, C.eye); eye(54, hy + 2, 2.4, P, C.eye); }
    else { fill(rrect(40, hy - 1, 18, 6, 3), '#2a2430'); fill(circ(45, hy + 2, 2.2), C.eye); fill(circ(54, hy + 2, 2), C.eye); }
    // 앞팔 (주먹) — 어깨를 축으로 휘두른다
    const sh = [34, 50], arm = -0.15 + P.arm * 0.9;
    X().save(); X().translate(sh[0], sh[1]); X().rotate(arm);
    part(rrect(-7, -4, 13, 26, 5), C.stone);
    part(rrect(-9, 18, 16, 14, 4), S.has('icicles') ? '#d8eefc' : C.stone);
    line([[-5, 24], [5, 24]], .6, C.crack);
    X().restore();
  };

  BODY.imp = (P, C, S) => {
    const b = 94, lg = P.leg * 2;
    // 꼬리 · 뒷날개
    const tw = Math.sin((P.ph || 0) * 1.3) * 3;
    part(tube([[60, 76], [72, 78 + tw], [78, 66 + tw]], [2.2, 1.8, 1.4]), C.dark);
    part(poly([[78, 60 + tw], [83, 67 + tw], [76, 70 + tw], [73, 64 + tw]]), C.dark);
    const wa = (P.dead ? -0.5 : P.wing * 0.3);
    const wing = (x, col) => { const sh = [x, 58]; const R = p => rot(p, sh, -wa); part(poly([sh, R(add(sh, [18, -18])), R(add(sh, [16, -6])), R(add(sh, [22, 0])), R(add(sh, [10, 4]))]), col); };
    if (S.has('cape')) part(poly([[42, 56], [60, 56], [70, 92], [36, 92]]), S.has('bigcrown') ? '#7a1a2a' : '#b0303a');
    wing(60, D.shade(C.wing, -0.25)); wing(52, C.wing);
    // 다리
    part(tube([[54, 80], [56 - lg, 92]], [3, 2.6]), C.dark); part(ell(55 - lg, 93, 4.5, 2), C.dark);
    // 몸
    part(ell(50, 72, 12, 12), C.skin);
    fill(ell(48, 75, 7, 6), D.shade(C.skin, .25));
    if (S.has('coinbag')) { part(ell(64, 82, 7, 7.5), '#c8a050'); part(rrect(61, 73, 6, 3, 1), '#a07830'); fill(D.rrect(61.5, 80, 5, 4, 1), '#ffd24a'); }
    part(tube([[46, 80], [44 + lg, 92]], [3.2, 2.8]), C.skin); part(ell(43 + lg, 93, 5, 2.2), C.dark);
    // 머리
    const hx = 48, hy = 50;
    const hk = S.has('bighorns') ? 1.3 : 1;
    part(() => { X().moveTo(hx + 4, hy - 10); X().quadraticCurveTo(hx + 10, hy - 18 * hk, hx + 16 * hk, hy - 20 * hk); X().quadraticCurveTo(hx + 10, hy - 12, hx + 9, hy - 7); }, C.horn);
    part(poly([[hx + 12, hy - 2], [hx + 24, hy - 6], [hx + 13, hy + 4]]), C.skin); // 뒤 귀
    part(ell(hx, hy, 15, 14), C.skin);
    part(() => { X().moveTo(hx - 9, hy - 8); X().quadraticCurveTo(hx - 14, hy - 17 * hk, hx - 20 * hk, hy - 19 * hk); X().quadraticCurveTo(hx - 12, hy - 10, hx - 3, hy - 11); }, C.horn);
    part(poly([[hx - 12, hy - 2], [hx - 22, hy - 7], [hx - 13, hy + 4]]), C.skin);
    eye(hx - 6, hy - 1, 3.6, P, C.eye); eye(hx + 4, hy - 1, 3.2, P, C.eye, { right: 1 });
    if (P.eyes === 'open') { line([[hx - 10, hy - 6], [hx - 3, hy - 4.5]], .9); line([[hx + 1, hy - 4.5], [hx + 7, hy - 6]], .9); }
    // 히죽 웃는 입
    if (P.jaw > .3) part(ell(hx - 2, hy + 7, 5, 2 + 2.5 * P.jaw), '#5a1e28');
    else { part(() => { X().moveTo(hx - 8, hy + 5); X().quadraticCurveTo(hx - 2, hy + 11, hx + 5, hy + 5); X().quadraticCurveTo(hx - 2, hy + 7.5, hx - 8, hy + 5); }, '#ffffff'); }
    if (S.has('monocle')) monocle(hx + 4, hy - 1, 4.4);
    if (S.has('tophat')) tophat(hx, hy - 30, 13, '#3a8a4a');
    if (S.has('crownSmall')) crown(hx, hy - 23, 13);
    if (S.has('flames')) for (let i = 0; i < 5; i++) { const fx = hx - 12 + i * 6, fh = 9 + (i % 2) * 5 + Math.sin((P.ph || 0) + i) * 1.5; part(poly([[fx - 2.6, hy - 11], [fx + .4, hy - 11 - fh], [fx + 2.6, hy - 11]]), i % 2 ? '#ffb030' : '#ff6a20', { k: .6 }); }
    if (S.has('bigcrown')) crown(hx, hy - 31, 24, '#ffd24a', '#4ad0ff');
    // 앞팔 + 쇠스랑 · 홀
    const arm = -0.3 + P.arm, sh = [42, 66], hand = add(sh, [Math.sin(arm) * -10, Math.cos(arm) * 10]), wa2 = arm + 0.95;
    if (!S.has('coinbag')) {
      const tip = add(hand, [-Math.sin(wa2) * 24, -Math.cos(wa2) * 24]), back = add(hand, [Math.sin(wa2) * 8, Math.cos(wa2) * 8]);
      part(tube([back, tip], [1.4, 1.4]), S.has('scepter') ? '#ffd24a' : C.metal);
      if (S.has('scepter')) { part(circ(tip[0], tip[1], 4.5), '#4ad0ff'); }
      else {
        const nx = Math.cos(wa2), ny = -Math.sin(wa2);
        for (const o of [-4, 0, 4]) { const p0 = add(tip, [nx * o, ny * o]); part(tube([p0, add(p0, [-Math.sin(wa2) * 6, -Math.cos(wa2) * 6])], [1.1, .6]), C.metal); }
        part(tube([add(tip, [nx * -4.5, ny * -4.5]), add(tip, [nx * 4.5, ny * 4.5])], [1.1, 1.1]), C.metal);
      }
    }
    part(tube([[44, 66], hand], [2.6, 2.4]), C.skin);
    part(circ(hand[0], hand[1], 3), C.skin);
  };

  // ── 그리기: ctx에 단위 좌표(100)로 그린다 ──
  function drawMonster(ctx, kind, pose, t) {
    const def = MON_DEF[kind] || MON_DEF.slime, P = poseOf(pose, t);
    const C = Object.assign({}, PAL[def.base], def.pal || {}), S = new Set(def.x || []);
    D.begin(ctx, 2.1);
    ctx.save();
    if (P.dead) { // 쓰러짐: 옆으로 누워 납작
      if (def.base === 'slime') { ctx.translate(50, 94); ctx.scale(1.25, 0.45); ctx.translate(-50, -94); }
      else if (def.base === 'bat') { ctx.translate(50, 94); ctx.rotate(Math.PI); ctx.scale(0.85, 0.85); ctx.translate(-50, -40); }
      else { ctx.translate(52, 80); ctx.rotate(Math.PI / 2 * 0.94); ctx.scale(0.8, 0.8); ctx.translate(-50, -66); }
    } else {
      ctx.translate(50 + P.dx, 94 + P.dy); ctx.rotate(P.r); ctx.scale(P.sx, P.sy); ctx.translate(-50, -94);
    }
    BODY[def.base](P, C, S);
    ctx.restore();
    if (P.flash) D.flash(ctx, P.flash * 0.55);
    if (P.fade) D.fade(ctx, P.fade);
  }
  A.drawMonster = drawMonster;

  // 대기 자세는 8장으로 나눠 캐시한다 (t를 0.175초 단위로)
  const IDLE_FR = 8, cache = D.cache(600);
  A.monster = (kind, pose, t, size) => {
    if (!D.hasDOM) return null;
    pose = pose || 'idle'; size = Math.round(size || 96);
    const def = MON_DEF[kind] || MON_DEF.slime, sc = def.scale || 1;
    const fr = pose === 'idle' ? Math.floor(((t || 0) % 1.4) / 1.4 * IDLE_FR) : 0;
    const key = kind + '|' + pose + '|' + fr + '|' + size;
    let cv = cache.get(key);
    if (cv) return cv;
    const side = Math.round(size * sc);
    cv = D.canvas(side, side);
    const g = cv.getContext('2d');
    g.setTransform(side / 100, 0, 0, side / 100, 0, 0);
    drawMonster(g, kind, pose, fr / IDLE_FR * 1.4);
    return cache.set(key, cv);
  };
})();
