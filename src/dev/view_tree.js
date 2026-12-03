'use strict';
// 개발 도구 — 노드 맵(도구 트리). 위쪽은 DOM 없는 배치 도우미(시험 대상: 격자 → 좌표 · 선 길 찾기),
// 아래쪽은 SVG 그리기. 규칙은 G.Dev.nodeView만 읽는다. 맵(끌기 · 줌 없음)은 격자 크기를 데이터에서 잰다: 그리는 칸이
// 세로로 넉넉하면 줄 간격(ROW)만 56 → 80까지 늘리고, 보이는 노드(안개)만 담게 자른다. 넘치면 스크롤.
G.DevMap = G.DevMap || {};
(() => {
  const M = G.DevMap;
  M.CX = 58; M.ROW0 = 56; M.W = 1250; M.H = 700; M.ROW = M.ROW0;   // 칸 간격: 이름표가 노드 아래에 들어가고 이웃과 겹치지 않게
  M.px = gx => 25 + gx * M.CX;
  M.py = gy => 4 + gy * M.ROW;
  // 격자 크기: 데이터의 가장 큰 x · y(노드가 늘면 격자도 넓어진다). 맨 아래 줄 = 가장 큰 y
  M.gx = () => Math.max(24, ...G.Dev.NODES.map(n => n.x));
  M.gy = () => Math.max(14, ...G.Dev.NODES.map(n => n.y));
  // 줄 간격: 칸 너비 · 높이(px)에 맞춰 ROW0~80 (지금 값을 바꾸고 viewBox를 돌려준다)
  M.fit = (pw, ph) => {
    const xs = G.Dev.NODES.map(n => n.x), x0 = M.px(Math.min(...xs)) - 80, x1 = M.px(Math.max(...xs)) + 90, vw = x1 - x0, gy = M.gy();
    let row = M.ROW0;
    if (pw > 0 && ph > 0) row = Math.max(M.ROW0, Math.min(80, Math.floor(((vw * ph / pw) - 66) / gy)));
    M.ROW = row;
    M.H = M.py(gy) + 62;
    return { x: x0, y: 0, w: vw, h: M.H };
  };
  M.BR = ['S', 'A', 'Q', 'P', 'U'];

  // ── 선 길 찾기 ── 반 칸 격자(0.5) 위에서 노드 칸을 피해 가는 꺾은선. 꺾일 때마다 벌점 → 곧고 적게 꺾인다.
  //   긴 가지 넘김 선(pt.repairfirst → ana.queue 같은)도 빈 골목(반 칸 줄)을 따라 돌아가며 노드를 뚫지 않는다.
  const STEP = 0.5, X0 = -0.5, Y0 = 0;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  M.route = (a, b, nodes) => {
    const X1 = M.gx() + 0.5, Y1 = M.gy() + 1;   // 격자 둘레 반 칸 · 한 칸까지 돌아갈 수 있다
    const NX = Math.round((X1 - X0) / STEP) + 1, NY = Math.round((Y1 - Y0) / STEP) + 1;
    const block = new Set(), near = new Set();
    for (const n of nodes) {
      if ((n.x === a.x && n.y === a.y) || (n.x === b.x && n.y === b.y)) continue;
      block.add(n.x + ',' + n.y);
      for (const [dx, dy] of DIRS) near.add((n.x + dx * STEP) + ',' + (n.y + dy * STEP));
    }
    const idx = (i, j, d) => (j * NX + i) * 4 + d;
    const toI = x => Math.round((x - X0) / STEP), toJ = y => Math.round((y - Y0) / STEP);
    const N = NX * NY * 4, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
    const heap = [];   // [cost, state] — 작은 이진 힙
    const push = (c, s) => { heap.push([c, s]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const si = toI(a.x), sj = toJ(a.y), ti = toI(b.x), tj = toJ(b.y);
    for (let d = 0; d < 4; d++) { dist[idx(si, sj, d)] = 0; push(0, idx(si, sj, d)); }
    let end = -1;
    while (heap.length) {
      const [c, s] = pop();
      if (c > dist[s]) continue;
      const d = s % 4, cell = (s - d) / 4, i = cell % NX, j = (cell - i) / NX;
      if (i === ti && j === tj) { end = s; break; }
      for (let nd = 0; nd < 4; nd++) {
        const ni = i + DIRS[nd][0], nj = j + DIRS[nd][1];
        if (ni < 0 || nj < 0 || ni >= NX || nj >= NY) continue;
        const x = X0 + ni * STEP, y = Y0 + nj * STEP, k = x + ',' + y;
        if (block.has(k)) continue;
        const half = !Number.isInteger(x) || !Number.isInteger(y);
        const cost = c + STEP + (nd !== d && !(i === si && j === sj) ? 1.2 : 0) + (near.has(k) ? 0.35 : 0) + (half ? 0.04 : 0);
        const ns = idx(ni, nj, nd);
        if (cost < dist[ns]) { dist[ns] = cost; prev[ns] = s; push(cost, ns); }
      }
    }
    if (end < 0) return [[a.x, a.y], [b.x, b.y]];
    const pts = [];
    for (let s = end; s >= 0; s = prev[s]) { const cell = (s - (s % 4)) / 4, i = cell % NX, j = (cell - i) / NX; pts.push([X0 + i * STEP, Y0 + j * STEP]); }
    pts.reverse();
    // 같은 방향 점은 합친다 → 꺾이는 점만
    const out = [pts[0]];
    for (let k = 1; k < pts.length - 1; k++) {
      const p = out[out.length - 1], q = pts[k], r = pts[k + 1];
      if (!((p[0] === q[0] && q[0] === r[0]) || (p[1] === q[1] && q[1] === r[1]))) out.push(q);
    }
    out.push(pts[pts.length - 1]);
    return out;
  };

  // ── 이름표 자리 ── 노드 상자 · 다른 이름표와 겹치지 않는 자리를 아래 → 오른쪽 → 왼쪽 → 위 순서로 고른다(탐욕).
  //   글자 폭은 근사(한중일 1em, 그 밖 0.56em). 넘치면 말줄임. 결과는 언어별로 캐시.
  M.FS = 24; M.LH = 23;
  M.box = n => (n.cap ? { w: 52, h: 42 } : { w: 46, h: 38 });
  const wid = t => { let n = 0; for (const ch of t) n += ch.charCodeAt(0) > 0x2e80 ? 1 : 0.53; return n; };
  const clip = (t, max) => { if (wid(t) <= max) return t; let out = ''; for (const ch of t) { if (wid(out + ch) > max - 0.7) return out + '…'; out += ch; } return out; };
  // 두 줄 나누기: 낱말(띄어쓰기 · 하이픈) 사이에서 긴 줄이 가장 짧아지는 곳. 그래도 넘치면 말줄임
  M.wrap = (txt, max, nLines) => {
    const t = String(txt).trim();
    if (nLines < 2 || wid(t) <= max) return [clip(t, max)];
    const cuts = [];
    for (let i = 1; i < t.length; i++) if (t[i - 1] === ' ' || t[i - 1] === '-') cuts.push(i);
    if (!cuts.length) return [clip(t, max)];
    let best = null;
    for (const i of cuts) {
      const a = t.slice(0, i).trim(), b = t.slice(i).trim(), m = Math.max(wid(a), wid(b));
      if (!best || m < best.m) best = { a, b, m };
    }
    return [clip(best.a, max), clip(best.b, max)];
  };
  // 맵 이름표는 짧은 이름(dev.ns.*), 온전한 이름은 속성 패널 · 말풍선(title)
  M.shortName = id => { const k = 'dev.ns.' + id, t = G.LANG[G.lang] && G.LANG[G.lang][k]; return t || G.t('dev.n.' + id); };
  M.textW = l => wid(l) * M.FS;
  const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  // 노드 상자(꼬리표 포함) — 이름표가 피할 것
  M.nodeRect = n => { const { w, h } = M.box(n), x = M.px(n.x), y = M.py(n.y); return { x0: x - w / 2 - 2, x1: x + w / 2 + 14, y0: y - h / 2 - 10, y1: y + h / 2 + 2 }; };   // 상자 + 오른쪽 위 꼬리표
  // 자리 후보 → {anchor, x, y(첫 줄 기준선), lines, rect}
  const place = (n, side, ls) => {
    const { w, h } = M.box(n), x = M.px(n.x), y = M.py(n.y), lw = Math.max(...ls.map(M.textW)), th = ls.length * M.LH, asc = M.FS * 0.8;
    let ax, ay, anchor, rect;
    const B0 = y + h / 2 + 4, B = B0 + 2 + asc;   // 아래: 상자와 4 띄운다
    if (side === 'below') { anchor = 'middle'; ax = x; ay = B; rect = { x0: x - lw / 2, x1: x + lw / 2, y0: B0, y1: B0 + 2 + th }; }
    else if (side === 'above') { anchor = 'middle'; ax = x; ay = y - h / 2 - 13 - th + asc; rect = { x0: x - lw / 2, x1: x + lw / 2, y0: y - h / 2 - 13 - th, y1: y - h / 2 - 11 }; }
    else if (side === 'belowL') { anchor = 'end'; ax = x + 8; ay = B; rect = { x0: ax - lw, x1: ax, y0: B0, y1: B0 + 2 + th }; }
    else if (side === 'belowR') { anchor = 'start'; ax = x - 8; ay = B; rect = { x0: ax, x1: ax + lw, y0: B0, y1: B0 + 2 + th }; }
    else if (side === 'right') { anchor = 'start'; ax = x + w / 2 + 18; ay = y - th / 2 + asc; rect = { x0: ax - 2, x1: ax + lw, y0: y - th / 2, y1: y + th / 2 }; }
    else { anchor = 'end'; ax = x - w / 2 - 6; ay = y - th / 2 + asc; rect = { x0: ax - lw, x1: ax + 2, y0: y - th / 2, y1: y + th / 2 }; }
    return { anchor, x: ax - x, y: ay - y, lines: ls, rect };
  };
  let LABELS = null, LABELS_KEY = '';
  M.labels = nameOf => {
    const nodes = G.Dev.NODES, key = M.ROW + '|' + nodes.map(n => n.x + ',' + n.y + nameOf(n.id)).join('|');
    if (LABELS && LABELS_KEY === key) return LABELS;
    const boxes = nodes.map(M.nodeRect), placed = [], out = {};
    const xs = nodes.map(n => n.x), X0 = M.px(Math.min(...xs)) - 78, X1 = M.px(Math.max(...xs)) + 88;
    const free = (r, self) => r.x0 >= X0 && r.x1 <= X1 && r.y0 >= 2 && r.y1 <= M.H - 2 &&
      !boxes.some((b, i) => nodes[i] !== self && hit(r, b)) && !placed.some(p => hit(r, p));
    const SIDES = ['below', 'belowL', 'belowR', 'above', 'right', 'left'], narrow = side => side !== 'right' && side !== 'left';
    const tries = n => {
      const name = nameOf(n.id), t = [];
      for (const side of SIDES) for (const k of [2, 1]) for (const mw of narrow(side) ? [4.1, 5.2] : [5.4, 3.0]) t.push(place(n, side, M.wrap(name, mw, k)));
      return t;
    };
    const area = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    const cost = (r, self) => { let c = 0; boxes.forEach((b, i) => { if (nodes[i] !== self) c += area(r, b) * 3; }); for (const p of placed) c += area(r, p); return c; };
    // 자리가 적은 노드(상자만 보고 둘 수 있는 후보 수)부터 → 가운데 · 붐비는 곳이 먼저 자리를 잡는다
    const room = n => tries(n).filter(c => free(c.rect, n)).length;
    const order = nodes.map(n => [n, room(n)]).sort((a, b) => a[1] - b[1] || a[0].y - b[0].y || a[0].x - b[0].x).map(p => p[0]);
    // 한 번 놓기: preferWhole이면 말줄임 없는 빈자리를 먼저. 빈자리를 못 찾은(겹친) 노드 수를 돌려준다
    const whole = c => !c.lines.some(l => l.endsWith('…'));
    const run = (preferWhole, ord) => {
      placed.length = 0;
      const miss = [];
      for (const n of ord) {
        const cs = tries(n);
        let best = (preferWhole && cs.find(c => free(c.rect, n) && whole(c))) || cs.find(c => free(c.rect, n));
        if (!best) { miss.push(n); best = cs.slice().sort((a, b) => cost(a.rect, n) - cost(b.rect, n))[0]; }
        placed.push(best.rect);
        out[n.id] = best;
      }
      return miss;
    };
    // 겹친 노드가 있으면 그 노드를 앞에 세워 다시(몇 번까지). 그래도 남으면 말줄임을 받아들이고 같은 순서로
    let ord = order, miss = run(true, ord);
    for (let k = 0; k < 6 && miss.length; k++) { ord = miss.concat(ord.filter(n => !miss.includes(n))); miss = run(true, ord); }
    if (miss.length) run(false, ord);
    LABELS = out; LABELS_KEY = key;
    return out;
  };

  // 선 = 처음 살 때의 선행(pre, 노드끼리만). cross = 중심이 아닌 서로 다른 가지를 잇는 선
  let EDGES = null;
  M.edges = () => {
    if (EDGES) return EDGES;
    const nodes = G.Dev.NODES, out = [];
    for (const n of nodes) for (const r of n.pre || []) {
      const id = typeof r === 'string' ? r : r.id, p = id && G.Dev.NODE[id];
      if (!p) continue;
      out.push({ a: p.id, b: n.id, cross: p.br !== n.br && p.br !== 'C' && n.br !== 'C', pts: M.route(p, n, nodes) });
    }
    EDGES = out;
    return out;
  };

  // ── 안개 ── views(id → nodeView) → { id: 'full' | 'fog' } (없는 id = 그리지 않는다)
  //   full = 산 노드 · 지금 살 수 있거나 돈만 모자란 노드(닿는 노드) · 선행 노드를 다 갖추고 조건만 남은 「다음」 노드
  //   fog  = 그 밖에서 부모 하나가 닿는 노드인 것(한 걸음 너머), 또는 부모 하나가 그 한 걸음 「?」인 것(두 걸음 너머) — 흐린 「?」.
  //          더 먼 노드는 숨긴다. 조건만 남은 「다음」 노드(닿지 않는 full)의 자식은 걸음을 세지 않는다(첫 튕김 · 첫 패치 전엔 숨김)
  const parentsOf = n => (n.pre || []).map(r => (typeof r === 'string' ? r : r.id)).filter(id => id && G.Dev.NODE[id]);
  M.fog = views => {
    const out = {}, one = {}, reach = id => { const v = views[id]; return !!v && (v.lv > 0 || v.state === 'buyable' || v.state === 'poor'); };
    const rest = [];
    for (const n of G.Dev.NODES) {
      const v = views[n.id];
      if (!v) continue;
      const ps = parentsOf(n);
      if (reach(n.id) || ps.every(p => views[p] && views[p].lv > 0)) out[n.id] = 'full';
      else if (ps.some(reach)) { out[n.id] = 'fog'; one[n.id] = 1; }
      else rest.push([n, ps]);
    }
    for (const [n, ps] of rest) if (ps.some(p => one[p])) out[n.id] = 'fog';   // 두 걸음 너머
    return out;
  };
  // 휴대폰 목록: 가지별 묶음 [{br, ids(또렷한 노드, 살 수 있는 것 먼저), fog(「?」 개수)}]. hl이면 그 가지만
  const ORD = { buyable: 0, poor: 1, owned: 2, locked: 3, max: 4 };
  M.listGroups = (views, fog, hl) => {
    const out = [];
    for (const br of M.BR.concat('C')) {   // 중심(노트북 · 다음 게임)은 맨 끝
      if (hl && br !== hl) continue;
      const ns = G.Dev.NODES.filter(n => n.br === br && fog[n.id]);
      const ids = ns.filter(n => fog[n.id] === 'full').sort((a, b) => (ORD[views[a.id].state] - ORD[views[b.id].state]) || (a.tier - b.tier) || (a.y - b.y) || (a.x - b.x)).map(n => n.id);
      const nf = ns.length - ids.length;
      if (ids.length || nf) out.push({ br, ids, fog: nf });
    }
    return out;
  };

  // 꺾은선 → 모서리가 둥근 SVG path (격자 좌표 → viewBox 좌표)
  M.pathD = (pts, rad) => {
    const P = pts.map(([x, y]) => [M.px(x), M.py(y)]);
    rad = rad == null ? 10 : rad;
    let d = 'M' + P[0][0] + ' ' + P[0][1];
    for (let k = 1; k < P.length - 1; k++) {
      const [x0, y0] = P[k - 1], [x1, y1] = P[k], [x2, y2] = P[k + 1];
      const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1), r = Math.min(rad, l1 / 2, l2 / 2);
      const ax = x1 - (x1 - x0) / l1 * r, ay = y1 - (y1 - y0) / l1 * r, bx = x1 + (x2 - x1) / l2 * r, by = y1 + (y2 - y1) / l2 * r;
      d += ' L' + ax.toFixed(1) + ' ' + ay.toFixed(1) + ' Q' + x1 + ' ' + y1 + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1);
    }
    const L = P[P.length - 1];
    return d + ' L' + L[0] + ' ' + L[1];
  };
})();

