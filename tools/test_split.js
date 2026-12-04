'use strict';
// 시험 나누기: node tools/test_split.js fast | balance  (npm run test:fast · npm run test:balance, 전체는 npm test)
//   balance = 봇을 통째로 돌리는 느린 시뮬레이션 · 밸런스 시험(파일 하나 20초 넘게). 밸런스는 프로젝트 끝에 한 번만 잰다 — 작업 중에는 fast만.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const SLOW = ['balance.test.js', 'dev_balance.test.js', 'fan_balance.test.js', 'fan_automgr.test.js'];
const mode = process.argv[2];
if (mode !== 'fast' && mode !== 'balance') { console.error('usage: node tools/test_split.js fast|balance'); process.exit(2); }
const dir = path.join(__dirname, '..', 'test');
const all = fs.readdirSync(dir).filter(f => f.endsWith('.test.js')).sort();
const pick = all.filter(f => SLOW.includes(f) === (mode === 'balance')).map(f => path.join('test', f));
const r = spawnSync(process.execPath, ['--test', ...pick], { stdio: 'inherit', cwd: path.join(__dirname, '..') });
process.exit(r.status == null ? 1 : r.status);
