# 그림 목록 (1단계: 바탕화면 · 수선 창 · 트레이너)

Codex로 생성한다. 파일은 `assets/img/` 아래 **아래 이름 그대로** 저장하면 게임이 자동으로 읽는다. 없는 파일은 자리표시 그림으로 대신 돈다 — 순서 상관없이 하나씩 채워 넣어도 된다.

## 0. 공통 규칙

### 0-1. 방식: "살아 있는 정지화"
프레임 애니메이션은 쓰지 않는다(AI 그림은 프레임마다 모양을 맞추기 어렵다). 대신 **정지 그림을 코드로 움직인다**:
- 배경은 **층(먼 · 중간 · 가까운)으로 나눠** 그리고, 안개가 흐르고 층마다 살짝 다르게 움직여 깊이감을 낸다.
- 주인공은 숨쉬기(아주 작은 확대 · 축소)와 기운 빛 깜빡임.
- 돌파 · 부상은 별도 그림 없이 **지금 경지 주인공 그림 + 효과**(빛 폭발 · 흔들림 · 색 빠짐)로 표현.
- 파티클(영기 · 꽃잎 · 빗줄기), 번개 번쩍임, 먹물 번지듯 장면 전환.

### 0-2. 공통 스타일 문구 — 모든 프롬프트 앞에 붙인다

```
Traditional Chinese ink wash painting (shuimo), xianxia cultivation theme.
Soft ink bleeding on rice paper, light muted color washes (indigo, celadon, ochre, vermilion accents),
generous empty space, elegant brush strokes, calm mystical mood.
No text, no letters, no calligraphy, no seal stamps, no logos, no watermark, no frame.
```

### 0-3. 규격

| 종류 | 크기 | 배경 | 형식 |
|---|---|---|---|
| 배경 먼 층(`*_far`) | 1920×1080 | 불투명 | PNG/JPG |
| 배경 중간 · 가까운 층(`*_mid`, `*_near`) | 1920×1080 | **투명** | PNG |
| 주인공(`char_`) | 1024×1024 | **투명** | PNG |
| 돌파 CG(`cg_`) | 1920×1080 | 불투명 | PNG/JPG |
| 요수(`beast_`) | 1024×1024 | **투명** | PNG |
| 아이템 아이콘(`icon_`) | 512×512 | **투명** | PNG, 가운데 정렬, 테두리 10% 여백 |
| 바탕화면 아이콘(`desk_`) | 512×512 | **투명** | PNG |
| 효과(`fx_`) | 표 참고 | **투명** | PNG |

- 투명 PNG는 프롬프트 끝에 `transparent background, isolated subject, PNG` 를 붙인다.
- 한 장에 하나씩 만든다(여러 개를 한 장에 그리면 잘라야 한다).
- **같은 묶음은 한 세션에서 연달아** 만들고, 첫 결과가 마음에 들면 이후 프롬프트에 `same style and palette as the previous image` 를 붙인다. 특히 **경지별 주인공 9장은 같은 인물**이어야 하므로 첫 장(`char_realm_0`)을 기준 이미지로 계속 첨부한다.
- 배경의 세 층은 **같은 장면을 층별로 분리**한 것이다. 먼 층을 먼저 만들고, 그 이미지를 첨부한 채 중간 · 가까운 층을 만든다.
- **금지**: 글자 · 낙관(붉은 도장) · 실존 작품 캐릭터(범인수선전 · 귀곡팔황 등) 닮게 만들기 · 실존 트레이너 로고.
- 스팀 출시 때 **AI 생성 콘텐츠 공개**가 필요하다(Steamworks 콘텐츠 설문).

### 0-4. 아이템 그림 찾는 순서 (나중에 늘리기 쉽게)
게임은 아이템마다 **`icon_<아이템id>.png` → 없으면 종류 그림(아래 5장)** 순서로 찾는다. 예: 축기단은 `icon_zhujidan.png`가 있으면 그것, 없으면 `icon_pill_break.png`. 나중에 개별 아이콘을 만들면 파일만 넣으면 된다(아이템 id 목록은 개발 후 이 문서 끝에 추가).

---

## 1. 바탕화면 (6장)

