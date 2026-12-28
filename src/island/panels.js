import * as THREE from 'three';
import { t, tFor, cap } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { say as speak, voiceOn, hasVoice, babbleMode } from '../core/voice.js';
import { now, count, give, take } from './save.js';
import { ITEMS, shopStock, icon } from './items.js';
import { FISH, FISH_IDS, SEA, NIGHT_FINDS } from './sea.js';
import { DiveScene } from './dive.js';
import { heightAt, riverDist } from './map.js';
import { POND } from './hopdata.js';
import { NPCS } from './npcs.js';
import { SEASON_ICON } from './calendar.js';
import { rv } from './today.js';
import { OtherWorlds } from './worlds.js';
import { Odd } from './odd.js';
import { coopMailVars, coopBadgeGifts } from './ferry.js';
import { itemName } from './common.js';

// The panels over the island (part of SoloIslandScene): bag, shop, letters, fish log, and the menu.

// the menu ([MENU]: Esc or Start, Q too): keep playing, the other ways to play, and the settings a gamepad has no key for
// 'island' is "Play together" (the shared island, like the Party Pier ferry); the story is a place there now
const MENU = ['resume', 'deco', 'room', 'island', 'solo', 'assist', 'voice', 'chars', 'sound', 'music', 'amb', 'lang', 'help']; // assist: Help me play // (sound: M is the map here)
// The fish log: every fish, then the night-only dive finds. A moon marks what only comes out at night.
const LOG_IDS = [...FISH_IDS, ...NIGHT_FINDS];
const nightOnly = (id) => !!SEA[id]?.night || (!!FISH[id] && FISH[id].hours[0] >= 18 && FISH[id].hours[1] <= 6);

export class Panels {
  // ---------- bag, shop and mail ----------

  /** The bag panel (bagui.js): bag rows and the hotbar. */
  openBag() {
    this.bagUi.show(false);
  }

  openShop() {
    this.mode = 'shop';
    this.shop = { tab: 0, i: 0, t: 0 };
    this.renderShop();
  }

  shopRows() {
    const S = this.save;
    if (this.shop.tab === 0) {
      return shopStock(S).map((id) => ({ id, price: Math.max(1, Math.round(ITEMS[id].buy * (S.unlocks.discount ? 0.8 : 1))), sub: ITEMS[id].kind === 'seed' ? `${t(`isl.grow.${ITEMS[id].crop}`)} · ${t('isl.grow.night')}` : ITEMS[id].kind === 'pack' ? t('zb.pack.sub', { n: ITEMS[id].rows * 9 + 9 }) : '' }));
    }
    const seen = new Set(); // (one row per thing, even when it is in two stacks)
    return [...S.inv].sort((a, b) => a.slot - b.slot).filter((it) => ITEMS[it.id]?.sell && ITEMS[it.id].kind !== 'tool' && !seen.has(it.id) && seen.add(it.id)).map((it) => ({ id: it.id, price: ITEMS[it.id].sell, sub: '' }));
  }

  renderShop() {
    const S = this.save, sh = this.shop;
    const rows = this.shopRows();
    sh.i = Math.min(sh.i, Math.max(0, rows.length - 1));
    const start = Math.max(0, Math.min(sh.i - 4, rows.length - 8));
    const list = rows.slice(start, start + 8).map((r, k) => `<div class="isl-row ${start + k === sh.i ? 'on' : ''}">${icon(r.id)}<div>${esc(cap(itemName(r.id)))} ${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</div>
      <small>${esc(t('isl.shop.owned', { n: count(S, r.id) }))}</small><div class="p">${icon('coin')}${r.price}</div></div>`).join('');
    this.hud.setPanel(`<h2>${esc(t('isl.shop.title'))}</h2>
      <div class="isl-tabs"><span class="${sh.tab === 0 ? 'on' : ''}">${esc(t('isl.shop.buy'))}</span><span class="${sh.tab === 1 ? 'on' : ''}">${esc(t('isl.shop.sell'))}</span>
      <span>${icon('coin').replace('isl-ico', 'isl-ico" style="width:1.2em;height:1.2em;display:inline-block;vertical-align:-3px')} ${S.coins}</span></div>
      <div class="isl-rows">${list || `<div class="isl-foot">${esc(t('isl.shop.empty'))}</div>`}</div>
      <div class="isl-foot">${esc(tFor(this.player?.p, 'isl.shop.hint'))}</div>`);
  }

