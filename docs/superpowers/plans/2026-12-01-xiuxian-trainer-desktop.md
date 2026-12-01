# 수선 창 · 트레이너 · 바탕화면 (1단계) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 브라우저에서 바로 열리는 가짜 PC 바탕화면 위에, 정통 수선 방치형 게임 창과 그 수치를 조작하는 트레이너 창이 돌아가게 만든다.

**Architecture:** 빌드 없는 바닐라 JS 클래식 스크립트, 전역 이름공간 `G`. 게임 규칙(시뮬레이션 · 트레이너 · 저장 · 창 상태)은 DOM 없는 순수 모듈로 두고 Node(`node --test`)에서 `vm`으로 불러 시험한다. 화면 모듈(`*/view.js`, `desktop/*.js`)만 DOM을 만진다. 수치 데이터는 `docs/lore/01~03` 의 [기준값]에서 그대로 옮긴다.

**Tech Stack:** HTML/CSS/바닐라 JS(ES2020, 클래식 `<script>`), Node 20+ 내장 `node:test`·`node:assert`·`node:vm`. 외부 라이브러리 없음.

**Spec:** `docs/superpowers/specs/2026-12-01-trainer-idle-design.md` (+ `docs/lore/01_realms.md` · `02_roots_techniques.md` · `03_pills_artifacts_market.md`)

## Global Constraints

- 범위: 바탕화면 + 수선 창 + 트레이너만. **회귀 · 패치 리셋 · 영구 보너스 · 던전 · 디펜스 · 핫픽스 · 엔딩 · Electron · 오프라인 보상 · NPC 관계 · 문파 · 법보 제작(炼器)은 만들지 않는다.**
- `index.html`을 파일로 바로 열어도 돈다(`file://`): ES 모듈 · fetch · 빌드 금지, 클래식 스크립트만.
- 외부 라이브러리 금지. 글꼴만 웹폰트 허용.
- 경지: 炼气(1~9층 + 대원만) → 筑基 → 金丹 → 元婴 → 化神 → 炼虚 → 合体 → 大乘 → 渡劫 → 飞升(끝). 筑基부터 초기 · 중기 · 후기 · 대원만. `结丹`을 경지 이름으로 쓰지 않는다. 炼气 13층 금지.
- 천겁(그 경지로 **들어갈 때**): 金丹 · 元婴 = 三九(27도), 化神 · 炼虚 · 合体 · 大乘 · 渡劫 = 六九(54도), 飞升(渡劫→飞升) = 九九(81도). 심마는 元婴 돌파부터.
- 표현은 장르 일반 용어. `docs/lore/*` "피할 용어" 목록의 고유명사(古宝 · 通天灵宝 · 玄天之宝 · 降尘丹 · 掌天瓶 · 乱星海 · 血色禁地 · 结晶 · 具灵 등)를 문자열에 쓰지 않는다.
- 트레이너 이름은 패러디 「风铃夜影修改器」. 「风灵月影」 그대로 금지. "중국인 = 치트"로 읽히는 문구 금지.
- 트레이너 기능은 MP로 **한 번 사면 영구**. 켜 둔 동안 탐지 위험이 오른다. 가득 차면 트레이너가 잠시 강제로 꺼진다(이번 단계에 리셋 없음).
- 수명(寿元)은 표시만. 0이 돼도 죽지 않는다. `身死道消`(사망) 결과는 이번 단계에 넣지 않는다.
- 언어: 간체 중국어(기본) · 한국어 · 영어. 화면 문자열은 전부 `G.t(key)`를 거친다.
- 그림: 수묵풍 AI 생성(사용자가 Codex로 만든다). 그림 파일이 없으면 자리표시 그림으로 돈다.
- 저장: `localStorage` 키 `tidle.save.v1`.

## Review Focus

1. **탭이 숨겨지거나 PC가 잠들었다 깨어날 때(큰 dt)** — 시뮬레이션이 NaN · 음수 · 한 번에 여러 대경지 건너뛰기 없이 따라잡아야 하고, 따라잡기는 실시간 10분으로 상한. → Task 7 `clock catch-up` 시험.
2. **깨진 · 옛 · 남의 저장 데이터** — 시작이 막히지 않고 새 게임으로 시작, 원본은 `tidle.save.v1.bak`에 보관. → Task 7 `load corrupt` 시험.
3. **트레이너 수치 칸에 이상한 값**(`abc`, 음수, `1e9`, 빈칸) — `[1, cap]`으로 잘린다. 수치 칸에 글자를 치는 동안 단축키가 기능을 켜고 끄지 않는다. → Task 6 `setValue clamp` 시험, Task 10 수동 확인.
4. **「灵根修改」를 켠 채 저장 → 다시 열기 → 끄기** — 원래 영근으로 정확히 돌아온다(치트가 원본 영근 값을 덮어쓰지 않는다). → Task 6 `roots override` 시험.
5. **큰 수 표기** — 1e4 이상은 zh `万/亿`, ko `만/억`, en `K/M/B` 로 읽히고, 1e16 이상에서도 깨지지 않는다. → Task 1 `fmt` 시험.

---

## 파일 구조

```
index.html                     바탕화면 페이지 (스크립트 순서대로 로드)
css/desktop.css  css/xiuxian.css  css/trainer.css
assets/img/                    수묵 그림 (없으면 자리표시)
src/core/ns.js                 G, G.rng(seed), G.fmt, G.clamp
src/core/i18n.js               G.t, G.setLang
src/lang/zh.js ko.js en.js     문자열 표 (G.LANG.zh = {...})
src/core/clock.js              고정 틱 루프 · 따라잡기
src/core/save.js               저장 · 불러오기 · 이전
src/xiuxian/data_realms.js     경지 표 (lore 01)
src/xiuxian/data_roots.js      영근 (lore 02 §1)
src/xiuxian/data_techniques.js 공법 (lore 02 §2)
src/xiuxian/data_items.js      단약 · 영초 · 요핵 · 법기/법보 · 방시 가격 (lore 03)
src/xiuxian/data_events.js     기연 30개 (lore 03 §4)
src/xiuxian/sim.js             수련 · 소경지 · 시간 · 수명
src/xiuxian/breakthrough.js    대경지 돌파 · 실패 단계 · 심마 · 천겁
src/xiuxian/activity.js        좌선/역련/연단 배분 · 역련 산출 · 연단 · 단약 복용
src/xiuxian/market.js          방시 사고팔기 · 법보 장착 · 온양
src/xiuxian/view.js            수선 창 화면 · 연출
src/trainer/features.js        기능 정의
src/trainer/trainer.js         구매 · 켜기/끄기 · 수치 · 위험 · 강제 차단 · G.Mods
src/trainer/view.js            트레이너 창 · 단축키
src/desktop/wm.js              창 상태 모델(순수) + DOM 창
src/desktop/desktop.js         아이콘 · 작업 표시줄 · MP 표시
src/main.js                    시작 · 저장 주기 · 틱 연결
test/load.js                   vm 로더
test/*.test.js
tools/bot.js                   밸런스 봇
docs/art_list.md               그림 목록 · Codex 프롬프트 (작성됨)
src/core/assets.js             그림 불러오기 · 없으면 null
```

---

### Task 1: 뼈대 · 시험 로더 · 공용 유틸

