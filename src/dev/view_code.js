'use strict';
// 개발 도구 — 「코딩 중」 연출: 칸 1에서 개발 중인 기능의 가짜 트레이너 코드가 타이핑된다(편집기 위 작은 패널).
//   위쪽은 DOM 없는 글 도우미(시험 대상: 줄 만들기 · 색칠 HTML · 빌드 줄), 아래쪽은 화면.
//   가볍게: 줄 요소는 고정 개수, 타이핑은 한 줄의 CSS 폭(ch)만 바꾼다. 줄이 끝날 때만 그 줄 하나를 다시 쓴다.
//   창이 숨겨지거나 탭이 안 보이면 멈추고, prefers-reduced-motion이면 타이핑 · 커서 깜빡임 없이 줄만 보인다.
//   코드는 지어낸 일반 코드다(실제 도구 · 회사 · 게임 이름 없음).
G.DevCode = G.DevCode || {};
(() => {
  const C = G.DevCode;
  // 줄 틀: {f} 기능 id · {a} 주소 · {n} 숫자. 토큰 종류: kw 예약어 · fn 함수 · num 숫자 · str 글 · com 주석 · id 그 밖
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
  const KW = new Set(['const', 'let', 'if', 'return', 'for', 'new', 'true', 'false']);
  // 결정론 난수(같은 기능 · 같은 줄 번호면 같은 줄)
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  C.line = (id, k) => {
    const h = hash(id + ':' + k), t = T[(h + k * 7) % T.length];
    return t.replace(/\{f\}/g, id).replace(/\{a\}/g, (0x1000 + (h % 0xefff)).toString(16).toUpperCase()).replace(/\{n\}/g, () => String(1 + (h >>> 8) % 9));
  };
  // 한 줄 → 토큰 [[종류, 글]]
  C.tokens = src => {
    const out = [], ci = src.indexOf('//');
    const code = ci >= 0 ? src.slice(0, ci) : src, com = ci >= 0 ? src.slice(ci) : '';
    const re = /('[^']*'|"[^"]*")|(0x[0-9A-Fa-f]+|\d+(?:\.\d+)?)|([A-Za-z_$][\w$]*)(\s*\()?|(\s+)|([^\w\s'"]+)/g;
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
  // 빌드 줄: 「▸ compiling gold.patch … [#####-----] 43%」(진행 비율 0~1)
  C.bar = (file, r) => {
    const p = Math.max(0, Math.min(1, r || 0)), n = Math.round(p * 12);
    return '▸ compiling ' + file + ' … [' + '#'.repeat(n) + '-'.repeat(12 - n) + '] ' + Math.floor(p * 100) + '%';
  };
  C.file = (id, fix) => id + (fix ? '.hotfix' : '.patch') + '.js';
  // 타이핑 속도(글자/초): 개발 속도에 비례(기본 속도 = 14자/초), 멈췄으면 0
  C.cps = (rate, base) => (rate > 0 ? Math.min(60, 14 * rate / (base > 0 ? base : 1)) : 0);

  // ── 화면 ──
  const LINES = 4;
  const S = C.st = { el: null, key: null, k: 0, ch: 0, at: 0, okUntil: 0 };
  const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  C.mount = () => {
    const h = G.h;
    S.lines = Array.from({ length: LINES }, () => h('div.dvc-l', null, h('span.dvc-n'), h('span.dvc-t')));
    S.head = h('div.dvc-h', null, h('span.dvc-file'), h('span.dvc-st'));
    S.build = h('div.dvc-b');
    S.el = h('div.dv-code', { 'aria-hidden': 'true' }, S.head, h('div.dvc-body', null, ...S.lines), S.build);
    S.key = null;
    return S.el;
  };
  const setLine = (el, num, src, typing) => {
    el.firstChild.textContent = String(num);
    const t = el.lastChild;
    t.innerHTML = C.html(src);
    t.dataset.len = C.len(src);
    el.classList.toggle('typing', !!typing);
    t.style.width = typing ? '0ch' : '';
  };
  // 칸 1의 기능이 바뀌면 처음부터
  const reset = (id, key) => {
    if (S.id && S.id !== id) S.prev = S.id;
    S.key = key; S.id = id; S.k = LINES - 1; S.ch = 0;
    for (let i = 0; i < LINES; i++) setLine(S.lines[i], i + 1, C.line(id, i), i === LINES - 1 && !reduce());
    S.head.firstChild.textContent = C.file(id, key.indexOf('fix:') === 0);
  };
  // 시계 프레임마다(DevView.render): 칸 1 상태를 읽어 그 자리만 고친다
  C.frame = (w, visible) => {
    if (!S.el || !w || !w.dev) return;
    const Dev = G.Dev, dev = w.dev, s = dev.slots && dev.slots[0], id = s && s.p, nx = id && Dev.next(w, id);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now(), dt = Math.min(1, Math.max(0, (now - (S.at || now)) / 1000));
    S.at = now;
    const ok = now < S.okUntil;
    S.el.classList.toggle('ok', ok);
    if (!nx) {
      S.el.classList.add('idle');
      if (!ok) { S.build.textContent = G.t('dev.code.idle'); S.head.lastChild.textContent = ''; }
      return;
    }
    S.el.classList.remove('idle');
    if (S.key !== nx.key) reset(id, nx.key);
    const run = !!(G.Clock && G.Clock.fanRunning(w)), gate = Dev.gated(w, id, nx.step);
    const rate = gate ? 0 : Dev.slotRate(w, 0, id) * Dev.runMul(w, run), pts = (dev.prog && dev.prog[nx.key]) || 0;
    S.el.classList.toggle('paused', !(rate > 0));
    if (!ok) {
      S.build.textContent = C.bar(C.file(id, nx.fix), pts / nx.need);
      S.head.lastChild.textContent = rate > 0 ? G.t('dev.code.run') : G.t('dev.code.paused');
    }
    if (!visible || reduce() || !(rate > 0)) return;
    // 타이핑: 맨 아래 줄 폭만 늘린다. 다 치면 맨 위 줄을 맨 아래로 옮겨 새 줄로
    S.ch += C.cps(rate, Dev.CFG.devRate) * dt;
    const cur = S.lines[LINES - 1], len = +cur.lastChild.dataset.len || 1;
    if (S.ch >= len + 2) {
      cur.classList.remove('typing'); cur.lastChild.style.width = '';
      const top = S.lines.shift();
      S.k++;
      setLine(top, S.k + 1, C.line(id, S.k), true);
      top.parentNode.appendChild(top);
      S.lines.push(top);
      S.ch = 0;
    } else cur.lastChild.style.width = Math.min(len, Math.floor(S.ch)) + 'ch';
  };
  // 그 기능이 완성되면(devReady · devDone) 잠깐 「BUILD OK」
  C.done = id => {
    if (!S.el || (S.id && id !== S.id && id !== S.prev)) return;
    S.okUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 1600;
    S.build.textContent = '✔ BUILD OK — ' + C.file(id) + ' (0 errors, 0 warnings)';
    S.head.lastChild.textContent = G.t('dev.code.ok');
    S.el.classList.add('ok');
  };
})();
