'use strict';
// LAYERLAB 뼈대 · 곡선을 file://에서도 읽히는 스크립트로 묶는다: node tools/ll_pack.js
// assets/ll/chars/rig.json + anims.json → assets/ll/chars/rig.js (G.FanArt.RIG · G.FanArt.ANIMS).
// 결과물은 유료 에셋에서 나온 것이라 assets/ll/ 안(.gitignore)에 둔다 — 커밋하지 않는다.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'assets/ll/chars');
const rig = fs.readFileSync(path.join(dir, 'rig.json'), 'utf8'), anims = fs.readFileSync(path.join(dir, 'anims.json'), 'utf8');
JSON.parse(rig); JSON.parse(anims); // 깨진 JSON이면 여기서 멈춘다
const out = "'use strict';\n// tools/ll_pack.js가 만든 파일 — 고치지 말 것\nG.FanArt = G.FanArt || {};\nG.FanArt.RIG = " + rig.trim() + ";\nG.FanArt.ANIMS = " + anims.trim() + ";\n";
fs.writeFileSync(path.join(dir, 'rig.js'), out);
console.log('wrote', path.join(dir, 'rig.js'), (out.length / 1024).toFixed(0) + ' KB');