**Files:**
- Create: `index.html`, `src/core/ns.js`, `test/load.js`, `test/core.test.js`, `package.json`, `.gitignore`

**Interfaces:**
- Produces: `G.rng(seed:number) -> {next():number in [0,1), int(lo,hi), pick(arr), weighted(arr, wfn)}`; `G.fmt(n:number, lang?:string) -> string`; `G.clamp(v, lo, hi) -> number`; `test/load.js` 의 `load(files:string[]) -> G` (vm 컨텍스트에 `G={}`, `console` 넣고 파일을 순서대로 실행해 G를 돌려준다).

- [ ] **Step 1: 저장소 준비** — `git init`, `.gitignore`(`node_modules`, `*.bak`), `package.json` = `{"private":true,"scripts":{"test":"node --test test/"}}`.
- [ ] **Step 2: 실패하는 시험 작성** `test/core.test.js`

```js
const { load } = require('./load');
const G = load(['src/core/ns.js']);
test('rng is deterministic', () => {
  const a = G.rng(42), b = G.rng(42);
  assert.deepEqual([a.next(), a.next()], [b.next(), b.next()]);
});
test('fmt units', () => {
  assert.equal(G.fmt(9999, 'zh'), '9999');
  assert.equal(G.fmt(12345, 'zh'), '1.23万');
  assert.equal(G.fmt(1.5e8, 'zh'), '1.50亿');
  assert.equal(G.fmt(12345, 'ko'), '1.23만');
  assert.equal(G.fmt(12345, 'en'), '12.3K');
  assert.ok(!/NaN|undefined/.test(G.fmt(3e17, 'zh')));   // 1e16 이상: 万亿 · 亿亿 또는 지수 표기
});
test('clamp', () => { assert.equal(G.clamp(5, 1, 3), 3); assert.equal(G.clamp(NaN, 1, 3), 1); });
```
- [ ] **Step 3:** `npm test` → FAIL (`ns.js` 없음).
- [ ] **Step 4: 구현** `src/core/ns.js` — `var G = globalThis.G || (globalThis.G = {});` 시드 난수는 mulberry32. `clamp`는 NaN이면 lo.
- [ ] **Step 5:** `index.html` — `<div id="desktop">`와 Global Constraints의 스크립트 순서(파일 구조 순)로 `<script src>` 나열, `lang` 기본 `zh-CN`.
- [ ] **Step 6:** `npm test` → PASS. 커밋 `chore: scaffold, vm test loader, core utils`.

---

### Task 2: 수선 데이터 · 다국어

**Files:**
- Create: `src/core/i18n.js`, `src/lang/zh.js`, `src/lang/ko.js`, `src/lang/en.js`, `src/xiuxian/data_realms.js`, `data_roots.js`, `data_techniques.js`, `data_items.js`, `data_events.js`, `test/data.test.js`

**Interfaces:**
- Produces:
  - `G.t(key:string, vars?:object) -> string` (없는 키는 키 자체를 돌려주고 `console.warn` 한 번), `G.setLang('zh'|'ko'|'en')`, `G.lang`.
  - `G.D.REALMS: Array<{id, nameKey, minors:string[], life:number, power:number, baseBreak:number, trib:0|27|54|81, demon:boolean, need:number[]}>` — `need[i]` = 소경지 i를 채우는 데 드는 수위.
  - `G.D.STAGES: Array<{realm:number, minor:number}>` — 모든 소경지를 일렬로 편 표(전역 단계 번호 g).
  - `G.D.ROOTS`, `G.D.TECHS`, `G.D.PILLS`, `G.D.HERBS`, `G.D.CORES`, `G.D.ARTIFACTS`, `G.D.PRICES`, `G.D.EVENTS` (모양은 아래 값 표 그대로).

**값 (spec · lore에서 고정):**

| 경지 id | zh / ko / en | 소경지 | 수명 | power | baseBreak | trib | demon |
|---|---|---|---|---|---|---|---|
| 0 炼气 | 炼气 / 연기 / Qi Refining | 一~九层 + 大圆满 (10) | 120 | 1 | 0.95(층) | 0 | × |
| 1 筑基 | 筑基 / 축기 / Foundation | 初/中/后/大圆满 | 200 | 10 | 0.20 | 0 | × |
| 2 金丹 | 金丹 / 금단 / Golden Core | 〃 | 500 | 1e2 | 0.15 | 27 | × |
| 3 元婴 | 元婴 / 원영 / Nascent Soul | 〃 | 1000 | 1e3 | 0.10 | 27 | ○ |
| 4 化神 | 化神 / 화신 / Soul Transformation | 〃 | 2000 | 1e4 | 0.05 | 54 | ○ |
| 5 炼虚 | 炼虚 / 연허 / Void Refining | 〃 | 5000 | 1e5 | 0.05 | 54 | ○ |
| 6 合体 | 合体 / 합체 / Body Integration | 〃 | 10000 | 1e6 | 0.04 | 54 | ○ |
| 7 大乘 | 大乘 / 대승 / Mahayana | 〃 | 30000 | 1e7 | 0.03 | 54 | ○ |
| 8 渡劫 | 渡劫 / 도겁 / Tribulation | 〃 | 30000 | 1e8 | 0.03 | 54 | ○ |
| 9 飞升 | 飞升 / 비승 / Ascension | — (끝) | ∞ | — | 0.03 | 81 | ○ |

