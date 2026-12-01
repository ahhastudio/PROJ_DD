'use strict';
// 스킬 부품 — 효과 부품 40종과 스킬 조립 규칙.
// 스킬 하나 = 부품 여러 개. 부품 = {fx, tgt, v?, dur?, n?, p?}. 전투(Task 4)가 FX[fx](bt, src, targets, part)로 처리한다.
(() => {
  const FD = G.FD;

  // 효과 부품 → 설명 키. 매개변수 뜻:
  //   v = 배율(공격력 대비) 또는 비율, dur = 지속 초, n = 횟수, p = 확률(execute는 체력 비율 기준)
  const FX = [
    // 피해
    'dmg',        // v배 피해
    'pierce',     // v배 피해, 방어 절반 무시
    'true_dmg',   // v배 피해, 방어 무시
    'multi_hit',  // v배 피해를 n번
    'splash',     // v배 피해, 대상과 그 옆 칸
    'chain',      // v배 피해가 n번 튕긴다(튕길 때마다 약해짐)
    'execute',    // v배 추가 피해, 대상 체력이 p 이하일 때만
    'burn',       // 초당 v배 화상, dur초
    'poison',     // 초당 v배 독, dur초(회복량도 줄임)
    'bleed',      // 초당 v배 출혈, dur초(움직일수록 아픈 설정)
    'lifesteal',  // dur초 동안 준 피해의 v만큼 회복
    // 회복 · 방어
    'heal',       // v배 회복
    'regen',      // 초당 v배 회복, dur초
    'shield',     // v배 보호막, dur초
    'cleanse',    // 해로운 효과 모두 제거
    'taunt',      // dur초 동안 적이 자신을 노린다
    'reflect',    // dur초 동안 받은 피해의 v를 되돌린다
    'guard',      // dur초 동안 받는 피해 v 감소
    'dodge',      // dur초 동안 회피 확률 +v
    'undying',    // dur초 동안 체력이 1 아래로 내려가지 않는다(전투당 1번)
    // 강화
    'atk_up', 'def_up', 'spd_up', 'crit_up',  // dur초 동안 +v
    'energy_up',  // 에너지 +v(가득 = 1000)
    // 약화 · 제어
    'atk_down', 'def_down', 'spd_down',       // dur초 동안 -v
    'stun',       // dur초 기절(p 있으면 확률)
    'freeze',     // dur초 빙결: 행동 불가 + 에너지가 차지 않는다
    'silence',    // dur초 동안 스킬 · 궁극기 봉인
    'blind',      // dur초 동안 공격이 v 확률로 빗나감
    'mark',       // dur초 동안 받는 피해 +v
    'energy_drain', // 에너지 -v
    'heal_block', // dur초 동안 회복 불가
    'knockback',  // v배 피해 + 뒤로 밀려 dur초 기절
    'dispel',     // 이로운 효과 n개 제거
    // 특수
    'charge',     // 다음 일반 공격이 v배 + 반드시 치명
    'decoy',      // 체력 v배(공격력 대비) 미끼를 세워 dur초 동안 대신 맞게 한다
    'pull',       // 뒷줄 대상을 앞으로 끌어와 dur초 기절
  ];
  FD.SKILL_FX = Object.fromEntries(FX.map(k => [k, 'fan.fx.' + k]));

  // 대상 고르기
  //   적: front(가장 가까운 앞줄) · back(뒷줄 하나) · rand · weak(체력 비율 최저) · strong(공격력 최고)
  //       foes(적 전체) · row_f(적 앞줄 전체) · row_b(적 뒷줄 전체)
  //   아군: self · allies · ally_weak · ally_strong · ally_front · ally_back
  FD.TARGETS = ['front', 'back', 'rand', 'weak', 'strong', 'foes', 'row_f', 'row_b',
    'self', 'allies', 'ally_weak', 'ally_strong', 'ally_front', 'ally_back'];
  // 지속 효과(passive) 발동 시점: 전투 시작 · 일반 공격 · 피격 · 처치 · 체력 50% 이하(1번)
  FD.TRIGGERS = ['start', 'attack', 'hurt', 'kill', 'low'];
  FD.ACTIVE_CD = 8;   // 액티브 기본 쿨타임(초)

  // 키트 문자열을 스킬 목록으로 조립한다.
  //   스킬은 '|'로 나누고 순서는 궁극기 | 액티브 | 지속 | 지속.
  //   부품: fx@tgt 뒤에 *v /dur #n %p.  '~6' = 쿨타임 6초, '!hurt' = 발동 시점.
  //   예: 'dmg@foes*1.8 burn@foes*0.3/6 | ~6 stun@front/2 | !start atk_up@self*0.1/99 | !low guard@self*0.3/8'
  const KINDS = ['ult', 'active', 'passive', 'passive'];
  const PART = /^([a-z_]+)@([a-z_]+)((?:[*/#%][0-9.]+)*)$/;
  const NUM = { '*': 'v', '/': 'dur', '#': 'n', '%': 'p' };
  FD.parsePart = tok => {
    const m = PART.exec(tok);
    if (!m) throw new Error('bad part: ' + tok);
    const part = { fx: m[1], tgt: m[2] };
    for (const [, sym, num] of m[3].matchAll(/([*/#%])([0-9.]+)/g)) part[NUM[sym]] = Number(num);
    return part;
  };
  FD.parseKit = (kit, keyBase, unlock) => kit.split('|').map((src, n) => {
    const sk = { kind: KINDS[n] || 'passive', parts: [] };
    if (keyBase) sk.key = keyBase + '.' + n;
    sk.unlock = unlock ? unlock[n] : 1;
    for (const tok of src.trim().split(/\s+/)) {
      if (tok[0] === '~') sk.cd = Number(tok.slice(1));
      else if (tok[0] === '!') sk.on = tok.slice(1);
      else sk.parts.push(FD.parsePart(tok));
    }
    if (sk.kind === 'active' && !sk.cd) sk.cd = FD.ACTIVE_CD;
    if (sk.kind === 'passive' && !sk.on) sk.on = 'start';
    return sk;
  });

  FD.addTextKeys(FX.map(k => 'fan.fx.' + k));
  FD.addTextKeys(FD.TRIGGERS.map(k => 'fan.on.' + k));
})();
