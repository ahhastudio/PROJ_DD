# 판타지 2단계 시스템 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 「방치 용사단」에 설계서 4-24의 2단계 시스템을 붙인다. 첨탑(탑), 유대(레벨 공유), 의뢰 게시판(현상금), 임무 · 업적 · 출석, 상점 · 우편, VIP · 가짜 결제 소품이다.

**Architecture:**
- 1단계와 같은 방식으로 만든다. 규칙은 DOM 없는 `G.Fan.*` 모듈(시험 대상)에, 화면은 `src/fantasy/view_*.js`에 둔다.
- 새 상태는 `world.fan` 안에 칸을 더한다. `save.js`의 `validFan`이 새 칸을 검사하고, 옛 저장(칸 없음)은 기본값으로 채운다.
- 해금은 `G.Fan.UNLOCK`에 더한다. 트레이너는 여전히 미룬다(mods 매개변수 자리만 남긴다).

**Tech Stack:** 바닐라 JS 클래식 스크립트, `node --test test/*.test.js`(vm 로더, `test/helpers.js` ORDER), 화면 확인은 `tools/shot.cjs`.

**Spec:** `docs/superpowers/specs/2026-12-01-fantasy-idle-design.md` 4-7(탑) · 4-11(공명) · 4-12(현상금) · 4-17(임무 · 출석) · 4-18(상점) · 4-19(가짜 과금 · VIP) · 4-20(우편) · 4-21(해금) · 4-22(수치 기준). 1단계 판단 기록은 `docs/superpowers/plans/2026-12-01-fantasy-stage1-ledger.md`에 있다.

## Global Constraints

- **고유성**: 1단계와 같다. 코드 · 데이터 · 글자에 AFK 고유 용어를 쓰지 않는다(금지 목록은 1단계 기록 참고).
- **이번 단계 용어**(코드 키)
  - 탑 = 「첨탑」(`spire`), 진영 탑 = 「진영 첨탑」(`spire.<faction>`)
  - 레벨 공유 = 「유대」(`bond`)
  - 현상금 = 「의뢰 게시판」(`quests`)
  - 일일 · 주간 임무 = `tasks`, 업적 = `fan.ach`, 출석 = `checkin`, 상점 = `shop`, 우편 = `mail`, VIP = `vip`, 가짜 결제 팝업 = `offers`
- **수치(4-22)**
  - 첨탑: 300층, 층마다 한 번 받는 보상, 10층마다 큰 보상, 초기화 없음, 2-12에 열림. 진영 첨탑: 10장에 열림, 그 진영(떠돌이는 어느 진영에나) 영웅만, 하루 오를 수 있는 층 수 제한.
  - 유대: 4-36에 열림. 레벨 상위 5명이 기준이고, 유대 칸에 넣은 영웅은 그 5명 중 최저 레벨을 따른다(자기 각성 단계 상한 안에서). 칸에서 빼면 그 칸은 24시간 쿨타임(다이아로 건너뜀).
  - 의뢰 게시판: 3-12에 열림. 하루 0시에 목록이 새로 고쳐지고, 게시판 레벨이 하루 개인 의뢰 수를 정한다. 의뢰마다 인원 · 등급 · 진영 조건이 있고, 영웅 한 명은 한 의뢰에만 간다(파견 중에도 전투는 나갈 수 있다). 새로 고침 50 다이아.
  - 빠른 보상 · 소환 · 보급함 수치는 1단계 그대로다.