- `baseBreak` · `trib` · `demon`은 모두 그 경지로 **들어갈 때** 값(筑基 행이면 炼气→筑基). 炼气 층 사이는 0.95.
- id 규칙(시험이 쓴다): 공법 `basic`(무품 기초 토납법) · `${yellow|mystic|earth|heaven}_${low|mid|high}_${metal|wood|water|fire|earth|none}` (예 `yellow_low_metal`), 단약 `zhujidan` · `ningyuandan` · `huayingdan` · `huashendan` · `juqi` · `peiyuan` · `jiedu` · `yanshou`, 법기/법보 `faqi_low|mid|high|top` · `fabao_low|…` · `lingbao_low|…`.
- `need`: 첫 칸 100 수위, 소경지마다 ×1.6, 대경지가 바뀌면 그 위에 ×4 (봇으로 조정 — Task 11). 지수 성장 원칙(spec §9).
- 영근 (lore 02 §1.2): 오행 `metal wood water fire earth` 값 0~100, **값 ≥ 30인 속성 수 n**으로 등급: n=1 天灵根 ×3.0, 2 双 ×2.0(상생 쌍 ×2.2, 상극 쌍 ×1.8), 3 三 ×1.0, 4 四 ×0.5, 5 五(伪灵根) ×0.25. 변이(雷 · 冰 · 风) 플래그가 있으면 ×2.75. 대경지 돌파 보정: 天 +0.10, 双 +0.05, 三 0, 四 −0.05, 五 −0.10. 시작 무작위 가중치: 五 40% · 四 30% · 三 20% · 双 8% · 天 1.5% · 변이 0.5%.
- 공법 (lore 02 §2): 등급 순위 r = 0(无品 기초 토납법) · 1~12(黄下 … 天上). 속도 배율 `0.7`(r=0), 그 밖 `1 + 0.25·r`. 상한 경지: r0 → 炼气 후기(7층), 黄 → 筑基 대원만, 玄 → 金丹 대원만, 地 → 元婴 대원만, 天 → 无. 궁합: 같은 속성 ×1.0~1.3(그 속성 영근 값/100 비례), 상생 ×0.8, 영근에 없음 ×0.3, 상극 ×0.1, 무속성 ×0.7. 방시 판매는 黄阶만, 玄阶 이상은 기연 · 경매 보상. 최소 12개(속성별 黄 2 + 무속성 r0 1 + 玄 · 地 · 天 기연용 몇 개). 이름은 일반 표현으로 새로 짓는다.
- 단약 (lore 03 §1): `{id, tier(阶 1~9), kind:'xiuwei'|'break'|'heal'|'detox'|'life', effect, toxin}` + 품질 下/中/上/极品(丹毒 +3/+2/+1/0). 돌파단: 筑基丹(炼气→筑基 +0.30), 凝元丹(→金丹 +0.20), 化婴丹(→元婴 +0.15), 化神丹 패턴 「结/凝/化 + 金/婴/神 + 丹」. 수위단: 聚气丹, 培元丹 등. 解毒丹, 延寿丹(표시용 수명 +).
- 법기/법보 (lore 03 §3): 단계 法器(炼气~筑基) → 法宝(金丹~元婴) → 灵宝(元婴 후기~化神) → 仙器(비매) → 神器(연출). 품질 下/中/上/极品. 동시 장착 수: 炼气 1 · 筑基 2 · 金丹 3+본명1 · 元婴 이상 5+본명1. 筑基가 法宝를 끼면 위력 50%.
- 방시 가격 (lore 03 §5.2, 하품영석): 표 그대로 옮긴다 — 筑基丹 5,000, 聚气丹 1병 30~80(기준 50), 下品法器 50~200(기준 120) …
- 영석 환율 下:中:上 = 1:100:10000. 내부에는 하품영석 하나의 정수로 들고, 표시만 등급으로 나눈다.
- 기연 30개: lore 03 §4 목록을 `{id, weight, minRealm, textKey, effect:{stones?, herbs?, xiuwei?, tech?, pill?, injury?}}`로.
- 문자열: 위 모든 이름과 화면 문구의 zh/ko/en. 한국어 독음은 lore 표 그대로.

- [ ] **Step 1: 실패하는 시험** `test/data.test.js`

```js
const G = load(['src/core/ns.js','src/core/i18n.js','src/lang/zh.js','src/lang/ko.js','src/lang/en.js',
  'src/xiuxian/data_realms.js','src/xiuxian/data_roots.js','src/xiuxian/data_techniques.js',
  'src/xiuxian/data_items.js','src/xiuxian/data_events.js']);
test('realm ladder', () => {
  assert.deepEqual(G.D.REALMS.map(r => r.id), ['lianqi','zhuji','jindan','yuanying','huashen','lianxu','heti','dacheng','dujie','feisheng']);
  assert.equal(G.D.REALMS[0].minors.length, 10);
  assert.ok(G.D.REALMS.slice(1, 9).every(r => r.minors.length === 4));
  assert.deepEqual(G.D.REALMS.map(r => r.trib), [0,0,27,27,54,54,54,54,54,81]);
  assert.equal(G.D.REALMS[2].life, 500);
});
test('every realm need is increasing', () => {
  const all = G.D.STAGES.map(s => G.D.REALMS[s.realm].need[s.minor]).filter(Boolean);
  for (let i = 1; i < all.length; i++) assert.ok(all[i] > all[i-1]);
});
test('banned terms absent in all languages', () => {
  const blob = JSON.stringify([G.LANG, G.D]);
  for (const w of ['结丹期','古宝','通天灵宝','玄天之宝','降尘丹','掌天瓶','乱星海','血色禁地','风灵月影','十三层'])
    assert.ok(!blob.includes(w), w);
});
test('every key used by data exists in zh, ko, en', () => {
  for (const k of G.D.allTextKeys()) for (const l of ['zh','ko','en']) assert.ok(G.LANG[l][k], `${l}:${k}`);
});
test('t falls back to key', () => { G.setLang('ko'); assert.equal(G.t('no.such.key'), 'no.such.key'); });
```
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: 구현** — 데이터 파일은 위 값 표를 그대로. `G.D.allTextKeys()`는 데이터가 쓰는 모든 `nameKey/textKey`를 모은다.
- [ ] **Step 4:** `npm test` → PASS. 커밋 `feat: xiuxian lore data tables and i18n (zh/ko/en)`.

---

### Task 3: 수련 시뮬레이션 (수위 · 소경지 · 시간 · 수명)

**Files:**
- Create: `src/xiuxian/sim.js`, `test/sim.test.js`

**Interfaces:**
- Consumes: Task 2의 `G.D.*`, Task 1의 `G.rng`.
- Produces:
  - `G.Xiu.newState(seed:number) -> State` — `{seed, day:0, realm:0, minor:0, xiuwei:0, roots:{metal,wood,water,fire,earth,variant:null|'thunder'|'ice'|'wind'}, tech:'basic', stones:30, herbs:{}, cores:{}, pills:{}, artifacts:[], equipped:[], natal:null, toxin:0, tolerance:{}, injury:0, alloc:{meditate:1, train:0, alchemy:0}, bottleneck:false, ascended:false, log:[], mpEarned:0}`
  - `G.Xiu.rootGrade(roots) -> {n, gradeKey, mul, breakBonus}` (n = 값 ≥ 30인 속성 수)
  - `G.Xiu.rate(state, mods) -> number` 하루 수위 = `1 × rootMul × techMul × affinity × vein(1.0) × (1 + Σbonus) × mods.mul('xiuwei')` × `alloc.meditate` × 부상 · 丹毒 페널티.
  - `G.Xiu.tick(state, days:number, mods) -> Event[]` — 시간 진행, 소경지 자동 상승(炼气 층 사이는 0.95 판정, 실패 시 수위 −20%), 대원만에서 수위가 차면 `bottleneck=true`로 멈춤, 공법 상한이면 멈추고 `tech_cap` 이벤트. 소경지가 오를 때 `mpEarned += round(5·(g+1)^1.5)` (g = 전역 단계 번호). 이벤트 `{type:'minor'|'bottleneck'|'tech_cap'|..., ...}`를 `state.log`에도 남긴다(최근 200개).
  - `G.Xiu.age(state) -> years` (16세 시작 + day/365), `G.Xiu.lifeLeft(state)`.
  - `mods` 인자 모양: `{mul(key):number, flag(key):boolean}` — 트레이너 없을 때 `G.Xiu.NO_MODS` (`mul→1`, `flag→false`).
- 시간: 실시간 1초 = 게임 1일 (`clock`이 days를 넘긴다).

- [ ] **Step 1: 실패하는 시험** `test/sim.test.js`

