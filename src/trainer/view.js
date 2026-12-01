'use strict';
// 트레이너 창(风铃夜影修改器) — 실제 FLiNG 트레이너 모양: 한 줄 = 기능 + 단축키, 맨 위 主初始化, 아래 위험 막대 · MP · 경고.
G.TRView = G.TRView || {};
(() => {
  const V = G.TRView, T = G.TR, h = G.h;
  V.sig = null;
  const ROOT_KEYS = { 1: 'root.triple', 2: 'root.double', 3: 'root.heaven' };
  const fmtX = v => '×' + (Math.round(v * 10) / 10);

  V.mount = (body, w) => {
    V.world = w;
    V.rows = h('div.tr-rows');
    V.status = h('div.tr-game');
    V.foot = h('div.tr-foot', null,
      h('div.tr-risk', null, h('span.lbl'), h('div.meter', null, h('div.fill')), h('span.pct')),
      h('div.tr-mp'), h('div.tr-warn'));
    V.lock = h('div.tr-lock');
    body.append(h('div.trainer', null, h('div.tr-banner', null, h('span.tr-logo'), h('span.tr-sub')), V.status, V.rows, V.foot, V.lock));
    V.installKeys();
    V.render(w);
  };

  const now = () => Date.now();
  const connected = w => !!(w.wm.wins.xiuxian && w.wm.wins.xiuxian.open);

  // 값이 바뀐 순간 수선 창 글리치
  const changed = () => { if (G.XiuView.glitch) G.XiuView.glitch(); G.Desktop.save(); V.sig = null; V.render(V.world); };

  V.toggle = id => { if (T.toggle(V.world.tr, id, now())) changed(); };

  V.row = (w, f, i) => {
    const tr = w.tr, realm = w.xiu.realm, own = tr.owned[f.id], on = !!tr.on[f.id];
    const live = connected(w) && !T.isLocked(tr, now());
    const cells = [];
    cells.push(h('input', { type: 'checkbox', checked: on, disabled: !own || f.locked || !live || (f.id !== 'master' && !tr.on.master && false), onchange: () => V.toggle(f.id) }));
    cells.push(h('span.tr-name', { text: G.t(f.labelKey) }));
    // 값 칸
    if (f.kind === 'value' && own) {
      if (f.steps) {
        cells.push(h('select.tr-val', { disabled: !live, onchange: e => { T.setValue(tr, f.id, +e.target.value); if (on) changed(); } },
          ...f.steps.filter(x => x <= tr.caps[f.id]).map(x => h('option', { value: x, selected: x === tr.values[f.id], text: G.t(ROOT_KEYS[x]) }))));
      } else {
        const inp = h('input.tr-val', { type: 'text', inputmode: 'decimal', value: tr.values[f.id], disabled: !live, 'aria-label': G.t(f.labelKey) });
        const commit = () => { const before = tr.values[f.id]; const v = T.setValue(tr, f.id, inp.value); inp.value = v; if (v !== before && on) changed(); };
        inp.addEventListener('change', commit);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { commit(); inp.blur(); } });
        cells.push(inp);
      }
      const nextRealm = T.nextCapRealm(tr, f.id), stepsLeft = (f.steps || T.CAP_STEPS).some(x => x > tr.caps[f.id] && x <= f.capMax);
      if (stepsLeft) {
        const cost = T.capCost(tr, f.id), realmOk = realm >= nextRealm;
        cells.push(h('button.tr-raise', { disabled: !realmOk || tr.mp < cost, title: realmOk ? '' : G.t('tr.needRealm', { realm: G.t(G.D.REALMS[nextRealm].nameKey) }),
          onclick: () => { if (T.raiseCap(tr, f.id, realm)) { G.Desktop.save(); V.sig = null; V.render(w); } } },
          realmOk ? `▲ ${G.fmt(cost)}` : `⊘ ${G.t(G.D.REALMS[nextRealm].nameKey)}`));
      } else cells.push(h('span.tr-max', { text: 'MAX' }));
    } else cells.push(h('span.tr-val-ph'), h('span'));
    cells.push(h('kbd', { text: f.hotkey }));
    // 구매 / 잠김
    if (f.locked) cells.push(h('span.tr-locked', { text: '⊘ ' + G.t('tr.lockedNext') }));
    else if (!own) {
      const realmOk = realm >= (f.minRealm || 0);
      cells.push(h('button.tr-buy', { disabled: !realmOk || tr.mp < f.cost, onclick: () => { if (T.buy(tr, f.id, realm)) { G.Sfx.play('buy'); G.Desktop.save(); V.sig = null; V.render(w); } } },
        realmOk ? G.t('tr.buyCost', { n: G.fmt(f.cost) }) : '⊘ ' + G.t(G.D.REALMS[f.minRealm].nameKey)));
    } else cells.push(h('span.tr-owned', { text: f.kind === 'value' && own ? fmtX(tr.caps[f.id]) + ' max' : '' }));
    return h('div.tr-row' + (on ? '.on' : '') + (own ? '' : '.unowned') + (f.id === 'master' ? '.master' : ''), null, ...cells);
  };

  V.render = w => {
    if (!V.rows) return;
    const tr = w.tr, locked = T.isLocked(tr, now()), conn = connected(w);
    const affordable = T.FEATURES.map(f => (tr.mp >= f.cost ? 1 : 0) + (f.kind === 'value' && tr.owned[f.id] && tr.mp >= T.capCost(tr, f.id) ? 2 : 0)).join('');
    const sig = JSON.stringify([G.lang, tr.owned, tr.on, tr.caps, tr.values, w.xiu.realm, locked, conn, affordable]);
    if (sig !== V.sig) {
      // 입력 중인 칸이 있으면 다시 그리지 않는다
      if (!(document.activeElement && V.rows.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'text')) {
        V.sig = sig;
        V.rows.replaceChildren(...T.FEATURES.map((f, i) => V.row(w, f, i)));
      }
    }
    V.status.replaceChildren(h('span', { text: G.t('tr.game') }), conn ? h('span.ok', { text: '● ' + G.t('tr.connected') }) : h('span.bad', { text: '○ ' + G.t('tr.noGame') }));
    V.root = V.rows.closest('.win');
    if (V.root) { V.root.querySelector('.tr-sub').textContent = 'v1.0.3 · ' + G.t('app.xiuxian'); V.root.querySelector('.tr-logo').textContent = G.t('tr.logo'); }
    const risk = tr.risk, fill = V.foot.querySelector('.fill');
    fill.style.width = risk.toFixed(1) + '%';
    V.foot.querySelector('.tr-risk').classList.toggle('hot', risk >= 70);
    V.foot.querySelector('.lbl').textContent = G.t('tr.risk');
    V.foot.querySelector('.pct').textContent = Math.round(risk) + '%';
    V.foot.querySelector('.tr-mp').textContent = G.t('tr.mp') + '  ' + G.fmt(Math.floor(tr.mp)) + ' MP  (+' + G.fmt(Math.round(V.mpRate || 0)) + '/s)';
    V.foot.querySelector('.tr-warn').textContent = G.t('tr.warn');
    V.lock.hidden = !locked;
    if (locked) V.lock.textContent = G.t('tr.disconnected', { s: Math.ceil((tr.lockedUntil - now()) / 1000) });
  };

  // MP 초당 증가량 표시용
  let lastMp = null, lastT = 0;
  V.sample = w => { const t = now(); if (lastMp != null && t - lastT > 900) { V.mpRate = (w.tr.mp - lastMp) / ((t - lastT) / 1000); lastMp = w.tr.mp; lastT = t; } if (lastMp == null) { lastMp = w.tr.mp; lastT = t; } };

  // 단축키: Ctrl+F1 = 主初始化, 숫자패드 1~8 (노트북은 Alt+1~8). 글자를 치는 중이면 무시
  V.installKeys = () => {
    if (V.keysOn) return; V.keysOn = true;
    document.addEventListener('keydown', e => {
      const tg = e.target, tag = tg && tg.tagName;
      if (tag === 'INPUT' && tg.type === 'text' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'F1' && e.ctrlKey) { e.preventDefault(); V.toggle('master'); return; }
      let n = null;
      const m = /^Numpad([1-8])$/.exec(e.code); if (m) n = +m[1];
      const d = /^Digit([1-8])$/.exec(e.code); if (d && e.altKey) { n = +d[1]; e.preventDefault(); }
      if (n && T.FEATURES[n]) V.toggle(T.FEATURES[n].id);
    });
  };

  V.app = {
    id: 'trainer', titleKey: 'tr.name', icon: 'desk_trainer', glyph: '月', rect: { x: 652, y: 60, w: 560, h: 560 },
    mount: (body, w) => V.mount(body, w), render: w => { V.sample(w); V.render(w); }, relabel: w => { V.sig = null; V.render(w); },
  };
})();
