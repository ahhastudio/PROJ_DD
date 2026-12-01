'use strict';
// 수선 창 패널: 머리 표시(경지 · 영근 · 수명 · 영석) · 수위 막대 · 수련 탭(배분 · 돌파) · 기연 로그.
// 탭 내용은 "보이는 값의 서명"이 바뀔 때만 다시 그린다(클릭 중에 버튼이 바뀌지 않게).
G.XiuPanel = G.XiuPanel || {};
(() => {
  const P = G.XiuPanel, h = G.h, X = () => G.Xiu, D = () => G.D;

  // 로그 한 줄을 지금 언어로
  P.logText = e => {
    const v = Object.assign({}, e.vars);
    if (Array.isArray(v.stage)) v.stage = G.Xiu.stageText(v.stage[0], v.stage[1]);
    if (typeof v.realm === 'number') v.realm = G.t(G.D.REALMS[v.realm].nameKey);
    if (v.pill) v.pill = G.t('pill.' + v.pill);
    if (v.sys) v.sys = G.t('sys.' + v.sys);
    if (v.sum && typeof v.sum === 'object') v.sum = G.Xiu.effectText(v.sum);   // 기연 결과 요약
    if (v.art) v.art = G.t(G.D.ARTIFACTS[v.art].nameKey);
    if (v.boss) v.boss = G.t('boss.' + v.boss);
    if (typeof v.best === 'number') v.best = G.t('q.' + [0, 1, 2, 3, 5][v.best]);
    return G.t(e.key, v);
  };

  // 숫자 표시: 트레이너 글리치 중엔 난수로 폭주
  P.num = (view, n) => (view.scrambleUntil > performance.now() ? String(Math.floor(Math.random() * 9e6 + 1e5)) : G.fmt(n));

  P.hud = view => {
    const el = h('div.xiu-hud', null,
      h('div.hud-l', null, h('div.realm'), h('div.roots'), h('div.life')),
      h('div.hud-r', null, h('div.stones'), h('div.cp'), h('div.badges')));
    view.hudEl = el; return el;
  };
  P.renderHud = (view, w) => {
    const s = w.xiu, el = view.hudEl, mods = G.TR.mods(w.tr, Date.now());
    el.querySelector('.realm').textContent = s.ascended ? G.t('realm.feisheng') : G.Xiu.stageText(s.realm, s.minor);
    const real = G.Xiu.rootGrade(s.roots), eff = G.Xiu.rootEff(s, mods);
    const rootsEl = el.querySelector('.roots');
    if (eff.mul > real.mul) {
      const ovKey = { 1: 'root.triple', 2: 'root.double', 3: 'root.heaven' }[Math.round(mods.mul('rootGrade'))];
      rootsEl.replaceChildren(h('span.cheat', { text: G.t(ovKey) }), ' ', h('s', { text: G.t(real.gradeKey) }));
    } else rootsEl.textContent = G.t(real.gradeKey);
    const left = G.Xiu.lifeLeft(s), life = el.querySelector('.life');
    life.textContent = left > 0 ? G.t('ui.life', { a: Math.floor(G.Xiu.age(s)), b: Math.floor(G.D.REALMS[s.realm].life + (s.lifeBonus || 0)) }) : G.t('ui.lifeOut');
    life.classList.toggle('bad', left <= 0);
    el.querySelector('.stones').textContent = '◆ ' + P.num(view, s.stones);
    const cp = G.Xiu.combatPower(s, mods); view.cpShown = view.cpShown == null ? cp : view.cpShown + (cp - view.cpShown) * 0.35;
    if (Math.abs(cp - view.cpShown) < 1) view.cpShown = cp;
    const cpEl = el.querySelector('.cp'); cpEl.textContent = G.t('ui.cp') + ' ' + G.fmt(Math.round(view.cpShown)); cpEl.classList.toggle('up', cp > Math.round(view.cpShown));
    const b = [];
    if (s.injury > 0) b.push(h('span.badge.bad', { text: G.t('ui.injury', { d: Math.ceil(s.injury) }) }));
    if (s.toxin >= 30) b.push(h('span.badge.warn', { text: G.t('ui.toxin', { n: Math.round(s.toxin) }) }));
    if (s.debuff.root > 0) b.push(h('span.badge.bad', { text: G.t('ui.rootHurt') }));
    if (s.failStreak > 0) b.push(h('span.badge', { text: G.t('ui.streak', { n: s.failStreak }) }));
    el.querySelector('.badges').replaceChildren(...b);
  };

  P.bar = view => {
    const el = h('div.xiu-bar', null, h('div.fill'), h('span.txt'), h('span.rate'));
    view.barEl = el; return el;
  };
  P.renderBar = (view, w) => {
    const s = w.xiu, need = G.Xiu.need(s), k = s.ascended ? 1 : Math.min(1, s.xiuwei / need);
    view.barEl.querySelector('.fill').style.width = (k * 100).toFixed(2) + '%';
    view.barEl.classList.toggle('full', s.bottleneck || s.capped);
    view.barEl.querySelector('.txt').textContent = s.ascended ? '—' : `${P.num(view, s.xiuwei)} / ${G.fmt(need)}`;
    const mods = G.TR.mods(w.tr, Date.now());
    view.barEl.querySelector('.rate').textContent = G.t('ui.rate', { n: P.num(view, G.Xiu.rate(s, mods) * mods.mul('speed')) });
  };

  // ── 수련 탭: 배분 + 돌파 ──
  P.cultivateTab = (view, w) => {
    const s = w.xiu, box = h('div.tab-cultivate');
    // 배분
    const rows = [['meditate', true], ['train', G.Xiu.unlocked(s, 'train')], ['alchemy', G.Xiu.unlocked(s, 'alchemy')]];
    const alloc = h('div.alloc');
    for (const [k, open] of rows) {
      const pct = Math.round(s.alloc[k] * 100);
      alloc.append(h('label.alloc-row' + (open ? '' : '.locked'), { 'data-k': k },
        h('span.alloc-name', { text: G.t('act.' + k) }),
        open ? h('input', { type: 'range', min: 0, max: 100, step: 5, value: pct, oninput: e => {
          const a = Object.assign({}, s.alloc); a[k] = e.target.value / 100;
          const others = rows.filter(r => r[0] !== k && r[1]).map(r => r[0]), rest = Math.max(0, 1 - a[k]), sum = others.reduce((t, o) => t + a[o], 0);
          for (const o of others) a[o] = sum > 0 ? (a[o] / sum) * rest : rest / others.length;
          G.Xiu.setAlloc(s, a);
          for (const r of box.querySelectorAll('.alloc-row')) { const k2 = r.dataset.k, inp = r.querySelector('input'); if (inp && inp !== e.target) inp.value = Math.round(s.alloc[k2] * 100); const pc = r.querySelector('.alloc-pct'); if (pc && inp) pc.textContent = Math.round(s.alloc[k2] * 100) + '%'; }
        } }) : h('span.lock', { text: '⊘ ' + G.t('ui.unlockAt', { stage: G.Xiu.stageText(...G.Xiu.UNLOCK[k]) }) }),
        h('span.alloc-pct', { text: open ? pct + '%' : '' })));
    }
    box.append(h('h4', { text: G.t('ui.alloc') }), alloc);
    if (G.Xiu.unlocked(s, 'alchemy') && s.alloc.alchemy > 0) box.append(P.craftBar(s));
    // 자동 돌파
    const a = s.auto || (s.auto = { break: false, breakMin: 0.5 });
    box.append(h('label.auto-row', null, h('input', { type: 'checkbox', checked: a.break, onchange: e => { a.break = e.target.checked; view.refresh(); } }),
      h('span', { text: G.t('ui.autoBreak') }),
      h('select', { onchange: e => { a.breakMin = +e.target.value; view.refresh(); } }, ...[0.3, 0.5, 0.7, 0.9].map(v => h('option', { value: v, selected: v === a.breakMin, text: G.t('ui.autoMin', { p: v * 100 }) }))),
      h('small', { text: G.t('ui.autoNote') })));
    // 돌파
    if (s.ascended) box.append(h('div.break-box.done', { text: G.t('log.ascend') }));
    else if (s.capped) box.append(h('div.break-box.capped', null, h('b', { text: G.t('log.tech_cap') }), h('p', { text: G.t('ui.capHint') })));
    else if (s.bottleneck) box.append(P.breakBox(view, w));
    return box;
  };

  // 자주 바뀌는 값은 탭을 다시 그리지 않고 제자리에서 (연단 진행 · 비경령 시간)
  P.live = (view, w) => {
    const s = w.xiu, cb = view.tabBody.querySelector('.craft-bar');
    if (cb) cb.replaceWith(P.craftBar(s));
    const kn = view.tabBody.querySelector('.key-next');
    if (kn) kn.textContent = s.keys < G.D.KEYS.MAX ? ' · ' + G.t('ui.keyNext', { d: Math.ceil(G.D.KEYS.REGEN_DAYS - (s.keyT || 0)) }) : '';
  };
  // 연단 진행 막대
  P.craftBar = s => {
    const c = G.QoL.craft(s), r = c.recipe;
    return h('div.craft-bar' + (c.ready ? '' : '.wait'), null,
      h('span', { text: r ? G.t(G.D.PILLS[r.pill].nameKey) : '—' }),
      h('div.cb', null, h('div', { style: { width: c.pct + '%' } })),
      h('small', { text: c.ready ? G.t('ui.craftEta', { p: c.pct, d: isFinite(c.etaDays) ? c.etaDays : '∞' }) : G.t('ui.craftNoMats') }));
  };
  P.breakBox = (view, w) => {
    const s = w.xiu, target = s.realm + 1, R = G.D.REALMS[target], mods = G.TR.mods(w.tr, Date.now());
    const cap = G.D.tech(s.tech).cap;
    if (cap && cap.realm < target) return h('div.break-box.capped', null, h('b', { text: G.t('ui.techBlocks', { realm: G.t(R.nameKey) }) }), h('p', { text: G.t('ui.capHint') }));
    view.pickPills = (view.pickPills || []).filter(id => (s.pills[id] || 0) > 0 && G.D.PILLS[id].breakFor === target);
    const held = Object.keys(s.pills).filter(id => s.pills[id] > 0 && G.D.PILLS[id] && G.D.PILLS[id].breakFor === target);
    const tribOnly = s.tribRetry === target;
    const chance = tribOnly ? 1 : G.Xiu.breakChance(s, mods, { pills: view.pickPills });
    const slots = h('div.pill-slots', null, ...[0, 1].map(i => {
      const id = view.pickPills[i];
      return h('button.slot' + (id ? '.on' : ''), { disabled: tribOnly || view.busy, onclick: () => {
        if (id) view.pickPills.splice(i, 1);
        else { const free = held.find(p => (s.pills[p] || 0) > view.pickPills.filter(x => x === p).length); if (free) view.pickPills.push(free); }
        view.sig.tab = null; view.render(w);
      } }, id ? G.Assets.iconEl(null, '丹') : '+', h('span', { text: id ? G.t('pill.' + id) : G.t('ui.addPill') }));
    }));
    return h('div.break-box', null,
      h('div.break-head', null, h('b', { text: G.t('ui.breakTo', { realm: G.t(R.nameKey) }) }),
        R.trib ? h('span.trib', { text: G.t('ui.tribN', { n: R.trib }) }) : null, R.demon ? h('span.demon', { text: G.t('ui.demon') }) : null),
      tribOnly ? h('p.hint', { text: G.t('ui.tribRetry') }) : slots,
      h('div.chance', null, h('span', { text: G.t('ui.chance') }), h('b', { text: Math.round(chance * 100) + '%' }),
        s.failStreak > 0 && !tribOnly ? h('small', { text: G.t('ui.streakBonus', { n: Math.round(s.failStreak * G.Xiu.STREAK_BONUS * 100) }) }) : null),
      h('button.break-go', { disabled: view.busy, onclick: () => view.doBreak() }, G.t('ui.breakGo')));
  };

  P.log = view => { const el = h('ol.xiu-log'); view.logEl = el; return el; };
  P.renderLog = (view, w) => {
    const log = w.xiu.log, sig = log.length + ':' + (log[log.length - 1] || {}).day + ':' + G.lang;
    if (view.sig.log === sig) return;
    view.sig.log = sig;
    view.logEl.replaceChildren(...log.slice(-50).reverse().map(e => h('li.lg-' + e.type, { text: P.logText(e) })));
  };
})();
