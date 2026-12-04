'use strict';
// 판타지 「방치 용사단」 기본 데이터 — 진영 · 상성 · 진영 보너스 · 역할 · 유형 · 등급 · 각성 사다리 · 재화.
// 수치 기준은 설계서 4-22. 이름은 모두 언어 파일(fan.*)에 둔다.
G.FD = G.FD || {};
(() => {
  const FD = G.FD;

  // 세계: 큰 바다를 둘러싼 네 지방 + 어디에도 속하지 않는 떠돌이.
  //   tide  = 조수 연합(항구 · 뱃사람)   cog   = 태엽 공방(발명가 · 기계)
  //   dune  = 모래 상단(사막 대상)       frost = 서리 고원(산악 부족)
  // 상성 순환: tide > cog(바닷물이 톱니를 녹슬게 한다) > dune(태엽 수레가 사막을 건넌다)
  //          > frost(열사가 서리를 녹인다) > tide(서리가 바다를 얼린다)
  FD.BASE_FACTIONS = ['tide', 'cog', 'dune', 'frost'];
  FD.FACTIONS = FD.BASE_FACTIONS.concat(['wanderer']);
  FD.FACTION_META = {
    tide:     { color: '#1f8f86', symbol: 'wave' },
    cog:      { color: '#c0703a', symbol: 'gear' },
    dune:     { color: '#d8b45a', symbol: 'dune' },
    frost:    { color: '#8fb0e0', symbol: 'flake' },
    wanderer: { color: '#8a8478', symbol: 'compass' },
  };
  // 상성이면 피해 +30%, 명중 +15%
  FD.ADV = { dmg: 0.30, hit: 0.15 };
  // 떠돌이는 상성이 없다(이기지도 지지도 않는다)
  FD.advantage = (atk, def) => {
    const i = FD.BASE_FACTIONS.indexOf(atk), j = FD.BASE_FACTIONS.indexOf(def);
    if (i < 0 || j < 0) return 0;
    return (i + 1) % 4 === j ? 1 : 0;
  };

  // 진영 보너스(공격/체력 비율) — 두 명부터 붙는다:
  //   2명 5/5 · 2+2 8/8 · 3명 12/12 · 3+2 16/16 · 4명 18/24 · 5명 24/30
  FD.TEAM_BONUS = [
    { top: 5, next: 0, atk: 0.24, hp: 0.30 },
    { top: 4, next: 0, atk: 0.18, hp: 0.24 },
    { top: 3, next: 2, atk: 0.16, hp: 0.16 },
    { top: 3, next: 0, atk: 0.12, hp: 0.12 },
    { top: 2, next: 2, atk: 0.08, hp: 0.08 },
    { top: 2, next: 0, atk: 0.05, hp: 0.05 },
  ];
  const bonusOf = counts => {
    const c = counts.slice().sort((a, b) => b - a);
    const r = FD.TEAM_BONUS.find(b => c[0] >= b.top && c[1] >= b.next);
    return r ? { atk: r.atk, hp: r.hp } : { atk: 0, hp: 0 };
  };
  // 떠돌이는 아무 진영으로나 친다 → 가장 좋은 배치를 고른다(최대 4^5 = 1024가지)
  FD.teamBonus = factions => {
    const base = [0, 0, 0, 0];
    let wild = 0;
    for (const f of factions || []) {
      if (f === 'wanderer') wild++;
      else { const i = FD.BASE_FACTIONS.indexOf(f); if (i >= 0) base[i]++; }
    }
    let best = bonusOf(base);
    const go = (left, c) => {
      if (!left) { const b = bonusOf(c); if (b.atk + b.hp > best.atk + best.hp) best = b; return; }
      for (let i = 0; i < 4; i++) { c[i]++; go(left - 1, c); c[i]--; }
    };
    if (wild) go(wild, base.slice());
    return { atk: best.atk, hp: best.hp };
  };

  // 진형: 앞줄 2 · 뒷줄 3. 앞줄이 먼저 맞는다.
  FD.FRONT = [0, 1];
  FD.BACK = [2, 3, 4];

  // 역할과 능력치 유형. 장비는 유형 전용이다(str 판금 · agi 가죽 · int 천).
  FD.ROLES = ['tank', 'warrior', 'ranger', 'mage', 'support'];
  FD.TYPES = ['str', 'agi', 'int'];
  // 역할별 1레벨 기본 능력치(등급 배율 · 영웅별 흔들림은 data_heroes에서)
  FD.ROLE_BASE = {
    tank:    { hp: 1500, atk: 60,  def: 50, spd: 90 },
    warrior: { hp: 1100, atk: 100, def: 35, spd: 100 },
    ranger:  { hp: 850,  atk: 115, def: 22, spd: 110 },
    mage:    { hp: 800,  atk: 125, def: 20, spd: 95 },
    support: { hp: 900,  atk: 80,  def: 28, spd: 105 },
  };

  // 등급: r 6 · sr 10 · ssr 32 · wanderer 12. maxTier = 오를 수 있는 마지막 각성 단계(TIERS 인덱스).
  FD.RARITIES = ['r', 'sr', 'ssr', 'wanderer'];
  FD.RARITY = {
    r:        { mul: 0.80, maxTier: 3 },   // 노련(110)까지
    sr:       { mul: 0.90, maxTier: 5 },   // 대장(150)까지
    ssr:      { mul: 1.00, maxTier: 12 },
    wanderer: { mul: 1.08, maxTier: 12 },  // 장수 규칙은 같고 얻기가 더 어렵다
  };

  // 각성(awaken) 사다리: 9단계 + ★1~4. cap = 최대 레벨.
  // copies = 그 단계로 올리는 데 드는 같은 영웅 장수. 처음 얻은 1장은 영웅 자체라 세지 않는다.
  // 단계 1~7은 20레벨씩 1장, 정점은 40레벨에 3장, ★는 3장씩(레벨은 그대로, 능력치만).
  // 누적: 정점(인덱스 8)까지 10장, ★4까지 22장. ★ 위의 레벨(230 초과)은 열지 않는다.
  FD.TIERS = [
    { id: 'rookie',   cap: 50,  copies: 0, star: 0 },
    { id: 'trained',  cap: 70,  copies: 1, star: 0 },
    { id: 'adept',    cap: 90,  copies: 1, star: 0 },
    { id: 'seasoned', cap: 110, copies: 1, star: 0 },
    { id: 'veteran',  cap: 130, copies: 1, star: 0 },
    { id: 'captain',  cap: 150, copies: 1, star: 0 },
    { id: 'champion', cap: 170, copies: 1, star: 0 },
    { id: 'paragon',  cap: 190, copies: 1, star: 0 },
    { id: 'apex',     cap: 230, copies: 3, star: 0 },
    { id: 'star1',    cap: 230, copies: 3, star: 1 },
    { id: 'star2',    cap: 230, copies: 3, star: 2 },
    { id: 'star3',    cap: 230, copies: 3, star: 3 },
    { id: 'star4',    cap: 230, copies: 3, star: 4 },
  ];

  // 화면용 별 표시: 앞 8단계는 두 단계씩 한 색(b0 회색 · b1 초록 · b2 파랑 · b3 보라)에 별 1~2개, 정점은 금색 별 3개, ★1~4는 붉은 별 1~4개
  FD.tierLook = i => {
    const t = FD.TIERS[i] || FD.TIERS[0];
    if (t.star) return { band: 'star', n: t.star };
    if (t.id === 'apex') return { band: 'apex', n: 3 };
    return { band: 'b' + Math.floor(i / 2), n: (i % 2) + 1 };
  };

  // 스킬: 레벨 1 · 10 · 30 · 70에 하나씩 열리고, 25레벨마다 스킬 레벨 +1
  FD.SKILL_UNLOCK = [1, 10, 30, 70];
  FD.SKILL_LV_STEP = 25;

  // 재화
  //   gold 골드 · xp 영웅 경험치 · dust 각성 가루(레벨 구간 돌파) · dia 다이아
  //   flyer 모집 전단(모집 1회권) · badge 모집 증표(120개 → 영웅 1명 지명) · stone 강화석(장비 별)
  // 3단계: coin 탐사 주화 · trophy 사냥 전리품 · medal 결투 메달 · treat 동반수 먹이 · ess1~3 애장 정수(+1~10 · +11~20 · +21~30)
  FD.CURRENCIES = ['gold', 'xp', 'dust', 'dia', 'flyer', 'badge', 'stone', 'coin', 'trophy', 'medal', 'treat', 'ess1', 'ess2', 'ess3'];

  // 화면 글자 키(각 데이터 파일이 덧붙인다)
  FD._textKeys = [];
  FD.addTextKeys = keys => { for (const k of keys) FD._textKeys.push(k); };
  FD.textKeys = () => [...new Set(FD._textKeys)];
  FD.addTextKeys(FD.FACTIONS.flatMap(f => ['fan.fac.' + f, 'fan.fac.' + f + '.d']));
  FD.addTextKeys(FD.ROLES.map(r => 'fan.role.' + r));
  FD.addTextKeys(FD.TYPES.map(t => 'fan.type.' + t));
  FD.addTextKeys(FD.RARITIES.map(r => 'fan.rar.' + r));
  FD.addTextKeys(FD.TIERS.map(t => 'fan.step.' + t.id));
  FD.addTextKeys(FD.CURRENCIES.map(c => 'fan.cur.' + c));
  FD.addTextKeys(['fan.title', 'fan.awaken']);
})();
