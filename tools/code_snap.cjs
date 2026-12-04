'use strict';
// 개발 도구 편집기용 「진짜 코드」 조각 만들기: node tools/code_snap.cjs  → src/dev/data_code.js (생성 파일, 커밋한다)
//   방치 용사단(src/fantasy/*.js)의 실제 함수를 잘라 오고, ModPal 기능마다 손으로 쓴 패치(어느 줄 뒤에 무엇을 넣는지)를 붙인다.
//   게임 쪽 코드는 트레이너를 모르는 모양이어야 하므로 이미 들어 있는 트레이너 훅(mods.mul · mods.flag)은 CLEAN으로 지운다(보이는 글만, 게임은 그대로).
//   본편 코드가 바뀌어 기준 줄(anchor)을 못 찾으면 멈춘다 — 그때 이 파일의 anchor를 고치고 다시 돌린다.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

// ── 잘라 올 영역: 함수 시작 줄(포함 글)부터 그 함수 끝(같은 들여쓰기의 `};`)까지. 바로 위 주석 줄은 함께, 최대 max줄 ──
const REGIONS = {
  sim_tick: { file: 'src/fantasy/sim.js', start: 'Fan.tick = (fan, sec, mods', sym: 'Fan.tick', max: 64 },
  supply_farm: { file: 'src/fantasy/supply.js', start: 'Fan.payFarm = (fan, id, mods', sym: 'Fan.payFarm', max: 40, pre: 'Fan.FARM = {' },
  supply_pending: { file: 'src/fantasy/supply.js', start: 'Fan.supplyPending = (fan, now', sym: 'Fan.supplyPending', max: 44, pre: 'const KEYS = [' },
  camp_clear: { file: 'src/fantasy/campaign.js', start: 'Fan.clearStage = (fan, id, now)', sym: 'Fan.clearStage', max: 40 },
  battle_create: { file: 'src/fantasy/battle.js', start: 'FB.create = (allies, foes, seed', sym: 'FB.create', max: 30, pre: 'const enemyMul = ' },
  battle_dmg: { file: 'src/fantasy/battle.js', start: 'FB.applyDmg = (bt, src, dst, d', sym: 'FB.applyDmg', max: 44 },
  battle_tick: { file: 'src/fantasy/battle.js', start: 'const tick = bt => {', sym: 'tick', max: 40 },
  recruit_roll: { file: 'src/fantasy/recruit.js', start: 'const rollOne = (fan, rng, mods)', sym: 'rollOne', max: 44, pre: 'Fan.RATES = ' },
};
// 보이는 글에서 트레이너 훅 지우기(파일마다 [찾기, 바꾸기]. 바꾸기가 null이면 그 줄을 뺀다)
const CLEAN = [
  [/\s*\*\s*mods\.mul\('\w+'\)/g, ''],
  [/\(dst\.side === 'a' && bt\.mods\.flag\('godMode'\)\) \|\| /, ''],
  [/^\s*if \(bt\.mods\.flag\('ultInstant'\)\).*$/, null],
  [/mods\.flag\('ssr100'\) \? R\.r \+ R\.sr \+ rng\.next\(\) \* R\.ssr : rng\.next\(\)/, 'rng.next()'],
  [/if \(!mods\.flag\('idleUncap'\)\) (sec = Math\.min)/, '$1'],
  [/const enemyMul = mods => \{ const m = mods\.mul\('enemyHp'\); return m > 0 \? m : 0\.01; \};/, 'const enemyMul = mods => 1;   // 적 체력 배율(밸런스 조정용 손잡이)'],
  [/const m = mods\.mul\('idle'\), /, 'const m = 1, '],
];

