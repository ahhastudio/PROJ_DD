'use strict';
// 「방치 용사단」 창: 위 자원 막대 · 가운데 탭 화면 · 아래 탭(전투 · 영웅 · 모집 · 모험 · 가방). 모험 탭은 view_adv.js. 창 관리자에 등록한다.
// 탭 화면은 서명(sig)이 바뀔 때만 다시 만든다. 누르는 중(hold)에는 다시 만들지 않는다(버튼이 사라지지 않게).
// 전투 장면은 view_battle.js가 requestAnimationFrame으로 따로 그린다.
G.FanView = G.FanView || {};
(() => {
  const V = G.FanView, h = G.h;
  // 판타지 규칙에 넘길 시각 = 게임 시각(실제 + fan.clockOff). ModPal mods · 튕김 멈춤은 실제 시각 그대로
  V.gnow = () => G.Clock.fanNow(V.world, Date.now());
  V.tab = 'battle'; V.sig = {}; V.hold = false;

  // ── 작은 그림(인라인 SVG) ──
  const SVG = {
    gold: '<circle cx="12" cy="12" r="9" fill="#ffcf3a" stroke="#a8730c" stroke-width="2"/><circle cx="12" cy="12" r="5.2" fill="none" stroke="#e09a16" stroke-width="1.6"/><path d="M9 8.5h3.5" stroke="#fff4b8" stroke-width="1.6" stroke-linecap="round"/>',
    dia: '<path d="M6 4h12l4 6-10 11L2 10z" fill="#5fd4ff" stroke="#16639a" stroke-width="1.8" stroke-linejoin="round"/><path d="M2 10h20M8 4l-2 6 6 11 6-11-2-6" fill="none" stroke="#16639a" stroke-width="1" opacity=".55"/><path d="M8 6l-2 3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
    xp: '<path d="M9 3h6v5l5 9a3 3 0 0 1-2.6 4H6.6A3 3 0 0 1 4 17l5-9z" fill="#7be36a" stroke="#2c7a2a" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 15h12" stroke="#2c7a2a" stroke-width="1.2"/><circle cx="10" cy="17.5" r="1.2" fill="#e9ffd9"/>',
    dust: '<path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" fill="#c78bff" stroke="#5b2a99" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="2" fill="#fff"/>',
    flyer: '<path d="M5 3h11l3 3v15H5z" fill="#fff1cf" stroke="#9a6a2a" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 9h8M8 12.5h8M8 16h5" stroke="#d0702a" stroke-width="1.8" stroke-linecap="round"/>',
    badge: '<path d="M8 13l-3 9 4-2 2 3 1-8M16 13l3 9-4-2-2 3-1-8" fill="#ff6b5a" stroke="#8a2318" stroke-width="1.4" stroke-linejoin="round"/><circle cx="12" cy="9" r="6.5" fill="#ffc94a" stroke="#8a5a10" stroke-width="1.8"/><path d="M12 5.5l1 2.2 2.4.2-1.8 1.6.6 2.4L12 10.6l-2.2 1.3.6-2.4-1.8-1.6 2.4-.2z" fill="#fff6cf"/>',
    stone: '<path d="M12 2l8 5v10l-8 5-8-5V7z" fill="#9fb3c8" stroke="#3a4c63" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 2v20M4 7l8 5 8-5" fill="none" stroke="#3a4c63" stroke-width="1" opacity=".5"/>',
    battle: '<path d="M4 3l9 9-2 2-9-9V3zM20 3v2l-9 9-2-2 9-9z" fill="currentColor"/><path d="M6 15l3 3-3 3-1-1 1.5-2L4 15.5zM18 15l-3 3 3 3 1-1-1.5-2 2.5-2.5z" fill="currentColor"/>',
    heroes: '<path d="M12 2c4.5 0 7 3 7 7v5l-2 2v-5H7v5l-2-2V9c0-4 2.5-7 7-7z" fill="currentColor"/><path d="M8 12h8v4l-4 5-4-5z" fill="currentColor" opacity=".75"/>',
    recruit: '<path d="M5 2h2v20H5z" fill="currentColor"/><path d="M7 3h12l-3 4.5 3 4.5H7z" fill="currentColor" opacity=".85"/><circle cx="12" cy="7.5" r="1.6" fill="#fff" opacity=".9"/>',
    bag: '<path d="M8 7V5a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 8h16l-1.5 13h-13z" fill="currentColor"/><path d="M9 13h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/>',
    chest: '<path d="M3 10h18v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20z" fill="#c9762e" stroke="#4a2410" stroke-width="1.6"/><path d="M3 10c0-4 3-6 9-6s9 2 9 6z" fill="#e8973e" stroke="#4a2410" stroke-width="1.6"/><path d="M3 10h18M3 14h18" stroke="#ffd25a" stroke-width="2"/><rect x="10" y="11.5" width="4" height="5" rx="1" fill="#ffd25a" stroke="#4a2410" stroke-width="1.2"/>',
    star: '<path d="M12 2l3 6.5 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21.1l1.5-7L2 9.3l7-.8z" fill="currentColor"/>',
    up: '<path d="M12 3l8 9h-5v9H9v-9H4z" fill="currentColor"/>',
    stats: '<path d="M4 20V11h3v9zM10.5 20V5h3v15zM17 20v-6h3v6z" fill="currentColor"/>',
    next: '<path d="M9 4l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    back: '<path d="M15 4l-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    weapon: '<path d="M19 3l2 2-11 11-2-2zM6 15l3 3-2 2-1.5-.5L4 21l-1-1 1.5-1.5L4 17z" fill="currentColor"/>',
    head: '<path d="M4 15c0-6 3.5-10 8-10s8 4 8 10v3h-6v-4h-4v4H4z" fill="currentColor"/>',
    chest_s: '<path d="M8 3l4 2 4-2 5 3-2 5-2-1v11H7V10l-2 1-2-5z" fill="currentColor"/>',
    heart: '<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill="currentColor"/>',
    shield: '<path d="M12 2l8 3v6c0 5.5-3.5 9.5-8 11-4.5-1.5-8-5.5-8-11V5z" fill="currentColor"/>',
    boots: '<path d="M7 3h6v10l7 3v4H5v-4l2-1z" fill="currentColor"/>',
    map: '<path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z" fill="currentColor" opacity=".35"/><path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="currentColor" stroke="rgba(0,0,0,.25)" stroke-width="1" stroke-linejoin="round"/><circle cx="12" cy="15" r="1.6" fill="#fff" opacity=".85"/>',
    compass: '<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.8 8.2l-2.4 5.2-5.2 2.4 2.4-5.2z" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="#fff" opacity=".9"/>',
    spire: '<path d="M12 1.5l3 5.5h-1.5v3H16v11H8v-11h2.5V7H9z" fill="currentColor"/><path d="M10.5 14h3v7h-3z" fill="#fff" opacity=".45"/><path d="M12 1.5v-1" stroke="currentColor" stroke-width="1.5"/>',
    board: '<rect x="3" y="4" width="18" height="15" rx="2" fill="#c9762e" stroke="#4a2410" stroke-width="1.5"/><rect x="5.5" y="6.5" width="6" height="5" fill="#fff6dc" transform="rotate(-4 8.5 9)"/><rect x="12.5" y="7" width="6" height="7" fill="#fff6dc" transform="rotate(3 15.5 10.5)"/><circle cx="8.5" cy="6.8" r="1" fill="#e8434f"/><circle cx="15.5" cy="7.4" r="1" fill="#2f8cf0"/><path d="M6 19l-1.5 3M18 19l1.5 3" stroke="#4a2410" stroke-width="1.8" stroke-linecap="round"/>',
    bond: '<path d="M9.5 14.5l5-5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M11 6.5l1.8-1.8a4 4 0 0 1 5.7 5.7l-1.8 1.8M13 17.5l-1.8 1.8a4 4 0 0 1-5.7-5.7l1.8-1.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    tasks: '<rect x="4" y="3" width="16" height="19" rx="2.5" fill="currentColor" opacity=".3"/><rect x="4" y="3" width="16" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7.5 9l1.6 1.6L12 7.5M7.5 15l1.6 1.6L12 13.5M14 9.5h3M14 15.5h3" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    checkin: '<rect x="3" y="5" width="18" height="16" rx="2.5" fill="currentColor" opacity=".3"/><rect x="3" y="5" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8.5 15l2.3 2.3 4.7-4.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    shop: '<path d="M3 9l2-5h14l2 5z" fill="currentColor"/><path d="M3 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 12v9h14v-9" fill="currentColor" opacity=".35"/><path d="M10 21v-5h4v5" fill="currentColor"/>',
    mail: '<rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="currentColor" opacity=".3"/><rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    vip: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="currentColor"/><path d="M8 15.5h8" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>',
    auto: '<path d="M19.5 12a7.5 7.5 0 0 1-13.4 4.6M4.5 12a7.5 7.5 0 0 1 13.4-4.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M18.8 3.5v4.6h-4.6M5.2 20.5v-4.6h4.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
    clock: '<circle cx="12" cy="12" r="9.5" fill="currentColor" opacity=".25"/><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 6.5V12l3.5 2.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    flag: '<path d="M5 2v20" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M6 3h12l-3 4 3 4H6z" fill="currentColor"/>',
    coin: '<circle cx="12" cy="12" r="9" fill="#b8c4cf" stroke="#4a5560" stroke-width="1.5"/><circle cx="12" cy="12" r="6" fill="none" stroke="#4a5560" stroke-width="1.2"/><path d="M12 8.5v7M9.5 12h5" stroke="#4a5560" stroke-width="1.6" stroke-linecap="round"/>',
    trophy: '<path d="M7 3h10v3a5 5 0 0 1-10 0z" fill="#e8b04a" stroke="#6a3e10" stroke-width="1.3"/><path d="M8 11l-3 9 3-1.5L9.5 21 12 13M16 11l3 9-3-1.5-1.5 2.5L12 13" fill="#c9762e" stroke="#6a3e10" stroke-width="1.2" stroke-linejoin="round"/><path d="M10 3.5l1-1.5h2l1 1.5" fill="none" stroke="#6a3e10" stroke-width="1.2"/>',
    medal: '<path d="M7 2h4l2 6H9zM13 2h4l-2 6h-4z" fill="#d84a5a"/><circle cx="12" cy="15" r="6.5" fill="#f2c94c" stroke="#7a5410" stroke-width="1.5"/><path d="M12 11.5l1.1 2.3 2.4.3-1.8 1.6.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="#7a5410"/>',
    treat: '<path d="M5 9a3 3 0 1 1 4-2.5l6 6A3 3 0 1 1 17.5 17a3 3 0 1 1-2.5 3.5l-6-6A3 3 0 1 1 5 9z" fill="#f3e2c0" stroke="#7a5430" stroke-width="1.4" stroke-linejoin="round"/>',
    ess1: '<path d="M12 2c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z" fill="#5fb8e8" stroke="#2a1a3a" stroke-width="1.2"/><path d="M10 12.5a2.5 2.5 0 0 0 2.5 3.5" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>',
    ess2: '<path d="M12 2c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z" fill="#a35ee8" stroke="#2a1a3a" stroke-width="1.2"/><path d="M10 12.5a2.5 2.5 0 0 0 2.5 3.5" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>',
    ess3: '<path d="M12 2c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z" fill="#f39a1c" stroke="#2a1a3a" stroke-width="1.2"/><path d="M10 12.5a2.5 2.5 0 0 0 2.5 3.5" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>',
    // 3단계 모드 카드 · 탐사 칸(currentColor로 카드 색을 따른다)
    delve: '<path d="M3 21V11a9 9 0 0 1 18 0v10z" fill="currentColor" opacity=".3"/><path d="M3 21V11a9 9 0 0 1 18 0v10" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 21v-3h3v-3h3v-3h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    duel: '<path d="M4 3l9 9M3 4l1-1 2 .5L14.5 12 12 14.5 3.5 6zM20 3l-9 9M21 4l-1-1-2 .5L9.5 12 12 14.5 20.5 6z" fill="currentColor" opacity=".35"/><path d="M4 3l10 10M20 3L10 13M7 15l-3 3M17 15l3 3M6 13l5 5M18 13l-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    puzzle: '<path d="M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H4v-4a2 2 0 1 0 0-4z" fill="currentColor" opacity=".35" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    hunt: '<path d="M5 20c1-6 1-11 4-16M10 20c.5-6 1.5-10 5-15M15 20c0-5 1.5-8 5-12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    skull: '<path d="M12 3a8 8 0 0 0-8 8c0 2.6 1.3 4.3 3 5.3V20h10v-3.7c1.7-1 3-2.7 3-5.3a8 8 0 0 0-8-8z" fill="currentColor"/><circle cx="9" cy="11.5" r="2" fill="#fff"/><circle cx="15" cy="11.5" r="2" fill="#fff"/><path d="M10 17v3M14 17v3" stroke="#fff" stroke-width="1.4"/>',
    drop: '<path d="M12 3c3.5 4.5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11 8.5 7.5 12 3z" fill="currentColor"/><path d="M9.5 14a2.5 2.5 0 0 0 2.5 3" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
    revive: '<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill="currentColor"/><path d="M12 9v7M8.5 12.5h7" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
    potion: '<path d="M9 3h6M10 3v5l-5 8a3.5 3.5 0 0 0 3 5h8a3.5 3.5 0 0 0 3-5l-5-8V3" fill="#ff7a9a" stroke="#7a1f3a" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 15h10" stroke="#7a1f3a" stroke-width="1.2"/><circle cx="10.5" cy="17.5" r="1.2" fill="#fff"/>',
    // 3단계 카드: 원정 수첩 · 동반수 · 모드 상점
    book: '<path d="M4 4h7a2 2 0 0 1 2 2v15a2 2 0 0 0-2-2H4z" fill="currentColor" opacity=".35" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M20 4h-7a2 2 0 0 0-2 2v15a2 2 0 0 1 2-2h7z" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M15 8h3M15 11h3" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>',
    paw: '<ellipse cx="12" cy="16" rx="5.5" ry="4.5" fill="currentColor"/><circle cx="5.5" cy="10.5" r="2.4" fill="currentColor"/><circle cx="9.5" cy="6.5" r="2.4" fill="currentColor"/><circle cx="14.5" cy="6.5" r="2.4" fill="currentColor"/><circle cx="18.5" cy="10.5" r="2.4" fill="currentColor"/>',
    stall: '<path d="M3 10l1.5-6h15L21 10z" fill="currentColor"/><path d="M3 10c0 1.4 1.1 2.5 2.5 2.5S8 11.4 8 10c0 1.4 1.1 2.5 2.5 2.5S13 11.4 13 10c0 1.4 1.1 2.5 2.5 2.5S18 11.4 18 10c0 1.4 1.3 2.5 3 2.5" fill="currentColor" opacity=".6"/><rect x="5" y="13" width="14" height="8" rx="1" fill="currentColor" opacity=".35"/><circle cx="12" cy="17" r="2.5" fill="currentColor"/>',
  };
  V.icon = (name, cls) => {
    // ic-<이름>: 그림 GUI(assets/gui)로 바꿔 그릴 아이콘을 CSS가 고를 수 있게(금화 · 다이아 · 별 · 왕관)
    const s = h('span.fan-ico.ic-' + name + (cls ? '.' + cls : ''));
    s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (SVG[name] || '') + '</svg>';
    return s;
  };
  // 큰 「그려진」 아이콘(view_icons.js): 아래 탭 · 모험 입구 · 전투 바로 가기
  V.gem = (name, cls) => G.FanIcons.el(name, cls);
  V.CUR_ICON = { gold: 'gold', xp: 'xp', dust: 'dust', dia: 'dia', flyer: 'flyer', badge: 'badge', stone: 'stone', coin: 'coin', trophy: 'trophy', medal: 'medal', treat: 'treat', ess1: 'ess1', ess2: 'ess2', ess3: 'ess3' };
  V.SLOT_ICON = { weapon: 'weapon', head: 'head', chest: 'chest_s', boots: 'boots' };
  V.Q_COLOR = ['#9aa5b1', '#4cbb5e', '#3a8ee6', '#a35ee8', '#f39a1c', '#ff4f6a'];
  V.RAR_COLOR = { r: '#59a6ec', sr: '#a46cf0', ssr: '#ffb21a', wanderer: '#24c6a6' };   // css/fantasy.css --rar-* 과 같은 색

  V.fmt = n => G.Fan.fmt(n);   // 짧은 수(campaign.js). 수선의 G.fmt와 따로
  // 비용 한 칸: 아이콘 + 수(모자라면 빨강)
  V.cost = (fan, cur, n) => h('span.fan-cost' + (fan.cur[cur] < n ? '.short' : ''), null, V.icon(V.CUR_ICON[cur]), V.fmt(n));
  V.facName = f => G.t('fan.fac.' + f);
  V.heroName = id => G.t('fan.hero.' + id);
  // 짧은 이름: 한국어는 끝 낱말(「고래뼈 수니」→수니), 영어 · 임시 중국어는 첫 낱말(「Sunny Whalebone」→Sunny)
  V.shortName = id => { const w = V.heroName(id).split(' '); return G.lang === 'ko' ? w[w.length - 1] : w[0]; };
  V.dur = sec => {
    sec = Math.max(0, Math.floor(sec));
    const hh = Math.floor(sec / 3600), mm = Math.floor(sec % 3600 / 60), ss = sec % 60, p = n => String(n).padStart(2, '0');
    return hh + ':' + p(mm) + ':' + p(ss);
  };

  // 초상 캔버스(레티나 대비 2배로 그려 줄인다)
  V.portrait = (id, size) => {
    const c = h('canvas.fan-pic', { width: size * 2, height: size * 2, style: { width: size + 'px', height: size + 'px' } });
    const src = G.FanArt.portrait(id, size * 2);
    if (src) c.getContext('2d').drawImage(src, 0, 0);
    return c;
  };
  // 전신 그림: 인형 캔버스의 가운데(발 ~ 머리)만 잘라 크게 보인다
  V.heroCv = (id, size, cls) => {
    const c = h('canvas.' + (cls || 'fan-big'), { width: size * 2, height: size * 2, style: { width: size + 'px', height: size + 'px' } });
    const n = size * 3, src = G.FanArt.hero(id, 'idle', 0, n);
    if (src) c.getContext('2d').drawImage(src, n * 0.07, n * 0.1, n * 0.84, n * 0.84, 0, 0, size * 2, size * 2);
    return c;
  };
  // 동반수 · 부적 · 정수 그림(art_companions.js) — 캐시 캔버스를 2배로 그려 줄인다
  const artCv = (src, size, cls) => {
    const c = h('canvas.' + (cls || 'fan-art'), { width: size * 2, height: size * 2, style: { width: size + 'px', height: size + 'px' } });
    if (src) c.getContext('2d').drawImage(src, 0, 0);
    return c;
  };
  V.famCv = (id, size, cls) => artCv(G.FanArt.familiar(id, size * 2, 0), size, cls);
  V.itemCv = (key, size, cls) => artCv(G.FanArt.itemIcon(key, size * 2), size, cls);
  // 효과 한 줄: energy는 그대로, 나머지는 %
  V.effVal = (k, v) => (k === 'energy' ? '+' + Math.round(v) : '+' + (Math.round(v * 1000) / 10) + '%');
  V.effText = e => Object.keys(e).filter(k => e[k]).map(k => G.t('fan.cm.eff.' + k) + ' ' + V.effVal(k, e[k])).join(' · ');
  // 진영 표시(색 동그라미 + 첫 글자)
  V.facDot = f => h('span.fan-fac', { style: { background: G.FD.FACTION_META[f].color }, title: V.facName(f) }, V.facName(f).slice(0, 1));
  V.stars = n => h('span.fan-stars', null, ...Array.from({ length: n }, () => V.icon('star')));
  // 각성 단계 = 색 있는 별(이름은 말풍선). cls: 'sm'이면 작은 카드용
  V.tierStars = (tier, cls) => { const L = G.FD.tierLook(tier); return h('span.fan-tstars.tb-' + L.band + (cls ? '.' + cls : ''), { title: G.t('fan.step.' + G.FD.TIERS[tier].id) }, ...Array.from({ length: L.n }, () => V.icon('star'))); };

  // 장비 한 칸 그림
  V.gearEl = (it, opts = {}) => {
    const el = h('div.fan-gear' + (opts.sel ? '.sel' : '') + (opts.worn ? '.worn' : ''), { style: { '--q': V.Q_COLOR[it.q] }, onclick: opts.onclick },
      V.icon(V.SLOT_ICON[it.slot]),
      it.star ? h('span.gs', null, '★' + it.star) : null,
      it.faction ? h('span.gf', { style: { background: G.FD.FACTION_META[it.faction].color } }) : null,
      opts.worn ? h('span.gw', null, G.t('fan.ui.worn')) : null);
    return el;
  };
  V.gearName = it => G.t('fan.q.' + G.FD.GEAR.QUALITY[it.q].id) + ' ' + G.t('fan.gear.' + it.type + '.' + it.slot);
  V.statLine = s => Object.keys(s).filter(k => s[k]).map(k => G.t('fan.ui.st.' + k) + ' +' + V.fmt(s[k])).join(' · ');

  // ── 창 위에 뜨는 팝업 ──
  V.modal = (content, opts = {}) => {
    const box = h('div.fan-modal' + (opts.cls ? '.' + opts.cls : ''), null, content);
    const ov = h('div.fan-ov', { onclick: e => { if (e.target === ov && !opts.sticky) close(); } }, box);
    const close = () => { ov.classList.add('out'); setTimeout(() => ov.remove(), 180); if (opts.onClose) opts.onClose(); };
    V.root.append(ov);
    return close;
  };
  // 창 안 짧은 알림
  V.toast = (text, cls) => {
    if (!V.toastHost) return;
    const t = h('div.fan-toast' + (cls ? '.' + cls : ''), { text });
    V.toastHost.append(t);
    while (V.toastHost.children.length > 3) V.toastHost.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 2200);
  };
  V.lockMsg = key => G.t('fan.ui.lockAt', { stage: G.Fan.UNLOCK[key] });
  // 탭: 각 모듈은 mount(V, pane) 한 번 · render(V, w) 매번
  const TABS = [
    { id: 'battle', icon: 'battle', mod: () => G.FanBattleView },
    { id: 'heroes', icon: 'heroes', mod: () => G.FanHeroView },
    { id: 'recruit', icon: 'recruit', mod: () => G.FanRecruitView },
    { id: 'adv', icon: 'adv', mod: () => G.FanAdv },
    { id: 'bag', icon: 'bag', mod: () => G.FanMisc.bag },
  ];

  V.mount = (body, w) => {
    V.world = w;
    V.top = h('div.fan-top');
    V.whale = h('div.fan-whale', { hidden: true });   // ModPal 큰손 띠(위쪽 금빛 흐르는 글)
    V.panes = {};
    const main = h('div.fan-main');
    for (const t of TABS) { const p = h('div.fan-pane.fan-pane-' + t.id); V.panes[t.id] = p; main.append(p); }
    V.nav = h('nav.fan-nav');
    V.toastHost = h('div.fan-toasts');
    V.root = h('div.fan', null, V.top, V.whale, main, V.nav, V.toastHost);
    body.append(V.root);
    V.root.addEventListener('pointerdown', () => { V.hold = true; V.holdAt = performance.now(); });
    addEventListener('pointerup', () => { V.hold = false; }); addEventListener('pointercancel', () => { V.hold = false; });
    for (const t of TABS) t.mod().mount(V, V.panes[t.id]);
    G.FanArt.onPartsReady(() => { V.sig = {}; V.partsTick = (V.partsTick || 0) + 1; V.render(V.world); });
    V.render(w);
  };

  // 패널 다시 만들기: 서명이 바뀌었고 누르는 중이 아닐 때만. 스크롤은 지킨다
  V.busy = () => {
    const act = document.activeElement;
    // 누름이 3초 넘게 안 풀리면(놓친 pointerup) 풀린 것으로 본다
    return (V.hold && performance.now() - V.holdAt < 3000) || (act && V.root.contains(act) && (act.tagName === 'SELECT' || act.tagName === 'INPUT'));
  };
  // page: 다른 화면으로 넘어가면(목록 → 상세 등) 스크롤을 맨 위로
  V.rebuild = (el, sig, build, page) => {
    el.classList.add('fan-rb');
    if (el._sig === sig || (V.busy() && el.childNodes.length)) return false;
    el._sig = sig;
    const sc = el._page === page ? el.scrollTop : 0;
    el._page = page;
    el.replaceChildren(...[].concat(build()).filter(x => x != null && x !== false));
    el.scrollTop = sc;
    return true;
  };

  V.goto = tab => { V.tab = tab; V.sig = {}; V.render(V.world); };
  // 아래 탭을 누르면 언제나 그 탭의 기본 화면(하위 화면 · 상세는 닫는다). 화면 안의 이동(V.goto)은 그대로
  V.navTo = t => { const m = t.mod(); if (m && m.home) m.home(V); V.goto(t.id); };

  const renderTop = (w) => {
    const fan = w.fan;
    const mails = G.Fan.mailPending(fan);
    const whale = G.Fan.whaleOn(G.Clock.fanMods(w, Date.now()));   // ModPal 큰손 띠: 연출만
    const mx = G.FanModFx ? G.FanModFx.now() : {};   // ModPal 골드 · 경험치 배수: 재화 옆 초록 ×N
    const lead0 = fan.team.find(id => id && fan.heroes[id]);
    const sig = JSON.stringify([G.lang, ['gold', 'xp', 'dia', 'flyer'].map(c => V.fmt(fan.cur[c])), G.Fan.teamPower(fan), mails, whale, mx.gold, mx.xp, lead0, lead0 && G.Fan.levelOf(fan, lead0), G.Fan.vipLevel(fan, G.Clock.fanMods(w, Date.now())), V.partsTick || 0, V.tab]);
    if (V.sig.top === sig) return;
    V.sig.top = sig;
    V.whale.hidden = !whale;
    if (whale) {
      const msg = G.t('fan.whale.banner', { name: G.t('fan.whale.me') });
      V.whale.replaceChildren(h('div.run', null, h('span', null, msg), h('span', { 'aria-hidden': 'true' }, msg)));
    }
    // 왼쪽: 대장 초상(테두리 · 레벨 띠) + 전투력 · 오른쪽: 재화 알약(다이아 「+」 → 상점)
    const lead = fan.team.find(id => id && fan.heroes[id]);
    const vip = G.Fan.vipLevel(fan, G.Clock.fanMods(w, Date.now()));
    const plus = (c, fn) => h('button.plus', { title: G.t('fan.adv.shop'), onclick: e => { e.stopPropagation(); fn(); } }, '+');
    const plusFn = { dia: () => G.FanAdv.open(V, 'shop', null, V.tab === 'adv' ? null : V.tab) };
    V.top.replaceChildren(
      h('button.fan-me', { title: lead ? V.heroName(lead) : '', onclick: () => V.navTo(TABS[1]) },
        h('span.av', null, lead ? V.portrait(lead, 40) : null, lead ? h('span.lv', null, String(G.Fan.levelOf(fan, lead))) : null),
        h('span.info', null,
          vip ? h('span.vip', null, 'VIP ' + vip) : null,
          h('span.fan-power' + (whale ? '.whale' : ''), { title: G.t('fan.ui.teamPower') }, whale ? h('i.crown', { title: G.t('fan.whale.crown') }, V.icon('crown')) : null, V.gem('power', 'pw'), V.fmt(G.Fan.teamPower(fan))))),
      h('div.fan-curs', null, ...['gold', 'xp', 'dia', 'flyer'].map(c => h('span.fan-cur' + (mx[c] ? '.modded' : '') + (plusFn[c] ? '.hasplus' : ''), { title: G.t('fan.cur.' + c) }, V.icon(V.CUR_ICON[c]), h('b', null, V.fmt(fan.cur[c])), mx[c] ? h('i.fan-modx', null, '×' + mx[c]) : null, plusFn[c] ? plus(c, plusFn[c]) : null))));
  };

  const dots = w => {
    const fan = w.fan, d = {};
    d.heroes = fan.team.some(id => id && (G.Fan.canLevel(fan, id) || G.Fan.canAwaken(fan, id)));
    d.recruit = !!fan.unlocked.recruit && (fan.cur.flyer > 0 || fan.cur.badge >= G.Fan.RECRUIT.badgeNeed);
    d.adv = G.FanAdv.anyDot(fan);
    d.battle = G.Fan.supplyPending(fan, V.gnow(), G.Clock.fanMods(w, Date.now())).sec >= 3600 || (!!fan.stats.stopped && !G.Fan.allCleared(fan));
    return d;
  };

  // 창이 실제로 보이나(닫힘 · 최소화 · 폰에서 뒤로 가려짐이 아니면)
  V.shown = () => {
    if (G.Desk && G.Desk.on) return !!V.root && G.Desk.phoneShown();   // 책상 장면: 핸드폰 화면이 보이면
    const ws = G.WM.world && G.WM.world.wm.wins.fantasy;
    return !!(V.root && ws && ws.open && !ws.min && !document.hidden && (!G.WM.isMobile() || G.WM.top(G.WM.world.wm) === 'fantasy'));
  };

  V.render = w => {
    if (!V.root) return;
    // 꾸밈 움직임(반짝 띠 · 배지 맥박): 「화면 효과 끄기」면 멈춘다(움직임 줄이기는 CSS도 본다)
    V.root.classList.toggle('calm', !!(G.Desktop && G.Desktop.fxOff && G.Desktop.fxOff()));
    // 반짝 띠 · 배지 맥박이 켜질 수 있나(fan-fx): 핸드폰 연출 단계(G.Desk.phoneFx — 책상 장면이면 PC 단계와 상관없이 켜짐, ?nodesk면 PC fx 1 이상)
    V.root.classList.toggle('fan-fx', !G.Desk || !G.Desk.phoneFx || G.Desk.phoneFx() >= 1);
    if (G.FanModFx) G.FanModFx.frame(V, w);   // ModPal 주입 연출(켜진 기능 → class · 값)
    // 자동 관리(ModPal 자동 기능): 창이 (다시) 보이는 순간 한 번 돈다(10분 시계와 따로)
    const shownNow = V.shown();
    if (shownNow && !V.wasShown && G.FanAuto && G.FanAuto.anyOn(G.Clock.fanMods(w, Date.now()))) {
      const r = G.Clock.fanAuto(w, Date.now(), null, null, true);   // 입구 하나(터져도 잡는다 · 판타지가 멈췄으면 안 돈다)
      if (r && r.length) { V.sig = {}; if (G.FanAdv.forget) G.FanAdv.forget(); }
    }
    V.wasShown = shownNow;
    renderTop(w);
    // 출석: 현지 날짜마다 창을 처음 볼 때 한 번(받을 게 있을 때만)
    const dk = G.Fan.dayKey(V.gnow());
    if (V.ciDay !== dk && V.shown() && !(G.FanTutView && G.FanTutView.busy())) {   // 튜토리얼 중엔 끝난 뒤에
      V.ciDay = dk;
      if (G.Fan.checkinState(w.fan, V.gnow()).can && G.FanCheckinView) setTimeout(() => G.FanCheckinView.popup(V), 500);
    }
    const d = dots(w);
    const navSig = G.lang + V.tab + JSON.stringify(d) + !!w.fan.unlocked.recruit;
    if (V.sig.nav !== navSig) {
      V.sig.nav = navSig;
      V.nav.replaceChildren(...TABS.map(t => h('button.fan-tab' + (t.id === V.tab ? '.on' : '') + (d[t.id] && t.id !== V.tab ? '.dot' : ''), { 'data-tab': t.id, onclick: () => V.navTo(t) },
        h('span.tb', null, V.gem(t.icon)), h('span.tl', null, G.t('fan.ui.tab.' + t.id)))));
    }
    for (const t of TABS) V.panes[t.id].hidden = t.id !== V.tab;
    TABS.find(t => t.id === V.tab).mod().render(V, w);
    if (G.FanTutView) G.FanTutView.render(V, w);   // 튜토리얼 덮개(구멍 · 손가락 · 말풍선)
  };

  V.refresh = () => { V.sig = {}; V.dirty(); };
  // 상태를 바꾼 뒤: 패널 서명을 지우고 다시 그린 다음 저장
  V.dirty = () => {
    for (const id in V.panes) { V.panes[id]._sig = null; V.panes[id].querySelectorAll('.fan-rb').forEach(e => { e._sig = null; }); }
    V.render(V.world); G.Desktop.save();
  };

  // 동료 합류 팝업(처음 몇 스테이지). 창이 안 보이면 바탕화면 알림만
  //   여럿이 잇달아 합류하면(빠른 진행 · 오프라인 따라잡기) 팝업을 쌓지 않고 한 장에 모은다
  V.joinQ = [];
  // force: 튜토리얼 합류 단계가 직접 띄울 때(첫 실행 튜토리얼 중엔 그 단계까지 미룬다)
  V.joinPop = (id, force) => {
    if (!force && G.FanTutView && G.FanTutView.deferJoin(id)) return;
    G.Sfx && G.Sfx.play('unlock');
    if (!V.shown()) { G.Desktop.toast('✦ ' + G.t('fan.ui.join') + ' ' + V.heroName(id), 'unlock'); return; }
    if (!V.joinQ.includes(id)) V.joinQ.push(id);
    if (V.joinClose) { const c = V.joinClose; V.joinClose = null; c(); }
    const ids = V.joinQ.slice(), big = ids.length === 1 ? 96 : 64;
    const close = V.modal(h('div.fan-join', null,
      h('div.fan-join-t', null, G.t('fan.ui.join')),
      h('div.fan-join-row', null, ...ids.map(x => h('div.fan-join-one', null, h('div.fan-join-pic', null, V.portrait(x, big)), h('b.fan-join-nm', null, V.heroName(x))))),
      h('div.fan-sub', null, G.t('fan.ui.joinD')),
      h('div.fan-btns', null, h('button.fan-btn.y', { onclick: () => close() }, G.t('fan.ui.ok')))),
      { cls: 'join', onClose: () => { if (V.joinClose === close) { V.joinClose = null; V.joinQ = []; } } });
    V.joinClose = close;
  };

  // 시계 사건: 해금 알림 · 클리어 보상 · 패배
  V.onEvents = (events, w) => {
    if (G.FanTutView) G.FanTutView.onEvents(events, w);   // 승리 · 해금 → 튜토리얼 단계
    for (const e of events) {
      if (e.type === 'fanUnlock') {
        // 창이 보일 때만 창 안, 닫힘 · 최소화 · (폰에서) 뒤로 가려졌으면 바탕화면 알림
        if (V.shown()) V.toast(G.t('fan.ui.unlock.' + e.key), 'unlock');
        else G.Desktop.toast('✦ ' + G.t('fan.ui.unlock.' + e.key), 'unlock');
        G.Sfx && G.Sfx.play('unlock');
      }
      if (e.type === 'fanJoin') V.joinPop(e.hero);
      if (['fanClear', 'fanLose', 'fanFarm', 'fanFallback', 'fanChallenge'].includes(e.type)) G.FanBattleView && G.FanBattleView.onResult(V, e);
    }
  };

  V.app = {
    id: 'fantasy', titleKey: 'app.fantasy', icon: 'desk_fantasy', glyph: '⚔', rect: (vw, vh) => G.WM.layout(vw, vh).fantasy,
    mount: (body, w) => V.mount(body, w), render: w => V.render(w), relabel: w => { V.refresh(); },
  };
})();