- **진짜 결제 · 광고 · 네트워크는 없다.** 가짜 결제 버튼은 「결제 모듈 연결 실패」 같은 가짜 오류를 띄운다. VIP 경험치는 결제로만 차므로 정석으로는 VIP 0이다. 결제 팝업은 「다시 보지 않기」로 끌 수 있다.
- 하루 초기화는 현지 0시(`G.Fan.dayKey` · `rollDay`), 주간 초기화는 현지 월요일 0시다.
- 다이아의 정석 공급원은 첫 클리어 · 보급함 · 임무 · 출석 · 첨탑 · 의뢰다. 반복 사냥은 다이아를 주지 않는다(직전 작업의 결정).
- 모든 글자는 `G.t` 키다. ko · en 필수, zh에는 영어. `test/fan_i18n.test.js`가 새 키도 검사해야 한다.
- 기존 시험(수선 포함)이 모두 통과해야 한다. 저장 키와 버전은 그대로 둔다.
- 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`을 붙인다.

## Review Focus

1. **옛 저장**: 1단계 저장(새 칸 없음)을 불러오면 새 칸이 기본값으로 채워지고, 진행이 그대로 남는다. → 각 규칙 작업의 `save_compat_*` 시험
2. **하루 · 주간 경계**: 창을 연 채 0시(월요일 0시)를 넘기면 임무 · 의뢰 · 상점 · 출석이 그 순간 바뀌고, 두 번 받기가 안 된다. → Task 4 · 3 · 5 시험
3. **같은 영웅 두 의뢰**: 파견 중인 영웅을 다른 의뢰에 넣을 수 없고, 의뢰가 끝나면 풀린다. → Task 3 시험
4. **유대 칸 쿨타임과 승급**: 유대 칸의 영웅이 각성해서 기준 5명에 들어가면 칸이 비고 쿨타임이 생기지 않는다(AFK 규칙과 같은 효과). 기준 영웅의 레벨이 내려가는 일은 없다. → Task 2 시험
5. **재화 순환**: 상점 · 의뢰 · 임무 보상으로 다이아가 무한히 불어나는 고리가 없다(예: 다이아로 산 물건을 팔아 다이아). → Task 5 · 7 봇 점검

---

### Task 1: 첨탑 (본 첨탑 + 진영 첨탑)

**Files:**
- Create: `src/fantasy/spire.js`
- Modify: `src/fantasy/data_stages.js`(층 적 구성 함수가 필요하면), `src/fantasy/campaign.js`(UNLOCK에 `spire:'2-12'`, `spireFaction:'10-1'`), `src/core/save.js`(validFan), `index.html`, `test/helpers.js`
- Test: `test/fan_spire.test.js`

**Interfaces:**
- `G.Fan.spireFloorEnemies(kind, floor) -> enemies` — kind는 `'main'` 또는 기본 진영 키. 층이 오를수록 강해지고, 같은 층은 늘 같은 적이다.
- `G.Fan.spirePower(kind, floor)` — 권장 전투력. 캠페인과 같은 규칙(적 전투력 × REC)이다.
- `G.Fan.spireBattle(fan, kind, seed) -> bt` — 지금 층 전투. 진영 첨탑은 그 진영 + 떠돌이만 진형에 들어간다.
- `G.Fan.spireWin(fan, kind) -> {rewards}` — 층 +1, 그 층 보상(한 번만), 10층마다 큰 보상(다이아 · 모집 전단 · 장비)
- `G.Fan.spireLeft(fan, kind, now)` — 진영 첨탑의 오늘 남은 층 수
- 상태: `fan.spire = {main: 0, <faction>: 0, …, daily: {day, used:{faction: n}}}`
- 첨탑 전투는 캠페인 전투와 따로 돈다. 화면에서 시작하고, 한 번 싸우면 끝난다(자동 반복 없음, "다시 도전" 버튼).

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `spire_unlock`: 2-12 전에는 `spireBattle`이 null
  - `spire_reward_once`: 같은 층 보상은 한 번만
  - `spire_milestone_10`: 10층마다 큰 보상
  - `spire_300_cap`: 300층 위로는 오를 수 없다
  - `faction_spire_team_filter`: 다른 진영 영웅은 빠진다(떠돌이는 남는다)
  - `faction_spire_daily_limit`: 하루 한도를 다 쓰면 실패하고, 다음 날 다시 된다
  - `save_compat_spire`: spire 칸이 없는 저장을 불러온다
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `feat(fan): 첨탑 · 진영 첨탑`

### Task 2: 유대 (레벨 공유)

**Files:**
- Create: `src/fantasy/bond.js`
- Modify: `src/fantasy/hero.js`(레벨을 읽는 곳이 유대 레벨을 쓰게: `G.Fan.levelOf(fan, id)`), `campaign.js`(UNLOCK `bond:'4-36'`), `save.js`, `index.html`, `test/helpers.js`
- Test: `test/fan_bond.test.js`

**Interfaces:**
- `G.Fan.bondAnchors(fan) -> [5 ids]` — 실제 레벨 상위 5명(같으면 전투력 순)
- `G.Fan.bondLevel(fan) -> n` — 기준 5명 중 최저 레벨. 5명이 안 되면 0
- `G.Fan.levelOf(fan, id)` — 유대 칸에 있으면 `min(bondLevel, 자기 단계 상한)`과 실제 레벨 중 큰 값, 아니면 실제 레벨. `stats` · `power` · 스킬 레벨 · 전투가 모두 이것을 쓴다.
- `G.Fan.bondPut(fan, slot, id, now)`, `G.Fan.bondTake(fan, slot, now)` — 빼면 그 칸 24시간 쿨타임
- `G.Fan.bondSkip(fan, slot)` — 다이아로 쿨타임을 건너뛴다(가격은 데이터 상수)
- `G.Fan.bondSlots(fan)` — 칸 수. 처음 5칸이고, 장 진행으로 늘어난다(데이터 표)
- 유대 칸의 영웅에게는 `levelUp`이 막힌다(기준 영웅만 레벨업).
- 상태: `fan.bond = {slots:[{id|null, cdUntil}], }`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `bond_level_min_of_top5`
  - `bond_respects_tier_cap`: 유대 레벨이 120이어도 상한 100인 영웅은 100
  - `bond_take_cooldown`: 빼면 24시간 동안 그 칸에 넣을 수 없고, 다이아로 건너뛰면 된다
  - `bond_promoted_anchor_frees_slot`(Review Focus 4): 칸의 영웅이 기준 5명에 들어가면 칸이 비고 쿨타임이 없다
  - `bond_stats_use_shared_level`: 칸에 넣으면 `power`가 오른다
  - `bond_blocks_levelup_in_slot`
  - `save_compat_bond`
- [ ] **Step 2 ~ 5**: 실패 확인 → 구현 → 전체 시험 → 커밋 `feat(fan): 유대(레벨 공유)`

### Task 3: 의뢰 게시판

**Files:**
- Create: `src/fantasy/quests.js`
- Modify: `campaign.js`(UNLOCK `quests:'3-12'`), `save.js`, `index.html`, `test/helpers.js`
- Test: `test/fan_quests.test.js`

**Interfaces:**
- `G.Fan.questRoll(fan, now)` — 하루 목록 만들기
  - 날짜가 바뀌면 개인 의뢰 N개(게시판 레벨 표)와 팀 의뢰 1~2개를 만든다.
  - 등급(보상 크기) · 시간(1 · 2 · 4 · 8시간) · 조건(인원 1~3, 최소 등급, 진영)이 있다.
  - `fan.rs`로 굴려서 결정론적이다.
- `G.Fan.questStart(fan, qid, heroIds, now) -> bool` — 조건 · 파견 중 여부를 검사한다
- `G.Fan.questAuto(fan, qid) -> heroIds|null` — 조건을 맞추는 가장 약한 조합(편의 기능)
- `G.Fan.questClaim(fan, qid, now) -> {rewards}|null` — 끝난 의뢰만. 영웅이 풀린다
- `G.Fan.questRefresh(fan, now) -> bool` — 진행 전 의뢰만 다시 굴리고, 50 다이아
- 게시판 레벨은 높은 등급 의뢰를 끝낸 횟수로 오른다(데이터 표).
- 보상은 골드 · 영웅 가루 · 다이아 · 모집 전단 · 모집 증표(높은 등급만)다.
- 상태: `fan.quests = {day, list:[…], busy:{heroId: qid}, level, xp}`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `quest_daily_roll_once`(Review Focus 2): 같은 날 두 번 굴려도 목록이 같고, 0시를 넘기면 새로 생긴다. 진행 중 의뢰는 날이 바뀌어도 남는다
  - `quest_requirements`
  - `quest_hero_busy`(Review Focus 3)
  - `quest_claim_after_time`
  - `quest_refresh_cost`
  - `quest_auto_pick_weakest`
  - `save_compat_quests`
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): 의뢰 게시판`

