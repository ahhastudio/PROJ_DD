'use strict';
// 전투 탭: 스테이지 띠 · 전투 장면 캔버스(5 대 5, 피해 숫자, 궁극기 컷인) · 초상 막대(에너지 · 수동 궁극기)
// · 속도 · 자동 버튼 · 승리/패배 창 · 보급함 · 전투 통계 · 행동 줄(스테이지 선택 · 자동 진행 · 보스 도전) · 스테이지 선택 화면.
// 전투는 시계가 돌리고 여기서는 그리기만 한다. 규칙(고르기 · 도전)은 G.Fan.selectStage · challenge가 맡는다.
// 배경(장마다 테마 · 층 · 입자)과 진형(칸 자리 · 원근)은 battle_bg.js(G.FanBattleBg).
G.FanBattleView = G.FanBattleView || {};
(() => {
  const B = G.FanBattleView, h = G.h;
  const FD = G.FD;
  const POP = 950;           // 숫자가 떠 있는 시간(ms)
  const END_SHOW = 1700;     // 승리 · 패배 창(ms)

  // 칸 자리: 진형 · 원근은 battle_bg.js(G.FanBattleBg.slot) — 앞줄 0 · 1, 뒷줄 2 · 3 · 4가 엇갈려 땅 위에 선다
  const slotXY = (u, W, H) => { const p = G.FanBattleBg.slot(u.pos, u.side, W, H); return [p.x, p.y]; };

  // ── 상태 ──
  // 장면 상태(연출 큐)는 장면마다 따로: 캠페인 전투 탭(S)과 첨탑 화면(view_spire.js)이 각자 만들어 쓴다.
  B.scene = () => ({ bt: null, anim: {}, pops: [], fx: [], cut: null, flash: 0 });
  const S = Object.assign(B.scene(), { end: null, lastStats: 0 });
  B.S = S;

  const unitOf = (bt, key) => bt.units.find(u => u.key === key);

  // 전투 사건 → 연출 큐(spread ms 안에 흩뿌린다). 장면 상태 Sc에 쌓는다
  B.feed = (Sc, bt, evs, spread = 230) => {
    const V = G.FanView, S = Sc;
    if (S.bt !== bt) resetFor(S, bt);
    const now = performance.now(), n = evs.length;
    evs.forEach((e, i) => {
      const at = now + (n > 1 ? (i / n) * spread : 0);
      if (e.t === 'hit') {
        const s = unitOf(bt, e.src), d = unitOf(bt, e.dst);
        if (s && s !== d && !e.fx) anim(S, s).atk = at;
        if (d) {
          anim(S, d).hit = at;
          const dot = { burn: '#ff8a3a', poison: '#9be15d', bleed: '#ff5a6e', reflect: '#c9b6ff' }[e.fx];
          pop(S, d, at, e.dmg ? V.fmt(e.dmg) + (e.crit ? '!' : '') : '0', e.crit ? '#ffb020' : dot || (d.side === 'a' ? '#ff6a6a' : '#ffffff'), e.crit ? 1.5 : dot ? 0.8 : 1, e.crit);
          if (!e.fx) S.fx.push({ k: 'slash', key: d.key, at, crit: e.crit });
        }
      } else if (e.t === 'heal') {
        const d = unitOf(bt, e.dst);
        if (d && e.v >= 1) pop(S, d, at, '+' + V.fmt(e.v), '#5dff8a', 0.9);
      } else if (e.t === 'miss') {
        const d = unitOf(bt, e.dst); if (d) pop(S, d, at, G.t('fan.ui.miss'), '#d6dbe6', 0.8);
      } else if (e.t === 'ult') {
        const s = unitOf(bt, e.src);
        if (s) {
          anim(S, s).atk = at;
          const name = e.key ? G.t(e.key) : G.t('fan.mon.' + s.ref);
          S.cut = { side: s.side, ref: s.ref, name, at, u: s };
          S.flash = 1;
        }
      } else if (e.t === 'skill' && e.kind === 'active') {
        const s = unitOf(bt, e.src);
        if (s) { anim(S, s).atk = at; if (e.key) S.fx.push({ k: 'name', key: s.key, at, text: G.t(e.key) }); }
      } else if (e.t === 'die') {
        const d = unitOf(bt, e.who); if (d) S.fx.push({ k: 'poof', key: d.key, at });
      }
      if (G.FanModFx) G.FanModFx.onEv(S, bt, e, at);   // ModPal 장면(무적 튕김 · 재화 분수 · 깨짐)
    });
  };
  // 시계 훅(캠페인 전투): 연출 큐 + 끝나면 승리 · 패배 창
  const onBattle = (bt, evs) => {
    const V = G.FanView;
    if (!V.root || V.world.wm.wins.fantasy.min) return;
    B.feed(S, bt, evs);
    const e = evs.find(x => x.t === 'end');
    if (e) {
      S.end = { result: e.result, at: G.Clock.mono(), rewards: null };
      if (B.seen(V)) G.Clock.fanPauseUntil = G.Clock.mono() + END_SHOW;
    }
  };
  // 전투 장면이 실제로 보이나: 전투 탭 · 브라우저 탭 보임 · 창 열림(최소화 아님) · 전화기에선 맨 위 창
  B.seen = V => {
    const w = V.world, win = w.wm.wins.fantasy;
    if (V.tab !== 'battle' || document.hidden || !win || !win.open || win.min) return false;
    return !G.WM.isMobile() || G.WM.top(w.wm) === 'fantasy';
  };
  const anim = (S, u) => S.anim[u.key] || (S.anim[u.key] = { atk: -1e9, hit: -1e9 });
  // 떠오르는 숫자: 같은 유닛에 0.45초 안에 겹치면 빈 줄(lane)을 골라 위 · 옆으로 비킨다(최대 5줄)
  const LANES = [[0, 0], [1, 0.6], [-1, 0.6], [0, 1.2], [1, 1.8]];   // 줄마다 [옆(글자 폭 단위), 위(글자 크기 단위)]
  const pop = (S, u, at, text, color, size, crit) => {
    const near = S.pops.filter(p => p.key === u.key && Math.abs(p.at - at) < 450);
    let lane = 0; while (lane < 4 && near.some(p => p.lane === lane)) lane++;
    S.pops.push({ key: u.key, at, text, color, size, crit: !!crit, lane, dx: (Math.random() - 0.5) * 8 });
  };
  const resetFor = (S, bt) => { S.bt = bt; S.anim = {}; S.pops = []; S.fx = []; S.cut = null; S.ptSig = null; S.mfx = null; };

  // 시계에서 온 결과(클리어 보상)
  B.onResult = (V, e) => {
    if ((e.type === 'fanClear' || e.type === 'fanFarm') && S.end && S.end.result === 'win') S.end.rewards = e.rewards;
    if (e.type === 'fanClear' && e.rewards) V.dirty();
    if (e.type === 'fanFallback') { if (B.seen(V)) V.toast(G.t('fan.ui.fallback', { stage: e.from, to: e.to })); V.dirty(); }
    if (e.type === 'fanChallenge') { if (B.seen(V)) V.toast(G.t('fan.ui.challengeGo', { stage: e.stage })); V.dirty(); }
    // 가짜 결제 팝업: 앞에서 져서 물러남 · 새 장. 승패 창이 지나간 뒤에 띄운다(전투는 그대로 돈다)
    const ev = G.Fan.offerEvent(e);
    if (ev && G.FanShopView) setTimeout(() => G.FanShopView.offer(V, ev), END_SHOW + 150);
  };

  // ── 그리기 ──
  // 장면 그리기: Sc = 장면 상태, cv = 캔버스, bt = 전투(없으면 배경만), ch = 배경 색(장)
  B.paint = (Sc, cv, bt, ch, now) => {
    const S = Sc, Bg = G.FanBattleBg;
    const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d');
    if (bt && bt !== S.bt) resetFor(S, bt);
    Bg.paintBack(g, W, H, ch, now);   // 하늘 · 구름 · 먼 층 · 중간 층 · 땅(장마다 테마)
    if (G.FanModFx) G.FanModFx.paintBg(g, W, H, dpr, now);   // ModPal 배속: 빨리 흐르는 구름
    if (!bt) { Bg.paintFront(g, W, H, ch, now); return; }
    const size = Bg.unitSize(W, H), t = now / 1000;
    S.top = S.top || {};
    // 그림자 → 유닛(발이 아래쪽인 쪽이 앞). 위쪽(먼) 칸일수록 조금 작게
    const list = bt.units.map(u => ({ u, p: Bg.slot(u.pos, u.side, W, H) })).sort((a, b) => a.p.y - b.p.y);
    for (const { u, p } of list) {
      const x = p.x, y = p.y, a = anim(S, u), dir = u.side === 'a' ? 1 : -1;
      const sz = Math.round(size * p.d / 2) * 2;
      const atkK = Math.max(0, 1 - (now - a.atk) / 260), hitK = Math.max(0, 1 - (now - a.hit) / 220);
      const lunge = (now >= a.atk ? Math.sin(Math.min(1, (now - a.atk) / 260) * Math.PI) : 0) * sz * 0.22 * dir;
      const shake = now >= a.hit && hitK > 0 ? Math.sin(now / 18) * 3 * dpr * hitK : 0;
      const pose = !u.alive ? 'dead' : (now >= a.hit && hitK > 0.3) ? 'hit' : (now >= a.atk && atkK > 0) ? 'attack' : 'idle';
      // 부드러운 그림자(공격으로 나서면 같이 움직인다)
      const sx = x + lunge * 0.8;
      g.fillStyle = 'rgba(10,15,40,.16)'; g.beginPath(); g.ellipse(sx, y, sz * 0.34, sz * 0.095, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(10,15,40,.2)'; g.beginPath(); g.ellipse(sx, y, sz * 0.22, sz * 0.06, 0, 0, 7); g.fill();
      let img = null;
      // 영웅 모양: 아군 + 결투장의 적 영웅(왼쪽을 보게 뒤집는다)
      const heroish = u.side === 'a' || (!FD.MONSTERS[u.ref] && !FD.BOSSES[u.ref] && !!FD.HERO[u.ref]);
      if (heroish) img = G.FanArt.hero(u.ref, pose, pose === 'attack' ? 1 - atkK : t + u.i * 0.37, sz * 1.25);
      else img = G.FanArt.monster(u.ref, pose, t + u.i * 0.29, Math.round(sz * 1.1));
      let top = y - sz;
      if (img) {
        const iw = img.width, ih = img.height;
        top = y - ih * (heroish ? 0.88 : 0.95);
        if (G.FanModFx && G.FanModFx.drawUnit(g, img, u, x + lunge + shake, top, iw, ih, heroish && u.side !== 'a', dir, sz, dpr, now, lunge)) { /* ModPal 잔상 · RGB 갈라짐 */ }
        else if (heroish && u.side !== 'a') {
          g.save(); g.translate(x + lunge + shake, 0); g.scale(-1, 1);
          g.drawImage(img, -iw / 2, top, iw, ih); g.restore();
        } else g.drawImage(img, x - iw / 2 + lunge + shake, top, iw, ih);
      }
      // 머리 위(막대 · 숫자 자리): 영웅은 그림 안 여백이 커서 몸 크기로
      const head = heroish ? y - sz * 0.98 : (img ? top + img.height * 0.06 : y - sz);
      S.top[u.key] = head;
      if (u.alive) {
        const by = head - 4 * dpr;
        bars(g, u, x, by, sz, dpr);
        if (G.FanModFx) G.FanModFx.paintBar(g, u, x, by, sz, dpr, now);
      }
    }
    Bg.paintFront(g, W, H, ch, now);   // 구석 소품 · 떠다니는 입자(유닛 앞)
    if (G.FanModFx) G.FanModFx.paint(g, bt, W, H, size, dpr, now, slotXY);
    if (G.FanModFx) G.FanModFx.paintFx(S, cv, g, bt, W, H, size, dpr, now, slotXY);   // ModPal 파티클 · 흐름선
    const headOf = (u, y) => (S.top[u.key] != null ? S.top[u.key] : y - size);
    // 효과: 베기 · 사라짐 · 스킬 이름
    S.fx = S.fx.filter(f => now - f.at < 600);
    for (const f of S.fx) {
      if (now < f.at) continue;
      const u = unitOf(bt, f.key); if (!u) continue;
      const [x, y] = slotXY(u, W, H), k = (now - f.at) / 600;
      if (f.k === 'slash' && k < 0.45) {
        const r = size * (0.28 + k), cy = y - size * 0.45;
        g.strokeStyle = f.crit ? 'rgba(255,225,80,' + (1 - k * 2) + ')' : 'rgba(255,255,255,' + (1 - k * 2) + ')'; g.lineWidth = (f.crit ? 6 : 4) * dpr;
        g.beginPath(); g.moveTo(x - r * 0.6, cy - r * 0.6); g.lineTo(x + r * 0.6, cy + r * 0.6); g.stroke();
      } else if (f.k === 'poof') {
        g.fillStyle = 'rgba(255,255,255,' + (0.7 * (1 - k)) + ')';
        for (let i = 0; i < 6; i++) { const an = i * 1.05; g.beginPath(); g.arc(x + Math.cos(an) * size * 0.4 * k, y - size * 0.3 + Math.sin(an) * size * 0.25 * k, size * 0.1 * (1 - k * 0.5), 0, 7); g.fill(); }
      } else if (f.k === 'name') {
        text(g, f.text, x, headOf(u, y) - 14 * dpr - k * 10 * dpr, 12 * dpr, '#fff7b0', 1 - k);
      }
    }
    // 피해 숫자: 한 유닛에 겹쳐 뜨면 줄(lane)을 나눠 위 · 옆으로 비킨다
    S.pops = S.pops.filter(p => now - p.at < POP);
    for (const p of S.pops) {
      if (now < p.at) continue;
      const u = unitOf(bt, p.key); if (!u) continue;
      const [x, y] = slotXY(u, W, H), k = (now - p.at) / POP;
      const px = Math.round(16 * dpr * p.size * Math.min(1.25, Math.max(0.85, size / (78 * dpr))));
      const sc = k < 0.1 ? 1 + (p.crit ? 0.9 : 0.5) * (1 - k / 0.1) : 1;
      const rise = (1 - Math.pow(1 - Math.min(1, k / 0.6), 3)) * 26 * dpr;
      const tw = String(p.text).length * px * 0.55, ln = LANES[p.lane || 0];
      const tx = Math.min(W - tw / 2 - 2 * dpr, Math.max(tw / 2 + 2 * dpr, x + p.dx * dpr + ln[0] * (tw + 6 * dpr)));   // 옆 줄은 글자 폭만큼 비킨다(화면 안에서)
      const py = Math.max(H * 0.2 + px, headOf(u, y) - 10 * dpr - rise - ln[1] * px * 0.85);   // 위 HUD(스테이지 이름표)에 닿지 않게
      popText(g, p.text, tx, py, Math.round(px * sc), p.color, k > 0.72 ? (1 - k) / 0.28 : 1, p.crit, k);
    }
    // 궁극기 번쩍임 · 컷인
    if (S.flash > 0) { g.fillStyle = 'rgba(255,255,255,' + S.flash * 0.35 + ')'; g.fillRect(0, 0, W, H); S.flash = Math.max(0, S.flash - 0.06); }
    if (S.cut) cutIn(S, g, S.cut, now, W, H, dpr);
  };

  // Jua(Google Fonts)를 받았나: 받았으면 굵게 흉내 내지 않는다(번지지 않게)
  let juaOk = false;
  const hasJua = () => juaOk || (juaOk = typeof document !== 'undefined' && !!document.fonts && [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Jua' && f.status === 'loaded'));
  const text = (g, s, x, y, px, color, alpha) => {
    g.save(); g.globalAlpha = Math.max(0, alpha); g.font = (hasJua() ? '' : '900 ') + px + 'px Jua, NanumSquare, "Malgun Gothic", system-ui, sans-serif';   // 둥근 제목 글꼴(css --fd). 못 받았으면(file:// 오프라인) 굵은 기본 글꼴
    g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(3, px / 4); g.strokeStyle = '#1c2b5e';
    g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); g.restore();
  };
  // 피해 숫자(모바일 게임풍): 진한 테두리 + 아래 그림자 + 위가 밝은 그라데이션. 치명타는 뒤에 터지는 별
  const lite = c => { if (c[0] !== '#' || c.length !== 7) return '#ffffff'; const n = parseInt(c.slice(1), 16), m = v => Math.round(v + (255 - v) * 0.65); return `rgb(${m(n >> 16 & 255)},${m(n >> 8 & 255)},${m(n & 255)})`; };
  const popText = (g, s, x, y, px, color, alpha, crit, k) => {
    if (alpha <= 0) return;
    g.save(); g.globalAlpha = Math.min(1, alpha);
    if (crit && k < 0.45) {   // 치명타 별
      const r = px * (0.9 + k * 1.2), n = 10;
      g.fillStyle = 'rgba(255,170,40,' + (0.55 * (1 - k / 0.45)) + ')'; g.beginPath();
      for (let i = 0; i < n * 2; i++) { const an = i * Math.PI / n + k * 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(an) * rr, y - px * 0.35 + Math.sin(an) * rr * 0.75); }
      g.closePath(); g.fill();
    }
    g.font = (hasJua() ? '' : '900 ') + px + 'px Jua, NanumSquare, "Malgun Gothic", system-ui, sans-serif';
    g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = Math.max(3, px * 0.3); g.strokeStyle = 'rgba(16,14,40,.55)'; g.strokeText(s, x, y + Math.max(2, px * 0.09));   // 아래 그림자
    g.strokeStyle = crit ? '#5a1600' : '#1c1a3e'; g.strokeText(s, x, y);
    const gr = g.createLinearGradient(0, y - px * 0.8, 0, y); gr.addColorStop(0, lite(color)); gr.addColorStop(0.55, color); gr.addColorStop(1, color);
    g.fillStyle = gr; g.fillText(s, x, y); g.restore();
  };

  const bars = (g, u, x, y, size, dpr) => {
    const w = size * 0.62, hh = 6 * dpr, x0 = x - w / 2, ally = u.side === 'a', th = hh + (ally ? 4 * dpr : 0);
    const rr = (x1, y1, ww, hh2, r) => { g.beginPath(); g.roundRect ? g.roundRect(x1, y1, ww, hh2, r) : g.rect(x1, y1, ww, hh2); };
    g.fillStyle = '#1c2b5e'; rr(x0 - 1.5 * dpr, y - 1.5 * dpr, w + 3 * dpr, th + 3 * dpr, 3.5 * dpr); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; rr(x0, y, w, hh, 2 * dpr); g.fill();
    const r = Math.max(0, u.hp / u.maxHp);
    if (r > 0) {
      g.fillStyle = ally ? (r > 0.3 ? '#4fd864' : '#ffb03a') : '#ff4d63'; rr(x0, y, w * r, hh, 2 * dpr); g.fill();
      g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x0 + dpr, y + dpr, Math.max(0, w * r - 2 * dpr), 1.5 * dpr);
    }
    if (ally) { g.fillStyle = u.energy >= 1000 ? '#ffe14a' : '#46b8ff'; rr(x0, y + hh + dpr, w * Math.min(1, u.energy / 1000), 3 * dpr, 1.5 * dpr); g.fill(); }
    // 상태 점: 이로운 파랑 · 해로운 빨강(최대 4)
    const sts = u.st.slice(0, 4);
    sts.forEach((s, i) => { g.fillStyle = G.FB.DEBUFF.has(s.fx) ? '#ff5a7a' : '#5ac8ff'; g.beginPath(); g.arc(x0 + 4 * dpr + i * 8 * dpr, y - 5 * dpr, 3 * dpr, 0, 7); g.fill(); });
  };

  const cutIn = (S, g, c, now, W, H, dpr) => {
    const k = (now - c.at) / 900;
    if (k < 0) return;
    if (k > 1) { S.cut = null; return; }
    const a = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1, band = H * 0.26, y = H * 0.32;
    const slide = (1 - Math.min(1, k / 0.15)) * W * (c.side === 'a' ? -1 : 1);
    g.save(); g.globalAlpha = a; g.translate(slide, 0);
    const col = c.side === 'a' ? (FD.FACTION_META[c.u.faction] || {}).color || '#5a4fcf' : '#c0304a';
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(20,10,40,.85)'); gr.addColorStop(0.5, col); gr.addColorStop(1, 'rgba(20,10,40,.85)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, y + 12 * dpr); g.lineTo(W, y); g.lineTo(W, y + band - 12 * dpr); g.lineTo(0, y + band); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(0, y + band - 2 * dpr, W, 2 * dpr);
    const img = c.side === 'a' || (FD.HERO[c.ref] && !FD.MONSTERS[c.ref] && !FD.BOSSES[c.ref]) ? G.FanArt.portrait(c.ref, Math.round(band * 1.1)) : G.FanArt.monster(c.ref, 'attack', 0, Math.round(band * 1.1));
    const ix = c.side === 'a' ? W * 0.06 : W * 0.94 - band * 1.1;
    if (img) g.drawImage(img, ix, y - band * 0.08, band * 1.1, band * 1.1);
    text(g, c.name, c.side === 'a' ? W * 0.62 : W * 0.38, y + band * 0.62, Math.round(22 * dpr), '#fff', 1);
    g.restore();
  };

  // 캠페인 전투 그리기
  const draw = (V, now) => {
    const fan = V.world.fan, live = G.Fan.battle(fan);
    const st = FD.stageList()[Math.max(0, FD.stageIndex(fan.stage))];
    B.paint(S, S.canvas, live || S.bt, st.ch, now);
  };

  // ── DOM ──
  B.mount = (V, pane) => {
    S.canvas = h('canvas.fan-cv');
    S.banner = h('div.fan-stagebar');
    S.ctrl = h('div.fan-ctrl');
    S.chest = h('button.fan-chest', { onclick: () => G.FanMisc.supply(V) }, V.icon('chest', 'big'), h('span.cw', null, h('span.ct'), h('span.cbar', null, h('i'))));
    S.end = null;
    S.endEl = h('div.fan-end', { hidden: true });
    // 전투 기록은 메인 화면에 늘어놓지 않고 버튼 → 팝업(장면을 크게 쓴다)
    const statBtn = h('button.fan-statbtn', { onclick: () => openStats(V), title: G.t('fan.ui.bstats') }, V.icon('stats'));
    // 왼쪽 위: 스테이지 이름표 + 그 아래 ModPal 오버레이(트레이너 패널)
    // 그 아래: 둥근 바로 가기(우편 · 임무 · 출석 · 상점 · 의뢰) — 모험 탭의 같은 화면을 연다(돌아가면 전투)
    S.short = h('div.fan-short');
    const tl = h('div.fan-tl', null, S.banner, S.short, G.FanModFx ? G.FanModFx.ovEl() : null);
    const scene = h('div.fan-scene', null, S.canvas, tl, S.ctrl, S.chest, statBtn, S.endEl);
    S.act = h('div.fan-actbar');
    S.pt = h('div.fan-ptbar');
    // 졌을 때 「강해지는 법」: 장면 위 작은 팝업(장면 크기는 그대로)
    S.info = h('div.fan-binfo', { hidden: true });
    scene.append(S.info);
    S.sel = h('div.fan-stsel', { hidden: true });
    pane.append(scene, S.act, S.pt, S.sel);
    G.Clock.fanBattleHook = onBattle;
    const step = now => {
      const w = V.world, win = w.wm.wins.fantasy;
      // 화면 주사율 그대로(requestAnimationFrame). 핸드폰 · 바탕화면 창 모두 사양 단계로 프레임을 거르지 않는다(2026-12-04)
      const vis = G.Desk && G.Desk.on && V.shown ? V.shown() : !!(win && win.open && !win.min && !document.hidden);   // 책상 장면: 핸드폰 화면이 보이면
      if (vis && V.tab === 'battle') {
        draw(V, now);
        frameDom(V, w, now);
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // 프레임마다 가볍게: 초상 막대 수치 · 승패 창 · 보급함 시간
  const frameDom = (V, w, now) => {
    const fan = w.fan, bt = G.Fan.battle(fan) || S.bt;
    B.ptFrame(V, S, S.pt, bt, () => G.Fan.battle(V.world.fan));
    // 승리 · 패배 창
    const e = S.end, showing = e && (G.Clock.mono() - e.at < END_SHOW);
    const stopped = !!fan.stats.stopped;
    const key = showing ? e.result + ':' + JSON.stringify(e.rewards) : stopped ? 'stopped' : '';
    if (S.endKey !== key + G.lang) {
      S.endKey = key + G.lang;
      S.endEl.hidden = !key;
      S.endEl.className = 'fan-end' + (showing ? (e.result === 'win' ? ' won' : ' lose') : stopped ? ' lose stop' : '');   // 'win'은 바탕화면 창 규칙과 겹쳐 'won'
      if (showing) S.endEl.replaceChildren(...[h('div.big', null, G.t(e.result === 'win' ? 'fan.ui.win' : 'fan.ui.lose')),
        e.rewards ? h('div.rw', null, ...Object.keys(e.rewards).filter(k => e.rewards[k] > 0).map(k => {
          const mx = G.FanModFx && (k === 'gold' || k === 'xp') ? G.FanModFx.now()[k] : 0;   // ModPal 배수가 붙은 보상
          return h('span.fan-cost' + (mx ? '.modded' : ''), null, V.icon(V.CUR_ICON[k] || 'weapon'), '+' + V.fmt(e.rewards[k]), mx ? h('i.fan-modx', null, '×' + mx) : null);
        })) : null].filter(Boolean));
      else if (stopped) S.endEl.replaceChildren(h('div.big', null, G.t(G.Fan.allCleared(fan) ? 'fan.ui.allClear' : 'fan.ui.lose')),
        h('button.fan-btn.y', { onclick: () => { G.Fan.restart(fan); S.end = null; V.dirty(); } }, G.t('fan.ui.retryNow')));
    }
    // 보급함
    if (now - (S.lastChest || 0) > 500) {
      S.lastChest = now;
      const p = G.Fan.supplyPending(fan, G.FanView.gnow(), G.Clock.fanMods(V.world, Date.now()));
      S.chest.querySelector('.ct').textContent = V.dur(p.sec);
      S.chest.querySelector('.cbar i').style.width = (100 * p.sec / G.Fan.SUPPLY.cap) + '%';
      S.chest.classList.toggle('glow', p.sec >= 1800);
      S.chest.classList.toggle('full', p.sec >= G.Fan.SUPPLY.cap);
      const ix = G.FanModFx ? G.FanModFx.now().idle : 0;   // ModPal 방치 보상 배수
      S.chest.dataset.mod = ix ? '×' + ix : '';
    }
    // 전투 통계(0.5초마다)
    if (bt && now - S.lastStats > 500 && S.statsEl && !V.busy()) { S.lastStats = now; S.statsEl.replaceChildren(...statRows(V, bt)); }
  };

  // 초상 막대(에너지 · 수동 궁극기): Sc = 장면 상태(서명 보관), el = 막대, live() = 지금 궁극기를 쓸 전투
  B.ptFrame = (V, Sc, el, bt, live) => {
    const ptSig = (bt ? bt.seed + ':' + bt.allies.map(u => u.ref).join() : '') + G.lang + (V.partsTick || 0);
    if (Sc.ptSig !== ptSig) { Sc.ptSig = ptSig; buildPortraits(V, el, bt, live); }
    if (bt) el.querySelectorAll('.fan-pt').forEach((pe, i) => {
      const u = bt.allies[i]; if (!u) return;
      pe.querySelector('.hp i').style.width = (100 * Math.max(0, u.hp / u.maxHp)) + '%';
      pe.querySelector('.en i').style.width = (100 * Math.min(1, u.energy / 1000)) + '%';
      const ready = u.alive && u.energy >= 1000 && !bt.result;
      pe.classList.toggle('ready', ready); pe.classList.toggle('dead', !u.alive);
    });
  };
  const buildPortraits = (V, el, bt, liveOf) => {
    if (!bt) { el.replaceChildren(); return; }
    el.replaceChildren(...bt.allies.map((u, i) => h('button.fan-pt', {
      style: { '--fc': FD.FACTION_META[u.faction].color, '--rc': V.RAR_COLOR[(FD.HERO[u.ref] || {}).rarity] || null }, title: V.heroName(u.ref),
      onpointerdown: e => {
        e.preventDefault();
        const live = liveOf();
        if (live && G.FB.useUlt(live, i)) { e.currentTarget.classList.add('fire'); G.Sfx && G.Sfx.play('minor'); }
      },
    }, V.portrait(u.ref, 52), h('span.ult', null, G.t('fan.ui.ult')), h('span.hp', null, h('i')), h('span.en', null, h('i')))),
    // 빈 칸(영웅이 다섯보다 적을 때 — 처음 시작): 자리만 흐리게, 늘 다섯 칸
    ...Array.from({ length: Math.max(0, 5 - bt.allies.length) }, () => h('span.fan-ptx', null, '?')));
  };

  const openStats = V => {
    S.statsEl = h('div.fan-stats');
    const bt = G.Fan.battle(V.world.fan) || S.bt;
    if (bt) S.statsEl.replaceChildren(...statRows(V, bt));
    S.lastStats = performance.now();
    V.modal(h('div', null, h('div.fan-mh', null, V.icon('stats', 'big'), h('b', null, G.t('fan.ui.bstats'))), S.statsEl),
      { onClose: () => { S.statsEl = null; } });
  };
  const statRows = (V, bt) => {
    const st = G.FB.stats(bt).allies, max = Math.max(1, ...st.map(r => Math.max(r.dmg, r.heal, r.taken)));
    return st.map(r => h('div.fan-srow', null, V.portrait(r.ref, 26), h('div.sb', null,
      h('div.l', null, h('b', null, V.heroName(r.ref)), h('span', null, V.icon('battle'), V.fmt(r.dmg), V.icon('heart'), V.fmt(r.heal), V.icon('shield'), V.fmt(r.taken))),
      h('div.bar.d', null, h('i', { style: { width: 100 * r.dmg / max + '%' } })),
      h('div.bar.h', null, h('i', { style: { width: 100 * r.heal / max + '%' } })))));
  };

  // ── 서명이 바뀔 때만: 스테이지 띠 · 조작 버튼 · 아래 정보 ──
  B.render = (V, w) => {
    const fan = w.fan, a = fan.auto, U = fan.unlocked;
    const st = FD.stageList()[Math.max(0, FD.stageIndex(fan.stage))];
    const tp = G.Fan.teamPower(fan), rp = FD.stagePower(fan.stage);
    const farming = FD.stageIndex(fan.stage) <= FD.stageIndex(fan.best) && !a.push;
    const retryLeft = farming && fan.stats.fallback && a.retryEvery && G.Fan.frontier(fan) ? Math.max(1, G.Fan.FARM.retryEvery - (fan.stats.farmN || 0)) : null;
    V.rebuild(S.banner, JSON.stringify([G.lang, fan.stage, tp, rp, farming, retryLeft]), () => [
      h('div.sn', null, h('b', null, fan.stage), G.t('fan.ch.' + st.ch), st.boss ? h('span.tag.boss', null, G.t('fan.ui.boss')) : st.elite ? h('span.tag', null, G.t('fan.ui.elite')) : null),
      h('div.sp' + (tp >= rp ? '.ok' : '.low'), null, '⚡' + V.fmt(tp) + ' / ' + V.fmt(rp)),
      farming ? h('div.farm', null, G.t('fan.ui.farming'), retryLeft != null ? ' · ' + G.t('fan.ui.retryIn', { n: retryLeft }) : null) : null,
    ]);
    const tog = (on, label, fn, locked, title, cls) => h('button.fan-tog' + (on ? '.on' : '') + (locked ? '.locked' : '') + (cls ? '.' + cls : ''), { onclick: fn, title }, locked ? V.icon('lock') : null, label);
    V.rebuild(S.ctrl, JSON.stringify([G.lang, G.Fan.speedMul(fan, G.Clock.fanMods(V.world, Date.now())), a.ult, a.retryEvery, U.autoUlt]), () => [
      tog(G.Fan.speedMul(fan, G.Clock.fanMods(V.world, Date.now())) >= 2, '×' + G.Fan.speedMul(fan, G.Clock.fanMods(V.world, Date.now())), () => { a.speed = G.Fan.nextSpeed(fan, G.Clock.fanMods(V.world, Date.now())); V.dirty(); }, false, G.t('fan.ui.speed')),
      tog(a.ult && U.autoUlt, G.t('fan.ui.autoUlt'), () => {
        if (!U.autoUlt) { V.toast(V.lockMsg('autoUlt')); return; }
        a.ult = !a.ult; const b = G.Fan.battle(fan); if (b) b.opts.autoUlt = a.ult; V.dirty();
      }, !U.autoUlt, G.t('fan.ui.autoUltT'), 'ult'),
      tog(a.retryEvery, G.t('fan.ui.retryEvery'), () => { a.retryEvery = !a.retryEvery; V.dirty(); }, false, G.t('fan.ui.retryEveryT', { n: G.Fan.FARM.retryEvery })),
    ]);
    // 바로 가기: 열린 것만. 우편은 받을 수, 나머지는 빨간 점
    const ad = G.FanAdv.dots(fan), mails = G.Fan.mailPending(fan);
    const SHORT = [['mail', 'mail'], ['tasks', 'tasks'], ['checkin', 'checkin'], ['shop', 'shop'], ['quests', 'quests', 'quests']]
      .filter(x => !x[2] || U[x[2]]);
    V.rebuild(S.short, JSON.stringify([G.lang, SHORT.map(x => x[0]), SHORT.map(x => ad[x[0]]), mails]), () => SHORT.map(([id, ic]) =>
      h('button.fan-sc' + (ad[id] ? '.dot' : ''), { 'data-sc': id, title: G.t('fan.adv.' + id), onclick: () => G.FanAdv.open(V, id, null, 'battle') },
        h('span.ring', null, V.gem(ic)),
        id === 'mail' && mails ? h('span.n', null, mails > 99 ? '99+' : String(mails)) : null,
        h('span.lb', null, G.t(id === 'quests' ? 'fan.sc.quests' : 'fan.adv.' + id)))));
    // 행동 줄: 스테이지 선택 · 자동 진행 스위치 · (자동 진행이 꺼져 있고 앞이 남았으면) 보스 도전
    const fr = G.Fan.frontier(fan);
    V.rebuild(S.act, JSON.stringify([G.lang, a.push, fr]), () => [
      h('button.fan-btn.b.sm.stbtn', { onclick: () => { B.page = 'ch'; V.dirty(); } }, V.icon('map'), G.t('fan.ui.stages')),
      h('button.fan-sw' + (a.push ? '.on' : ''), { role: 'switch', 'aria-checked': String(!!a.push), title: G.t('fan.ui.pushT'),
        onclick: () => { G.Fan.setPush(fan, !a.push); V.dirty(); } }, h('span.kn'), h('span.lb', null, G.t('fan.ui.push'))),
      !a.push && fr ? h('button.fan-btn.y.chal', { onclick: () => { if (G.Fan.challenge(fan)) { B.page = null; V.dirty(); } } }, V.icon('battle'), G.t('fan.ui.challenge'), h('span.to', null, fr)) : null,
    ]);
    renderSel(V, fan);
    const lostLast = !!fan.stats.stopped || (fan.stats.tries || 0) > 0 || !!fan.stats.fallback;
    // 강해지는 법: 졌을 때만, 첫 조언 한 줄 + 전체 보기(팝업) · 닫기(조언이 바뀌면 다시 뜬다)
    const tipKey = lostLast ? JSON.stringify([fan.stats.stopped, U.rush, G.FanMisc.tipSig(fan)]) : '';
    S.info.hidden = !lostLast || S.tipHide === tipKey;
    V.rebuild(S.info, JSON.stringify([G.lang, tipKey, V.partsTick]), () => {
      if (!lostLast) return [];
      const card = G.FanMisc.tips(V, w);
      const head = card.querySelector('.fan-h');
      head.append(
        h('button.fan-tipx.more', { title: G.t('fan.ui.howStrong'), onclick: () => {
          // 조언의 버튼(편성 · 장비 등)을 누르면 팝업도 닫는다
          const close = V.modal(h('div', { onclick: e => { if (e.target.closest('button')) close(); } }, G.FanMisc.tips(V, V.world)));
        } }, '⋯'),
        h('button.fan-tipx', { title: '×', onclick: () => { S.tipHide = tipKey; S.info.hidden = true; } }, '×'));
      return [card];
    });
  };

  // ── 스테이지 선택: 장 목록(B.page = 'ch') → 스테이지 칸(B.page = 장 번호). 깬 곳은 눌러 거기서 반복, 앞은 도전 ──
  B.page = null;
  B.home = () => { B.page = null; };
  const head = (V, title, back, backLabel) => h('div.fan-sthead', null,
    h('button.fan-btn.b.sm', { onclick: back }, V.icon('back'), backLabel || null), h('b', null, title));
  const chapterList = (V, fan, L, bi, fi) => {
    const curCh = L[Math.max(0, FD.stageIndex(fan.stage))].ch, rows = [];
    for (let ch = 1, i0 = 0; ch <= FD.CHAPTERS; ch++) {
      const n = FD.chapterSize(ch), first = i0; i0 += n;
      const done = Math.max(0, Math.min(n, bi - first + 1)), locked = first > fi;
      rows.push(h('button.fan-chrow' + (locked ? '.lock' : '') + (done === n ? '.done' : '') + (ch === curCh ? '.here' : ''), {
        onclick: () => { if (locked) { V.toast(G.t('fan.ui.stLocked')); return; } B.page = ch; V.dirty(); },
      }, h('span.no', null, String(ch)),
      h('span.nm', null, h('b', null, G.t('fan.ch.' + ch)), h('span.bar', null, h('i', { style: { width: (100 * done / n) + '%' } }))),
      h('span.ct', null, locked ? V.icon('lock') : done === n ? V.icon('star') : done + '/' + n)));
    }
    return [head(V, G.t('fan.ui.stageSel'), () => { B.page = null; V.dirty(); }), h('div.fan-sub.hint', null, G.t('fan.ui.farmHint')), h('div.fan-chlist', null, ...rows)];
  };
  const stageGrid = (V, fan, ch, L, bi, fi) => {
    const tiles = L.filter(s => s.ch === ch).map(s => {
      const i = FD.stageIndex(s.id), done = i <= bi, front = i === fi, cur = s.id === fan.stage, best = s.id === fan.best;
      const cls = (done ? '.done' : front ? '.front' : '.lock') + (cur ? '.cur' : '') + (s.boss ? '.boss' : s.elite ? '.elite' : '');
      return h('button.fan-st' + cls, {
        title: s.id + (s.boss ? ' · ' + G.t('fan.ui.boss') : s.elite ? ' · ' + G.t('fan.ui.elite') : ''),
        onclick: () => {
          if (done) { if (G.Fan.selectStage(fan, s.id)) { B.page = null; V.toast(G.t('fan.ui.farmTo', { stage: s.id })); V.dirty(); } }
          else if (front) { if (G.Fan.challenge(fan)) { B.page = null; V.dirty(); } }
          else V.toast(G.t('fan.ui.stLocked'));
        },
      }, s.boss ? V.icon('crown', 'ic') : s.elite ? V.icon('star', 'ic') : null,
      h('b', null, String(s.st)),
      !done && !front ? V.icon('lock', 'lk') : null,
      best ? V.icon('flag', 'bf') : null,
      cur ? h('span.mk.cur', null, G.t('fan.ui.stCur')) : front ? h('span.mk.front', null, G.t('fan.ui.stFront')) : best ? h('span.mk.best', null, G.t('fan.ui.stBest')) : null);
    });
    return [head(V, G.t('fan.ui.chN', { n: ch }) + ' · ' + G.t('fan.ch.' + ch), () => { B.page = 'ch'; V.dirty(); }, G.t('fan.ui.chapters')), h('div.fan-stgrid', null, ...tiles)];
  };
  const renderSel = (V, fan) => {
    S.sel.hidden = !B.page;
    if (!B.page) return;
    const L = FD.stageList(), bi = FD.stageIndex(fan.best), fr = G.Fan.frontier(fan), fi = fr ? FD.stageIndex(fr) : L.length;
    V.rebuild(S.sel, JSON.stringify([G.lang, B.page, fan.best, fan.stage]), () => (B.page === 'ch' ? chapterList(V, fan, L, bi, fi) : stageGrid(V, fan, B.page, L, bi, fi)), String(B.page));
  };
})();
