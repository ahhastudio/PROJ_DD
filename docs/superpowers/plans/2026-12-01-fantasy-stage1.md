# 판타지 1단계 「방치 용사단」 + ModPal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 바탕화면에 두 번째 게임 「방치 용사단」(AFK 아레나 계열 모바일 방치형 패러디)과 별도 트레이너 「ModPal」을 붙인다. 설계서 4-24의 1단계(영웅 · 진형 · 전투 · 캠페인 · 방치 상자 · 소환 · 승급 · 장비 · ModPal)를 다룬다.

**Architecture:**
- 수선과 같은 방식을 따른다. DOM 없는 규칙 모듈(시험 대상)과 화면 모듈을 나누고, 전역 `G` 아래에 둔다. 게임은 `G.Fan`, 트레이너는 `G.MP2`다.
- 트레이너 규칙은 공통 엔진 `G.TrainerEngine`으로 떼어 낸다. 风铃夜影(`G.TR`)과 ModPal(`G.MP2`)이 각자 기능표 · 상태 · 재화로 쓴다.
- 저장 파일 하나에 `fan` · `mp2` 칸을 더한다. 시계가 두 게임을 함께 돌린다.

**Tech Stack:** 바닐라 JS 클래식 스크립트(빌드 없음, file:// 실행), 캔버스 2D, `node --test test/*.test.js`(vm 로더 `test/load.js` · `test/helpers.js` ORDER), 화면 확인은 `tools/shot.cjs`(헤드리스 크롬).

**Spec:** `docs/superpowers/specs/2026-12-01-fantasy-idle-design.md`. 4-22절이 수치 기준이고, 앞 절과 다르면 4-22를 따른다. 수치 근거는 `docs/research/05_afk_arena_structure.md` 5절이다.

## 범위 변경 (2026-12-01 사용자 결정)

- **트레이너는 빼고 베이스 게임부터** 만든다.
  - Task 1(공통 엔진) · 9(ModPal 규칙) · 12(ModPal 화면)는 미룬다.
  - Task 8의 `mp2` 칸, Task 13의 ModPal 아이콘, Task 14의 트레이너 봇도 미룬다.
  - Task 4 · 5 · 6의 mods 매개변수는 그대로 둔다. 시험에서는 `G.Fan.NO_MODS`나 손으로 만든 mods를 쓴다. 나중에 트레이너가 이 자리에 붙는다.
- **AFK가 떠오르지 않게** 만든다. 구조(진형 · 상성 · 승급 사다리 · 방치 상자 · 소환 수치)는 AFK를 기반으로 하되, 다른 파티 방치형도 섞어 참고한다(`docs/research/04_party_idle.md`: Soda Dungeon 2, Idle Champions, Legends of Dragaea, Firestone, Idle Heroes, 세븐나이츠 키우기).
  - 아래 Global Constraints의 "고유성" 항목을 따른다.

## Global Constraints

- **고유성 (사용자 요구)**: 게임 코드 · 영웅 목록 · 스킬 · 용어를 봤을 때 AFK 아레나가 생각나지 않고 전혀 관련 없어 보여야 한다.
  - 코드 · 데이터 · 언어 키에 AFK 고유 용어를 쓰지 않는다. 쓰지 말 것: afk, lilith, tavern, resonat(e/ing), crystal(레벨 공유), pentagram, stargazer, celestial, hypogean, dimensional, lightbearer, mauler, wilder, graveborn, signature, furniture, engraving, labyrinth, king's tower, bounty board, fast reward, 오망성 · 공명 수정 · 주점 · 도서관 · 별 관측소.
  - 우리 용어:
    - 방치 상자 = 「원정 보급함」(`supply`)
    - 빠른 보상 = 「긴급 보급」(`rush`)
    - 소환 = 「모집소」(`recruit`), 도서관 토큰 = 「모집 증표」(`badge`), 위시리스트 = 「관심 명단」(`focus`)
    - 승급 = 「각성」(`awaken`), 단계 이름도 우리 것으로 짓는다
  - **진영은 우리 세계관으로 새로 짓는다.**
    - 기본 4진영이 순환한다. 이름 · 색 · 상징은 AFK의 빛/야만/숲/무덤과 겹치지 않게 한다(예: 직업 길드 · 지역 · 원소 등으로).
    - 특수 12명은 **상성이 없는 「떠돌이」 한 무리**로 둔다. 어느 진영 보너스에나 들어가고 모집 확률이 낮다. AFK의 천상 ↔ 지옥 짝 구조는 쓰지 않는다.
  - **영웅 이름 · 외형 · 스킬**은 일반적인 판타지 원형과 다른 방치형들(Idle Champions식 개성 강한 모험가, Soda Dungeon식 직업 파티, 세븐나이츠식 영웅 수집)에서 폭넓게 섞어 짓는다. 특정 AFK 영웅을 떠올리게 하는 이름 · 무기 · 스킬 조합은 피한다.


- 외부 라이브러리 · 빌드 단계를 쓰지 않는다. `index.html`을 file://로 열어도 돌아야 한다. 스크립트는 `index.html`에 순서대로 넣는다.
- 기존 수선 시험 153개가 매 작업 끝에 그대로 통과해야 한다.
- 저장 키는 `tidle.save.v1` 그대로다. 저장 버전도 올리지 않는다. 빠진 칸은 기본값으로 채운다. `fan` · `mp2`가 깨지면 **그 칸만** 새로 시작하고 수선 저장은 지킨다.
- 화면 글자는 모두 `G.t()` 키로 둔다. 한국어 · 영어를 필수로 넣고, 중국어 파일에는 영어 문장을 넣어 둔다(번역은 출시 전).
- 진짜 결제 · 광고 · 네트워크 호출은 없다.
- LAYERLAB 부품(`assets/ll/`)은 `.gitignore`에 넣는다. 파일이 없으면 코드로 그린 인형으로 대신한다.
- 영웅 이름 · 스킬 이름 · 문구는 우리 것이다. AFK의 고유 명칭은 쓰지 않는다.
- 숫자(4-22): 승급 사다리와 최대 레벨 100/120/140/160/180/200/240, 초월까지 8장 · ★5까지 18장, 스킬 해금 레벨 1/11/41/61, 소환 51.7/43.7/4.6(신성 0.2 포함), 1회 300 다이아, 도서관 토큰 100개, 위시리스트 진영당 5명(4-4), 방치 상한 12시간, 빠른 보상 2시간치(3-36에 열림, 무료 1회 후 50 · 80 · 100), 진영 상성 피해 +25% · 명중 +25%, 진영 보너스 3명 +10/+10 · 3+2 +15/+15 · 4명 +15/+20 · 5명 +20/+25(공격/체력%), 캠페인 20장(스테이지 12 · 28 · 36 · 이후 40), 신화 장비 진영 일치 +30%.
- 하루 초기화는 PC 현지 날짜 0시다.
- 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`을 붙인다.

## Review Focus

1. **시계가 뒤로 간 경우**(PC 시각을 바꿈, `now < lastClaim`): 방치 보상이 음수가 되거나 무한으로 쌓이면 안 된다. 0으로 처리하고 `lastClaim`을 지금으로 맞춘다. → Task 5 시험 `idle_clock_backwards`
2. **창을 연 채 자정을 넘김**: 빠른 보상 무료 횟수와 하루 카운터가 그 순간 초기화된다. → Task 5 시험 `daily_reset_midnight`
3. **이전 저장(fan 없음)과 깨진 fan**: 수선 진행이 그대로 남고, 판타지만 새로 시작한다. → Task 8 시험 `save_old_and_corrupt_fan`
4. **전투 도중 트레이너가 꺼지거나 튕김**: 무적 · 적 체력 배율이 다음 틱부터 바로 사라진다. 이미 깎인 체력은 되돌리지 않는다. → Task 4 시험 `mods_off_midbattle`
5. **전투 도중 창을 닫음**: 전투는 멈췄다가 다시 열면 이어진다. 방치 상자만 계속 쌓인다. → Task 8 시험 `closed_window_pauses_battle`

---

### Task 1: 트레이너 공통 엔진

**Files:**
- Create: `src/core/trainer_engine.js`
- Modify: `src/trainer/trainer.js` (엔진을 써서 같은 API를 만든다), `src/trainer/features.js` (그대로), `index.html`, `test/helpers.js` ORDER(`trainer_engine.js`를 `features.js` 앞에)
- Test: `test/trainer_engine.test.js`

**Interfaces:**
- Produces: `G.TrainerEngine.create(cfg) -> E`
  - `cfg = { features, capSteps, capGate, capGrowth, lockMs, riskDecay, noMods, crashEvent }`
  - `E`의 메서드
    - `newState()`, `isLocked(st, now)`
    - `buy(st, id, gate)`, `toggle(st, id, now)`, `setValue(st, id, raw)`
    - `capCost(st, id)`, `nextCapGate(st, id)`, `raiseCap(st, id, gate)`
    - `riskRate(st)`, `tick(st, sec, now, idle) -> events`, `mods(st, now) -> {mul(k), flag(k)}`
  - `gate`는 기능을 여는 진행도다. 수선에서는 경지, 판타지에서는 장이다.
  - 재화는 `st.mp`(이름은 공통)에 둔다. 위험이 100이 되면 `cfg.crashEvent`(기본 `{type:'detected', key:'log.detected'}`)를 낸다.
- 값 기능에 `f.inverse:true`(값을 **낮추는** 칸: 1 → 0.5 → 0.2 → 0.1, 사다리는 `f.steps`)와 `f.min/f.max`를 지원한다. 위험은 `riskPerX × |1 − 값|`로 계산한다. ModPal의 `enemyHp`가 쓴다.
- `G.TR`은 기존 이름을 그대로 유지한다. `T.nextCapRealm`은 `nextCapGate`의 별칭이다.

- [ ] **Step 1: 실패하는 시험을 쓴다** — `two_engines_independent`
  - 기능표가 다른 엔진 두 개를 만든다.
  - 한쪽에서 `buy` · `toggle`을 해도 다른 쪽 상태 · `mods`가 바뀌지 않는다.
  - `mods(st).mul('gold') === 2`(값 기능 2배로 켰을 때), 잠김 중에는 `noMods`가 돌아온다.
  - `inverse_value_engine`: `inverse` 기능은 `setValue(…, 0.3)`이 사다리 값 0.5(열린 칸 안에서 가장 가까운 큰 값)로 맞춰지고, 1보다 큰 값은 1이 된다.
  - `crash_event_custom`: `crashEvent:{type:'crash',key:'mp2.crash'}`로 만든 엔진은 위험 100에서 `type==='crash'`를 낸다.
- [ ] **Step 2: 실행해서 실패를 확인한다** — `node --test test/trainer_engine.test.js` → `G.TrainerEngine` 없음으로 실패
- [ ] **Step 3: `trainer_engine.js`를 구현하고 `trainer.js`를 엔진 위로 옮긴다**
  - `trainer.js`에 있던 함수 본문을 엔진으로 옮긴다. 기능표 · 사다리 · 상수는 `cfg`에서 읽는다.
  - `G.TR = Object.assign(G.TR, G.TrainerEngine.create({...G.TR 값...}))`
- [ ] **Step 4: 전체 시험을 돌린다** — `node --test test/*.test.js` → 기존 153개 + 새 시험 모두 PASS
- [ ] **Step 5: 커밋** — `refactor: 트레이너 규칙을 공통 엔진으로 (风铃夜影 동작 그대로)`

### Task 2: 판타지 데이터 (영웅 60 · 스킬 부품 · 스테이지 · 장비 · 승급표)

**Files:**
- Create: `src/fantasy/data_core.js` (진영 · 상성 · 진영 보너스 · 역할 · 유형 · 등급 · 승급표 · 재화 목록), `src/fantasy/data_skills.js` (효과 부품 약 40종 + 스킬 조립), `src/fantasy/data_heroes.js` (영웅 60), `src/fantasy/data_stages.js` (20장 · 적 구성 · 권장 전투력 곡선), `src/fantasy/data_gear.js` (장비 4칸 · 품질 · 별 · 세트)
- Test: `test/fan_data.test.js`

**Interfaces:**
- Produces:
  - `G.FD.FACTIONS` — `['dawn','wild','grove','grave','astral','abyss']`(키는 임시, 이름은 언어 파일)
  - `G.FD.advantage(atkFaction, defFaction) -> 0|1`
  - `G.FD.teamBonus(factions[5]) -> {atk, hp}`
  - `G.FD.ROLES`, `G.FD.TYPES`(`str`, `agi`, `int`)
  - `G.FD.TIERS` — `[{id, cap, copies}]` 사다리. `copies`는 그 단계로 올리는 데 드는 같은 영웅 장수
  - `G.FD.HEROES` — `[{id, faction, role, type, rarity, base:{hp,atk,def,spd}, skills:[4]}]`. 스킬은 `{key, unlock, parts:[{fx, ...params}]}`
  - `G.FD.SKILL_FX` — 효과 부품 이름 → 설명 키
  - `G.FD.stageList()` — `[{ch, st, id:'ch-st', boss, elite}]`
  - `G.FD.stageEnemies(id) -> [{mon, lv, tier, pos}]`, `G.FD.stagePower(id)`
  - `G.FD.GEAR` — `{SLOTS:['weapon','head','chest','boots'], QUALITY:[...], starCost(q,star), factionBonus:0.3}`
- 진영 이름은 언어 파일에 둔다. 영웅 이름 키는 `fan.hero.<id>`, 스킬 이름 키는 `fan.sk.<id>.<n>`이다.

- [ ] **Step 1: 실패하는 시험을 쓴다** — 아래 단언을 각각 시험으로 둔다.
  - `HEROES.length===60`
  - 진영별 수: 기본 4진영 각 12, 특수 2진영 각 6
  - 역할별 수: `mage 13, ranger 13, tank 12, support 11, warrior 11`
  - 등급별 수: `R 6, SR 10, SSR 32, divine 12`
  - 모든 영웅의 스킬 4개 `unlock`이 `[1,11,41,61]`
  - 모든 `parts[].fx`가 `SKILL_FX`에 있음
  - 같은 역할 · 진영 안에서 스킬 조합(부품 이름 목록)이 서로 다름
  - `TIERS` 최대 레벨 사다리가 `[100,120,140,160,180,200,240]`이고 ★1~5, 초월까지 누적 장수 8, ★5까지 18
  - `advantage('dawn','wild')===1`, 순환 4개, `astral`↔`abyss`
  - `teamBonus` 표 4개 경우가 4-22 값과 같고, 특수 진영은 어느 진영으로든 친다
  - `stageList()` 길이 = 12+28+36+40×17 = 756, 장마다 마지막이 `boss`, 4스테이지마다 `elite`
  - `stagePower`가 단조 증가
  - 모든 언어 키가 ko · en에 있음
- [ ] **Step 2: 실패 확인** — `node --test test/fan_data.test.js`
- [ ] **Step 3: 데이터를 구현한다**
  - 영웅은 표(진영 × 칸)와 스킬 부품 조합 규칙으로 만든다. 같은 역할 · 진영 안에서 조합이 겹치지 않게 한다.
  - 이름 · 스킬 이름 · 한 줄 소개를 ko/en으로 지어 언어 파일에 넣는다.
  - 몬스터 종류 키(`slime`, `goblin`, `wolf`, `bat`, `spider`, `skeleton`, `shroom`, `golem`, `imp` + 보스 20)는 Task 10의 그림 키와 같다.
- [ ] **Step 4: 시험 통과 확인** — 전체 시험 PASS
- [ ] **Step 5: 커밋** — `feat(fan): 영웅 60 · 스킬 부품 · 20장 스테이지 · 장비 · 승급표 데이터`

### Task 3: 영웅 성장 (보유 · 레벨 · 승급 · 능력치 · 전투력)

**Files:**
- Create: `src/fantasy/hero.js`
- Test: `test/fan_hero.test.js`

**Interfaces:**
- Consumes: `G.FD.*`
- Produces:
  - `G.Fan.NO_MODS = {mul:()=>1, flag:()=>false}` (ModPal이 꺼져 있을 때)
  - `G.Fan.newState(seed)` — `{seed, rs, heroes:{id:{copies, tier, lv, star, gear:{slot:uid}}}, bag:{...}, cur:{gold, xp, dust, dia, scroll, token, ...}, gearInv:[...], team:[5 ids|null], best:'0-0', stage:'1-1', lastClaim, day, daily:{...}, wish:{faction:[ids]}, auto:{ult:false, retry:true}, unlocked:{}, stats:{}}`
  - `G.Fan.addCopy(fan, id, n=1)` — 처음이면 영웅을 얻는다
  - `G.Fan.levelCost(lv) -> {gold, xp, dust}`
  - `G.Fan.canLevel(fan,id)`, `G.Fan.levelUp(fan,id,mods) -> bool` — 레벨 상한은 단계 `cap`
  - `G.Fan.ascendNeed(fan,id) -> copies|null`, `G.Fan.ascend(fan,id) -> bool`
  - `G.Fan.stats(fan,id) -> {hp, atk, def, spd, crit}` — 레벨 · 단계 · 장비 반영
  - `G.Fan.power(fan,id)`, `G.Fan.teamPower(fan)`
  - `G.Fan.skillLevel(fan,id,n)` — 해금 레벨 · 20레벨마다 +1

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - 새 영웅은 단계 0, 레벨 1
  - 레벨 100에서 정예 단계면 `canLevel===false`
  - `ascend`에 장수가 모자라면 false이고 상태가 그대로
  - 장수가 있으면 단계가 오르고 `copies`가 그만큼 준다
  - R은 정예+ 위로 승급할 수 없다
  - 초월까지 누적 8장(SSR 기준, 처음 얻은 1장 포함 규칙은 데이터 주석과 일치)
  - `stats`는 레벨에 따라 단조 증가
  - `skillLevel`: 레벨 10에서는 둘째 스킬이 0, 11에서 1, 31에서 2
  - `levelUp`은 `mods.mul('xp')`를 비용에 적용하지 않는다(배율은 획득 쪽, Task 5)
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현** — 레벨 비용은 지수 곡선(계수는 데이터 상단 상수, 봇으로 맞춤)
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `feat(fan): 영웅 레벨 · 승급 · 능력치 · 전투력`

### Task 4: 실시간 결정론 전투

**Files:**
- Create: `src/fantasy/battle.js`
- Test: `test/fan_battle.test.js`

**Interfaces:**
- Consumes: `G.Fan.stats`, `G.FD.HEROES/SKILL_FX/advantage/teamBonus/stageEnemies`
- Produces:
  - `G.FB.create(allies, foes, seed, opts)` → 전투 상태 `bt`
    - `allies`/`foes` = `[{ref, faction, role, stats, skills, pos(0..4)}]`
    - `opts = {autoUlt}`
  - `G.FB.step(bt, dt, mods) -> events[]` — 0.1초 틱을 `dt`만큼 돌린다
    - 사건: `{t:'hit', src, dst, dmg, crit}`, `ult`, `skill`, `heal`, `die`, `end`
  - `G.FB.useUlt(bt, allyIdx) -> bool` — 에너지가 1000일 때만 된다
  - `G.FB.over(bt) -> null|'win'|'lose'`
  - `G.FB.stats(bt)` — 영웅별 피해 · 치유 · 받은 피해
  - `G.FB.fromStage(fan, stageId, seed, opts)` — 우리 진형 대 스테이지 적
  - 시간 제한은 90초이고, 넘으면 패배다.
- **트레이너 mods 키**(ModPal이 쓴다)
  - `flag('godMode')`: 아군 체력이 1 아래로 내려가지 않는다
  - `mul('enemyHp')`: 적 최대 체력 배율. 값이 1 미만이면 약화. 전투를 만들 때와 **매 틱** 다시 읽는다
  - `flag('ultInstant')`: 아군 에너지가 늘 1000이다
  - `mul('battleSpeed')`: 이것은 시뮬레이션이 아니라 Task 8이 `dt`에 곱한다

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `deterministic`: 같은 시드 · 같은 입력이면 사건 목록이 같다
  - `input_replay`: 300틱에 `useUlt(0)`을 넣은 기록을 다시 돌리면 같은 결과
  - `front_first`: 근접 적은 앞줄을 먼저 노린다
  - `advantage_25`: 상성이면 같은 조건 피해가 1.25배
  - `team_bonus`: 5 같은 진영이면 공격 +20%가 능력치에 반영
  - `god_mode`: 아군이 죽지 않는다
  - `mods_off_midbattle`(Review Focus 4): 200틱에 mods를 끄면 그 뒤 적 체력이 원래 최대치 기준으로 계산된다. 이미 깎인 피해는 유지
  - `timeout_lose`: 90초를 넘기면 `'lose'`
  - `auto_ult_off`: `autoUlt:false`면 궁극기를 스스로 쓰지 않는다
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현** — 효과 부품마다 처리 함수 하나(`FX[fx](bt, src, targets, params)`)를 둔다. 대상 고르기 규칙은 역할별 표로 둔다.
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `feat(fan): 실시간 결정론 전투 (상성 · 진영 보너스 · 궁극기 · 트레이너 mods)`

### Task 5: 캠페인 진행 · 방치 상자 · 하루 초기화 · 해금

**Files:**
- Create: `src/fantasy/campaign.js`, `src/fantasy/idle.js`
- Test: `test/fan_campaign.test.js`

**Interfaces:**
- Produces:
  - 캠페인
    - `G.Fan.nextStage(id) -> id|null`
    - `G.Fan.clearStage(fan, id) -> {rewards, unlocks[]}` — 처음 깰 때만 보상과 해금
    - `G.Fan.chapterOf(fan)` — 트레이너 `gate`
  - 방치
    - `G.Fan.idleRate(fan) -> {gold, xp, dust, gearChance}` — 초당, `best` 기준
    - `G.Fan.idlePending(fan, now, mods) -> {sec, gold, xp, dust, gear:n}`
      - 상한은 12시간이다. `mods.flag('idleUncap')`면 상한이 없다.
      - `mods.mul('idle')`, `mods.mul('gold')`, `mods.mul('xp')`를 곱한다.
    - `G.Fan.claimIdle(fan, now, mods)`
    - `G.Fan.fastReward(fan, now) -> {ok, cost}` — 3-36에 열림, 무료 1회 후 50 · 80 · 100 다이아
  - 하루 · 해금
    - `G.Fan.dayKey(now)` — 현지 `YYYY-MM-DD`
    - `G.Fan.rollDay(fan, now)` — 날짜가 바뀌면 `daily` 초기화
    - `G.Fan.UNLOCK` — 1단계에 필요한 것만: `{tavern:'1-12', ascend:'1-12', fast:'3-36', wishlist:'4-4', autoUlt:'2-1'}`. 나머지 4-22 표 항목은 이름만 두고 2 · 3단계에서 연결한다.

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `next_stage_boundaries`: `'1-12'` 다음은 `'2-1'`, `'20-40'` 다음은 null
  - `first_clear_only`: 두 번째 클리어에는 보상이 없다
  - `unlock_on_clear`: `'1-12'`를 깨면 `tavern`이 열린다
  - `idle_cap_12h`: 20시간 비워도 12시간치만 쌓인다
  - `idle_uncap_flag`: 상한 해제면 20시간치가 쌓인다
  - `idle_clock_backwards`(Review Focus 1): `now < lastClaim`이면 0이고, `claimIdle` 뒤 `lastClaim===now`
  - `fast_reward_costs`: 무료 → 50 → 80 → 100, 다이아가 모자라면 실패
  - `daily_reset_midnight`(Review Focus 2): 23:59에서 00:01로 넘어가면 무료 횟수가 다시 1
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `feat(fan): 캠페인 진행 · 방치 상자(12시간) · 빠른 보상 · 하루 초기화 · 해금`

### Task 6: 소환 (주점 · 위시리스트 · 도서관 토큰)

**Files:**
- Create: `src/fantasy/summon.js`
- Test: `test/fan_summon.test.js`

**Interfaces:**
- Produces:
  - `G.Fan.RATES = {R:.5169, SR:.4370, SSR:.0461}` — SSR 안에서 신성 `0.002`
  - `G.Fan.summon(fan, n, rng, mods) -> {ok, got:[{id, rarity, isNew}]}`
    - n은 1 또는 10이다. 두루마리를 먼저 쓰고, 없으면 n×300 다이아를 쓴다.
    - 1회마다 토큰 +1. 중복은 `addCopy`다.
    - `mods.flag('ssr100')`면 모두 SSR이다(신성 비율은 유지).
  - `G.Fan.setWish(fan, faction, ids) -> bool` — 진영당 5명, 그 진영의 SSR만, 4-4 해금 뒤
  - `G.Fan.tokenPick(fan, heroId) -> bool` — 토큰 100개, 기본 4진영 SSR
- 위시리스트가 꽉 찬 진영의 비위시 SSR은 나오지 않는다(AFK 규칙). 위시가 비어 있으면 그 진영 SSR 전체에서 뽑는다.

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `rates_sample`: 시드 고정 10만 회에서 등급 비율이 ±0.5%p 안
  - `cost_scroll_then_dia`: 두루마리가 먼저 쓰이고, 다이아가 모자라면 실패하고 상태가 그대로
  - `wishlist_filter`: 꽉 찬 진영에서는 위시 밖 SSR이 나오지 않는다
  - `wish_rules`: 6명이나 다른 진영 영웅이면 false
  - `token_pick`: 99개면 실패, 100개면 성공하고 토큰 −100
  - `ssr100_flag`
  - `dupes_to_copies`
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `feat(fan): 소환 · 위시리스트 · 도서관 토큰`

### Task 7: 장비

**Files:**
- Create: `src/fantasy/gear.js`
- Test: `test/fan_gear.test.js`

**Interfaces:**
- Produces:
  - `G.Fan.rollGear(fan, stageId, rng) -> item` — `{uid, slot, type, q, star, faction|null, set|null}`. 신화만 `faction`이 있다.
  - `G.Fan.equip(fan, heroId, uid) -> bool` — 유형(str · agi · int)이 맞아야 한다
  - `G.Fan.unequip(fan, heroId, slot)`
  - `G.Fan.starUp(fan, uid) -> bool` — 0~5, 강화석과 골드를 쓴다
  - `G.Fan.autoEquip(fan, heroId)` — 장비 점수가 가장 높은 것
  - `G.Fan.dismantle(fan, uids) -> {stone}` — 장착 중인 것은 건너뛴다
  - `G.Fan.gearStats(item, heroFaction)` — 신화 진영 일치 ×1.3
- `G.Fan.stats`(Task 3)가 `gearStats`를 더한다.

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `type_lock`: 지능 장비는 탱커에게 안 들어간다
  - `faction_bonus`: 같은 신화 장비를 같은 진영이 끼면 능력치 1.3배
  - `star_cap_5`
  - `auto_equip_best`
  - `dismantle_skips_equipped`
  - `stats_include_gear`
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `feat(fan): 장비 4칸 · 유형 전용 · 별 · 진영 각인 · 자동 장착 · 분해`

### Task 8: 판타지 진행 틱 · 저장 · 시계 연결

**Files:**
- Create: `src/fantasy/sim.js`
- Modify: `src/core/save.js` (fan · mp2 칸, 검증, 칸별 초기화), `src/core/clock.js` (판타지 · ModPal 틱), `test/helpers.js` ORDER
- Test: `test/fan_sim.test.js`

**Interfaces:**
- Consumes: Task 3~7, `G.MP2`(Task 9. 이 작업에서는 `G.MP2`가 없으면 건너뛰게 둔다)
- Produces:
  - `G.Fan.tick(fan, sec, mods, now) -> events[]`
    - 진행 중인 캠페인 전투를 돌린다(`dt = sec × mods.mul('battleSpeed')`).
    - 이기면 `clearStage` 후 다음 스테이지로 간다. 지면 `auto.retry`일 때 같은 스테이지를 다시 하고, 아니면 멈춘다.
    - 사건: `{type:'fanClear'|'fanLose'|'fanUnlock', ...}`
  - `G.Clock.fanRunning(w)` — `wins.fantasy.open`
  - `G.Save`: `newWorld`에 `fan: G.Fan.newState(seed)`, `mp2: G.MP2 ? G.MP2.newState() : {}`를 더한다. `validFan(fan)`가 false면 그 칸만 새로 만든다.
  - 방치 상자는 시계와 무관하게 `idlePending(now)`로 계산한다(창이 닫혀 있어도 쌓인다).

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `auto_advance`: 강한 진형으로 120초 틱하면 스테이지가 오른다
  - `auto_retry_off_stops`: 재도전을 끄고 지면 멈춘다
  - `save_old_and_corrupt_fan`(Review Focus 3): fan이 없는 옛 저장을 불러오면 수선은 같고 fan은 새것. `fan.heroes`가 문자열인 저장은 fan만 초기화하고 `xiu.realm`은 유지
  - `save_roundtrip_fan`
  - `closed_window_pauses_battle`(Review Focus 5): 창이 닫힌 동안 `Clock.step` 10분 → 전투 시각이 그대로. 그 사이 `idlePending.sec`은 600 늘었다
  - 수선 시험 회귀가 없어야 한다
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `feat(fan): 진행 틱 · 저장 칸 · 시계 연결`

### Task 9: ModPal 기능표 · 규칙 · PAL 포인트

**Files:**
- Create: `src/modpal/features.js`, `src/modpal/rules.js`
- Modify: `src/core/clock.js` (ModPal 틱 · PAL 수입), `test/helpers.js` ORDER
- Test: `test/modpal.test.js`

**Interfaces:**
- Consumes: `G.TrainerEngine.create`, `G.Fan.chapterOf`
- Produces:
  - `G.MP2 = G.TrainerEngine.create({features: G.MP2.FEATURES, capSteps:[1.5,2,3,5,10,20], capGate:[1,2,4,6,9,12], capGrowth:3, lockMs:60000, riskDecay:2, noMods:G.Fan.NO_MODS, crashEvent:{type:'crash', key:'mp2.crash'}})`
  - 기능(키 = Task 4 · 5 · 6 mods 키)
    - 값 기능: `gold`, `xp`, `idle`, `enemyHp`, `battleSpeed`
      - `enemyHp`는 0.5 · 0.2 · 0.1 … **낮추는** 칸이다(Task 1의 `inverse` 기능).
    - 토글: `idleUncap`, `godMode`, `ultInstant`, `ssr100`, `vip`
      - `vip`는 값 기능 0~15이고, 2단계 VIP 표에 연결한다. 1단계에서는 표시만 한다.
    - 한 번 쓰기: `shards`(고른 영웅 +10장), `skipStage`(현재 스테이지 클리어 처리)
  - `G.MP2.act(st, fan, id, arg, now) -> bool` — 한 번 쓰기 기능. 비용은 PAL이고 쿨타임이 있다. 위험이 크게 오른다.
  - `G.MP2.income(st, fan, sec, stuckSec)`
    - 기본 초당 수입이 있다.
    - `stuckSec`(마지막 클리어 뒤 흐른 시간)이 10분을 넘으면 ×3이다.
    - 장 클리어 · 승급 보너스는 `fanClear` · 승급 사건에서 더한다.

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `gate_by_chapter`: 2장 전에는 `godMode`를 살 수 없다(기능표 `minRealm` → `gate`)
  - `inverse_value`: `enemyHp`는 1 → 0.5 → … 로만 내려가고, `mods.mul('enemyHp')`가 그 값
  - `crash_not_detect`: 위험 100이면 `type:'crash'` 사건이 나고 60초 동안 mods가 비고, 아무것도 잃지 않는다(fan 상태 그대로)
  - `act_shards`: PAL을 쓰고 그 영웅 copies +10, 쿨타임 동안 다시 안 됨
  - `act_skip`
  - `income_stuck_x3`
  - `independent_from_TR`: ModPal을 사고 켜도 `G.TR.mods`는 그대로
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `feat(modpal): 기능표 · 규칙 · PAL 포인트 · 튕김`

### Task 10: 그림 — 코드로 그린 몬스터 · 영웅 인형

**Files:**
- Create: `src/fantasy/art_draw.js` (외곽선 · 평평한 색 도우미), `src/fantasy/art_monsters.js` (몬스터 9종 + 장 보스 20종: 기본형 몇 개에 색 · 크기 · 부품을 바꾼 것. 동작은 대기 · 공격 · 맞기 · 쓰러짐), `src/fantasy/paperdoll.js` (PROJ_I `inc/js/render/paperdoll.js` · `minidoll.js` 방식을 옮김. `assets/ll/chars/`의 `rig.json` · `anims.json` · 부품이 있으면 그것, 없으면 코드로 그린 둥근 인형), `src/fantasy/hero_looks.js` (영웅 60명의 부품 조합 표)
- Modify: `.gitignore` (`assets/ll/`). 로컬에서는 PROJ_I의 `inc/assets/chars/` 부품과 `rig.json` · `anims.json`을 `assets/ll/chars/`로 복사한다. 이 복사는 커밋하지 않는다.
- Test: `test/fan_art.test.js` (DOM 없이 되는 것만)

**Interfaces:**
- Produces:
  - `G.FanArt.monster(kind, pose, t, size) -> canvas` — 캐시한다
  - `G.FanArt.hero(heroId, pose, t, size) -> canvas`
  - `G.FanArt.portrait(heroId, size)`
  - `G.FanArt.HERO_LOOKS[id] = {helmet, armor, weapon, hair, skin, ...}`
  - `G.FanArt.MONSTERS` — 키 목록. Task 2 몬스터 키와 같다.

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `looks_cover_all_heroes`: 60명 모두 조합이 있고 서로 다르다
  - `monster_keys_match_data`: `stageEnemies`에 나오는 몬스터 키가 모두 `MONSTERS`에 있다
  - `part_names_valid_when_rig_present`: `assets/ll/chars/rig.json`이 있을 때만, 조합의 부품 이름이 실제 파일에 있다. 없으면 건너뛴다
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현** — 몬스터는 굵은 외곽선, 평평한 색, 부위별 인형(PROJ_I `dragon.js` 방식)이다. 자세는 늘이기 · 기울이기 · 부위 회전으로 만든다.
- [ ] **Step 4: 시험 PASS, 그리고 그림 확인**
  - `tools/shot.cjs`로 `art_check.html`(이 작업에서 만드는 시험용 페이지: 몬스터 29종 × 4자세, 영웅 60명 초상)을 찍는다.
  - 찍은 그림을 열어 외곽선과 색이 LAYERLAB 결과 어울리는지 본다.
- [ ] **Step 5: 커밋** — `feat(fan): 코드로 그린 몬스터 · 영웅 인형(LAYERLAB 부품이 있으면 사용)`

### Task 11: 「방치 용사단」 화면

**Files:**
- Create:
  - `src/fantasy/view.js` (창 앱 · 탭 · 자원 막대)
  - `src/fantasy/view_battle.js` (전투 장면 캔버스: 진형 5 대 5, 피해 숫자, 궁극기 컷인, 초상 막대(에너지 · 수동 궁극기), 속도 · 자동 버튼, 승리 · 패배 창, 전투 통계)
  - `src/fantasy/view_heroes.js` (영웅 목록 정렬 · 거르기, 상세(레벨업 · 승급 · 스킬 · 장비 4칸), 진형 편집(끌어 놓기 + 최강 자동))
  - `src/fantasy/view_summon.js` (주점 1 · 10회, 카드 뒤집기, SSR 빛기둥, 위시리스트, 토큰 교환)
  - `src/fantasy/view_misc.js` (방치 상자 받기 창, 빠른 보상, 가방, 해금 알림, 「강해지는 법」 기본형)
  - `css/fantasy.css`
- Modify: `index.html`

**Interfaces:**
- Consumes: Task 2~10
- Produces: `G.FanView.app = {id:'fantasy', titleKey:'app.fantasy', icon:'desk_fantasy', glyph:'⚔', rect:{w:420,h:720}, mount, render}`, `G.FanView.onEvents(events, world)`
- 화면은 세로형 가짜 모바일 게임이다. 밝은 색, 아래 탭(전투 · 영웅 · 소환 · 가방), 위 자원 막대(골드 · 다이아 · 두루마리)를 둔다. 전화기 폭(760px 이하)에서는 창 하나가 화면을 채운다(기존 규칙).

- [ ] **Step 1: 화면을 만든다** (DOM 화면이라 단위 시험 대신 화면 확인)
- [ ] **Step 2: 확인** — `tools/shot.cjs`로 아래 장면을 찍고 하나씩 열어 본다.
  - 첫 실행 → 아이콘 열기 → 1-1 전투 → 승리 → 방치 상자 받기 → 1-12 뒤 주점 10회 → 영웅 상세에서 레벨업 · 승급 → 장비 자동 장착 → 진형 편집
  - 데스크톱 폭 `WSIZE=1280,800`과 전화기 폭 `WSIZE=390,844`에서 찍는다.
  - 콘솔 오류 0(`EXC` 줄 없음)이어야 한다.
- [ ] **Step 3: 전체 시험 PASS**
- [ ] **Step 4: 커밋** — `feat(fan): 방치 용사단 화면 (전투 · 영웅 · 진형 · 소환 · 가방 · 방치 상자)`

### Task 12: ModPal 화면

**Files:**
- Create: `src/modpal/view.js`, `css/modpal.css`
- Modify: `index.html`

**Interfaces:**
- Produces: `G.MP2View.app = {id:'modpal', titleKey:'app.modpal', icon:'desk_modpal', glyph:'◆', rect:{w:760,h:520}, mount, render}`
- 생김새는 WeMod식 현대 앱이다(风铃夜影과 완전히 다르게).
  - 어두운 바탕에 강조색. 왼쪽에 "내 게임" 목록(「방치 용사단」, 나머지는 "곧 지원" 회색)
  - 오른쪽에 기능 카드(토글 · 슬라이더 · 한 번 쓰기 버튼 · 단축키 표시). 강한 기능에는 PRO 배지
  - 위쪽에 PAL 포인트와 "게임 연결됨" 표시, 아래쪽에 메모리 불안정 막대
- 튕기면 가짜 창 「방치 용사단.exe가 응답하지 않습니다」(게임 창 위에 띄움)와 60초 카운트다운을 보여 준다.
- 단축키는 风铃夜影(숫자패드)과 겹치지 않게 `Shift+F1~F12`로 둔다.

- [ ] **Step 1: 화면을 만든다**
- [ ] **Step 2: 확인** — 구매 → 켜기 → 게임 전투에 반영(무적이면 안 죽음) → 오래 켜서 튕김 창 → 60초 뒤 복귀. 이 순서를 `tools/shot.cjs`로 찍는다(두 창 폭). 콘솔 오류 0.
- [ ] **Step 3: 전체 시험 PASS**
- [ ] **Step 4: 커밋** — `feat(modpal): WeMod식 트레이너 화면 · 튕김 창`

### Task 13: 바탕화면 · 언어 · 시작 연결

**Files:**
- Modify: `src/desktop/desktop.js` (`DK.ICONS`: `dungeon` 자리를 `fantasy`(ready)로, `modpal` 추가, `defense`는 그대로 "곧"), `src/main.js` (앱 등록, 사건 → 토스트 · `G.FanView.onEvents`, `?dev=1`이면 판타지 다이아 · PAL도 넉넉히), `src/lang/ko.js` · `en.js` · `zh.js`
- Test: `test/fan_i18n.test.js`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `keys_ko_en_complete`: `src/fantasy` · `src/modpal`의 모든 `G.t('...')` 키와 데이터 키(`fan.hero.*`, `fan.sk.*`)가 ko · en에 있다. 소스에서 정규식으로 키를 모은다.
  - `desktop_icons`: `fantasy`, `modpal` 아이콘이 `ready`다
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 전체 시험 PASS, 그리고 화면 확인** — 첫 실행에 창이 열려 있지 않다. 아이콘 4개가 보인다. 두 게임을 동시에 열 수 있다.
- [ ] **Step 5: 커밋** — `feat: 바탕화면에 방치 용사단 · ModPal 연결`

### Task 14: 밸런스 봇 (며칠짜리)

**Files:**
- Create: `tools/fanbot.js`
- Test: `test/fan_balance.test.js` (짧은 연기 시험만)

**Interfaces:**
- Produces:
  - `runFanBot({seed, days, sessionsPerDay, trainer:false|true}) -> {byDay:[{day, chapter, stage, power, heroesAscended}]}`
  - 하루 2~4번 접속하는 사람을 흉내 낸다. 매번 방치 받기 → 레벨업 · 승급 · 장비 → 소환 → 진형 최강 → 막힐 때까지 전투.
  - 시간은 압축해서 돌린다(실제 대기 없음).
- 목표(설계서 3-1): 정석이면 7~14일째에 20장. 트레이너 봇은 7일 안에 끝난다. 장 경계 벽은 "하룻밤".

- [ ] **Step 1: 실패하는 시험을 쓴다** — `fanbot_smoke`: 시드 1로 1일을 돌리면 1장을 넘기고 예외가 없다
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현하고 수치를 맞춘다**
  - 시드 1~8로 30일을 돌린다(`node tools/fanbot.js`).
  - 장별 도달일 표를 설계서 3-1 끝에 기록한다.
  - 목표를 벗어나면 Task 3 · 5 · 2의 상수(레벨 비용 곡선, 방치 단가, 스테이지 전투력 곡선)만 고친다.
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `tools: 판타지 밸런스 봇 · 첫 수치 맞춤`
