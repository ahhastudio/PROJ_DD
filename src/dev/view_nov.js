'use strict';
// 템포 연출(2026-12-03 설계서 1차 3) — 「새로운 것」 카드 · 「큰 순간」 화면 전체 연출. 규칙(가려내기 · 줄)은 novelty.js.
//   G.DevNov.push(items, w)  새로운 것들을 줄에 넣고 차례로 보여 준다
//     · 큰 순간: 늘 화면 전체(잠깐 어두워짐 + 가운데 큰 카드 + 효과음) — 드물어서(30~40분에 하나) 끊어도 된다
//     · 작은 것: 개발 도구 창이 보이면 화면 위쪽 가운데 카드(3.6초, 눌러 닫기), 아니면 바탕화면 알림
//   G.DevBig.show({ kicker, title, sub, badge, tone, sfx, reveal }, onDone)  큰 카드 하나(사양 업그레이드도 이것을 쓴다 — sfx 'env',
//     reveal = 덮개를 옅게 하고 카드를 아래로: 뒤에서 화면이 커지거나 CRT가 꺼지는 게 보이게)
// 불러올 때 DOM을 만지지 않는다(시험 vm에서도 로드된다). 경로 고르기(route)는 DOM 없이 시험한다.
G.DevNov = G.DevNov || {};
G.DevBig = G.DevBig || {};
(() => {
  const N = G.DevNov, B = G.DevBig, Dev = () => G.Dev;
  const h = (...a) => G.h(...a);
  N.CARD_MS = 3600;
  B.MS = 6500;
  B.REVEAL_MS = 900;   // 사양 업그레이드: 큰 카드가 뜨고 이만큼 뒤에 화면이 바뀐다

  // 어디로 보내나: 'big' 화면 전체 · 'card' 위쪽 카드 · 'toast' 바탕화면 알림
  N.route = (c, devVisible) => (c.type === 'big' ? 'big' : devVisible ? 'card' : 'toast');
  // 개발 도구 창이 지금 보이나(열림 · 최소화 아님 · 휴대폰이면 맨 위 창)
  N.devVisible = w => {
    const s = w && w.wm && w.wm.wins && w.wm.wins.devtools;
    if (!s || !s.open || s.min) return false;
    return !(G.WM && G.WM.isMobile && G.WM.isMobile()) || G.WM.top(w.wm) === 'devtools';
  };
  // 큰 카드 꾸밈: 배지 글자 · 색
  N.bigLook = it => (it.kind === 'spd' ? { badge: '×' + it.x, tone: 'spd' } : it.kind === 'stage' ? { badge: it.pct + '%', tone: 'stage' } : it.kind === 'pb' ? { badge: '×' + G.fmtS(it.n / Dev().PB[it.stage - 1].n), tone: 'stage' } : { badge: it.glyph || it.badge || '★', tone: it.tone || 'env' });

  N.q = null;
  N.busy = false;
  const root = () => (typeof document !== 'undefined' ? document.getElementById('desktop') : null);

  N.push = (items, w) => {
    if (!items || !items.length) return;
    N.w = w || N.w;
    N.q = N.q || Dev().novQueue();
    Dev().novPush(N.q, items);
    N.pump();
  };
  N.pump = () => {
    if (N.busy || !N.q || !root()) return;
    const c = Dev().novNext(N.q);
    if (!c) return;
    const w = N.w, r = N.route(c, N.devVisible(w));
    if (r === 'toast') {
      for (const it of c.items) { const t = Dev().novText(w, it); G.Desktop && G.Desktop.toast(t.title + ' — ' + t.hint, 'nov'); }
      G.Sfx && G.Sfx.play('unlock');
      return N.pump();
    }
    N.busy = true;
    const done = () => { N.busy = false; setTimeout(N.pump, 250); };
    if (r === 'big') {
      const it = c.items[0], t = Dev().novText(w, it), lk = N.bigLook(it);
      const spec = it.kind === 'env';
      B.show({ kicker: G.t('dev.nov.bigKicker'), title: t.title, sub: t.hint, badge: lk.badge, tone: lk.tone, sfx: spec ? 'env' : 'big', reveal: spec }, done);
      // 사양 업그레이드: 카드가 뜬 뒤 화면이 바뀐다(CRT 꺼짐 · 화면 커짐 · 끊김 줄어듦) — 덮개가 옅어서 뒤가 보인다
      if (spec && G.Desktop && G.Desktop.specReveal) setTimeout(() => G.Desktop.specReveal(it.stage), B.REVEAL_MS);
    } else card(c.items, w, done);
  };

  // ── 위쪽 카드 ──
  const card = (items, w, onDone) => {
    const el = h('div.nov-card', { role: 'status' },
      h('small.nov-k', { text: G.t('dev.nov.kicker') + (items.length > 1 ? ' · ' + items.length : '') }),
      ...items.map(it => { const t = Dev().novText(w, it); return h('div.nov-row.k-' + it.kind, null, h('b', { text: t.title }), h('span', { text: t.hint })); }));
    let gone = false;
    const close = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => { el.remove(); onDone(); }, 260); };
    el.onclick = close;
    root().append(el);
    G.Sfx && G.Sfx.play('unlock');
    setTimeout(close, N.CARD_MS + (items.length - 1) * 900);
  };

  // ── 큰 순간 ──
  B.show = (o, onDone) => {
    const rt = root();
    if (!rt) { if (onDone) onDone(); return; }
    const el = h('div.nov-big.tone-' + (o.tone || 'env') + (o.reveal ? '.reveal' : ''), { role: 'dialog' },
      h('div.nov-big-card', null,
        h('div.nov-big-badge', { text: o.badge || '★' }),
        h('small.nov-big-k', { text: o.kicker || '' }),
        h('b.nov-big-t', { text: o.title || '' }),
        h('p.nov-big-s', { text: o.sub || '' }),
        h('button.nov-big-ok', { text: G.t('dev.nov.ok') })));
    let gone = false;
    const close = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => { el.remove(); if (onDone) onDone(); }, 360); };
    el.onclick = close;
    rt.append(el);
    G.Sfx && G.Sfx.play(o.sfx || 'big');
    setTimeout(close, B.MS);
  };
})();
