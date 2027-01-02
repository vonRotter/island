import * as THREE from 'three';
import { t } from '../core/i18n.js';
import { markA11y } from '../core/outline.js';
import { count, take, hourOf, held } from './save.js';
import { ITEMS } from './items.js';
import { dayIndex } from './calendar.js';
import { PLACES, PAD, HOME_DOORS, heightAt } from './map.js';
import { itemName, PARTY } from './common.js';
import { nameList } from '../core/names.js';
import { NEWCOMERS, OVER_RIVER } from './residents.js';
import { EmberPup } from './emberpup.js';
import { makeLostThing } from './models/play.js';
import { clearView } from './talkcam.js';
import { makeThread } from './models/wear.js';
import { makeCampTent, makeCampFire, makeLogSeat, makeLuggage, makeBoards, makeRocketCrates, makeRunFlag } from './models/town.js';

// The travellers' camp on the meadow: whoever comes with the ferry stays here first (one at a time). Nobody is a stranger
// for long, but it takes a few days:
//   step 0  they have just arrived: say hello
//   step 1  they need a hand with something small (ERRANDS), their own kind of thing
//   step 2  from the next day: bring something to eat and sit down by the fire; they tell you why they came, and
//           ask you something. What you answer is remembered (S.town.mem) and comes back later
//   step 3  a home of their own: materials and a puzzle at the place they have picked (HOMES)
// Then a housewarming, and they live here: their trade opens (the museum, the Game Hall, Pip's bench, the mushroom
// garden), and they leave something for your shelf.
// The ember pup lives here too (emberpup.js): it came to the fire one night and stayed.

const C = PLACES.find((p) => p.id === 'camp');
const TENT = { x: C.x + 2.2, z: C.z - 1.8 };
const TENT_DOOR = { x: TENT.x, z: TENT.z + 2.35 };
export const FIRE = { x: C.x - 1.0, z: C.z + 0.9 };
const SEAT = { x: FIRE.x + 1.6, z: FIRE.z - 0.2 }; // where the newcomer stands by the fire
const UP = [7, 21.5];

/** The small thing each of them needs first. */
export const ERRANDS = {
  pip: { kind: 'find', thing: 'rocket', x: 16.6, z: 39.2 },
  hoot: { kind: 'bring', need: [['wood', 3]] },
  coach: { kind: 'run' },
  mumble: { kind: 'bring', need: [['wildBerry', 2]] },
  asta: { kind: 'bring', need: [['radish', 2]] },
  ulla: { kind: 'find', thing: 'yarn', x: 15.5, z: 33, thread: [[38.2, 11.6], [37, 15], [33, 19], [27, 19.5], [24, 24], [19, 27], [15.8, 32.8]] },
};
/** Their home: what it takes, the puzzle, and where you work. deco: what they give you. */
export const HOMES = {
  pip: { need: [['wood', 8], ['radish', 2]], game: 'maze', lv: 1, x: PAD.x, z: PAD.z + 2.3, deco: 'kite' },
  hoot: { need: [['wood', 10]], game: 'crates', lv: 1, x: HOME_DOORS.hoot.spot.x, z: HOME_DOORS.hoot.spot.z, deco: 'bugPlush' },
  coach: { need: [['wood', 8], ['carrot', 2]], game: 'lights', lv: 1, x: HOME_DOORS.coach.spot.x, z: HOME_DOORS.coach.spot.z, deco: 'coachCup' },
  mumble: { need: [['wood', 6], ['radish', 4]], game: 'snake', lv: 0, x: HOME_DOORS.mumble.spot.x, z: HOME_DOORS.mumble.spot.z, deco: 'statue' },
  ulla: { need: [['wood', 10], ['wildBerry', 3]], game: 'maze', lv: 2, x: HOME_DOORS.ulla.spot.x, z: HOME_DOORS.ulla.spot.z, deco: 'tinyBlanket' },
  asta: { need: [['wood', 12], ['carrot', 2]], game: 'simon', lv: 2, x: HOME_DOORS.asta.spot.x, z: HOME_DOORS.asta.spot.z, deco: 'slate' },
};
/** Coach Bo's run: flags round the meadow (in order), then back to him. */
const COURSE = [[29.2, 10.4], [24.6, 12.6], [20.4, 9.8], [25.6, 7.6], [30.8, 12.2]];
const RUN_TIME = 24; // seconds; three more for every try
const FOOD = new Set(['crop', 'dish', 'fish', 'forage', 'produce']);

