'use strict';
// 임무 화면(일일 · 주간 · 업적 칸) + 출석 화면 · 출석 팝업(하루 첫 진입, view.js가 부른다).
// 규칙은 tasks.js(taskList · taskClaim · taskChest · taskPoints …) · fan_ach.js(achList · achClaim) · checkin.js(checkinState · checkinClaim).
G.FanTaskView = G.FanTaskView || {};
G.FanCheckinView = G.FanCheckinView || {};
(() => {
  const TV = G.FanTaskView, CV = G.FanCheckinView, h = G.h, A = G.FanAdv;
  const REW = [['gold', 'gold'], ['dust', 'dust'], ['dia', 'dia'], ['flyer', 'flyer'], ['stone', 'stone'], ['badge', 'badge'], ['xp', 'xp']];
  // 보상 줄(아이콘 + 수)
  const rewardRow = (V, r, cls) => h('div.' + (cls || 'fan-trw'), null, ...REW.filter(([k]) => r[k] > 0)
    .map(([k, ico]) => h('span.fan-cost', { title: G.t('fan.cur.' + k) }, V.icon(ico), V.fmt(r[k]))));
  TV.rewardRow = rewardRow;
  const sum = (a, b) => { const o = Object.assign({}, a); for (const k in b || {}) o[k] = (o[k] || 0) + b[k]; return o; };

  // ───────── 임무 ─────────
  TV.tab = 'd';
  TV.mount = (V, host) => {
    TV.head = h('div');
    TV.seg = h('div.fan-tseg');
    TV.body = h('div.fan-scroll.fan-tbody');
    host.append(TV.head, TV.seg, TV.body);
  };

  TV.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow();
    const cd = G.Fan.taskClaimable(fan, now, 'd'), cw = G.Fan.taskClaimable(fan, now, 'w'), ca = G.Fan.achClaimable(fan);
    V.rebuild(TV.head, JSON.stringify([G.lang]), () => A.head(V, G.t('fan.adv.tasks')));
    V.rebuild(TV.seg, JSON.stringify([G.lang, TV.tab, cd, cw, ca]), () => h('div.fan-seg', null,
      ...[['d', 'fan.task.daily', cd], ['w', 'fan.task.weekly', cw], ['a', 'fan.ach.title', ca]].map(([k, key, n]) =>
        h('button' + (TV.tab === k ? '.on' : '') + (n ? '.dot' : ''), { onclick: () => { TV.tab = k; V.dirty(); } }, G.t(key)))));
    if (TV.tab === 'a') {
      const list = G.Fan.achList(fan);
      V.rebuild(TV.body, JSON.stringify([G.lang, 'a', list.map(a => [a.have, a.claimed])]), () => achBody(V, fan, list), 'a');
      return;
    }
    const which = TV.tab, list = G.Fan.taskList(fan, now).filter(t => t.which === which), pts = G.Fan.taskPoints(fan, which, now);
    const opened = G.Fan.TASK_CHEST.tiers.map(t => G.Fan.taskChestOpened(fan, which, t, now));
    const left = A.hm((G.Fan.taskResetAt(which, now) - now) / 1000);
    V.rebuild(TV.body, JSON.stringify([G.lang, which, pts, opened, list.map(t => [t.have, t.claimed]), left]), () => taskBody(V, fan, which, list, pts, opened, left), which);
  };

  // 활동 점수 막대 + 상자 다섯
  const chestBar = (V, fan, which, pts, opened) => {
    const C = G.Fan.TASK_CHEST, max = C.tiers[C.tiers.length - 1];
    return h('div.fan-tchest', null,
      h('div.pts', null, h('b', null, String(pts)), h('span', null, G.t('fan.task.pts'))),
      h('div.track', null, h('div.fan-prog', null, h('i', { style: { width: Math.min(100, 100 * pts / max) + '%' } })),
        ...C.tiers.map((t, i) => {
          const st = opened[i] ? 'open' : pts >= t ? 'ready' : 'shut';
          return h('button.ch.' + st, { style: { left: (100 * t / max) + '%' }, title: G.t('fan.task.chest', { n: t }), onclick: () => tapChest(V, fan, which, t, st) },
            V.icon('chest'), h('em', null, String(t)));
        })));
  };
  const tapChest = (V, fan, which, tier, st) => {
    const C = G.Fan.TASK_CHEST;
    if (st !== 'ready') {
      // 열린 · 잠긴 상자는 안에 든 것만 보여 준다
      V.modal(h('div.fan-tpeek', null, h('div.fan-mh', null, V.icon('chest', 'big'), h('b', null, G.t('fan.task.chest', { n: tier }))),
        rewardRow(V, C[which][tier], 'fan-trw.big'),
        h('div.fan-sub', null, G.t(st === 'open' ? 'fan.task.opened' : which === 'w' ? 'fan.task.needW' : 'fan.task.need', { n: tier }))));
      return;
    }
    const r = G.Fan.taskChest(fan, which, tier, G.FanView.gnow());
    if (!r) return;
    G.FanView.autoMark('tasks');
    G.Sfx && G.Sfx.play('coin');
    if (r.mailed) V.toast(G.t('fan.task.mailed'));
    else G.FanMisc.gain(V, r.rewards, G.t('fan.task.chest', { n: tier }));
    A.forget(); V.dirty();
  };

  const taskBody = (V, fan, which, list, pts, opened, left) => {
    const rows = list.slice().sort((a, b) => rank(a) - rank(b));
    return [
      h('div.fan-card.fan-ttop', null,
        h('div.fan-h', null, V.icon('tasks'), G.t(which === 'd' ? 'fan.task.daily' : 'fan.task.weekly'), h('span.grow'),
          h('span.fan-sub.reset', null, V.icon('clock'), G.t('fan.task.reset', { t: left }))),
        chestBar(V, fan, which, pts, opened),
        which === 'w' ? h('div.fan-sub', null, G.t('fan.task.wHint')) : null),
      h('div.fan-tlist', null, ...rows.map(t => h('div.fan-trow' + (t.claimed ? '.got' : t.done ? '.done' : ''), null,
        h('div.tm', null, h('b', null, G.t('fan.task.' + t.id)),
          h('div.fan-prog' + (t.done ? '.full' : ''), null, h('i', { style: { width: (100 * t.have / t.need) + '%' } }), h('em', null, V.fmt(t.have) + ' / ' + V.fmt(t.need)))),
        h('span.tp', null, '+' + t.pts),
        t.claimed ? h('span.fan-tok', null, G.t('fan.task.got'))
          : h('button.fan-btn.sm' + (t.done ? '.g' : '.b'), { disabled: !t.done, onclick: () => {
            const r = G.Fan.taskClaim(fan, t.id, G.FanView.gnow());
            if (!r) return;
            G.FanView.autoMark('tasks');
            G.Sfx && G.Sfx.play('coin');
            V.toast(G.t('fan.task.ptsGot', { n: r.pts, total: r.total }));
            A.forget(); V.dirty();
          } }, G.t('fan.qb.claim'))))),
    ];
  };
  // 받을 수 있음 → 진행 중 → 받음
  const rank = t => (t.claimed ? 2 : t.done ? 0 : 1);

  const achBody = (V, fan, list) => {
    const rows = list.slice().sort((a, b) => rank(a) - rank(b) || b.have / b.need - a.have / a.need);
    const n = list.filter(a => a.done && !a.claimed).length, got = list.filter(a => a.claimed).length;
    return [
      h('div.fan-card.fan-ttop', null, h('div.fan-row', null, V.icon('crown', 'big'),
        h('div.grow', null, h('b', null, G.t('fan.ach.count', { n: got, all: list.length })), h('div.fan-sub', null, G.t('fan.ach.hint'))),
        n ? h('button.fan-btn.g.sm', { onclick: () => {
          const { dia } = G.Fan.achClaimAll(fan);
          G.FanView.autoMark('tasks');
          if (dia) { G.Sfx && G.Sfx.play('coin'); G.FanMisc.gain(V, { dia }, G.t('fan.ach.title')); }
          A.forget(); V.dirty();
        } }, G.t('fan.qb.claimAll'), h('span.fan-qn', null, String(n))) : null)),
      h('div.fan-tlist', null, ...rows.map(a => h('div.fan-trow.ach' + (a.claimed ? '.got' : a.done ? '.done' : ''), null,
        h('span.am', null, V.icon(a.claimed ? 'crown' : 'star')),
        h('div.tm', null, h('b', null, G.t('fan.ach.' + a.id)), h('span.fan-sub', null, G.t('fan.achd.' + a.kind, { n: V.fmt(a.need) })),
          h('div.fan-prog' + (a.done ? '.full' : ''), null, h('i', { style: { width: (100 * a.have / a.need) + '%' } }), h('em', null, V.fmt(a.have) + ' / ' + V.fmt(a.need)))),
        h('span.fan-cost', null, V.icon('dia'), V.fmt(a.dia)),
        a.claimed ? h('span.fan-tok', null, G.t('fan.task.got'))
          : h('button.fan-btn.sm' + (a.done ? '.g' : '.b'), { disabled: !a.done, onclick: () => {
            const r = G.Fan.achClaim(fan, a.id);
            if (!r) return;
            G.FanView.autoMark('tasks');
            G.Sfx && G.Sfx.play('ach');
            V.toast(G.t('fan.ach.got', { name: G.t('fan.ach.' + a.id), n: r.dia }), 'unlock');
            A.forget(); V.dirty();
          } }, G.t('fan.qb.claim'))))),
    ];
  };
  A.register('tasks', TV);

  // ───────── 출석 ─────────
  // 달력 본문: 30칸 + 신규 보너스 7칸 + 받기 단추. onDone = 받은 뒤(팝업은 닫기)
  CV.calendar = (V, fan, now, onDone) => {
    const st = G.Fan.checkinState(fan, now), N = G.Fan.CHECKIN;
    const cell = (r, label, state, big) => h('div.fan-ciday.' + state + (big ? '.big' : ''), null,
      h('span.d', null, label), h('div.ri', null, ...REW.filter(([k]) => r[k] > 0).slice(-2).reverse().map(([k, ico]) => h('span.r', null, V.icon(ico), V.fmt(r[k])))),
      state === 'got' ? h('span.ok', null, '✔') : null);
    const claim = () => {
      const r = G.Fan.checkinClaim(fan, G.FanView.gnow());
      if (!r) return;
      G.FanView.autoMark('checkin');
      G.Sfx && G.Sfx.play('coin');
      G.FanMisc.gain(V, sum(r.reward, r.newbie), G.t('fan.checkin.got', { n: r.day }));
      A.forget(); V.dirty();
      if (onDone) onDone();
    };
    return [
      h('div.fan-cihead', null, V.icon('checkin', 'big'), h('div.grow', null, h('b', null, G.t('fan.checkin.title')),
        h('div.fan-sub', null, G.t('fan.checkin.total', { n: st.n })))),
      st.nbGot < N.newbie.length || st.newbie ? h('div.fan-cinew', null,
        h('div.fan-h', null, V.icon('star'), G.t('fan.checkin.newbie', { n: st.nbGot }), h('span.grow'), h('span.fan-sub', null, G.t('fan.checkin.newbieD'))),
        h('div.row', null, ...N.newbie.map((r, i) => cell(r, String(i + 1), i < st.nbGot ? 'got' : (st.can && i === st.nbGot) ? 'today' : 'next')))) : null,
      h('div.fan-cigrid', null, ...N.cal.map((r, i) => cell(r, G.t('fan.checkin.day', { n: i + 1 }),
        i < st.got ? 'got' : (st.can && i === st.got) ? 'today' : 'next', (i + 1) % 5 === 0))),
      st.can ? h('button.fan-btn.y.wide.fan-cigo', { onclick: claim }, G.t('fan.checkin.claim', { n: st.day }))
        : h('div.fan-cidone', null, G.t('fan.checkin.come')),
    ];
  };

  CV.mount = (V, host) => {
    CV.head = h('div');
    CV.body = h('div.fan-scroll.fan-cibody');
    host.append(CV.head, CV.body);
  };
  CV.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow(), st = G.Fan.checkinState(fan, now);
    V.rebuild(CV.head, JSON.stringify([G.lang]), () => A.head(V, G.t('fan.adv.checkin')));
    V.rebuild(CV.body, JSON.stringify([G.lang, st.can, st.n, st.nbGot]), () => CV.calendar(V, fan, now));
  };
  // 팝업(하루 첫 진입). 바깥을 누르거나 닫기로 닫힌다
  CV.popup = V => {
    const fan = V.world.fan;
    // 다른 창(결제 팝업 · 획득 · 출석 등)이 떠 있으면 겹치지 않게 건너뛴다(다음 날 다시)
    if (!G.Fan.checkinState(fan, G.FanView.gnow()).can || V.root.querySelector('.fan-ov')) return;
    let close = null;
    const box = h('div.fan-cipop', null, ...CV.calendar(V, fan, G.FanView.gnow(), () => close && close()),
      h('button.fan-btn.b.sm.fan-cix', { onclick: () => close() }, '✕'));
    close = V.modal(box, { cls: 'ci' });
  };
  A.register('checkin', CV);
})();
