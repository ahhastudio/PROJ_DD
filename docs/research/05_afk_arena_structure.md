# 조사: AFK 아레나(剑与远征) 설치 파일로 본 뼈대 (2026-12-01)

대상은 `AFK+Arena_1.207.01_APKPure.xapk`이다(사용자가 받은 파일, 저장소에는 넣지 않음).
- 패키지 이름은 com.lilithgame.hgame.gp, 버전 1.207.01이다.
- 엔진은 Cocos2d-x JS(libcocos2djs.so)다. 일부 화면은 React Native(Hermes)로 만들었고, 소리는 FMOD를 쓴다.
- 데이터 표 596개가 `assets/classic/csvjson/en/*.jsone`에 들어 있다. 모두 **암호화**돼 있어 내용(수치)은 열지 않았고, 암호도 풀지 않는다.
- 아래 분석은 **표 이름**과 화면 폴더 이름(`res/uieditor/*`, 파일 수)에서 읽은 것이다. 각 표의 뜻풀이는 공개 위키와 내 기억으로 맞춘 추정이다.
- 구조를 공부하는 용도로만 쓴다. 수치, 그림, 문구는 가져오지 않는다.

## 1. 핵심 뼈대 (게임의 몸통, 표 30여 개)

| 묶음 | 표 이름 | 뜻 (추정) |
|---|---|---|
| 영웅 | Unit · UnitQualityLevel · UnitDuty · UnitTag · UnitGS · UnitStoryBook | 영웅 기본값, 등급(승급 단계), 역할(탱·딜·힐·보조), 진영 태그, 전투력, 영웅 이야기 |
| 스킬 | Skill · SkillBuffDesc | 스킬과 버프 설명 |
| 진형 | Troop · TroopType · ParamTeamMode | 출전 진형(앞줄·뒷줄), 모드별 팀 규칙 |
| 장비 | Equip · EquipQuality · EquipEnhancement · EquipJob · EquipSuit | 장비, 품질, 강화, 직업별 장비, 세트 |
| 공명 | EquipResonate · resonate(화면) | "공명 수정": 상위 5명 레벨을 나머지가 공유 |
| 유물 · 문장 | Artifact · Emblem · Pet | 팀 전체 유물, 시그니처 성장 재료, 펫 |
| 캠페인 | Stage · StageChapter · Boss | 장(챕터) → 스테이지, 보스 |
| 탑 | StageTowerRes · tower(화면) | 왕의 탑 + 진영 탑 |
| 뽑기 | TavernPool · HyperGacha · Starland · Divination · Signature | 주점 뽑기 풀, 특별 뽑기, 별자리 선택 뽑기, 운세 |
| 재화 | Currency · Item · ItemSort · Shop | 재화와 아이템, 상점 |
| 진행 해금 | ParamOpenCondition · TutorialStep · GuideFail | 시스템 해금 조건, 튜토리얼, 막혔을 때 안내 |
| 할 일 | TaskLine · TaskTarget · Achievement · BattleStatsTask | 일일·주간 임무, 업적 |

## 2. 반복 콘텐츠 (핵심 다음 단계)

| 이름 | 위키 이름 (추정) | 구조 |
|---|---|---|
| MazeMap · MazeCellType · maze(55) | 비밀 미궁(Arcane Labyrinth) | 칸을 골라 가는 로그라이크 층, 체력이 다음 전투로 이어짐, 유물 고르기 |
| Bounty* · bounty | 현상금 게시판 | 영웅을 파견하는 타이머 임무(방치 파견) |
| Raid* | 레이드 / 이벤트 보스 | 피해량으로 순위 |
| Challenge · trial | 시련 | 정해진 조건으로 퍼즐처럼 싸우는 스테이지 |
| Infinite* (164) | 끝없는 시련 / 심연 | 무한 층, 시즌제 |
| Book* | 이야기 책 | 스토리 |
| Homeland* · homeland(101) | 영지 / 집 | 꾸미기, 수집 |
| Totem* | 토템 | 계정 전체 성장 |

## 3. 운영 · 과금 · 온라인 (본체보다 훨씬 큼)

- **이벤트(Act*, event 화면 1,620개)**: 표의 약 40%를 차지한다. 낚시, 농장, 요리, 탐정, 할로윈, 무역 같은 기간 한정 미니게임이다.
- **과금**: ChargeGoods*, ChargeTrigger(상황에 맞춰 뜨는 상품), ImpulseGift(충동 구매 선물), BattlePass, Fund, Privilege, VIPPerkDesc, BackflowChargeGuide(복귀 유저 결제 안내)가 있다. charge 화면만 228개다.
- **온라인 경쟁 · 협동**: PvP 아레나(Champion, TopArena, RTPvp, IdlePvp), 길드(Guild*, GuildBoss, GuildHunt), 진영 전쟁 SLG(War* 화면 469개, SLG*, GVG*, CampPvp), 멘토 시스템이 있다.

## 4. 우리 게임에 주는 뜻

1. **몸통은 작다.** 영웅 · 등급 · 장비 · 진형 · 캠페인 · 탑 · 뽑기 · 방치 보상, 이 정도가 게임의 뼈대다. 나머지 대부분은 매일 접속시키고 결제시키기 위한 운영 장치다.
2. **5달러 싱글 게임은 1~2절만 만들면 된다.** 3절(이벤트, PvP, 길드, 과금)은 만들지 않는다. 과금 화면은 "패러디 소품"으로 몇 개만 둔다. 예를 들면 트레이너로 깨부수는 가짜 결제창, "VIP 12 전용" 잠금 같은 것들이다.
3. **트레이너와 이어지는 벽**도 뼈대 안에 이미 있다.
   - 등급 승급(UnitQualityLevel)에 중복 카드가 필요하다.
   - 뽑기 풀(TavernPool)의 확률이 낮다.
   - 방치 보상에 상한이 있다.
   - 탑과 캠페인 스테이지 사이에 전투력(UnitGS) 차이로 생기는 벽이 있다.
4. **반복 콘텐츠 하나를 고른다면 미궁(Maze)이 가장 잘 맞는다.** 칸 고르기 로그라이크라 "진짜 결정"이 생기고(04_party_idle.md 교훈 2), 판마다 다르게 흘러간다.