| 파일 | 내용 | 프롬프트 (공통 스타일 뒤에) |
|---|---|---|
| `bg_desktop.png` | 가짜 PC 바탕화면 배경. 아이콘 · 창이 올라가므로 가운데가 비고 어둡지 않게 | `Wide misty mountain landscape at dawn, distant peaks fading into fog, a few pine trees in the lower corners, very large empty sky area in the center, desktop wallpaper composition, low contrast.` |
| `desk_xiuxian.png` | 「修仙挂机」 게임 아이콘 | `App icon: a small cultivator meditating cross-legged on a floating rock, swirling white qi around him, simple bold silhouette, readable at small size, transparent background.` |
| `desk_trainer.png` | 「风铃夜影修改器」 아이콘 | `App icon: a crescent moon with a small wind chime hanging from it, a faint glowing circuit pattern drawn in ink inside the moon, mysterious and slightly mischievous, simple bold shape, transparent background.` |
| `desk_dungeon.png` | 「地下城(准备中)」 | `App icon: a stone dungeon gate in a cliff, dark entrance, simple bold silhouette, transparent background.` |
| `desk_defense.png` | 「塔防(准备中)」 | `App icon: an ancient watchtower on a wall with a glowing talisman on top, simple bold silhouette, transparent background.` |
| `desk_start.png` (256×256) | 작업 표시줄 시작 단추 | `Small round button icon: a yin-yang inspired swirl made of ink and mist, minimal, transparent background.` |

---

## 2. 수선 창 배경 (4장면 × 3층 = 12장) — 경지에 따라 바뀜

주인공은 **화면 아래 가운데**에 선다. 모든 층에서 그 자리를 비운다.

### 2-1. 동굴 동부 — 炼气 ~ 筑基
| 파일 | 프롬프트 |
|---|---|
| `bg_cave_far.png` | `Interior of a humble mountain cave dwelling of a lone cultivator, back wall of rough stone, a narrow opening showing misty mountains outside, soft daylight from the opening. Background layer only, no foreground objects, center lower area empty.` |
| `bg_cave_mid.png` | `Middle layer of the same cave: a flat meditation stone in the lower center, a small spirit spring pool to one side, glowing moss on rocks. Transparent background, only these elements.` |
| `bg_cave_near.png` | `Foreground layer of the same cave: dark rock edges and hanging vines framing the left and right sides of the picture, a few stalactites at the top edge, center completely empty. Transparent background.` |

### 2-2. 산 중턱 — 金丹 ~ 元婴
| 파일 | 프롬프트 |
|---|---|
| `bg_mountain_far.png` | `Sacred mountain range seen from halfway up, distant waterfall, layered peaks fading into fog, spiritual light rays from the sky. Background layer only, center lower area empty.` |
| `bg_mountain_mid.png` | `Middle layer: a secluded cliffside stone platform in the lower center, drifting clouds below the cliff edge. Transparent background, only these elements.` |
| `bg_mountain_near.png` | `Foreground layer: gnarled ancient pine branches entering from the left and right edges, a few falling pine needles, center completely empty. Transparent background.` |

### 2-3. 구름 위 — 化神 ~ 大乘
| 파일 | 프롬프트 |
|---|---|
| `bg_clouds_far.png` | `Vast sky above a sea of clouds, distant floating islands and peaks, faint golden light near the horizon, ethereal. Background layer only, center lower area empty.` |
| `bg_clouds_mid.png` | `Middle layer: a floating stone terrace with a few carved pillars in the lower center, wisps of cloud around its base. Transparent background, only these elements.` |
| `bg_clouds_near.png` | `Foreground layer: soft thick cloud banks along the bottom and side edges, a crane silhouette far to one side, center completely empty. Transparent background.` |

### 2-4. 뇌운 — 渡劫 · 천겁 중
| 파일 | 프롬프트 |
|---|---|
| `bg_storm_far.png` | `Massive swirling dark tribulation cloud filling the sky, purple and silver lightning veins glowing inside it, ominous and grand, heavy ink, dramatic contrast. Background layer only, center lower area empty.` |
| `bg_storm_mid.png` | `Middle layer: a barren cracked mountain peak top in the lower center, scorched rocks, wind-blown dust. Transparent background, only these elements.` |
| `bg_storm_near.png` | `Foreground layer: dark jagged rocks at the bottom corners and slanted streaks of wind and rain at the edges, center completely empty. Transparent background.` |

---

## 3. 주인공 — 경지별 9장 (같은 인물)

모두 **좌선 자세 · 정면 · 전신 · 같은 얼굴과 체형**. 첫 장을 만든 뒤 계속 첨부해서 같은 인물로 맞춘다. 경지가 오를수록 옷 · 기운 · 분위기만 바뀐다.