// ── 손으로 쓴 패치: 영역 · 기준 줄(포함 글, 지운 뒤 글 기준) · del(기준 줄부터 지울 줄 수) · before(기준 줄 앞에 넣기) · add(넣을 줄) ──
//   {v} = 그 단계 값(×1.5 등), {lv} = 단계. 넣는 줄의 들여쓰기는 기준 줄을 따른다(add 줄 앞 공백은 그 위에 더한다)
const MP = 'G.__mp';
const PATCHES = {
  gameSpeed: { x: 'sim_tick', at: "if (fan.stats.stopped || !(sec > 0)) return events;", add: [
    '// [ModPal] gameSpeed Lv{lv} — 틱 길이를 ×{v}: 전투 · 보급 · 보상이 함께 빨라진다',
    `const mp = ${MP};`,
    "if (mp && mp.on('gameSpeed')) sec *= mp.mul('gameSpeed');   // ×{v}",
  ] },
  battleSpeed: { x: 'sim_tick', at: 'G.FB.step(bt, sec, mods);', del: 1, add: [
    '// [ModPal] battleSpeed ×{v} — 전투만 빨리 감기(보상 기준 시간은 그대로)',
    `const bs = ${MP} && ${MP}.on('battleSpeed') ? ${MP}.mul('battleSpeed') : 1;`,
    'G.FB.step(bt, sec * bs, mods);',
  ] },
  autoClaim: { x: 'sim_tick', at: 'if (now != null) Fan.rollDay(fan, now);', add: [
    '// [ModPal] autoClaim — 보급함 · 출석 · 우편을 대신 받는다(5초마다 한 번)',
    `const am = ${MP};`,
    "if (am && am.on('autoClaim') && now - (am.last.claim || 0) > 5000) {",
    '  am.last.claim = now;',
    '  Fan.claimSupply(fan, now, mods);',
    '  if (Fan.checkinClaim) Fan.checkinClaim(fan, now);',
    '  if (Fan.mailClaimAll) Fan.mailClaimAll(fan);',
    "  am.log('autoClaim', fan.cur.gold);",
    '}',
  ] },
  gold: { x: 'supply_farm', at: 'const raw = { gold: r.gold, xp: r.xp', add: [
    '// [ModPal] gold ×{v} — 반복 클리어 골드에 배율',
    `if (${MP} && ${MP}.on('gold')) raw.gold *= ${MP}.mul('gold');`,
  ] },
  xp: { x: 'camp_clear', at: "for (const k in rewards) if (k !== 'gear') fan.cur[k] += rewards[k];", before: true, add: [
    '// [ModPal] xp ×{v} — 첫 클리어 경험치 부풀리기',
    `if (${MP} && ${MP}.on('xp') && rewards.xp) rewards.xp = Math.round(rewards.xp * ${MP}.mul('xp'));`,
  ] },
  idleUncap: { x: 'supply_pending', at: 'sec = Math.min(sec, CAP + Fan.vipPerks(fan, mods).supplyH * 3600);', del: 1, add: [
    '// [ModPal] idleUncap — 보급함 12시간 상한을 푼다',
    `const uncap = ${MP} && ${MP}.on('idleUncap');`,
    'if (!uncap) sec = Math.min(sec, CAP + Fan.vipPerks(fan, mods).supplyH * 3600);',
  ] },
  enemyHp: { x: 'battle_create', at: 'const m = enemyMul(mods);', del: 1, add: [
    '// [ModPal] enemyHp ×{v} — 적 체력 배율을 덮어쓴다',
    `const m = ${MP} && ${MP}.on('enemyHp') ? ${MP}.mul('enemyHp') : enemyMul(mods);`,
  ] },
  godMode: { x: 'battle_dmg', at: "const floor = has(dst, 'undying') ? 1 : 0;", del: 1, add: [
    '// [ModPal] godMode — 아군은 체력 1 밑으로 떨어지지 않는다',
    `const god = dst.side === 'a' && ${MP} && ${MP}.on('godMode');`,
    "const floor = god || has(dst, 'undying') ? 1 : 0;",
  ] },
  ultInstant: { x: 'battle_tick', at: 'rescale(bt);', add: [
    '// [ModPal] ultInstant — 매 틱 아군 기력을 가득 채운다',
    `if (${MP} && ${MP}.on('ultInstant')) {`,
    '  for (const u of bt.allies) if (u.alive) u.energy = K.E_MAX;',
    '}',
  ] },
  ssr100: { x: 'recruit_roll', at: 'let x = rng.next();', add: [
    '// [ModPal] ssr100 — 뽑기 난수를 SSR 구간으로 민다(풀 · 관심 명단은 그대로)',
    `if (${MP} && ${MP}.on('ssr100')) x = R.r + R.sr + x * R.ssr;`,
  ] },
};

