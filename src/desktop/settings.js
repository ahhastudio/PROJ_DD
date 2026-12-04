'use strict';
// 설정 창: 소리 · 배경음 · 음량 · 효과(떠오르는 숫자 · 화면 효과 끄기) · 언어 · 저장 내보내기/불러오기 · 처음부터 · 안내 다시 보기
G.SettingsView = G.SettingsView || {};
(() => {
  const V = G.SettingsView, h = G.h;
  const row = (label, ctl) => h('label.set-row', null, h('span', { text: label }), ctl);
  V.mount = (body, w) => { V.world = w; V.body = h('div.settings'); body.append(V.body); V.build(w); };
  V.build = w => {
    const st = w.settings, save = () => { G.Sfx.apply(); G.Desktop.save(); };
    const chk = key => h('input', { type: 'checkbox', checked: st[key], onchange: e => { st[key] = e.target.checked; save(); } });
    const io = h('textarea.set-io', { rows: 4, spellcheck: 'false', placeholder: G.t('set.ioHint') });
    V.body.replaceChildren(
      h('h4', { text: G.t('set.sound') }),
      row(G.t('set.sfx'), chk('sound')), row(G.t('set.bgm'), chk('bgm')),
      row(G.t('set.volume'), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: st.volume, oninput: e => { st.volume = +e.target.value; G.Sfx.apply(); }, onchange: () => save() })),
      row(G.t('set.particles'), chk('particles')),
      // 사양 업그레이드의 작은 화면 · FPS 표시 · 꾸밈 움직임을 끈다(바로 적용)
      row(G.t('set.fxOff'), h('input', { type: 'checkbox', checked: !!st.fxOff, onchange: e => { st.fxOff = e.target.checked; G.Desktop.applySpec(G.Desktop.specShown, false); save(); } })),
      h('h4', { text: G.t('set.theme') }),
      h('div.set-langs', null, ...G.Save.THEMES.map(t => h('button' + (G.Desktop.theme() === t ? '.on' : ''), { onclick: () => { G.Desktop.setTheme(t); V.build(w); } }, G.t('set.theme.' + t)))),
      h('h4', { text: G.t('set.lang') }),
      h('div.set-langs', null, ...[['ko', '한국어'], ['en', 'English'], ['zh', '中文']].map(([l, n]) => h('button' + (G.lang === l ? '.on' : ''), { onclick: () => { G.Desktop.setLang(l); V.build(w); } }, n))),
      h('h4', { text: G.t('set.save') }),
      h('div.set-btns', null,
        h('button', { onclick: () => { io.value = btoa(unescape(encodeURIComponent(G.Save.serialize(w)))); io.select(); } }, G.t('set.export')),
        h('button', { onclick: () => { try { const str = decodeURIComponent(escape(atob(io.value.trim()))); if (!G.Save.deserialize(str)) throw 0; G.Save.suspended = true; localStorage.setItem(G.Save.KEY, str); location.reload(); } catch (e) { G.Desktop.toast(G.t('set.bad'), 'bad'); } } }, G.t('set.import')),
        h('button', { onclick: () => { w.tut = 0; G.GuideView.render(w); G.Desktop.save(); G.Desktop.toast(G.t('set.guideOn')); } }, G.t('set.guide')),
        w.fanTut && G.FanTut ? h('button', { onclick: () => { G.FanTut.replay(w.fanTut); G.Desktop.save(); G.Desktop.toast(G.t('set.fanTutOn')); } }, G.t('set.fanTut')) : null,
        h('button.danger', { onclick: () => { if (confirm(G.t('set.resetQ'))) { G.Save.suspended = true; localStorage.removeItem(G.Save.KEY); location.replace(location.pathname); } } }, G.t('set.reset'))),
      io,
      h('p.set-ver', { text: 'v0.1 · ' + G.t('app.xiuxian') }));
  };
  V.app = { id: 'settings', titleKey: 'set.title', icon: null, glyph: '⚙', rect: { x: 420, y: 90, w: 380, h: 520 }, mount: (b, w) => V.mount(b, w), render: () => {}, relabel: w => V.build(w) };
})();
