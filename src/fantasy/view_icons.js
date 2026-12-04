'use strict';
// 「방치 용사단」 큰 아이콘(아래 탭 · 모험 입구 · 전투 바로 가기 · 위 막대): 그라데이션 · 진한 테두리 · 광택이 있는 「그려진」 모양.
// 작은 글자 옆 아이콘(view.js SVG, currentColor)과 따로 둔다 — 쓰는 곳이 많아 그쪽은 그대로.
// 그라데이션은 문서에 한 번만 붙인 숨은 <svg> defs를 url(#fg*)로 같이 쓴다
//   (아이콘마다 defs를 두면 id가 겹치고, display:none 패널 안의 첫 defs를 고르면 Chrome이 칠하지 못한다).
G.FanIcons = G.FanIcons || {};
(() => {
  const I = G.FanIcons;
  const O = '#2b1a10';   // 테두리(짙은 갈색)
  const S = 'stroke="' + O + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';
  const HL = 'fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".75"';   // 광택 한 줄
  // 세로 그라데이션: 위 밝음 → 가운데 → 아래 어두움
  const GRAD = {
    Gold: ['#fff6b8', '#ffd23f', '#d98a10'], Silver: ['#ffffff', '#d3dcea', '#7f8ea8'], Blue: ['#c9eeff', '#4cb0f5', '#1d5fbd'],
    Red: ['#ffb8ac', '#f2524f', '#a1202b'], Green: ['#dcffb8', '#5cc94a', '#25812b'], Purple: ['#ead4ff', '#a46cf0', '#5229a6'],
    Pink: ['#ffd6e8', '#ff7bb0', '#bf3473'], Wood: ['#f4bd75', '#c47a36', '#743f15'], Paper: ['#fffcee', '#f6e2b4', '#d6b06e'],
    Stone: ['#e6ecf6', '#9eabc6', '#56627f'], Teal: ['#cbfff1', '#2fc8a6', '#11705f'], Orange: ['#ffe3a6', '#ff9a2a', '#b04e0a'],
    Brown: ['#c99868', '#8a5a32', '#4e2e14'], Dark: ['#6b7194', '#3a3f62', '#1c1f38'],
  };
  I.defs = () => {
    if (typeof document === 'undefined' || document.getElementById('fan-icon-defs')) return;
    const stops = c => '<stop offset="0" stop-color="' + c[0] + '"/><stop offset=".5" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/>';
    const lin = Object.keys(GRAD).map(k => '<linearGradient id="fg' + k + '" x1="0" y1="0" x2="0" y2="1">' + stops(GRAD[k]) + '</linearGradient>').join('');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'fan-icon-defs';
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    svg.innerHTML = '<defs>' + lin +
      '<radialGradient id="fgOrb" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#c7f0ff"/><stop offset=".7" stop-color="#4c8ff5"/><stop offset="1" stop-color="#2a3a9e"/></radialGradient>' +
      '<radialGradient id="fgGem" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#ff9aa6"/><stop offset="1" stop-color="#b3132e"/></radialGradient>' +
      '</defs>';
    document.body.append(svg);
  };

  // 48×48 칸. 모두 진한 테두리 + 그라데이션 + 흰 광택
  const R = I.RICH = {
    // 아래 탭
    battle: (() => {
      const sword = '<path d="M5 5l6 1 23 23-5 5L6 11z" fill="url(#fgSilver)" ' + S + '/>' +
        '<path d="M9 8l21 21" ' + HL + ' stroke-width="1.6"/>' +
        '<path d="M25 37l12-12 3.5 3.5-12 12z" fill="url(#fgGold)" ' + S + '/>' +
        '<path d="M35 36l6 6" stroke="' + O + '" stroke-width="7" stroke-linecap="round"/><path d="M35 36l6 6" stroke="#9a5424" stroke-width="3.6" stroke-linecap="round"/>' +
        '<circle cx="42.5" cy="42.5" r="3.4" fill="url(#fgGold)" ' + S + '/>';
      return sword + '<g transform="matrix(-1 0 0 1 48 0)">' + sword + '</g>';
    })(),
    heroes: '<path d="M24 4c3 0 6 1 8 3l-2 3c3.5 2.6 6 7.2 6 13v12c0 4-3 7-7 7H17c-4 0-7-3-7-7V23c0-5.8 2.5-10.4 6-13l-2-3c2-2 5-3 10-3z" fill="url(#fgSilver)" ' + S + '/>' +
      '<path d="M13 24h22v6c0 1.5-1 2.5-2.5 2.5h-17c-1.5 0-2.5-1-2.5-2.5z" fill="url(#fgDark)" ' + S + '/>' +
      '<path d="M24 32.5V42" stroke="' + O + '" stroke-width="2"/><path d="M18 37h3M27 37h3" stroke="' + O + '" stroke-width="2"/>' +
      '<path d="M24 4c6-4 14-3 18 2-5 0-8 2-10 6" fill="url(#fgRed)" ' + S + '/>' +
      '<path d="M15.5 21c.5-4 2.5-7.5 5-9" ' + HL + '/>',
    recruit: '<path d="M11 9h26v28c0 2-1.5 3-3 3H11z" fill="url(#fgPaper)" ' + S + '/>' +
      '<rect x="7" y="5" width="34" height="7" rx="3.5" fill="url(#fgWood)" ' + S + '/>' +
      '<rect x="7" y="37" width="30" height="7" rx="3.5" fill="url(#fgWood)" ' + S + '/>' +
      '<path d="M16 18h16M16 23h16M16 28h9" stroke="#a8763a" stroke-width="2.2" stroke-linecap="round"/>' +
      '<circle cx="32" cy="32" r="6" fill="url(#fgRed)" ' + S + '/><path d="M32 28.5l1 2.2 2.4.2-1.8 1.6.5 2.3-2.1-1.2-2.1 1.2.5-2.3-1.8-1.6 2.4-.2z" fill="#ffe6a0"/>' +
      '<path d="M10 7.5h20" ' + HL + ' stroke-width="1.6"/>',
    adv: '<path d="M5 11l12-4 14 4 12-4v30l-12 4-14-4-12 4z" fill="url(#fgPaper)" ' + S + '/>' +
      '<path d="M17 7v30M31 11v30" stroke="#b88a4a" stroke-width="1.6" opacity=".8"/>' +
      '<path d="M10 31c4-2 5-8 10-8s5 5 10 3" fill="none" stroke="#c0392b" stroke-width="2.2" stroke-dasharray="2.5 3" stroke-linecap="round"/>' +
      '<path d="M32 21l6 6M38 21l-6 6" stroke="#d62c2c" stroke-width="3.2" stroke-linecap="round"/>' +
      '<circle cx="12" cy="17" r="4.5" fill="url(#fgGold)" ' + S + ' stroke-width="1.6"/><path d="M12 13.8v6.4M8.8 17h6.4" stroke="' + O + '" stroke-width="1.3"/>',
    bag: '<path d="M16 14c-6 4-10 11-10 18 0 7 6 11 18 11s18-4 18-11c0-7-4-14-10-18z" fill="url(#fgWood)" ' + S + '/>' +
      '<path d="M15 14c-2-4 0-9 3-9 2 0 3 2 6 2s4-2 6-2c3 0 5 5 3 9z" fill="url(#fgBrown)" ' + S + '/>' +
      '<path d="M14 15c6 2 14 2 20 0" stroke="url(#fgGold)" stroke-width="4" stroke-linecap="round"/><path d="M14 15c6 2 14 2 20 0" fill="none" stroke="' + O + '" stroke-width="1" opacity=".5"/>' +
      '<circle cx="24" cy="29" r="5.5" fill="url(#fgGold)" ' + S + '/><path d="M24 26v6" stroke="#a8730c" stroke-width="1.8"/>' +
      '<path d="M11 28c0-4 2-8 5-10" ' + HL + '/>',
    // 모험 입구
    spire: '<path d="M14 18h20v25H14z" fill="url(#fgStone)" ' + S + '/>' +
      '<path d="M12 18L24 3l12 15z" fill="url(#fgPurple)" ' + S + '/>' +
      '<path d="M24 3V-1" stroke="' + O + '" stroke-width="2"/><path d="M24 -1h7l-2 2.5 2 2.5h-7" fill="url(#fgRed)" stroke="' + O + '" stroke-width="1.4"/>' +
      '<path d="M20 43v-7a4 4 0 0 1 8 0v7" fill="url(#fgDark)" ' + S + '/>' +
      '<rect x="21" y="23" width="6" height="7" rx="3" fill="url(#fgGold)" ' + S + ' stroke-width="1.6"/>' +
      '<path d="M14 18h20" stroke="' + O + '" stroke-width="2.2"/><path d="M17 15l7-8" ' + HL + ' stroke-width="1.8"/>',
    spire2: '<path d="M14 18h20v25H14z" fill="url(#fgStone)" ' + S + '/>' +
      '<path d="M12 18L24 3l12 15z" fill="url(#fgTeal)" ' + S + '/>' +
      '<path d="M8 43V26h6v17M34 43V26h6v17" fill="url(#fgStone)" ' + S + '/><path d="M7 26l4-5 4 5M33 26l4-5 4 5" fill="url(#fgTeal)" ' + S + ' stroke-width="1.8"/>' +
      '<path d="M20 43v-7a4 4 0 0 1 8 0v7" fill="url(#fgDark)" ' + S + '/>' +
      '<rect x="21" y="23" width="6" height="7" rx="3" fill="url(#fgGold)" ' + S + ' stroke-width="1.6"/>' +
      '<path d="M17 15l7-8" ' + HL + ' stroke-width="1.8"/>',
    delve: '<path d="M4 43c0-16 8-31 20-31s20 15 20 31z" fill="url(#fgStone)" ' + S + '/>' +
      '<path d="M12 43c0-10 5-21 12-21s12 11 12 21z" fill="url(#fgDark)" ' + S + '/>' +
      '<path d="M10 19l4 3M38 19l-4 3M24 12v4" stroke="' + O + '" stroke-width="2"/>' +
      '<path d="M24 26v5" stroke="' + O + '" stroke-width="1.6"/><path d="M20.5 31h7l-1 7h-5z" fill="url(#fgOrange)" ' + S + ' stroke-width="1.6"/><circle cx="24" cy="34.5" r="5.5" fill="#ffcf4a" opacity=".35"/>' +
      '<path d="M10 30c1-6 4-11 8-14" ' + HL + '/>',
    duel: '<path d="M8 8l18 18M40 8L22 26" stroke="' + O + '" stroke-width="6.4" stroke-linecap="round"/><path d="M8 8l18 18M40 8L22 26" stroke="url(#fgSilver)" stroke-width="3.6" stroke-linecap="round"/>' +
      '<path d="M24 17l13 4v9c0 7-6 12-13 15-7-3-13-8-13-15v-9z" fill="url(#fgRed)" ' + S + '/>' +
      '<path d="M24 22l7 2.2v5.3c0 4.2-3.3 7.2-7 9-3.7-1.8-7-4.8-7-9v-5.3z" fill="url(#fgGold)" ' + S + ' stroke-width="1.6"/>' +
      '<path d="M15 23.5v5" ' + HL + '/>',
    puzzle: '<path d="M8 14h9a4 4 0 1 1 8 0h9v9a4 4 0 1 1 0 8v9H25a4 4 0 1 0-8 0H8v-9a4 4 0 1 0 0-8z" fill="url(#fgTeal)" ' + S + '/>' +
      '<path d="M12 18h4M12 18v5" ' + HL + '/><circle cx="21" cy="27" r="3.2" fill="#fff" opacity=".55"/>',
    hunt: '<path d="M10 20c-6-6-6-14-2-17 1 6 4 9 9 11M38 20c6-6 6-14 2-17-1 6-4 9-9 11" fill="url(#fgPaper)" ' + S + '/>' +
      '<path d="M24 12c9 0 14 6 14 14 0 5-2 8-5 10l-1 7H16l-1-7c-3-2-5-5-5-10 0-8 5-14 14-14z" fill="url(#fgPaper)" ' + S + '/>' +
      '<path d="M15 25l7 3-1 3-6-1zM33 25l-7 3 1 3 6-1z" fill="#c0262a" ' + S + ' stroke-width="1.6"/>' +
      '<path d="M21 37v6M27 37v6M24 34l-2 3h4z" stroke="' + O + '" stroke-width="1.8" fill="' + O + '"/>' +
      '<path d="M14 20c1-3 4-5 7-5.5" ' + HL + '/>',
    journal: '<path d="M9 7h26a4 4 0 0 1 4 4v29a3 3 0 0 1-3 3H9z" fill="url(#fgRed)" ' + S + '/>' +
      '<path d="M9 7v36" stroke="' + O + '" stroke-width="2"/><path d="M13 7v36" stroke="#5a1418" stroke-width="2" opacity=".5"/>' +
      '<path d="M33 7h4v6h-4zM33 37h4v6h-4z" fill="url(#fgGold)" stroke="' + O + '" stroke-width="1.4"/>' +
      '<path d="M20 17h12v8H20z" fill="url(#fgPaper)" ' + S + ' stroke-width="1.6"/>' +
      '<path d="M28 43v4l2.5-2 2.5 2v-4" fill="url(#fgGold)" stroke="' + O + '" stroke-width="1.4"/>' +
      '<path d="M17 11v26" ' + HL + ' stroke-width="1.8"/>',
    familiar: '<ellipse cx="24" cy="32" rx="11" ry="9" fill="url(#fgPink)" ' + S + '/>' +
      '<ellipse cx="10" cy="21" rx="4.6" ry="5.6" fill="url(#fgPink)" ' + S + ' transform="rotate(-20 10 21)"/>' +
      '<ellipse cx="18" cy="12.5" rx="4.6" ry="5.8" fill="url(#fgPink)" ' + S + '/>' +
      '<ellipse cx="30" cy="12.5" rx="4.6" ry="5.8" fill="url(#fgPink)" ' + S + '/>' +
      '<ellipse cx="38" cy="21" rx="4.6" ry="5.6" fill="url(#fgPink)" ' + S + ' transform="rotate(20 38 21)"/>' +
      '<path d="M17 29c1-3 3-4.5 6-5" ' + HL + '/><path d="M16.5 10.5c.5-1.5 1.3-2.2 2.5-2.5M28.5 10.5c.5-1.5 1.3-2.2 2.5-2.5" ' + HL + ' stroke-width="1.6"/>',
    modeShop: '<path d="M8 22h32v20H8z" fill="url(#fgWood)" ' + S + '/>' +
      '<path d="M6 12l3-6h30l3 6z" fill="url(#fgPurple)" ' + S + '/>' +
      '<path d="M6 12h36v4c0 3-2.5 5-6 5s-6-2-6-5c0 3-2.5 5-6 5s-6-2-6-5c0 3-2.5 5-6 5s-6-2-6-5z" fill="#fff6e6" ' + S + '/>' +
      '<path d="M15 12v4c0 3-2.5 5-3 5M27 12v4c0 3 1 5 3 5" fill="none" stroke="#b88cf0" stroke-width="5" opacity=".7"/>' +
      '<rect x="14" y="27" width="20" height="10" rx="2" fill="url(#fgPaper)" ' + S + ' stroke-width="1.6"/>' +
      '<circle cx="20" cy="32" r="2.6" fill="url(#fgBlue)" stroke="' + O + '" stroke-width="1.2"/><circle cx="28" cy="32" r="2.6" fill="url(#fgGold)" stroke="' + O + '" stroke-width="1.2"/>',
    quests: '<path d="M14 40l-3 6M34 40l3 6" stroke="' + O + '" stroke-width="3.4" stroke-linecap="round"/>' +
      '<rect x="5" y="6" width="38" height="34" rx="3" fill="url(#fgWood)" ' + S + '/>' +
      '<rect x="9" y="10" width="30" height="26" rx="1.5" fill="#8a5428" opacity=".55"/>' +
      '<path d="M11 13h11v13H11z" fill="url(#fgPaper)" ' + S + ' stroke-width="1.6" transform="rotate(-5 16 19)"/>' +
      '<path d="M25 14h12v16H25z" fill="url(#fgPaper)" ' + S + ' stroke-width="1.6" transform="rotate(4 31 22)"/>' +
      '<circle cx="16.5" cy="13.5" r="1.8" fill="#e23b3b" stroke="' + O + '" stroke-width="1"/><circle cx="31" cy="14.5" r="1.8" fill="#3b8ae2" stroke="' + O + '" stroke-width="1"/>' +
      '<path d="M28 20h6M28 23.5h6M28 27h4" stroke="#a8763a" stroke-width="1.6"/><path d="M14 19h5M14 22h4" stroke="#a8763a" stroke-width="1.6"/>',
    bond: '<path d="M24 42S7 32 7 19a9 9 0 0 1 17-4.5A9 9 0 0 1 41 19c0 13-17 23-17 23z" fill="url(#fgRed)" ' + S + '/>' +
      '<path d="M15 33l18-18" stroke="' + O + '" stroke-width="7" stroke-linecap="round"/><path d="M15 33l18-18" stroke="url(#fgGold)" stroke-width="3.8" stroke-linecap="round"/>' +
      '<path d="M12 17c.5-2.5 2-4 4.5-4.5" ' + HL + '/>',
    tasks: '<rect x="8" y="7" width="32" height="37" rx="4" fill="url(#fgWood)" ' + S + '/>' +
      '<rect x="12" y="11" width="24" height="29" rx="1.5" fill="url(#fgPaper)" ' + S + ' stroke-width="1.6"/>' +
      '<rect x="17" y="4" width="14" height="7" rx="2" fill="url(#fgSilver)" ' + S + ' stroke-width="1.8"/>' +
      '<path d="M15.5 19l2.5 2.5 4-4.5M15.5 28l2.5 2.5 4-4.5" fill="none" stroke="#2fa33f" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M25 20h8M25 29h8M16 36h17" stroke="#b88a4a" stroke-width="2" stroke-linecap="round"/>',
    checkin: '<rect x="6" y="10" width="36" height="33" rx="4" fill="url(#fgPaper)" ' + S + '/>' +
      '<path d="M6 14a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v6H6z" fill="url(#fgRed)" ' + S + '/>' +
      '<rect x="13" y="5" width="4" height="9" rx="2" fill="url(#fgSilver)" stroke="' + O + '" stroke-width="1.6"/><rect x="31" y="5" width="4" height="9" rx="2" fill="url(#fgSilver)" stroke="' + O + '" stroke-width="1.6"/>' +
      '<path d="M24 23.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.2-4.1 5.8-.8z" fill="url(#fgGold)" ' + S + ' stroke-width="1.6"/>' +
      '<path d="M10 15h12" ' + HL + ' stroke-width="1.8"/>',
    // 상점: 금화 더미 + 붉은 보석
    shop: (() => {
      const coin = y => '<ellipse cx="20" cy="' + (y + 3) + '" rx="13" ry="5" fill="url(#fgGold)" ' + S + '/><ellipse cx="20" cy="' + y + '" rx="13" ry="5" fill="#ffe27a" ' + S + '/><ellipse cx="20" cy="' + y + '" rx="7" ry="2.4" fill="none" stroke="#d99a1a" stroke-width="1.4"/>';
      return coin(38) + coin(31) + coin(24) + coin(17) +
        '<path d="M33 22l6-6h5l3 6-8 12z" fill="url(#fgGem)" ' + S + '/><path d="M33 22h14M39 16l-1 6 1 12M44 16l1 6-6 12" fill="none" stroke="' + O + '" stroke-width="1" opacity=".5"/>' +
        '<path d="M10 16c2-2 5-3 8-3" ' + HL + ' stroke-width="1.8"/><path d="M38 18l-2 3" ' + HL + ' stroke-width="1.6"/>';
    })(),
    mail: '<rect x="4" y="11" width="40" height="28" rx="4" fill="url(#fgPaper)" ' + S + '/>' +
      '<path d="M5 13l19 14 19-14" fill="none" ' + S + '/><path d="M5 38l14-12M43 38L29 26" fill="none" stroke="' + O + '" stroke-width="1.6" opacity=".55"/>' +
      '<circle cx="24" cy="27" r="5.4" fill="url(#fgRed)" ' + S + '/><path d="M24 29.5s-3-1.8-3-3.7a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.9-3 3.7-3 3.7z" fill="#ffe6a0"/>' +
      '<path d="M8 16v6" ' + HL + '/>',
    vip: '<path d="M5 15l9 8 10-15 10 15 9-8-4 25H9z" fill="url(#fgGold)" ' + S + '/>' +
      '<path d="M9 34h30" stroke="' + O + '" stroke-width="2"/>' +
      '<circle cx="24" cy="27" r="3.6" fill="url(#fgGem)" stroke="' + O + '" stroke-width="1.6"/><circle cx="15" cy="29" r="2.4" fill="url(#fgBlue)" stroke="' + O + '" stroke-width="1.3"/><circle cx="33" cy="29" r="2.4" fill="url(#fgBlue)" stroke="' + O + '" stroke-width="1.3"/>' +
      '<circle cx="5" cy="15" r="2.6" fill="url(#fgGold)" stroke="' + O + '" stroke-width="1.4"/><circle cx="24" cy="8" r="2.6" fill="url(#fgGold)" stroke="' + O + '" stroke-width="1.4"/><circle cx="43" cy="15" r="2.6" fill="url(#fgGold)" stroke="' + O + '" stroke-width="1.4"/>' +
      '<path d="M13 37h10" ' + HL + ' stroke-width="1.8"/>',
    lock: '<path d="M15 21v-5a9 9 0 0 1 18 0v5" fill="none" stroke="' + O + '" stroke-width="7"/><path d="M15 21v-5a9 9 0 0 1 18 0v5" fill="none" stroke="url(#fgSilver)" stroke-width="3.6"/>' +
      '<rect x="10" y="20" width="28" height="22" rx="4" fill="url(#fgGold)" ' + S + '/>' +
      '<circle cx="24" cy="29" r="3" fill="' + O + '"/><path d="M24 30v6" stroke="' + O + '" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M14 25v8" ' + HL + '/>',
    power: '<path d="M27 3L9 27h12l-3 18 21-26H27z" fill="url(#fgGold)" ' + S + '/><path d="M24 9l-9 13" ' + HL + ' stroke-width="1.8"/>',
  };

  // 큰 아이콘 한 개: <span class="fan-gem"><svg viewBox="0 0 48 48">…</svg></span>
  I.el = (name, cls) => {
    I.defs();
    const s = document.createElement('span');
    s.className = 'fan-gem' + (cls ? ' ' + cls : '');
    s.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true">' + (R[name] || R.lock) + '</svg>';
    return s;
  };
})();
