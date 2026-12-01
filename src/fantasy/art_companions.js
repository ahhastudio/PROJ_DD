'use strict';
// 동반수 4종 · 부적 아이콘 12종 · 애장 정수 3종(+ 상점용 알 · 부적 주머니) — art_draw 부품으로 그린다(굵은 외곽선 + 평평한 색).
// 좌표: 가로 100 × 세로 100 단위. 동반수는 발 = (50, 94), 왼쪽을 본다(몬스터와 같은 방향).
//   G.FanArt.familiar(id, size, t) -> canvas (대기 흔들림 8장 캐시)
//   G.FanArt.itemIcon(key, size)   -> canvas (key = 부적 id · 'ess1'~'ess3' · 'egg' · 'charm_bag')
// DOM이 없으면(노드 시험) null — 자료(FAM_DEF · ICON_DEF)만 쓴다.
G.FanArt = G.FanArt || {};
(() => {
  const A = G.FanArt, D = A.draw;
  const { part, fill, line, poly, ell, circ, rrect, tube } = D;
  const OL = D.OL;
  const X = () => D.ctx();

  // 눈: 검은 동그라미 + 하이라이트
  const eye = (x, y, r) => { part(ell(x, y, r * 0.8, r), OL, { k: 0.3 }); fill(circ(x - r * 0.3, y - r * 0.35, r * 0.35), '#fff'); };
  const blush = (x, y) => fill(ell(x, y, 3.6, 2.2), 'rgba(255,110,120,.45)');
  const star = (x, y, r, col) => {
    const pts = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
    part(poly(pts), col, { k: 0.6 });
  };

  // ── 동반수 ──
  const FAM = {
    // 불씨 새끼여우: 주황 털 · 크림 배 · 불꽃 꼬리 끝
    ember_kit: (b) => {
      const C = { fur: '#f08a3a', dark: '#c25e1e', cream: '#fff0d8', flame: '#ffd23a', flame2: '#ff6a20' };
      const sw = Math.sin(b * 2) * 3;
      part(tube([[64, 84], [82, 70], [86 + sw * 0.3, 50], [80 + sw, 36]], [6, 8, 8, 6]), C.fur);
      part(poly([[72 + sw, 40], [78 + sw, 18], [82 + sw, 30], [90 + sw, 24], [88 + sw, 40]]), C.flame2, { k: 0.7 });
      fill(poly([[76 + sw, 38], [80 + sw, 26], [84 + sw, 34], [86 + sw, 38]]), C.flame);
      part(ell(56, 74, 20, 17), C.fur);
      fill(ell(49, 79, 10, 11), C.cream);
      part(ell(44, 90, 6, 4), C.cream); part(ell(60, 90, 6, 4), C.cream);
      part(poly([[28, 42], [25, 20], [41, 35]]), C.fur); fill(poly([[29, 38], [28, 26], [36, 35]]), '#ffb59a');
      part(poly([[46, 35], [55, 18], [58, 40]]), C.fur); fill(poly([[49, 36], [54, 25], [55, 38]]), '#ffb59a');
      part(ell(42, 50, 19, 16), C.fur);
      part(ell(31, 57, 9, 6.5), C.cream);
      part(circ(23.5, 55, 2.6), OL, { k: 0.3 });
      eye(37, 47, 3.2); eye(50, 47, 3.2);
      blush(33, 55); blush(54, 55);
    },
    // 이끼 껍질이: 이끼 낀 둥근 등껍질 거북
    moss_shell: () => {
      const C = { skin: '#9ccf6a', shell: '#6a8a4a', rim: '#4e6a34', moss: '#8ad85a', moss2: '#b8f08a' };
      part(ell(32, 87, 7, 6), C.skin); part(ell(70, 87, 7, 6), C.skin);
      part(tube([[34, 76], [22, 66]], [6, 7]), C.skin);
      part(ell(19, 62, 12, 10), C.skin);
      eye(14, 59, 2.8); blush(20, 66);
      line([[8, 65], [12, 66]], 0.8);
      part(() => { X().ellipse(53, 76, 32, 28, 0, Math.PI, 0); }, C.shell);
      part(rrect(20, 72, 66, 10, 5), C.rim);
      line([[38, 72], [42, 56], [64, 56], [68, 72]], 0.8); line([[42, 56], [53, 50], [64, 56]], 0.8);
      fill(ell(36, 60, 9, 5, -0.4), C.moss); fill(ell(60, 52, 11, 5), C.moss); fill(ell(74, 64, 6, 4, 0.5), C.moss);
      fill(ell(58, 50, 5, 2.2), C.moss2);
      line([[54, 49], [54, 38]], 0.9, '#3e6a28');
      part(ell(48, 37, 6, 3.4, -0.5), C.moss); part(ell(60, 35, 6, 3.4, 0.5), C.moss);
    },
    // 이슬 요정: 물방울 몸 · 날개 · 반짝이
    dew_sprite: (b) => {
      const C = { body: '#6ccff6', dark: '#2e8ac0', wing: '#e2f6ff', hi: '#ffffff' };
      const fl = Math.sin(b * 3) * 0.12;
      part(ell(30, 48, 13, 21, -0.55 - fl), C.wing, { k: 0.8 }); part(ell(70, 48, 13, 21, 0.55 + fl), C.wing, { k: 0.8 });
      fill(ell(31, 46, 6, 12, -0.55 - fl), '#bfe8ff'); fill(ell(69, 46, 6, 12, 0.55 + fl), '#bfe8ff');
      part(() => {
        const x = X();
        x.moveTo(50, 18); x.bezierCurveTo(56, 34, 72, 46, 72, 62); x.arc(50, 62, 22, 0, Math.PI); x.bezierCurveTo(28, 46, 44, 34, 50, 18);
      }, C.body);
      fill(ell(41, 50, 4, 8, 0.35), C.hi);
      eye(43, 64, 3.4); eye(58, 64, 3.4);
      line([[47, 73], [50.5, 75.5], [54, 73]], 0.9);
      blush(39, 70); blush(62, 70);
      part(ell(42, 90, 4, 3), C.body, { k: 0.7 }); part(ell(58, 90, 4, 3), C.body, { k: 0.7 });
      star(78, 22, 6, '#fff6a8'); star(22, 26, 4, '#fff6a8');
    },
    // 질풍 올빼미: 동그란 몸 · 큰 눈 · 귀깃
    gale_owl: () => {
      const C = { body: '#8a9ab8', dark: '#5e6e8e', belly: '#dfe6f2', face: '#eef2fa', eye: '#ffd23a', beak: '#f0a030' };
      part(poly([[30, 40], [28, 20], [42, 34]]), C.dark); part(poly([[58, 34], [72, 20], [70, 40]]), C.dark);
      part(ell(50, 62, 27, 30), C.body);
      fill(ell(50, 72, 16, 18), C.belly);
      for (const [x, y] of [[44, 66], [56, 66], [50, 74], [44, 82], [56, 82]]) line([[x - 3, y], [x, y + 2.5], [x + 3, y]], 0.7, C.dark);
      part(ell(25, 64, 8, 18, 0.2), C.dark); part(ell(75, 64, 8, 18, -0.2), C.dark);
      part(circ(39, 47, 11), C.face, { k: 0.7 }); part(circ(61, 47, 11), C.face, { k: 0.7 });
      part(circ(39, 47, 6.5), C.eye, { k: 0.5 }); part(circ(61, 47, 6.5), C.eye, { k: 0.5 });
      eye(38, 47, 3.4); eye(60, 47, 3.4);
      part(poly([[45.5, 54], [54.5, 54], [50, 62]]), C.beak, { k: 0.6 });
      part(ell(42, 92, 5, 3), C.beak, { k: 0.6 }); part(ell(58, 92, 5, 3), C.beak, { k: 0.6 });
    },
  };
  A.FAM_DEF = FAM;
  A.FAMILIAR_ART = Object.keys(FAM);

  A.drawFamiliar = (ctx, id, t) => {
    D.begin(ctx, 2.1);
    const b = (t || 0) * Math.PI * 2 / 1.4;
    ctx.save();
    const sq = 1 + Math.sin(b) * 0.025;
    ctx.translate(50, 94); ctx.scale(1 / sq, sq); ctx.translate(-50, -94);
    (FAM[id] || FAM.ember_kit)(b);
    ctx.restore();
  };

  // ── 아이콘(부적 · 정수 · 상점) ──
  // 부적은 뒤판 색으로 범위를 보인다: 자기 = 크림, 팀 = 하늘색 + 금 테두리
  const BACK = { self: '#f6e7c8', team: '#cfe3ff' };
  const back = scope => {
    part(circ(50, 50, 43), BACK[scope], { k: 0.7 });
    if (scope === 'team') part(circ(50, 50, 37), null, { k: 0.35, ol: '#e0a82e' });
  };
  const gem = (x, y, r, col) => { part(circ(x, y, r), col, { k: 0.6 }); fill(circ(x - r * 0.35, y - r * 0.35, r * 0.3), '#fff'); };
  const ICON = {
    ember_locket: { scope: 'self', draw: () => {
      line([[30, 14], [50, 32], [70, 14]], 1.2, '#c8962a');
      part(ell(50, 56, 20, 24), '#ffcf3a'); part(ell(50, 56, 13, 17), '#e09a16', { k: 0.5 });
      part(poly([[50, 42], [58, 56], [54, 68], [46, 68], [42, 56]]), '#ff6a20', { k: 0.5 }); fill(poly([[50, 52], [54, 60], [50, 66], [46, 60]]), '#ffd23a');
    } },
    oak_band: { scope: 'self', draw: () => {
      part(ell(50, 58, 28, 22), '#b07a40'); part(ell(50, 58, 17, 12), BACK.self);
      line([[30, 52], [40, 48]], 0.7, '#7a4e24'); line([[60, 70], [70, 64]], 0.7, '#7a4e24');
      part(ell(62, 32, 9, 14, 0.7), '#6ab04a'); line([[56, 40], [68, 24]], 0.7, '#3e7a28');
    } },
    iron_thimble: { scope: 'self', draw: () => {
      part(() => { const x = X(); x.moveTo(30, 78); x.lineTo(34, 36); x.quadraticCurveTo(50, 16, 66, 36); x.lineTo(70, 78); }, '#b8c4cf');
      part(rrect(26, 74, 48, 10, 4), '#8a96a4');
      for (const [x, y] of [[42, 40], [50, 36], [58, 40], [40, 52], [50, 50], [60, 52], [40, 64], [50, 62], [60, 64]]) fill(circ(x, y, 2.4), '#6a7684');
      fill(ell(38, 46, 2.5, 10, 0.1), '#eef2f6');
    } },
    gale_feather: { scope: 'self', draw: () => {
      part(() => { const x = X(); x.moveTo(30, 82); x.quadraticCurveTo(26, 40, 66, 16); x.quadraticCurveTo(76, 50, 30, 82); }, '#9ae0d0');
      line([[30, 82], [64, 22]], 0.9, '#2e7a6a');
      for (const k of [0.3, 0.5, 0.7]) { const px = 30 + 34 * k, py = 82 - 60 * k; line([[px, py], [px - 10, py - 2]], 0.6, '#2e7a6a'); line([[px, py], [px + 8, py + 4]], 0.6, '#2e7a6a'); }
      line([[24, 88], [30, 82]], 1.1);
    } },
    lucky_knuckle: { scope: 'self', draw: () => {
      part(tube([[34, 64], [66, 36]], [7, 7]), '#f2e8d2');
      part(circ(30, 70, 9), '#f2e8d2'); part(circ(38, 72, 7), '#f2e8d2');
      part(circ(70, 30, 9), '#f2e8d2'); part(circ(62, 28, 7), '#f2e8d2');
      star(70, 70, 8, '#7be36a');
    } },
    quill_charm: { scope: 'self', draw: () => {
      part(() => { const x = X(); x.moveTo(34, 76); x.quadraticCurveTo(40, 30, 72, 14); x.quadraticCurveTo(70, 50, 34, 76); }, '#fff6e6');
      line([[34, 76], [68, 20]], 0.8, '#b8a080');
      part(poly([[26, 90], [30, 76], [38, 80]]), '#3a3040', { k: 0.6 });
      fill(circ(26, 90, 2), '#5a8bd8');
    } },
    veil_pin: { scope: 'self', draw: () => {
      line([[24, 82], [62, 38]], 1.4, '#c4ccd4');
      part(() => { const x = X(); x.moveTo(52, 46); x.quadraticCurveTo(70, 60, 64, 84); x.quadraticCurveTo(54, 70, 42, 74); x.quadraticCurveTo(48, 60, 52, 46); }, '#d8c4f0', { k: 0.7 });
      gem(64, 34, 11, '#a35ee8');
    } },
    leech_fang: { scope: 'self', draw: () => {
      part(() => { const x = X(); x.moveTo(34, 24); x.quadraticCurveTo(50, 16, 66, 24); x.quadraticCurveTo(62, 60, 50, 84); x.quadraticCurveTo(38, 60, 34, 24); }, '#f6f0e4');
      part(() => { const x = X(); x.moveTo(45, 66); x.quadraticCurveTo(50, 70, 55, 66); x.lineTo(50, 84); }, '#e0303e', { k: 0.5 });
      part(() => { const x = X(); x.moveTo(62, 70); x.quadraticCurveTo(68, 80, 62, 84); x.quadraticCurveTo(56, 80, 62, 70); }, '#e0303e', { k: 0.5 });
      fill(ell(42, 34, 2.5, 8), '#fff');
    } },
    mender_leaf: { scope: 'self', draw: () => {
      part(() => { const x = X(); x.moveTo(26, 78); x.quadraticCurveTo(20, 30, 74, 22); x.quadraticCurveTo(80, 70, 26, 78); }, '#6ac85a');
      line([[26, 78], [68, 30]], 0.8, '#2e7a28');
      part(rrect(46, 40, 8, 22, 2), '#ffffff', { k: 0.4 }); part(rrect(39, 47, 22, 8, 2), '#ffffff', { k: 0.4 });
      fill(rrect(47, 41, 6, 20, 1.5), '#ffffff');
    } },
    war_drum: { scope: 'team', draw: () => {
      part(rrect(24, 40, 52, 34, 6), '#d2483c');
      part(ell(50, 40, 26, 9), '#f6e7c8');
      part(ell(50, 74, 26, 7), '#a8302a', { k: 0.6 });
      line([[28, 46], [40, 70], [52, 46], [64, 70], [74, 48]], 0.8, '#ffcf3a');
      part(tube([[62, 14], [56, 34]], [2.4, 2.4]), '#b07a40'); part(circ(63, 13, 4), '#f6e7c8', { k: 0.6 });
    } },
    stone_heart: { scope: 'team', draw: () => {
      part(() => { const x = X(); x.moveTo(50, 82); x.bezierCurveTo(16, 60, 18, 26, 38, 26); x.bezierCurveTo(46, 26, 50, 34, 50, 38); x.bezierCurveTo(50, 34, 54, 26, 62, 26); x.bezierCurveTo(82, 26, 84, 60, 50, 82); }, '#9e9a8e');
      line([[50, 40], [44, 52], [54, 58], [48, 70]], 0.8, '#57534a');
      fill(ell(36, 38, 5, 3.5, -0.5), '#cfcabc');
      fill(ell(62, 62, 6, 3, 0.4), '#6aa04a');
    } },
    tide_bell: { scope: 'team', draw: () => {
      part(rrect(45, 14, 10, 10, 4), '#c8962a');
      part(() => { const x = X(); x.moveTo(26, 72); x.quadraticCurveTo(30, 66, 32, 50); x.quadraticCurveTo(34, 22, 50, 22); x.quadraticCurveTo(66, 22, 68, 50); x.quadraticCurveTo(70, 66, 74, 72); }, '#5fb8e8');
      part(circ(50, 76, 6), '#ffcf3a', { k: 0.6 });
      line([[34, 58], [42, 54], [50, 58], [58, 54], [66, 58]], 0.8, '#ffffff');
      fill(ell(40, 40, 3, 8, 0.2), '#d8f0ff');
    } },
  };
  // 애장 정수: 구간마다 색 · 눈금 수(1 · 2 · 3)
  const ess = (col, dark, n) => () => {
    if (n === 3) fill(circ(50, 52, 44), 'rgba(255,214,80,.35)');
    part(poly([[50, 10], [78, 36], [66, 86], [34, 86], [22, 36]]), col);
    line([[22, 36], [78, 36]], 0.6, dark); line([[50, 10], [42, 36], [50, 86], [58, 36], [50, 10]], 0.6, dark);
    fill(poly([[34, 30], [44, 18], [40, 34]]), 'rgba(255,255,255,.8)');
    for (let i = 0; i < n; i++) star(50 + (i - (n - 1) / 2) * 14, 94 - 6, 5.2, '#fff6a8');
  };
  ICON.ess1 = { draw: ess('#5fb8e8', '#2a6a9a', 1) };
  ICON.ess2 = { draw: ess('#a35ee8', '#5b2a99', 2) };
  ICON.ess3 = { draw: ess('#f39a1c', '#9a5a10', 3) };
  // 상점: 동반수 알 · 부적 주머니(무엇이 나올지 모름)
  ICON.egg = { draw: () => {
    part(() => { const x = X(); x.moveTo(50, 12); x.bezierCurveTo(74, 12, 82, 56, 78, 70); x.bezierCurveTo(74, 86, 26, 86, 22, 70); x.bezierCurveTo(18, 56, 26, 12, 50, 12); }, '#fff2d8');
    fill(ell(40, 42, 6, 8, 0.3), '#7be36a'); fill(ell(62, 56, 7, 6), '#f08a3a'); fill(ell(44, 68, 5, 4), '#6ccff6'); fill(ell(60, 30, 4, 3), '#a35ee8');
    fill(ell(36, 30, 3, 7, 0.4), '#fff');
  } };
  ICON.charm_bag = { draw: () => {
    part(() => { const x = X(); x.moveTo(36, 34); x.quadraticCurveTo(14, 60, 24, 80); x.quadraticCurveTo(50, 92, 76, 80); x.quadraticCurveTo(86, 60, 64, 34); }, '#a35ee8');
    part(poly([[34, 34], [30, 18], [42, 26], [50, 14], [58, 26], [70, 18], [66, 34]]), '#c78bff', { k: 0.7 });
    part(rrect(32, 30, 36, 7, 3), '#ffcf3a', { k: 0.6 });
    star(50, 62, 11, '#fff6a8');
  } };
  A.ICON_DEF = ICON;
  A.CHARM_ART = Object.keys(ICON).filter(k => ICON[k].scope);
  A.ESS_ART = ['ess1', 'ess2', 'ess3'];

  A.drawIcon = (ctx, key) => {
    const def = ICON[key];
    if (!def) return;
    D.begin(ctx, 2.2);
    if (def.scope) back(def.scope);
    def.draw();
  };

  const IDLE_FR = 8, cache = D.cache(300);
  A.familiar = (id, size, t) => {
    if (!D.hasDOM) return null;
    size = Math.round(size || 96);
    const fr = Math.floor(((t || 0) % 1.4) / 1.4 * IDLE_FR), key = 'f|' + id + '|' + fr + '|' + size;
    let cv = cache.get(key);
    if (cv) return cv;
    cv = D.canvas(size, size);
    const g = cv.getContext('2d');
    g.setTransform(size / 100, 0, 0, size / 100, 0, 0);
    A.drawFamiliar(g, id, fr / IDLE_FR * 1.4);
    return cache.set(key, cv);
  };
  A.itemIcon = (key, size) => {
    if (!D.hasDOM) return null;
    size = Math.round(size || 48);
    const k = 'i|' + key + '|' + size;
    let cv = cache.get(k);
    if (cv) return cv;
    cv = D.canvas(size, size);
    const g = cv.getContext('2d');
    g.setTransform(size / 100, 0, 0, size / 100, 0, 0);
    A.drawIcon(g, key);
    return cache.set(k, cv);
  };
})();
