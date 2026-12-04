'use strict';
// 패치 — 게임 업데이트가 주기적으로 기능을 고장 낸다(가짜 점검 공지). DOM 없음.
// 시계는 실제로 돌아간 시간(dev.t.online, 오프라인 제외)이고, 판타지 상태(fan)에는 아무것도 쓰지 않는다.
// 고장은 ModPal의 mp2.broken에 산다. 수리 카드는 Dev.next가 만든다('fix:'+id).
G.Dev = G.Dev || {};
(() => {
  const Dev = G.Dev, CFG = () => Dev.CFG;
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const fam = (dev, k) => Dev.fam(dev, k);
  const NOTICE_SEC = 600;

  // 수리 분석량 = 그 기능 마지막 단계 분석량 × fixMul × need.fix × (pt.ahead면 ×0.1)
  Dev.fixNeed = (w, id, step) => {
    const dev = w && w.dev;
    return Math.max(1, Math.round(Dev.needOf(id, step, dev, 'fix:' + id) * CFG().fixMul * fam(dev, 'need.fix') * (fam(dev, 'ahead') ? 0.1 : 1)));
  };
  const mail = (dev, k, ids) => {
    if (!Array.isArray(dev.inbox)) dev.inbox = [];
    dev.inbox.push({ k, ids: ids || [], at: Math.floor(num(dev.t && dev.t.online, 0)) });
    while (dev.inbox.length > 50) dev.inbox.shift();
  };
  const brokenIds = mp => Object.keys((mp && mp.broken) || {}).filter(k => mp.broken[k] === true);

  // pt.autofix: 깨진 기능마다 초당 fix.idle × autofixRate × devRate가 저절로 들어간다(칸이 없어도). 끝나면 수리 완성
  Dev.autofixRate = dev => num(fam(dev, 'fix.idle'), 0) * num(CFG().autofixRate, 0) * num(CFG().devRate, 1) * (Dev.devMul ? Dev.devMul(dev) : 1);   // 부품 배율도(수리량도 개발량 곡선만큼 커지므로)
  const autofix = (w, sec, ev) => {
    const dev = w.dev, mp = w.mp2, rate = Dev.autofixRate(dev);
    if (!(rate > 0) || !(sec > 0) || !mp) return;
    dev.prog = dev.prog || {};
    for (const id of brokenIds(mp)) {
      const nx = Dev.next(w, id);
      if (!nx || !nx.fix) continue;
      const cur = num(dev.prog[nx.key], 0) + rate * sec;
      if (cur + 1e-9 < nx.need) { Dev.setProg(dev, nx.key, cur); continue; }
      Dev.dropProg(dev, nx.key);
      G.MP.fixFeat(mp, id);
      dev.stats = dev.stats || {};
      dev.stats.fixed = (dev.stats.fixed | 0) + 1;   // 고친 횟수(업적 ACH_FIRST_PATCH_FIX)
      ev.push({ type: 'devFixed', id });
    }
  };
  Dev.autofix = autofix;

  // 다음 패치가 깨뜨릴 기능(시드 굴림 그대로 — 지금 가진 기능 기준이라 그 사이에 배포하면 바뀔 수 있다). 상태는 바꾸지 않는다
  const picks = w => {
    const dev = w.dev, mp = w.mp2, st = dev.patch || { n: 0 };
    const stage = Math.max(1, Math.min(CFG().patchMin.length - 1, dev.stage | 0));
    const rng = G.rng(((num(dev.seed, 1) | 0) + num(st.n, 0) * 7919 + 1) >>> 0);
    const broken = (mp && mp.broken) || {};
    const owned = Object.keys((mp && mp.owned) || {}).filter(id => id !== 'master' && broken[id] !== true && G.MP.feat(id));
    // solo(결제 우회): 게임사가 따로 노리는 구멍 — 다른 기능 뽑기와 섞지 않고 패치마다 따로 굴린다(soloBreak × patch.break). 다른 기능이 깨지는 순서는 그대로
    const pool = owned.filter(id => !G.MP.feat(id).solo), solo = owned.filter(id => G.MP.feat(id).solo);
    const want = Math.min(CFG().patchBreak[stage], pool.length), p = fam(dev, 'patch.break'), ids = [];
    for (let i = 0; i < want; i++) {
      const id = pool.splice(Math.floor(rng.next() * pool.length), 1)[0];
      if (rng.next() < p) ids.push(id);
    }
    const r2 = G.rng(((num(dev.seed, 1) | 0) + num(st.n, 0) * 104729 + 7) >>> 0);
    for (const id of solo) if (r2.next() < p * num(CFG().soloBreak, 0)) ids.push(id);
    return ids;
  };
  // 버전 비교기(pt.diff 깃발): 다음 패치 미리 보기 { in: 남은 접속 초, ids: 깨질 기능 } — 깃발이 없거나 패치가 아직 없으면 null
  Dev.patchPreview = w => {
    const dev = w && w.dev, mp = w && w.mp2;
    if (!dev || !mp || !G.MP || !fam(dev, 'diff') || !((dev.stage | 0) >= 1) || !dev.patch || !(dev.patch.nextAt > 0)) return null;
    return { in: Math.max(0, dev.patch.nextAt - num(dev.t && dev.t.online, 0)), ids: picks(w) };
  };
  // 패치 한 번: 소유 기능 중 patchBreak[stage]개를 시드로 골라 각각 patch.break 확률로 깨뜨린다(확률이라 작은 개수에서도 반올림으로 사라지지 않는다)
  const doPatch = (w, ev) => {
    const dev = w.dev, mp = w.mp2, st = dev.patch;
    const stage = Math.max(1, Math.min(CFG().patchMin.length - 1, dev.stage | 0));
    const ids = picks(w).filter(id => G.MP.breakFeat(mp, id));
    st.n++;
    st.warned = false;
    st.nextAt = dev.t.online + CFG().patchMin[stage] * 60;
    dev.flags.firstPatch = true;
    mail(dev, ids.length ? 'dev.mail.patch' : 'dev.mail.patchNone', ids);
    if (fam(dev, 'repairFirst')) for (const id of ids) {   // pt.repairfirst: 깨진 기능을 빈 칸에, 없으면 대기열 맨 앞에
      if (dev.slots.some(s => s && s.p === id)) continue;
      if (Dev.place(w, id) >= 0) continue;   // 그 카드가 제 속도로 도는 칸(gameSpeed는 칸 0)
      const cap = Dev.queueCap(dev);
      if (!(cap > 0)) continue;
      const qi = dev.queue.indexOf(id);
      if (qi >= 0) dev.queue.splice(qi, 1);
      dev.queue.unshift(id);
      if (dev.queue.length > cap) dev.queue.length = cap;
    }
    ev.push({ type: 'devPatch', ids });
  };

  // Dev.tick이 매 틱 부른다. sec만큼 접속 시계를 가고, 때가 되면 패치. stage 0이면 시계만 간다
  Dev.patchTick = (w, sec) => {
    const ev = [], dev = w && w.dev, mp = w && w.mp2;
    if (!dev || typeof dev !== 'object' || !mp || !G.MP) return ev;
    if (!(typeof sec === 'number' && sec > 0 && isFinite(sec))) sec = 0;
    if (!dev.t || typeof dev.t !== 'object') dev.t = { online: 0 };
    dev.t.online = num(dev.t.online, 0) + sec;
    dev.flags = dev.flags || {};
    if (!mp.broken || typeof mp.broken !== 'object') mp.broken = {};
    if (!dev.patch || typeof dev.patch !== 'object') dev.patch = { nextAt: 0, n: 0, warned: false };
    autofix(w, sec, ev);
    const st = dev.patch, stage = dev.stage | 0;
    if (stage < 1) return ev;
    const iv = CFG().patchMin[Math.min(CFG().patchMin.length - 1, stage)] * 60;
    if (!(st.nextAt > 0)) { st.nextAt = dev.t.online + iv; return ev; }
    if (dev.t.online >= st.nextAt) { doPatch(w, ev); return ev; }
    if (!st.warned && fam(dev, 'notice') && dev.t.online >= st.nextAt - NOTICE_SEC) {
      st.warned = true;
      mail(dev, 'dev.mail.notice');
      ev.push({ type: 'devPatchWarn' });
    }
    return ev;
  };
})();