// ── SVG 그리기 (브라우저에서만 부른다) ──
G.DevTree = G.DevTree || {};
(() => {
  const T = G.DevTree, M = G.DevMap, NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs, ...kids) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs || {}) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
    for (const c of kids.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  };
  const GLYPH = { C: '▣', S: '»', A: '⚙', Q: '✓', P: 'Δ', U: '$' };   // 자동화는 「투자」(장비 · 사람 · 구독)라 코드 괄호 대신 톱니
  const lock = (x, y) => s('g', { class: 'dvm-lock', transform: `translate(${x},${y})` },
    s('rect', { x: -5, y: -1, width: 10, height: 8, rx: 1.5 }), s('path', { d: 'M-3 -1 V-3.5 A3 3 0 0 1 3 -3.5 V-1', fill: 'none' }));

  T.GLYPH = GLYPH;
  // 보이는 노드(또렷 + 「?」)만 담는 viewBox — 이름표 자리까지. 너무 작으면 넓힌다(초반 노드 몇 개가 화면을 다 덮지 않게)
  M.crop = (ids, full) => {
    const ns = ids.map(id => G.Dev.NODE[id]);
    if (!ns.length) return full;
    let x0 = Math.min(...ns.map(n => M.px(n.x))) - 84, x1 = Math.max(...ns.map(n => M.px(n.x))) + 92;
    let y0 = Math.min(...ns.map(n => M.py(n.y))) - 40, y1 = Math.max(...ns.map(n => M.py(n.y))) + 78;
    const MW = 620, MH = 360;
    if (x1 - x0 < MW) { const c = (x0 + x1) / 2; x0 = c - MW / 2; x1 = c + MW / 2; }
    if (y1 - y0 < MH) { const c = (y0 + y1) / 2; y0 = c - MH / 2; y1 = c + MH / 2; }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };
  M.MIN = 0.56;   // 화면 px / viewBox 단위 — 이름표(24) ≈ 13.4px 아래로는 줄이지 않고 스크롤한다
  M.MAX = 1.15;

  // views: { id: nodeView } · ui: { sel, hl } · hint: 첫 노드 안내(없으면 null) · size: 그릴 칸(px)
  //   안개(M.fog): 또렷한 노드만 이름표 · 꼬리표, 두 걸음 너머까지는 작은 「?」, 더 먼 노드 · 그 선은 그리지 않는다
  T.render = (views, ui, hint, onPick, size) => {
    const all = M.fit(size && size.w, size && size.h);
    const nodes = G.Dev.NODES, edges = M.edges(), labels = M.labels(M.shortName), fog = M.fog(views);
    let vb = M.crop(Object.keys(fog), all);
    const pw = (size && size.w) || 0, ph = (size && size.h) || 0;
    let wpx = null, hpx = null;
    if (pw > 0 && ph > 0) {
      const sc = Math.min(pw / vb.w, ph / vb.h);
      if (sc > M.MAX) {   // 넓은 칸: 더 키우지 않고 둘레를 넓힌다
        const w2 = pw / M.MAX, h2 = ph / M.MAX;
        vb = { x: vb.x - (w2 - vb.w) / 2, y: vb.y - (h2 - vb.h) / 2, w: w2, h: h2 };
      } else if (sc < M.MIN) { wpx = Math.round(vb.w * M.MIN); hpx = Math.round(vb.h * M.MIN); }
      else if (vb.w / vb.h < pw / ph) { const w2 = vb.h * pw / ph; vb = { x: vb.x - (w2 - vb.w) / 2, y: vb.y, w: w2, h: vb.h }; }
      else { const h2 = vb.w * ph / pw; vb = { x: vb.x, y: vb.y - (h2 - vb.h) / 2, w: vb.w, h: h2 }; }
    }
    const root = s('svg', { class: 'dvm' + (wpx ? ' big' : ''), viewBox: `${vb.x} ${vb.y} ${vb.w} ${vb.h}`, preserveAspectRatio: 'xMidYMid meet', role: 'img',
      width: wpx || null, height: hpx || null, style: wpx ? `width:${wpx}px;height:${hpx}px` : null });
    const defs = s('defs', null,
      s('pattern', { id: 'dvm-dots', width: 25, height: 23, patternUnits: 'userSpaceOnUse' }, s('circle', { cx: 1, cy: 1, r: 1, class: 'dvm-dot' })),
      s('filter', { id: 'dvm-glow', x: '-60%', y: '-60%', width: '220%', height: '220%' },
        s('feGaussianBlur', { stdDeviation: 5, result: 'b' }), s('feMerge', null, s('feMergeNode', { in: 'b' }), s('feMergeNode', { in: 'SourceGraphic' }))));
    root.append(defs, s('rect', { class: 'dvm-bg', x: vb.x, y: vb.y, width: vb.w, height: vb.h, fill: 'url(#dvm-dots)' }));
    // 선: 두 끝이 다 보일 때만. 「?」로 가는 선은 흐린 점선
    const gE = s('g', { class: 'dvm-edges' });
    for (const e of edges) {
      if (!fog[e.a] || !fog[e.b]) continue;
      const A = G.Dev.NODE[e.a], B = G.Dev.NODE[e.b], va = views[e.a], vB = views[e.b];
      const live = va && va.lv > 0, done = vB && vB.lv > 0, misty = fog[e.a] === 'fog' || fog[e.b] === 'fog';
      const dim = ui.hl && A.br !== ui.hl && B.br !== ui.hl;
      gE.append(s('path', { d: M.pathD(e.pts), class: 'dvm-edge br-' + B.br + (live ? ' live' : '') + (done ? ' done' : '') + (e.cross ? ' cross' : '') + (misty ? ' fog' : '') + (dim ? ' dim' : '') }));
    }
    root.append(gE);
    const gN = s('g', { class: 'dvm-nodes' });
    for (const n of nodes) {
      const v = views[n.id], k = fog[n.id];
      if (!v || !k) continue;
      const x = M.px(n.x), y = M.py(n.y), { w, h } = M.box(n);
      const dim = ui.hl && n.br !== ui.hl && n.br !== 'C';
      if (k === 'fog') {   // 두 걸음 너머까지: 이름 없는 작은 「?」(누를 수 없다)
        gN.append(s('g', { class: 'dvm-fog br-' + n.br + (dim ? ' dim' : ''), transform: `translate(${x},${y})`, 'aria-hidden': 'true' },
          s('rect', { x: -13, y: -12, width: 26, height: 24, rx: 6 }), s('text', { x: 0, y: 1, 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, '?')));
        continue;
      }
      const cls = 'dvm-node br-' + n.br + ' st-' + v.state + (v.lv > 0 ? ' has' : '') + (ui.sel === n.id ? ' sel' : '') + (dim ? ' dim' : '') + (n.cap ? ' cap' : '');
      const name = G.t('dev.n.' + n.id);
      const g = s('g', { class: cls, transform: `translate(${x},${y})`, 'data-id': n.id, tabindex: 0, role: 'button', 'aria-label': name });
      g.append(s('title', null, name));
      if (ui.sel === n.id) g.append(s('rect', { class: 'dvm-ring', x: -w / 2 - 6, y: -h / 2 - 6, width: w + 12, height: h + 12, rx: 11 }));
      g.append(s('rect', { class: 'dvm-box', x: -w / 2, y: -h / 2, width: w, height: h, rx: 7, filter: v.state === 'buyable' ? 'url(#dvm-glow)' : null }));
      if (v.lv > 0 && n.max > 1) g.append(s('rect', { class: 'dvm-fill', x: -w / 2 + 4, y: h / 2 - 7, width: (w - 8) * v.lv / n.max, height: 3, rx: 1.5 }));
      g.append(s('text', { class: 'dvm-glyph', x: 0, y: v.state === 'locked' ? -3 : 0, 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, GLYPH[n.br]));
      if (v.state === 'locked') g.append(lock(0, 10));
      // 레벨 · 값 단계 꼬리표(오른쪽 위)
      const tag = v.state === 'max' ? (n.max > 1 ? n.max + '/' + n.max : '✓') : v.lv > 0 ? v.lv + '/' + n.max : 'T' + (v.tier != null ? v.tier : n.tier);
      g.append(s('g', { class: 'dvm-tag', transform: `translate(${w / 2 - 2},${-h / 2 + 1})` },
        s('rect', { x: -14, y: -9, width: 28, height: 16, rx: 8 }), s('text', { x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, tag)));
      const L = labels[n.id];
      const lab = s('text', { class: 'dvm-label', x: L.x, y: L.y, 'text-anchor': L.anchor });
      L.lines.forEach((l, i) => lab.append(s('tspan', { x: L.x, dy: i ? M.LH : 0 }, l)));
      g.append(lab);
      g.addEventListener('click', () => onPick(n.id));
      g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onPick(n.id); } });
      gN.append(g);
    }
    root.append(gN);
    // 첫 노드 안내: 그 노드에 맥박 고리(글은 편집기 위 알림 띠)
    const hn = hint && gN.querySelector(`[data-id="${hint.id}"]`);
    if (hn) hn.prepend(s('rect', { class: 'dvm-pulse', x: -30, y: -27, width: 60, height: 54, rx: 14 }));
    return root;
  };
})();
