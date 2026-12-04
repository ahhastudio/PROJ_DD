'use strict';
// 개발 도구 템포(2026-12-03 설계서 1차) — 「새로운 것」 · 「큰 순간」 가려내기 · 글 · 카드 줄 세우기. DOM 없음.
//   Dev.novOf(w, e)      사건 하나 → 새로운 것 { k, kind, id, big, ... } | null. 처음 한 번만(dev.nov에 적는다)
//     kind feat  트레이너 기능 첫 배포           (devDone step 1)
//          spd   게임 배속 단계 배포(×1.5 … ×8)  (devDone gameSpeed step ≥ 2) — ×2 · ×4 · ×8은 큰 순간
//          node  새 동작을 여는 노드(flag 효과) 첫 레벨 · 작업 대기열 첫 칸 · 다중 실행기 레벨마다(새 칸 = 옛 「아하」)
//          ev    사건 처음 뜸(엔딩 사건은 엔딩 화면이 따로)
//          stage 사용률 단계 1~4(5 · 25 · 50 · 75%) — 모두 큰 순간. 단계 5(100%)는 엔딩 화면
//          env   내 PC(env.js): 큰 부품 구매(사양 업그레이드 · 개발 속도 ×10)는 큰 순간, 소품(누적 매출)은 작은 것
//          part  큰 부품이 나옴(누적 매출 — 살 수 있게 될 뿐, 느려지는 것 없음) — 작은 것. 사면 위 env 큰 순간
//          pb    본편 플레이어 수 단계 1~7(누적 매출, env.js Dev.PB) — 큰 순간
//   Dev.novText(w, it)   → { title, hint } 「무엇이 · 뭘 하면 되는지」 한 줄씩
//   Dev.novQueue/novPush/novNext  화면 줄: 큰 순간 먼저 하나씩, 작은 것은 카드 하나에 NOV_PER개까지 묶는다
//   Dev.novGaps(times, from, to)  시각 목록의 공백(봇 · 시험용)
// 2차(사양 업그레이드)는 kind 'env'로 같은 줄 · 같은 연출(G.DevBig)을 쓴다.
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev;
  Dev.NOV_SPD_BIG = [2, 4, 8];
  Dev.NOV_PER = 3;
  const NODE_EXTRA = { 'ana.queue': [1], 'ana.multi': [1, 2, 3] };
  const STAGE_PCT = [0, 5, 25, 50, 75, 100];

  // 그 노드의 어느 레벨이 새로운 것인가(없으면 null)
  Dev.novNodeLv = id => {
    if (NODE_EXTRA[id]) return NODE_EXTRA[id];
    const n = Dev.NODE && Dev.NODE[id];
    return n && id !== 'core.laptop' && n.eff.some(e => e.flag) ? [1] : null;
  };

  const seenOf = dev => { if (!dev.nov || typeof dev.nov !== 'object' || Array.isArray(dev.nov)) dev.nov = {}; return dev.nov; };
  const first = (dev, k) => { const s = seenOf(dev); if (s[k]) return false; s[k] = 1; return true; };

  Dev.novOf = (w, e) => {
    const dev = w && w.dev;
    if (!dev || !e || typeof e !== 'object') return null;
    let it = null;
    if (e.type === 'devDone' && Dev.PROJ[e.id]) {
      if (e.step === 1) it = { k: 'feat:' + e.id, kind: 'feat', id: e.id, big: false };
      else if (e.id === 'gameSpeed') {
        const f = G.MP && G.MP.feat ? G.MP.feat('gameSpeed') : null, x = f ? f.steps[e.step - 1] : e.step;
        it = { k: 'spd:' + e.step, kind: 'spd', id: e.id, step: e.step, x, big: Dev.NOV_SPD_BIG.includes(x) };
      }
    } else if (e.type === 'devBuy') {
      const lvs = Dev.novNodeLv(e.id);
      if (lvs && lvs.includes(e.lv)) it = { k: 'node:' + e.id + ':' + e.lv, kind: 'node', id: e.id, lv: e.lv, big: false };
    } else if (e.type === 'devEv' && Dev.EVENT && Dev.EVENT[e.id] && e.id !== 'ending') {
      if (dev.ev && dev.ev.last && dev.ev.last[e.id]) { seenOf(dev)['ev:' + e.id] = 1; return null; }   // 옛 저장: 이미 고른 사건
      it = { k: 'ev:' + e.id, kind: 'ev', id: e.id, big: false };
    } else if (e.type === 'devStage' && e.stage >= 1 && e.stage <= 4) {
      it = { k: 'stage:' + e.stage, kind: 'stage', stage: e.stage, pct: STAGE_PCT[e.stage], big: true };
    } else if (e.type === 'devPartOpen' && Dev.ENV_BY && Dev.ENV_BY[e.id] && Dev.ENV_BY[e.id].big) {
      it = { k: 'open:' + e.id, kind: 'part', id: e.id, big: false, glyph: Dev.ENV_BY[e.id].glyph };
    } else if (e.type === 'devPb' && Dev.PB && e.stage >= 1 && e.stage < Dev.PB.length) {
      it = { k: 'pb:' + e.stage, kind: 'pb', stage: e.stage, n: Dev.PB[e.stage].n, big: true };
    } else if (e.type === 'devEnv' && Dev.ENV_BY && Dev.ENV_BY[e.id]) {
      const x = Dev.ENV_BY[e.id];
      it = { k: 'env:' + e.id, kind: 'env', id: e.id, big: !!x.big, stage: e.stage | 0, glyph: x.glyph };
    }
    return it && first(dev, it.k) ? it : null;
  };
  Dev.novelties = (w, events) => { const out = []; for (const e of events || []) { const it = Dev.novOf(w, e); if (it) out.push(it); } return out; };

  // ── 글 ──
  const nodeHint = (w, id, lv) => {
    if (!Dev.explain || !w || !w.dev) return '';
    const x = Dev.explain(Dev.bumped(w, id, lv - 1), id);
    return x ? G.t(x.what.key, x.what.vars) : '';
  };
  Dev.novText = (w, it) => {
    if (!it) return { title: '', hint: '' };
    if (it.kind === 'feat') return { title: G.t('dev.nov.feat', { name: G.t('mp.f.' + it.id) }), hint: G.t(it.id === 'gameSpeed' ? 'dev.nov.feat.hSpd' : 'dev.nov.feat.h') };
    if (it.kind === 'spd') return { title: G.t(it.big ? 'dev.nov.spdBig' : 'dev.nov.spd', { x: it.x }), hint: G.t('dev.nov.spd.h', { x: it.x }) };
    if (it.kind === 'node') return { title: G.t('dev.nov.node', { name: G.t('dev.n.' + it.id) }), hint: nodeHint(w, it.id, it.lv) };
    if (it.kind === 'ev') return { title: G.t('dev.nov.ev', { name: G.t('dev.ev.' + it.id) }), hint: G.t('dev.nov.ev.h') };
    if (it.kind === 'stage') return { title: G.t('dev.nov.stage', { p: it.pct }), hint: G.t('dev.nov.stage' + it.stage + '.h') };
    if (it.kind === 'part') { const P = Dev.ENV_BY[it.id]; return { title: G.t('dev.nov.part', { name: G.t('dev.env.' + it.id) }), hint: G.t('dev.nov.part.h', { x: Dev.PART_MUL, price: '$' + (G.fmtS || G.fmt)(P ? P.price : 0) }) }; }
    if (it.kind === 'pb') return { title: G.t('dev.nov.pb', { n: (G.fmtS || G.fmt)(it.n) }), hint: G.t('dev.nov.pb' + it.stage + '.h') };
    if (it.kind === 'env' && it.big) return { title: G.t('dev.nov.env', { name: G.t('dev.env.' + it.id) }), hint: G.t('dev.nov.env.h', { x: G.fmt(Dev.devMul ? Dev.devMul(w && w.dev) : 1) }) + ' ' + G.t('dev.env.' + it.id + '.h') };
    if (it.kind === 'env') return { title: G.t(it.big ? 'dev.nov.env' : 'dev.nov.gear', { name: G.t('dev.env.' + it.id) }), hint: G.t('dev.env.' + it.id + '.h') };
    return { title: it.title || '', hint: it.hint || '' };   // 2차(작업 환경) 등: 글을 들고 온다
  };

  // ── 화면 줄 ──
  Dev.novQueue = () => ({ bigs: [], cards: [], keys: {} });
  Dev.novPush = (q, items) => {
    for (const it of items || []) {
      if (!it || q.keys[it.k]) continue;
      q.keys[it.k] = 1;
      if (it.big) { q.bigs.push({ type: 'big', items: [it] }); continue; }
      const last = q.cards[q.cards.length - 1];
      if (last && last.items.length < Dev.NOV_PER) last.items.push(it);
      else q.cards.push({ type: 'card', items: [it] });
    }
    return q;
  };
  Dev.novNext = q => {
    const c = q.bigs.length ? q.bigs.shift() : q.cards.length ? q.cards.shift() : null;
    if (c) for (const it of c.items) delete q.keys[it.k];
    return c;
  };
  Dev.novLeft = q => q.bigs.length + q.cards.length;

  // ── 공백: from부터 to까지 시각(분) 사이 ──
  Dev.novGaps = (times, from, to) => {
    const pts = [from, ...times.filter(t => t > from && t <= to).sort((a, b) => a - b)];
    if (pts[pts.length - 1] < to) pts.push(to);
    const gaps = [];
    let max = 0, at = from;
    for (let i = 1; i < pts.length; i++) {
      const g = +(pts[i] - pts[i - 1]).toFixed(1);
      gaps.push(g);
      if (g > max) { max = g; at = pts[i - 1]; }
    }
    return { max, at, gaps };
  };
})();
