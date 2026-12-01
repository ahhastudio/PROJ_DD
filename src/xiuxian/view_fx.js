'use strict';
// 수선 창 연출: 돌파(심마 → 기 모으기 → 천겁 → 성공 CG · 경지 배너 / 실패), 트레이너 글리치.
// 장면(view.scene)의 연출 값과, 장면 위에 얹는 DOM(view.overlay)을 함께 움직인다.
G.XiuFX = G.XiuFX || {};
(() => {
  const F = G.XiuFX, h = G.h;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const ramp = async (obj, key, to, ms) => {
    const from = obj[key], t0 = performance.now();
    while (true) { const k = Math.min(1, (performance.now() - t0) / ms); obj[key] = from + (to - from) * k; if (k >= 1) break; await sleep(16); }
  };
  const caption = (view, text, cls, ms) => {
    const el = h('div.fx-caption' + (cls ? '.' + cls : ''), { text });
    view.overlay.append(el);
    if (ms) setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, ms);
    return el;
  };

  // 경지 배너 (fx_realm_banner 위에 경지 이름)
  F.banner = (view, text) => {
    const bg = G.Assets.img('fx_realm_banner');
    const el = h('div.fx-banner', bg ? { style: { backgroundImage: `url(${bg.src})` } } : null, h('span', { text }));
    view.overlay.append(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 600); }, 2000);
  };

  // 돌파 CG: cg_break_<새 경지>. 없으면 먹 번짐 카드. 클릭하면 넘김
  F.cg = (view, realm) => new Promise(done => {
    const im = G.Assets.img('cg_break_' + realm);
    const el = h('div.fx-cg', { onclick: () => finish() },
      im ? h('img', { src: im.src, alt: '' }) : h('div.fx-cg-ph', null, h('span', { text: G.t(G.D.REALMS[realm].nameKey) })));
    view.overlay.append(el);
    let gone = false;
    const finish = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 500); };
    setTimeout(finish, 2500);
  });

  // 심마: 화면 가장자리에서 주인공에게 다가온다. 눌러서 벤다. 끝까지 남은 수 = 놓친 수
  F.demons = (view, n) => new Promise(done => {
    const img = G.Assets.img('fx_heart_demon'), left = new Set();
    caption(view, G.t('fx.demonHint'), 'warn', 4200);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
      const el = h('button.fx-demon', { 'aria-label': 'demon', style: { '--sx': (50 + Math.cos(a) * 60) + '%', '--sy': (45 + Math.sin(a) * 55) + '%', '--ex': (50 + Math.cos(a) * 14) + '%', '--ey': (60 + Math.sin(a) * 12) + '%', animationDelay: (i * 0.25) + 's' },
        onpointerdown: e => { e.stopPropagation(); left.delete(el); el.classList.add('slain'); G.Sfx.play('slash'); setTimeout(() => el.remove(), 400); view.scene.fx.flash = 0.25; } },
        img ? h('img', { src: img.src, alt: '' }) : h('span.fx-demon-ph'));
      left.add(el); view.overlay.append(el);
    }
    setTimeout(() => { const missed = left.size; left.forEach(el => { el.classList.add('hit'); setTimeout(() => el.remove(), 400); }); if (missed) view.scene.fx.shake = 0.6; done(missed); }, 4500);
  });

  // 돌파 한 판 전체. 결과(resolveBreak의 반환값)를 돌려준다
  F.breakthrough = async (view, world, attempt) => {
    const xs = world.xiu, sc = view.scene, fx = sc.fx;
    view.busy = true; view.render(world);
    try {
      const missed = attempt.demons > 0 ? await F.demons(view, attempt.demons) : 0;
      caption(view, G.t('fx.breakStart'), null, 1400);
      await ramp(fx, 'charge', 1, 1300);
      const mods = G.TR.mods(world.tr, Date.now());
      const r = G.Xiu.resolveBreak(xs, attempt, mods, G.rng((xs.rs ^ Math.floor(xs.day * 997)) >>> 0), missed);
      if (!r.ok && !r.tribFailed) {                       // 돌파 판정에서 실패
        fx.charge = 0; fx.desat = 0.9; fx.shake = 1; G.Sfx.play('break_fail');
        caption(view, G.t('fx.breakFail'), 'fail', 2200);
        caption(view, G.t('log.' + r.failKey), 'sub', 2200);
        await sleep(1200);
        return r;
      }
      if (attempt.bolts > 0) {                            // 천겁
        await ramp(fx, 'storm', 1, 1200);
        const shown = r.tribFailed ? r.boltsSurvived + 1 : attempt.bolts;
        const each = Math.max(60, Math.min(260, 8000 / shown));
        const counter = caption(view, '', 'count');
        for (let k = 1; k <= shown; k++) {
          G.XiuScene.bolt(sc, 0.5 + (Math.random() - 0.5) * 0.18);
          if (k % 3 === 1 || shown < 30) G.Sfx.play('thunder');
          counter.textContent = G.t('fx.boltCount', { k, n: attempt.bolts });
          await sleep(each);
        }
        counter.remove();
        if (r.tribFailed) {
          fx.flash = 1; fx.shake = 1.2; fx.desat = 1; fx.charge = 0; G.Sfx.play('break_fail');
          caption(view, G.t('fx.tribFail'), 'fail', 2400);
          await sleep(1500); await ramp(fx, 'storm', 0, 1200);
          return r;
        }
        caption(view, G.t('fx.tribOk'), 'ok', 1600);
        await sleep(500);
      }
      fx.flash = 1; fx.charge = 0; G.Sfx.play('break_ok');   // 성공
      await ramp(fx, 'storm', 0, 600);
      if (r.target < G.D.REALMS.length) await F.cg(view, r.target);
      F.banner(view, G.t(G.D.REALMS[r.target].nameKey));
      return r;
    } finally {
      xs.breaking = 0; fx.charge = 0; view.busy = false; view.render(world);
    }
  };

  // 트레이너가 값을 바꾼 순간: 숫자 폭주 + 창 지직 + 「修改成功」 도장
  F.glitch = view => {
    if (!view || !view.root) return;
    view.scrambleUntil = performance.now() + 550;
    G.Sfx.play('glitch');
    view.root.classList.remove('glitch'); void view.root.offsetWidth; view.root.classList.add('glitch');
    setTimeout(() => view.root.classList.remove('glitch'), 650);
    const im = G.Assets.img('fx_glitch_seal');
    const st = h('div.fx-stamp', im ? { style: { backgroundImage: `url(${im.src})` } } : null, h('span', { text: G.t('tr.success') }));
    view.overlay.append(st);
    setTimeout(() => { st.classList.add('out'); setTimeout(() => st.remove(), 400); }, 900);
  };
})();
