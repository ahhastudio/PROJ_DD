'use strict';
// 사양 업그레이드(2026-12-03 템포 설계서 「작업 환경 → 사양 업그레이드로 변경」) — 단계 → 화면 효과. DOM 없음(시험 대상).
//   단계 0~8 = Dev.ENV_STAGES: 낡은 PC + 브라운관 → LCD 모니터 → 메모리 → CPU → 그래픽카드 → 와이드 모니터 → 빠른 저장 장치 → 메모리 32GB → 최고 사양.
//   모니터(1 · 5 · 8)는 화면 크기 · CRT를, 사양은 끊김을 줄인다 — 끊김은 메모리(봇 0:20) · CPU(봇 약 0:45)에서 거의 끝나고 그래픽카드에서 0.
//   보이는 것에만 쓴다(그림 프레임 · 멈칫 · CSS 애니메이션 · 창 연출). 클릭 · 입력은 즉시, 게임 계산은 이 파일을 모른다.
//   Spec.look(stage, off)        단계의 효과 묶음(off = 설정 「화면 효과 끄기」: CRT · 끊김 · 축소 끔)
//   Spec.frame(stage, vw, vh, off) 바탕화면이 그려질 자리 { x, y, w, h, full } — 넓은 화면(1200×640 이상)에서만 줄인다
//   Spec.chip(stage, off)        개발 도구 KPI 줄 「내 PC」 칩 글 { stageKey, fps, cls }
//   Spec.drawOk(last, now, fps)  프레임 건너뛰기(0 = 제한 없음)
//   Spec.nextFreeze(now, look, r) 다음 멈칫 { at, until } (r = 0~1 난수) · Spec.frozen(plan, now)
// 그림은 desktop.js(틀 · CRT) · lag.js(프레임 · 멈칫) · css/desktop.css.
G.Spec = G.Spec || {};
(() => {
  const S = G.Spec;
  // fps: 전투 캔버스 등 그림 프레임 상한 · drag: 창 끌기 그림 상한 · steps: CSS 애니메이션 계단 수(0 = 부드럽게)
  // freeze: { min, max, ms } 멈칫 간격(ms) · 길이 · label: 가짜 FPS 표시 · fx: 창 연출(0 수수 · 1 그림자 · 2 조명 띠 · 3 최상)
  S.LOOKS = [
    { crt: true, screen: 'crt', fps: 8, drag: 8, steps: 3, freeze: { min: 8000, max: 16000, ms: 300 }, label: 9, fx: 0 },
    { crt: false, screen: 'lcd', fps: 8, drag: 8, steps: 3, freeze: { min: 8000, max: 16000, ms: 300 }, label: 9, fx: 0 },
    { crt: false, screen: 'lcd', fps: 12, drag: 12, steps: 4, freeze: { min: 16000, max: 32000, ms: 150 }, label: 15, fx: 0 },
    { crt: false, screen: 'lcd', fps: 30, drag: 30, steps: 0, freeze: null, label: 30, fx: 0 },
    { crt: false, screen: 'lcd', fps: 0, drag: 30, steps: 0, freeze: null, label: 60, fx: 1 },
    { crt: false, screen: 'wide', fps: 0, drag: 30, steps: 0, freeze: null, label: 60, fx: 1 },
    { crt: false, screen: 'wide', fps: 0, drag: 0, steps: 0, freeze: null, label: 144, fx: 2 },
    { crt: false, screen: 'wide', fps: 0, drag: 0, steps: 0, freeze: null, label: 165, fx: 2 },
    { crt: false, screen: 'full', fps: 0, drag: 0, steps: 0, freeze: null, label: 240, fx: 3 },
  ];
  // 내 PC 패널의 부품 표(단계마다 바뀐 칸이 빛난다). gpu · cpu 값은 글 키 dev.spec.gpu.<값> · dev.spec.cpu.<값>
  S.PARTS = [
    { mon: '15″ CRT', cpu: 'c1', ram: '4GB', gpu: 'on', disk: 'HDD' },
    { mon: '19″ LCD', cpu: 'c1', ram: '4GB', gpu: 'on', disk: 'HDD' },
    { mon: '19″ LCD', cpu: 'c1', ram: '8GB', gpu: 'on', disk: 'HDD' },
    { mon: '19″ LCD', cpu: 'c4', ram: '8GB', gpu: 'on', disk: 'HDD' },
    { mon: '19″ LCD', cpu: 'c4', ram: '8GB', gpu: 'card', disk: 'HDD' },
    { mon: '27″ 16:9', cpu: 'c4', ram: '8GB', gpu: 'card', disk: 'HDD' },
    { mon: '27″ 16:9', cpu: 'c4', ram: '8GB', gpu: 'card', disk: 'SSD' },
    { mon: '27″ 16:9', cpu: 'c4', ram: '32GB', gpu: 'card', disk: 'SSD' },
    { mon: '32″ 4K', cpu: 'c16', ram: '32GB', gpu: 'top', disk: 'SSD' },
  ];
  S.PART_KEYS = ['mon', 'cpu', 'ram', 'gpu', 'disk'];
  S.MONITOR = S.LOOKS.map((l, i) => i > 0 && l.screen !== S.LOOKS[i - 1].screen);
  S.N = S.LOOKS.length;
  const clampStage = s => (typeof s === 'number' && isFinite(s) ? Math.max(0, Math.min(S.N - 1, Math.floor(s))) : 0);
  S.clampStage = clampStage;

  S.look = (stage, off) => {
    const l = S.LOOKS[clampStage(stage)];
    const o = Object.assign({}, l, { freeze: l.freeze ? Object.assign({}, l.freeze) : null });
    if (off) Object.assign(o, { crt: false, screen: 'full', fps: 0, drag: 0, steps: 0, freeze: null, label: 0 });
    return o;
  };

  // 화면 자리: CRT 4:3(높이 80%) → LCD 4:3(높이 90%) → 와이드(92%) → 전체. 좁은 화면 · 휴대폰은 늘 전체
  S.WIDE = { w: 1200, h: 640 };
  S.frame = (stage, vw, vh, off) => {
    const l = S.look(stage, off), full = { x: 0, y: 0, w: vw, h: vh, full: true };
    if (l.screen === 'full' || !(vw >= S.WIDE.w && vh >= S.WIDE.h)) return full;
    let w, h;
    if (l.screen === 'crt') { h = Math.round(vh * 0.8); w = Math.min(Math.round(h * 4 / 3), Math.round(vw * 0.8)); }
    else if (l.screen === 'lcd') { h = Math.round(vh * 0.9); w = Math.min(Math.round(h * 4 / 3), Math.round(vw * 0.9)); }
    else { w = Math.round(vw * 0.92); h = Math.round(vh * 0.92); }
    return { x: Math.round((vw - w) / 2), y: Math.round((vh - h) / 2), w, h, full: false };
  };

  // 개발 도구 「내 PC」 칩(2026-12-03 설계서): 단계 이름 글 키 · 가짜 FPS(0 = 숨김) · 색 등급(lo · mid · hi)
  S.fpsCls = fps => (fps < 30 ? 'lo' : fps < 100 ? 'mid' : 'hi');
  S.chip = (stage, off) => {
    const st = clampStage(stage), l = S.look(st, off);
    return { stage: st, stageKey: 'dev.env.' + ((G.Dev && G.Dev.ENV_STAGES) || [])[st], fps: l.label, cls: S.fpsCls(l.label) };
  };

  S.drawOk = (last, now, fps) => !(fps > 0) || typeof last !== 'number' || now - last >= 1000 / fps - 0.5;

  S.nextFreeze = (now, look, r) => {
    const f = look && look.freeze;
    if (!f) return null;
    const at = now + f.min + Math.max(0, Math.min(1, r)) * (f.max - f.min);
    return { at, until: at + f.ms };
  };
  S.frozen = (plan, now) => !!plan && now >= plan.at && now < plan.until;
})();
