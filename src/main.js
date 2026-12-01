'use strict';
// 시작: 저장 불러오기 → 바탕화면 · 창 등록 → 시계 → 주기 저장.
// 개발용: ?dev=1 (영석 +100만, 시간 ×20) · ?reset=1 (저장 지우고 새로 시작)
(() => {
  const q = new URLSearchParams(location.search);
  if (q.get('reset')) { try { localStorage.removeItem(G.Save.KEY); } catch (e) { /* 무시 */ } }
  const world = G.Save.load(localStorage);
  const first = !world.wm || !world.wm.wins;
  if (first) {
    world.wm = G.WM.newState();
    const nav = (navigator.language || 'zh').toLowerCase();
    world.lang = nav.startsWith('ko') ? 'ko' : nav.startsWith('zh') ? 'zh' : nav.startsWith('en') ? 'en' : 'zh';
  }
  G.setLang(world.lang);
  document.documentElement.lang = { zh: 'zh-CN', ko: 'ko', en: 'en' }[G.lang];
  if (q.get('dev')) { world.xiu.stones += 1e6; world.tr.mp += 1e5; G.Clock.TIME_MUL = 20; }

  const save = () => G.Save.save(localStorage, world);
  G.WM.register(G.XiuView.app);
  G.WM.register(G.TRView.app);
  // 처음엔 수선 창이 맨 위 (휴대폰에선 맨 위 창만 보인다)
  if (first) { G.WM.open(world.wm, 'trainer', G.TRView.app.rect); G.WM.open(world.wm, 'xiuxian', G.XiuView.app.rect); }
  G.Desktop.mount(document.getElementById('desktop'), world, save);
  G.Xiu.checkUnlocks(world.xiu, []);

  G.Clock.start(world, events => {
    for (const e of events) {
      if (e.type === 'unlock') G.Desktop.toast(G.XiuPanel.logText(e), 'unlock');
      else if (e.type === 'detected') G.Desktop.toast(G.t('log.detected'), 'bad');
      else if (e.type === 'bottleneck') G.Desktop.toast(G.XiuPanel.logText(e));
    }
    G.WM.renderAll();
    G.Desktop.render();
  });
  setInterval(save, 10000);
  addEventListener('beforeunload', save);
  G.Assets.onLoad(() => { G.WM.sync(); });
  G.world = world;   // 콘솔 디버깅용
})();
