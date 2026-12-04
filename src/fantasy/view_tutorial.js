'use strict';
// 판타지 튜토리얼 화면: 창 안만 어둡게 + 누를 곳만 뚫린 구멍 + 통통 튀는 손가락 + 안내역 「두루」(말하는 두루마리) 말풍선 · 건너뛰기.
// 단계 규칙은 tutorial.js(G.FanTut). 여기서는 화면 상태를 넘겨 주고(탭 · 고른 영웅 · 진형 · 모험 화면), 그리기만 한다.
G.FanTutView = G.FanTutView || {};
(() => {
  const TV = G.FanTutView, h = G.h, T = G.FanTut;
  const BOX_DELAY = 1500;   // 승리 창이 지나간 뒤에 보상 상자 · 합류 팝업
  const LOST_MS = 1500;     // 가리킬 요소가 이만큼 안 보이면 말풍선을 눌러 넘길 수 있다(막힘 방지)
  TV.evq = [];

  const V = () => G.FanView;
  const st = () => { const w = V().world; return w && w.fanTut; };
  TV.busy = () => T.busy(st());
  TV.deferJoin = id => T.deferJoin(st(), id);
  TV.onEvents = (events, w) => {
    const s = w && w.fanTut;
    if (!s) return;
    for (const e of events) {
      if (e.type === 'fanUnlock') T.onUnlock(s, e.key);
      if (e.type === 'fanClear' || e.type === 'fanFarm') TV.evq.push(e);
    }
    if (TV.evq.length > 20) TV.evq.splice(0, TV.evq.length - 20);
  };

  // ── 그림: 안내역 「두루」(말하는 두루마리) · 손가락 ──
  const GUIDE_SVG = '<svg viewBox="0 0 100 110" aria-hidden="true">'
    + '<path d="M20 24h60v62H20z" fill="#fff6dc" stroke="#1c2b5e" stroke-width="3.5" stroke-linejoin="round"/>'
    + '<path d="M26 30h48M26 80h48" stroke="#f0d9a4" stroke-width="3"/>'
    + '<rect x="9" y="12" width="82" height="17" rx="8.5" fill="#f2b45a" stroke="#1c2b5e" stroke-width="3.5"/>'
    + '<path d="M16 17h68" stroke="#ffd98c" stroke-width="3" stroke-linecap="round"/>'
    + '<circle cx="9" cy="20.5" r="5" fill="#d9483c" stroke="#1c2b5e" stroke-width="3"/><circle cx="91" cy="20.5" r="5" fill="#d9483c" stroke="#1c2b5e" stroke-width="3"/>'
    + '<rect x="9" y="81" width="82" height="17" rx="8.5" fill="#f2b45a" stroke="#1c2b5e" stroke-width="3.5"/>'
    + '<path d="M16 86h68" stroke="#ffd98c" stroke-width="3" stroke-linecap="round"/>'
    + '<circle cx="9" cy="89.5" r="5" fill="#d9483c" stroke="#1c2b5e" stroke-width="3"/><circle cx="91" cy="89.5" r="5" fill="#d9483c" stroke="#1c2b5e" stroke-width="3"/>'
    + '<path d="M50 98v6l-4 5M50 104l4 5" stroke="#d9483c" stroke-width="3" stroke-linecap="round" fill="none"/>'
    + '<ellipse cx="38" cy="52" rx="5" ry="6.5" fill="#1c2b5e"/><ellipse cx="62" cy="52" rx="5" ry="6.5" fill="#1c2b5e"/>'
    + '<circle cx="39.8" cy="49.6" r="2" fill="#fff"/><circle cx="63.8" cy="49.6" r="2" fill="#fff"/>'
    + '<ellipse cx="30" cy="62" rx="5" ry="3" fill="#ff9aa8" opacity=".8"/><ellipse cx="70" cy="62" rx="5" ry="3" fill="#ff9aa8" opacity=".8"/>'
    + '<path d="M43 61q7 8 14 0" fill="#ff6f7d" stroke="#1c2b5e" stroke-width="3" stroke-linejoin="round"/>'
    + '<path d="M20 58q-10-4-12-14M80 58q10-4 13-15" stroke="#1c2b5e" stroke-width="3.5" stroke-linecap="round" fill="none"/>'
    + '<circle cx="8" cy="43" r="4" fill="#fff6dc" stroke="#1c2b5e" stroke-width="3"/><circle cx="93" cy="42" r="4" fill="#fff6dc" stroke="#1c2b5e" stroke-width="3"/>'
    + '</svg>';
  // 손가락: 끝이 (26, 2)
  const FINGER_SVG = '<svg viewBox="0 0 60 78" aria-hidden="true">'
    + '<path d="M20 8a6 6 0 0 1 12 0v26l2-1a6 6 0 0 1 6 1.5 6 6 0 0 1 7 2 6 6 0 0 1 7.5 4.5V58c0 9-7 17-17 17h-6c-8 0-13-4-17-11L5 52a6 6 0 0 1 9-7.5l6 6z" fill="#fff" stroke="#1c2b5e" stroke-width="3.5" stroke-linejoin="round"/>'
    + '<path d="M32 34v12M41 36v10M49.5 39.5v7" stroke="#1c2b5e" stroke-width="3" stroke-linecap="round"/>'
    + '<path d="M22 6a4 4 0 0 1 8 0" stroke="#cfe6ff" stroke-width="2.5" stroke-linecap="round" fill="none"/>'
    + '</svg>';

  // ── DOM(창마다 한 번) ──
  const build = Vw => {
    const blk = () => h('div.fan-tut-blk', { onclick: () => onBlocked() });
    TV.blk = [blk(), blk(), blk(), blk()];
    TV.full = h('div.fan-tut-full', { onclick: () => onBlocked() });
    // 어둠은 막이 넷(구멍 둘레)이 직접 칠한다 — 큰 box-shadow · SVG 가림막은 일부 화면에서 안 그려진다
    TV.hole = h('div.fan-tut-hole');
    TV.ring = h('div.fan-tut-ring');
    TV.fw = h('div.fan-tut-fw', null, h('div.fan-tut-finger'));
    TV.fw.firstChild.innerHTML = FINGER_SVG;
    TV.text = h('p.fan-tut-text');
    TV.more = h('span.fan-tut-more');
    TV.gift = h('div.fan-tut-gift', { hidden: true });
    TV.nameEl = h('span.fan-tut-name');
    TV.pic = h('div.fan-tut-pic');
    TV.pic.innerHTML = GUIDE_SVG;
    TV.bubble = h('div.fan-tut-bubble', null, TV.nameEl, TV.text, TV.gift, TV.more);
    TV.guide = h('div.fan-tut-guide', { onclick: e => { e.stopPropagation(); onBubble(); } }, TV.pic, TV.bubble);
    TV.skipBtn = h('button.fan-tut-skip', { onclick: e => { e.stopPropagation(); askSkip(); } });
    TV.confirm = h('div.fan-tut-confirm', { hidden: true });
    TV.el = h('div.fan-tut', { hidden: true }, TV.full, ...TV.blk, TV.hole, TV.ring, TV.fw, TV.guide, TV.skipBtn, TV.confirm);
    Vw.root.append(TV.el);
    // 가리킨 요소를 누르면(그 요소의 처리가 끝난 뒤) 다음 단계
    Vw.root.addEventListener('click', e => {
      const s = st(), step = s && T.step(s);
      if (!step || !step.tap || !TV.sel || TV.el.hidden) return;
      const t = e.target.closest && e.target.closest(TV.sel);
      if (!t || t.disabled) return;
      setTimeout(() => { if (T.step(s) === step) { T.act(s, ctx()); after(); } }, 0);
    }, true);
  };

  const ctx = () => {
    const Vw = V(), HV = G.FanHeroView && G.FanHeroView.st;
    return { fan: Vw.world.fan, ui: { tab: Vw.tab, sel: HV ? HV.sel : null, mode: HV ? HV.mode : null, adv: G.FanAdv ? G.FanAdv.page : null } };
  };
  const keyOf = s => (s ? (s.done ? 'm:' + s.cur + ':' + s.ms : 'main:' + s.step) : '');

  // 상태가 바뀐 뒤: 다시 그리고 저장
  const after = () => { TV.render(V(), V().world); G.Desktop.save(); };

  // 첫 실행 끝(마지막 줄 · 건너뛰기): 미뤄 둔 합류 팝업 · 선물 획득 창 · 전투 다시
  const finished = (r, paidBefore) => {
    const Vw = V(), s = st();
    TV.closeBox();
    Vw.dirty();
    if (!paidBefore && s.paid && G.FanMisc && G.FanMisc.gain) G.FanMisc.gain(Vw, T.REWARD, G.t('fan.tut.gift'));
    if (r && r.joins && r.joins.length) setTimeout(() => { for (const id of r.joins) Vw.joinPop(id, true); }, 300);
  };

  const onBubble = () => {
    const s = st(), step = s && T.step(s);
    if (!step) return;
    if (TV.typing) { finishType(); return; }
    // 말하는 단계 · 대상을 잃은 행동 단계만 말풍선으로 넘긴다
    if (!step.talk && !TV.lost) return;
    const wasMain = T.mainActive(s), paid = s.paid;
    const r = T.next(s, ctx());
    if (wasMain && !T.mainActive(s)) finished(r, paid);
    G.Sfx && G.Sfx.play('minor');
    after();
  };
  // 어두운 곳을 누름: 말하는 단계면 다음 줄, 아니면 손가락을 한 번 더 크게
  const onBlocked = () => {
    const s = st(), step = s && T.step(s);
    if (step && (step.talk || TV.lost)) { onBubble(); return; }
    TV.fw.classList.remove('nudge'); void TV.fw.offsetWidth; TV.fw.classList.add('nudge');
  };
  const askSkip = () => {
    const s = st();
    if (!s) return;
    TV.confirm.replaceChildren(h('div.fan-tut-cbox', null,
      h('p', null, G.t('fan.tut.skipQ')),
      h('div.fan-btns', null,
        h('button.fan-btn.b', { onclick: () => { TV.confirm.hidden = true; } }, G.t('fan.tut.skipNo')),
        h('button.fan-btn.y', { onclick: () => {
          TV.confirm.hidden = true;
          const wasMain = T.mainActive(s), paid = s.paid, r = T.skip(s, V().world.fan);
          if (wasMain) finished(r, paid); else TV.closeBox();
          after();
        } }, G.t('fan.tut.skipYes')))));
    TV.confirm.hidden = false;
  };

  // ── 글자 하나씩 ──
  const typeLine = text => {
    clearInterval(TV.typeTm);
    TV.full_text = text; TV.typed = 0; TV.typing = true;
    TV.text.textContent = '';
    TV.typeTm = setInterval(() => {
      TV.typed += 2;
      TV.text.textContent = text.slice(0, TV.typed);
      if (TV.typed >= text.length) finishType();
    }, 28);
  };
  const finishType = () => { clearInterval(TV.typeTm); TV.typing = false; TV.text.textContent = TV.full_text || ''; };

  // ── 튜토리얼 상자(보상 상자 · 합류 팝업) ──
  TV.closeBox = () => { if (TV.boxClose) { const c = TV.boxClose; TV.boxClose = null; c(); } };
  const openBox = (Vw, step) => {
    const s = st();
    if (step.box === 'reward') {
      if (Vw.root.querySelector('.fan-tutbox')) return;
      const rw = s.rw || {};
      const items = Object.keys(rw).filter(k => rw[k] > 0 && Vw.CUR_ICON[k]);
      TV.boxClose = Vw.modal(h('div.fan-tutbox', null,
        h('div.fan-tutbox-rays'),
        h('div.fan-tutbox-t', null, G.t('fan.tut.reward.t')),
        h('div.fan-tutbox-chest', null, Vw.icon('chest', 'huge')),
        h('div.fan-gainrow', null, ...items.map((k, i) => h('div.gi', { style: { animationDelay: 0.2 + i * 0.12 + 's' } }, Vw.icon(Vw.CUR_ICON[k], 'big'), h('b', null, '+' + Vw.fmt(rw[k]))))),
        h('button.fan-btn.y.wide.claim', { onclick: () => { G.Sfx && G.Sfx.play('coin'); TV.closeBox(); } }, G.t('fan.tut.claim'))),
      { cls: 'tut', sticky: true, onClose: () => { TV.boxClose = null; } });
    } else if (step.box === 'join') {
      if (Vw.root.querySelector('.fan-join')) return;
      for (const id of s.joins) if (!Vw.joinQ.includes(id)) Vw.joinQ.push(id);
      if (s.joins.length) Vw.joinPop(s.joins[s.joins.length - 1], true);
    }
  };

  // ── 매 화면 갱신(view.js V.render 끝에서) ──
  TV.render = (Vw, w) => {
    const s = w.fanTut;
    if (!s || !Vw.root) return;
    if (!TV.el || !Vw.root.contains(TV.el)) build(Vw);
    const shown = Vw.shown();
    if (!shown || !T.busy(s) && !(s.done && s.q.length)) { hide(); return; }
    if (T.mainActive(s) && !s.started) { T.start(s, w.fan); Vw.sig = {}; }
    const wasMain = T.mainActive(s), paid = s.paid;
    const step = T.update(s, Object.assign(ctx(), { ev: TV.evq }));
    TV.evq = [];
    if (wasMain && !T.mainActive(s)) finished(null, paid);
    if (!step) { hide(); return; }
    const k = keyOf(s);
    if (k !== TV.key) {
      TV.key = k; TV.enteredAt = performance.now(); TV.lostAt = 0; TV.lost = false; TV.lineK = null;
      G.Desktop.save();
      // 대상이 스크롤 밖이면 보이게
      setTimeout(() => { const t = TV.sel && Vw.root.querySelector(TV.sel); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'nearest' }); }, 60);
    }
    TV.holding = !!step.hold;
    if (!G.Clock.fanHold) G.Clock.fanHold = () => !!TV.holding;
    // 상자 단계: 승리 창이 지나간 뒤
    const waitBox = step.box && step.box !== 'gift' && performance.now() - TV.enteredAt < BOX_DELAY;
    if (waitBox) { hide(true); return; }
    if (step.box && step.box !== 'gift') openBox(Vw, step);
    TV.sel = T.target(s, ctx());
    TV.step = step;
    // 말풍선 글
    const lk = T.lineKey(s);
    if (TV.lineK !== lk + G.lang) { TV.lineK = lk + G.lang; typeLine(G.t(lk)); }
    TV.nameEl.textContent = G.t('fan.tut.name');
    TV.skipBtn.textContent = G.t('fan.tut.skip') + ' ▸▸';
    const showGift = step.box === 'gift' && !s.paid && s.line === (step.talk || 1) - 1;
    TV.gift.hidden = !showGift;
    if (showGift && !TV.gift.childNodes.length) TV.gift.append(...Object.keys(T.REWARD).map(c => h('span.fan-cost', null, Vw.icon(Vw.CUR_ICON[c], 'big'), '×' + T.REWARD[c])));
    if (!showGift) TV.gift.replaceChildren();
    TV.el.hidden = false;
    TV.el.classList.toggle('mini', !T.mainActive(s));
    if (!TV.raf) TV.raf = requestAnimationFrame(frame);
  };
  const hide = keepHold => {
    if (!TV.el) return;
    TV.el.hidden = true; TV.sel = null; TV.step = null;
    if (!keepHold) TV.holding = false;
    if (TV.raf) { cancelAnimationFrame(TV.raf); TV.raf = 0; }
  };

  // 프레임마다: 대상 자리 → 구멍 · 막이 · 손가락 · 말풍선 자리
  const place = (el, x, y, w, hh) => { el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = Math.max(0, w) + 'px'; el.style.height = Math.max(0, hh) + 'px'; };
  const frame = () => {
    TV.raf = 0;
    const Vw = V(), step = TV.step;
    if (!step || TV.el.hidden || !Vw.root) return;
    // 화면 배율(책상 장면의 핸드폰 안이면 1이 아닐 수 있다): 화면 좌표를 게임 안 px로 나눈다
    const R = Vw.root.getBoundingClientRect(), k = G.uiScale ? G.uiScale(Vw.root) : 1, W = R.width / k, H = R.height / k;
    let t = TV.sel ? Vw.root.querySelector(TV.sel) : null;
    if (t && (t.offsetParent === null || !t.getBoundingClientRect().width)) t = null;
    // 다른 화면이 덮고 있으면(대상이 팝업 밖인데 팝업이 떠 있다) 못 찾은 것으로
    const ov = [...Vw.root.querySelectorAll('.fan-ov:not(.out)')].pop();
    if (t && ov && !ov.contains(t)) t = null;
    const now = performance.now();
    const missing = !!step.target && (!t || t.disabled);
    if (missing) { if (!TV.lostAt) TV.lostAt = now; } else TV.lostAt = 0;
    TV.lost = missing && now - TV.lostAt > LOST_MS;
    const talk = !!step.talk || !t;
    TV.el.classList.toggle('talk', talk);
    TV.el.classList.toggle('lost', TV.lost);
    TV.more.textContent = step.talk || TV.lost ? G.t('fan.tut.tap') + ' ▼' : '';
    TV.full.hidden = !talk;
    TV.el.classList.toggle('soft', !talk && step.finger === false);   // 관전은 옅게
    for (const b of TV.blk) b.hidden = talk;
    TV.hole.hidden = talk; TV.ring.hidden = talk || step.finger === false; TV.fw.hidden = talk || step.finger === false;
    let hy0 = H, hy1 = H;   // 구멍의 위아래(말풍선 자리 고르기)
    if (!talk) {
      const r = t.getBoundingClientRect(), big = step.finger === false, pad = big ? 2 : 6;
      const x = Math.max(0, (r.left - R.left) / k - pad), y = Math.max(0, (r.top - R.top) / k - pad);
      const x2 = Math.min(W, (r.right - R.left) / k + pad), y2 = Math.min(H, (r.bottom - R.top) / k + pad);
      place(TV.hole, x, y, x2 - x, y2 - y);
      TV.hole.classList.toggle('big', big);
      place(TV.blk[0], 0, 0, W, y); place(TV.blk[1], 0, y2, W, H - y2);
      place(TV.blk[2], 0, y, x, y2 - y); place(TV.blk[3], x2, y, W - x2, y2 - y);
      const cx = (x + x2) / 2, cy = (y + y2) / 2, down = cy > H - 130;
      TV.ring.style.left = cx + 'px'; TV.ring.style.top = cy + 'px';
      TV.fw.style.left = cx + 'px'; TV.fw.style.top = (down ? y + 4 : cy + Math.min(14, (y2 - y) * 0.2)) + 'px';
      TV.fw.classList.toggle('down', down);
      hy0 = y; hy1 = y2;
    }
    // 말풍선: 구멍과 겹치지 않는 쪽(아래 먼저)
    const gh = TV.guide.offsetHeight || 110, top = !talk && H - hy1 < gh + 12 && hy0 > H - hy1;
    TV.guide.classList.toggle('top', top);
    TV.raf = requestAnimationFrame(frame);
  };
})();
