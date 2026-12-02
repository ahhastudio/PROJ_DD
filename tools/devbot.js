'use strict';
// 개발자 메타 봇: 「자기 트레이너를 쓰는 플레이어」를 가짜 시각으로 돌려 장 하나(방치 용사단)의 걸음을 잰다(메타 설계서 8절).
//   node tools/devbot.js [--seeds=1-8] [--hours=12(접속 시간 상한)] [--session=40/20(접속 분/휴식 분)] [--awake=16(하루 깨어 있는 시간)]
//     [--slice=2000(시계 조각 ms)] [--verbose(아하 · 노드 구매 줄)]
// 정책(사람이 누를 수 있는 클릭만, 공개 G.Fan.* · G.Dev.* · G.MP.* 호출만):
//   · 접속 중엔 판타지 창을 열어 두고 fanbot 정책(makePlayer.manage)으로 플레이 — 접속 처음과 10분마다
//   · 1분마다 「개발 도구」 확인: 사건은 a · 빈 칸(막힌 칸 포함)에 완성이 가장 빠른 열린 카드 · 대기열도 채움 ·
//     돈이 되는 대로 가장 싼 살 수 있는 노드부터 산다(사기 = 맵 클릭/패널 버튼)
//   · ModPal: 마스터를 켜고, 소유 기능 중 위험 합이 다음 확인까지 게이지를 70 아래로 두는 조합을 켠다(배속은 늘 최고 단계).
//     한 번 쓰는 기능(의뢰 즉시 완료 · 스테이지 건너뛰기 · 조각)은 정리 때 게이지 여유가 있으면 쓴다
//   · 접속 · 휴식 비율은 --session, 밤 8시간 오프라인 하루 1번. 돌아오면 Dev.offline(실제 게임의 불러오기와 같다)
// 시간은 모두 가짜 now(밀리초). 「시각」은 접속 시간(분, 오프라인 제외)이고 벽시계 일(day)도 함께 적는다.
const path = require('path');
const { loadAll } = require(path.join(__dirname, '..', 'test', 'helpers'));
const { makePlayer, MANAGE_SEC, simClock } = require(path.join(__dirname, 'fanbot.js'));

const MIN = 60000, HOUR = 3600000;
const CHECK_SEC = 60;       // 개발 도구 · ModPal 확인 간격(접속 초)
const GAUGE_CAP = 70;       // 위험 합이 이 아래로
const RATE_WIN = 30;        // 손 · 자동 분석 속도 비교 창(접속 분)
const ACT_WIN = 10;         // 카드 완성 예상에 쓰는 최근 행동 창(접속 분)

// tune: { 'Dev.CFG.offlineH': 1, 'Dev/NODE/us.vault/eff/0/add': 1 } — 조정 실험용 덮어쓰기(점이 든 id는 '/'로 나눈다)
function applyTune(G, tune) {
  for (const [k, v] of Object.entries(tune || {})) {
    const parts = k.split(k.includes('/') ? '/' : '.'), last = parts.pop();
    parts.reduce((o, p) => o[p], G)[last] = v;
  }
}

