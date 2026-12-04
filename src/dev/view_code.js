'use strict';
// 개발 도구 — 가운데 큰 편집기(IDE 모양): 칸 1에서 개발 중인 기능의 「패치」가 방치 용사단의 실제 소스(data_code.js) 위에 타이핑된다.
//   위쪽은 DOM 없는 도우미(시험 대상: 문서 조립 · 진행 → 글자 수 · 보이는 줄 · 문지르기 간격 · 터미널 줄), 아래쪽은 화면.
//   글자 수는 칸 1의 실제 개발 진행(진행 비율 × 패치 글자 수)을 따른다 — 화면은 그 목표를 단어 단위로 빠르게 따라 친다.
//   문지르기: 편집기 위에서 마우스를 움직이거나 손가락으로 문지르면 Dev.tap(누르기와 같은 규칙: 3초 ×2, 겹치지 않음).
//   가볍게: 줄 요소는 고정 개수(POOL), 바뀐 줄만 다시 쓴다. 미니맵은 줄 구조가 바뀔 때만 다시 그린다.
//   prefers-reduced-motion · 「화면 효과 끄기」면 따라 치기 · 커서 깜빡임 · 꼬리 없이 목표 글자까지 바로, 낮은 사양(fx-0)은 꼬리만 끈다.
//   코드 속 도구 이름은 우리 것(ModPal · mp)만 — 실제 도구 · 회사 이름 없음.
G.DevCode = G.DevCode || {};
(() => {
  const C = G.DevCode;
  // ── 옛 도우미(빌드 줄 · 타이핑 속도 · 무작위 줄 — 시험 · 대체 모듈이 쓴다) ──
  const T = [
    'const addr = scan(sig.{f}, 0x{a});',
    'patch.write(addr + 0x{n}, value * mul);',
    'if (!hook.ok) return retry({n});',
    "hook.install('tick', dt => dt * speed);",
    '// TODO: 패치마다 주소가 바뀐다',
    'mem.freeze(0x{a}, {n}{n});',
    'for (let i = 0; i < {n}; i++) probe(addr, i);',
    "log.debug('{f} ok', addr.toString(16));",
    'const old = mem.read(0x{a});',
    'return { id: "{f}", step: {n}, risk: 0.0{n} };',
    'guard.check(addr) && patch.commit();',
    '// 게임이 업데이트되면 여기부터 다시',
  ];
  const KW = new Set(['const', 'let', 'var', 'if', 'else', 'return', 'for', 'of', 'in', 'new', 'true', 'false', 'null', 'undefined', 'function', 'typeof',
    'export', 'import', 'from', 'throw', 'while', 'break', 'continue', 'this', 'try', 'catch', 'async', 'await', 'class']);
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  C.hash = hash;
  C.line = (id, k) => {
    const h = hash(id + ':' + k), t = T[(h + k * 7) % T.length];
    return t.replace(/\{f\}/g, id).replace(/\{a\}/g, (0x1000 + (h % 0xefff)).toString(16).toUpperCase()).replace(/\{n\}/g, () => String(1 + (h >>> 8) % 9));
  };
  // 한 줄 → 토큰 [[종류, 글]]. 종류: kw 예약어 · fn 함수 · num 숫자 · str 글 · com 주석 · id 그 밖 · p 기호/공백
  C.tokens = src => {
    const out = [];
    let ci = -1;
    for (let i = 0, q = null; i < src.length - 1; i++) {   // 따옴표 밖의 첫 //
      const ch = src[i];
      if (q) { if (ch === '\\') i++; else if (ch === q) q = null; } else if (ch === "'" || ch === '"' || ch === '`') q = ch; else if (ch === '/' && src[i + 1] === '/') { ci = i; break; }
    }
    const code = ci >= 0 ? src.slice(0, ci) : src, com = ci >= 0 ? src.slice(ci) : '';
    const re = /('(?:\\.|[^'])*'|"(?:\\.|[^"])*"|`[^`]*`)|(0x[0-9A-Fa-f]+|\d+(?:\.\d+)?(?:e-?\d+)?)|([A-Za-z_$][\w$]*)(\s*\()?|(\s+)|([^\w\s'"`]+)/g;
    let m;
    while ((m = re.exec(code))) {
      if (m[1]) out.push(['str', m[1]]);
      else if (m[2]) out.push(['num', m[2]]);
      else if (m[3]) { out.push([KW.has(m[3]) ? 'kw' : m[4] ? 'fn' : 'id', m[3]]); if (m[4]) out.push(['p', m[4]]); }
      else out.push(['p', m[0]]);
    }
    if (com) out.push(['com', com]);
    return out;
  };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  C.html = src => C.tokens(src).map(([k, t]) => (k === 'p' ? esc(t) : '<i class="c-' + k + '">' + esc(t) + '</i>')).join('');
  C.len = src => [...src].reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2e80 ? 2 : 1), 0);   // 고정폭 칸 수(한글 2칸)
  C.bar = (file, r) => {
    const p = Math.max(0, Math.min(1, r || 0)), n = Math.round(p * 12);
    return '▸ compiling ' + file + ' … [' + '#'.repeat(n) + '-'.repeat(12 - n) + '] ' + Math.floor(p * 100) + '%';
  };
  C.file = (id, fix) => id + (fix ? '.hotfix' : '.patch') + '.js';
  C.cps = (rate, base) => (rate > 0 ? Math.min(60, 14 * rate / (base > 0 ? base : 1)) : 0);

  // ── 문서 조립(DOM 없음) ──
  // 기능 → 대체 모듈의 대상 파일(진짜 패치가 없는 기능): 분류별 본편 파일
  const CAT_FILE = { res: 'supply.js', fight: 'battle.js', luck: 'recruit.js', grow: 'gear.js', show: 'vip.js', auto: 'automgr.js' };
  const featOf = id => (G.MP && G.MP.feat ? G.MP.feat(id) : null);
  C.stepVal = (id, step) => {
    const f = featOf(id);
    if (f && f.kind === 'value' && f.steps && f.steps[step - 1] != null) return String(f.steps[step - 1]);
    return 'on';
  };
  const fill = (s, o) => s.replace(/\{v\}/g, o.v).replace(/\{lv\}/g, String(o.step)).replace(/\{id\}/g, o.id);
  // 진짜 패치가 없는 기능: ModPal 쪽 새 파일(hooks/<id>.js) — 위 몇 줄은 이미 있고 아래 본문을 친다
  C.fallback = (id, o) => {
    const f = featOf(id) || { kind: 'toggle', cat: 'res' }, h = hash(id), hex = (n, w) => n.toString(16).toUpperCase().padStart(w, '0');
    const sig = Array.from({ length: 10 }, (_, i) => ((h >>> (i * 3)) & 7) < 2 ? '??' : hex((h >>> (i * 2 + 1)) & 0xff, 2)).join(' ');
    const tgt = CAT_FILE[f.cat] || 'sim.js', mod = tgt.replace('.js', ''), off = hex(0x10 + (h % 0x1f0), 3), reg = ['value', 'amount', 'rate', 'count'][h % 4];
    const expr = f.kind === 'value' ? `Math.round(ctx.${reg} * mp.mul('${id}'))` : f.kind === 'action' ? `ctx.${reg} + mp.lump('${id}')` : `mp.flag('${id}') ? ctx.max : ctx.${reg}`;
    const head = [
      `// ModPal hook — ${id}`,
      `// 대상: 방치 용사단 src/fantasy/${tgt} (scan → hook → guard)`,
      "'use strict';",
      "import { scan, hook, guard } from '../core/mem.js';",
      '',
    ];
    const body = [
      `const SIG = '${sig}';   // 바이트 서명 — 게임이 업데이트되면 바뀐다`,
      'let handle = null;',
      '',
      'export function install(game, mp) {',
      `  const addr = scan(game.module('${mod}'), SIG);`,
      `  if (!addr) return mp.fail('${id}', 'signature not found');`,
      `  handle = hook(addr + 0x${off}, ctx => {`,
      `    if (!mp.on('${id}')) return;`,
      `    ctx.${reg} = ${expr};`,
      '  });',
      `  guard(addr, { size: 0x${hex(0x20 + (h % 0x60), 2)}, onMove: () => install(game, mp) });`,
      `  mp.log('${id} ok', addr.toString(16));`,
      '}',
      '',
      'export function uninstall() {',
      '  if (handle) handle.restore();',
      '  handle = null;',
      '}',
    ];
    if (o.fix) body.unshift(`// HOTFIX Lv${o.step} — 게임 업데이트로 서명이 바뀌었다`);
    return { path: 'modpal/hooks/' + id + '.js', sym: 'install', base: head.map((s, i) => ({ n: i + 1, s, k: '' })), ins: head.length, add: body, real: false };
  };
  // 기능 · 단계 → 문서 { path, sym, base: [{n, s, k: ''|'del'}], ins: 넣는 자리(base 순번), add: [넣을 줄], total: 넣을 글자 수, real }
  C.doc = (id, o) => {
    o = Object.assign({ step: 1, fix: false }, o || {});
    o.id = id; o.v = o.v != null ? String(o.v) : C.stepVal(id, o.step);
    const D = G.DevCodeData, P = D && D.patches && D.patches[id], F = P && D.files[P.x];
    let doc;
    if (P && F) {
      const base = F.lines.map((s, i) => ({ n: F.nums ? F.nums[i] : F.n0 + i, s, k: '' }));
      for (let i = P.at; i < P.at + P.del && i < base.length; i++) base[i].k = 'del';
      const ind = (base[P.at].s.match(/^\s*/) || [''])[0];
      const add = P.add.map(s => fill(s, o));
      if (o.fix) add.unshift(ind + `// HOTFIX Lv${o.step} — 게임 업데이트로 밀린 기준 줄을 다시 잡는다`);
      doc = { path: F.path, sym: F.sym, base, ins: P.before ? P.at : P.at + Math.max(1, P.del), add, real: true };
    } else doc = C.fallback(id, o);
    doc.id = id;
    doc.total = doc.add.reduce((n, s) => n + s.length + 1, 0);
    return doc;
  };
  // 읽기 전용 문서(칸 1이 비었을 때): 게임 틱 함수 그대로
  C.idleDoc = () => {
    const D = G.DevCodeData, F = D && D.files && D.files.sim_tick;
    if (!F) return { path: 'src/fantasy/sim.js', sym: 'Fan.tick', base: [{ n: 1, s: '', k: '' }], ins: 1, add: [], total: 0, real: true, id: null };
    return { path: F.path, sym: F.sym, base: F.lines.map((s, i) => ({ n: F.nums ? F.nums[i] : F.n0 + i, s, k: '' })), ins: F.lines.length, add: [], total: 0, real: true, id: null };
  };
  // 진행 비율 → 친 글자 수(0 ~ total)
  C.typed = (frac, total) => Math.max(0, Math.min(total, Math.floor((Number.isFinite(frac) ? frac : 0) * total + 1e-9)));
  // 다음 멈춤 자리(단어 끝): 화면은 목표가 여기를 넘을 때 그 단어를 한 번에 빠르게 친다
  C.wordEnd = (doc, at) => {
    const flat = doc.add.join('\n');
    if (at >= flat.length) return doc.total;
    let i = at;
    while (i < flat.length && /\s/.test(flat[i])) i++;
    while (i < flat.length && !/[\s(),;.{}[\]]/.test(flat[i])) i++;
    return Math.min(doc.total, Math.max(at + 1, i + 1));
  };
  // 친 글자 수 → 보이는 줄 [{n, s, k: ''|'del'|'add'|'cur'}] · cur(커서 줄 순번, 없으면 -1) · col
  //   줄 번호: 넣은 줄은 바로 위 줄 다음 번호, 그 뒤 원래 줄은 (넣은 줄 수 − 지운 줄 수)만큼 밀린다. 지운 줄은 번호 없이 「−」
  C.view = (doc, shown) => {
    const rows = [], add = doc.add;
    let delta = 0, last = 0;
    const ctx = r => {
      if (r.k === 'del') { rows.push({ n: '', s: r.s, k: 'del' }); delta--; return; }
      last = r.n + delta; rows.push({ n: last, s: r.s, k: '' });
    };
    for (let i = 0; i < doc.ins && i < doc.base.length; i++) ctx(doc.base[i]);
    let cur = -1, col = 0, acc = 0;
    for (let i = 0; i < add.length; i++) {
      const L = add[i].length + 1;
      if (shown >= acc + L) { rows.push({ n: ++last, s: add[i], k: 'add' }); delta++; acc += L; continue; }
      const part = add[i].slice(0, Math.max(0, shown - acc));
      cur = rows.length; col = part.length;
      rows.push({ n: ++last, s: part, k: 'cur' }); delta++;
      break;
    }
    for (let i = doc.ins; i < doc.base.length; i++) ctx(doc.base[i]);
    return { rows, cur, col };
  };
  // 친 글자 수 a → b 사이의 글자(줄바꿈 = '\n'): 키보드가 누를 글자
  C.typedText = (doc, a, b) => doc.add.join('\n').slice(Math.max(0, a), Math.max(0, b));
  // 문지르기 간격: 움직인 거리(누적) ≥ minPx 이고 지난 인정에서 minMs 이상 지났을 때만 한 번(true)
  C.SCRUB = { px: 24, ms: 150 };
  C.scrub = (st, x, y, t, minPx = C.SCRUB.px, minMs = C.SCRUB.ms) => {
    if (!st || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(t)) return false;
    if (st.x == null) { st.x = x; st.y = y; st.acc = 0; return false; }
    st.acc = (st.acc || 0) + Math.hypot(x - st.x, y - st.y);
    st.x = x; st.y = y;
    if (st.acc < minPx || (st.t != null && t - st.t < minMs && t >= st.t)) return false;
    st.acc = 0; st.t = t;
    return true;
  };
  // 완성 터미널 줄: [[종류, 글]] — 빌드 → 시험 → (배포 | 배포 대기)
  C.buildLines = (doc, step, deployed, users) => {
    const id = doc.id, name = doc.path.split('/').pop(), add = doc.add.length, del = doc.base.filter(r => r.k === 'del').length;
    const tests = 3 + (hash(id + step) % 5), ms = 300 + (hash(id) % 700);
    const out = [
      ['cmd', `$ mp build ${id} --lv ${step}`],
      ['ok', `  ✔ ${name}  +${add} −${del}  (0 errors, 0 warnings)  ${(ms / 1000).toFixed(1)}s`],
      ['cmd', `$ mp test ${id}`],
      ['ok', `  ✔ ${tests} passed · 0 failed  (hook.install, ${id}.apply, save.roundtrip)`],
    ];
    if (deployed) out.push(['cmd', '$ mp deploy --live'], ['dep', '  ⇪ ' + G.t('dev.code.deployed', { name: G.t('mp.f.' + id), lv: step, n: G.fmt(Math.floor(users || 0)) })]);
    else out.push(['warn', '  ‖ ' + G.t('dev.code.wait')]);
    return out;
  };

  // ── 화면 ──
  const POOL = 72, TERM = 7;
  const S = C.st = { el: null, doc: null, key: null, shown: 0, at: 0, log: [], panel: 'term', scr: {}, rowKey: [], trail: 0 };
  const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const calm = () => reduce() || !!(G.Desktop && G.Desktop.fxOff && G.Desktop.fxOff());
  const lowFx = () => typeof document !== 'undefined' && !!document.querySelector('.fx-0');
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  C.mount = () => {
    const h = G.h;
    S.rows = Array.from({ length: POOL }, () => h('div.dvc-l', null, h('span.dvc-n'), h('span.dvc-g'), h('span.dvc-t')));
    S.lines = h('div.dvc-lines', null, ...S.rows);
    S.caret = h('i.dvc-caret');
    S.mini = h('canvas.dvc-mini', { width: 60, height: 400 });
    S.miniVp = h('i.dvc-mvp');
    S.trails = Array.from({ length: 6 }, () => h('i.dvc-trail'));
    S.ro = h('div.dvc-ro');
    S.body = h('div.dvc-body', null, S.lines, ...S.trails);
    S.crumbs = h('div.dvc-crumbs');
    S.turbo = h('span.dvc-turbo', { text: G.t('dev.tap.badge', { x: 2 }) });
    S.state = h('span.dvc-st');
    S.tabT = h('button.dvc-pt', { onclick: () => { S.panel = 'term'; S.termKey = null; } });
    S.tabP = h('button.dvc-pt', { onclick: () => { S.panel = 'prob'; S.termKey = null; } });
    S.term = Array.from({ length: TERM }, () => h('code.dvc-tl'));
    S.watch = h('code.dvc-tl.watch');
    S.panelEl = h('div.dvc-panel', null, h('div.dvc-ph', null, S.tabT, S.tabP, h('span.dvc-pt.dim', { text: G.t('dev.code.out') }), h('span.dvc-sp'), S.state), h('div.dvc-tlog', null, ...S.term, S.watch));
    S.el = h('div.dv-code', { 'aria-hidden': 'true' },
      h('div.dvc-head', null, S.crumbs, h('span.dvc-sp'), S.turbo), S.ro,
      h('div.dvc-main', null, S.body, h('div.dvc-mm', null, S.mini, S.miniVp)),
      S.panelEl);
    S.key = null; S.rowKey = []; S.termKey = null; S.doc = null;
    // 문지르기: 편집기 위 마우스 움직임 · 손가락 끌기(가로채서 화면이 끌려가지 않게 — touch-action: none)
    const move = e => {
      if (!S.w || !G.Dev || !G.Dev.tap) return;
      if (!C.scrub(S.scr, e.clientX, e.clientY, now())) return;
      G.Dev.tap(S.w, Date.now());
      if (!calm() && !lowFx()) trail(e.clientX, e.clientY);
    };
    S.body.addEventListener('pointermove', move);
    S.body.addEventListener('pointerleave', () => { S.scr.x = null; });
    return S.el;
  };
  // 문지른 자리에 잠깐 빛나는 점(고정 6개를 돌려 쓴다)
  const trail = (x, y) => {
    const r = S.body.getBoundingClientRect(), el = S.trails[S.trail++ % S.trails.length], k = G.uiScale ? G.uiScale(S.body) : 1;
    el.style.left = ((x - r.left) / k) + 'px'; el.style.top = ((y - r.top) / k) + 'px';
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  };
  const crumbs = (doc, ro) => {
    const h = G.h, parts = doc.path.split('/');
    S.crumbs.replaceChildren(...parts.map((p, i) => h('span' + (i === parts.length - 1 ? '.f' : ''), { text: p })),
      h('span.sym', { text: 'ƒ ' + doc.sym }), ...(ro ? [h('span.ro', { text: G.t('dev.code.roTag') })] : []));
  };
  // 미니맵: 줄마다 토큰 색 막대(2px)
  const MINI = { kw: '#c586c0', fn: '#dcdcaa', num: '#b5cea8', str: '#ce9178', com: '#6a9955', id: '#9cdcfe', p: '#7a8290' };
  const drawMini = rows => {
    const cv = S.mini, ctx = cv.getContext && cv.getContext('2d');
    if (!ctx) return;
    const H = Math.max(120, rows.length * 3 + 8);
    if (cv.height !== H) cv.height = H;
    ctx.clearRect(0, 0, cv.width, cv.height);
    rows.forEach((r, i) => {
      const y = 4 + i * 3;
      if (r.k === 'add' || r.k === 'cur') { ctx.fillStyle = 'rgba(95,211,141,.22)'; ctx.fillRect(0, y - 1, cv.width, 3); }
      if (r.k === 'del') { ctx.fillStyle = 'rgba(255,107,107,.22)'; ctx.fillRect(0, y - 1, cv.width, 3); }
      let x = 4;
      for (const [k, t] of C.tokens(r.s)) {
        const w = Math.min(cv.width - x, t.length * 0.9);
        if (w <= 0) break;
        if (!/^\s+$/.test(t)) { ctx.fillStyle = MINI[k] || MINI.p; ctx.globalAlpha = .75; ctx.fillRect(x, y, w, 2); ctx.globalAlpha = 1; }
        x += t.length * 0.9;
      }
    });
    S.miniRows = rows.length;
  };
  // 보이는 줄을 고정 줄 요소에 쓴다(바뀐 줄만)
  const paint = (v, typing) => {
    const rows = v.rows;
    const lh = S.rows[0].offsetHeight || S.lh || 18, vh = S.body.clientHeight || 300, mh = S.mini.clientHeight || 1;   // 읽기 먼저(쓰기 뒤에 읽으면 매 프레임 배치 계산)
    S.lh = lh;
    for (let i = 0; i < POOL; i++) {
      const el = S.rows[i], r = rows[i];
      const key = r ? r.k + '|' + r.n + '|' + r.s : '';
      if (S.rowKey[i] === key) continue;
      S.rowKey[i] = key;
      el.hidden = !r;
      if (!r) continue;
      el.className = 'dvc-l' + (r.k ? ' ' + r.k : '');
      el.children[0].textContent = String(r.n);
      el.children[1].textContent = r.k === 'add' || r.k === 'cur' ? '+' : r.k === 'del' ? '−' : '';
      el.children[2].innerHTML = C.html(r.s);
    }
    // 커서: 지금 줄 끝
    const ce = v.cur >= 0 ? S.rows[v.cur] : null;
    if (ce && typing) { if (S.caret.parentNode !== ce.children[2] || S.caret.nextSibling) ce.children[2].append(S.caret); }
    else if (S.caret.parentNode) S.caret.remove();
    // 미니맵 · 스크롤: 커서 줄(없으면 넣는 자리)이 위에서 38%쯤
    const struct = rows.length + ':' + (S.doc && S.doc.id);
    if (S.miniKey !== struct) { S.miniKey = struct; drawMini(rows); }
    const focus = v.cur >= 0 ? v.cur : S.doc && S.doc.id ? Math.min(rows.length - 1, S.doc.ins) : Math.max(0, rows.findIndex(r => S.doc && r.s.includes(S.doc.sym + ' =')) + 8);
    const top = Math.max(0, Math.min(rows.length * lh + 24 - vh, focus * lh - vh * 0.38));
    const ty = 'translateY(' + (-Math.round(top)) + 'px)';
    if (S.lines.style.transform !== ty) S.lines.style.transform = ty;
    const scale = mh / (S.mini.height || 1);
    const vpTop = (4 + (top / lh) * 3) * scale, vpH = Math.max(12, (vh / lh) * 3 * scale);
    S.miniVp.style.transform = 'translateY(' + Math.round(vpTop) + 'px)';
    S.miniVp.style.height = Math.round(vpH) + 'px';
    S.pos = v.cur >= 0 ? { ln: rows[v.cur].n, col: v.col + 1 } : null;
  };
  const setTerm = lines => {
    const key = S.panel + '|' + lines.map(l => l[0] + l[1]).join('\n');
    if (S.termKey === key) return;
    S.termKey = key;
    const tail = lines.slice(-TERM);
    for (let i = 0; i < TERM; i++) {
      const l = tail[i - (TERM - tail.length)], el = S.term[i];
      el.textContent = l ? l[1] : '';
      el.className = 'dvc-tl' + (l ? ' ' + l[0] : '');
    }
  };
  const pushLog = items => {
    for (const l of items) S.log.push(l);
    while (S.log.length > 40) S.log.shift();
  };
  // 시계 프레임마다(DevView.render): 칸 1 상태를 읽어 바뀐 자리만 고친다
  C.frame = (w, visible) => {
    if (!S.el || !w || !w.dev) return;
    S.w = w;
    const Dev = G.Dev, dev = w.dev, s = dev.slots && dev.slots[0], id = s && s.p, nx = id && Dev.next(w, id);
    const t = now(), dt = Math.min(1, Math.max(0, (t - (S.at || t)) / 1000));
    S.at = t;
    const tapMul = Dev.tapMul ? Dev.tapMul(w, Date.now()) : 1;
    if (tapMul > 1 && S.turbo) { const bt = G.t('dev.tap.badge', { x: tapMul }); if (S.turbo.textContent !== bt) S.turbo.textContent = bt; }
    let rate = 0, gate = null, pts = 0, run = !!(G.Clock && (G.Clock.attached ? G.Clock.attached(w) : G.Clock.fanRunning(w)));
    if (nx) {
      gate = Dev.gated(w, id, nx.step);
      rate = gate ? 0 : Dev.slotRate(w, 0, id) * Dev.runMul(w, run) * tapMul;
      pts = (dev.prog && dev.prog[nx.key]) || 0;
    }
    // 문서: 칸 1 기능 · 단계가 바뀌면 새로(그 단계에서 이미 친 만큼은 바로 보인다)
    let key = nx ? nx.key + '#' + nx.step : 'idle';
    // 막 완성한 패치는 잠깐(HOLD) 다 친 채로 둔다 — 다음 단계로 바로 넘어가면 완성 순간이 안 보인다
    const held = S.hold && t < S.hold.until && S.doc && S.doc.id === S.hold.id;
    if (held) key = S.key;
    if (S.key !== key) {
      S.key = key;
      S.doc = nx ? C.doc(id, { step: nx.step, fix: !!nx.fix }) : C.idleDoc();
      S.shown = nx ? C.typed(pts / nx.need, S.doc.total) : 0;
      S.rowKey = []; S.miniKey = null;
      crumbs(S.doc, !nx);
      S.el.classList.toggle('idle', !nx);
      S.ro.textContent = nx ? '' : G.t('dev.code.ro');
      if (nx && !S.log.length) pushLog([['cmd', '$ mp watch ' + id], ['dim', '  ' + G.t('dev.code.watching', { file: S.doc.path })]]);
    }
    const doc = S.doc, target = held ? doc.total : nx ? C.typed(pts / nx.need, doc.total) : 0;
    // 따라 치기: 목표가 다음 단어 끝을 넘으면 빠르게(×2 중이면 더 빠르게) 친다. 효과를 줄이면 바로
    const was = Math.floor(S.shown);
    if (held || target < S.shown || calm() || !visible) S.shown = target;
    else if (target > S.shown && (S.chase || target >= C.wordEnd(doc, Math.floor(S.shown)))) {
      S.chase = true;
      S.shown = Math.min(target, S.shown + (tapMul > 1 ? 70 : 34) * dt);
      if (S.shown >= target) S.chase = false;
    }
    // 책상 장면 키보드: 새로 친 글자마다 그 키가 눌리고 타건음(G.Desk.type → G.Keys.press). 효과를 줄였거나 안 보이면 마지막 몇 글자만
    const typedNow = Math.floor(S.shown);
    if (G.Desk && G.Desk.on && nx && !held && typedNow > was && S.key === key) G.Desk.type(C.typedText(doc, was, typedNow).slice(-24));
    S.el.classList.toggle('paused', !!nx && !(rate > 0));
    S.el.classList.toggle('typing', !!nx && rate > 0);
    if (visible) paint(C.view(doc, Math.floor(S.shown)), !!nx && !held && doc.total > Math.floor(S.shown));
    // 아래 패널: 터미널(지난 줄 + 지켜보기 한 줄) · 문제(멈춤 · 막힘)
    const probs = [];
    if (nx && !run && !(Dev.runMul(w, run) > 0)) probs.push(['warn', '⚠ ' + G.t('dev.code.probRun')]);
    if (gate) probs.push(['warn', '⚠ ' + G.t(gate.key, gate.vars)]);
    const pc = probs.length, tT = G.t('dev.code.term'), tP = G.t('dev.code.prob', { n: pc });
    if (S.tabT.textContent !== tT) S.tabT.textContent = tT;
    if (S.tabP.textContent !== tP) S.tabP.textContent = tP;
    S.tabT.classList.toggle('on', S.panel === 'term'); S.tabP.classList.toggle('on', S.panel === 'prob'); S.tabP.classList.toggle('bad', pc > 0);
    setTerm(S.panel === 'prob' ? (pc ? probs : [['dim', G.t('dev.code.probNone')]]) : S.log);
    const wt = !nx ? '$ ' + G.t('dev.code.idleTerm') : C.bar(doc.path.split('/').pop(), pts / nx.need) + (rate > 0 ? '  ' + G.fmt(Math.round(rate * 100) / 100) + '/s' : '');
    if (S.watch.textContent !== wt) S.watch.textContent = wt;
    const st = !nx ? '' : rate > 0 ? G.t('dev.code.run') : G.t('dev.code.paused');
    if (S.state.textContent !== st) S.state.textContent = st;
  };
  // 완성(devReady: 배포 대기 · devDone: 배포됨) → 터미널에 빌드 → 시험 → 배포 줄이 차례로
  C.done = (id, e) => {
    if (!S.el) return;
    const step = (e && e.step) || 1, deployed = !e || e.type === 'devDone';
    const k = id + '#' + step;
    if (deployed && S.lastBuilt === k) { pushLog(C.buildLines(C.doc(id, { step }), step, true, S.w && S.w.dev && S.w.dev.users).slice(-2)); return; }
    S.lastBuilt = k;
    if (G.Desk && G.Desk.on) G.Desk.type('\n');   // 빌드 완성 = Enter
    if (S.doc && S.doc.id === id) S.hold = { id, until: now() + 2600 };
    const lines = C.buildLines(C.doc(id, { step }), step, deployed, S.w && S.w.dev && S.w.dev.users);
    if (calm()) { pushLog(lines); S.termKey = null; return; }
    lines.forEach((l, i) => setTimeout(() => { pushLog([l]); S.termKey = null; }, i * 260));
    S.el.classList.remove('ok'); void S.el.offsetWidth; S.el.classList.add('ok');
    clearTimeout(S.okT); S.okT = setTimeout(() => S.el && S.el.classList.remove('ok'), 1800);
  };
  // 편집기 탭 이름(칸 1이 만지는 파일)
  C.tabName = w => {
    const dev = w && w.dev, s = dev && dev.slots && dev.slots[0], id = s && s.p;
    const D = G.DevCodeData, P = id && D && D.patches && D.patches[id];
    if (!id) return 'sim.js';
    return P ? D.files[P.x].path.split('/').pop() : id + '.js';
  };
})();
