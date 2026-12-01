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
  { id: 'refine100',     labelKey: 'tr.refine100',     minRealm: 1, hotkey: 'Num9',    cost: 1200, kind: 'toggle', key: 'refine100', risk: 0.6 },
  { id: 'noDrop',        labelKey: 'tr.noDrop',        minRealm: 1, hotkey: 'Num0',    cost: 600,  kind: 'toggle', key: 'noDrop', risk: 0.3 },
  { id: 'dropMul',       labelKey: 'tr.dropMul',       minRealm: 1, hotkey: 'Ctrl+Num1', cost: 400, kind: 'value', key: 'drop', riskPerX: 0.1, cap0: 1.2, capMax: 10, capCost: 300 },
  { id: 'oneHit',        labelKey: 'tr.oneHit',        minRealm: 2, hotkey: 'Ctrl+Num2', cost: 2500, kind: 'toggle', key: 'oneHit', risk: 1.2 },
  { id: 'gacha100',      labelKey: 'tr.gacha100',      minRealm: 1, hotkey: 'Ctrl+Num3', cost: 2000, kind: 'toggle', key: 'gacha100', risk: 1.0 },
  { id: 'life',          labelKey: 'tr.life',          minRealm: 0, hotkey: 'Num8',    cost: 0,   kind: 'toggle', key: 'lifeInfinite', risk: 0, locked: true },
];
// 배율 칸 상한 사다리: 초반엔 ×1.2 · ×1.5만, 경지가 오르면 더 높은 칸이 열린다
G.TR.CAP_STEPS = [1.2, 1.5, 2, 3, 5, 10, 20, 50, 100];
G.TR.CAP_REALM = [0, 0, 1, 2, 3, 4, 5, 6, 7];   // CAP_STEPS[i]를 열 수 있는 최소 경지 (炼气 0 … 大乘 7)
G.TR.CAP_GROWTH = 3;      // 상한 한 단계 올릴 때마다 비용 ×3
G.TR.LOCK_MS = 60000;
// 단축키 → 기능 id. 'Num9' = 숫자패드 9, 'Ctrl+Num1' = Ctrl+숫자패드 1. 숫자패드가 없으면 Alt+숫자(Ctrl+Alt+숫자)
G.TR.matchHotkey = e => {
  for (const f of G.TR.FEATURES) {
    const m = /^(Ctrl\+)?(Num(\d)|F(\d+))$/.exec(f.hotkey); if (!m) continue;
    const ctrl = !!m[1];
    if (m[4]) { if (e.code === 'F' + m[4] && !!e.ctrlKey === ctrl) return f.id; continue; }
    if (!!e.ctrlKey !== ctrl) continue;
    if (e.code === 'Numpad' + m[3] && !e.altKey) return f.id;
    if (e.code === 'Digit' + m[3] && e.altKey) return f.id;
  }
  return null;
};      // 탐지되면 강제 차단 시간
G.TR.RISK_DECAY = 2;       // 아무것도 안 켜면 초당 위험 감소