  updateShop(inp, dt) {
    const sh = this.shop, S = this.save;
    sh.t += dt;
    if (inp.stepX) { sh.tab = inp.stepX > 0 ? 1 : 0; sh.i = 0; this.game.audio.play('select'); this.renderShop(); }
    if (inp.stepY) { const rows = this.shopRows(); sh.i = THREE.MathUtils.clamp(sh.i - inp.stepY, 0, Math.max(0, rows.length - 1)); this.game.audio.play('select'); this.renderShop(); }
    if (sh.t < 0.25) return;
    if (inp.cPressed) { this.mode = 'walk'; this.hud.setPanel(null); this.npc('rosa').talking = false; if (S.tut === 7) this.setTut(8); this.markDirty(); return; }
    if (inp.bPressed || (this.onPad && inp.aPressed)) { // E / X, or A on a gamepad (B leaves)
      const r = this.shopRows()[sh.i];
      if (!r) return;
      if (sh.tab === 0) {
        if (S.coins < r.price) { this.game.ui.toast(t('isl.t.noCoins')); this.game.audio.play('bump'); return; }
        S.coins -= r.price;
        if (ITEMS[r.id].kind === 'gear') S.sea[r.id] = true;
        else if (ITEMS[r.id].kind === 'animal') this.ranch.addAnimal(r.id);
        else if (ITEMS[r.id].kind === 'pack') S.bagRows = Math.max(S.bagRows ?? 2, ITEMS[r.id].rows); // a bigger backpack: one more row
        else give(S, r.id, 1);
        const got = ITEMS[r.id].kind === 'pack' ? t('zb.t.pack', { n: 9 + 9 * S.bagRows }) : t('isl.t.bought', { item: itemName(r.id) });
        this.game.ui.toast(got, ITEMS[r.id].kind === 'pack' ? 2400 : 900);
      } else {
        take(S, r.id, 1);
        S.coins += r.price;
        S.stats.shipped++;
        S.stats.earned += r.price;
        this.game.ui.toast(t('isl.t.sold', { item: itemName(r.id), coins: r.price }), 900);
      }
      if (S.tut === 7) this.setTut(8);
      this.game.audio.play('coin');
      this.markDirty();
      this.renderShop();
    }
  }

  openLetter() {
    const S = this.save;
    const r = S.mail[0];
    if (!r) return;
    if (r.post) { this.post.read(r); return; }
    this.mode = 'letter';
    this.letterT = 0;
    const gifts = [...(r.items || []).map(([id, n]) => `<div>${icon(id)}${esc(cap((n > 1 ? `${n} ` : '') + itemName(id)))}</div>`),
      ...(r.deco ? [`<div>${icon('deco')}${esc(t(`isl.d.${r.deco}`))}</div>`] : []), ...(r.coins ? [`<div>${icon('coin')}${r.coins}</div>`] : [])].join('') + coopBadgeGifts(r);
    const body = t(`isl.mail.${r.id}`, { name: this.playerName, ...(r.games || r.badges ? coopMailVars(r) : {}), ...(r.news ? OtherWorlds.letterVars(r) : {}), ...(rv(r.vars) || {}) });
    const card = r.id === 'postcard' ? this.photo.letterHtml(r) : '';
    this.hud.setPanel(`<h2>${esc(t(r.id === 'postcard' ? 'isl.photo.title' : 'isl.mail.title', { name: this.playerName }))}</h2>
      ${card}<div class="isl-letter">${esc(body)}<div class="from">${esc(t('isl.mail.from', { name: t(`isl.from.${r.from}`) }))}</div></div>
      <div class="isl-gifts">${gifts}</div><div class="isl-foot">${esc(tFor(this.player?.p, r.id === 'postcard' || !gifts ? 'isl.ok' : 'isl.mail.hint'))}</div>`);
    // a letter is read in its writer's voice (games' letters: the villager who runs that game)
    const from = r.from === 'lh' || r.from === 'cave' ? 'bram' : r.from === 'adv' ? 'grumbleton' : r.from === 'hop' ? 'pip' : r.from;
    speak(body, NPCS[from] ? `isl.${from}` : from === 'merchant' || from === 'skye' || Odd.speaks(from) ? `isl.${from}` : 'narrator');
    this.game.audio.play('select');
    const mb = this.map.mailbox.userData;
    mb.letter.visible = false;
  }

