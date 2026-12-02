'use strict';
// 튕김 연출 — 가짜 「응답 없음」 창. 우리 패러디 모양(실제 OS 상표 · 로고 없음). 잃는 것 없음: 시계가 60초 멈출 뿐.
// 남은 시간은 벽시계 haltUntil − Date.now()만 본다(게임 시간 · 배속과 무관).
G.MPCrash = G.MPCrash || {};
(() => {
  const C = G.MPCrash, h = G.h;
  C.active = false;      // 지금 응답 없음 상태로 그리는 중
  C.dismissed = 0;       // [응답 대기]로 대화상자를 접은 haltUntil (같은 튕김에서만 유효)
  C.el = null;

  const fanOpen = w => { const x = w.wm && w.wm.wins.fantasy; return !!(x && x.open); };
  const clearEl = () => { if (C.el) { C.el.remove(); C.el = null; } };

  C.build = w => {
    const mp = w.mp2;
    const left = h('div.mp-hung-left');
    const dlg = h('div.mp-hung-dlg', { role: 'alertdialog' },
      h('div.mp-hung-bar', null, h('span', { text: G.t('app.fantasy') })),
      h('div.mp-hung-main', null, h('span.mp-hung-ico', { 'aria-hidden': 'true', text: '!' }),
        h('div', null, h('b', { text: G.t('mp.crash.title') }), h('p', { text: G.t('mp.crash.body') }))),
      h('div.mp-hung-btns', null,
        h('button', { onclick: () => { C.dismissed = mp.haltUntil; C.render(w); } }, G.t('mp.crash.wait')),
        h('button', { onclick: () => { const b = G.WM.els.fantasy && G.WM.els.fantasy.querySelector('.wb-x'); if (b) b.click(); } }, G.t('mp.crash.close'))));
    C.left = left; C.dlg = dlg;
    return h('div.mp-hung', null, dlg, left);   // 남은 시간은 대화상자 밖 — [응답 대기] 뒤에도 보인다
  };

  C.render = w => {
    const mp = w && w.mp2;
    if (!mp || !G.MP) return;
    const now = Date.now(), halted = G.MP.halted(mp, now);
    if (!halted) {
      if (C.active) {
        C.active = false; clearEl(); delete G.WM.suffix.fantasy; G.WM.sync();
        G.Desktop.toast(G.t('mp.crash.back'), 'unlock');
      }
      const b = document.querySelector('.mp-crash-banner'); if (b) b.remove();
      return;
    }
    if (!C.active) { C.active = true; C.dismissed = 0; G.WM.suffix.fantasy = ' (' + G.t('mp.crash.suffix') + ')'; G.WM.sync(); }
    else { const sfx = ' (' + G.t('mp.crash.suffix') + ')'; if (G.WM.suffix.fantasy !== sfx) { G.WM.suffix.fantasy = sfx; G.WM.sync(); } }
    // 막 + 대화상자: 판타지 창이 열려 있을 때만
    const el = G.WM.els.fantasy, body = el && el.querySelector('.win-body');
    if (fanOpen(w) && body) {
      if (!C.el || C.el.parentNode !== body) { clearEl(); C.el = C.build(w); body.append(C.el); }
      C.dlg.hidden = C.dismissed === mp.haltUntil;
      C.left.textContent = G.t('mp.crash.left', { s: G.MP.haltLeft(mp, now) });
    } else clearEl();
    // ModPal 머리띠
    const hero = document.querySelector('.win-modpal .mp-hero-txt');
    let bn = document.querySelector('.mp-crash-banner');
    if (hero && !bn) { bn = h('div.mp-crash-banner'); hero.append(bn); }
    if (bn) { bn.textContent = '⚠ ' + G.t('mp.crash.banner'); if (!hero) bn.remove(); }
  };

  C.onEvents = (events, w) => {
    for (const e of events) if (e.type === 'mpCrash') {
      G.Desktop.toast(G.t('mp.crash.title'), 'bad');
      G.Sfx && G.Sfx.play('glitch');
      C.render(w);
    }
  };
})();
