'use strict';
// 유대 화면: 기준 5명(초상 · 레벨) · 유대 레벨 · 칸 목록(넣기 · 빼기 · 쿨타임 · 다이아로 건너뛰기) · 장마다 늘어나는 칸.
// 모험 탭과 영웅 탭(목록 위 버튼)에서 연다. 규칙은 bond.js(bondAnchors · bondLevel · levelOf · bondPut · bondTake · bondSkip · bondSlots).
G.FanBondView = G.FanBondView || {};
(() => {
  const BV = G.FanBondView, h = G.h, FD = G.FD, A = G.FanAdv;

  BV.mount = (V, host) => {
    BV.head = h('div');
    BV.body = h('div.fan-scroll.fan-bdbody');
    host.append(BV.head, BV.body);
  };

  const slotAt = (fan, i) => (fan.bond && fan.bond.slots && fan.bond.slots[i]) || { id: null, cdUntil: 0 };

  BV.render = (V, w) => {
    const fan = w.fan, now = G.FanView.gnow(), n = G.Fan.bondSlots(fan);
    V.rebuild(BV.head, G.lang, () => A.head(V, G.t('fan.adv.bond')));
    const slots = Array.from({ length: n }, (_, i) => { const s = slotAt(fan, i); return [s.id, s.cdUntil > now]; });
    const anchors = G.Fan.bondAnchors(fan);
    const sig = JSON.stringify([G.lang, anchors, anchors.map(id => fan.heroes[id].lv), slots, slots.map(s => s[0] && G.Fan.levelOf(fan, s[0])), fan.cur.dia >= G.Fan.BOND.skipDia, G.Fan.chapterOf(fan), V.partsTick]);
    V.rebuild(BV.body, sig, () => panel(V, fan, now, anchors), 'bond');
    // 쿨타임 글자는 다시 만들지 않고 바꾼다
    BV.body.querySelectorAll('.fan-bdslot .cd[data-i]').forEach(el => {
      const s = slotAt(fan, +el.dataset.i);
      el.textContent = V.dur((s.cdUntil - now) / 1000);
    });
  };

  const panel = (V, fan, now, anchors) => {
    const lv = G.Fan.bondLevel(fan), n = G.Fan.bondSlots(fan), B = G.Fan.BOND;
    const anchorEls = Array.from({ length: B.anchors }, (_, i) => {
      const id = anchors[i];
      return id ? h('div.fan-bdan', { style: { '--fc': FD.FACTION_META[FD.HERO[id].faction].color }, title: V.heroName(id) },
        V.portrait(id, 48), h('span.lv', null, 'Lv' + fan.heroes[id].lv), h('span.nm', null, V.shortName(id)))
        : h('div.fan-bdan.vac', null, h('span.plus', null, '?'));
    });
    const slotEls = Array.from({ length: n }, (_, i) => slotEl(V, fan, i, now));
    const nextAt = G.Fan.bondNextSlotAt(fan);
    if (nextAt != null) slotEls.push(h('div.fan-bdslot.lock', null, V.icon('lock'), h('span', null, G.t('fan.bd.moreAt', { n: nextAt }))));
    return [
      h('div.fan-card.fan-bdtop', null,
        h('div.fan-h', null, V.icon('crown'), G.t('fan.bd.anchors'), h('span.grow'), h('span.fan-bdlv', null, G.t('fan.bd.level'), h('b', null, String(lv)))),
        h('div.fan-bdans', null, ...anchorEls),
        h('div.fan-sub', null, G.t(anchors.length < B.anchors ? 'fan.bd.needFive' : 'fan.bd.rule', { lv }))),
      h('div.fan-card', null,
        h('div.fan-h', null, V.icon('bond'), G.t('fan.bd.slots'), h('span.grow'), h('span.fan-sub', null, G.t('fan.bd.slotN', { n: slotsUsed(fan, n), all: n }))),
        h('div.fan-bdgrid', null, ...slotEls),
        h('div.fan-sub', null, G.t('fan.bd.cdHint', { h: Math.round(B.cooldown / 3600000) }))),
    ];
  };
  const slotsUsed = (fan, n) => Array.from({ length: n }, (_, i) => slotAt(fan, i)).filter(s => s.id).length;

  const slotEl = (V, fan, i, now) => {
    const s = slotAt(fan, i), B = G.Fan.BOND;
    if (s.id && fan.heroes[s.id]) {
      const id = s.id, real = fan.heroes[id].lv, shared = G.Fan.levelOf(fan, id);
      return h('div.fan-bdslot.full', { style: { '--fc': FD.FACTION_META[FD.HERO[id].faction].color } },
        V.portrait(id, 46),
        h('span.nm', null, V.shortName(id)),
        h('span.lv', null, 'Lv' + shared, shared > real ? h('small', null, ' (' + real + ')') : null),
        h('button.fan-btn.r.sm', { onclick: () => confirmTake(V, i, id) }, G.t('fan.bd.take')));
    }
    if (s.cdUntil > now) return h('div.fan-bdslot.cool', null,
      V.icon('lock'), h('span.cd', { 'data-i': String(i) }, V.dur((s.cdUntil - now) / 1000)),
      h('button.fan-btn.b.sm', { disabled: fan.cur.dia < B.skipDia, onclick: () => {
        if (!G.Fan.bondSkip(fan, i, G.FanView.gnow())) { V.toast(G.t('fan.ui.noDia')); return; }
        A.forget(); V.dirty();
      } }, G.t('fan.bd.skip'), V.cost(fan, 'dia', B.skipDia)));
    return h('button.fan-bdslot.vac', { onclick: () => pick(V, i) }, h('span.plus', null, '+'), h('span', null, G.t('fan.bd.put')));
  };

  const confirmTake = (V, i, id) => {
    const fan = V.world.fan;
    const close = V.modal(h('div', null,
      h('div.fan-mh', null, V.portrait(id, 40), h('b', null, V.heroName(id))),
      h('div.fan-sub', null, G.t('fan.bd.takeQ', { h: Math.round(G.Fan.BOND.cooldown / 3600000) })),
      h('div.fan-btns', null,
        h('button.fan-btn.b', { onclick: () => close() }, G.t('fan.bd.cancel')),
        h('button.fan-btn.r', { onclick: () => { if (G.Fan.bondTake(fan, i, G.FanView.gnow())) { A.forget(); V.dirty(); } close(); } }, G.t('fan.bd.take')))));
  };

  // 넣을 영웅 고르기: 기준 5명 · 이미 칸에 있는 영웅은 못 넣는다. 레벨 낮은 순(공유 이득이 큰 쪽 먼저)
  const pick = (V, i) => {
    const fan = V.world.fan;
    const ids = Object.keys(fan.heroes).filter(id => G.Fan.bondCanPut(fan, id))
      .sort((a, b) => fan.heroes[a].lv - fan.heroes[b].lv || G.Fan.power(fan, b) - G.Fan.power(fan, a) || (a < b ? -1 : 1));
    const close = V.modal(h('div.fan-bdpick', null,
      h('div.fan-mh', null, V.icon('bond', 'big'), h('div', null, h('b', null, G.t('fan.bd.pick')), h('div.fan-sub', null, G.t('fan.bd.pickD', { lv: G.Fan.bondLevel(fan) })))),
      ids.length ? h('div.fan-hgrid.sm', null, ...ids.map(id => G.FanHeroView.card(V, fan, id, { up: false, team: false, onclick: () => {
        if (!G.Fan.bondPut(fan, i, id, G.FanView.gnow())) { V.toast(G.t('fan.bd.cant')); return; }
        close(); V.toast(G.t('fan.bd.done', { name: V.shortName(id), lv: G.Fan.levelOf(fan, id) })); A.forget(); V.dirty(); G.FanView.autoMark('bond');
      } }))) : h('div.fan-empty', null, G.t('fan.bd.none'))));
  };

  A.register('bond', BV);
})();