  updateLetter(inp, dt) {
    this.letterT += dt;
    if (this.letterT < 0.35 || !(inp.aPressed || inp.bPressed || inp.cPressed)) return;
    const r = this.save.mail.shift();
    this.hud.setPanel(null);
    this.mode = 'walk';
    this.grant({ items: r.items, coins: r.coins, deco: r.deco });
    if (this.save.mail.length) this.later(0.4, () => this.openLetter());
  }

  // ---------- the sea: fishing, diving, the fish log ----------

  /** Water in front of the player to fish in: { where, x, z } or null. */
  fishSpot() {
    const P = this.player;
    const st = this.walkState;
    const deck = this.map.deckAt(P.x, P.z, st.bridge);
    for (const d of [3.2, 4.4, 2.2, 1.4]) {
      const x = P.x + P.fx * d, z = P.z + P.fz * d;
      if (heightAt(x, z) > -0.55 || this.map.deckAt(x, z, st.bridge)) continue;
      const where = z > 150 ? this.isle2.fishWhere(x, z) : deck?.boat ? 'boat' : Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.8 ? 'pond' : riverDist(x, z) < 4 && z < 34 ? 'river' : 'pier';
      return { where, x, z };
    }
    return null;
  }

  /** Called by the fishing game when it ends (id = the fish, or null). */
  afterFish(id) {
    if (id) this.seasons.onFish();
    if (id) this.tour.onFish(id);
    this.village.onFish(id); // the fishing contest, a new fish someone hears about
    this.markDirty();
  }

  /** Grumbleton's fishing lines: the rod, then the dive suit for three fish. */
  seaTalk(n, L) {
    const S = this.save;
    if (!S.intro) return null;
    if (count(S, 'seaChart') && !S.isle2.chart) {
      return {
        lines: [L('chart1', null, () => this.celebrate(n)), L('chart2'), L('chart3')],
        after: () => { this.isle2.learnChart(); this.game.ui.toast(t('isl.t.chart'), 2800); },
      };
    }
    if (!S.sea.rod) {
      return {
        lines: [L('rod1', null, () => { n.hop = 1; }), L('rod2'), L('rod3')],
        after: () => {
          S.sea.rod = true;
          S.sea.quest = 1;
          S.sea.questBase = S.sea.caught;
          this.giveItems([['rod', 1], ['fishlog', 1]]);
          this.selectItem('rod');
          this.game.ui.toast(t('isl.t.quest'));
        },
      };
    }
    const tour = this.tour.offer(n, now());
    if (tour) return tour;
    if (S.sea.quest === 1 && S.sea.caught - (S.sea.questBase || 0) >= 3) {
      return {
        lines: [L('fishDone1', null, () => this.celebrate(n)), L('fishDone2'), L('fishDone3')],
        after: () => {
          S.sea.quest = 2;
          S.sea.suit = true;
          this.addPts('grumbleton', 10);
          this.grant({ coins: 50 });
          this.game.ui.toast(t('isl.t.got', { item: t('isl.i.suit') }), 2200);
        },
      };
    }
    return null;
  }

  startDive() {
    if (this.launching) return;
    this.launching = true;
    this.save.last = { place: null, at: now() };
    this.dirty = true;
    this.flush();
    this.game.transition(() => new DiveScene(this.game));
  }

  /** The fish log book opens the journal at its Fish log tab (journal.js). */
  openLog() {
    this.log = { i: this.log?.i || 0, t: 0 };
    this.journal.open('fish');
  }