| 파일 | 경지 | 프롬프트 |
|---|---|---|
| `char_realm_0.png` | 炼气 | `A young lone cultivator, plain undyed coarse hemp robe with patches, hair tied with a simple wooden pin, thin build, sitting cross-legged in meditation, eyes closed, hands in a mudra on the knees, front view, full body, a faint thin wisp of white qi around him, humble. Transparent background.` |
| `char_realm_1.png` | 筑基 | `Same cultivator as the reference image, now in a clean grey-blue Taoist robe with a cloth belt, steadier posture, a gentle visible aura of pale blue qi around the body, front view, full body, cross-legged meditation. Transparent background.` |
| `char_realm_2.png` | 金丹 | `Same cultivator, a refined dark blue robe with subtle cloud embroidery, a small golden glow shining at the lower abdomen (golden core), calm confident face, faint golden aura, front view, full body, cross-legged meditation. Transparent background.` |
| `char_realm_3.png` | 元婴 | `Same cultivator, an elegant white-and-indigo robe, a tiny translucent miniature of himself sitting in meditation glowing above his head (nascent soul), soft silver aura, front view, full body. Transparent background.` |
| `char_realm_4.png` | 化神 | `Same cultivator, flowing white robe with silver trim, hair partly loose and floating, eyes half open with a faint inner light, the surrounding air subtly distorted by spiritual pressure, front view, full body, cross-legged meditation. Transparent background.` |
| `char_realm_5.png` | 炼虚 | `Same cultivator, robe edges dissolving into mist, the body slightly translucent at the outlines as if merging with the void, faint starry specks around, front view, full body, cross-legged meditation. Transparent background.` |
| `char_realm_6.png` | 合体 | `Same cultivator, a majestic layered robe in white and pale gold, a large faint ghostly projection of himself behind him merging with his body, serene and powerful, front view, full body, cross-legged meditation. Transparent background.` |
| `char_realm_7.png` | 大乘 | `Same cultivator, simple pure white robe again but radiating soft light, a large circular halo of ink-wash light behind him, lotus petals of light drifting, front view, full body, cross-legged meditation, transcendent calm. Transparent background.` |
| `char_realm_8.png` | 渡劫 | `Same cultivator, white robe whipping in strong wind, hair flying, eyes open and resolute looking upward, faint electric arcs crawling over the robe, a protective sword floating beside him, front view, full body, cross-legged meditation. Transparent background.` |

---

## 4. 대경지 돌파 CG (9장) — 돌파 성공 순간 한 장면 (비주얼노벨식)

배너와 함께 2~3초 보여 준다. 주인공이 작게 보여도 되고, **장면의 순간**이 중요하다.

| 파일 | 돌파 | 프롬프트 |
|---|---|---|
| `cg_break_1.png` | 炼气 → 筑基 | `Inside a dim cave, the young cultivator in meditation as a column of pale blue spiritual energy pours down from the cave ceiling into his body, the stone floor cracking in a circle around him, the moment of laying the foundation.` |
| `cg_break_2.png` | → 金丹 | `On a cliff platform, swirling liquid-like golden qi spiraling and condensing into a radiant golden sphere at the cultivator's abdomen, dark clouds gathering above with the first lightning, dramatic.` |
| `cg_break_3.png` | → 元婴 | `A glowing miniature infant-like figure of the cultivator rising out of his body in meditation, surrounded by shadowy heart-demon silhouettes being repelled by its light, mystical and tense.` |
| `cg_break_4.png` | → 化神 | `The cultivator floating above a sea of clouds as his spiritual sense expands outward like a vast transparent ripple across the sky, mountains far below, awe-inspiring scale.` |
| `cg_break_5.png` | → 炼虚 | `The cultivator's figure partially fading into a starry void, the space around him folding like rippling ink, distant galaxies in ink wash.` |
| `cg_break_6.png` | → 合体 | `A colossal translucent dharma image of the cultivator rising behind him to the height of mountains, then merging back into his body in a burst of white-gold light.` |
| `cg_break_7.png` | → 大乘 | `The cultivator sitting calmly on a floating terrace as the whole sky turns into a huge circular halo of ink and gold, countless lotus petals of light raining down, transcendent.` |
| `cg_break_8.png` | → 渡劫 | `A gigantic swirling tribulation cloud forming over a barren peak, the cultivator standing small and resolute below, a protective sword raised, lightning beginning to fall.` |
| `cg_break_9.png` | → 飞升 | `After the last lightning, a beam of golden light breaks through the clouds and the cultivator ascends along it toward a faint immortal palace in the sky, clouds parting, triumphant and peaceful.` |

