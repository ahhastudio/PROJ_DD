'use strict';
// 업적 창(시작 메뉴 「업적」): 출시판 업적 목록 · 달성 수. 규칙은 src/core/ach.js(G.Ach).
//   G.AchView.rows(w)  화면용 줄(DOM 없음 — 시험이 읽는다). 숨김 업적은 달성 전엔 이름 · 조건을 가린다
//   G.AchView.toast(list)  달성 알림: 2개까지는 하나씩, 더 많으면(옛 저장 첫 불러오기 등) 한 줄로 묶는다
G.AchView = G.AchView || {};
(() => {
  const V = G.AchView;
  V.rows = w => G.Ach.LIST.map(a => {
    const at = w && w.ach ? w.ach[a.id] : null, done = !!at, veil = a.hidden && !done;
    return { id: a.id, api: a.api, hidden: a.hidden, done, at: typeof at === 'number' && at > 1e12 ? at : null,
      name: G.t(veil ? 'ach.hidden' : a.key), desc: G.t(veil ? 'ach.hiddenD' : a.key + '.d') };
  });
  V.toast = list => {
    if (!list || !list.length || !G.Desktop || !G.Desktop.toast) return;
    if (list.length > 2) G.Desktop.toast('✦ ' + G.t('ach.toastN', { n: list.length }), 'toast-ach');
    else for (const a of list) G.Desktop.toast('✦ ' + G.t('ach.toast', { name: G.t(a.key) }), 'toast-ach');
    if (G.Sfx) G.Sfx.play('ach');
    if (V.body) V.build(V.world);
  };

  const day = at => { try { return new Date(at).toLocaleDateString({ zh: 'zh-CN', ko: 'ko-KR', en: 'en-US' }[G.lang] || undefined); } catch (e) { return ''; } };
  V.build = w => {
    if (!V.body) return;
    const h = G.h, rows = V.rows(w), n = rows.filter(r => r.done).length;
    V.sig = n + ':' + G.lang;
    V.body.replaceChildren(
      h('div.achw-head', null, h('b', { text: G.t('ach.count', { a: n, b: rows.length }) }),
        h('div.achw-bar', null, h('i', { style: { width: Math.round(100 * n / Math.max(1, rows.length)) + '%' } }))),
      h('div.achw-list', null, ...rows.map(r => h('div.achw-row' + (r.done ? '.done' : '') + (r.hidden && !r.done ? '.veil' : ''), { 'data-api': r.api },
        h('span.achw-ico', { text: r.done ? '✦' : r.hidden ? '?' : '◇' }),
        h('div.achw-txt', null, h('b', { text: r.name }), h('small', { text: r.desc })),
        h('span.achw-at', { text: r.done && r.at ? day(r.at) : '' })))));
  };
  V.mount = (body, w) => { V.world = w; V.body = G.h('div.achw'); body.append(V.body); V.build(w); };
  // 시계마다 불린다 — 달성 수나 언어가 바뀐 때만 다시 그린다
  V.render = w => { if (V.body && V.sig !== G.Ach.doneCount(w) + ':' + G.lang) V.build(w); };
  V.app = { id: 'achievements', titleKey: 'ach.title', icon: null, glyph: '✦', rect: { x: 460, y: 70, w: 420, h: 540 },
    mount: (b, w) => V.mount(b, w), render: w => V.render(w), relabel: w => V.build(w) };
})();