  renderLog() {
    const L = this.save.sea.log;
    const ids = LOG_IDS;
    const n = ids.filter((id) => L[id]).length;
    const cells = ids.map((id, i) => {
      const got = !!L[id];
      const img = got ? `<img src="${this.picture(id)}" alt="">` : `<img src="${this.picture(id)}" alt="" style="filter:brightness(0) opacity(.35)">`;
      const f = FISH[id];
      const marks = `${f?.seasons ? f.seasons.map((sn) => SEASON_ICON[sn]).join('') : ''}${nightOnly(id) ? '🌙' : ''}`;
      const sea = marks ? `<i style="position:absolute;right:4px;top:2px;font-style:normal">${marks}</i>` : '';
      return `<div class="isl-logcell ${i === this.log.i ? 'on' : ''}" style="position:relative">${sea}${img}<span>${esc(got ? cap(t(`isl.i.${id}`)) : t('isl.log.unknown'))}</span></div>`;
    }).join('');
    const id = ids[this.log.i], f = FISH[id], got = !!L[id];
    let info;
    if (f) {
      const when = f.hours[0] === 0 && f.hours[1] === 24 ? t('isl.when.any') : t('isl.when.hours', { a: f.hours[0], b: f.hours[1] });
      const seasons = f.seasons ? ` · ${f.seasons.map((sn) => SEASON_ICON[sn]).join('')} ${esc(t('isl.log.seasons', { list: f.seasons.map((sn) => t(`isl.seasonIn.${sn}`)).join(t('isl.or')) }))}` : '';
      info = `${got ? esc(cap(t(`isl.i.${id}`))) : esc(t('isl.log.unknown'))} · ${esc(t(`isl.where.${f.pond ? 'riverPond' : f.where}`))} · ${esc(when)}${nightOnly(id) ? ' 🌙' : ''}${seasons}${got ? ` · ${esc(t('isl.log.caughtN', { n: L[id] }))}` : ''}${got && this.save.sea.size?.[id] ? ` · ${esc(t('fm.best', { n: this.save.sea.size[id] }))}` : ''}${f.rare === 2 ? ' · ★' : ''}`;
    } else {
      // a night-only dive find (sea.js NIGHT_FINDS)
      info = `${got ? esc(cap(t(`isl.i.${id}`))) : esc(t('isl.log.unknown'))} · ${esc(t('isl.where.reef'))} · 🌙 ${esc(t('isl.log.nightOnly'))}${got ? ` · ${esc(t('isl.log.caughtN', { n: L[id] }))}` : ''}`;
    }
    this.hud.setPanel(`<h2>${esc(t('isl.log.title'))} <small style="font-size:.5em;opacity:.7">${esc(t('isl.log.count', { n, m: ids.length }))}</small></h2>
      <div class="isl-loggrid">${cells}</div><div class="isl-foot" style="font-size:clamp(14px,1.4vw,20px);opacity:1">${info}</div>`);
  }

  /** In the journal: the stick looks through the fish log. */
  logStep(inp) {
    const step = inp.stepX + -inp.stepY * 8;
    if (step) { this.log.i = (this.log.i + step + LOG_IDS.length) % LOG_IDS.length; this.game.audio.play('select'); this.renderLog(); }
  }

  // ---------- the menu ([MENU]: Esc or Q on a keyboard, Start on a gamepad) ----------
  // Keep playing, the other ways to play (play together on the shared island, another player) and the
  // settings a gamepad has no key for (read-aloud, characters, language, help). [OK] or [B] picks
  // (A or X on a gamepad, E or Space on a keyboard), [C] or Start closes it: a gamepad's B never picks.

  openMode(index = 0) {
    if (this.helpEl) this.toggleHelp();
    this.mode = 'menu';
    this.modeIndex = index;
    this.modeT = 0;
    this.modeEl = this.game.ui.panel('', 'panel pause isl-menu');
    this.renderMode();
    this.game.audio.play('select');
  }

  menuLabel(k) {
    if (k === 'voice') return `${t('isl.mn.voice')}: ${t(!voiceOn() ? 'isl.mn.off' : hasVoice() ? 'isl.mn.on' : 'isl.mn.noVoice')}`;
    if (k === 'chars') return `${t('pause.chars')}: ${t(babbleMode() ? 'pause.charsBabble' : 'pause.charsVoices')}`;
    if (k === 'lang') return `${t('isl.mn.lang')}: ${t('isl.mn.langName')}`;
    if (k === 'assist') return t('assist.title');
    if (k === 'sound') return `${t('isl.mn.sound')}: ${t(this.game.audio.muted ? 'isl.mn.off' : 'isl.mn.on')}`;
    if (k === 'music' || k === 'amb') return `${t(`isl.mn.${k}`)}: ${t(this.soundPrefs[k] ? 'isl.mn.on' : 'isl.mn.off')}`;
    return t(`isl.mn.${k}`);
  }

  /** The menu's items now ("Skip the farming steps" at the end while they run). */
  menuItems() {
    return this.farmStepsOn ? [...MENU, 'skiptut'] : MENU;
  }