---

## 5. 연출 효과 (8장)

| 파일 | 크기 | 내용 | 프롬프트 |
|---|---|---|---|
| `fx_qi_particle.png` | 256×256 | 빨려 드는 영기 알갱이 | `A single soft glowing wisp of white-cyan spiritual energy, ink-mist edge, small, transparent background.` |
| `fx_mist.png` | 1920×400 | 흐르는 안개 띠 (좌우 이어붙임 가능) | `A horizontal band of soft drifting ink-wash mist, edges fading to transparent, seamless tileable left to right, transparent background.` |
| `fx_petal.png` | 256×256 | 떨어지는 꽃잎 | `A single pale pink plum blossom petal painted in ink wash, transparent background.` |
| `fx_trib_cloud.png` | 1920×600 | 천겁 먹구름 (화면 위쪽에 겹침) | `A wide band of dark swirling tribulation clouds seen from below, heavy ink, purple glow inside, edges dissolving into transparency, transparent background.` |
| `fx_lightning.png` | 512×1024 | 벼락 한 줄기 (반복 재사용) | `A single vertical bolt of heavenly lightning drawn with a sharp dry ink brush, silver-white with a faint purple glow, jagged, transparent background.` |
| `fx_heart_demon.png` | 1024×1024 | 심마 (돌파 중 클릭해서 없앰) | `A shadowy heart demon: a faceless dark figure made of black ink smoke with two faint red eyes, reaching hands, eerie, semi-transparent, transparent background.` |
| `fx_realm_banner.png` | 1600×400 | 경지 배너 바탕 (글자는 게임이 얹음) | `A single bold horizontal ink brush stroke, wide and dynamic, with splashes at the ends, black ink with a faint gold shimmer, empty enough to place text on top, transparent background.` |
| `fx_glitch_seal.png` | 512×512 | 「修改成功」 도장 바탕 (글자는 게임이 얹음) | `An empty square vermilion seal frame drawn in ink style, slightly broken digital glitch slices across it, cyan and magenta offset edges, no characters inside, transparent background.` |

---

## 6. 요수 — 역련 중 클릭 보너스 (4장)

| 파일 | 阶 | 프롬프트 |
|---|---|---|
| `beast_wolf.png` | 1阶 | `A spirit wolf with grey fur and faint blue flame along its back, running pose, side view, ink wash, transparent background.` |
| `beast_boar.png` | 1~2阶 | `A large armored iron-bristle boar beast with glowing amber eyes, charging pose, side view, ink wash, transparent background.` |
| `beast_python.png` | 2~3阶 | `A huge jade-scaled python beast coiling, small horns budding on its head, menacing, ink wash, transparent background.` |
| `beast_crane.png` | 3阶+ | `A demonic crane beast with black and crimson feathers, wings spread, sharp beak, elegant and dangerous, ink wash, transparent background.` |

---

## 7. 아이템 아이콘 — 종류 그림 (24장)

개별 아이템 그림이 없을 때 쓰는 **종류 대표 그림**이다(0-4 참고).

### 7-1. 공법 (4장 — 등급색으로 구분)
| 파일 | 등급 | 프롬프트 |
|---|---|---|
| `icon_tech_yellow.png` | 黄阶 | `An old bamboo-slip scroll tied with a yellow cord, worn edges, faint yellow glow, icon, transparent background.` |
| `icon_tech_mystic.png` | 玄阶 | `A silk scroll with dark blue-black covers and a jade clasp, faint indigo glow, icon, transparent background.` |
| `icon_tech_earth.png` | 地阶 | `A jade slip tablet with carved patterns, warm earthy brown-gold glow, icon, transparent background.` |
| `icon_tech_heaven.png` | 天阶 | `A golden jade slip floating with small orbiting light motes, radiant white-gold glow, icon, transparent background.` |

### 7-2. 단약 (6장)
| 파일 | 종류 | 프롬프트 |
|---|---|---|
| `icon_pill_xiuwei.png` | 수위단 | `A small round pill, milky white with a soft cyan aura, icon, transparent background.` |
| `icon_pill_break.png` | 돌파단 | `A round golden pill with three faint swirling patterns on its surface, strong golden aura, precious, icon, transparent background.` |
| `icon_pill_heal.png` | 요상단 | `A small red-brown pill with a warm red glow, icon, transparent background.` |
| `icon_pill_detox.png` | 해독단 | `A small pale green pill with a clean jade glow, icon, transparent background.` |
| `icon_pill_life.png` | 연수단 | `A round pill colored like a peach, soft pink-gold aura with tiny pine-needle motifs, icon, transparent background.` |
| `icon_pill_bottle.png` | 단약 병 | `A small celadon porcelain pill bottle with a red cloth stopper, icon, transparent background.` |

