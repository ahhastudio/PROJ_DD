'use strict';
// 개발자 메타 봇: 「자기 트레이너를 쓰는 플레이어」를 가짜 시각으로 돌려 장 하나(방치 용사단)의 걸음을 잰다(v2 설계서 「측정」).
//   node tools/devbot.js [--seeds=1-8] [--hours=12(접속 시간 상한)] [--session=40/20(접속 분/휴식 분)] [--awake=16(하루 깨어 있는 시간)]
//     [--slice=2000(시계 조각 ms)] [--verbose(아하 · 노드 구매 줄)] [--tempo(「새로운 것」 시각 줄)]
//   템포(2026-12-03 템포 설계서): 「새로운 것」(Dev.novOf: 기능 첫 배포 · 배속 단계 · flag 노드 · 첫 사건 · 사용률 단계)과
//     「큰 순간」(사용률 단계 · 배속 ×2 · ×4 · ×8)의 시각을 모아 첫 배포 → 엔딩 사이 최대 공백을 시드마다 한 줄로 찍는다
// 정책(사람이 누를 수 있는 클릭만, 공개 G.Fan.* · G.Dev.* · G.MP.* 호출만):
//   · 접속 중엔 판타지 창을 열어 두고 fanbot 정책(makePlayer.manage)으로 플레이 — 접속 처음과 10분마다
//   · 1분마다 「개발 도구」 확인: 사건은 a · 배포 대기는 「배포」 클릭 · 빈 칸(막힌 칸 포함)에 카드 예상 줄로 가장 이득인 카드
//     (수리 카드 먼저, 그다음 예상 수익 ÷ 개발 시간이 큰 것, 수익이 같으면 빨리 끝나는 것) · 대기열도 같은 순서 ·
//     돈이 되는 대로 가장 싼 살 수 있는 노드부터 산다(사기 = 맵 클릭/패널 버튼). 두드리기 가속 노드는 안 산다(두드리지 않으니 — --buytap이면 산다)
//   · 큰 부품(2026-12-04 설계서 · 「내 PC」 구매 단추): 나왔으면 노드보다 먼저 산다 — 돈이 모자라면 노드를 사지 않고 모은다(사면 지금 카드부터 ×10)
//   · v2: 개발은 시간으로만 — 판타지 행동은 개발에 쓰이지 않는다(봇도 VIP 버튼 같은 「개발용 클릭」을 하지 않는다)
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

// tune: { 'Dev.CFG.offlineH': 1, 'Dev/NODE/us.vault/eff/0/add': 1 } — 조정 실험용 덮어쓰기(점이 든 id는 '/'로 나눈다)
function applyTune(G, tune) {
  for (const [k, v] of Object.entries(tune || {})) {
    const parts = k.split(k.includes('/') ? '/' : '.'), last = parts.pop();
    parts.reduce((o, p) => o[p], G)[last] = v;
  }
}