```js
test('roots grade from values', () => {
  assert.equal(G.Xiu.rootGrade({metal:80,wood:0,water:0,fire:0,earth:0}).n, 1);
  assert.equal(G.Xiu.rootGrade({metal:40,wood:40,water:40,fire:40,earth:40}).mul, 0.25);
});
test('same seed, same start roots', () => {
  assert.deepEqual(G.Xiu.newState(7).roots, G.Xiu.newState(7).roots);
});
test('cultivating raises minor stages and earns MP', () => {
  const s = G.Xiu.newState(1); s.roots = {metal:90,wood:0,water:0,fire:0,earth:0,variant:null};
  G.Xiu.tick(s, 2000, G.Xiu.NO_MODS);
  assert.ok(s.minor > 0 && s.mpEarned > 0);
});
test('stops at bottleneck at 炼气大圆满', () => {
  const s = G.Xiu.newState(1); s.tech = 'yellow_low_metal'; s.roots.metal = 100;
  G.Xiu.tick(s, 1e6, G.Xiu.NO_MODS);
  assert.equal(s.realm, 0); assert.equal(s.minor, 9); assert.equal(s.bottleneck, true);
});
test('basic technique caps at 炼气 7층', () => {
  const s = G.Xiu.newState(1); s.roots.metal = 100;
  const ev = G.Xiu.tick(s, 1e6, G.Xiu.NO_MODS);
  assert.ok(s.minor <= 6); assert.ok(ev.some(e => e.type === 'tech_cap'));
});
test('trainer multiplier speeds cultivation', () => {
  const a = G.Xiu.newState(3), b = G.Xiu.newState(3);
  G.Xiu.tick(a, 100, G.Xiu.NO_MODS);
  G.Xiu.tick(b, 100, { mul: k => k === 'xiuwei' ? 5 : 1, flag: () => false });
  assert.ok(b.xiuwei + b.minor * 1e6 > a.xiuwei + a.minor * 1e6);
});
test('lifespan reaching zero does not kill', () => {
  const s = G.Xiu.newState(1); G.Xiu.tick(s, 365 * 500, G.Xiu.NO_MODS);
  assert.ok(G.Xiu.lifeLeft(s) <= 0); assert.equal(s.dead, undefined);
});
```
- [ ] **Step 2:** FAIL 확인.
- [ ] **Step 3: 구현** `src/xiuxian/sim.js` — 큰 days는 내부에서 하루 단위가 아니라 "다음 소경지까지 남은 수위 / rate" 만큼씩 건너뛰어 계산한다(1e6일도 즉시).
- [ ] **Step 4:** PASS. 커밋 `feat: xiuxian cultivation sim (stages, bottleneck, tech cap, lifespan)`.

---

### Task 4: 대경지 돌파 · 실패 단계 · 심마 · 천겁

**Files:**
- Create: `src/xiuxian/breakthrough.js`, `test/breakthrough.test.js`

**Interfaces:**
- Consumes: Task 3 `State`, `mods`.
- Produces:
  - `G.Xiu.breakChance(state, mods, opts:{pills:string[], demonsMissed:number}) -> number` = `REALMS[next].baseBreak + rootGrade.breakBonus + Σ돌파단(돌파당 최대 2개, 그 경지용만) − 丹毒페널티(≥60이면 −0.10) − 0.10·demonsMissed`, `[0.01, 0.95]`로 자름. `mods.flag('break100')`이면 1.
  - `G.Xiu.startBreak(state, mods, pills:string[]) -> Attempt` — `{target, chance, demons:number(元婴+이면 3~5, 아니면 0), bolts:number(REALMS[target].trib), phase:'demon'|'trib'|'done'}`. 돌파단을 소모한다(`flag('pillsInfinite')`면 안 씀).
  - `G.Xiu.resolveBreak(state, attempt, mods, rng, demonsMissed:number) -> {ok:boolean, failKey?:string, boltsSurvived:number}` — 먼저 돌파 판정, 성공하고 bolts>0이면 천겁: 천겁 성공률 `pT = clamp(0.5 + 0.1·log10(호체력/REALMS[target].power), 0.05, 0.95)`(호체력 = 경지 power × 장착 법보 보정), `flag('trib100')`이면 1. 벼락마다 `pT^(1/bolts)`로 하나씩 굴려 `boltsSurvived`를 센다(연출용).
  - 실패 단계 (lore 01, 사망 제외): 굴림으로 `fail_simple`(대원만 수위 −30%) 60% · `fail_regress`(소경지 하나 내려감) 25% · `fail_root`(근기 손상: 30일 동안 수련 −20%) 12% · `fail_qi`(주화입마: 90일 −50%, 元婴 이상에서만, 아니면 fail_root로) 3%. 천겁 실패는 `fail_root` 이상 고정.
  - 성공 시: realm+1, minor 0, xiuwei 0, bottleneck false, 해당 경지 내성(`tolerance`) 초기화, 丹毒 0, 이벤트 `breakthrough`. 渡劫 대원만에서 성공하면(target = 飞升, 81도) realm 9 · `ascended=true` · 이벤트 `ascend`, 이후 `tick`은 수련하지 않는다.

- [ ] **Step 1: 실패하는 시험**

```js
test('base chance for 炼气→筑基 with 五灵根 and no pill', () => {
  const s = atBottleneck(0, {roots:'five'});       // 시험 도우미: 炼气 대원만 + 병목 상태
  assert.equal(G.Xiu.breakChance(s, NO, {pills:[], demonsMissed:0}).toFixed(2), '0.10');
});
test('筑基丹 adds 0.30, third pill adds nothing', () => {
  const s = atBottleneck(0, {roots:'three'});
  assert.equal(G.Xiu.breakChance(s, NO, {pills:['zhujidan','zhujidan','zhujidan'], demonsMissed:0}).toFixed(2), '0.80');
});
test('chance is clamped to 0.95 and break100 forces 1', () => {
  const s = atBottleneck(0, {roots:'heaven'});
  assert.equal(G.Xiu.breakChance(s, NO, {pills:['zhujidan','zhujidan'], demonsMissed:0}), 0.95);
  assert.equal(G.Xiu.breakChance(s, {mul:()=>1, flag:k=>k==='break100'}, {pills:[], demonsMissed:0}), 1);
});
test('jindan entry has 27 bolts, no demons; yuanying has demons', () => {
  assert.equal(G.Xiu.startBreak(atBottleneck(1), NO, []).bolts, 27);
  assert.equal(G.Xiu.startBreak(atBottleneck(1), NO, []).demons, 0);
  assert.ok(G.Xiu.startBreak(atBottleneck(2), NO, []).demons >= 3);
});
test('trib100 always survives all bolts', () => {
  const s = atBottleneck(7);  // 大乘 → 渡劫 (54)
  const a = G.Xiu.startBreak(s, FLAGS('break100','trib100'), []);
  const r = G.Xiu.resolveBreak(s, a, FLAGS('break100','trib100'), G.rng(1), 0);
  assert.equal(r.ok, true); assert.equal(r.boltsSurvived, 54); assert.equal(s.realm, 8);
});
test('failure never kills and keeps realm', () => {
  for (let seed = 0; seed < 200; seed++) {
    const s = atBottleneck(3); const a = G.Xiu.startBreak(s, NO, []);
    const r = G.Xiu.resolveBreak(s, a, NO, G.rng(seed), 5);
    if (!r.ok) { assert.ok(s.realm === 3); assert.ok(['fail_simple','fail_regress','fail_root','fail_qi'].includes(r.failKey)); }
  }
});
test('dujie success ascends', () => {
  const s = atBottleneck(8); const m = FLAGS('break100','trib100');
  G.Xiu.resolveBreak(s, G.Xiu.startBreak(s, m, []), m, G.rng(1), 0);
  assert.equal(s.ascended, true);
});
```
- [ ] **Step 2:** FAIL 확인.
- [ ] **Step 3: 구현** `src/xiuxian/breakthrough.js`. 시험 도우미 `atBottleneck(realm, opts)` · `NO` · `FLAGS(...)` · `MUL(key,v)` · `newS()` · `xs()` · `owned(...ids)`(MP 넉넉히 주고 산 트레이너 상태) · `newWorld(seed)` · `giveOn(tr, ...ids, value)` · `fakeStorage(obj)` · `runBot` · `inRange`는 모두 `test/helpers.js` 하나에 두고, 이후 Task가 필요한 것을 덧붙인다.
- [ ] **Step 4:** PASS. 커밋 `feat: major breakthrough, failure ladder, heart demons, tribulation`.