### 7-3. 재료 · 재화 (8장)
| 파일 | 내용 | 프롬프트 |
|---|---|---|
| `icon_herb_100.png` | 百年 영초 | `A spirit herb with three leaves and a single small glowing bud, fresh green, icon, transparent background.` |
| `icon_herb_1000.png` | 千年 영초 | `An ancient spirit herb with silver-veined leaves and a luminous blue flower, stronger glow, icon, transparent background.` |
| `icon_herb_10000.png` | 万年 영초 | `A legendary spirit herb shaped like a tiny tree with golden fruit, intense radiant glow, icon, transparent background.` |
| `icon_core_low.png` | 요핵 (1~2阶) | `A rough dull beast core crystal, cloudy grey-green, small, icon, transparent background.` |
| `icon_core_high.png` | 요단 (3阶+) | `A smooth round beast inner core, deep crimson with a swirling glow inside, icon, transparent background.` |
| `icon_stone_low.png` | 하품 영석 | `A small rough translucent spirit stone crystal, pale white-blue, faint glow, icon, transparent background.` |
| `icon_stone_mid.png` | 중품 영석 | `A clear faceted spirit stone crystal, light blue, steady glow, icon, transparent background.` |
| `icon_stone_high.png` | 상품 영석 | `A brilliant faceted spirit stone crystal, deep azure with rainbow inner light, strong glow, icon, transparent background.` |

### 7-4. 법기 · 법보 · 도구 (6장)
| 파일 | 내용 | 프롬프트 |
|---|---|---|
| `icon_faqi_sword.png` | 법기 비검 | `A simple flying sword with a plain steel blade and a cloth-wrapped hilt, faint blue glow, diagonal, icon, transparent background.` |
| `icon_faqi_shield.png` | 법기 방패 | `A small round bronze shield artifact with cloud engravings, faint glow, icon, transparent background.` |
| `icon_fabao_sword.png` | 법보 비검 | `An elegant flying sword with a jade-green blade and silver cloud guard, surrounded by sword qi light, diagonal, icon, transparent background.` |
| `icon_fabao_bell.png` | 법보 종 | `A small ancient bronze bell artifact with rune bands, emitting visible ripples of sound energy, icon, transparent background.` |
| `icon_fabao_gourd.png` | 법보 호리병 | `A dark red magic gourd artifact with a jade stopper, faint swirling mist leaking out, icon, transparent background.` |
| `icon_furnace.png` | 단로 | `A three-legged bronze alchemy furnace with flames underneath and fragrant smoke rising, icon, transparent background.` |

---

## 7-5. 기연 CG (10장) — 선택지 기연 카드 위쪽 그림 (1280×720, 불투명)

카드 위쪽에 가로로 잘려 보인다(가운데 기준). 인물은 작게, **상황**이 보이게.

| 파일 | 기연 | 프롬프트 |
|---|---|---|
| `ev_6.png` | 중상 입은 수사 | `A wounded cultivator in torn robes slumped against a tree in a misty forest at dusk, a storage pouch at his side, the viewer's shadow approaching.` |
| `ev_8.png` | 영초 쟁탈 | `A glowing spirit herb on a cliff ledge emitting rays of light, several cultivators' silhouettes rushing toward it from different directions, tense.` |
| `ev_12.png` | 경매장 | `A dim underground auction hall with lanterns, a robed auctioneer holding up a dusty artifact, shadowy bidders in hoods, one figure watching from the back.` |
| `ev_15.png` | 겁수 추격 | `A narrow mountain path at night, a masked bandit cultivator with a glowing blade chasing, motion blur of wind, moonlight.` |
| `ev_19.png` | 고대 전송진 | `An ancient stone teleportation array carved with runes, glowing faintly blue in ruined grass, a swirl of light rising from its center.` |
| `ev_20.png` | 동부 금제 | `The sealed stone door of an old cave dwelling, cracked talismans flickering, faint light leaking through the cracks, vines and moss.` |
| `ev_23.png` | 종문 제자의 갑질 | `In a busy market street, an arrogant sect disciple in fine robes blocking the way with arms crossed, his lackeys behind, townsfolk looking away.` |
| `ev_24.png` | 산수 탐보 | `Three rogue cultivators crouched around an opened treasure chest in a cave by torchlight, eyeing each other suspiciously.` |
| `ev_28.png` | 천재지보 출세 | `A radiant treasure rising from a split mountain peak into the sky, dozens of flying cultivators converging from afar, chaos and light.` |
| `ev_29.png` | 원석 도박 | `A street stall full of uncut stones, an old merchant grinning, a split stone revealing glowing jade inside, onlookers gathering.` |

