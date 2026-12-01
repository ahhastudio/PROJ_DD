'use strict';
// 기연 카드: 대기 중인 선택지 기연을 그림(ev_<번호>, 없으면 먹 번짐 자리표시) · 글 · 선택지와 함께 보여 준다.
// 장면 위쪽에 "결정을 기다리는 기연 N" 표시 → 누르면 카드. 새 기연이 오면 자동으로 연다(돌파 연출 중이 아니면).
G.XiuEvent = G.XiuEvent || {};
(() => {
  const E = G.XiuEvent, h = G.h;
  E.badge = view => {
    const el = h('button.ev-badge', { onclick: () => E.open(view, view.world) });
    view.overlay.append(el); E.badgeEl = el; E.lastCount = 0;
  };
  E.render = (view, w) => {
    const n = (w.xiu.pending || []).length;
    E.badgeEl.hidden = n === 0;
    E.badgeEl.textContent = '✦ ' + G.t('ui.pending', { n });
    if (n > E.lastCount && !view.busy && !G.ItemCard.el && !E.el) { G.Sfx && G.Sfx.play('event'); E.open(view, w); }
    E.lastCount = n;
  };
  E.close = () => { if (E.el) { E.el.remove(); E.el = null; } };

  E.open = (view, w) => {
    const s = w.xiu, pe = (s.pending || [])[0];
    if (!pe) return;
    E.close();
    const ev = G.D.EVENTS.find(e => e.id === pe.id); if (!ev) return;
    E.pe = pe;   // 카드를 연 순간의 기연 (그 사이 자동 처리될 수 있다)
    const num = ev.id.slice(2), img = G.Assets.img('ev_' + num);
    const left = Math.max(0, Math.ceil(G.Xiu.PENDING_DAYS - (s.day - pe.day)));
    const body = h('div.ev-body', null,
      h('p.ev-text', { text: G.t(ev.textKey) }),
      h('div.ev-q', { text: G.t('ui.choose') }),
      h('div.ev-choices', null, ...ev.choices.map((c, i) => h('button.ev-choice' + (i === ev.safe ? '.safe' : ''), { onclick: () => E.choose(view, w, i) },
        h('span', { text: G.t(c.key) }), c.p != null ? h('small', { text: G.t('ui.chanceP', { p: Math.round(c.p * 100) }) }) : null))),
      h('div.ev-auto', { text: G.t('ui.autoIn', { d: left, c: G.t(ev.choices[ev.safe].key) }) }));
    const card = h('div.ev-card', null,
      h('div.ev-art', null, img ? h('img', { src: img.src, alt: '' }) : h('div.ev-art-ph', null, h('span', { text: '缘' }))),
      body, h('button.card-x', { 'aria-label': 'close', onclick: E.close }, '×'));
    E.el = h('div.card-back', { onpointerdown: e => { if (e.target === E.el) E.close(); } }, card);
    view.cardHost.append(E.el);
  };

  E.choose = (view, w, i) => {
    const s = w.xiu;
    const r = G.Xiu.resolvePending(s, E.pe, i, G.TR.mods(w.tr, Date.now()), G.rng((s.rs ^ Math.floor(Date.now() / 7)) >>> 0));
    if (!r) { G.Desktop.toast(G.t('ui.evGone')); E.close(); return; }
    G.Sfx && G.Sfx.play(r.win ? 'coin' : 'break_fail');
    const body = E.el && E.el.querySelector('.ev-body');
    if (body) body.replaceChildren(
      h('div.ev-result.' + (r.win ? 'win' : 'lose'), { text: G.t(r.win ? 'res.win' : 'res.lose', { sum: G.Xiu.effectText(r.got) }) }),
      h('button.ev-choice', { onclick: () => { E.close(); if ((s.pending || []).length) E.open(view, w); } }, G.t('ui.ok')));
    E.lastCount = (s.pending || []).length;
    view.refresh();
  };
})();