### Task 4: 임무 · 업적 · 출석

**Files:**
- Create: `src/fantasy/tasks.js`(일일 · 주간 임무 · 활동 점수 상자), `src/fantasy/fan_ach.js`(업적 30개 안팎), `src/fantasy/checkin.js`(30일 출석 + 7일 신규 보너스)
- Modify: `src/fantasy/sim.js` · `campaign.js` · `recruit.js` · `supply.js` · `hero.js` · `gear.js` · `quests.js` · `spire.js` — 행동 집계 훅 한 줄씩(`G.Fan.count(fan, key, n)`), `save.js`, `index.html`, `test/helpers.js`
- Test: `test/fan_tasks.test.js`

**Interfaces:**
- `G.Fan.count(fan, key, n=1)` — 행동 집계: `win`, `farm`, `claimSupply`, `rush`, `recruit`, `levelUp`, `awaken`, `quest`, `spire`, `shopBuy`, `dismantle` …. 일일 · 주간 · 누적 카운터를 함께 올린다.
- `G.Fan.taskList(fan, now) -> [{id, key, need, have, done, claimed, pts}]`(일일 · 주간)
- `G.Fan.taskClaim(fan, id, now)` — 활동 점수 +
- `G.Fan.taskChest(fan, which, tier, now)` — 일일 20 · 40 · 60 · 80 · 100점, 주간도 같은 방식. 보상(다이아 · 모집 전단 · 골드 · 가루)
- `G.Fan.achList(fan)`, `G.Fan.achClaim(fan, id)` — 누적 카운터 · 진행도(장 · 첨탑 층 · 영웅 수 · 각성 수) 기준이고, 보상은 다이아
- `G.Fan.checkinState(fan, now)`, `G.Fan.checkinClaim(fan, now)` — 하루 한 번. 30일 달력 · 7일 신규 보너스(처음 7일)
- 상태: `fan.tasks = {day, week, d:{…}, w:{…}, claimed:{…}, chest:{…}}`, `fan.achDone = {}`, `fan.total = {key: n}`, `fan.checkin = {day, n, newbie}`

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `count_updates_daily_weekly_total`
  - `daily_reset_midnight` · `weekly_reset_monday`(Review Focus 2)
  - `task_claim_once`
  - `chest_tiers`
  - `ach_progress_and_claim_once`
  - `checkin_once_per_day` · `checkin_newbie_7`
  - `save_compat_tasks`
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): 일일 · 주간 임무 · 업적 · 출석`

### Task 5: 상점 · 우편

**Files:**
- Create: `src/fantasy/shop.js`, `src/fantasy/mail.js`
- Modify: `save.js`, `index.html`, `test/helpers.js`, 우편을 보내는 곳(첫 실행 환영 우편, 주간 임무 상자 보상 일부, 가짜 점검 보상)
- Test: `test/fan_shop.test.js`

**Interfaces:**
- 상점
  - `G.Fan.shopList(fan, now)` — 8시간마다 바뀌는 잡화 상점 8칸(모집 전단 · 영웅 가루 · 강화석 · 장비 · 골드 묶음, 가격은 골드나 다이아). `fan.rs`로 결정론적이다.
  - `G.Fan.shopBuy(fan, slot, now)` — 한 칸 한 번
  - `G.Fan.shopRefresh(fan, now)` — 하루 무료 1회, 그 뒤 다이아
- 우편
  - `G.Fan.mailSend(fan, {key, vars, rewards, now})`, `G.Fan.mailList(fan)`
  - `G.Fan.mailClaim(fan, id)`, `G.Fan.mailClaimAll(fan)` — 보상이 있는 우편만
  - `G.Fan.mailDelete(fan, id)` — 읽고 받은 것만
  - 우편 100통이 넘으면 오래된 받은 우편부터 지운다.
- 가짜 운영 공지 우편(점검 사과문 등): 데이터 표에 몇 개를 두고, 특정 시점(첫 실행, 5장 도달 등)에 보낸다.
- 상점 물건은 되팔 수 없다(Review Focus 5).

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `shop_rotates_8h`
  - `shop_buy_once`
  - `shop_refresh_free_then_dia`
  - `mail_claim_once` · `mail_claim_all`
  - `mail_cap_100`
  - `welcome_mail_on_new_game`
  - `save_compat_shop_mail`
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): 상점 · 우편`

