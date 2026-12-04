'use strict';
// 금지어 검사 도우미 — 금지어 자체는 저장소에 두지 않고 해시만 둔다.
//   항목 = '글자수.해시' (해시 = 소문자 낱말의 SHA-256 앞 16자리). 글자수는 어느 길이의 조각을 해시할지 정하는 데만 쓴다.
//   새 금지어 항목 만들기: node -e "console.log(require('./test/banned_terms').entry('낱말'))"
// 검사 방식:
//   sub  — 글 안의 「부분 문자열」로 찾는다. 글을 낱말(글자 · 숫자 · 작은따옴표의 연속)로 나누고, 낱말마다 금지어 길이의
//          모든 조각을 해시한다. 띄어쓰기가 든 금지어는 붙어 있는 두 낱말을 한 칸 띄어 이은 글에서 공백을 지나는 조각만 해시한다.
//          (낱말 경계를 넘는 다른 문장 부호는 보지 않는다 — 옛 includes 검사보다 그만큼만 좁다)
//   word — 「온전한 낱말」로 찾는다(영숫자 경계). 낱말 1~3개를 원래 구분자(공백 또는 '.' 하나)로 이은 것을 해시한다.
const crypto = require('crypto');

const hashOf = s => crypto.createHash('sha256').update(String(s).toLowerCase(), 'utf8').digest('hex').slice(0, 16);
const entry = s => [...String(s).toLowerCase()].length + '.' + hashOf(s);

const parse = list => {
  const set = new Set(), lens = new Set();
  for (const e of list) {
    const i = e.indexOf('.'), n = +e.slice(0, i), hsh = e.slice(i + 1);
    set.add(hsh); lens.add(n);
  }
  return { set, lens: [...lens] };
};

// 부분 문자열 검사 → 걸린 해시 목록(중복 없음)
const findSub = (text, list) => {
  const { set, lens } = parse(list), hit = new Set(), seen = new Set();
  const low = String(text).toLowerCase();
  const chunks = low.split(/[^\p{L}\p{N}'’ ]+/u);
  const tryStr = (s, crossAt) => {
    const ch = [...s];
    for (const L of lens) {
      for (let a = 0; a + L <= ch.length; a++) {
        if (crossAt != null && !(a <= crossAt && a + L > crossAt)) continue;   // 공백을 지나는 조각만
        const w = ch.slice(a, a + L).join('');
        if (seen.has(w)) continue;
        seen.add(w);
        const hh = hashOf(w);
        if (set.has(hh)) hit.add(hh);
      }
    }
  };
  for (const c of chunks) {
    const toks = c.split(' ').filter(Boolean);
    for (let i = 0; i < toks.length; i++) {
      tryStr(toks[i]);
      if (i + 1 < toks.length) tryStr(toks[i] + ' ' + toks[i + 1], [...toks[i]].length);
    }
  }
  return [...hit];
};

// 온전한 낱말 검사 → 걸린 해시 목록
const findWord = (text, list) => {
  const { set } = parse(list), hit = new Set();
  const low = String(text).toLowerCase();
  const re = /[a-z0-9]+/g, toks = [];
  let m;
  while ((m = re.exec(low))) toks.push({ w: m[0], s: m.index, e: m.index + m[0].length });
  for (let i = 0; i < toks.length; i++) {
    let s = toks[i].w;
    for (let k = 0; k < 3 && i + k < toks.length; k++) {
      if (k > 0) {
        const sep = low.slice(toks[i + k - 1].e, toks[i + k].s);
        if (sep !== ' ' && sep !== '.') break;
        s += sep + toks[i + k].w;
      }
      const hh = hashOf(s);
      if (set.has(hh)) hit.add(hh);
    }
  }
  return [...hit];
};

module.exports = { hashOf, entry, findSub, findWord };