---

### Task 5: 활동(좌선/역련/연단) · 단약 · 방시 · 법보

**Files:**
- Create: `src/xiuxian/activity.js`, `src/xiuxian/market.js`, `test/activity.test.js`

**Interfaces:**
- Consumes: Task 2~4.
- Produces:
  - `G.Xiu.setAlloc(state, {meditate, train, alchemy})` — 음수는 0, 합을 1로 정규화, 모두 0이면 meditate=1.
  - 역련(`activity.js`): `tick`이 `alloc.train` 비율만큼 하루 역련 산출을 더한다 — 영석 `2 × power^0.5 × mods.mul('stones')`/일, 영초 · 요핵 확률 산출(阶 = 현재 경지+1), 하루 기연 확률 0.5%(가중치 · `minRealm` 필터), 부상 확률 0.2%/일(장착 법보가 줄임).
  - 연단: `G.Xiu.craftChance(state, recipe) -> number` = 기본(난이도 70/50/30/15%) + 숙련(최대 +0.30, 같은 단방 1회당 +0.01) − 경지차 페널티. `alloc.alchemy` 비율로 하루 진행, 1회 소요 10일. 결과: 炸炉 5%(성공률<0.30이면 15%, 재료 손실 + 부상 10일) / 폐단 / 下 / 中 / 上 / 极品.
  - `G.Xiu.takePill(state, pillId, mods) -> {gained:number}` — 효과 `effect × max(0.2, 0.8^tolerance[pillId])`, 丹毒 품질별 +3/+2/+1/0, 丹毒 ≥100이면 거절(`{gained:0, refused:true}`). 丹毒 페널티: ≥30 수련 −10%, ≥60 −25% · 돌파 −0.10. 丹毒은 시간이 지나면 30일마다 −5. `flag('pillsInfinite')`면 수량을 줄이지 않는다.
  - `G.Market.list(state) -> Offer[]` (방시: 黄阶 공법 · 1~현재+1阶 단약 · 법기 · 筑基丹은 3% 확률로만 매물, 가격 = `G.D.PRICES`), `G.Market.buy(state, offerId) -> boolean` (영석 부족이면 false, 바뀌지 않음), `G.Market.sell(state, itemId, n)` (요핵 · 영초를 가격의 40%에).
  - `G.Xiu.equip(state, artifactId) -> boolean` (장착 수 한도 · 단계 규칙: 경지 매핑+1이면 위력 50%, +2 이상이면 거절), `G.Xiu.setNatal(state, artifactId)` (金丹부터), 온양: 본명법보 `warm` 이 하루 +0.1%·(1 + alloc.meditate), 10/30/60/100%에서 위력 +10/25/50/100%.
  - `G.Xiu.armor(state) -> number` (Task 4 호체력: 경지 power × (1 + Σ장착 위력)).

- [ ] **Step 1: 실패하는 시험**

```js
test('alloc normalizes and rejects all-zero', () => {
  const s = newS(); G.Xiu.setAlloc(s, {meditate:0, train:0, alchemy:0}); assert.equal(s.alloc.meditate, 1);
  G.Xiu.setAlloc(s, {meditate:2, train:2, alchemy:-1}); assert.deepEqual(s.alloc, {meditate:0.5, train:0.5, alchemy:0});
});
test('training earns stones, stones multiplier applies', () => {
  const a = newS(), b = newS(); for (const s of [a,b]) G.Xiu.setAlloc(s, {meditate:0, train:1, alchemy:0});
  G.Xiu.tick(a, 100, NO); G.Xiu.tick(b, 100, MUL('stones', 3));
  assert.ok(b.stones > a.stones * 2.5);
});
test('pill tolerance 0.8^n with 20% floor', () => {
  const s = newS(); s.pills.juqi = 20;
  const g = [...Array(10)].map(() => G.Xiu.takePill(s, 'juqi', NO).gained);
  assert.ok(Math.abs(g[1] / g[0] - 0.8) < 1e-9); assert.ok(g[9] >= g[0] * 0.2 - 1e-9);
});
test('toxin 100 refuses pills', () => {
  const s = newS(); s.toxin = 100; s.pills.juqi = 1;
  assert.equal(G.Xiu.takePill(s, 'juqi', NO).refused, true); assert.equal(s.pills.juqi, 1);
});
test('buy fails without stones and changes nothing', () => {
  const s = newS(); s.stones = 0; const before = JSON.stringify(s);
  assert.equal(G.Market.buy(s, G.Market.list(s)[0].id), false); assert.equal(JSON.stringify(s), before);
});
test('natal artifact only from 金丹', () => {
  const s = newS(); s.artifacts.push('fabao_low'); assert.equal(G.Xiu.setNatal(s, 'fabao_low'), false);
  s.realm = 2; assert.equal(G.Xiu.setNatal(s, 'fabao_low'), true);
});
```
- [ ] **Step 2:** FAIL 확인.
- [ ] **Step 3: 구현** `activity.js` · `market.js`. `sim.js`의 `tick`이 활동을 부르도록 연결(배분이 수련 · 역련 · 연단을 나눈다).
- [ ] **Step 4:** PASS. 커밋 `feat: activities, alchemy, pills with tolerance/toxin, market, artifacts and natal warming`.

---

### Task 6: 트레이너 규칙 · `G.Mods`

**Files:**
- Create: `src/trainer/features.js`, `src/trainer/trainer.js`, `test/trainer.test.js`

**Interfaces:**
- Consumes: Task 3~5 `mods` 모양.
- Produces:
  - `G.TR.FEATURES: Array<{id, game:'xiuxian', labelKey, hotkey, cost, kind:'master'|'toggle'|'value', key, risk:number, cap0?:number, capMax?:number, capCost?:number, locked?:boolean}>` — 이번 단계 목록(순서 = 화면 순서):