### Task 6: VIP · 가짜 결제 소품

**Files:**
- Create: `src/fantasy/vip.js`
- Modify: `supply.js`(VIP 보급함 상한 +시간 · 긴급 보급 +회수), `sim.js`(VIP 배속 해금 표시만), `save.js`, `index.html`, `test/helpers.js`
- Test: `test/fan_vip.test.js`

**Interfaces:**
- `G.Fan.VIP` — 0~15 등급 표 `{exp, perks:{supplyH, rushExtra, speed3, shopSlots, ...}}`
- `G.Fan.vipLevel(fan)` — `fan.vip.exp`로 계산한다. 정석으로는 늘 0이다.
  - 나중에 트레이너가 붙을 자리: `mods.mul('vip')` / `flag` 대신 값 기능으로 등급을 덮어쓴다. 지금은 `vipLevel(fan, mods)`에 mods 매개변수만 둔다.
- `G.Fan.vipPerks(fan, mods)` — 지금 등급 혜택. `supplyPending`의 상한, `rushCost`의 횟수가 이것을 읽는다(VIP 0이면 1단계 값 그대로).
- `G.Fan.OFFERS` — 가짜 상품 표: 성장 패키지 · 월정액 · 첫 충전 2배 등. 가격은 가짜 원화 · 달러 표기.
- `G.Fan.offerTrigger(fan, event)` — 패배 · 장 도달 · 각성 실패(장수 부족) 등에서 띄울 상품 id를 고른다. 하루 횟수 제한과 「다시 보지 않기」(`fan.vip.mute`)를 지킨다.
- `G.Fan.fakePurchase(fan, offerId) -> {ok:false, err:'fan.offer.err.*'}` — 늘 실패한다. 가짜 오류 문구를 여러 개 돌린다(결제 모듈 연결 실패, 지역 미지원, 점검 중 …).