  renderMode() {
    if (!this.modeEl) return;
    const items = this.menuItems().map((k, i) => `<div class="pause-item ${i === this.modeIndex ? 'on' : ''}">${esc(this.menuLabel(k))}</div>`).join('');
    const tm = this.todayBoard?.tomorrowLine();
    this.modeEl.innerHTML = `<div class="results-title">${esc(t('isl.mn.title'))}</div>${tm ? `<div class="isl-tomorrow" style="text-align:center;opacity:.85;margin:-4px 0 8px">🌙 ${esc(t('td.tomorrow', { text: tm }))}</div>` : ''}
      <div class="pause-list">${items}</div><div class="results-footer">${esc(tFor(this.player?.p, 'isl.mn.hint'))}</div>`;
  }

  updateMode(inp, dt) {
    this.modeT += dt;
    const menu = this.menuItems();
    const n = menu.length;
    if (inp.stepY) { this.modeIndex = (this.modeIndex - inp.stepY + n) % n; this.game.audio.play('select'); this.renderMode(); }
    if (this.modeT < 0.25) return;
    const k = menu[this.modeIndex];
    const start = !!(this.playerDevice?.btnPressed?.start || this.playerDevice?.btnPressed?.view);
    if (inp.cPressed || start) { this.closeMode(); return; }
    // settings switch with left/right too, and the menu stays open
    const setting = k === 'voice' || k === 'chars' || k === 'sound' || k === 'music' || k === 'amb' || k === 'lang';
    if (setting && inp.stepX) { this.menuSetting(k); return; }
    if (!(inp.aPressed || inp.bPressed)) return;
    if (setting) { this.menuSetting(k); return; }
    if (k === 'resume') { this.closeMode(); return; }
    if (k === 'deco') { this.closeMode(); this.builder.startDecorate(); return; } // decorate right here (yard or cottage: build.js)
    if (k === 'help') { this.closeMode(); this.toggleHelp(); return; }
    if (k === 'skiptut') { this.closeMode(); this.skipFarmSteps(false); this.game.ui.toast(t('tut.skipped'), 2600); return; }
    if (k === 'assist') { this.closeMode(); this.mode = 'menu'; this.game.openAssist(() => { this.mode = 'walk'; this.openMode(MENU.indexOf('assist')); }); return; }
    this.modeEl.remove();
    this.modeEl = null;
    this.game.audio.play('join');
    this.flush();
    if (k === 'room') { this.launching = true; this.game.goHome(); return; } // home to the living room (in Couch)
    if (k === 'island') { this.launching = true; this.game.goTogether(); return; } // play together (as the ferry)
    if (k === 'solo') { this.launching = true; this.game.changePlayer(); } // (Couch asks who plays)
  }

  menuSetting(k) {
    if (k === 'voice') this.game.toggleVoice();
    else if (k === 'chars') this.game.toggleBabble();
    else if (k === 'sound') this.game.audio.toggleMute();
    else if (k === 'music' || k === 'amb') { this.soundPrefs[k] = !this.soundPrefs[k]; this.markDirty(); this.updateSound(0, false); }
    else this.game.toggleLanguage();
    this.renderMode();
  }

  closeMode() {
    this.modeEl?.remove();
    this.modeEl = null;
    this.mode = 'walk';
  }

  toggleHelp() {
    if (this.helpEl) { this.helpEl.remove(); this.helpEl = null; return; }
    const P = this.player?.p;
    this.helpEl = this.game.ui.panel(`<div class="help-panel"><h2>${esc(t('isl.help.title'))}</h2>
      <ul>${[1, 2, 3, 4, 5, 6].map((i) => `<li>${esc(tFor(P, `isl.help.${i}`, { bag: this.bagKey() }))}</li>`).join('')}</ul></div>`);
  }

  onLanguage() {
    if (this.helpEl) { this.toggleHelp(); this.toggleHelp(); }
    if (this.modeEl) this.renderMode();
    if (this.mode === 'shop') this.renderShop();
    if (this.mode === 'cook') this.cafe.renderCook();
    if (this.mode === 'journal') this.journal.show();
    if (this.mode === 'crabs') this.crabs.renderPicker();
    if (this.mode === 'dialog' && this.dlg) this.showLine();
    this.lightTop?.onLanguage();
  }
}