| id | zh 라벨 | 단축키 | 비용 MP | 종류 · 효과 | risk/초 |
|---|---|---|---|---|---|
| master | 主初始化 | Ctrl+F1 | 0 | master | 0 |
| xiuwei | 灵气获取倍率 | Num1 | 80 | value · `mul('xiuwei')`, cap0 2 → capMax 100 | 0.05·(v−1) |
| roots | 灵根修改(天灵根) | Num2 | 300 | toggle · 켜진 동안 영근을 天灵根(×3.0)으로 **간주**, 원본 값은 그대로 | 0.4 |
| break100 | 突破成功率100% | Num3 | 400 | toggle · `flag('break100')` | 0.8 |
| trib100 | 渡劫成功率100% | Num4 | 500 | toggle · `flag('trib100')` | 1.0 |
| stones | 灵石倍率 | Num5 | 120 | value · `mul('stones')`, cap0 2 → capMax 100 | 0.05·(v−1) |
| pillsInfinite | 丹药无限 | Num6 | 250 | toggle · `flag('pillsInfinite')` | 0.5 |
| speed | 游戏速度 | Num7 | 150 | value · `mul('speed')`(clock이 days에 곱함), cap0 2 → capMax 10 | 0.1·(v−1) |
| life | 寿元无限 | Num8 | — | locked (🔒 "下个版本开放") | — |

  - 상태(저장됨): `trainer = {owned:{[id]:true}, on:{[id]:bool}, values:{[id]:number}, caps:{[id]:number}, risk:0..100, lockedUntil:0, mp:number}`.
  - `G.TR.buy(tr, id) -> boolean` (MP 부족 · locked · 이미 보유면 false), `G.TR.toggle(tr, id, nowMs) -> boolean` (보유 안 함 · 강제 차단 중이면 false), `G.TR.setValue(tr, id, raw) -> number` (숫자 아님 · 빈칸이면 1, `[1, caps[id]]`로 자름), `G.TR.raiseCap(tr, id) -> boolean` (비용 `capCost × 1.6^단계`, cap 다음 단계 = 2,3,5,10,20,50,100 중 capMax 이하), `G.TR.tick(tr, sec, nowMs)` (켜진 기능 risk 합만큼 위험 증가, 아무것도 안 켜면 초당 −2, 100 도달 시 모두 끄고 `lockedUntil = now + 60000`, 이벤트 `detected`).
  - `G.TR.mods(tr, xiuState, nowMs) -> {mul(key), flag(key)}` — `master`가 꺼져 있거나 차단 중이면 `G.Xiu.NO_MODS`. `roots`가 켜져 있으면 `G.Xiu.rate`가 영근을 `{metal:100, 나머지 0}`처럼 계산하도록 `flag('rootsHeaven')` 제공(원본 `state.roots`는 손대지 않는다).

- [ ] **Step 1: 실패하는 시험**

```js
test('buy needs MP and is permanent', () => {
  const tr = G.TR.newState(); tr.mp = 79; assert.equal(G.TR.buy(tr, 'xiuwei'), false);
  tr.mp = 80; assert.equal(G.TR.buy(tr, 'xiuwei'), true); assert.equal(tr.mp, 0); assert.equal(tr.owned.xiuwei, true);
});
test('features do nothing without master init', () => {
  const tr = owned('xiuwei'); G.TR.toggle(tr, 'xiuwei', 0); G.TR.setValue(tr, 'xiuwei', 2);
  assert.equal(G.TR.mods(tr, xs(), 0).mul('xiuwei'), 1);
  G.TR.toggle(tr, 'master', 0); assert.equal(G.TR.mods(tr, xs(), 0).mul('xiuwei'), 2);
});
test('setValue clamp', () => {
  const tr = owned('xiuwei');
  for (const [raw, want] of [['abc',1],['',1],[-5,1],[1e9,2],[1.5,1.5]]) assert.equal(G.TR.setValue(tr, 'xiuwei', raw), want);
});
test('risk fills, detection locks for 60s, then decays', () => {
  const tr = owned('master','trib100'); G.TR.toggle(tr,'master',0); G.TR.toggle(tr,'trib100',0);
  G.TR.tick(tr, 100, 100000); assert.equal(tr.risk, 100); assert.equal(tr.on.trib100, false);
  assert.equal(G.TR.toggle(tr, 'trib100', 120000), false);
  assert.equal(G.TR.toggle(tr, 'trib100', 161000), true);
});
test('roots override does not touch saved roots', () => {
  const x = xs(); const orig = JSON.stringify(x.roots);
  const tr = owned('master','roots'); G.TR.toggle(tr,'master',0); G.TR.toggle(tr,'roots',0);
  assert.ok(G.Xiu.rate(x, G.TR.mods(tr, x, 0)) > G.Xiu.rate(x, G.Xiu.NO_MODS));
  G.TR.toggle(tr,'roots',0); assert.equal(JSON.stringify(x.roots), orig);
  assert.equal(G.Xiu.rate(x, G.TR.mods(tr, x, 0)), G.Xiu.rate(x, G.Xiu.NO_MODS));
});
test('locked feature cannot be bought', () => { const tr = G.TR.newState(); tr.mp = 1e9; assert.equal(G.TR.buy(tr,'life'), false); });
```
- [ ] **Step 2:** FAIL 확인.
- [ ] **Step 3: 구현** `features.js` · `trainer.js`. `sim.js`의 `rate`가 `flag('rootsHeaven')`을 읽도록 한 줄 추가. 수선 상태의 `mpEarned`는 `main.js`가 매 틱 `tr.mp`로 옮긴다(Task 7).
- [ ] **Step 4:** PASS. 커밋 `feat: trainer rules (permanent buy, toggles, values, risk lockout) and mods`.

---

### Task 7: 시계 · 저장

**Files:**
- Create: `src/core/clock.js`, `src/core/save.js`, `test/clock_save.test.js`

**Interfaces:**
- Produces:
  - `G.Clock.step(world, realMs:number, nowMs:number)` — `world = {xiu, tr, wm, lang}`. 실시간을 최대 600,000ms(10분)로 자르고, 250ms 조각으로 나눠 각 조각마다 `days = 조각초 × mods.mul('speed')`로 `G.Xiu.tick`, `G.TR.tick` 호출, `xiu.mpEarned`를 `tr.mp`로 옮긴다.
  - `G.Clock.start(world, onFrame)` — `setInterval(…, 250)` + `Date.now()` 차이로 `step` (rAF에 의존하지 않아 게임 창을 최소화해도 계속 돈다).
  - `G.Save.serialize(world) -> string` (`{v:1, savedAt, xiu, tr, wm, lang}`), `G.Save.deserialize(str) -> world | null` (JSON 오류 · v 불일치 · 필수 필드 없음이면 null), `G.Save.load(storage) -> world` (null이면 원본을 `tidle.save.v1.bak`에 복사하고 새 world), `G.Save.save(storage, world)`. `storage`는 `localStorage` 모양 객체(시험에서 가짜).

- [ ] **Step 1: 실패하는 시험**

