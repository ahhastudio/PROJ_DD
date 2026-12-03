'use strict';
// 우편함: 목록(새 것 위) · 읽기 · 받기 · 모두 받기 · 지우기(읽고 받은 것) · 90통부터 「곧 넘쳐요」 경고.
// 규칙은 mail.js(mailList · mailRead · mailClaim · mailClaimAll · mailDelete · mailDeleteRead · mailPending).
G.FanMailView = G.FanMailView || {};
(() => {
  const MV = G.FanMailView, h = G.h, A = G.FanAdv;
  MV.open = null;   // 읽고 있는 우편 id

  MV.mount = (V, host) => {
    MV.head = h('div');
    MV.body = h('div.fan-scroll.fan-mlbody');
    host.append(MV.head, MV.body);
  };
  MV.enter = () => { MV.open = null; };

  const hasRw = m => Object.keys(m.rewards).length > 0;
  const date = at => { const d = new Date(at); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const title = m => G.t('fan.mail.' + m.key + '.t', m.vars);

  MV.render = (V, w) => {
    const fan = w.fan, list = G.Fan.mailList(fan), pend = G.Fan.mailPending(fan);
    const m = MV.open != null ? list.find(x => x.id === MV.open) : null;
    if (MV.open != null && !m) MV.open = null;
    V.rebuild(MV.head, JSON.stringify([G.lang, !!m, pend]), () => (m
      ? h('div.fan-advhead', null, h('button.fan-btn.b.sm', { onclick: () => { MV.open = null; V.dirty(); } }, V.icon('back')), h('b', null, G.t('fan.mail.title')))
      : A.head(V, G.t('fan.mail.title'), pend ? h('button.fan-btn.g.sm', { onclick: () => claimAll(V) }, G.t('fan.qb.claimAll'), h('span.fan-qn', null, String(pend))) : null)));
    if (m) { V.rebuild(MV.body, JSON.stringify([G.lang, m.id, m.read, m.claimed]), () => readView(V, fan, m), 'read'); return; }
    V.rebuild(MV.body, JSON.stringify([G.lang, list.map(x => [x.id, x.read, x.claimed])]), () => listView(V, fan, list), 'list');
  };

  const gainOf = (V, r) => G.FanMisc.gain(V, r, G.t('fan.mail.got'));
  const claimAll = V => {
    const r = G.Fan.mailClaimAll(V.world.fan);
    if (!r.count) return;
    G.FanView.autoMark('mail');
    G.Sfx && G.Sfx.play('coin');
    gainOf(V, r.rewards);
    A.forget(); V.dirty();
  };

  const listView = (V, fan, list) => {
    const n = list.length, cap = G.Fan.MAIL_CAP;
    const canDel = list.some(m => m.read && (!hasRw(m) || m.claimed));
    return [
      h('div.fan-mlbar', null, h('span.fan-sub', null, G.t('fan.mail.count', { n, cap })), h('span.grow'),
        h('button.fan-btn.b.sm', { disabled: !canDel, onclick: () => {
          const k = G.Fan.mailDeleteRead(fan);
          if (k) { V.toast(G.t('fan.mail.deletedN', { n: k })); V.dirty(); }
        } }, G.t('fan.mail.delRead'))),
      n >= G.Fan.MAIL_WARN ? h('div.fan-mlwarn', null, '⚠ ', G.t('fan.mail.warn', { n, cap })) : null,
      n ? h('div.fan-mllist', null, ...list.map(m => h('button.fan-mlrow' + (m.read ? '.read' : '') + (hasRw(m) && !m.claimed ? '.gift' : ''), {
        onclick: () => { G.Fan.mailRead(fan, m.id); MV.open = m.id; V.dirty(); },
      }, h('span.env', null, V.icon(hasRw(m) && !m.claimed ? 'chest' : 'mail')),
      h('span.mt', null, h('b', null, title(m)), h('span.fan-sub', null, date(m.at))),
      hasRw(m) ? (m.claimed ? h('span.fan-tok', null, G.t('fan.task.got')) : h('span.rw', null, G.FanTaskView.rewardRow(V, m.rewards, 'fan-trw.sm'))) : null)))
        : h('div.fan-empty', null, G.t('fan.mail.empty')),
    ];
  };

  const readView = (V, fan, m) => [
    h('div.fan-card.fan-mlread', null,
      h('div.fan-h', null, V.icon('mail'), h('span', null, title(m))),
      h('div.fan-sub', null, G.t('fan.mail.from'), ' · ', date(m.at)),
      h('p.txt', null, G.t('fan.mail.' + m.key + '.b', m.vars)),
      hasRw(m) ? h('div.fan-mlgift' + (m.claimed ? '.got' : ''), null, h('div.fan-sub', null, G.t('fan.mail.gift')), G.FanTaskView.rewardRow(V, m.rewards, 'fan-trw.big')) : null,
      h('div.fan-btns', null,
        h('button.fan-btn.r', { disabled: hasRw(m) && !m.claimed, onclick: () => {
          if (!G.Fan.mailDelete(fan, m.id)) { V.toast(G.t('fan.mail.cantDel')); return; }
          MV.open = null; V.toast(G.t('fan.mail.deleted')); V.dirty();
        } }, G.t('fan.mail.del')),
        hasRw(m) && !m.claimed ? h('button.fan-btn.g', { onclick: () => {
          const r = G.Fan.mailClaim(fan, m.id);
          if (!r) return;
          G.FanView.autoMark('mail');
          G.Sfx && G.Sfx.play('coin'); gainOf(V, r.rewards); A.forget(); V.dirty();
        } }, G.t('fan.qb.claim')) : null)),
  ];

  A.register('mail', MV);
})();