export class Camp {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    const { scene, map } = host;
    const add = (o, x, z, ry = 0) => { o.position.set(x, heightAt(x, z), z); o.rotation.y = ry; markA11y(o, 'item'); scene.add(o); return o; };
    this.tent = add(makeCampTent(), TENT.x, TENT.z);
    map.boxObs(TENT.x, TENT.z, 1.5, 1.4);
    this.fire = add(makeCampFire(), FIRE.x, FIRE.z);
    map.circObs(FIRE.x, FIRE.z, 0.8);
    add(makeLogSeat(), FIRE.x - 1.7, FIRE.z + 0.3, 1.35);
    map.longObs(FIRE.x - 1.7, FIRE.z + 0.3, 1.35, 0.7, 0.28);
    add(makeLogSeat(1.4), FIRE.x - 0.2, FIRE.z - 1.8, 0.1);
    map.longObs(FIRE.x - 0.2, FIRE.z - 1.8, 0.1, 0.55, 0.28);
    map.addKeepOut(C.x, C.z + 0.5, 4.6, 'the camp');
    this.pup = new EmberPup(host, { x: C.x - 3.6, z: C.z - 1.6 });
    // the places that wait for somebody: boards over the doors, crates on the launch pad
    this.boards = { hoot: this.boardUp('hoot', 1.5, 2.0), coach: this.boardUp('coach', 0.9, 1.5), ulla: this.boardUp('ulla', 1.3, 2.0), asta: this.boardUp('asta', 1.2, 1.8) };
    this.crates = add(makeRocketCrates(), PAD.x, PAD.z);
    this.crates.position.y = host.map.pad.position.y + 0.35;
    this.flags = COURSE.map(([x, z]) => { const f = add(makeRunFlag(), x, z); f.visible = false; return f; });
    this.run = null;
    this.tries = 0;
    this.away = null; // on the ferry: not ashore yet
    this.homeDoors = { ...host.homes.list };
    this.tentDoor = { rig: this.tent.userData.rig, spot: TENT_DOOR, open: 0, wiggle: 0, zzz: new THREE.Vector3(TENT.x, 3.0, TENT.z), door: new THREE.Vector3(TENT.x, heightAt(TENT.x, TENT.z), TENT.z + 1.2) };
    this.clock = host.game.ui.label('label isl-tag');
    this.clock.style.display = 'none';
    if (this.who) this.settleIn();
  }

  /** Boards nailed over a home's door (they go with the door: homes.js). */
  boardUp(id, w, h) {
    const rig = this.host.homes.list[id].rig, b = makeBoards(w, h);
    b.position.set(0, 0, 0.14);
    rig.add(b);
    return b;
  }

  get c() { return this.town.T.camp; }
  /** The newcomer in the camp (their id), or null. */
  get who() { return this.c?.id || null; }

  // ---------- the look ----------

  refresh() {
    const { host, town } = this, homes = host.homes, map = host.map;
    for (const id of NEWCOMERS) {
      const lives = town.lives(id), here = this.who === id;
      // their door: the tent while they camp, their own once they live here, none before
      if (here) homes.list[id] = { ...this.tentDoor, id, mat: this.homeDoors[id].mat };
      else if (lives) homes.list[id] = this.homeDoors[id];
      else delete homes.list[id];
      if (this.boards[id]) this.boards[id].visible = !lives;
    }
    if (this.who === this.away && this.away) host.npc(this.away).gone = true;
    const pip = town.lives('pip');
    map.pad.userData.rocket.visible = pip;
    this.crates.visible = !pip;
    homes.den.visible = town.lives('mumble') || this.c?.id === 'mumble' && this.c.step >= 3;
    homes.denObs.x = homes.den.visible ? homes.denObs.x0 : 1e5;
    this.bags?.removeFromParent();
    this.bags = null;
    if (this.who && this.who !== this.away) {
      this.bags = makeLuggage(this.who);
      this.bags.position.set(TENT.x + 2.6, heightAt(TENT.x + 2.6, TENT.z + 0.6), TENT.z + 0.6);
      host.scene.add(this.bags);
    }
    this.showThing();
    this.pup.build();
  }

  /** The thing a newcomer has lost, where it lies. */
  showThing() {
    const E = ERRANDS[this.who], on = E?.kind === 'find' && this.c.step === 1 && !this.c.got;
    if (on && !this.thing) {
      this.thing = makeLostThing(E.thing);
      this.thing.position.set(E.x, heightAt(E.x, E.z), E.z);
      this.host.scene.add(this.thing);
      if (E.thread) { this.thread = makeThread(E.thread); this.host.scene.add(this.thread); }
    } else if (!on && this.thing) {
      this.thing.removeFromParent(); this.thing = null;
      this.thread?.removeFromParent(); this.thread = null;
    }
  }

  /** Put the newcomer where they are at this hour (when the island loads). */
  settleIn() {
    const n = this.host.npc(this.who), s = this.schedule(this.who, null);
    n.route = [];
    n.spotName = s.name;
    n.x = s.spot.x; n.z = s.spot.z;
    n.sleep = s.sleep; n.wantIn = s.inside; n.inside = s.inside;
  }

  schedule(id) {
    if (this.who !== id) return null;
    const h = hourOf();
    if (h < UP[0] || h >= UP[1]) return { spot: TENT_DOOR, sleep: h < UP[0] || h >= UP[1] + 0.5, inside: true, name: 'campTent' };
    return { spot: SEAT, sleep: false, inside: false, name: 'campFire', still: true };
  }

  // ---------- letters and the ferry ----------

  /** Who has written and would like to come now (two at most). */
  get letters() {
    const T = this.town.T;
    if (!this.town.open || this.c || dayIndex() <= T.last) return [];
    return NEWCOMERS.filter((id) => !this.town.lives(id) && (!OVER_RIVER.includes(id) || this.host.save.unlocks.bridge)).slice(0, 2);
  }

  /** You said yes to one of them: the ferry brings them. */
  invite(id) {
    const { host, town } = this, di = dayIndex();
    town.T.camp = { id, day: di, step: 0, stepDay: di };
    town.T.last = di;
    this.away = id;
    town.refresh();
    host.markDirty();
    host.game.audio.play('whoosh');
    host.game.ui.toast(t('camp.t.ferry', { name: town.name(id) }), 3600);
    town.sail('in');
    town.ferry.then = () => this.ashore();
  }

  ashore() {
    const { host, town } = this, n = host.npc(this.away);
    if (!n) return;
    this.away = null;
    town.refresh();
    n.gone = false;
    n.inside = false; n.sleep = false; n.doorAnim = null;
    n.x = 4; n.z = 42.5;
    n.spotName = null;
    n.hop = 1;
    host.game.ui.toast(t('camp.t.ashore', { name: town.name(n.id) }), 3600);
    host.game.audio.play('star');
  }

  // ---------- talking ----------

  /** Food you hold, or else the cheapest you carry (for the evening by the fire). */
  food() {
    const S = this.host.save, h = held(S);
    if (h && FOOD.has(ITEMS[h.id]?.kind)) return h.id;
    return S.inv.filter((i) => FOOD.has(ITEMS[i.id]?.kind)).sort((a, b) => (ITEMS[a.id].sell || 0) - (ITEMS[b.id].sell || 0))[0]?.id || null;
  }

  /** Is step 1's small thing done, so that a word with them ends it? */
  errandReady() {
    const c = this.c, E = ERRANDS[c.id];
    if (E.kind === 'find') return !!c.got;
    if (E.kind === 'run') return !!c.ran;
    return E.need.every(([it, n]) => count(this.host.save, it) >= n);
  }

  hasNews(id) {
    const c = this.c;
    if (!c || c.id !== id || this.away) return false;
    if (c.step === 0) return true;
    if (c.step === 1) return this.errandReady() || ERRANDS[id].kind === 'run';
    if (c.step === 2) return dayIndex() > c.stepDay && !!this.food();
    return false;
  }

  next(step) { const c = this.c; c.step = step; c.stepDay = dayIndex(); this.host.markDirty(); this.town.refresh(); }

  talk(n, done) {
    const c = this.c, id = n.id, { host, town } = this;
    if (!c || c.id !== id) return this.remember(n, done);
    const L = (k, extra = {}) => ({ who: id, key: `camp.${id}.${k}`, ...extra });
    const E = ERRANDS[id];
    const end = (fn) => () => { fn?.(); done(); };
    if (this.run) { this.stopRun(); done(); return true; }
    if (c.step === 0) {
      host.say([L('hi.1', { fx: () => { n.hop = 1; } }), L('hi.2'), L('ask', this.runAsk(E))], end(() => { this.next(1); this.maybeRun(E); }));
      return true;
    }
    if (c.step === 1) {
      if (this.errandReady()) {
        host.say([L('thanks', { fx: () => host.celebrate(n) }), L('tomorrow')], end(() => {
          if (E.need) for (const [it, k] of E.need) take(host.save, it, k);
          host.addPts(id, 10);
          this.next(2);
        }));
      } else if (E.kind === 'run') host.say([L('again', this.runAsk(E))], end(() => this.maybeRun(E)));
      else host.say([L('wait')], () => host.afterTalk(n));
      return true;
    }
    if (c.step === 2) {
      const food = this.food();
      if (dayIndex() <= c.stepDay) host.say([L('soon')], () => host.afterTalk(n));
      else if (!food) host.say([L('hungry')], done);
      else {
        host.say([{ who: id, key: 'camp.eat', vars: { item: itemName(food) }, choices: ['isl.yes', 'isl.no'], onChoice: (i) => {
          if (i !== 0) { done(); return; }
          take(host.save, food, 1);
          this.fireside(n, (over) => host.say([L('tale.1'), L('tale.2'), L('tale.3', { choices: [`camp.${id}.a`, `camp.${id}.b`], onChoice: (k) => {
            town.T.mem[id] = k;
            host.say([L(k ? 'said.b' : 'said.a', { fx: () => { n.hop = 1; host.emotes?.heartsAt(new THREE.Vector3(n.x, n.y + 1.8, n.z), 3); } }), L('home')], () => over(end(() => {
              host.addPts(id, 12);
              this.next(3);
              host.game.ui.toast(t('camp.t.home', { name: town.name(id) }), 3600);
            })));
          } })]));
        } }]);
      }
      return true;
    }
    const s = town.site(`home.${id}`, HOMES[id].need), lacks = town.lacks(s);
    host.say([{ who: id, key: lacks.length ? 'camp.lacks' : 'camp.ready', vars: { list: town.lackText(s), place: t(`camp.${id}.place`) } }], () => host.afterTalk(n));
    return true;
  }

  /**
   * The evening by the fire: dusk falls, the two of you sit down, and they tell. tell(over) shows the lines; over(then)
   * is the end of it: day again, and then().
   */
  fireside(n, tell) {
    const { host, town } = this, P = host.player, Y = heightAt(FIRE.x, FIRE.z);
    host.mode = 'festival';
    host.hud.setPrompt('');
    this.fireTalk = n;
    this.sitting = true; // (from dusk until it is day again)
    host.story.fadeTo(1, 0.7, t('camp.evening'), () => {
      host.forceHour = 20.6;
      host.applySky();
      host.hud.setCinema(true);
      town.hold(n, FIRE.x + 1.55, FIRE.z - 0.1, -0.8, 0.75);
      P.x = FIRE.x - 1.6; P.z = FIRE.z + 0.15; P.fx = 1; P.fz = 0;
      host.groundCheck(P, host.walkState);
      P.ch.face(0.8, 0.75);
      host.camView = { pos: new THREE.Vector3(FIRE.x - 3.1, Y + 2.3, FIRE.z + 5.6), look: new THREE.Vector3(FIRE.x + 0.15, Y + 0.75, FIRE.z), fov: 42 };
      this.glow = new THREE.PointLight(0xffa24a, 14, 9, 1.6);
      this.glow.position.set(FIRE.x, Y + 1.1, FIRE.z + 0.9);
      host.scene.add(this.glow);
      host.story.fadeTo(0, 0.9, '', () => {
        host.mode = 'walk';
        tell((then) => {
          host.mode = 'festival';
          host.story.fadeTo(1, 0.8, '', () => {
            this.endFireside();
            P.x = FIRE.x - 0.2; P.z = FIRE.z + 1.9; P.fx = 1; P.fz = -0.6;
            host.groundCheck(P, host.walkState);
            P.ch.face(1, -0.6);
            host.snapCamera();
            host.story.fadeTo(0, 0.8, '', () => { host.mode = 'walk'; this.sitting = false; then(); });
          });
        });
      });
    });
  }

  endFireside() {
    const { host, town } = this;
    if (!this.fireTalk) return;
    town.letGo([this.fireTalk]);
    this.fireTalk = null;
    this.glow.removeFromParent(); this.glow.dispose(); this.glow = null;
    host.forceHour = null;
    host.camView = null;
    host.hud.setCinema(false);
    host.applySky();
  }

  /** Once they live here: some days later they come back to what you told them by the fire. */
  remember(n, done) {
    const T = this.town.T, id = n.id;
    if (T.settled[id] === undefined || T.mem[id] === undefined || T.mem[id] === 'told' || dayIndex() < T.settled[id] + 3) return false;
    const k = T.mem[id];
    T.mem[id] = 'told';
    this.host.say([{ who: id, key: `camp.${id}.later.${k ? 'b' : 'a'}`, fx: () => { n.hop = 1; } }], () => { this.host.addPts(id, 8); done(); });
    return true;
  }

  // ---------- Coach Bo's run ----------

  runAsk(E) { return E.kind === 'run' ? { choices: ['isl.yes', 'isl.no'], onChoice: (i) => { this.wantRun = i === 0; } } : {}; }
  maybeRun(E) { if (E.kind === 'run' && this.wantRun) this.startRun(); }

  startRun() {
    this.wantRun = false;
    this.run = { i: 0, t: RUN_TIME + 3 * Math.min(6, this.tries) };
    this.tries++;
    this.host.game.audio.play('go');
  }

  stopRun() { this.run = null; for (const f of this.flags) f.visible = false; this.clock.style.display = 'none'; }

  updateRun(dt) {
    const R = this.run, { host } = this, P = host.player;
    if (!R || !P || host.mode !== 'walk') return;
    R.t -= dt;
    const n = host.npc('coach'), to = COURSE[R.i] || [n.x, n.z];
    this.flags.forEach((f, i) => { f.visible = i === R.i; f.rotation.y = Math.sin(host.time * 3) * 0.4; });
    if (Math.hypot(P.x - to[0], P.z - to[1]) < 1.7) {
      R.i++;
      host.game.audio.play('coin');
      host.puffs.burst(new THREE.Vector3(to[0], heightAt(to[0], to[1]) + 1, to[1]), 0xffc93c, { count: 10, speed: 3, size: 0.25 });
      if (R.i > COURSE.length) { this.stopRun(); this.c.ran = true; host.markDirty(); host.talkTo(n); return; }
    }
    if (R.t <= 0) { this.stopRun(); host.game.audio.play('bump'); host.game.ui.toast(t('camp.t.slow'), 3000); return; }
    const y = heightAt(P.x, P.z);
    this.clock.textContent = R.i < COURSE.length ? t('camp.run', { i: R.i + 1, n: COURSE.length, s: Math.ceil(R.t) }) : t('camp.runBack', { s: Math.ceil(R.t) });
    host.game.ui.place(this.clock, new THREE.Vector3(P.x, y + 3, P.z), host.camera);
  }

  // ---------- [B] ----------

  first(P, out, nm) {
    const c = this.c, { host, town } = this;
    if (!c) return false;
    const near = (x, z, r) => Math.hypot(P.x - x, P.z - z) < r;
    if (this.thing && near(this.thing.position.x, this.thing.position.z, 1.4)) {
      out.b = { text: nm(`camp.${c.id}.pick`), fn: () => { c.got = true; host.game.audio.play('star'); host.game.ui.toast(t(`camp.${c.id}.got`), 2800); host.markDirty(); this.showThing(); } };
      return true;
    }
    const H = HOMES[c.id];
    if (c.step === 3 && near(H.x, H.z, 1.5)) {
      return town.siteAction(out, nm, `home.${c.id}`, { base: H.need, what: t(`camp.${c.id}.place`), work: `camp.${c.id}.work`, game: H.game, lv: H.lv, done: () => this.moveIn() });
    }
    return false;
  }

  // ---------- the housewarming ----------

  moveIn() {
    const { host, town } = this, id = this.who, H = HOMES[id], T = town.T;
    const n = host.npc(id), P = host.player;
    T.settled[id] = dayIndex();
    T.last = dayIndex();
    T.camp = null;
    host.smalltalk.add('home', { who: `@isl.npc.${id}` }, id);
    host.markDirty();
    host.mode = 'festival';
    host.story.fadeTo(1, 0.6, t('camp.fade', { name: town.name(id) }), () => {
      town.refresh();
      this.openTrade(id);
      // two neighbours come by; they stand beside the door, you in front of it
      const guests = town.residents().filter((x) => x !== id && x !== 'grumbleton').slice(0, 2);
      const side = id === 'coach' ? [[0, -1.6], [0, 1.6]] : [[-1.7, 0.7], [1.7, 0.7]];
      const front = id === 'coach' ? [-1, 0] : [0, 1];
      const cast = [n, ...guests.map((g) => host.npc(g))];
      town.hold(n, H.x, H.z, front[0], front[1]);
      cast.slice(1).forEach((g, i) => town.hold(g, H.x + side[i][0] + front[0] * 0.9, H.z + side[i][1] + front[1] * 0.6, -side[i][0], -side[i][1] || -0.2));
      P.x = H.x + front[0] * 2.3 - front[1] * 0.95; P.z = H.z + front[1] * 2.3 + front[0] * 0.95;
      P.fx = -front[0]; P.fz = -front[1];
      P.ch.face(-front[0], -front[1]);
      // (from in front: the new home, and everybody who came)
      const Y = heightAt(H.x, H.z), look = new THREE.Vector3(H.x + front[0] * 0.6, Y + 1.0, H.z + front[1] * 0.6), views = [];
      for (const [back, up] of [[8.6, 3.6], [7.6, 4.6], [7.2, 6], [6.4, 7.6], [5, 9]]) for (const aside of [1.6, -1.6, 3.6, -3.6]) views.push(new THREE.Vector3(H.x + front[0] * back + front[1] * aside, Y + up, H.z + front[1] * back - front[0] * aside));
      const all = [P, ...cast], pos = clearView(host.scene, views, all.map((o) => new THREE.Vector3(o.x, heightAt(o.x, o.z) + 0.9, o.z)), all.map((o) => (o.model || o.ch).group));
      host.camView = { pos, look, see: new THREE.Vector3(H.x + front[0], Y + 0.8, H.z + front[1]) };
      host.hud.setCinema(true);
      host.story.fadeTo(0, 0.7, '', () => {
        host.mode = 'walk';
        host.confetti.burst(new THREE.Vector3(H.x, 3, H.z), 0, { colors: PARTY, count: 70, speed: 7, up: 5, life: 1.7, gravity: -5 });
        host.game.audio.play('fanfare');
        host.say([
          { who: id, key: `camp.${id}.in.1`, fx: () => { n.hop = 1; } },
          { who: guests[0], key: 'camp.guest', vars: { who: town.name(id) }, fx: () => { host.npc(guests[0]).hop = 1; } },
          { who: id, key: `camp.${id}.in.2`, fx: () => { n.hop = 1; } },
        ], () => {
          town.letGo(cast);
          host.camView = null;
          host.hud.setCinema(false);
          host.snapCamera();
          host.addPts(id, 10);
          host.grant({ deco: H.deco });
          host.later(3.2, () => host.game.ui.toast(t(`camp.${id}.open`), 4200));
          host.applyUnlocks?.();
        });
      });
    });
  }

  /** What opens when they move in. (The museum, the Game Hall and Pip's bench ask who lives here.) */
  openTrade(id) { if (id === 'mumble') this.host.save.unlocks.burrow = true; if (id === 'asta') this.town.school.ring(); }

  // ---------- the island's hooks ----------

  todayNews() {
    const c = this.c, name = c && this.town.name(c.id);
    if (c?.step === 2 && dayIndex() > c.stepDay) return [{ kind: 'visitor', pri: 9, icon: '🏕️', keys: ['camp.td.fire'], v: { name }, x: FIRE.x, z: FIRE.z + 2 }];
    if (this.letters.length) return [{ kind: 'rumor', pri: 8, icon: '✉️', keys: [1, 2, 3].map((i) => `camp.td.letter.${i}`), x: this.host.seasons.calBoard.x, z: this.host.seasons.calBoard.z + 1 }];
    return [];
  }

  tasks() {
    const c = this.c, { town } = this;
    if (!c) return this.letters.length ? [`📮 ${t('camp.task.letter', { names: nameList(this.letters.map((id) => town.name(id))) })}`] : [];
    const name = town.name(c.id);
    if (this.away || c.step === 0) return [`🏕️ ${t('camp.task.meet', { name })}`];
    if (c.step === 1) return [`🏕️ ${t(this.errandReady() ? 'camp.task.back' : `camp.${c.id}.task`, { name })}`];
    if (c.step === 2) return dayIndex() > c.stepDay ? [`🏕️ ${t('camp.task.food', { name })}`] : [];
    const s = town.site(`home.${c.id}`, HOMES[c.id].need);
    return [`🏕️ ${t(town.lacks(s).length ? 'camp.task.home' : 'camp.task.homeGo', { name, place: t(`camp.${c.id}.place`), list: town.siteList(s) })}`];
  }

  mapItems() {
    const c = this.c;
    if (!c) return [];
    const out = [], H = HOMES[c.id];
    if (c.step === 3) out.push({ key: 'camp:home', icon: '🔨', name: t(`camp.${c.id}.place`), x: H.x, z: H.z });
    if (this.thing) out.push({ key: 'camp:thing', icon: '❔', name: t(`camp.${c.id}.lost`), x: this.thing.position.x, z: this.thing.position.z, r: 5 });
    return out;
  }

  info() { return this.who ? this.town.name(this.who) : t('camp.empty'); }

  tick() {
    const n = this.away && this.town.ferry?.kind !== 'in' ? this.away : null;
    if (n) this.ashore(); // (the ferry's trip was cut short: they are here all the same)
  }

  update(dt) {
    const f = this.fire.userData.flames, T = this.host.time;
    f.children.forEach((c, i) => c.scale.set(1 + Math.sin(T * 11 + i * 2) * 0.1, 1 + Math.sin(T * 13 + i * 1.7) * 0.18, 1));
    if (this.glow) this.glow.intensity = 13 + Math.sin(T * 9) * 1.5 + Math.sin(T * 23);
    if (this.thing) this.thing.userData.glint && (this.thing.userData.glint.scale.y = 0.7 + Math.abs(Math.sin(T * 3)) * 0.5);
    this.updateRun(dt);
    this.pup.update(dt);
  }

  dispose() { this.clock.remove(); if (this.fireTalk) this.endFireside(); }
}