```js
test('clock catch-up is capped at 10 minutes of real time', () => {
  const w = newWorld(); G.Clock.step(w, 24 * 3600 * 1000, 0);
  assert.ok(w.xiu.day <= 600 + 1e-6);
});
test('one big step ≈ many small steps', () => {
  const a = newWorld(5), b = newWorld(5);
  G.Clock.step(a, 60000, 0); for (let i = 0; i < 240; i++) G.Clock.step(b, 250, i * 250);
  assert.equal(a.xiu.realm, b.xiu.realm); assert.equal(a.xiu.minor, b.xiu.minor);
  assert.ok(Number.isFinite(a.xiu.xiuwei) && a.xiu.xiuwei >= 0);
});
test('speed feature multiplies game days', () => {
  const w = newWorld(); giveOn(w.tr, 'master', 'speed', 3); G.Clock.step(w, 10000, 0);
  assert.ok(Math.abs(w.xiu.day - 30) < 1e-6);
});
test('round trip save', () => {
  const w = newWorld(); G.Clock.step(w, 30000, 0);
  assert.deepEqual(G.Save.deserialize(G.Save.serialize(w)).xiu, w.xiu);
});
test('load corrupt keeps a backup and starts fresh', () => {
  const st = fakeStorage({'tidle.save.v1': '{not json'});
  const w = G.Save.load(st);
  assert.equal(w.xiu.day, 0); assert.equal(st.getItem('tidle.save.v1.bak'), '{not json');
});
test('load future version is treated as corrupt', () => {
  const st = fakeStorage({'tidle.save.v1': JSON.stringify({v: 99})});
  assert.equal(G.Save.load(st).xiu.day, 0);
});
```
- [ ] **Step 2:** FAIL 확인.
- [ ] **Step 3: 구현** `clock.js` · `save.js`.
- [ ] **Step 4:** PASS. 커밋 `feat: fixed-step clock with capped catch-up, versioned save with backup`.

---

### Task 8: 바탕화면 · 창 관리자

**Files:**
- Create: `src/desktop/wm.js`, `src/desktop/desktop.js`, `css/desktop.css`, `src/main.js`, `test/wm.test.js`

**Interfaces:**
- Produces:
  - 순수 모델: `G.WM.newState() -> {wins:{[id]:{x,y,w,h,open,min,z}}, topZ}`, `G.WM.open(s,id)`, `close(s,id)`, `minimize(s,id)`, `focus(s,id)` (z를 맨 위로), `move(s,id,x,y,viewW,viewH)` (제목줄이 화면 밖으로 완전히 나가지 않게: x ∈ [−w+80, viewW−80], y ∈ [0, viewH−40]).
  - DOM: `G.Desktop.mount(root, world)` — 아이콘(修仙挂机 · 风铃夜影修改器 · 地下城(准备中) · 塔防(准备中)), 창 틀(제목줄 끌기 · `_ □ x` · 클릭 시 focus), 작업 표시줄(시작 단추 · 열린 창 단추 · 💾 MP · 언어 전환 zh/ko/en). "准备中" 아이콘을 열면 작은 안내 창. 창 위치는 `world.wm`에 저장.
  - `src/main.js`: `G.Save.load(localStorage)` → `G.Desktop.mount` → `G.Clock.start` → 10초마다 · `beforeunload`에 `G.Save.save`.
- 창 내용물은 `G.Desktop.registerApp(id, {titleKey, icon, mount(el, world), render(world)})`로 받는다(Task 9 · 10이 등록).

- [ ] **Step 1: 실패하는 시험** `test/wm.test.js`

```js
test('focus brings to top', () => { const s = G.WM.newState(); G.WM.open(s,'a'); G.WM.open(s,'b'); G.WM.focus(s,'a');
  assert.ok(s.wins.a.z > s.wins.b.z); });
test('minimize keeps window open (game keeps running)', () => { const s = G.WM.newState(); G.WM.open(s,'a'); G.WM.minimize(s,'a');
  assert.equal(s.wins.a.open, true); assert.equal(s.wins.a.min, true); });
test('cannot drag title bar off screen', () => { const s = G.WM.newState(); G.WM.open(s,'a');
  G.WM.move(s,'a', 99999, -500, 1280, 720); assert.equal(s.wins.a.x, 1200); assert.equal(s.wins.a.y, 0); });
```
- [ ] **Step 2:** FAIL → **Step 3:** 구현 → **Step 4:** PASS.
- [ ] **Step 5: 수동 확인** — `index.html`을 브라우저로 연다: 아이콘 4개, 두 창 열고 끌기 · 최소화 · 다시 열기 · 겹침 순서가 맞다. 언어 전환 시 아이콘 · 작업 표시줄 글자가 바뀐다. 새로 고침 후 창 위치가 남아 있다. 좁은 창(1024×600)에서도 작업 표시줄이 보인다.
- [ ] **Step 6:** 커밋 `feat: fake desktop, window manager, taskbar, save loop`.

---

### Task 9: 수선 창 화면 · 연출

**Files:**
- Create: `src/xiuxian/view.js`, `css/xiuxian.css`, `src/core/assets.js`
- Read: `docs/art_list.md` (그림 72장 목록 · 파일 이름 · 크기 · "살아 있는 정지화" 규칙 — 이미 작성됨, 사용자가 Codex로 생성 중)

**Interfaces:**
- Consumes: `G.Desktop.registerApp`, Task 3~5 API, `G.t`, `G.fmt`.
- Produces: `G.XiuView` 등록(`id:'xiuxian'`, 제목 「修仙挂机」).

**화면 구성 (spec §7-3):**
- 위: 경지 + 소경지(「筑基期 · 中期」), 수명(「寿元 87/200」, 0 이하면 붉게 「寿元已尽…」 표시만), 영근 등급(트레이너 `roots`가 켜져 있으면 「天灵根」이 지직거리며 표시, 옆에 원래 등급 작게 취소선).
- 가운데: **살아 있는 정지화** — 배경 3층(`bg_<장면>_far/mid/near`, 장면은 경지 구간별: 炼气~筑基 `cave` · 金丹~元婴 `mountain` · 化神~大乘 `clouds` · 渡劫 · 천겁 중 `storm`)을 겹치고 층마다 다른 속도로 아주 느리게 흔들림 + `fx_mist` 띠가 좌우로 흐름 + 경지별 주인공 `char_realm_<경지>`가 숨쉬기(scale 1.00↔1.015, 4초) + 기운 빛 깜빡임 + `fx_qi_particle`이 주인공에게 빨려 듦(가끔 `fx_petal`). 장면이 바뀔 때 먹물 번지듯 전환(0.8초). 돌파 · 부상은 별도 그림 없이 지금 주인공 그림에 빛 폭발 / 흔들림 + 채도 빠짐.
- 수위 막대(`G.fmt`), 병목이면 「瓶颈」 + [突破] 단추(돌파단 선택 칸 최대 2), 공법 상한이면 「功法已到尽头」.
- 행동 배분: 좌선 · 역련 · 연단 막대 3개(합 100%).
- 탭: 坊市(방시 목록 · 사고팔기) / 行囊(가방: 단약 · 영초 · 요핵 · 법보, 장착 · 본명 지정 · 복용) / 功法(현재 공법 · 바꾸기).
- 아래: 기연 · 사건 로그(최근 50줄).
- 클릭 보너스: 심마(元婴+) 돌파 중 화면에 3~5개가 떠다니고 클릭하면 사라짐(놓친 수 → `demonsMissed`). 역련 중 가끔 요수가 지나가고 클릭하면 영석 +.
- 연출: 대경지 돌파 번쩍임 + **돌파 CG `cg_break_<새 경지 번호 1~9>` 2.5초(클릭하면 넘김)** + 경지 배너(`fx_realm_banner` 위에 경지 이름, 2초) / 천겁: 먹구름 · 벼락 수만큼 번개(빠르게, 최대 8초) · 창 흔들림 · 성공/실패 문구 / **트레이너가 값을 바꾸는 순간**(Task 10이 `G.XiuView.glitch()` 호출): 숫자 0.5초 난수 폭주 + 창 지직 + 「修改成功」.
- 그림: `docs/art_list.md`의 파일 이름 그대로 `assets/img/`에서 읽는다. `G.Assets.img(name) -> HTMLImageElement|null` (`src/core/assets.js`)이 `onerror`면 null을 돌려주고, 아이템은 `G.Assets.itemIcon(itemId, kindName)`이 `icon_<itemId>` → 없으면 `icon_<kindName>` 순서로 찾으며, 화면은 null이면 CSS 그라데이션 + 글자 자리표시로 그린다. 바탕화면 아이콘(`desk_*`)도 같은 방식(Task 8이 이 함수를 쓴다면 Task 8에서 `assets.js`를 먼저 만든다).

