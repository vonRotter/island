import * as THREE from 'three';
import { wantsTutorial, markTutorial } from '../core/tutorial.js';
import { t, tFor } from '../core/i18n.js';
import { say as speak } from '../core/voice.js';
import { now, count, owns, held as heldOf, freeSlot, fixSlots, HOTBAR, needList } from './save.js';
import { CROPS, inSeason } from './items.js';
import { NPCS, npcState } from './npcs.js';
import { greenhouseTask } from './greenhouse.js';
import { BRIDGE_WOOD, itemName } from './common.js';

// The first days on the island, the tasks on the list, and what opens when (part of SoloIslandScene).

export class Tasks {
  // ---------- intro and tutorial ----------

  startIntro() {
    const hz = this.npc('hazel'), pip = this.npc('pip');
    const P = this.player;
    if (!P) { this.later(0.5, () => this.startIntro()); return; }
    // Aunt Hazel and Pip pop in to say hello (a new friend at night: they pop out to say hello)
    const pop = (n, dx, dz) => {
      n.intro = true;
      n.route = [];
      n.inside = false;
      n.doorAnim = null;
      n.x = P.x + dx;
      n.z = P.z + dz;
      n.sleep = false;
      this.puffs.burst(new THREE.Vector3(n.x, 0.6, n.z), 0xffffff, { count: 10, speed: 3, size: 0.35 });
      n.model.face(P.x - n.x, P.z - n.z);
    };
    pop(hz, 1.6, 1.2);
    pop(pip, -1.6, 1.2);
    P.ch.face(0, 1);
    const H = (k, fx) => ({ who: 'hazel', key: `isl.hazel.${k}`, fx });
    const Pp = (k, fx) => ({ who: 'pip', key: `zz.pip.${k}`, fx });
    // Pip built the Zip-Zap from rocket parts; Aunt Hazel gives seeds and teaches farming with it
    // the farming steps are a tutorial (core/tutorial.js): Hazel asks whether to show them, unless this profile
    // turned tutorials off ("Help me play"); "I know how to play" skips them (nothing they give is held back)
    const ask = wantsTutorial(this.game, [P.p], 'island');
    let skipSteps = !ask;
    const lines = [H('intro1'), Pp('intro', () => { pip.hop = 1; this.giveItems([['zipzap', 1]], true); this.selectItem('zipzap'); }),
      H('intro3', () => this.giveItems([['radishSeed', 6], ['carrotSeed', 3]], true)), { ...H('intro4'), vars: { bagHow: this.bagKey(true) } },
      // (her radish job and the question are one line, so the welcome is as long as before)
      ask ? { ...H('q1.askTut'), choices: ['isl.tut.yes', 'isl.tut.no'], onChoice: (i) => { skipSteps = i === 1; } } : H('q1.ask')];
    this.say(lines, () => {
      const S = this.save;
      S.intro = true;
      npcState(S, 'hazel').met = true;
      npcState(S, 'pip').met = true;
      this.asks.give('hazel', 0); // (her radish job: the new island's first request of the day, asks.js)
      this.selectItem('zipzap');
      if (skipSteps) this.skipFarmSteps(ask);
      else this.setTut(1);
      for (const n of [hz, pip]) { n.intro = false; n.spotName = null; }
      this.markDirty();
      this.game.ui.toast(t('isl.t.quest'));
    });
  }

  /** Hold this item: select its hotbar slot (from the bag rows it first moves down to the hotbar). */
  selectItem(id) {
    const S = this.save;
    fixSlots(S); // (a stack someone just pushed may not have its slot yet)
    const it = S.inv.find((x) => x.id === id && x.slot < HOTBAR) || S.inv.find((x) => x.id === id);
    if (!it) return false;
    if (it.slot >= HOTBAR) {
      const free = freeSlot(S.inv, HOTBAR);
      const to = free >= 0 ? free : S.sel;
      const other = S.inv.find((x) => x.slot === to);
      if (other) other.slot = it.slot;
      it.slot = to;
    }
    S.sel = it.slot;
    return true;
  }

  /** The stack in your hand (the selected hotbar slot), or null. */
  get held() { return heldOf(this.save); }

  /** A per-player text (its [B] names only this player's button). */
  nm(k, v) { return tFor(this.player?.p, k, v); }

  /**
   * Skip the farming tutorial (Hazel's question, the menu, or tutorials off): straight to step 8, which is what
   * the steps lead to (the story, Pip's camera and the decorating task wait for it). Hazel's radish job stays.
   */
  skipFarmSteps(said = true) {
    const S = this.save;
    if (S.tut >= 8) return;
    S.tut = 8;
    markTutorial(this.game, [this.player?.p], 'island', true);
    this.markDirty();
    if (said) this.say([{ who: 'hazel', key: 'isl.hazel.tutSkip' }]);
  }

  /** The menu's "Skip the farming steps" shows while they run. */
  get farmStepsOn() { return !!this.save.intro && this.save.tut >= 1 && this.save.tut <= 7; }

  setTut(n) {
    if (this.save.tut >= n && n !== 0) return;
    this.save.tut = n;
    if (n === 8) markTutorial(this.game, [this.player?.p], 'island'); // done: not asked again on this profile
    if (n === 2) this.selectItem('radishSeed');
    if (n === 3) this.selectItem('zipzap');
    if (n >= 1 && n <= 7) this.readTut(n, 0);
    this.markDirty();
  }

