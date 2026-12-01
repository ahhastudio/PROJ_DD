'use strict';
// 트레이너 기능 정의 — spec §8. 순서 = 트레이너 창의 줄 순서.
// kind: master(主初始化) · toggle(켜고 끔 → flag) · value(켜고 끔 + 배율 칸 → mul)
G.TR = G.TR || {};
G.TR.FEATURES = [
  { id: 'master',        labelKey: 'tr.master',        minRealm: 0, hotkey: 'Ctrl+F1', cost: 0,   kind: 'master', risk: 0 },
  { id: 'xiuwei',        labelKey: 'tr.xiuwei',        minRealm: 0, hotkey: 'Num1',    cost: 80,  kind: 'value',  key: 'xiuwei', riskPerX: 0.05, cap0: 1.2, capMax: 100, capCost: 100 },
  { id: 'roots',         labelKey: 'tr.roots',         minRealm: 1, hotkey: 'Num2',    cost: 1500, kind: 'value', key: 'rootGrade', risk: 0.3, riskPerX: 0.2, cap0: 1, capMax: 3, capCost: 2000, steps: [1, 2, 3], stepRealm: [1, 2, 3] },
  { id: 'break100',      labelKey: 'tr.break100',      minRealm: 1, hotkey: 'Num3',    cost: 1000, kind: 'toggle', key: 'break100', risk: 0.8 },
  { id: 'trib100',       labelKey: 'tr.trib100',       minRealm: 2, hotkey: 'Num4',    cost: 3000, kind: 'toggle', key: 'trib100', risk: 1.0 },
  { id: 'stones',        labelKey: 'tr.stones',        minRealm: 0, hotkey: 'Num5',    cost: 200, kind: 'value',  key: 'stones', riskPerX: 0.05, cap0: 1.2, capMax: 100, capCost: 100 },
  { id: 'pillsInfinite', labelKey: 'tr.pillsInfinite', minRealm: 1, hotkey: 'Num6',    cost: 800, kind: 'toggle', key: 'pillsInfinite', risk: 0.5 },
  { id: 'speed',         labelKey: 'tr.speed',         minRealm: 1, hotkey: 'Num7',    cost: 300, kind: 'value',  key: 'speed', riskPerX: 0.1, cap0: 1.2, capMax: 10, capCost: 200 },
  { id: 'life',          labelKey: 'tr.life',          minRealm: 0, hotkey: 'Num8',    cost: 0,   kind: 'toggle', key: 'lifeInfinite', risk: 0, locked: true },
];
// 배율 칸 상한 사다리: 초반엔 ×1.2 · ×1.5만, 경지가 오르면 더 높은 칸이 열린다
G.TR.CAP_STEPS = [1.2, 1.5, 2, 3, 5, 10, 20, 50, 100];
G.TR.CAP_REALM = [0, 0, 1, 2, 3, 4, 5, 6, 7];   // CAP_STEPS[i]를 열 수 있는 최소 경지 (炼气 0 … 大乘 7)
G.TR.CAP_GROWTH = 3;      // 상한 한 단계 올릴 때마다 비용 ×3
G.TR.LOCK_MS = 60000;      // 탐지되면 강제 차단 시간
G.TR.RISK_DECAY = 2;       // 아무것도 안 켜면 초당 위험 감소
