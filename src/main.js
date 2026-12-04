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
    world.lang = nav.startsWith('en') ? 'en' : 'ko';   // 개발 중 기본은 한국어 · 영어 (2026-12-01 사용자 요청). 중국어는 언어 선택에서
    if (G.Usb) G.Usb.newGame(world);   // 책상 장면: 새 게임은 핸드폰이 빠져 있다(옛 저장은 꽂힘)
    if (G.Flow) G.Flow.newGame(world);   // 첫 실행 흐름: 핸드폰 게임에서 시작 → 결제 실패 뒤 PC로(옛 저장은 pc)
  }
  // 책상 장면(2026-12-04 설계서): 방치 용사단은 핸드폰 화면에 늘 떠 있다(창이 아님 — ext). ?nodesk=1이면 예전 바탕화면 창
  const desk = !!G.Desk && !q.get('nodesk');
  if (desk) world.wm.wins.fantasy = Object.assign({ x: 0, y: 0, w: 360, h: 640, z: 0 }, world.wm.wins.fantasy || {}, { open: true, min: false, ext: true });
  else if (world.wm.wins.fantasy) delete world.wm.wins.fantasy.ext;
  if (!desk && G.Flow) G.Flow.skip(world);   // ?nodesk: 바탕화면만 있으니 첫 실행 흐름 없음
  // 책상 장면: 모니터의 주 화면 = 개발 도구 IDE — 최대화로 연다(새 게임 · 옛 저장 한 번씩). 창 단추로 되돌리기 · 끌기는 그대로
  if (desk) { G.WM.maxDefault = id => id === 'devtools'; G.WM.deskMaxOnce(world.wm); }
  G.Desktop.legacy = !!q.get('legacy');   // 숨긴 앱(수선 · 풍령야영 · 디펜스)을 다시 본다
  G.setLang(world.lang);
  document.documentElement.lang = { zh: 'zh-CN', ko: 'ko', en: 'en' }[G.lang];
  document.title = G.t('dev.title');
  if (q.get('dev')) { world.xiu.stones += 1e6; world.tr.mp += 1e5; G.Clock.TIME_MUL = 20; Object.assign(world.fan.cur, { dia: world.fan.cur.dia + 1e5, flyer: world.fan.cur.flyer + 100, gold: world.fan.cur.gold + 1e6, xp: world.fan.cur.xp + 1e6 }); }

  if (q.get('dev') && G.MP) { // devAll은 실행 깃발(저장 안 함). 돈은 world.dev에 들어가므로 저장된다 — 개발용(?dev) 전용
    G.MP.devAll = true;
    if (world.dev) world.dev.money += 1e7;   // 개발용(?dev) 전용 — 개발 출처 돈
  }

  const save = () => G.Save.save(localStorage, world);
  G.WM.register(G.XiuView.app);
  G.WM.register(G.TRView.app);
  G.WM.register(G.SettingsView.app);
  G.WM.register(G.AchView.app);   // 업적 창(시작 메뉴)
  if (!desk) G.WM.register(G.FanView.app);
  if (G.MPView) G.WM.register(G.MPView.app);
  if (G.DevView && world.dev) G.WM.register(G.DevView.app);
  if (G.WebView && world.dev) G.WM.register(G.WebView.app);   // 브라우저 「누리창」 — 요청 게시판(예전 IDE 안 게시판)
  if (G.DevInst && world.dev) for (let i = 1; i <= G.DevInst.MAX; i++) G.WM.register(G.DevInst.app(i));   // 다중 실행기 작은 창 devinst1~7
  // 처음엔 창을 열어 두지 않는다 — 플레이어가 바탕화면 아이콘으로 직접 연다 (2026-12-01 사용자 요청)
  G.Desktop.closeHidden(world);   // 옛 저장에서 숨긴 앱 창이 열려 있으면 닫는다(상태는 남김)
  // 오프라인 정산: 게임 창이 열린 채로 꺼졌다면 비운 시간만큼 (최대 8시간, 트레이너 없이)
  const away = world.savedAt ? Date.now() - world.savedAt : 0;
  const off = G.Offline.apply(world, away);
  const devOff = world.dev && G.Dev && G.Dev.offline ? G.Dev.offline(world, away) : null;   // 개발 도구 돈 · 개발(밤샘 인턴 뒤, 실제 시각, 상한 있음)
  G.Clock.fanAuto(world, Date.now(), null, []);   // 판타지 자동 관리: 불러올 때(오프라인 정산) 한 번 — 창이 열린 채 꺼졌을 때만 · 터져도 시작은 계속(C.fanAuto가 잡는다)
  const deskEls = desk ? G.Desk.mount(world, save, { intro: false }) : null;
  G.Desktop.mount(document.getElementById('desktop'), world, save);
  if (deskEls) { G.FanView.mount(deskEls.fan, world); G.Desk.layout(); }
  if (G.DevInst && world.dev) G.DevInst.sync(world);   // 칸이 있는데 한 번도 안 연 작은 창이 있으면 연다
  // 수선 · 풍령야영을 숨긴 출시판에서는 그쪽 알림(해금 · 병목 · 발각 · 업적)을 띄우지 않는다(?legacy=1이면 그대로)
  const xiuOn = () => !G.Desktop.isHidden('xiuxian');
  if (xiuOn()) { G.Xiu.checkUnlocks(world.xiu, []); G.Ach.checkXiu(world); }
  G.GuideView.mount(document.getElementById('desktop'), world);
  // 오프라인 창 하나에 개발 도구 돈 · 분석 + (있으면) 수선 정산. 개발 도구 창 안의 띠는 닫을 때까지 남는다
  const devShown = devOff && G.DevView && (devOff.money >= 0.01 || devOff.pts >= 1);
  if (devShown) G.DevView.showOffline(devOff);
  if (off || devShown) G.OfflineView.show(document.getElementById('desktop'), off, devShown ? devOff : null);
  // 템포: 자리를 비운 동안 배포된 「새로운 것」도 카드로(정산 창 뒤에)
  const novOff = d => { if (d && d.ev && G.DevNov && G.Dev.novelties) G.DevNov.push(G.Dev.novelties(world, d.ev), world); };
  setTimeout(() => novOff(devOff), 1200);
  // 첫 실행 안내: 띄우는 순간의 언어로 쓰고(G.t를 그때 부른다), 떠 있는 동안 언어를 바꾸면 따라 바뀐다
  if (first && (!G.Flow || G.Flow.pc(world))) setTimeout(() => { const k = G.WM.isMobile() ? 'app.hintTap' : 'app.hint'; G.Desktop.toast(G.t(k), null, k); }, 600);

  G.Clock.start(world, events => {
    for (const e of events) {
      if (!xiuOn() && (e.type === 'unlock' || e.type === 'detected' || e.type === 'bottleneck')) continue;
      if (e.type === 'unlock') G.Desktop.toast(G.XiuPanel.logText(e), 'unlock');
      else if (e.type === 'detected') G.Desktop.toast(G.t('log.detected'), 'bad');
      else if (e.type === 'bottleneck') G.Desktop.toast(G.XiuPanel.logText(e));
      else if (e.type === 'resumeOffline') {   // 잠자기 · 탭 멈춤에서 깸: 새로고침과 같은 오프라인 정산 창
        const d = e.dev && G.DevView && (e.dev.money >= 0.01 || e.dev.pts >= 1) ? e.dev : null;
        if (d) G.DevView.showOffline(d);
        if (e.off || d) G.OfflineView.show(document.getElementById('desktop'), e.off, d);
        novOff(e.dev);
      }
    }
    G.XiuView.onEvents(events, world);
    G.FanView.onEvents(events, world);
    if (G.MPView) G.MPView.onEvents(events, world);
    if (G.MPCrash) G.MPCrash.onEvents(events, world);
    if (G.DevView && world.dev) G.DevView.onEvents(events, world);
    if (xiuOn()) for (const a of G.Ach.checkXiu(world)) { G.Desktop.toast('✦ ' + G.t(a.key) + ' — +' + G.fmt(a.mp) + ' MP', 'toast-ach'); G.Sfx.play('ach'); }
    G.AchView.toast(G.Ach.check(world, Date.now()));   // 출시판 업적: 늘(수선을 숨겨도). 첫 조각에서 불러온 저장 · 오프라인 정산으로 닿은 것도(많으면 한 줄로)
    G.WM.renderAll();
    if (desk) { G.FanView.render(world); G.Desk.render(world); }
    if (G.MPCrash) G.MPCrash.render(world);
    G.Desktop.render();
    if (G.WebView && world.dev) G.WebView.badge(world);   // 새 요청 점(브라우저 아이콘 · 작업 표시줄)
    G.GuideView.render(world);
  });
  setInterval(save, 10000);
  addEventListener('beforeunload', save);
  G.Assets.onLoad(() => { G.WM.sync(); });
  G.world = world;   // 콘솔 디버깅용
})();
