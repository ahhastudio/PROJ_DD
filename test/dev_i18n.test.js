'use strict';
// 개발 메타 언어 완결성 · 브랜드 단어 금지 (Task 15)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { loadAll } = require('./helpers');
const ROOT = path.join(__dirname, '..');
const G = loadAll();

function need() {
  const keys = new Set(['dev.title', 'dev.name', 'app.devtools', 'mp.f.gameSpeed', 'mp.f.gameSpeed.d', 'mp.src.dev', 'mp.why.develop', 'mp.why.broken',
    'dev.off.title', 'dev.off.sub', 'dev.off.money', 'dev.off.dev', 'dev.off.devNone', 'guide.openGame', 'guide.openDev', 'guide.buyClock', 'guide.assignSpeed', 'guide.turnOnSpeed']);
  for (const n of G.Dev.NODES) { keys.add('dev.n.' + n.id); keys.add('dev.n.' + n.id + '.d'); }
  for (const e of G.Dev.EVENTS) {
    keys.add('dev.ev.' + e.id); keys.add('dev.ev.' + e.id + '.d');
    for (const k of ['a', 'b', 'ra', 'rb']) keys.add('dev.ev.' + e.id + '.' + k);
  }
  for (let s = 1; s <= 5; s++) { keys.add('dev.mail.stage' + s); keys.add('dev.mail.stage' + s + '.b'); }
  for (const k of ['kicker', 'title.a', 'title.b', 'stats', 'next', 'nextNote', 'knowhow', 'keep', 'reopen']) keys.add('dev.end.' + k);
  for (const k of ['time', 'done', 'earned', 'peak', 'nodes', 'patch', 'events']) keys.add('dev.end.st.' + k);
  for (const k of ['patch', 'patchNone', 'notice']) keys.add('dev.mail.' + k);
  for (const f of G.MP.FEATURES) if (f.labelKey) { keys.add(f.labelKey); keys.add(f.descKey); }
  for (const f of fs.readdirSync(path.join(ROOT, 'src/dev')).filter(n => n.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(ROOT, 'src/dev', f), 'utf8');
    // 고정 글 키 + 조건 · 게이트 키 (key: 'dev.cond.x')
    for (const m of src.matchAll(/\bG\.t\(\s*(['"`])([^'"`$]+)\1/g)) if (!m[2].endsWith('.') && !/\.r$/.test(m[2])) keys.add(m[2]);
    for (const m of src.matchAll(/key:\s*'(dev\.(?:cond|gate)\.[A-Za-z.]*[A-Za-z])'/g)) keys.add(m[1]);
  }
  for (const k of Object.keys(G.LANG.ko)) if (/^dev\.(cond|gate)\./.test(k)) keys.add(k);
  return keys;
}

test('dev_keys_ko_en', () => {
  const keys = need();
  assert.ok(keys.size > 200, 'too few keys: ' + keys.size);
  for (const lang of ['ko', 'en', 'zh']) {
    const miss = [...keys].filter(k => !(k in G.LANG[lang]) || G.LANG[lang][k] === '');
    assert.deepEqual(miss, [], lang + ' missing: ' + miss.slice(0, 10).join(', '));
  }
  for (const k of keys) assert.equal(G.LANG.zh[k], G.LANG.en[k], 'zh must equal en: ' + k);
  // 모든 dev.* · mp.* 키가 세 언어에 같이 있다
  for (const k of Object.keys(G.LANG.ko)) if (/^dev\./.test(k)) assert.ok(k in G.LANG.en, 'en lacks ' + k);
});

// 실제 트레이너 앱 · 게임사 · 게임 이름 금지 (소문자, 단어 경계)
const BANNED = ['wemod', 'we mod', 'fling', 'cheat engine', 'cheatengine', 'plitch', 'megadev', 'trainer.exe',
  'nexon', 'netmarble', 'ncsoft', 'kakao games', 'supercell', 'riot games', 'tencent', 'mihoyo', 'hoyoverse', 'com2us', 'smilegate',
  'genshin', 'raid shadow', 'afk arena', 'maplestory', 'clash of clans', 'cookie run', 'epic seven', 'summoners war', 'google play', 'app store'];
const banRe = b => new RegExp('(^|[^a-z0-9])' + b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])');

test('dev_no_brand_words', () => {
  const files = [];
  for (const f of fs.readdirSync(path.join(ROOT, 'src/dev'))) files.push(path.join(ROOT, 'src/dev', f));
  for (const f of fs.readdirSync(path.join(ROOT, 'src/lang'))) files.push(path.join(ROOT, 'src/lang', f));
  files.push(path.join(ROOT, 'css/dev.css'));
  for (const f of files) {
    const s = fs.readFileSync(f, 'utf8').toLowerCase();
    for (const b of BANNED) assert.ok(!banRe(b).test(s), path.basename(f) + ' contains banned: ' + b);
  }
});

test('brand_ban_uses_word_boundaries', () => {
  assert.ok(banRe('fling').test('a fling here'));
  assert.ok(!banRe('fling').test('flinging and fling-less'.replace('fling-less', 'flingless')));
  assert.ok(!banRe('fling').test('overflings'));
});
