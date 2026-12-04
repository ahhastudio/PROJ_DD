'use strict';
// ModPal(트레이너)이 방치 용사단에 「주입」한 효과를 화면에 보이게 하는 연출. 규칙은 건드리지 않고 mods만 읽는다.
// 말투: ModPal 초록(#3ddc97) + 살짝 깨지는 글리치 + MOD 딱지 — 원래 게임 효과와 한눈에 구분되게.
G.FanModFx = G.FanModFx || {};
(() => {
  const FX = G.FanModFx, ORDER = ['speed', 'gold', 'xp', 'idle', 'enemyHp', 'god', 'ult', 'ks', 'feed', 'coin', 'ssr', 'vip', 'duel', 'journal', 'pay'];

  // ── 순수(시험됨): mods → 효과 값. 꺼진 효과는 0 / false ──
  FX.state = m => {
    const up = k => { const v = m.mul(k); return v > 1 ? v : 0; };
    const sp = Math.max(up('gameSpeed'), up('battleSpeed'));
    const eh = m.mul('enemyHp');
    const dn = k => { const v = m.mul(k); return v > 0 && v < 1 ? v : 0; };
    return { speed: sp, sid: up('gameSpeed') >= up('battleSpeed') ? 'gameSpeed' : 'battleSpeed', gold: up('gold'), xp: up('xp'), idle: up('idle'), enemyHp: eh < 1 ? eh : 0, god: m.flag('godMode'), ult: m.flag('ultInstant'),
      ks: dn('ksCost'), feed: dn('feedCost'), coin: up('modeCoin'), ssr: m.flag('ssr100'), vip: m.flag('vipEdit'), duel: m.flag('duelWin') ? 'duelWin' : m.flag('duelTop') ? 'duelTop' : false, journal: m.flag('journalPremium'), pay: m.flag('payBypass') };
  };
  FX.active = m => { const st = FX.state(m); return ORDER.filter(k => !!st[k]); };
  FX.added = (prev, cur) => cur.filter(k => !prev.includes(k));
  const pct = v => '−' + Math.round((1 - v) * 100) + '%';
  const coin = s => (s.coin ? 'MOD ×' + s.coin : '');
  FX.cardTags = s => ({ delve: coin(s), hunt: coin(s), duel: coin(s) || (s.duel ? 'MOD' : ''),
    familiar: s.feed ? 'MOD ' + pct(s.feed) : '', journal: s.journal ? 'MOD' : '', vip: s.vip ? 'MOD' : '' });
  // ── 크게 보이기(순수 · 시험됨): 오버레이 줄 · 주입 머리글 · 파티클 수 · 배속 세기 ──
  const FID = { gold: 'gold', xp: 'xp', idle: 'idle', enemyHp: 'enemyHp', god: 'godMode', ult: 'ultInstant', ks: 'ksCost', feed: 'feedCost', coin: 'modeCoin', ssr: 'ssr100', vip: 'vipEdit', journal: 'journalPremium', pay: 'payBypass' };
  const fid = (k, s) => (k === 'speed' ? s.sid : k === 'duel' ? s.duel : FID[k]);
  const val = (k, s) => { const v = s[k]; return v === true || typeof v === 'string' ? 'ON' : v < 1 ? pct(v) : '×' + v; };
  FX.lineText = (k, s) => G.t('mp.f.' + fid(k, s)) + ' ' + val(k, s);
  FX.lines = s => ORDER.filter(k => !!s[k]).map(k => ({ k, text: FX.lineText(k, s) }));
  FX.injectHead = (keys, s) => G.t(keys.length === 1 ? 'fan.mod.inject1' : 'fan.mod.injectN', { x: keys.length === 1 ? FX.lineText(keys[0], s) : '', n: keys.length });
  FX.CAP = 120; FX.CAP_KILL = 24;   // 파티클: 화면 전체 상한 · 적 하나 죽을 때 상한
  FX.burstCount = mul => (mul > 0 ? Math.min(FX.CAP_KILL, Math.round(4 + mul * 2)) : 0);
  FX.room = (live, want) => Math.max(0, Math.min(want, FX.CAP - live));
  FX.speedFx = sp => (sp > 0 ? { k: Math.min(1, 0.25 + sp / 10), trails: sp >= 5 ? 3 : 2 } : { k: 0, trails: 0 });
  // 할인된 값: 원래 값에 줄을 긋고 초록 새 값(원래 = mods 없이 잰 값)
  FX.was = (V, orig, now) => orig > now ? G.h('s.fan-was', null, V.fmt(orig)) : null;

  // ── 화면 ──
  let prev = null, st = FX.state({ mul: () => 1, flag: () => false });
  FX.now = () => st;
  // 매 그리기마다(가볍게): 바뀌었을 때만 root class · 값을 고치고, 새로 켜진 게 있으면 주입 연출
  FX.frame = (V, w) => {
    if (!V.root) return;
    const m = G.Clock.fanMods(w, Date.now());
    st = FX.state(m);
    const act = FX.active(m), sig = act.map(k => k + st[k]).join();
    // 탐지 게이지가 경고선(70) 이상: 창 가장자리가 붉게 깜빡인다(들킬 것 같다)
    const mp = w.mp2, hot = !!(mp && mp.on && mp.on.master && G.MP && mp.gauge >= G.MP.CFG.warn);
    V.root.classList.toggle('mod-hot', hot);
    // 모험 카드 딱지(카드는 자주 다시 만들어지므로 매번): 모드 코인 ×N · 먹이 −% · 일지 · VIP · 결투
    const tags = FX.cardTags(st);
    for (const el of V.root.querySelectorAll('.fan-advcard[data-ac]')) { const t = tags[el.dataset.ac] || ''; if (el.dataset.mod !== t) el.dataset.mod = t; }
    // 배속 단추는 신호가 바뀔 때 다시 만들어지므로 딱지 값은 매번 단다
    const tg = V.root.querySelector('.fan-ctrl .fan-tog');
    if (tg && tg.dataset.mod !== (st.speed ? '×' + st.speed : '')) tg.dataset.mod = st.speed ? '×' + st.speed : '';
    overlay(V, act, sig);
    if (FX.sig === sig) return;
    FX.sig = sig;
    for (const k of ORDER) V.root.classList.toggle('mod-' + k, !!st[k]);
    V.root.style.setProperty('--mod-speed', st.speed ? String(Math.min(3, 0.6 + st.speed / 4)) : '0');
    const add = prev ? FX.added(prev, act) : [];
    if (add.length) FX.inject(V, add);
    prev = act;
  };

  // 오버레이(게임 안 트레이너 패널): 스테이지 이름표 아래. 켜진 효과마다 한 줄, 바뀌면 펼쳐지고 4초 뒤 머리줄만
  FX.OV_OPEN = 4000;
  let ov = null, ovSig = null, ovFx = null, ovT = 0;
  FX.ovEl = () => G.h('div.fan-modov', { hidden: true, role: 'button', tabindex: '0', title: G.t('fan.mod.ovT'),
    onclick: e => { e.stopPropagation(); clearTimeout(ovT); e.currentTarget.classList.toggle('open'); },
    onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } } });
  const overlay = (V, act, sig) => {
    if (!ov || !ov.isConnected) { ov = V.root.querySelector('.fan-modov'); ovSig = ovFx = null; if (!ov) return; }
    const full = G.lang + '|' + sig;
    if (ovSig === full) return;
    ovSig = full;
    ov.hidden = !act.length;
    ov.title = G.t('fan.mod.ovT');
    const L = FX.lines(st);
    ov.replaceChildren(G.h('div.hd', null, G.h('b', null, 'ModPal'), G.h('i', null, '▶'), G.h('span', null, String(L.length))),
      ...L.map(l => G.h('div.ln', { 'data-k': l.k }, l.text)));
    if (ovFx !== sig) {   // 효과가 바뀌었을 때만 펼친다(글만 바뀐 건 그대로)
      ovFx = sig;
      if (act.length) { ov.classList.add('open'); clearTimeout(ovT); ovT = setTimeout(() => ov && ov.classList.remove('open'), FX.OV_OPEN); }
    }
  };

  // 움직임 줄이기: 게임 설정이 없어서 OS 설정(prefers-reduced-motion)을 따른다
  FX.calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 주입 순간: 창 전체가 RGB로 갈라지고 가로로 찢긴 띠 + 가운데 큰 글씨(「골드 배율 ×5 주입」) + 효과음. keys 없으면(한 번 쓰는 기능) 지직만
  FX.INJ_MS = 1000;
  FX.inject = (V, keys) => {
    const r = V.root; if (!r) return;
    const ms = keys && keys.length ? FX.INJ_MS : 700;
    r.style.setProperty('--inj-ms', ms + 'ms');
    r.classList.remove('fan-inject'); void r.offsetWidth; r.classList.add('fan-inject');
    clearTimeout(FX.injT); FX.injT = setTimeout(() => r.classList.remove('fan-inject'), ms);
    if (G.Sfx) G.Sfx.play('glitch');
    if (!keys || !keys.length) return;
    const old = r.querySelector('.fan-injbig'); if (old) old.remove();
    const head = FX.injectHead(keys, st);
    const bands = FX.calm() ? [] : Array.from({ length: 7 }, (_, i) => G.h('i', { style: {
      top: (6 + i * 13 + Math.random() * 6).toFixed(1) + '%', height: (2 + Math.random() * 5).toFixed(1) + '%',
      animationDelay: (Math.random() * 0.35).toFixed(2) + 's', '--tx': ((Math.random() < .5 ? -1 : 1) * (12 + Math.random() * 30)).toFixed(0) + 'px' } }));
    const host = G.h('div.fan-injbig', null, ...bands, G.h('b', { 'data-t': head }, head),
      G.h('small', null, keys.slice(0, 4).map(k => FX.lineText(k, st)).join(' · ')));
    r.append(host);
    setTimeout(() => host.remove(), ms + 150);
  };
  // 한 번 쓰는 기능(퀘스트 · 스테이지 건너뛰기 · 조각): 주입 + 초록 코드 조각이 쏟아진다
  FX.burst = id => {
    const V = G.FanView; if (!V || !V.root) return;
    FX.inject(V);
    const host = G.h('div.fan-modburst');
    const glyph = id === 'shards' ? '◆' : id === 'stageSkip' ? '»' : '✦';
    for (let i = 0; i < 26; i++) {
      host.append(G.h('i', { text: i % 3 ? glyph : (Math.random() < .5 ? '0x' + Math.floor(Math.random() * 255).toString(16) : '+1'),
        style: { left: (Math.random() * 100) + '%', animationDelay: (Math.random() * 0.45).toFixed(2) + 's', fontSize: (12 + Math.random() * 14).toFixed(0) + 'px' } }));
    }
    host.append(G.h('b', { text: 'MOD · ' + G.t('mp.f.' + id) }));
    V.root.append(host);
    setTimeout(() => host.remove(), 1800);
  };

  // 적 체력 감소: 적 체력 바(by = bars()와 같은 자리) 위에 초록 줄무늬가 깜빡이며 어긋나고 HP×값이 뜬다
  FX.paintBar = (g, u, x, by, size, dpr, now) => {
    if (!st.enemyHp || u.side === 'a') return;
    const t = now / 1000, bw = size * 0.62, jit = (Math.sin(t * 23 + u.i * 7) > 0.6 ? 3 : 0) * dpr;
    g.fillStyle = 'rgba(61,220,151,' + (0.55 + 0.25 * Math.sin(t * 9 + u.i)) + ')';
    for (let k = 0; k < 3; k++) g.fillRect(x - bw / 2 + jit + k * bw * 0.36, by + (k % 2) * 3 * dpr, bw * 0.2, 2 * dpr);
    g.strokeStyle = 'rgba(61,220,151,.9)'; g.lineWidth = 1.5 * dpr; g.strokeRect(x - bw / 2 - 2 * dpr + jit, by - 2 * dpr, bw + 4 * dpr, 10 * dpr);
    g.font = 'bold ' + Math.round(9 * dpr) + 'px ui-monospace, monospace'; g.textAlign = 'center';
    g.fillStyle = '#3ddc97'; g.fillText('HP×' + st.enemyHp, x + jit, by - 4 * dpr);
  };
  // 캔버스(전투 장면): 무적 = 아군 둘레 초록 방패 막
  FX.paint = (g, bt, W, H, size, dpr, now, xy) => {
    if (!bt || !st.god) return;
    const t = now / 1000;
    for (const u of bt.units) {
      if (!u.alive) continue;
      const [x, y] = xy(u, W, H);
      if (st.god && u.side === 'a') {
        const r = size * 0.5, cy = y - size * 0.42, a = 0.35 + 0.15 * Math.sin(t * 4 + u.i);
        const gr = g.createRadialGradient(x, cy, r * 0.55, x, cy, r);
        gr.addColorStop(0, 'rgba(61,220,151,0)'); gr.addColorStop(0.8, 'rgba(61,220,151,' + (a * 0.5) + ')'); gr.addColorStop(1, 'rgba(160,255,210,' + a + ')');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x, cy, r * 0.8, r, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(190,255,225,' + (a + 0.2) + ')'; g.lineWidth = 1.5 * dpr;
        g.beginPath(); g.ellipse(x, cy, r * 0.8, r, 0, 0, 7); g.stroke();
      }
    }
  };
})();
