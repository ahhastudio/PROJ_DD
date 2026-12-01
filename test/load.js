'use strict';
// 브라우저용 클래식 스크립트를 vm 컨텍스트 하나에 순서대로 실행해 G를 돌려준다.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
function load(files) {
  const ctx = vm.createContext({ console, Math, JSON, Date });
  ctx.globalThis = ctx;
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  return ctx.G;
}
// vm 안의 객체는 프로토타입이 달라 deepStrictEqual이 실패한다 → 평범한 값으로 바꿔 비교
const P = x => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
module.exports = { load, ROOT, P };