  /** Read a tutorial step aloud (help) once you are walking again, so it does not cut off a villager. */
  readTut(n, tries) {
    this.later(0.8, () => {
      if (this.save.tut !== n) return;
      if (this.mode !== 'walk' && tries < 20) { this.readTut(n, tries + 1); return; }
      if (this.mode === 'walk') speak(tFor(this.player?.p, `isl.tut.${n}`), 'narrator');
    });
  }

  /** The first tasks, for the list on screen (the journal's Tasks tab shows them all). */
  tasks() {
    return this.allTasks().slice(0, 5);
  }

  allTasks() {
    const S = this.save;
    const out = [];
    if (S.intro && S.tut >= 1 && S.tut <= 7) out.push(t(`isl.tut.${S.tut}`));
    if (S.mail.length) out.push(t('isl.task.mail'));
    const dare = this.post?.task(); if (dare) out.push(dare); // a challenge from another child
    // a villager's request shows while it is their one ask (asks.js: a story or farming step for them comes first)
    for (const [id, q] of Object.entries(S.quests)) if (this.asks.shown(id) === 'request') out.push(id === 'hazel' && NPCS.hazel.quests[q.n]?.reward?.unlock === 'greenhouse' ? t('gh.task.quest', { text: this.questText(id, q.n) }) : this.questText(id, q.n));
    if (S.intro) { const gh = greenhouseTask(S); if (gh) out.push(gh); } // what it takes to fix the greenhouse (greenhouse.js)
    if (S.intro && S.tut >= 8) { const dt = this.builder.task(); if (dt) out.push(dt); } // things to place: how to decorate (build.js)
    out.push(...this.crabs.tasks());
    if (S.intro && !S.unlocks.bridge && S.tut >= 5) out.push(t('isl.task.bridge', { n: S.unlocks.bridgeWood, m: BRIDGE_WOOD }));
    if (S.unlocks.rockBuster && !S.unlocks.mine) out.push(t('isl.task.mine'));
    if (S.sea.quest === 1) out.push(t('isl.task.fish', { n: Math.min(3, S.sea.caught - (S.sea.questBase || 0)) }));
    if (S.sea.suit && !S.sea.dives) out.push(t('isl.task.dive'));
    if (S.sea.suit && S.sea.dives && !S.cafe.repaired) out.push(t('isl.task.cafe', { w: Math.min(10, count(S, 'wood')) }));
    if (S.cafe.repaired && !S.cafe.cooked) out.push(t('isl.task.cook'));
    if (S.cafe.repaired && S.cafe.cooked && !S.cafe.nights) out.push(t('isl.task.serve'));
    if (S.unlocks.barn && S.ranch.animals.length && S.ranch.trough <= 0) out.push(t('isl.task.hay'));
    if ((S.quests.hazel?.n === 2) && this.asks.shown('hazel') === 'request' && !count(S, 'stone')) out.push(t('isl.task.bench'));
    out.unshift(...this.seasons.tasks());
    out.unshift(...this.surprise.tasks(), ...this.play.tasks()); // (today's surprise and little task)
    out.push(...this.games.tasks()); // (leaf piles in autumn, last)
    out.push(...this.village.tasks()); // a social happening's clues or things to bring (social.js)
    out.push(...this.odd.tasks()); // the odd-adventure round (odd.js)
    out.unshift(...this.tour.tasks());
    out.unshift(...this.story.tasks());
    out.unshift(...this.events.tasks()); // the seasonal mystery's next step
    if (this.isle2.here()) out.unshift(t('isl.task.isle'));
    if (count(S, 'seaChart') && !S.isle2.chart) out.unshift(t('isl.task.chart'));
    // while the farming steps run, the step comes first (a new child follows the top line)
    if (S.intro && S.tut >= 1 && S.tut <= 7) { const k = out.indexOf(t(`isl.tut.${S.tut}`)); if (k > 0) out.unshift(...out.splice(k, 1)); }
    return out;
  }

  questText(id, n) {
    const q = NPCS[id].quests[n];
    // the name inside a sentence: Norwegian titles are small there ("Gi tante Hassel 1 gulrot"; play-test)
    const kIn = `isl.npcIn.${id}`, name = t(kIn) !== kIn ? t(kIn) : t(`isl.npc.${id}`);
    if (q.find) return `${t('isl.q.find', { item: t(`isl.i.${q.find}`), name })} ${t('isl.q.where', { where: t(`isl.where.${q.find}`) })}`;
    const need = this.asks.need(id, n); // (as given: a crop that could not grow then has its stand-in)
    const list = needList(this.save, need, t);
    // ready to hand in, but they are at home for the night: say when they come out
    const away = this.questReady(id, n) ? this.homes.awayNote(id, now()) : '';
    // a crop that does not grow this season (and no greenhouse yet): say when it does, so the task is no dead end
    const S = this.save;
    const late = S.unlocks.greenhouse ? [] : need.filter(([it, k]) => CROPS[it] && count(S, it) < k && !inSeason(it, this.seasons.season));
    const when = late.map(([it]) => t('isl.q.season', { item: itemName(it), list: CROPS[it].seasons.map((sn) => t(`isl.seasonIn.${sn}`)).join(t('isl.or')) })).join(' ');
    return t('isl.q.bring', { name, list }) + (away ? ` ${away}` : '') + (when ? ` ${when}` : '');
  }

  findActive(id) {
    const S = this.save;
    if (S.found[id] || owns(S, id)) return false;
    return Object.entries(S.quests).some(([npc, q]) => NPCS[npc].quests[q.n]?.find === id);
  }
}