// ── 잘라 오기 ──
const indentOf = s => s.match(/^\s*/)[0];
const cleanLines = lines => {
  const out = [];
  for (const [i, raw] of lines.entries()) {
    let s = raw, drop = false;
    for (const [re, to] of CLEAN) {
      if (!re.test(s)) { re.lastIndex = 0; continue; }
      re.lastIndex = 0;
      if (to === null) { drop = true; break; }
      s = s.replace(re, to);
    }
    if (!drop) out.push({ n: i + 1, s });
  }
  return out;
};
const cut = (key, R) => {
  const src = fs.readFileSync(path.join(ROOT, R.file), 'utf8').split('\n');
  const all = cleanLines(src);
  let a = all.findIndex(l => l.s.includes(R.start));
  if (a < 0) throw new Error(`${key}: 시작 줄을 못 찾음 — ${R.file}: ${R.start}`);
  const ind = indentOf(all[a].s);
  let b = a + 1;
  while (b < all.length && !(indentOf(all[b].s) === ind && /^\s*\};?\s*$/.test(all[b].s))) b++;
  let s0 = a;
  if (R.pre) { const p = all.findIndex(l => l.s.includes(R.pre)); if (p < 0 || p > a) throw new Error(`${key}: pre 줄을 못 찾음 — ${R.pre}`); s0 = p; }
  while (s0 > 0 && /^\s*\/\//.test(all[s0 - 1].s)) s0--;
  const end = Math.min(b, s0 + R.max - 1);
  const rows = all.slice(s0, end + 1);
  return { path: R.file, sym: R.sym, n0: rows[0].n, nums: rows.map(r => r.n), lines: rows.map(r => r.s.replace(/\s+$/, '')) };
};

const files = {};
for (const k in REGIONS) files[k] = cut(k, REGIONS[k]);
const patches = {};
for (const id in PATCHES) {
  const P = PATCHES[id], F = files[P.x];
  if (!F) throw new Error(id + ': 영역 없음 ' + P.x);
  const i = F.lines.findIndex(s => s.includes(P.at));
  if (i < 0) throw new Error(`${id}: 기준 줄을 못 찾음 — ${F.path}: ${P.at}`);
  const ind = indentOf(F.lines[i]);
  patches[id] = { x: P.x, at: i, del: P.del || 0, before: !!P.before, add: P.add.map(s => ind + s) };
}
// 숫자 줄번호는 실제 파일 그대로(지운 줄이 있으면 건너뛴다) — nums가 n0부터 이어지면 nums는 뺀다(작게)
for (const k in files) { const F = files[k]; if (F.nums.every((n, i) => n === F.n0 + i)) delete F.nums; }

const out = `'use strict';
// 생성 파일 — 손으로 고치지 마세요. 다시 만들기: node tools/code_snap.cjs
//   방치 용사단 실제 소스(src/fantasy/*.js)에서 잘라 온 함수 조각 + ModPal 기능별 패치(편집기 「코딩 중」 연출, G.DevCode가 읽는다).
//   게임 쪽 글에 이미 있던 트레이너 훅은 보이는 글에서만 지웠다(tools/code_snap.cjs CLEAN). 게임 계산과는 상관없다.
G.DevCodeData = ${JSON.stringify({ files, patches }, null, 1)};
`;
fs.writeFileSync(path.join(ROOT, 'src/dev/data_code.js'), out);
console.log('src/dev/data_code.js:', Object.keys(files).length, 'excerpts,', Object.keys(patches).length, 'patches,', out.length, 'bytes');
