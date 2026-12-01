'use strict';
// 영웅 인형 — LAYERLAB 「2D Minimal Character Maker」 부품 인형 (PROJ_I inc/js/render/paperdoll.js를 옮김).
// 부품(assets/ll/chars/ rig.json · anims.json · parts/)은 유료 에셋이라 저장소에 넣지 않는다(.gitignore).
// 그래서 늘 두 길이 있다:
//   1) 부품이 있으면: rig.json의 뼈대 + anims.json의 곡선 + 부품 그림을 HERO_LOOKS 조합대로 끼워 그린다.
//   2) 없으면(또는 아직 읽는 중이면): 코드로 그린 둥근 인형 — 역할 실루엣(갑옷 모양 · 무기) + 진영 색.
// 읽기: 먼저 <script src="assets/ll/chars/rig.js">(node tools/ll_pack.js로 rig.json · anims.json에서 만든다, 저장소 밖)를
// 붙인다 — file://(index.html 더블클릭 · Electron)에서도 된다. 그게 없으면 fetch(rig.json · anims.json)를 해 보고(http에서만 됨),
// 둘 다 안 되면 조용히 2)로 남는다. 부품 색 입히기는 합성(multiply)으로 해서 file://의 캔버스 오염에도 걸리지 않는다.
//   G.FanArt.hero(heroId, pose, t, size) -> canvas (오른쪽을 본다, 발 = 아래 가운데 근처)
//   G.FanArt.portrait(heroId, size) -> canvas (진영 색 바탕 + 얼굴)
//   G.FanArt.loadParts(base) -> Promise<bool>  (처음 hero()를 부를 때 저절로 시작)
G.FanArt = G.FanArt || {};
(() => {
  const A = G.FanArt, D = A.draw;
  const WEAPONS = ['Sword', 'Axe', 'Blunt', 'Spear', 'Staff', 'Wand', 'Bow', 'Crossbow'];
  const DEFAULT_COLORS = { skin: '#fac9ac', hair: '#ffffff', eye: '#ffffff', beard: '#ffffff' };
  const PD = A.PD = { ready: false, failed: false, loading: null, rig: null, sprites: null, catalog: null, anims: null, images: {}, base: 'assets/ll/chars/' };
  const tintCache = new Map();
  const readyHooks = [];
  A.onPartsReady = fn => { if (PD.ready) fn(); else readyHooks.push(fn); };

  const loadImage = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('image: ' + src)); im.src = src; });
  A.loadParts = base => {
    if (PD.loading) return PD.loading;
    if (!D.hasDOM || typeof fetch === 'undefined') return (PD.loading = Promise.resolve(false));
    if (base) PD.base = base.endsWith('/') ? base : base + '/';
    PD.loading = (async () => {
      try {
        // 1) assets/ll/chars/rig.js (tools/ll_pack.js가 만든다) — <script>라 file://에서도 읽힌다
        // 2) 안 되면 fetch(rig.json · anims.json) — http에서만 된다
        let rigData = A.RIG, anims = A.ANIMS;
        if (!rigData || !anims) {
          await new Promise(res => { const sc = document.createElement('script'); sc.src = PD.base + 'rig.js'; sc.onload = res; sc.onerror = res; document.head.appendChild(sc); });
          rigData = A.RIG; anims = A.ANIMS;
        }
        if (!rigData || !anims) [rigData, anims] = await Promise.all([
          fetch(PD.base + 'rig.json').then(r => { if (!r.ok) throw new Error('rig ' + r.status); return r.json(); }),
          fetch(PD.base + 'anims.json').then(r => { if (!r.ok) throw new Error('anims ' + r.status); return r.json(); }),
        ]);
        PD.rig = rigData.rig; PD.sprites = rigData.sprites; PD.catalog = rigData.catalog; PD.anims = anims;
        await Promise.all(Object.keys(PD.sprites).map(async key => { PD.images[key] = await loadImage(PD.base + 'parts/' + key + '.png'); }));
        PD.ready = true;
        heroCache.clear(); portraitCache.clear();
        readyHooks.splice(0).forEach(fn => { try { fn(); } catch (e) { console.warn(e); } });
        return true;
      } catch (e) {
        PD.failed = true; // 부품 없음 · file:// → 코드 인형으로 계속
        return false;
      }
    })();
    return PD.loading;
  };

  // ── 곡선 (Unity Hermite 키: [t, v, inSlope, outSlope]) ──
  function evalCurve(keys, t) {
    const n = keys.length;
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (i < n - 2 && t >= keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1];
    if (a[3] === null || b[2] === null) return a[1];
    const dt = b[0] - a[0], s = (t - a[0]) / dt, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * a[1] + (s3 - 2 * s2 + s) * a[3] * dt + (-2 * s3 + 3 * s2) * b[1] + (s3 - s2) * b[2] * dt;
  }
  // 색 입히기 (Unity SpriteRenderer.color = 곱하기)
  const rgb01 = c => D.rgb(c).map(v => v / 255);
  function tinted(key, rgb) {
    if (!rgb || (rgb[0] === 1 && rgb[1] === 1 && rgb[2] === 1)) return PD.images[key];
    const ck = key + '|' + rgb.map(x => x.toFixed(3)).join(',');
    let cv = tintCache.get(ck);
    if (cv) return cv;
    const im = PD.images[key];
    cv = D.canvas(im.width, im.height);
    const g = cv.getContext('2d');
    // 곱하기 합성으로 칠한 뒤 원본 투명도로 오린다 — getImageData를 안 써서 file://(캔버스 오염)에서도 된다
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = 'rgb(' + rgb.map(v => Math.round(v * 255)).join(',') + ')';
    g.fillRect(0, 0, cv.width, cv.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-over';
    tintCache.set(ck, cv);
    return cv;
  }

  // ── 부품 인형 ──
  class Doll {
    constructor(look) {
      this.nodes = []; this.byPath = {};
      const walk = (n, parent) => {
        const inst = { def: n, parent, idx: this.nodes.length, x: n.x, y: n.y, rot: n.rot, sx: n.sx, sy: n.sy, alpha: n.color ? n.color[3] : 1, sprite: n.sprite || null, show: n.active, tint: null };
        this.nodes.push(inst); this.byPath[n.path] = inst;
        (n.children || []).forEach(c => walk(c, inst));
      };
      walk(PD.rig, null);
      this.setLook(look || {});
      this.play('Idle');
    }
    setLook(look) {
      this.look = Object.assign({ Eye: PD.catalog.Eye[0], Chest: null, Hair: null, Beard: null, Helmet: null, Shield: null, Sub_Item: null, Arrow: PD.catalog.Arrow[0], weapon: null }, look);
      this.colors = Object.assign({}, DEFAULT_COLORS, look.colors || {});
      this._applyLook();
    }
    _set(path, sprite, tint) { const n = this.byPath[path]; if (!n) return; n.sprite = sprite; n.show = !!sprite; n.tint = tint || null; }
    _applyLook() {
      const L = this.look, C = {};
      for (const k in this.colors) C[k] = rgb01(this.colors[k]);
      const key = (cat, name) => (name ? cat + '/' + name : null);
      this._set('Body', 'Default/Body', C.skin);
      this._set('Body/Head', 'Default/Head', C.skin);
      this._set('Body/Chest', key('Chest', L.Chest));
      this._set('Body/Head/Eye', key('Eye', L.Eye), C.eye);
      this._set('Body/Head/Beard', key('Beard', L.Beard), C.beard);
      this._set('Body/Head/Helmet', key('Helmet', L.Helmet));
      // 투구를 쓰면 머리카락은 투구용 짧은 그림(같은 번호)으로
      const hairIdx = L.Hair ? PD.catalog.Hair.indexOf(L.Hair) : -1;
      const helmetHair = hairIdx >= 0 ? PD.catalog.Helmet_Hair[hairIdx] : null;
      this._set('Body/Head/Hair', L.Helmet ? null : key('Hair', L.Hair), C.hair);
      this._set('Body/Head/Hair_Helmet', L.Helmet ? key('Helmet_Hair', helmetHair) : null, C.hair);
      this._set('HandLeft/Shield', key('Shield', L.Shield));
      this._set('HandLeft/Sub_Item', key('Sub_Item', L.Sub_Item));
      for (const w of WEAPONS) if (w !== 'Bow' && w !== 'Crossbow') this._set('HandRight/' + w, null);
      ['Bow/Bow', 'Bow/Bow_Line_Up', 'Bow/Bow_Line_Down', 'Bow/Arrow', 'Crossbow/Crossbow', 'Crossbow/Crossbow_Down', 'Crossbow/Crossbow_Line_Up',
        'Crossbow/Crossbow_Line_Down', 'Crossbow/Bolt'].forEach(p => this._set('HandRight/' + p, null));
      const [wt, wn] = L.weapon || [];
      if (wt === 'Bow') {
        this._set('HandRight/Bow/Bow', 'Bow/' + wn);
        this._set('HandRight/Bow/Bow_Line_Up', 'Bow/Bow_Line_Up');
        this._set('HandRight/Bow/Bow_Line_Down', 'Bow/Bow_Line_Down');
        this._set('HandRight/Bow/Arrow', key('Arrow', L.Arrow));
      } else if (wt === 'Crossbow') {
        this._set('HandRight/Crossbow/Crossbow', 'Crossbow/' + wn);
        this._set('HandRight/Crossbow/Crossbow_Down', PD.sprites['Crossbow/' + wn + '_Down'] ? 'Crossbow/' + wn + '_Down' : null);
        this._set('HandRight/Crossbow/Crossbow_Line_Up', 'Crossbow/Crossbow_Line_Up');
        this._set('HandRight/Crossbow/Crossbow_Line_Down', 'Crossbow/Crossbow_Line_Down');
        this._set('HandRight/Crossbow/Bolt', key('Arrow', L.Arrow));
      } else if (wt) this._set('HandRight/' + wt, wt + '/' + wn);
      for (const p of ['Shadow', 'Dead/Bone', 'Dead/Bone2', 'Dead/Bone3', 'Dead/Bone4', 'Dead/Gravestone', 'Dead/Ghost', 'Body/Head/Ani_Eye/Eye_Defeat',
        'Body/Head/Ani_Eye/Eye_Defeat2', 'Body/Head/Ani_Eye/Eye_Stun', 'Body/Head/Ani_Eye/Eye_Stun2']) {
        const n = this.byPath[p]; if (n) { n.sprite = n.def.sprite; n.show = true; }
      }
    }
    play(name) {
      this.clip = PD.anims[name] || PD.anims.Idle; this.time = 0;
      for (const n of this.nodes) { const d = n.def; n.x = d.x; n.y = d.y; n.rot = d.rot; n.sx = d.sx; n.sy = d.sy; n.alpha = d.color ? d.color[3] : 1; }
      this._pose();
    }
    seek(t) { this.time = Math.max(0, Math.min(this.clip.len, t)); this._pose(); }
    _pose() {
      const tr = this.clip.tracks, t = this.time;
      for (const path in tr) { const n = this.byPath[path]; if (!n) continue; const props = tr[path]; for (const p in props) n[p] = evalCurve(props[p], t); }
    }
    // (x, y) = 발 위치, scale 1 = 한 단위 100px
    draw(ctx, x, y, opt) {
      opt = opt || {};
      const S = 100 * (opt.scale || 1), flip = opt.flip ? -1 : 1, list = [], M = new Array(this.nodes.length);
      for (const n of this.nodes) {
        const r = -n.rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
        let m = [c * n.sx, s * n.sx, -s * n.sy, c * n.sy, n.x * S, -n.y * S];
        if (n.parent) {
          const p = M[n.parent.idx];
          m = [p[0] * m[0] + p[2] * m[1], p[1] * m[0] + p[3] * m[1], p[0] * m[2] + p[2] * m[3], p[1] * m[2] + p[3] * m[3], p[0] * m[4] + p[2] * m[5] + p[4], p[1] * m[4] + p[3] * m[5] + p[5]];
        } else m = [m[0] * flip, m[1], m[2] * flip, m[3], x + m[4] * flip, y + m[5]];
        M[n.idx] = m;
        const vis = n.show && (!n.parent || n.parent.visible !== false);
        n.visible = vis;
        if (vis && n.sprite && n.def.order != null) { const alpha = n.alpha; if (alpha > 0.001 && (!opt.noShadow || n.def.path !== 'Shadow') && !(opt.skip && opt.skip.includes(n.def.path))) list.push({ n, m, alpha }); }
      }
      list.sort((a, b) => a.n.def.order - b.n.def.order || a.n.idx - b.n.idx);
      const unit = S / 100, base = ctx.getTransform();
      ctx.save();
      for (const { n, m, alpha } of list) {
        const meta = PD.sprites[n.sprite], img = tinted(n.sprite, n.tint);
        if (!meta || !img) continue;
        const k = unit * (100 / meta.ppu);
        ctx.setTransform(base); ctx.transform(m[0] * k, m[1] * k, m[2] * k, m[3] * k, m[4], m[5]);
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(img, -meta.px * meta.w, -(1 - meta.py) * meta.h);
        const path = n.def.path;
        if (path === 'Body/Chest') decorChest(ctx, this.look);
        if (path === 'Body/Head' && this.look.scar) { ctx.strokeStyle = 'rgba(110,28,28,0.95)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(4, -16); ctx.lineTo(18, 6); ctx.moveTo(8, -10); ctx.lineTo(4, -4); ctx.moveTo(14, -6); ctx.lineTo(10, 0); ctx.stroke(); }
      }
      ctx.restore();
    }
  }
  // 갑옷 위 덧그림 (부품 그림 좌표, 가운데 = 0,0): 진영 색 매듭 · 떠돌이 기운 자국
  function decorChest(ctx, L) {
    if (L.accent) {
      ctx.beginPath(); ctx.arc(14, 2, 7, 0, Math.PI * 2); ctx.fillStyle = L.accent; ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = D.OL; ctx.stroke();
      ctx.beginPath(); ctx.arc(12, 0, 2.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    }
    if (L.worn) {
      ctx.save(); ctx.rotate(-0.2);
      ctx.fillStyle = '#b89a6a'; ctx.strokeStyle = D.OL; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.rect(-22, 4, 13, 12); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#5a4630'; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let i = 0; i < 4; i++) { ctx.moveTo(-21 + i * 3.4, 2); ctx.lineTo(-21 + i * 3.4, 6); ctx.moveTo(-21 + i * 3.4, 14); ctx.lineTo(-21 + i * 3.4, 18); }
      ctx.stroke(); ctx.restore();
    }
  }
  PD.create = look => new Doll(look);

  // HERO_LOOKS → 부품 인형 조합
  const ppLook = L => ({
    Eye: L.eyes, Hair: L.hair, Beard: L.beard, Helmet: L.helmet, Chest: L.armor, Shield: L.shield, Sub_Item: L.shield ? null : L.sub,
    weapon: L.weapon, scar: !!L.scar, worn: !!L.worn, accent: L.accent,
    colors: { skin: L.skin, hair: L.hairColor || '#3a2a22', beard: L.hairColor || '#3a2a22' },
  });
  const dolls = new Map();
  const dollOf = id => { let d = dolls.get(id); if (!d) { d = PD.create(ppLook(A.HERO_LOOKS[id])); dolls.set(id, d); } return d; };

  // ── 부품이 없을 때: 코드로 그린 둥근 인형 (오른쪽을 본다, 발 = (50, 92), 단위 100) ──
  const WORD_COL = { Brown: '#8a5a3a', Wood: '#a8743e', Gray: '#8a8e98', Silver: '#c4ccd6', Gold: '#e2b23e', Blue: '#3a70c8', Red: '#c83a3a', Green: '#4a9a4a',
    Purple: '#8a4ab0', White: '#eeeeee', Dark: '#3a3440', Black: '#2a2430', Yellow: '#e8c840', Navy: '#2a3a6a', Orange: '#e07a30', Ivory: '#efe6cc',
    Pink: '#e88ab0', Wine: '#8a2a4a', Bronze: '#b07a40', Skyblue: '#7ac0f0', SkyBlue: '#7ac0f0', Metal: '#a8b0b8' };
  A.colorOfPart = (name, dflt) => {
    if (!name) return dflt;
    const m = name.match(/_\d{3}_([A-Za-z]+)/), w = m ? m[1] : '';
    for (const k of Object.keys(WORD_COL).sort((a, b) => b.length - a.length)) if (w.startsWith(k)) return WORD_COL[k];
    return dflt;
  };
  const { part, fill, line, ell, circ, rrect, poly, tube } = D;
  function drawChibi(ctx, L, P) {
    D.begin(ctx, 2);
    const acc = L.accent || '#8a8478', arm = A.colorOfPart(L.armor, '#8a6a4a'), skin = L.skin || '#fac9ac', hc = L.hairColor || '#3a2a22';
    const wcat = L.weapon ? L.weapon[0] : 'Sword', wcol = A.colorOfPart(L.weapon && L.weapon[1], '#c4ccd6');
    const cls = L.cls || 'light', b = 92;
    ctx.save();
    ctx.translate(50 + (P.dx || 0), b); ctx.rotate(P.r || 0); ctx.translate(-50, -b);
    fill(ell(50, b + 1, 18, 3.5), 'rgba(0,0,0,0.22)');
    // 방패 (뒤 손, 몸 왼쪽)
    if (L.shield) { const sc = A.colorOfPart(L.shield, '#c4ccd6'); part(() => { ctx.moveTo(24, 58); ctx.lineTo(40, 58); ctx.lineTo(40, 72); ctx.quadraticCurveTo(32, 84, 24, 72); ctx.closePath(); }, sc); fill(circ(32, 67, 3.2), acc); }
    // 다리
    part(rrect(41, b - 12, 7, 12, 3), D.shade(arm, -0.35)); part(rrect(52, b - 12, 7, 12, 3), D.shade(arm, -0.35));
    // 몸통: 갑옷 모양이 역할을 보인다
    if (cls === 'robe') part(() => { ctx.moveTo(40, 58); ctx.lineTo(60, 58); ctx.lineTo(65, b - 1); ctx.lineTo(35, b - 1); ctx.closePath(); }, arm);
    else if (cls === 'heavy') { part(rrect(34, 56, 32, 28, 9), arm); part(ell(36, 60, 7, 6), D.shade(arm, .2)); part(ell(64, 60, 7, 6), D.shade(arm, .2)); }
    else part(rrect(38, 58, 24, 25, 8), arm);
    fill(rrect(cls === 'heavy' ? 35 : 39, 73, cls === 'heavy' ? 30 : 22, 4, 2), acc); // 진영 색 띠
    if (L.worn) { part(rrect(41, 63, 7, 6, 1), '#b89a6a', { k: .6 }); line([[42, 62], [42, 70]], .4, '#5a4630'); }
    // 머리
    const hx = 50, hy = 40;
    if (!L.helmet && L.hair) part(ell(hx - 3, hy - 3, 19, 17), hc);
    part(circ(hx, hy, 17), skin);
    if (!L.helmet && L.hair) part(() => { ctx.moveTo(hx - 18, hy - 2); ctx.quadraticCurveTo(hx - 14, hy - 20, hx + 4, hy - 18); ctx.quadraticCurveTo(hx + 14, hy - 16, hx + 16, hy - 6); ctx.quadraticCurveTo(hx + 2, hy - 12, hx - 18, hy - 2); }, hc);
    if (L.helmet) {
      const hcol = A.colorOfPart(L.helmet, '#8a8e98');
      part(() => { ctx.moveTo(hx - 19, hy - 1); ctx.quadraticCurveTo(hx - 18, hy - 24, hx, hy - 23); ctx.quadraticCurveTo(hx + 18, hy - 24, hx + 19, hy - 1); ctx.lineTo(hx + 14, hy - 4); ctx.quadraticCurveTo(hx, hy - 10, hx - 14, hy - 4); ctx.closePath(); }, hcol);
      fill(rrect(hx - 16, hy - 8, 32, 3, 1.5), acc);
    }
    if (L.beard) part(() => { ctx.moveTo(hx - 2, hy + 7); ctx.quadraticCurveTo(hx + 2, hy + 20, hx + 9, hy + 20); ctx.quadraticCurveTo(hx + 16, hy + 18, hx + 16, hy + 6); ctx.quadraticCurveTo(hx + 8, hy + 11, hx - 2, hy + 7); }, hc);
    // 눈 (오른쪽을 본다)
    if (P.eyes === 'x') { for (const ex of [hx + 3, hx + 11]) { line([[ex - 2, hy - 2], [ex + 2, hy + 2]], .9); line([[ex + 2, hy - 2], [ex - 2, hy + 2]], .9); } }
    else if (P.eyes === 'hurt') { line([[hx + 1, hy - 3], [hx + 4, hy], [hx + 1, hy + 3]], .9); line([[hx + 13, hy - 3], [hx + 10, hy], [hx + 13, hy + 3]], .9); }
    else { fill(ell(hx + 4, hy, 2, 2.8), D.OL); fill(ell(hx + 12, hy, 2, 2.8), D.OL); fill(circ(hx + 4.6, hy - 1, .8), '#fff'); fill(circ(hx + 12.6, hy - 1, .8), '#fff'); }
    fill(ell(hx + 1, hy + 6, 2.6, 1.4), 'rgba(230,110,110,0.45)');
    // 무기 (앞 손, 몸 오른쪽) — 손을 축으로 휘두른다
    const hand = [66, 72];
    ctx.save(); ctx.translate(hand[0], hand[1]); ctx.rotate(0.25 + (P.arm || 0));
    drawWeapon(wcat, wcol);
    ctx.restore();
    part(circ(hand[0], hand[1], 4), skin);
    ctx.restore();
  }
  function drawWeapon(cat, col) {
    const wood = '#a8743e';
    // 손 = (0, 0), 무기는 위로 선다
    if (cat === 'Staff') { part(tube([[0, 26], [0, -34]], [1.8, 1.8]), wood); part(circ(0, -36, 5), col); }
    else if (cat === 'Wand') { part(tube([[0, 4], [0, -18]], [1.4, 1.4]), wood); part(circ(0, -20, 3.6), col); }
    else if (cat === 'Spear') { part(tube([[0, 22], [0, -30]], [1.5, 1.5]), wood); part(poly([[-4, -28], [0, -42], [4, -28]]), col); }
    else if (cat === 'Axe') { part(tube([[0, 4], [0, -26]], [1.6, 1.6]), wood); part(() => { const X = D.ctx(); X.moveTo(0, -24); X.quadraticCurveTo(-14, -28, -12, -14); X.lineTo(0, -16); X.closePath(); }, col); }
    else if (cat === 'Blunt') { part(tube([[0, 4], [0, -20]], [1.6, 1.6]), wood); part(rrect(-6, -30, 12, 12, 3), col); }
    else if (cat === 'Bow') { part(() => { const X = D.ctx(); X.moveTo(6, -24); X.quadraticCurveTo(-8, 0, 6, 24); }, null, { open: 1 }); D.ctx().strokeStyle = col === '#c4ccd6' ? wood : col; D.ctx().lineWidth = D.lw() * 1.2; D.ctx().stroke(); line([[6, -24], [6, 24]], .4, '#eeeeee'); }
    else if (cat === 'Crossbow') { part(rrect(-3, -4, 22, 6, 2), wood); part(() => { const X = D.ctx(); X.moveTo(16, -14); X.quadraticCurveTo(10, 0, 16, 14); }, null, { open: 1 }); }
    else { part(poly([[-2.5, -2], [-2.5, -26], [0, -31], [2.5, -26], [2.5, -2]]), col); part(rrect(-6, -3, 12, 3, 1.5), '#8a6a3a'); }
  }
  A.drawChibi = drawChibi;

  // ── 자세 ──
  const heroPose = (pose, t) => {
    if (pose === 'attack') return { arm: 1.3, dx: 6, r: 0.08, eyes: 'open', flash: 0 };
    if (pose === 'hit') return { arm: -0.4, dx: -5, r: -0.16, eyes: 'hurt', flash: 0.5 };
    if (pose === 'dead') return { arm: 0, dx: 0, r: 0, eyes: 'x', dead: 1 };
    const s = Math.sin((t || 0) * Math.PI * 2 / 1.6);
    return { arm: s * 0.06, dx: 0, r: 0, eyes: 'open', dy: s };
  };

  // 영웅 60 × 자세 프레임(대기 12 · 공격 · 맞기 · 쓰러짐) × 크기 몇 가지 — 넉넉히. 초상은 따로
  const heroCache = D.cache(2400), portraitCache = D.cache(400);
  // size: 캔버스 한 변. 부품 인형은 0.8단위 키라 한 변의 약 75%를 차지한다
  A.hero = (heroId, pose, t, size) => {
    if (!D.hasDOM) return null;
    if (!PD.loading) A.loadParts();
    pose = pose || 'idle'; size = Math.round(size || 96);
    const L = A.HERO_LOOKS[heroId];
    if (!L) return null;
    const fr = pose === 'idle' ? Math.floor(((t || 0) % 1.6) / 1.6 * 12) : pose === 'attack' ? Math.floor((t == null ? 0.55 : t) * 12) : 0;
    const key = heroId + '|' + pose + '|' + fr + '|' + size + '|' + (PD.ready ? 1 : 0);
    let cv = heroCache.get(key);
    if (cv) return cv;
    cv = D.canvas(size, size);
    const g = cv.getContext('2d'), P = heroPose(pose, t);
    if (PD.ready) {
      const d = dollOf(heroId), sc = size / 132;
      const caster = ['Staff', 'Wand'].includes(L.weapon[0]);
      if (pose === 'attack') { const c = caster ? 'Skill' : 'Attack'; d.play(c); d.seek(caster ? 0.3 + fr / 12 * 0.6 : 0.85 + Math.min(1, fr / 12) * 0.4); }
      else if (pose === 'dead') { d.play('Dead1'); d.seek(0.6); } // 0.6초: 누운 채 (끝은 모두 투명해진다)
      else { d.play('Idle'); d.seek(fr / 12 * PD.anims.Idle.len); }
      g.save();
      if (pose === 'hit') { g.translate(size * 0.45, size * 0.86); g.rotate(-0.14); g.translate(-size * 0.48, -size * 0.86); }
      const fx = pose === 'attack' ? 0.4 : pose === 'dead' ? 0.6 : 0.48;
      d.draw(g, size * fx, size * 0.86, { scale: sc, skip: ['Dead/Ghost'] });
      g.restore();
      if (pose === 'dead') D.fade(g, 0.3);
    } else {
      g.setTransform(size / 100, 0, 0, size / 100, 0, 0);
      if (P.dead) { g.translate(50, 80); g.rotate(-Math.PI / 2 * 0.95); g.scale(0.8, 0.8); g.translate(-50, -66); }
      drawChibi(g, L, P);
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (P.dead) D.fade(g, 0.35);
    }
    if (P.flash) D.flash(g, P.flash * 0.55);
    return heroCache.set(key, cv);
  };

  // 초상: 진영 색 둥근 네모 바탕 + 얼굴 · 어깨 (부품 인형이면 같은 부품)
  A.portrait = (heroId, size) => {
    if (!D.hasDOM) return null;
    if (!PD.loading) A.loadParts();
    size = Math.round(size || 64);
    const L = A.HERO_LOOKS[heroId];
    if (!L) return null;
    const key = 'P|' + heroId + '|' + size + '|' + (PD.ready ? 1 : 0);
    let cv = portraitCache.get(key);
    if (cv) return cv;
    cv = D.canvas(size, size);
    const g = cv.getContext('2d'), acc = L.accent || '#8a8478', r = size * 0.16;
    g.save();
    g.beginPath(); D.begin(g, 1); rrect(1, 1, size - 2, size - 2, r)(); g.closePath();
    const gr = g.createLinearGradient(0, 0, 0, size); gr.addColorStop(0, D.shade(acc, 0.45)); gr.addColorStop(1, D.shade(acc, -0.1));
    g.fillStyle = gr; g.fill(); g.clip();
    if (PD.ready) {
      const d = dollOf(heroId); d.play('Idle'); d.seek(0);
      // 머리(발에서 약 0.5단위 위)가 가운데 오게 크게
      const sc = size * 1.2 / 100;
      d.draw(g, size * 0.44, size * 0.52 + 0.45 * sc * 100, { scale: sc, noShadow: true });
    } else {
      g.save(); g.translate(size * 0.5, size * 0.5); g.scale(size / 52, size / 52); g.translate(-52, -44);
      drawChibi(g, L, heroPose('idle', 0));
      g.restore();
    }
    g.restore();
    g.beginPath(); rrect(1.5, 1.5, size - 3, size - 3, r)(); g.lineWidth = Math.max(2, size / 28); g.strokeStyle = D.OL; g.stroke();
    return portraitCache.set(key, cv);
  };
})();