나머지 20개 기연(선택지 없음)은 로그 · 알림으로만 나온다. 나중에 카드로 보여 주고 싶으면 `ev_<번호>.png`를 같은 규칙으로 추가하면 된다.

## 7-5b. 비경 보스 (9장, 1024×1024 투명) + 재료 아이콘 (1장)

비경 탭 카드(작게)와 보스 대결 장면(크게, 오른쪽에 섬)에 쓴다. 정면 또는 3/4 시점, 위협적인 자세.

| 파일 | 보스 | 프롬프트 |
|---|---|---|
| `boss_wolf.png` | 적안요랑 (炼气) | `A demon wolf with glowing red eyes and smoky grey fur, snarling, mist curling around its paws, ink wash, transparent background.` |
| `boss_boar.png` | 철배산저 (筑基) | `A massive boar beast with iron-plated back bristles and broken tusks, lowering its head to charge, ink wash, transparent background.` |
| `boss_python.png` | 벽린망 (金丹) | `A giant jade-scaled python rearing up, hood-like frills, venom dripping, coiled around a rock, ink wash, transparent background.` |
| `boss_crane.png` | 혈우요학 (元婴) | `A demonic crane with blood-red feathers and black wingtips, diving with talons forward, ink wash, transparent background.` |
| `boss_ghost.png` | 음풍귀장 (化神) | `A spectral armored general made of dark wind and tattered banners, hollow glowing eyes, holding a broken halberd, ink wash, transparent background.` |
| `boss_jiao.png` | 현빙교 (炼虚) | `A serpentine ice jiao dragon with frost horns emerging from cracked ice, cold mist, ink wash with pale blue, transparent background.` |
| `boss_crow.png` | 분천화아 (合体) | `A gigantic three-legged fire crow with wings of flame, embers scattering, ink wash with vermilion, transparent background.` |
| `boss_lord.png` | 구유마군 (大乘) | `A towering demon lord on a throne of bones in dark smoke, crown of horns, burning eyes, ink wash, transparent background.` |
| `boss_demon.png` | 천외사마 (渡劫) | `A cosmic fiend from beyond the heavens, a shifting silhouette of many arms and eyes against a starry rift, ink wash, transparent background.` |
| `icon_ore.png` (512×512) | 정철 | `A rough ingot of refined spirit iron with a faint blue sheen, icon, transparent background.` |

## 7-6. 소리 (선택) — `assets/sfx/<이름>.mp3`
파일이 없으면 코드로 합성한 소리가 난다. 넣으면 그 파일로 바뀐다.
`bgm`(반복 배경음, 고금 · 수묵 분위기) · `click` · `buy` · `coin` · `minor`(소경지 상승) · `unlock` · `ach`(업적) · `event`(기연 등장) · `break_ok`(돌파 성공) · `break_fail` · `thunder`(천뢰) · `glitch`(트레이너 조작) · `slash`(심마 베기)

## 8. 진행 체크

| 묶음 | 수 |
|---|---|
| 1. 바탕화면 | 6 |
| 2. 배경 (4장면 × 3층) | 12 |
| 3. 경지별 주인공 | 9 |
| 4. 돌파 CG | 9 |
| 5. 연출 효과 | 8 |
| 6. 요수 | 4 |
| 7. 아이템 종류 그림 | 24 |
| 7-5. 기연 CG | 10 |
| 7-5b. 비경 보스 · 재료 | 10 |
| **합계** | **92** |

**먼저 만들면 좋은 순서** (화면 인상이 가장 크게 바뀜): `bg_desktop` → `bg_cave_far/mid/near` → `char_realm_0` → `desk_xiuxian` · `desk_trainer` → `fx_mist` · `fx_qi_particle` → `fx_lightning` · `fx_trib_cloud` → `cg_break_1`.

**나중 묶음 (핵심 루프 확인 뒤)**: 기연 CG 12~15장, 아이템 개별 아이콘 60~80장(0-4 규칙으로 파일만 추가), 요수 · 배경 변형 10~15장. 던전 · 디펜스 · 회귀 그림은 이 문서에 이어서 추가한다.
