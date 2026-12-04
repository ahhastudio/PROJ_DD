'use strict';
// 사양 업그레이드(2026-12-03 템포 설계서 「작업 환경 → 사양 업그레이드로 변경」) — 단계 → 화면 연출. DOM 없음(시험 대상).
//   단계 0~8 = Dev.ENV_STAGES: 낡은 PC · 작은 모니터 → 와이드 LCD → 메모리 → CPU → 그래픽카드 → 27″ QHD → 빠른 저장 장치 → 메모리 32GB → 최고 사양.
//   2026-12-04: 「핸드폰이 좋은데 PC가 더 나쁜 건 말이 안 된다」 — CRT · 프레임 제한 · 멈칫(렉)은 모든 단계에서 뺐다.
//   PC는 처음부터 화면 주사율 그대로 돈다. 단계는 「더 좋아 보이는 것」만 늘린다: 화면 크기(모니터 1 · 5 · 8) · 창 연출(fx) · 바탕 화사함 · 가짜 FPS 표시.
//   보이는 것에만 쓴다. 클릭 · 입력은 즉시, 게임 계산은 이 파일을 모른다.
//   Spec.look(stage, off)          단계의 연출 묶음(off = 설정 「화면 효과 끄기」: 작은 화면 · FPS 표시 끔)
//   Spec.frame(stage, vw, vh, off) 바탕화면이 그려질 자리 { x, y, w, h, full } — ?nodesk의 넓은 화면(1200×640 이상)에서만 줄인다
//   Spec.chip(stage, off)          개발 도구 KPI 줄 「내 PC」 칩 글 { stageKey, fps, cls }
//   Spec.phoneFx(desk, pcFx, calm) 핸드폰(방치 용사단) 연출 단계 0~3 — 책상 장면이면 PC 단계와 상관없이 최상, ?nodesk면 PC를 따른다. calm이면 0
// 그림은 desktop.js(틀) · css/desktop.css.
G.Spec = G.Spec || {};
(() => {
  const S = G.Spec;
  // screen: 화면 크기(small 작은 4:3 → lcd 4:3 → wide → full) · label: 가짜 FPS 표시(주사율 맛, 실제 그림은 제한 없음)
  // fx: 창 연출(0 수수 · 1 그림자 · 2 조명 띠 · 3 최상)
  S.LOOKS = [
    { screen: 'small', label: 60, fx: 0 },
    { screen: 'lcd', label: 60, fx: 0 },
    { screen: 'lcd', label: 60, fx: 0 },
    { screen: 'lcd', label: 60, fx: 0 },
    { screen: 'lcd', label: 75, fx: 1 },
    { screen: 'wide', label: 75, fx: 1 },
    { screen: 'wide', label: 144, fx: 2 },
    { screen: 'wide', label: 165, fx: 2 },
    { screen: 'full', label: 240, fx: 3 },
  ];
  S.FX_MAX = 3;
  // 내 PC 패널의 부품 표(단계마다 바뀐 칸이 빛난다). gpu · cpu 값은 글 키 dev.spec.gpu.<값> · dev.spec.cpu.<값>
  S.PARTS = [
    { mon: '17″ LCD', cpu: 'c1', ram: '4GB', gpu: 'on', disk: 'HDD' },
    { mon: '22″ LCD', cpu: 'c1', ram: '4GB', gpu: 'on', disk: 'HDD' },
    { mon: '22″ LCD', cpu: 'c1', ram: '8GB', gpu: 'on', disk: 'HDD' },
    { mon: '22″ LCD', cpu: 'c4', ram: '8GB', gpu: 'on', disk: 'HDD' },
    { mon: '22″ LCD', cpu: 'c4', ram: '8GB', gpu: 'card', disk: 'HDD' },
    { mon: '27″ QHD', cpu: 'c4', ram: '8GB', gpu: 'card', disk: 'HDD' },
    { mon: '27″ QHD', cpu: 'c4', ram: '8GB', gpu: 'card', disk: 'SSD' },
    { mon: '27″ QHD', cpu: 'c4', ram: '32GB', gpu: 'card', disk: 'SSD' },
    { mon: '32″ 4K', cpu: 'c16', ram: '32GB', gpu: 'top', disk: 'SSD' },
  ];
  S.PART_KEYS = ['mon', 'cpu', 'ram', 'gpu', 'disk'];
  S.MONITOR = S.LOOKS.map((l, i) => i > 0 && l.screen !== S.LOOKS[i - 1].screen);
  S.N = S.LOOKS.length;
  const clampStage = s => (typeof s === 'number' && isFinite(s) ? Math.max(0, Math.min(S.N - 1, Math.floor(s))) : 0);
  S.clampStage = clampStage;

  S.look = (stage, off) => {
    const o = Object.assign({}, S.LOOKS[clampStage(stage)]);
    if (off) Object.assign(o, { screen: 'full', label: 0 });
    return o;
  };

  // 화면 자리: 작은 4:3(높이 80%) → LCD 4:3(높이 90%) → 와이드(92%) → 전체. 좁은 화면 · 휴대폰은 늘 전체
  S.WIDE = { w: 1200, h: 640 };
  S.frame = (stage, vw, vh, off) => {
    const l = S.look(stage, off), full = { x: 0, y: 0, w: vw, h: vh, full: true };
    if (l.screen === 'full' || !(vw >= S.WIDE.w && vh >= S.WIDE.h)) return full;
    let w, h;
    if (l.screen === 'small') { h = Math.round(vh * 0.8); w = Math.min(Math.round(h * 4 / 3), Math.round(vw * 0.8)); }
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

  // 핸드폰 연출: 핸드폰은 PC와 다른 기기라 PC 단계와 상관없이 처음부터 최상. 움직임 줄이기 · 「화면 효과 끄기」는 사용자 선택이라 지킨다.
  //   desk = 책상 장면(핸드폰 화면) · pcFx = PC 단계 fx(?nodesk에서 바탕화면 창일 때) · calm = 움직임 줄이기 또는 화면 효과 끄기
  S.phoneFx = (desk, pcFx, calm) => {
    if (calm) return 0;
    if (desk) return S.FX_MAX;
    return typeof pcFx === 'number' && isFinite(pcFx) ? Math.max(0, Math.min(S.FX_MAX, Math.floor(pcFx))) : S.FX_MAX;
  };
})();