- [ ] **Step 1: 실패하는 시험을 쓴다**
  - `vip_zero_legit`
  - `vip_perks_affect_supply_and_rush`: exp를 직접 넣었을 때만
  - `offer_trigger_limit_and_mute`
  - `fake_purchase_always_fails_no_state_change`
  - `save_compat_vip`
- [ ] **Step 2 ~ 5**: … 커밋 `feat(fan): VIP 표 · 가짜 결제 소품`

### Task 7: 2단계 화면 ① — 첨탑 · 의뢰 · 유대

**Files:**
- Create: `src/fantasy/view_spire.js`, `src/fantasy/view_quests.js`, `src/fantasy/view_bond.js`(또는 영웅 탭 안의 패널)
- Modify: `src/fantasy/view.js`(탭: 지금 4개에 「모험」 탭 하나를 더해 첨탑 · 의뢰 · 상점 · 임무 · 우편 입구를 모은다), `css/fantasy.css`, 언어 파일

- [ ] **Step 1: 화면을 만든다**
  - **모험 탭**: 입구 카드(잠김 · 빨간 점)
  - **첨탑**: 층 기둥 · 다음 층 적 미리보기 · 권장 전투력 · 도전 → 기존 전투 장면 재사용 → 결과 · 보상. 진영 첨탑 고르기 · 오늘 남은 층
  - **의뢰 게시판**: 목록(등급 · 시간 · 조건 · 보상), 영웅 고르기 · 자동 채우기, 진행 막대, 받기 · 모두 받기, 새로 고침
  - **유대**: 기준 5명 · 칸 목록 · 넣기 · 빼기 · 쿨타임 · 건너뛰기