function runDevBot({ seed = 1, hours = 12, on = 40, off = 20, awake = 16, nightH = 8, sliceMs = 2000, tune, verbose = false, trace = null, hook = null, buyTap = false } = {}) {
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

  let t = day0, onSec = 0, awakeStart = day0, ended = false;
  const aha = [], log = [], nov = [];   // nov: 「새로운 것」(템포 설계서) { k, kind, big, min }
  let innerEnd = null, firstShip = null, firstPatch = null, spd3 = null, endAt = null, offDev = 0;
  const onMin = () => onSec / 60;
  let lastProg = 0, dead = { min: 0, at: 0 };   // 가장 긴 「아무 일도 없는」 구간: 배포 · 수리 · 노드 구매 사이(접속 분)
  const progress = () => { const g = onMin() - lastProg; if (g > dead.min) dead = { min: +g.toFixed(1), at: +lastProg.toFixed(1) }; lastProg = onMin(); };
  const mark = (k, extra) => { aha.push({ k, min: +onMin().toFixed(1), day: +((t - day0) / 86400000).toFixed(2) }); if (verbose) log.push(`[${onMin().toFixed(1)}m] aha ${k}${extra ? ' ' + extra : ''}`); };
  const gnow = () => C.fanNow(w, t);
  const novel = evs => { for (const e of evs || []) { const it = Dev.novOf(w, e); if (it) { nov.push({ k: it.k, kind: it.kind, big: !!it.big, min: +onMin().toFixed(1) }); if (verbose) log.push(`[${onMin().toFixed(1)}m] nov ${it.big ? 'BIG ' : ''}${it.k}`); } } };

  // ── 카드 고르기: 카드 예상 줄(Dev.forecast)로 — 수리 먼저, 그다음 수익 ÷ 개발 시간 ──
  const score = id => {
    const c = Dev.card(w, id);
    if (!c || (c.state !== 'open' && c.state !== 'dev')) return -Infinity;
    const f = Dev.forecast(w, id);
    if (!f || !(f.sec > 0)) return -Infinity;
    if (id === 'payBypass') return 1e9;   // 결제 우회(2026-12-04 설계서): 게시판 맨 앞 첫 요청 — 사람처럼 먼저 누른다(수리도 먼저)
    return (c.fix ? 1e6 : 0) + (f.money + 1e-6) / f.sec;   // 수익 0이면 빨리 끝나는 것
  };
  // review: 정리 때(10분마다) 지금 칸의 점수가 가장 좋은 다른 카드의 절반도 안 되면 바꾼다(진행은 남는다)
  const pickCards = review => {
    Dev.syncSlots(dev);
    dev.slots.forEach((s, i) => {
      const cur = s.p, c = cur != null ? Dev.card(w, cur) : null;
      if (c && c.state === 'dev' && !review) return;
      const keep = c && c.state === 'dev' ? score(cur) : -Infinity;
      if (cur != null) Dev.assign(w, i, null);
      let best = null, bs = -Infinity;
      for (const id in Dev.PROJ) { const v = score(id); if (v > bs) { bs = v; best = id; } }
      if (cur != null && keep > -Infinity && !(bs > keep * 2)) best = cur;
      if (best) Dev.assign(w, i, best);
    });
    const cap = Dev.queueCap(dev);
    if (cap > 0 && dev.queue.length < cap) {
      const cand = Object.keys(Dev.PROJ).filter(id => !dev.queue.includes(id)).map(id => [id, score(id)]).filter(x => x[1] > -Infinity).sort((a, b) => b[1] - a[1]);
      for (const [id] of cand) { if (dev.queue.length >= cap) break; Dev.enqueue(w, id); }
    }
  };
  // 배포 대기 → 「배포」 클릭(자동 배포 노드 전)
  const shipAll = () => { for (const id of [...(dev.ready || [])]) { const r = Dev.ship(w, id, t); if (r.ok) onEvents(r.ev); } };

  // ── 사기: 가장 싼 살 수 있는 노드부터 ──
  // 두드리기 가속 노드(tap.mul · tap.ms만 올리는 노드): 봇은 두드리지 않으니 사지 않는다(사람도 안 두드리면 안 산다). buyTap = 그래도 다 사 보는 시험용
  const TAP_ONLY = n => n.eff.every(e => e.fam === 'tap.mul' || e.fam === 'tap.ms');
  const AHA_NODE = { 'ana.logger': 'logger', 'ana.queue': 'queue', 'ana.deploy': 'deploy', 'ana.intern': 'intern' };
  let repairCm = 0;
  // 큰 부품(2026-12-04 설계서): 살 수 있으면 노드보다 먼저 산다. 나왔는데 돈이 모자라면 노드를 사지 않고 모은다
  const parts = [];
  const buyParts = () => {
    for (let nx = Dev.partNext(w); nx && nx.ok; nx = Dev.partNext(w)) {
      const r = Dev.buyPart(w);
      if (!r.ok) break;
      novel([r.ev]);
      parts.push({ id: nx.id, min: +onMin().toFixed(1) });
      if (verbose) log.push(`[${onMin().toFixed(1)}m] part ${nx.id} $${nx.price}`);
    }
    const nx = Dev.partNext(w);
    return !(nx && nx.open);
  };
  const buyAll = () => {
    if (!buyParts()) return;
    for (let guard = 0; guard < 500; guard++) {
      let best = null, bc = Infinity;
      for (const n of Dev.NODES) { if (!buyTap && TAP_ONLY(n)) continue; const v = Dev.nodeView(w, n.id); if (v.state === 'buyable' && v.cost < bc) { bc = v.cost; best = n.id; } }
      if (!best) return;
      const r = Dev.buy(w, best);
      if (!r.ok) return;
      novel([r.ev]);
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
  // 자동 관리 기능(2026-12-03 설계서): 처음 켠 시각(접속 분) — 봇이 4개를 만들고 켜는지 본다. 봇은 두드리지 않는다(개발 가속 없음)
  const AUTO = Object.values(G.FanAuto.FEAT), autoOn = {};
  const noteAuto = () => { for (const id of AUTO) if (autoOn[id] == null && mp.on.master && mp.on[id] && !MP.isBroken(mp, id)) autoOn[id] = +onMin().toFixed(1); };
  const modpal = () => {
    if (MP.halted(mp, t)) return;
    if (!mp.on.master) MP.toggle(mp, 'master', t, w);
    const tn = tuneOf(), lumpMul = tn ? tn.lumpMul : 1, H = CHECK_SEC * 1.5;
    for (const f of MP.FEATURES) if (f.kind === 'value' && usable(f)) MP.setValue(mp, f.id, f.steps[MP.capOf(mp, f.id)]);
    const feats = MP.FEATURES.filter(usable);
    // 첫 튕김 전에는 게이지를 모른다 — 가진 것을 다 켠다(새 플레이어). 첫 튕김 · 과열 경고 뒤부터 70 아래 규칙
    if (!dev.flags.firstCrash) { for (const f of feats) if (!mp.on[f.id]) MP.toggle(mp, f.id, t, w); noteAuto(); return; }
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
    noteAuto();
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
    novel(evs);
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
  const check = review => {
    if (dev.ev && dev.ev.cur) { const id = dev.ev.cur, r = Dev.choose(w, 'a'); if (r.eff && r.eff.ev) onEvents(r.eff.ev); if (verbose) log.push(`[${onMin().toFixed(1)}m] event ${id}`); }
    if (dev.ended && !ended) { ended = true; endAt = onMin(); mark('ending'); }
    shipAll();
    buyAll();
    pickCards(review);
    modpal();
  };
  const chapter = () => (Fan.frontier(fan) == null ? FD.CHAPTERS + 1 : FD.stageList()[Math.max(0, FD.stageIndex(Fan.frontier(fan)))].ch);
  const timeline = [], incs = [];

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
      const mg = (s + CHECK_SEC) % MANAGE_SEC === 0;
      if (mg) { P.manage(fan, gnow(), rng); actions(); }
      check(mg);
      if (hook) hook(w, onMin(), t, G);   // 관찰만(업적 시험 등) — 상태를 바꾸면 템포가 달라진다
      if (innerEnd == null && Fan.frontier(fan) == null) innerEnd = onMin();
      if (onSec % 600 === 0) incs.push({ min: onMin(), inc: Dev.income(w) });   // 10분마다 초당 수입(뻥튀기 경제 시험)
      if (trace) trace.push({ min: onMin(), earned: dev.stats.earned, inc: Dev.income(w), users: dev.users, base: Dev.basePlayersOf(w), pb: dev.pb, parts: dev.parts, speed: Dev.statsLine(w).dev.speed });
      if (onSec % 1800 === 0) timeline.push({ min: onMin(), pb: dev.pb, base: Dev.basePlayersOf(w), parts: dev.parts, speed: +Dev.statsLine(w).dev.speed.toPrecision(3), broken: Object.keys(mp.broken || {}).length, crashes: mp.crashes, money: Math.round(dev.money), earned: Math.round(dev.stats.earned), inc: +Dev.income(w).toPrecision(4), users: Math.round(dev.users), rating: +dev.rating.toFixed(2), stage: dev.stage, nodes: Object.values(dev.nodes).reduce((a, b) => a + b, 0), done: dev.stats.done, ch: chapter(), spd: MP.curValue(mp, 'gameSpeed') || 1, slots: dev.slots.length });
    }
    if (ended || onSec >= hours * 3600) break;
    // 휴식(창을 닫고 꺼 둔다) — 깨어 있는 시간이 끝났으면 밤
    let away = off * MIN;
    if (t + away - awakeStart >= awake * HOUR) { away = Math.max(away, awakeStart + 24 * HOUR - t); awakeStart += 24 * HOUR; }
    t += away;
    const r = Dev.offline(w, away, t);
    if (hook) hook(w, onMin(), t, G);
    if (r) { novel(r.ev); offDev += r.devSec; if (verbose && r.done.length) log.push(`[${onMin().toFixed(1)}m] offline done ${r.done.join(',')}`); }
  }
  return {
    seed, endMin: endAt, endDay: endAt == null ? null : +((t - day0) / 86400000).toFixed(2), logger: (aha.find(a => a.k === 'logger') || {}).min ?? null,
    innerEnd, dead, aha, nov, autoOn, parts, incs, tempo: tempoOf(Dev, aha, nov, endAt, onMin()), ch: chapter(), offDevH: +(offDev / 3600).toFixed(2), stats: Object.assign({}, dev.stats), timeline, log, nodes: Object.assign({}, dev.nodes), stage: dev.stage, users: Math.round(dev.users), playMin: onMin(),
  };
}

const AHA_KEYS = ['ship', 'logger', 'queue', 'patch', 'multi1', 'deploy', 'multi2', 'multi3', 'spd3', 'repair+cm', 'intern', 'ending'];
// 아하 간격(분): 시각 순으로 정렬한 아하 사이(시작 0 → 첫 아하는 넣지 않는다)
const gapsOf = aha => { const m = aha.map(a => a.min).sort((a, b) => a - b), g = []; for (let i = 1; i < m.length; i++) g.push(+(m[i] - m[i - 1]).toFixed(1)); return g; };
// 템포(설계서 1차): 첫 배포부터 엔딩까지 「새로운 것」 · 「큰 순간」 공백(분). 엔딩이 없으면 접속 끝까지
const tempoOf = (Dev, aha, nov, endMin, playMin) => {
  const from = (aha.find(a => a.k === 'ship') || {}).min ?? 0, to = endMin ?? playMin;
  const novel = Dev.novGaps(nov.map(x => x.min), from, to), big = Dev.novGaps(nov.filter(x => x.big).map(x => x.min), from, to);
  return { from, to, novel, big, n: nov.length, nBig: nov.filter(x => x.big).length };
};
const median = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

module.exports = { runDevBot, gapsOf, median, AHA_KEYS, tempoOf };

if (require.main === module) {
  const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : null; };
  const range = s => { const m = /^(\d+)-(\d+)$/.exec(s); return m ? Array.from({ length: +m[2] - +m[1] + 1 }, (_, k) => +m[1] + k) : s.split(',').map(Number); };
  const seeds = range(arg('seeds') || '1-8'), hours = +(arg('hours') || 12);
  const [on, off] = (arg('session') || '40/20').split('/').map(Number);
  const awake = +(arg('awake') || 16), sliceMs = +(arg('slice') || 2000), verbose = process.argv.includes('--verbose');
  const tune = process.env.TUNE ? JSON.parse(process.env.TUNE) : undefined, buyTap = process.argv.includes('--buytap');
  const h = m => (m == null ? '  -  ' : (Math.floor(m / 60) + ':' + String(Math.round(m % 60)).padStart(2, '0')).padStart(5));
  console.log(`devbot seeds ${seeds.join(',')} · 접속 상한 ${hours}시간 · 접속 ${on}분/휴식 ${off}분 · 깨어 ${awake}시간 · 조각 ${sliceMs}ms`);
  console.log('시드 |  엔딩(날) | 첫자동 | 장(안쪽 엔딩) | 빈 구간 | 오프개발h | 아하 간격 중앙/최대 | ' + AHA_KEYS.join(' '));
  const runs = [], G0 = loadAll();
  for (const seed of seeds) {
    const r = runDevBot({ seed, hours, on, off, awake, sliceMs, tune, verbose, buyTap });
    runs.push(r);
    const g = gapsOf(r.aha), at = k => { const a = r.aha.find(x => x.k === k); return a ? h(a.min) : '  -  '; };
    console.log(`${String(seed).padStart(4)} | ${h(r.endMin)}(${r.endDay == null ? '-' : r.endDay.toFixed(1)}) | ${h(r.logger)} | ${String(r.ch).padStart(2)}(${h(r.innerEnd)}) | ${String(Math.round(r.dead.min)).padStart(4)}분 | ${String(r.offDevH).padStart(6)} | ${String(median(g)).padStart(5)}/${String(Math.max(...g)).padStart(5)} | ` + AHA_KEYS.map(at).join(' '));
    const tp = r.tempo;
    console.log(`     새로운 것 ${tp.n}개 · 최대 공백 ${tp.novel.max}분(${h(tp.novel.at)}부터) | 큰 순간 ${tp.nBig}개 · 최대 공백 ${tp.big.max}분(${h(tp.big.at)}부터)`);
    if (process.argv.includes("--tempo")) console.log("     부품: " + r.parts.map(p => p.id + " " + h(p.min).trim()).join(" · "));
    if (process.argv.includes('--tempo')) console.log('     자동 관리 켬: ' + Object.values(G0.FanAuto.FEAT).map(id => id + ' ' + h(r.autoOn[id]).trim()).join(' · '));
    if (process.argv.includes('--tempo')) console.log('     ' + r.nov.map(x => `${h(x.min).trim()} ${x.big ? '★' : ''}${x.k}`).join(' · '));
    if (verbose) { for (const l of r.log) console.log('   ' + l); for (const x of r.timeline) console.log('   ' + JSON.stringify(x)); console.log('   nodes ' + JSON.stringify(r.nodes)); }
  }
  const e = runs.map(r => r.endMin).filter(x => x != null);
  console.log(`엔딩 중앙 ${h(median(e))} · 최소 ${h(Math.min(...e))} · 최대 ${h(Math.max(...e))} (${e.length}/${runs.length}) · 첫 자동화 중앙 ${h(median(runs.map(r => r.logger)))}` +
    ` · 아하 간격 중앙 ${median([].concat(...runs.map(r => gapsOf(r.aha))))}분 · 최대 ${Math.max(...[].concat(...runs.map(r => gapsOf(r.aha))))}분`);
  console.log(`템포: 새로운 것 최대 공백 중앙 ${median(runs.map(r => r.tempo.novel.max))}분 · 최대 ${Math.max(...runs.map(r => r.tempo.novel.max))}분 | 큰 순간 최대 공백 중앙 ${median(runs.map(r => r.tempo.big.max))}분 · 최대 ${Math.max(...runs.map(r => r.tempo.big.max))}분`);
}
