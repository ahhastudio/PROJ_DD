'use strict';
// 트레이너 기능 정의 — spec §8. 순서 = 트레이너 창의 줄 순서.
// kind: master(主初始化) · toggle(켜고 끔 → flag) · value(켜고 끔 + 배율 칸 → mul)
G.TR = G.TR || {};
G.TR.FEATURES = [
  { id: 'master',        labelKey: 'tr.master',        hotkey: 'Ctrl+F1', cost: 0,   kind: 'master', risk: 0 },
  { id: 'xiuwei',        labelKey: 'tr.xiuwei',        hotkey: 'Num1',    cost: 80,  kind: 'value',  key: 'xiuwei', riskPerX: 0.05, cap0: 2, capMax: 10, capCost: 100 },
  { id: 'roots',         labelKey: 'tr.roots',         hotkey: 'Num2',    cost: 1500, kind: 'toggle', key: 'rootsHeaven', risk: 0.4 },
  { id: 'break100',      labelKey: 'tr.break100',      hotkey: 'Num3',    cost: 1000, kind: 'toggle', key: 'break100', risk: 0.8 },
  { id: 'trib100',       labelKey: 'tr.trib100',       hotkey: 'Num4',    cost: 3000, kind: 'toggle', key: 'trib100', risk: 1.0 },
  { id: 'stones',        labelKey: 'tr.stones',        hotkey: 'Num5',    cost: 200, kind: 'value',  key: 'stones', riskPerX: 0.05, cap0: 2, capMax: 100, capCost: 100 },
  { id: 'pillsInfinite', labelKey: 'tr.pillsInfinite', hotkey: 'Num6',    cost: 800, kind: 'toggle', key: 'pillsInfinite', risk: 0.5 },
  { id: 'speed',         labelKey: 'tr.speed',         hotkey: 'Num7',    cost: 300, kind: 'value',  key: 'speed', riskPerX: 0.1, cap0: 2, capMax: 3, capCost: 200 },
  { id: 'life',          labelKey: 'tr.life',          hotkey: 'Num8',    cost: 0,   kind: 'toggle', key: 'lifeInfinite', risk: 0, locked: true },
];
G.TR.CAP_STEPS = [2, 3, 5, 10, 20, 50, 100];
G.TR.CAP_GROWTH = 3;      // 상한 한 단계 올릴 때마다 비용 ×3
G.TR.LOCK_MS = 60000;      // 탐지되면 강제 차단 시간
G.TR.RISK_DECAY = 2;       // 아무것도 안 켜면 초당 위험 감소