function runDevBot({ seed = 1, hours = 12, on = 40, off = 20, awake = 16, nightH = 8, sliceMs = 2000, tune, verbose = false } = {}) {
  const G = loadAll();
  applyTune(G, tune);
  const Fan = G.Fan, FD = G.FD, Dev = G.Dev, MP = G.MP, C = G.Clock;
  C.SLICE_MS = sliceMs;
  const rng = G.rng((seed * 7919 + 13) >>> 0);
  const day0 = new Date(2026, 11, 1, 8).getTime();   // 첫날 아침 8시
  const P = makePlayer(G, { day0 });
  const clock = simClock(G);
  const w = G.Save.newWorld(seed, day0);
  w.wm = { wins: { fantasy: { open: true }, xiuxian: { open: false } } };
  const fan = w.fan, dev = w.dev, mp = w.mp2;

  // 최근 행동(접속 분 단위 통) — 사람이 보는 「이 카드가 얼마나 빨리 차나」 감각
  const actBins = [];
  let curBin = {};
  const actTot = {};   // 행동 누계(봇 기록)
  Fan.onAct((f, key, n) => { if (f !== fan) return; curBin[key] = (curBin[key] || 0) + n; actTot[key] = (actTot[key] || 0) + n; });

  let t = day0, onSec = 0, awakeStart = day0, ended = false;
  const aha = [], log = [], rateBins = [];   // rateBins: 접속 분마다 [손 증가, 자동 증가, 칸들]
  let innerEnd = null, autoOver = null, lastStats = { hand: 0, auto: 0 }, firstShip = null, firstPatch = null, spd3 = null, endAt = null;
  const onMin = () => onSec / 60;
  let lastProg = 0, dead = { min: 0, at: 0 };   // 가장 긴 「아무 일도 없는」 구간: 배포 · 수리 · 노드 구매 사이(접속 분)
  const progress = () => { const g = onMin() - lastProg; if (g > dead.min) dead = { min: +g.toFixed(1), at: +lastProg.toFixed(1) }; lastProg = onMin(); };
  const mark = (k, extra) => { aha.push({ k, min: +onMin().toFixed(1), day: +((t - day0) / 86400000).toFixed(2) }); if (verbose) log.push(`[${onMin().toFixed(1)}m] aha ${k}${extra ? ' ' + extra : ''}`); };
  const gnow = () => C.fanNow(w, t);

  // ── 카드 고르기: 완성이 가장 빠른 열린 카드 ──
  const actRate = () => {
    const sum = {}, bins = actBins.slice(-ACT_WIN), n = ACT_WIN;   // 늘 ACT_WIN분으로 나눈다(정리 때 몰리는 행동을 부풀리지 않게)
    for (const b of bins) for (const k in b) sum[k] = (sum[k] || 0) + b[k];
    for (const k in sum) sum[k] /= n * 60;
    return sum;
  };
  const etaOf = (id, i, ar) => {
    const c = Dev.card(w, id);
    if (!c || c.state !== 'open') return Infinity;
    const P0 = Dev.PROJ[id], r = Dev.idleRate(w, i, id, true);
    let rate = r[0] + r[1] + (Dev.macroRate ? Dev.macroRate(w, id) : 0);
    if (i === 0) {
      const hand = Dev.fam(dev, 'ana.hand'), wall = Dev.fam(dev, 'ana.wall');
      for (const k in P0.acts) if (ar[k]) rate += ar[k] * P0.acts[k] * hand * (Dev.WALL[k] ? wall : 1);
    }
    return rate > 0 ? Math.max(0, c.need - c.pts) / rate : Infinity;
  };
  // review: 정리 때(10분마다) 지금 칸의 남은 시간이 가장 빠른 다른 카드의 2배를 넘으면 바꾼다(진행은 남는다)
  const pickCards = review => {
    const ar = actRate();
    Dev.syncSlots(dev);
    dev.slots.forEach((s, i) => {
      const cur = s.p, c = cur != null ? Dev.card(w, cur) : null;
      if (c && c.state === 'dev' && !review) return;
      if (cur != null) Dev.assign(w, i, null);
      let best = null, bt = Infinity;
      for (const id in Dev.PROJ) { const e = etaOf(id, i, ar); if (e < bt) { bt = e; best = id; } }
      if (cur != null && Dev.card(w, cur).state === 'open' && !(bt * 2 < etaOf(cur, i, ar))) best = cur;
      if (best) Dev.assign(w, i, best);
    });
    // 대기열: 남은 열린 카드 중 칸 0 기준으로 빠른 순
    const cap = Dev.queueCap(dev);
    if (cap > 0 && dev.queue.length < cap) {
      const cand = Object.keys(Dev.PROJ).filter(id => !dev.queue.includes(id)).map(id => [id, etaOf(id, 0, ar)]).filter(x => x[1] < Infinity).sort((a, b) => a[1] - b[1]);
      for (const [id] of cand) { if (dev.queue.length >= cap) break; Dev.enqueue(w, id); }
    }
  };

  // ── 사기: 가장 싼 살 수 있는 노드부터 ──
  const AHA_NODE = { 'ana.logger': 'logger', 'ana.queue': 'queue', 'ana.intern': 'intern' };
  let repairCm = 0;
  const buyAll = () => {
    for (let guard = 0; guard < 500; guard++) {
      let best = null, bc = Infinity;
      for (const n of Dev.NODES) { const v = Dev.nodeView(w, n.id); if (v.state === 'buyable' && v.cost < bc) { bc = v.cost; best = n.id; } }
      if (!best) return;
      const r = Dev.buy(w, best);
      if (!r.ok) return;
      progress();
      const lv = dev.nodes[best];
      if (verbose) log.push(`[${onMin().toFixed(1)}m] buy ${best} Lv${lv} $${Math.round(bc)}`);
      if (lv === 1 && AHA_NODE[best]) mark(AHA_NODE[best]);
      if (best === 'ana.multi') mark('multi' + lv);
      if (lv === 1 && (best === 'pt.repairfirst' || best === 'us.cm') && ++repairCm === 2) mark('repair+cm');
    }
  };

  // ── ModPal: 위험 합이 다음 확인까지 게이지를 70 아래로 ──
  const tuneOf = () => MP.tuneOf(w);
  const featRisk = (f, tn) => {
    let r = 0;
    if (f.kind === 'toggle') r = f.risk || 0;
    else if (f.kind === 'value') r = f.riskAt[Math.max(0, f.steps.indexOf(MP.curValue(mp, f.id)))];
    else if (f.kind === 'edit') r = f.riskPer * MP.curValue(mp, f.id);
    return r * (tn && f.id === 'gameSpeed' ? tn.spdMul : 1) * (tn ? tn.rateMul : 1);
  };
  const usable = f => ['toggle', 'value', 'edit'].includes(f.kind) && MP.owned(mp, f.id) && !MP.isBroken(mp, f.id);
  const modpal = () => {
    if (MP.halted(mp, t)) return;
    if (!mp.on.master) MP.toggle(mp, 'master', t, w);
    const tn = tuneOf(), lumpMul = tn ? tn.lumpMul : 1, H = CHECK_SEC * 1.5;
    for (const f of MP.FEATURES) if (f.kind === 'value' && usable(f)) MP.setValue(mp, f.id, f.steps[MP.capOf(mp, f.id)]);
    const feats = MP.FEATURES.filter(usable);
    // 첫 튕김 전에는 게이지를 모른다 — 가진 것을 다 켠다(새 플레이어). 첫 튕김 · 과열 경고 뒤부터 70 아래 규칙
    if (!dev.flags.firstCrash) { for (const f of feats) if (!mp.on[f.id]) MP.toggle(mp, f.id, t, w); return; }
    let rate = feats.filter(f => mp.on[f.id]).reduce((a, f) => a + featRisk(f, tn), 0);
    // 넘치면 위험이 큰 것부터 끈다(배속은 마지막)
    const onRisky = feats.filter(f => mp.on[f.id] && featRisk(f, tn) > 0).sort((a, b) => (a.id === 'gameSpeed') - (b.id === 'gameSpeed') || featRisk(b, tn) - featRisk(a, tn));
    for (const f of onRisky) {
      if (mp.gauge + rate * H < GAUGE_CAP) break;
      MP.toggle(mp, f.id, t, w); rate -= featRisk(f, tn);
    }
    // 여유가 있으면 켠다: 위험 0 → 배속 → 위험이 작은 순
    const offs = feats.filter(f => !mp.on[f.id]).sort((a, b) => (featRisk(a, tn) > 0) - (featRisk(b, tn) > 0) || (b.id === 'gameSpeed') - (a.id === 'gameSpeed') || featRisk(a, tn) - featRisk(b, tn));
    for (const f of offs) {
      const fr = featRisk(f, tn);
      if (mp.gauge + fr * MP.CFG.lumpSec * lumpMul + (rate + fr) * H >= GAUGE_CAP) continue;
      if (MP.toggle(mp, f.id, t, w)) rate += fr;
    }
  };
  // 한 번 쓰는 기능: 게이지 여유가 있으면
  let lastBest = null, stuck = 0;
  const actions = () => {
    if (MP.halted(mp, t) || !mp.on.master) return;
    const room = n => mp.gauge + n * ((tuneOf() || {}).lumpMul || 1) + 5 < GAUGE_CAP;
    const f = id => MP.feat(id);
    if (MP.owned(mp, 'questRush') && !MP.isBroken(mp, 'questRush') && room(f('questRush').lump) && (fan.quests && fan.quests.list || []).some(q => q.startedAt != null && !Fan.questDone(q, gnow()))) MP.act(w, 'questRush', null, t);
    // 같은 앞에서 두 번 정리 동안 못 넘으면 건너뛴다
    stuck = fan.best === lastBest ? stuck + 1 : 0; lastBest = fan.best;
    if (stuck >= 2 && MP.owned(mp, 'stageSkip') && !MP.isBroken(mp, 'stageSkip') && room(f('stageSkip').lump)) { const r = MP.act(w, 'stageSkip', null, t); if (r.ok) stuck = 0; }
    if (MP.owned(mp, 'shards') && !MP.isBroken(mp, 'shards') && room(f('shards').lump)) {
      const ids = fan.team.filter(Boolean).filter(id => P.reachTier(fan, id) < Math.min(FD.RARITY[FD.HERO[id].rarity].maxTier, FD.TIERS.length - 1));
      if (ids.length) MP.act(w, 'shards', ids.sort((a, b) => Fan.power(fan, b) - Fan.power(fan, a))[0], t);
    }
  };

  const onEvents = evs => {
    for (const e of evs) {
      if (e.type === 'devDone' || e.type === 'devFixed') progress();
      if (e.type === 'devDone') {
        if (firstShip == null) { firstShip = onMin(); mark('ship'); }
        if (e.id === 'gameSpeed' && e.step === 4 && spd3 == null) { spd3 = onMin(); mark('spd3'); }
        if (verbose) log.push(`[${onMin().toFixed(1)}m] done ${e.id}:${e.step}`);
      } else if (e.type === 'devPatch' && firstPatch == null) { firstPatch = onMin(); mark('patch', e.ids.join(',')); }
      else if (e.type === 'devFixed' && verbose) log.push(`[${onMin().toFixed(1)}m] fixed ${e.id}`);
      else if (e.type === 'devStage' && verbose) log.push(`[${onMin().toFixed(1)}m] stage ${e.stage}`);
    }
  };
  // 칸 0이 보여 주기 · 수첩 기능을 개발 중이면 그 화면을 연다 / 가짜 충전 버튼을 한 번 누른다(사람이 하는 클릭)
  const focusClicks = () => {
    const id = dev.slots[0] && dev.slots[0].p, P0 = id && Dev.PROJ[id];
    if (!P0 || !w.wm.wins.fantasy.open) return;
    if (P0.acts.vipView || P0.acts.fakePay) { Fan.act(fan, 'vipView', 1, gnow()); Fan.fakePurchase(fan, null); }
    if (P0.acts.journalOpen && fan.unlocked.journal) Fan.act(fan, 'journalOpen', 1, gnow());
  };
  const check = review => {
    focusClicks();
    if (dev.ev && dev.ev.cur) { const id = dev.ev.cur, r = Dev.choose(w, 'a'); if (r.eff && r.eff.ev) onEvents(r.eff.ev); if (verbose) log.push(`[${onMin().toFixed(1)}m] event ${id}`); }
    if (dev.ended && !ended) { ended = true; endAt = onMin(); mark('ending'); }
    buyAll();
    pickCards(review);
    modpal();
  };
  const chapter = () => (Fan.frontier(fan) == null ? FD.CHAPTERS + 1 : FD.stageList()[Math.max(0, FD.stageIndex(Fan.frontier(fan)))].ch);
  const timeline = [];

  while (onSec < hours * 3600 && !ended) {
    // 접속 한 번
    w.wm.wins.fantasy.open = true;
    clock.set(gnow());
    P.manage(fan, gnow(), rng);
    actions();
    check();
    const len = on * 60;
    for (let s = 0; s < len && !ended && onSec < hours * 3600; s += CHECK_SEC) {
      const evs = C.step(w, CHECK_SEC * 1000, t);
      t += CHECK_SEC * 1000; onSec += CHECK_SEC;
      onEvents(evs);
      clock.set(gnow());
      actBins.push(curBin); curBin = {};
      if (actBins.length > 60) actBins.shift();
      const st = dev.stats;
      rateBins.push([st.hand - lastStats.hand, st.auto - lastStats.auto, dev.slots.map(x => x.p).join('+')]);
      lastStats = { hand: st.hand, auto: st.auto };
      if (autoOver == null && rateBins.length >= RATE_WIN) {
        let h = 0, a = 0;
        for (const b of rateBins.slice(-RATE_WIN)) { h += b[0]; a += b[1]; }
        if (a > h) autoOver = onMin();
      }
      const mg = (s + CHECK_SEC) % MANAGE_SEC === 0;
      if (mg) { P.manage(fan, gnow(), rng); actions(); }
      check(mg);
      if (innerEnd == null && Fan.frontier(fan) == null) innerEnd = onMin();
      if (onSec % 1800 === 0) timeline.push({ min: onMin(), broken: Object.keys(mp.broken || {}).length, crashes: mp.crashes, money: Math.round(dev.money), earned: Math.round(dev.stats.earned), inc: +Dev.income(w).toFixed(1), users: Math.round(dev.users), rating: +dev.rating.toFixed(2), stage: dev.stage, nodes: Object.values(dev.nodes).reduce((a, b) => a + b, 0), done: dev.stats.done, ch: chapter(), spd: MP.curValue(mp, 'gameSpeed') || 1, slots: dev.slots.length });
    }
    if (ended || onSec >= hours * 3600) break;
    // 휴식(창을 닫고 꺼 둔다) — 깨어 있는 시간이 끝났으면 밤
    let away = off * MIN;
    if (t + away - awakeStart >= awake * HOUR) { away = Math.max(away, awakeStart + 24 * HOUR - t); awakeStart += 24 * HOUR; }
    t += away;
    Dev.offline(w, away);
  }
  return {
    seed, endMin: endAt, endDay: endAt == null ? null : +((t - day0) / 86400000).toFixed(2), logger: (aha.find(a => a.k === 'logger') || {}).min ?? null,
    autoOver, innerEnd, dead, rateBins, aha, ch: chapter(), actTot, stats: Object.assign({}, dev.stats), timeline, log, nodes: Object.assign({}, dev.nodes), stage: dev.stage, users: Math.round(dev.users), playMin: onMin(),
  };
}

