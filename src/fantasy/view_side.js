'use strict';
// 곁 전투 공용 화면 — 첨탑 · 심층 탐사 · 전술 시험 · 거대 마수 사냥 · 결투장이 함께 쓴다.
//   Side.mount(V, cfg) → ctl: 전투 캔버스(view_battle.js의 B.scene · B.feed · B.paint · B.ptFrame) + 초상 막대 + 결과 덮개.
//   ctl.run(bt, {onEnd}) = 실제 시간 × 배속으로 G.FB.step(화면이 안 보이면 멈춘다), 끝나면 onEnd(bt) 한 번.
//   캠페인 전투는 시계가 따로 돌리고 전투 탭 캔버스에 그린다 — 캔버스 · 연출 상태를 나눠 쓰지 않는다.
// 곁 전투(G.Fan.sideStart, 첨탑 빼고)는 한 번에 하나만 산다 → Side.guard로 다른 모드 전투가 살아 있으면 묻고,
//   그 모드의 버림 규칙(Side.register로 등록: 탐사 = 걸어 둔 칸 그대로 · 사냥 = 그만하고 받기 · 결투 = 패배 그대로)을 쓴 뒤 시작한다.
// 그 밖에 모드 화면이 함께 쓰는 작은 조각: 보상 줄 · 적 그림 · 확인 창 · 5칸 진형 편집기.
G.FanSide = G.FanSide || {};
(() => {
  const Side = G.FanSide, h = G.h, FD = G.FD;

  // 모험 탭의 그 화면이 실제로 보이나(창 닫힘 · 최소화 · 폰에서 가려짐 · 다른 탭이면 멈춘다)
  Side.visible = (V, page) => {
    const w = V.world, win = w.wm.wins.fantasy, A = G.FanAdv;
    if (V.tab !== 'adv' || A.page !== page || document.hidden || !win || !win.open || win.min) return false;
    return !G.WM.isMobile() || G.WM.top(w.wm) === 'fantasy';
  };

  // cfg: { visible() → bool, sky = 배경(장 번호 또는 battle_bg.js 테마 이름), onFrame?(ctl, now) = 매 프레임(전투 중일 때만) }
  Side.mount = (V, cfg) => {
    const ctl = { bt: null, scene: null, ended: false, last: 0, opts: null, cfg };
    ctl.cv = h('canvas.fan-cv');
    ctl.over = h('div.fan-spover');
    ctl.endEl = h('div.fan-end', { hidden: true });
    ctl.sceneEl = h('div.fan-scene.fan-spscene', null, ctl.cv, ctl.over, ctl.endEl);
    ctl.pt = h('div.fan-ptbar');
    ctl.run = (bt, opts = {}) => {
      Object.assign(ctl, { bt, opts, ended: false, last: performance.now() });
      ctl.scene = G.FanBattleView.scene();
      ctl.hideEnd();
      G.Sfx && G.Sfx.play('minor');
    };
    ctl.stop = () => { Object.assign(ctl, { bt: null, opts: null, ended: false }); ctl.hideEnd(); };
    ctl.live = () => !!(ctl.bt && !ctl.bt.result && !ctl.ended);
    ctl.endKey = null;
    // 결과 덮개: win = true | false, extra = 그 아래 노드(보상 줄 등), big = 큰 글(기본 승리! · 패배…)
    ctl.showEnd = (win, extra, key, big) => {
      const k = String(win) + (key || '') + (big || '') + G.lang;
      if (ctl.endKey === k) return;
      ctl.endKey = k;
      ctl.endEl.hidden = false;
      ctl.endEl.className = 'fan-end ' + (win ? 'won' : 'lose');
      ctl.endEl.replaceChildren(...[h('div.big', null, big || G.t(win ? 'fan.ui.win' : 'fan.ui.lose')), extra].filter(Boolean));
    };
    ctl.hideEnd = () => { ctl.endKey = null; ctl.endEl.hidden = true; ctl.endEl.replaceChildren(); };
    const loop = now => {
      if (ctl.bt && cfg.visible()) {
        const dt = Math.min(0.25, Math.max(0, (now - ctl.last) / 1000));
        const wall = Date.now(), halt = !!(G.MP && V.world.mp2 && G.MP.halted(V.world.mp2, wall));   // 튕김 멈춤: 곁 전투도 멈췄다 이어진다
        if (!ctl.bt.result && !halt) {
          const fan = V.world.fan, mods = G.Clock.fanMods(V.world, wall);
          const evs = G.FB.step(ctl.bt, dt * G.Fan.speedMul(fan, mods) * mods.mul('battleSpeed'), mods);
          if (evs.length) G.FanBattleView.feed(ctl.scene, ctl.bt, evs, Math.min(200, dt * 1000));
        }
        if (ctl.bt && ctl.bt.result && !ctl.ended) {
          ctl.ended = true;
          if (ctl.opts && ctl.opts.onEnd) ctl.opts.onEnd(ctl.bt);
        }
        if (ctl.bt && (!G.Lag || G.Lag.frame('side', now))) {   // 그림만 사양 따라 건너뜀(위 step 계산은 매 프레임)
          G.FanBattleView.paint(ctl.scene, ctl.cv, ctl.bt, cfg.sky || 1, now);
          G.FanBattleView.ptFrame(V, ctl.scene, ctl.pt, ctl.bt, () => (ctl.bt && !ctl.bt.result ? ctl.bt : null));
          if (cfg.onFrame) cfg.onFrame(ctl, now);
        }
      }
      ctl.last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return ctl;
  };
  // 짧게 부르는 꼴: Side.run(V, ctl, bt, {onEnd})
  Side.run = (V, ctl, bt, opts) => ctl.run(bt, opts);

  // 배속 단추(전투 장면 오른쪽 위)
  const mods = V => G.Clock.fanMods(V.world, Date.now());
  Side.speedBtn = (V, fan) => h('button.fan-tog.on', { onclick: () => { fan.auto.speed = G.Fan.nextSpeed(fan, mods(V)); V.dirty(); } }, '×' + G.Fan.speedMul(fan, mods(V)));

  // ── 버림 규칙 · 시작 지키기 ──
  Side.RULES = Side.RULES || {};
  // fn(V, fan, bt) = 그 모드 전투가 다른 모드에 밀려 닫힐 때(모드 화면은 자기 상태를 정리한다)
  Side.register = (mode, fn) => { Side.RULES[mode] = fn; };
  Side.abandon = (V, fan) => {
    const live = G.Fan.sideLive(fan);
    if (!live) return;
    const fn = Side.RULES[live.mode];
    if (fn) fn(V, fan, live.bt);
    G.Fan.sideClose(fan);
  };
  // 다른 모드의 곁 전투가 살아 있으면 묻고(그 모드 버림 규칙을 알려 준다) → 확인하면 버린 뒤 start()
  Side.guard = (V, mode, start) => {
    const fan = V.world.fan, live = G.Fan.sideLive(fan);
    if (!live || live.mode === mode || (live.bt && live.bt.result)) {
      if (live && live.mode !== mode) Side.abandon(V, fan);
      start();
      return;
    }
    Side.confirm(V, G.t('fan.side.busyT', { mode: G.t('fan.side.mode.' + live.mode) }),
      G.t('fan.side.rule.' + live.mode), G.t('fan.side.switch'), () => { Side.abandon(V, fan); start(); });
  };

  // 확인 창: 제목 · 설명 · [취소] [ok]
  Side.confirm = (V, title, body, okLabel, onOk, danger) => {
    const close = V.modal(h('div.fan-sideq', null,
      h('div.fan-mh', null, h('b', null, title)),
      body ? h('div.fan-sub', null, body) : null,
      h('div.fan-btns', null,
        h('button.fan-btn.b', { onclick: () => close() }, G.t('fan.ui.cancel')),
        h('button.fan-btn.' + (danger ? 'r' : 'y'), { onclick: () => { close(); onOk(); } }, okLabel || G.t('fan.ui.ok')))));
    return close;
  };

  // 보상 줄: 재화(fan.cur 열쇠) + 장비. cls 기본 fan-sprw
  Side.rewardRow = (V, r, cls) => {
    const keys = Object.keys(r || {}).filter(k => r[k] > 0 && (V.CUR_ICON[k] || k === 'gear'));
    if (!keys.length) return null;
    return h('div.' + (cls || 'fan-sprw'), null, ...keys.map(k => h('span.fan-cost', { title: G.t(k === 'gear' ? 'fan.ui.gearDrop' : 'fan.cur.' + k) },
      V.icon(k === 'gear' ? 'weapon' : V.CUR_ICON[k]), '+' + V.fmt(r[k]))));
  };

  // 적 그림 한 칸(보스는 크게 그려지니 칸에 맞춰 줄인다)
  Side.monCv = (mon, size) => {
    const c = h('canvas.fan-mon', { width: size * 2, height: size * 2, style: { width: size + 'px', height: size + 'px' } });
    const src = G.FanArt.monster(mon, 'idle', 0, size * 2);
    if (src) {
      const k = Math.min(size * 2 / src.width, size * 2 / src.height);
      c.getContext('2d').drawImage(src, (size * 2 - src.width * k) / 2, size * 2 - src.height * k, src.width * k, src.height * k);
    }
    return c;
  };

  // 5칸 진형 편집기(스스로 다시 그린다). cands = [{ id(진형 값), hero(초상 영웅), sub(아래 글), off(못 넣음) }]
  //   team = 5칸 처음 값, onChange(team) = 바뀔 때마다. 앞줄 = 0 · 1칸, 뒷줄 = 2 · 3 · 4칸(전투 자리와 같다)
  Side.teamEditor = (V, opts) => {
    const team = opts.team.slice(0, 5);
    while (team.length < 5) team.push(null);
    const el = h('div.fan-ted');
    const byId = {};
    for (const c of opts.cands) byId[c.id] = c;
    const slot = i => {
      const id = team[i], c = id && byId[id];
      return h('button.fan-tslot' + (c ? '' : '.vac'), { onclick: () => { if (id) { team[i] = null; draw(); } } },
        c ? V.portrait(c.hero, 40) : h('span.plus', null, '+'),
        c ? h('span.nm', null, V.shortName(c.hero)) : null);
    };
    const draw = () => {
      el.replaceChildren(
        h('div.fan-trows', null,
          h('div.row', null, h('span.lb', null, G.t('fan.ui.front')), slot(0), slot(1)),
          h('div.row', null, h('span.lb', null, G.t('fan.ui.back')), slot(2), slot(3), slot(4))),
        opts.cands.length ? h('div.fan-tcands', null, ...opts.cands.map(c => {
          const on = team.includes(c.id);
          return h('button.fan-tcand' + (on ? '.on' : '') + (c.off ? '.off' : ''), {
            style: { '--fc': FD.FACTION_META[FD.HERO[c.hero].faction].color }, disabled: !!c.off && !on,
            onclick: () => {
              const i = team.indexOf(c.id);
              if (i >= 0) team[i] = null;
              else { const e = team.indexOf(null); if (e < 0) { V.toast(G.t('fan.side.full')); return; } team[e] = c.id; }
              draw();
            },
          }, V.portrait(c.hero, 44), on ? h('span.ck', null, String(team.indexOf(c.id) + 1)) : null,
          h('span.nm', null, V.shortName(c.hero)), c.sub ? h('span.sb', null, c.sub) : null);
        })) : h('div.fan-empty', null, G.t('fan.side.noCand')));
      if (opts.onChange) opts.onChange(team.slice());
    };
    draw();
    return { el, team: () => team.slice() };
  };
  // 진형 편집 창: 저장(onSave(team) → true면 닫음)
  Side.teamModal = (V, title, opts) => {
    const ed = Side.teamEditor(V, opts);
    const close = V.modal(h('div.fan-tmodal', null, h('div.fan-mh', null, V.icon('heroes', 'big'), h('b', null, title)),
      opts.hint ? h('div.fan-sub', null, opts.hint) : null, ed.el,
      h('div.fan-btns', null,
        h('button.fan-btn.b', { onclick: () => close() }, G.t('fan.ui.cancel')),
        h('button.fan-btn.y', { onclick: () => { if (opts.onSave(ed.team()) !== false) close(); } }, G.t('fan.side.save')))));
    return close;
  };
  // 작은 진형 줄(초상 5칸, 빈칸은 점선)
  Side.miniTeam = (V, ids, size = 30) => h('div.fan-mteam', null, ...ids.map(id => (id ? V.portrait(id, size) : h('span.vac', { style: { width: size + 'px', height: size + 'px' } }))));
})();