- [ ] **Step 2: 확인** — `tools/shot.cjs`로 두 폭(420×800, 390×844)에서 위 화면을 찍어 열어 본다. `?dev=1`에서 해금을 강제해도 된다. 콘솔 오류 0.
- [ ] **Step 3: 전체 시험 PASS**
- [ ] **Step 4: 커밋** — `feat(fan): 모험 탭 · 첨탑 · 의뢰 · 유대 화면`

### Task 8: 2단계 화면 ② — 임무 · 업적 · 출석 · 상점 · 우편 · VIP · 결제 팝업

**Files:**
- Create: `src/fantasy/view_tasks.js`, `src/fantasy/view_shop.js`(상점 · VIP · 가짜 상품), `src/fantasy/view_mail.js`
- Modify: `view.js`(자원 막대 옆 우편 · 임무 빨간 점, 출석 팝업을 하루 첫 진입에), `view_battle.js`(패배 뒤 `offerTrigger` 팝업), `css/fantasy.css`, 언어 파일

- [ ] **Step 1: 화면을 만든다**
  - **임무**: 일일 · 주간 목록, 활동 점수 막대와 상자
  - **업적**: 목록
  - **출석**: 30일 달력과 7일 신규 보너스
  - **상점**: 8칸 · 남은 시간 · 새로 고침
  - **VIP**: 등급표와 혜택, "충전" 버튼 → 가짜 오류
  - **결제 팝업**: 가짜 상품 카드, 「다시 보지 않기」
  - **우편함**: 목록 · 읽기 · 받기 · 모두 받기 · 지우기
- [ ] **Step 2: 확인** — 두 폭 스크린샷, 콘솔 오류 0
- [ ] **Step 3: 전체 시험 PASS**
- [ ] **Step 4: 커밋** — `feat(fan): 임무 · 출석 · 상점 · 우편 · VIP 화면`

### Task 9: 밸런스 · 언어 · 마무리

**Files:**
- Modify: `tools/fanbot.js`(새 수입원 사용: 출석 · 임무 상자 · 의뢰 · 상점 · 첨탑 · 유대), `test/fan_i18n.test.js`(새 키 포함 확인), 설계서 3-1 표와 4-22 규칙
- Test: `test/fan_balance.test.js`(봇 연기 시험이 새 시스템과 함께 돈다)

- [ ] **Step 1**: 봇이 새 시스템을 쓰게 하고, `node tools/fanbot.js --days=30 --seeds=1-8`을 돌린다.
- [ ] **Step 2**: 목표(정석 엔딩 7~14일, 벽 "하룻밤")를 벗어나면 2단계 보상 상수만 고친다. 다이아가 순환해서 불어나지 않는지 하루 다이아 수입 · 지출 표로 확인한다(Review Focus 5).
- [ ] **Step 3**: 설계서 3-1 표와 4-22에 바뀐 규칙 · 수치를 기록한다.
- [ ] **Step 4: 전체 시험 PASS**
- [ ] **Step 5: 커밋** — `tools: 2단계 시스템 반영 밸런스`