const AHA_KEYS = ['ship', 'logger', 'queue', 'patch', 'multi1', 'multi2', 'multi3', 'spd3', 'repair+cm', 'intern', 'ending'];
// 아하 간격(분): 시각 순으로 정렬한 아하 사이(시작 0 → 첫 아하는 넣지 않는다)
const gapsOf = aha => { const m = aha.map(a => a.min).sort((a, b) => a - b), g = []; for (let i = 1; i < m.length; i++) g.push(+(m[i] - m[i - 1]).toFixed(1)); return g; };
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

module.exports = { runDevBot, gapsOf, median, AHA_KEYS };

if (require.main === module) {
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
  const range = s => { const m = /^(\d+)-(\d+)$/.exec(s); return m ? Array.from({ length: +m[2] - +m[1] + 1 }, (_, k) => +m[1] + k) : s.split(',').map(Number); };
  const seeds = range(arg('seeds') || '1-8'), hours = +(arg('hours') || 12);
  const [on, off] = (arg('session') || '40/20').split('/').map(Number);
  const awake = +(arg('awake') || 16), sliceMs = +(arg('slice') || 2000), verbose = process.argv.includes('--verbose');
  const tune = process.env.TUNE ? JSON.parse(process.env.TUNE) : undefined;
  const h = m => (m == null ? '  -  ' : (Math.floor(m / 60) + ':' + String(Math.round(m % 60)).padStart(2, '0')).padStart(5));
  console.log(`devbot seeds ${seeds.join(',')} · 접속 상한 ${hours}시간 · 접속 ${on}분/휴식 ${off}분 · 깨어 ${awake}시간 · 조각 ${sliceMs}ms`);
  console.log('시드 |  엔딩(날) | 첫자동 | 자동>손 | 장(안쪽 엔딩) | 빈 구간 | 아하 간격 중앙/최대 | ' + AHA_KEYS.join(' '));
  const runs = [];
  for (const seed of seeds) {
    const r = runDevBot({ seed, hours, on, off, awake, sliceMs, tune, verbose });
    runs.push(r);
    const g = gapsOf(r.aha), at = k => { const a = r.aha.find(x => x.k === k); return a ? h(a.min) : '  -  '; };
    console.log(`${String(seed).padStart(4)} | ${h(r.endMin)}(${r.endDay == null ? '-' : r.endDay.toFixed(1)}) | ${h(r.logger)} | ${h(r.autoOver)} | ${String(r.ch).padStart(2)}(${h(r.innerEnd)}) | ${String(Math.round(r.dead.min)).padStart(4)}분 | ${String(median(g)).padStart(5)}/${String(Math.max(...g)).padStart(5)} | ` + AHA_KEYS.map(at).join(' '));
    if (verbose) { for (const l of r.log) console.log('   ' + l); for (const x of r.timeline) console.log('   ' + JSON.stringify(x)); console.log('   nodes ' + JSON.stringify(r.nodes)); }
  }
  const e = runs.map(r => r.endMin).filter(x => x != null);
  console.log(`엔딩 중앙 ${h(median(e))} · 최소 ${h(Math.min(...e))} · 최대 ${h(Math.max(...e))} (${e.length}/${runs.length}) · 첫 자동화 중앙 ${h(median(runs.map(r => r.logger)))} · 자동>손 중앙 ${h(median(runs.map(r => r.autoOver).filter(x => x != null)))}` +
    ` · 아하 간격 중앙 ${median([].concat(...runs.map(r => gapsOf(r.aha))))}분`);
}
