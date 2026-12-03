'use strict';
// 영웅 상세: 큰 그림 · 능력치 · 레벨업(비용) · 각성(필요 장수) · 스킬 4개(해금 상태) · 장비 4칸 + 자동 장착 · 부적 칸 · 애장 무기(+0~30).
G.FanHeroDetail = G.FanHeroDetail || {};
(() => {
  const HD = G.FanHeroDetail, h = G.h;
  const FD = G.FD;

  // 스킬 설명: 부품마다 「대상 · 효과 수치」
  const RAW = new Set(['energy_up', 'energy_drain']);
  HD.partText = p => {
    let s = G.t('fan.tgt.' + p.tgt) + ' · ' + G.t('fan.fx.' + p.fx);
    if (p.v != null) s += ' ' + (RAW.has(p.fx) ? p.v : Math.round(p.v * 100) + '%');
    if (p.n) s += ' ×' + p.n;
    if (p.dur && p.dur < 99) s += ' (' + G.t('fan.ui.sec', { n: p.dur }) + ')';
    if (p.p != null && p.fx !== 'execute') s += ' · ' + G.t('fan.ui.chance', { n: Math.round(p.p * 100) });
    return s;
  };
  HD.skillDesc = sk => {
    const pre = sk.kind === 'passive' ? G.t('fan.on.' + sk.on) + ': ' : sk.kind === 'active' ? G.t('fan.ui.cd', { n: sk.cd }) + ' · ' : '';
    return pre + sk.parts.map(HD.partText).join(' / ');
  };

  HD.build = (V, fan, id) => {
    const d = FD.HERO[id], hs = fan.heroes[id], s = G.Fan.stats(fan, id), meta = FD.FACTION_META[d.faction];
    const tier = FD.TIERS[hs.tier], cap = tier.cap, cost = G.Fan.levelCost(hs.lv);
    const lvNow = G.Fan.levelOf(fan, id), bd = G.Fan.isBonded(fan, id);   // 유대 칸이면 공유 레벨 · 레벨업 막힘
    const back = () => { G.FanHeroView.st.sel = null; V.dirty(); };
    const ids = Object.keys(fan.heroes).sort((a, b) => G.Fan.power(fan, b) - G.Fan.power(fan, a)), at = ids.indexOf(id);
    const go = k => { G.FanHeroView.st.sel = ids[(at + k + ids.length) % ids.length]; V.dirty(); };
    const lvUp = n => {
      let k = 0;
      while (k < n && G.Fan.levelUp(fan, id)) k++;
      if (k) { G.FanView.autoMark('level'); G.Sfx && G.Sfx.play('minor'); V.toast(G.t('fan.ui.leveled', { name: V.heroName(id), lv: hs.lv })); V.dirty(); }
    };
    return h('div.fan-detail', { style: { '--fc': meta.color, '--rc': V.RAR_COLOR[d.rarity] } },
      h('div.fan-dhead', null,
        h('button.fan-icon-btn', { onclick: back, title: G.t('fan.ui.back2') }, V.icon('back')),
        h('div.nm', null, h('b', null, V.heroName(id)), h('span.rar', null, G.t('fan.rar.' + d.rarity))),
        h('button.fan-icon-btn', { onclick: () => go(-1) }, V.icon('back')), h('button.fan-icon-btn', { onclick: () => go(1) }, V.icon('next'))),
      h('div.fan-show', null,
        V.heroCv(id, 150),
        h('div.info', null,
          h('div.chips', null, h('span.c', { style: { background: meta.color } }, V.facName(d.faction)), h('span.c', null, G.t('fan.role.' + d.role)), h('span.c', null, G.t('fan.type.' + d.type))),
          h('div.tier', null, V.tierStars(hs.tier), h('span.tname', null, G.t('fan.step.' + tier.id))),
          h('div.pw', null, '⚡ ' + V.fmt(G.Fan.power(fan, id))),
          h('div.bio', null, G.t('fan.bio.' + id)))),
      h('div.fan-stats4', null, ...['hp', 'atk', 'def', 'spd'].map(k => h('div', null, h('span', null, G.t('fan.ui.st.' + k)), h('b', null, V.fmt(s[k]))))),
      // 레벨
      h('div.fan-card', null,
        h('div.fan-h', null, 'Lv ' + lvNow + ' / ' + cap, h('span.grow'), bd ? h('span.fan-sub', null, G.t('fan.ui.bonded')) : lvNow >= cap ? h('span.fan-sub', null, G.t('fan.ui.capHit')) : null),
        h('div.fan-prog', null, h('i', { style: { width: (100 * lvNow / cap) + '%' } })),
        // 유대 중이면 레벨업 버튼을 막고 이유를 보여 준다
        bd && lvNow < cap ? h('div.fan-row', null,
          h('div.fan-sub.grow', null, G.t('fan.ui.bondWarn')),
          h('button.fan-btn.g', { disabled: true, title: G.t('fan.ui.bondWarn') }, G.t('fan.ui.levelUp'))) : null,
        !bd && hs.lv < cap ? h('div.fan-row', null,
          h('div.fan-costs', null, V.cost(fan, 'gold', cost.gold), V.cost(fan, 'xp', cost.xp), cost.dust ? V.cost(fan, 'dust', cost.dust) : null),
          h('button.fan-btn.g.lvup', { disabled: !G.Fan.canLevel(fan, id), onclick: () => lvUp(1) }, G.t('fan.ui.levelUp')),
          h('button.fan-btn.b.sm', { disabled: !G.Fan.canLevel(fan, id), onclick: () => lvUp(10) }, '+10')) : null),
      awakenCard(V, fan, id),
      // 스킬
      h('div.fan-card', null, h('div.fan-h', null, G.t('fan.ui.skills')),
        ...d.skills.map((sk, n) => {
          const lv = G.Fan.skillLevel(fan, id, n);
          return h('div.fan-skill' + (lv ? '' : '.locked'), null,
            h('span.kind.' + sk.kind, null, G.t('fan.ui.kind.' + sk.kind)),
            h('div', null, h('b', null, G.t(sk.key)), lv ? h('span.slv', null, 'Lv' + lv) : h('span.slv', null, V.icon('lock'), G.t('fan.ui.skillAt', { lv: FD.SKILL_UNLOCK[n] })),
              h('div.fan-sub', null, HD.skillDesc(sk))));
        })),
      gearCard(V, fan, id),
      charmCard(V, fan, id),
      keepsakeCard(V, fan, id));
  };

  // ── 부적 칸: 끼기 · 빼기 · 강화(정보 창) ──
  const charmCard = (V, fan, id) => {
    const M = G.FanMisc;
    if (!fan.unlocked.charm) return h('div.fan-card.locked', null, h('div.fan-h', null, V.icon('lock'), G.t('fan.cm.slot'), h('span.grow'), h('span.fan-sub', null, V.lockMsg('charm'))));
    const c = G.Fan.charmOf(fan, id), d = c && FD.CHARM[c.id];
    const pick = () => M.charmPicker(V, id);
    return h('div.fan-card', null,
      h('div.fan-h', null, G.t('fan.cm.slot'), h('span.grow'),
        h('button.fan-btn.b.sm', { onclick: pick }, G.t(c ? 'fan.cm.change' : 'fan.ui.equip'))),
      h('div.fan-row.fan-cmrow', null,
        c ? h('button.fan-cmslot', { onclick: () => M.charmInfo(V, c.uid) }, V.itemCv(c.id, 44), h('span.lv', null, 'Lv' + c.lv))
          : h('button.fan-cmslot.empty', { onclick: pick }, h('span.plus', null, '+')),
        h('div.grow', null,
          c ? h('b', null, G.t('fan.cm.' + c.id), ' ', h('span.fan-cmscope.' + d.scope, null, G.t('fan.cm.' + d.scope))) : h('span.fan-sub', null, G.t('fan.cm.empty')),
          c ? h('div.fan-sub', null, V.effText(M.charmEff(c))) : null),
        c && c.lv < G.Fan.CHARM.maxLv ? h('button.fan-btn.g.sm', { onclick: () => M.charmInfo(V, c.uid) }, G.t('fan.cm.up')) : null),
      d && d.scope === 'team' ? h('div.fan-sub.fan-cmhint', null, G.t('fan.cm.teamHint')) : null);
  };

  // ── 애장 무기: 잠김 사유(해금 · 단계) · +10/+20/+30 눈금 · 강화(정수) ──
  const keepsakeCard = (V, fan, id) => {
    const K = G.Fan.KEEPSAKE;
    const lockCard = msg => h('div.fan-card.locked', null, h('div.fan-h', null, V.icon('lock'), G.t('fan.ks.title'), h('span.grow'), h('span.fan-sub', null, msg)));
    if (!fan.unlocked.keepsake) return lockCard(V.lockMsg('keepsake'));
    if (!G.Fan.keepsakeOpen(fan, id)) return lockCard(G.t('fan.ks.needTier', { step: G.t('fan.step.' + FD.TIERS[K.minTier].id) }));
    const lv = G.Fan.keepsakeLv(fan, id), e = G.Fan.keepsakeEff(fan, id), next = G.Fan.keepsakeCostFor(lv + 1, G.Clock.fanMods(V.world, Date.now()));
    const n = next ? next.n : 0;
    const up = () => {
      if (!G.Fan.keepsakeUp(fan, id, G.Clock.fanMods(V.world, Date.now()))) { V.toast(G.t('fan.ks.short', { cur: G.t('fan.cur.' + next.cur) })); return; }
      G.FanView.autoMark('kit'); G.Sfx && G.Sfx.play(lv + 1 === 10 || lv + 1 === 20 || lv + 1 === 30 ? 'unlock' : 'minor');
      V.toast(G.t('fan.ks.upped', { n: lv + 1 })); V.dirty();
    };
    const marks = [10, 20, 30];
    return h('div.fan-card.fan-kscard', null,
      h('div.fan-h', null, V.icon('weapon'), G.t('fan.ks.title'), h('span.grow'), h('b.fan-kslv', null, '+' + lv + ' / ' + K.max)),
      h('div.fan-ksbar', null, h('i', { style: { width: (100 * lv / K.max) + '%' } }),
        ...marks.map(k => h('span.tk' + (lv >= k ? '.on' : ''), { style: { left: (100 * k / K.max) + '%' } }, '+' + k))),
      h('div.fan-ksmiles', null, ...marks.map(k => h('div' + (lv >= k ? '.on' : ''), null, h('b', null, '+' + k), h('span', null, G.t('fan.ks.at.' + k))))),
      h('div.fan-sub', null, G.t('fan.ks.now', { atk: Math.round(e.atk * 100), hp: Math.round(e.hp * 100) })),
      next ? h('div.fan-row', null,
        h('div.fan-costs', null, h('span.fan-cost' + ((fan.cur[next.cur] || 0) < n ? '.short' : ''), { title: G.t('fan.cur.' + next.cur) }, V.itemCv(next.cur, 18), G.FanModFx ? G.FanModFx.was(V, (G.Fan.keepsakeCostFor(lv + 1, G.Fan.NO_MODS) || {}).n || 0, n) : null, V.fmt(n)),
          h('span.fan-sub', null, G.t('fan.ks.have', { n: V.fmt(fan.cur[next.cur] || 0) }))),
        h('button.fan-btn.g', { disabled: (fan.cur[next.cur] || 0) < n, onclick: up }, G.t('fan.ks.up')))
        : h('div.fan-sub', null, G.t('fan.ks.max')));
  };

  const awakenCard = (V, fan, id) => {
    const hs = fan.heroes[id], need = G.Fan.awakenNeed(fan, id);
    if (!fan.unlocked.awaken) return h('div.fan-card.locked', null, h('div.fan-h', null, V.icon('lock'), G.t('fan.awaken'), h('span.grow'), h('span.fan-sub', null, V.lockMsg('awaken'))));
    if (need == null) return h('div.fan-card', null, h('div.fan-h', null, G.t('fan.awaken'), h('span.grow'), h('span.fan-sub', null, G.t('fan.ui.maxTier'))));
    const next = FD.TIERS[hs.tier + 1];
    return h('div.fan-card', null,
      h('div.fan-h', null, G.t('fan.awaken'), h('span.grow'), h('span.fan-sub.tnext', null, V.tierStars(hs.tier), ' → ', V.tierStars(hs.tier + 1))),
      h('div.fan-row', null,
        h('div.fan-copies', null, V.portrait(id, 30), h('div.fan-prog' + (hs.copies >= need ? '.full' : ''), null, h('i', { style: { width: Math.min(100, 100 * hs.copies / need) + '%' } }), h('em', null, G.t('fan.ui.copies', { n: hs.copies, need })))),
        // 장수가 모자라도 누를 수는 있다(흐리게) → 알림 + 가짜 결제 팝업(하루 한도 · 다시 보지 않기는 규칙이 지킨다)
        h('button.fan-btn.y' + (G.Fan.canAwaken(fan, id) ? '' : '.off'), { onclick: () => {
          if (G.Fan.awaken(fan, id)) { G.FanView.autoMark('awaken'); G.Sfx && G.Sfx.play('unlock'); V.toast(G.t('fan.ui.awakened', { name: V.heroName(id), step: G.t('fan.step.' + FD.TIERS[hs.tier].id) }), 'unlock'); V.dirty(); return; }
          V.toast(G.t('fan.ui.copiesShort', { n: hs.copies, need }));
          if (G.FanShopView) G.FanShopView.offer(V, 'awakenShort');
        } }, G.t('fan.awaken'))),
      h('div.fan-sub', null, G.t('fan.ui.awakenD', { cap: next.cap })));
  };

  const gearCard = (V, fan, id) => {
    const hs = fan.heroes[id], GR = FD.GEAR;
    return h('div.fan-card', null,
      h('div.fan-h', null, G.t('fan.ui.gear'), h('span.grow'),
        h('button.fan-btn.y.sm', { onclick: () => { const g0 = JSON.stringify(hs.gear); G.Fan.autoEquip(fan, id); V.toast(G.t('fan.ui.autoEquipped')); V.dirty(); if (JSON.stringify(hs.gear) !== g0) G.FanView.autoMark('gear'); } }, G.t('fan.ui.autoEquip'))),
      h('div.fan-gslots', null, ...GR.SLOTS.map(slot => {
        const it = fan.gearInv.find(x => x.uid === hs.gear[slot]);
        return h('div.fan-gslot', null,
          it ? V.gearEl(it, { onclick: () => picker(V, fan, id, slot) }) : h('button.fan-gear.empty', { onclick: () => picker(V, fan, id, slot) }, V.icon(V.SLOT_ICON[slot]), h('span.plus', null, '+')),
          h('span', null, it ? V.gearName(it) : G.t('fan.slot.' + slot)));
      })),
      h('div.fan-sub', null, G.t('fan.ui.gearType', { type: G.t('fan.type.' + FD.HERO[id].type) })));
  };

  // 칸 고르기: 유형 · 칸이 맞는 장비(점수순)
  const picker = (V, fan, id, slot) => {
    const d = FD.HERO[id], worn = G.FanMisc.wornMap(fan), cur = fan.heroes[id].gear[slot];
    const sc = it => G.Fan.gearScore(it, d.faction);
    const items = fan.gearInv.filter(it => it.slot === slot && it.type === d.type).sort((a, b) => sc(b) - sc(a));
    const close = V.modal(h('div.fan-picker', null,
      h('div.fan-mh', null, V.icon(V.SLOT_ICON[slot], 'big'), h('b', null, G.t('fan.slot.' + slot) + ' · ' + G.t('fan.type.' + d.type))),
      items.length ? h('div.fan-plist', null, ...items.map(it => h('div.fan-prow' + (it.uid === cur ? '.cur' : ''), null,
        V.gearEl(it, { worn: !!worn[it.uid], onclick: () => { close(); G.FanMisc.gearInfo(V, it, { hero: id }); } }),
        h('div.t', null, h('b', { style: { color: V.Q_COLOR[it.q] } }, V.gearName(it) + (it.star ? ' ★' + it.star : '')), h('div.fan-sub', null, V.statLine(G.Fan.itemStats(it, d.faction))),
          worn[it.uid] && worn[it.uid] !== id ? h('div.fan-sub', null, G.t('fan.ui.wornBy', { name: V.heroName(worn[it.uid]) })) : null),
        it.uid === cur ? h('button.fan-btn.r.sm', { onclick: () => { G.Fan.unequip(fan, id, slot); close(); V.dirty(); } }, G.t('fan.ui.unequip'))
          : h('button.fan-btn.g.sm', { onclick: () => { G.Fan.equip(fan, id, it.uid); close(); V.dirty(); } }, G.t('fan.ui.equip')))))
        : h('div.fan-empty', null, G.t('fan.ui.noFit'))));
  };
})();
