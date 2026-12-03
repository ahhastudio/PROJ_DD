'use strict';
// 의뢰 게시판 화면: 목록(등급 별 · 시간 · 조건 · 보상) · 영웅 고르기(조건에 맞는 영웅만, 파견 중은 못 고름) + 자동 채우기
// · 진행 막대(남은 시간) · 받기 · 모두 받기 · 새로 고침(다이아). 규칙은 quests.js(questRoll · questStart · questAuto · questClaim …).
G.FanQuestView = G.FanQuestView || {};
(() => {
  const QV = G.FanQuestView, h = G.h, FD = G.FD, A = G.FanAdv;
  const REW_ICON = { gold: 'gold', dust: 'dust', dia: 'dia', flyer: 'flyer', badge: 'badge' };

  // 새로고침 가능: 오늘 횟수가 남았고 다이아가 되나(값은 하루 n번째 표, 하루 2번)
  const canRefresh = fan => { const c = G.Fan.questRefreshCost(fan); return c != null && fan.cur.dia >= c; };

  QV.mount = (V, host) => {
    QV.head = h('div');
    QV.body = h('div.fan-scroll.fan-qbody');
    host.append(QV.head, QV.body);
  };

  const rewardRow = (V, r) => h('div.fan-qrw', null, ...Object.keys(REW_ICON).filter(k => r[k] > 0)
    .map(k => h('span.fan-cost', { title: G.t('fan.cur.' + k) }, V.icon(REW_ICON[k]), V.fmt(r[k]))));
  const gainToast = (V, r) => V.toast(G.t('fan.qb.got') + ' ' + Object.keys(REW_ICON).filter(k => r[k] > 0).map(k => G.t('fan.cur.' + k) + ' +' + V.fmt(r[k])).join(' · '));

  QV.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow();
    if (G.Fan.questRoll(fan, now)) { A.forget(); G.Desktop.save(); }   // 열 때 오늘 목록을 굴린다(날이 바뀌었을 때만)
    const qs = fan.quests || G.Fan.newQuests();
    const done = G.Fan.questClaimable(fan, now);
    V.rebuild(QV.head, JSON.stringify([G.lang, done, canRefresh(fan)]), () => A.head(V, G.t('fan.adv.quests'),
      done ? h('button.fan-btn.g.sm', { onclick: () => claimAll(V) }, G.t('fan.qb.claimAll'), h('span.fan-qn', null, String(done))) : null));
    // 진행 막대는 다시 만들지 않고 값만 바꾼다(서명에는 끝났는지만)
    const sig = JSON.stringify([G.lang, qs.day, qs.level, qs.xp, qs.list.map(q => [q.id, q.startedAt, q.heroes, G.Fan.questDone(q, now)]), canRefresh(fan), G.Fan.questRefreshCost(fan), V.partsTick]);
    V.rebuild(QV.body, sig, () => board(V, fan, now), 'quests');
    QV.body.querySelectorAll('.fan-qprog[data-q]').forEach(el => {
      const q = qs.list.find(x => x.id === el.dataset.q);
      if (!q || q.startedAt == null) return;
      const tot = q.hours * 3600000, k = Math.min(1, (now - q.startedAt) / tot);
      el.querySelector('i').style.width = (100 * k) + '%';
      el.querySelector('em').textContent = V.dur((q.startedAt + tot - now) / 1000);
    });
  };

  const claimAll = V => {
    const fan = V.world.fan, r = G.Fan.questClaimAll(fan, G.FanView.gnow());
    if (!r.n) return;
    G.Sfx && G.Sfx.play('coin');
    gainToast(V, r.rewards);
    A.forget(); V.dirty();
  };

  const need = (V, q) => h('div.fan-qneed', null,
    h('span.n', { title: G.t('fan.qb.needN', { n: q.need }) }, ...Array.from({ length: q.need }, () => V.icon('heroes'))),
    h('span.rar', { style: { '--rc': V.RAR_COLOR[q.minRar] } }, G.t('fan.rar.' + q.minRar) + '+'),
    q.faction ? h('span.fac', null, V.facDot(q.faction), V.facName(q.faction)) : null);

  const board = (V, fan, now) => {
    const qs = fan.quests, Q = G.Fan.QUESTS, L = Q.levels, lv = G.Fan.questLevel(fan);
    const nextXp = L[lv] ? L[lv].xp : null;
    const list = qs.list.slice().sort((a, b) => rank(a, now) - rank(b, now) || b.tier - a.tier);
    return [
      h('div.fan-card.fan-qtop', null,
        h('div.fan-row', null, V.icon('board', 'big'), h('div.grow', null,
          h('b', null, G.t('fan.qb.level', { n: lv })),
          h('div.fan-sub', null, nextXp != null ? G.t('fan.qb.xp', { xp: qs.xp, need: nextXp, tier: Q.xpTier }) : G.t('fan.qb.xpMax'))),
        h('button.fan-btn.b.sm', { disabled: !canRefresh(fan), title: G.t('fan.qb.refreshT'), onclick: () => {
          if (!G.Fan.questRefresh(fan, G.FanView.gnow())) { V.toast(G.t('fan.ui.noDia')); return; }
          V.toast(G.t('fan.qb.refreshed')); V.dirty();
        } }, G.t('fan.qb.refresh'), G.Fan.questRefreshCost(fan) == null ? null : V.cost(fan, 'dia', G.Fan.questRefreshCost(fan)))),
        nextXp != null ? h('div.fan-prog', null, h('i', { style: { width: (100 * Math.min(1, qs.xp / nextXp)) + '%' } })) : null),
      list.length ? h('div.fan-qlist', null, ...list.map(q => card(V, fan, q, now))) : h('div.fan-empty', null, G.t('fan.qb.empty')),
      h('div.fan-sub.hint', null, G.t('fan.qb.hint')),
    ];
  };
  // 끝남 → 진행 중 → 안 시작
  const rank = (q, now) => (G.Fan.questDone(q, now) ? 0 : q.startedAt != null ? 1 : 2);

  const card = (V, fan, q, now) => {
    const isDone = G.Fan.questDone(q, now), run = q.startedAt != null && !isDone;
    return h('div.fan-qcard' + (q.team ? '.team' : '') + (isDone ? '.done' : run ? '.run' : ''), { style: { '--tc': V.Q_COLOR[q.tier] } },
      h('div.qh', null, V.stars(q.tier), q.team ? h('span.fan-qteam', null, G.t('fan.qb.team')) : null, h('span.grow'),
        h('span.hr', null, V.icon('clock'), G.t('fan.qb.hours', { n: q.hours }))),
      h('div.qm', null, need(V, q), rewardRow(V, q.reward)),
      q.startedAt != null ? h('div.qheroes', null, ...q.heroes.map(id => V.portrait(id, 30)),
        run ? h('div.fan-prog.fan-qprog', { 'data-q': q.id }, h('i'), h('em')) : h('b.ok', null, G.t('fan.qb.finished'))) : null,
      h('div.qa', null,
        isDone ? h('button.fan-btn.g.sm', { onclick: () => {
          const r = G.Fan.questClaim(fan, q.id, G.FanView.gnow());
          if (!r) return;
          G.Sfx && G.Sfx.play('coin'); gainToast(V, r.rewards); A.forget(); V.dirty();
        } }, G.t('fan.qb.claim'))
          : run ? null
            : h('button.fan-btn.y.sm', { onclick: () => picker(V, q.id) }, G.t('fan.qb.send'))));
  };

  // ── 영웅 고르기(팝업) ──
  const picker = (V, qid) => {
    const fan = V.world.fan, q = fan.quests.list.find(x => x.id === qid);
    if (!q) return;
    let sel = [];
    const grid = h('div.fan-hgrid.sm'), count = h('b'), go = h('button.fan-btn.g');
    const STATE_ORDER = { ok: 0, busy: 1, rarity: 2, faction: 3 };
    const ids = Object.keys(fan.heroes).map(id => ({ id, st: G.Fan.questHeroState(fan, qid, id), pw: G.Fan.power(fan, id) }))
      .sort((a, b) => STATE_ORDER[a.st] - STATE_ORDER[b.st] || a.pw - b.pw || (a.id < b.id ? -1 : 1));
    const draw = () => {
      grid.replaceChildren(...ids.map(({ id, st }) => {
        const c = G.FanHeroView.card(V, fan, id, { up: false, team: false, on: sel.includes(id), dim: st !== 'ok', onclick: () => {
          if (st !== 'ok') { V.toast(G.t('fan.qb.why.' + st)); return; }
          sel = sel.includes(id) ? sel.filter(x => x !== id) : sel.length < q.need ? sel.concat(id) : sel;
          draw();
        } });
        if (st !== 'ok') c.append(h('span.fan-qwhy', null, G.t('fan.qb.tag.' + st)));
        return c;
      }));
      count.textContent = sel.length + ' / ' + q.need;
      go.disabled = sel.length !== q.need;
    };
    go.append(G.t('fan.qb.start'));
    go.onclick = () => {
      if (!G.Fan.questStart(fan, qid, sel, G.FanView.gnow())) { V.toast(G.t('fan.qb.cant')); return; }
      close(); V.toast(G.t('fan.qb.started', { h: q.hours })); A.forget(); V.dirty(); G.FanView.autoMark('quests');
    };
    const auto = h('button.fan-btn.b', { onclick: () => {
      const pick = G.Fan.questAuto(fan, qid);
      if (!pick) { V.toast(G.t('fan.qb.noFit')); return; }
      sel = pick; draw();
    } }, G.t('fan.qb.auto'));
    const box = h('div.fan-qpick', null,
      h('div.fan-mh', null, V.stars(q.tier), h('b', null, G.t('fan.qb.pick'))),
      need(V, q),
      h('div.fan-row.cnt', null, h('span.fan-sub', null, G.t('fan.qb.chosen')), count),
      grid,
      h('div.fan-btns', null, auto, go));
    draw();
    const close = V.modal(box);
  };

  A.register('quests', QV);
})();