- [ ] **Step 1: 구현** `view.js` · `xiuxian.css`. 화면은 매 틱 다시 그리지 않고 250ms마다 바뀐 값만 갱신.
- [ ] **Step 2: 수동 확인** (브라우저, 개발 단축 `?dev=1` = 영석 1e6 · 시간 ×100):
  - 炼气 1층 → 9층이 오르고 로그에 남는다. 기초 토납법이면 7층에서 「功法已到尽头」.
  - 방시에서 黄阶 공법 사서 바꾸면 수련 속도 숫자가 바뀐다.
  - 대원만 병목 → [突破] → 성공 시 배너, 실패 시 실패 문구 + 단계 결과.
  - 金丹 돌파에서 번개 27번(빠르게) 연출, 元婴 돌파에서 심마 클릭.
  - 배분 막대를 역련 100%로 → 영석 증가, 연단 → 단약 생성 · 가끔 炸炉 로그.
  - zh · ko · en 전환 시 모든 글자 바뀜(키 그대로 보이는 곳 없음).
- [ ] **Step 3:** 커밋 `feat: xiuxian window view, ink-wash scene, breakthrough/tribulation fx`.

---

### Task 10: 트레이너 창 · 단축키

**Files:**
- Create: `src/trainer/view.js`, `css/trainer.css`

**Interfaces:**
- Consumes: Task 6 `G.TR.*`, `G.XiuView.glitch()`.
- Produces: `G.TRView` 등록(`id:'trainer'`, 제목 「风铃夜影修改器 · 修仙挂机 v1.0.3」).

**화면 (spec §8 그림 그대로):** 맨 위 「游戏: 修仙挂机.exe ● 已连接」(수선 창이 닫혀 있으면 「○ 未检测到游戏」 + 모든 기능 회색), 한 줄 = 체크 · 라벨 · (value면 수치 칸 + 상한 [▲ MP]) · 단축키 · 보유 안 함이면 [购买 N MP], locked는 🔒. 아래 「检测风险」 막대(70% 이상 붉게 깜빡) · 「内存点数」 · 「⚠ 请勿在联机模式下使用」. 강제 차단 중이면 창 전체 회색 + 「检测到异常，修改器已断开 (59s)」 초읽기.

- 단축키: 문서 전체 `keydown`, 포커스가 `input/textarea`에 있으면 무시. `Ctrl+F1` = master, `Numpad1~8` = 표 순서, 숫자패드 없는 노트북용으로 `Alt+1~8`도 같은 동작. 기능이 켜지거나 값이 바뀌면 `G.XiuView.glitch()`.
- [ ] **Step 1: 구현.**
- [ ] **Step 2: 수동 확인:**
  - MP가 쌓이면 구매 단추가 켜지고, 사면 MP가 줄고 새로 고침 후에도 보유.
  - 主初始化를 끈 채 다른 기능을 켜면 수선 창 수치가 안 바뀐다. 켜면 바뀌고 글리치 연출.
  - 수치 칸에 `abc` · `-3` · `999999` 입력 → 1 · 1 · 상한으로 바뀐다. 입력 중 숫자 키가 기능을 켜지 않는다.
  - 灵根修改를 켜면 수선 창 영근이 「天灵根」, 끄면 원래대로. 켠 채 새로 고침 → 끄기 → 원래대로.
  - 渡劫成功率100% + 突破成功率100%로 金丹 천겁이 반드시 성공.
  - 기능을 많이 켜 두면 위험 막대가 차고, 100%에서 강제 차단 60초 → 풀리면 다시 켤 수 있다.
- [ ] **Step 3:** 커밋 `feat: trainer window, hotkeys, risk meter, lockout ui`.

---

### Task 11: 밸런스 봇 · 첫 조정

**Files:**
- Create: `tools/bot.js`, `test/balance.test.js`
- Modify: `src/xiuxian/data_realms.js` (`need` 배율), `src/xiuxian/activity.js` (산출 상수) — 봇 결과에 맞춰

**Interfaces:**
- Consumes: 전체 순수 모듈(`load`로).
- Produces: `node tools/bot.js [--minutes=240] [--trainer=none|smart] [--seed=N]` — 화면 없이 `G.Clock.step`을 실시간 대신 돌리며, 봇 규칙: 배분 좌선 60 · 역련 30 · 연단 10, 공법 상한이면 방시에서 살 수 있는 가장 좋은 공법, 병목이면 가진 돌파단 넣고 돌파(실패해도 재시도), `smart`면 MP로 기능을 싼 것부터 사서 위험 70% 이하를 지키며 켠다. 출력: 각 대경지 도달 실시간(분).

**목표치 (spec §9 · 분량 동의 "3~5시간"을 1단계 수선에 맞춘 값):**
- 트레이너 없이: 筑基 15~30분, 金丹 60~120분, 4시간 안에 化神 못 감.
- 트레이너 smart: 筑基 5~10분, 金丹 20~40분, 飞升 2.5~4시간.
- 트레이너 효과: 金丹 도달 시간이 "없이"의 1/3 이하.

- [ ] **Step 1: 실패하는 시험** `test/balance.test.js` (봇을 함수로 불러 seed 3개 평균)

```js
test('without trainer: zhuji 15-30 min, jindan 60-120, no huashen in 240', () => {
  const r = runBot({minutes:240, trainer:'none', seeds:[1,2,3]});
  inRange(r.zhuji, 15, 30); inRange(r.jindan, 60, 120); assert.equal(r.huashen, null);
});
test('smart trainer: ascension in 150-240 min and >=3x faster to jindan', () => {
  const n = runBot({minutes:300, trainer:'none', seeds:[1,2,3]}), t = runBot({minutes:300, trainer:'smart', seeds:[1,2,3]});
  inRange(t.feisheng, 150, 240); assert.ok(n.jindan / t.jindan >= 3);
});
```
- [ ] **Step 2:** `npm test` → 처음엔 대개 FAIL(수치 미조정).
- [ ] **Step 3: 조정** — `need` 기본 100 · 소경지 ×1.6 · 대경지 ×4, 역련 영석 상수 2, MP 공식 `5·(g+1)^1.5`, 트레이너 비용표를 봇 결과를 보며 바꾼다. 바꾼 값과 이유를 `docs/superpowers/specs/2026-12-01-trainer-idle-design.md` §9 아래 "1단계 조정 기록"에 적는다.
- [ ] **Step 4:** `npm test` 전체 PASS.
- [ ] **Step 5:** 커밋 `feat: balance bot and first tuning pass`.
