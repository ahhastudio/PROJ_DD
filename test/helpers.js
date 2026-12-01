'use strict';
// 시험 공용 도우미. 이후 Task가 필요한 것을 덧붙인다.
const fs = require('fs'), path = require('path');
const { load, ROOT, P } = require('./load');
// index.html과 같은 순서 (DOM 없는 파일만)
const ORDER = ['src/core/ns.js', 'src/core/i18n.js', 'src/lang/zh.js', 'src/lang/ko.js', 'src/lang/en.js',
  'src/xiuxian/data_realms.js', 'src/xiuxian/data_roots.js', 'src/xiuxian/data_techniques.js', 'src/xiuxian/data_items.js',
  'src/xiuxian/data_events.js', 'src/xiuxian/sim.js', 'src/xiuxian/breakthrough.js', 'src/xiuxian/activity.js',
  'src/xiuxian/market.js', 'src/trainer/features.js', 'src/trainer/trainer.js', 'src/core/clock.js', 'src/core/save.js'];
const loadAll = () => load(ORDER.filter(f => fs.existsSync(path.join(ROOT, f))));
module.exports = { load, P, loadAll, ORDER };
