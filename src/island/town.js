import * as THREE from 'three';
import { wantsTutorial } from '../core/tutorial.js';
import { t, cap } from '../core/i18n.js';
import { count, take, now, needList, nItems } from './save.js';
import { dayIndex, festivalOn } from './calendar.js';
import { npcState, heartsOf } from './npcs.js';
import { HOME, FERRY, heightAt } from './map.js';
import { itemName, PARTY } from './common.js';
import { CROPS } from './items.js';
import { nameList } from '../core/names.js';
import { townSave, lives, here, isOpen, residents, STARTERS, NEWCOMERS, GOALS } from './residents.js';
import { puzzleSpec, puzzleSeed } from './work.js';
import { Camp } from './camp.js';
import { Upkeep } from './upkeep.js';
import { Board } from './board.js';
import { House } from './house.js';
import { Mine } from './mine.js';
import { Market } from './market.js';
import { Loom } from './loom.js';
import { School } from './school.js';
import { Mend } from './mend.js';
import { Air } from './air.js';
import { Voyage } from './voyage.js';
import { Feast } from './feast.js';
import { TownPage } from './townpage.js';
import { makeLadder, makeRoofHole, makeRoofPatch, makeLampBox, makeLongTable } from './models/town.js';

// The little town: how a quiet island comes back to life (who lives here: residents.js).
//
//   Phase 0, you make a home. The ferry sets you ashore; Keeper Bram meets you, Aunt Hazel shows you an empty cottage with a
//   hole in the roof. Five things make it yours, in any order (GOALS): mend the roof, grow and ship something, get to
//   know the four who stayed, catch fish with Grumbleton, light the lamps along the paths. Then the neighbours lay a long
//   table for you: the welcome dinner.
//   Phase 1, you are a neighbour. Letters come from people who want to move here: you choose who, they stay in the
//   camp until you know each other and they have a home (camp.js). Things break and stay broken until somebody mends them
//   (upkeep.js). The notice board has a few jobs a day and one that runs all week (board.js). The community house over the
//   river is put in order room by room (house.js), the old mine goes deeper (mine.js), there is a market on the lawn
//   (market.js), and a weaver may move into the tower (loom.js) and a teacher into the school (school.js), and you take over
//   the workshop, where people leave things that need mending (mend.js); and there is a balloon to sew and fly (air.js),
//   and last of all Grumbleton's ship, which sails with what you have grown (voyage.js).
//   When all of that is done, you lay the long table for everybody (feast.js).
//
// This module holds the first phase, the building sites everything else uses (materials handed in a bit at a time, then
// a puzzle), and passes the island's hooks on to the parts. It is one of odd.js's parts itself (the same hooks).
// Save: S.town (residents.js freshTown).

export const LAMP_BOX = { x: 20.7, z: -3.6 };
const LADDER = { x: HOME.x - 1.75, z: HOME.z + 3.15 };
const TABLE = { x: 20.6, z: 8.2 };
export const ROOF_NEED = [['wood', 8]];
const HELP_HEARTS = 3; // a neighbour with this many hearts brings some of what a site needs
const HELP = 0.15; // how much each of them brings (three at most)

export class Town {
  constructor(host) {
    this.host = host;
    const T = this.T;
    this.upkeep = new Upkeep(host, this);
    this.house = new House(host, this);
    this.mine = new Mine(host, this);
    this.market = new Market(host, this);
    this.loom = new Loom(host, this);
    this.school = new School(host, this);
    this.mend = new Mend(host, this);
    this.air = new Air(host, this);
    this.voyage = new Voyage(host, this);
    this.feast = new Feast(host, this);
    this.camp = new Camp(host, this);
    this.board = new Board(host, this);
    this.page = new TownPage(host, this);
    this.parts = [this.camp, this.upkeep, this.board, this.market, this.loom, this.school, this.mend, this.air, this.voyage, this.feast, this.house, this.mine];
    this.scene = null; // the arrival or the dinner while it plays
    this.build();
    if (!host.save.intro) this.setWelcome();
    if (!T.arrived) host.map.ferry.visible = true;
    this.refresh();
  }

  get S() { return this.host.save; }
  get T() { return townSave(this.host.save); }
  get open() { return isOpen(this.host.save); }
  /**
   * May this neighbour come with a big job now (the market, the workshop, the balloon, the ship)? It can wait: not on a
   * festival day, and not while they have something to say in the lighthouse story or about what happens in the village.
   */
  mayAsk(id) { const h = this.host; return this.open && !festivalOn() && !h.story?.asks(id) && !h.village?.hasNews(id); }
  lives(id) { return lives(this.host.save, id); }
  here(id) { return here(this.host.save, id); }
  /** Those of a list who live here (default: every villager but Shelby, who lives over the sea). */
  residents(ids = [...STARTERS, ...NEWCOMERS]) { return residents(this.host.save, ids); }
  name(id) { return t(`isl.npc.${id}`); }

  // ---------- the look ----------

  build() {
    const { scene, map } = this.host;
    const at = (o, x, z, ry = 0, y = heightAt(x, z)) => { o.position.set(x, y, z); o.rotation.y = ry; scene.add(o); return o; };
    // the hole in the cottage's roof, the ladder below it, and the patch afterwards
    this.hole = at(makeRoofHole(), HOME.x - 1.25, HOME.z + 1.32, 0, 4.0);
    this.patch = at(makeRoofPatch(), HOME.x - 1.25, HOME.z + 1.32, 0, 4.0);
    for (const o of [this.hole, this.patch]) o.rotation.x = Math.atan2(2.2, 2.45);
    this.ladder = at(makeLadder(), LADDER.x, LADDER.z);
    this.ladderObs = map.circObs(LADDER.x, LADDER.z, 0.3);
    // Bram's lamp box by the square
    this.lampBox = at(makeLampBox(), LAMP_BOX.x, LAMP_BOX.z, -0.35);
    map.circObs(LAMP_BOX.x, LAMP_BOX.z, 0.38);
    map.addKeepOut(LAMP_BOX.x, LAMP_BOX.z + 0.8, 1.2, 'the lamp box');
    // the long table for the welcome dinner
    this.table = at(makeLongTable(), TABLE.x, TABLE.z);
    this.tableObs = map.boxObs(1e5, TABLE.z, 2.6, 0.62);
  }

  /** Show the world as the save says. */
  refresh() {
    const T = this.T, roof = !!T.goals.roof, host = this.host;
    this.hole.visible = !roof;
    this.patch.visible = roof;
    this.ladder.visible = !roof;
    this.ladderObs.x = roof ? 1e5 : LADDER.x;
    this.table.visible = this.dinnerReady || this.scene === 'dinner';
    this.tableObs.x = this.table.visible ? TABLE.x : 1e5;
    for (const n of host.npcs) {
      const gone = !this.here(n.id);
      if (gone && !n.gone) { n.inside = false; n.sleep = false; n.route = []; n.doorAnim = null; }
      n.gone = gone;
    }
    host.zipzap.showBench(this.lives('pip'));
    host.arcade.setPower(this.lives('coach'));
    for (const p of this.parts) p.refresh?.();
    host.map.cheer.visible = this.open; // the square before and after the welcome dinner (quiet.js)
    host.map.worn.visible = !this.open;
    for (const b of this.lampBox.userData.bulbs) b.material.color.setHex(this.dark ? 0x5d6478 : 0xffe08a);
  }

  /** The lamps along the paths are out (not lit yet, or broken again). */
  get dark() { return !this.T.goals.lamps || this.upkeep.is('lamps'); }

  // ---------- building sites ----------

  /**
   * A place where something is being put in order: { need, got } in the save, made the first time it is asked for.
   * Neighbours who like you (3 hearts and up) have brought some of it (by). base: [[item, n]].
   */
  site(id, base, help = true) {
    const T = this.T;
    let s = T.sites[id];
    if (!s) {
      const by = help ? this.residents().filter((n) => heartsOf(npcState(this.S, n)) >= HELP_HEARTS).slice(0, 3) : [];
      s = T.sites[id] = { need: base.map(([it, n]) => [it, Math.max(1, Math.round(n * (1 - HELP * by.length)))]), got: {}, by };
      this.host.markDirty();
    }
    return s;
  }

  /** What a site still lacks: [[item, n]]. */
  lacks(s) { return s.need.map(([it, n]) => [it, n - (s.got[it] || 0)]).filter(([, n]) => n > 0); }

  /** Hand in what you carry. True if anything was. */
  handIn(s) {
    const S = this.S, gave = [];
    for (const [it, n] of this.lacks(s)) {
      const k = Math.min(n, count(S, it));
      if (k > 0 && take(S, it, k)) { s.got[it] = (s.got[it] || 0) + k; gave.push(nItems(t, it, k)); }
    }
    if (!gave.length) return false;
    this.host.game.audio.play('land');
    this.host.markDirty();
    return true;
  }

  /** "4 wood, 2 stone" that a site still lacks. */
  lackText(s) { return this.lacks(s).map(([it, n]) => nItems(t, it, n)).join(', '); }
  /** The same for the task list, with what you carry. */
  siteList(s) { return needList(this.S, this.lacks(s), t); }

  /**
   * What [B] does at a site: hand in materials, then the work itself (a puzzle, or just a hammer). what: its name;
   * work: the work's own line ("mend the roof"); game, lv: the puzzle; done(): it is finished.
   */
  siteAction(out, nm, id, { base, what, work, game = null, lv = 0, key = id, help = true, done }) {
    const s = this.site(id, base, help), host = this.host, lacks = this.lacks(s);
    if (lacks.length) {
      const some = lacks.some(([it]) => count(this.S, it) > 0);
      out.b = some ? { text: `${nm('town.h.give')} · ${what}`, fn: () => { const before = { ...s.got }; if (this.handIn(s)) this.sayGave(s, before, what); } }
        : { text: t('town.h.lacks', { what, list: this.lackText(s) }), fn: () => { host.game.audio.play('bump'); if (s.by.length && !s.told) { s.told = true; host.game.ui.toast(t('town.t.helped', { names: nameList(s.by.map((n) => this.name(n))) }), 3000, { now: true }); } else this.sayWhere(lacks); } };
      return true;
    }
    out.b = { text: nm(work), fn: () => this.work(id, game, lv, key, done) };
    return true;
  }

  /** Where to find what is missing (the first two of them). */
  sayWhere(lacks) {
    const lines = lacks.slice(0, 2).map(([it]) => {
      const key = `town.where.${it === 'stone' && !this.S.unlocks.rockBuster ? 'noBuster' : CROPS[it] ? 'crop' : it}`, text = t(key, { item: cap(itemName(it)) });
      return text === key ? '' : text;
    }).filter(Boolean);
    if (lines.length) this.host.game.ui.toast(lines.join('\n'), 2600 + 2200 * lines.length, { now: true });
  }

  sayGave(s, before, what) {
    const list = Object.entries(s.got).filter(([it, n]) => n > (before[it] || 0)).map(([it, n]) => nItems(t, it, n - (before[it] || 0))).join(', ');
    const left = this.lacks(s).length;
    this.host.game.ui.toast(t(left ? 'town.t.gave' : 'town.t.gaveAll', { list, what, left: this.lackText(s) }), 2800);
  }

  /** The work itself: a puzzle, or a few blows with a hammer. */
  work(id, game, lv, key, done) {
    const host = this.host, P = host.player;
    const finish = () => {
      delete this.T.sites[id];
      host.game.audio.play('fanfare');
      host.confetti.burst(new THREE.Vector3(P.x, P.fy + 2, P.z), 0, { colors: PARTY, count: 50, speed: 6, up: 5, life: 1.5, gravity: -6 });
      done();
      this.refresh();
      host.markDirty();
    };
    if (!game) {
      host.puffs.burst(new THREE.Vector3(P.x + P.fx, P.fy + 0.8, P.z + P.fz), 0xe2c49a, { count: 16, speed: 3, size: 0.35 });
      finish();
      return;
    }
    host.puzzles.play(puzzleSpec(id, game, lv, key), { seed: puzzleSeed(key), onDone: (r) => { if (r.solved || r.skipped) finish(); } });
  }

  // ---------- phase 0: making a home ----------

  goal(id) {
    const T = this.T;
    if (T.goals[id]) return;
    T.goals[id] = true;
    this.host.game.ui.toast(t(`town.goal.${id}.done`), 3200);
    this.host.game.audio.play('star');
    this.host.markDirty();
    this.refresh();
    if (this.dinnerReady) this.host.later(3.4, () => { this.host.game.ui.toast(t('town.t.table'), 4200); });
  }

  get goalsLeft() { return GOALS.filter((g) => !this.T.goals[g]); }
  get dinnerReady() { return !this.open && !!this.S.intro && !this.goalsLeft.length; }
  /** Those of the four you have not met. */
  get strangers() { return STARTERS.filter((id) => !npcState(this.S, id).met); }

  checkGoals() {
    const S = this.S, G = this.T.goals;
    if (this.open || !S.intro) return;
    if (!G.harvest && S.stats.harvested > 0 && S.stats.shipped > 0) this.goal('harvest');
    if (!G.meet && !this.strangers.length) this.goal('meet');
    if (!G.fish && S.sea.quest > 1) this.goal('fish');
  }

  goalTask(id) {
    if (id === 'roof') { const s = this.site('roof', ROOF_NEED); return this.lacks(s).length ? t('town.goal.roof', { list: this.siteList(s) }) : t('town.goal.roofGo'); }
    if (id === 'meet') return t('town.goal.meet', { names: nameList(this.strangers.map((n) => this.name(n))) });
    if (id === 'fish') return this.S.sea.quest === 1 ? '' : t('town.goal.fish'); // (his own task says how many: tasks.js)
    return t(`town.goal.${id}`);
  }

  // ---------- the arrival ----------

  /** Where you come ashore on the very first visit (null: the usual spot by the cottage). */
  arrivalSpot() { return !this.S.intro && !this.T.arrived ? { x: FERRY.jetty.x1 - 0.8, z: FERRY.jetty.z } : null; }

  /** Before the welcome is over: Bram on the pier, Hazel at the cottage, both waiting for you. */
  setWelcome() {
    const { host } = this, bram = host.npc('bram'), hazel = host.npc('hazel');
    const stand = (n, x, z, fx, fz) => { n.intro = true; n.inside = false; n.sleep = false; n.route = []; n.doorAnim = null; n.x = x; n.z = z; n.model.face(fx, fz); };
    if (!this.T.arrived) stand(bram, FERRY.jetty.x0 + 0.5, FERRY.jetty.z, 1, 0);
    stand(hazel, HOME.x + 1.5, HOME.z + 4.4, 0.6, 1);
  }

  startIntro() {
    const host = this.host, P = host.player;
    if (!P) { host.later(0.5, () => this.startIntro()); return; }
    if (this.T.arrived) { this.showWay(); return; } // (left in the middle: Hazel still waits by the cottage)
    P.ch.face(-1, 0);
    const B = (i, hop) => ({ who: 'bram', key: `town.arr.${i}`, fx: hop ? () => { host.npc('bram').hop = 1; } : null });
    host.say([B(1, true), B(2), B(3), B(4)], () => {
      const bram = host.npc('bram');
      this.T.arrived = true;
      npcState(this.S, 'bram').met = true;
      bram.intro = false;
      bram.spotName = null;
      this.ferry = { kind: 'off', t: 0 };
      host.game.audio.play('whoosh');
      host.markDirty();
      this.showWay();
    });
  }

  /** The arrow leads to the cottage. */
  showWay() {
    this.host.atlas.setTarget({ key: 'home', name: t('map.home'), icon: '🏠', x: HOME.x + 1.2, z: HOME.z + 5.4, r: 3 });
  }

  introTask() { return t(this.T.arrived ? 'town.task.cottage' : 'town.task.bram'); }

  /** Aunt Hazel by the cottage: it is yours, the Zip-Zap somebody left, the first seeds, and the farming steps if you want. */
  hazelWelcome() {
    const host = this.host, P = host.player, hz = host.npc('hazel');
    const H = (key, fx, more) => ({ who: 'hazel', key, fx, ...more });
    const ask = wantsTutorial(host.game, [P.p], 'island');
    let skip = !ask;
    hz.model.face(P.x - hz.x, P.z - hz.z);
    P.ch.face(hz.x - P.x, hz.z - P.z);
    host.say([
      H('town.hz.1', () => { hz.hop = 1; }), H('town.hz.2'), H('town.hz.3'),
      H('town.hz.4', () => { host.giveItems([['zipzap', 1]], true); host.selectItem('zipzap'); }),
      H('town.hz.5', () => host.giveItems([['radishSeed', 6], ['carrotSeed', 3]], true), { vars: { bagHow: host.bagKey(true) } }),
      ask ? H('isl.hazel.q1.askTut', null, { choices: ['isl.tut.yes', 'isl.tut.no'], onChoice: (i) => { skip = i === 1; } }) : H('isl.hazel.q1.ask'),
    ], () => {
      const S = this.S;
      S.intro = true;
      npcState(S, 'hazel').met = true;
      host.asks.give('hazel', 0); // (her radish: the first request of the day, asks.js)
      host.selectItem('zipzap');
      if (skip) host.skipFarmSteps(ask); else host.setTut(1);
      hz.intro = false;
      hz.spotName = null;
      host.markDirty();
      host.game.ui.toast(t('isl.t.quest'));
    });
  }

  // ---------- the welcome dinner ----------

  startDinner() {
    const host = this.host;
    host.mode = 'festival';
    host.hud.setPrompt('');
    this.scene = 'dinner';
    host.story.fadeTo(1, 0.7, t('town.dinner.fade'), () => {
      const P = host.player;
      host.forceHour = 18.9;
      host.applySky();
      host.hud.setCinema(true);
      host.game.audio.playMusic('party');
      this.cast = STARTERS.map((id, i) => {
        const n = host.npc(id);
        this.hold(n, TABLE.x + [-1.95, -0.65, 0.65, 1.95][i], TABLE.z - 1.15, 0, 1);
        return n;
      });
      P.x = TABLE.x - 3.15; P.z = TABLE.z + 0.1; P.fx = 1; P.fz = 0; P.ch.face(1, 0.55); // (at the end of the table, so everybody is seen)
      host.camView = { pos: new THREE.Vector3(TABLE.x - 0.5, 4.5, TABLE.z + 5.9), look: new THREE.Vector3(TABLE.x - 0.5, 0.45, TABLE.z - 0.5) };
      host.story.fadeTo(0, 0.9, '', () => this.dinnerLines());
    });
  }

  /** Take a villager into a scene: they stand here until letGo. */
  hold(n, x, z, fx, fz) {
    n.busy = true; n.talking = true; n.inside = false; n.sleep = false; n.doorAnim = null; n.route = [];
    n.x = x; n.z = z;
    n.model.group.visible = true;
    n.model.face(fx, fz);
  }

  letGo(list) { for (const n of list) { n.busy = false; n.talking = false; n.spotName = null; } }

  dinnerLines() {
    const host = this.host, L = (who, key, extra = {}) => ({ who, key: `town.dinner.${key}`, fx: () => { if (who) host.npc(who).hop = 1; }, ...extra });
    host.mode = 'walk';
    host.say([
      L('hazel', 1), L('grumbleton', 2), L('rosa', 3), L('bram', 4),
      L('hazel', 5, { choices: ['town.dinner.a', 'town.dinner.b'], onChoice: (i) => this.dinnerEnd(i) }),
    ]);
  }

  dinnerEnd(i) {
    const host = this.host, L = (who, key) => ({ who, key: `town.dinner.${key}`, fx: () => { if (who) host.npc(who).hop = 1; } });
    this.T.mem.you = i;
    host.say([L('hazel', i ? '6b' : '6a'), L('bram', 7), L('rosa', 8)], () => {
      host.mode = 'festival';
      const T = this.T, di = dayIndex();
      T.phase = 1;
      T.openDay = di;
      T.last = di - 1; // (the first letters come at once)
      host.confetti.burst(new THREE.Vector3(TABLE.x, 3, TABLE.z), 0, { colors: PARTY, count: 90, speed: 7, up: 5, life: 1.8, gravity: -5 });
      host.game.audio.play('fanfare');
      for (const id of STARTERS) host.addPts(id, 10);
      host.grant({ deco: 'banner', coins: 60 });
      host.markDirty();
      host.later(1.8, () => host.story.fadeTo(1, 0.7, '', () => {
        this.scene = null;
        this.letGo(this.cast);
        this.cast = null;
        host.forceHour = null;
        host.camView = null;
        host.hud.setCinema(false);
        this.board.newDay(now());
        this.refresh();
        host.applySky();
        host.game.audio.playMusic('hub');
        host.snapCamera();
        host.story.fadeTo(0, 0.7, '', () => { host.mode = 'walk'; host.game.ui.toast(t('town.t.open'), 4600); });
      }));
    });
  }

  // ---------- [B] ----------

  /** What wins over the villagers and the usual places: the work to be done here. */
  first(P, out, nm) {
    const near = (p, r) => Math.hypot(P.x - p.x, P.z - p.z) < r, T = this.T;
    if (!this.S.intro) return false;
    if (!T.goals.roof && near({ x: LADDER.x, z: LADDER.z + 0.75 }, 1.05)) {
      return this.siteAction(out, nm, 'roof', { base: ROOF_NEED, what: t('town.roof'), work: 'town.h.roof', done: () => this.roofDone() });
    }
    if (near({ x: LAMP_BOX.x, z: LAMP_BOX.z + 0.8 }, 1.15)) {
      if (!T.goals.lamps) { out.b = { text: nm('town.h.lamps'), fn: () => this.work('lamps', 'lights', 0, 'lamps', () => this.lampsDone()) }; return true; }
      if (!this.upkeep.is('lamps')) { out.b = { text: t('town.lampsOk'), fn: () => this.host.game.audio.play('beep') }; return true; }
    }
    if (this.dinnerReady && near(TABLE, 3.4)) { out.b = { text: nm('town.h.dinner'), fn: () => this.startDinner() }; return true; }
    for (const p of this.parts) if (p.first?.(P, out, nm)) return true;
    return false;
  }

  roofDone() {
    this.goal('roof');
    this.host.later(1.2, () => this.host.grant({ deco: 'flag' })); // (Grumbleton's, for the gable)
  }

  lampsDone() {
    this.goal('lamps');
    this.host.applySky();
    this.host.later(1.2, () => this.host.grant({ deco: 'lhLamp' }));
  }

  interactions(P, out, nm) {
    for (const p of this.parts) if (p.interactions?.(P, out, nm)) return true;
    return false;
  }

  /** [B] at a landmark's door (actions.js): what it is, or what it waits for. */
  place(pl, P, out, nm) {
    if (this.house.id === pl.id && this.house.place(out, nm)) return;
    if (pl.id === 'mine' && this.mine.place(out, nm)) return;
    if (pl.id === 'keep' && this.loom.place(out, nm)) return;
    if (pl.id === 'school' && this.school.place(out, nm)) return;
    if (pl.id === 'garage' && this.mend.place(out, nm)) return;
    if (pl.id === 'lighthouse' || pl.id === 'hill') return; // (their own things: story.js, hops.js, games.js)
    const key = `place.${pl.id}.${pl.id === 'burrow' && this.lives('mumble') ? 'open' : 'sign'}`;
    out.b = { text: `${nm('isl.h.sign')} · ${this.host.placeName(pl)}`, fn: () => this.host.say([{ key }]) };
  }

  /** The map's line under a landmark's name. */
  placeInfo(pl) {
    if (pl.id === 'castle') return this.house.info();
    if (pl.id === 'mine') return this.mine.info();
    if (pl.id === 'camp') return this.camp.info();
    if (pl.id === 'keep') return this.loom.info();
    if (pl.id === 'school') return this.school.info();
    if (pl.id === 'garage') return this.mend.info();
    return '';
  }

  // ---------- the island's hooks (odd.js passes them on) ----------

  newDay(at) { this.checkGoals(); for (const p of this.parts) p.newDay?.(at); this.refresh(); }

  todayNews(at) { return this.parts.flatMap((p) => p.todayNews?.(at) || []); }

  tick(at) {
    this.checkGoals();
    for (const p of this.parts) p.tick?.(at);
  }

  talk(n, done) {
    if (this.camp.talk(n, done) || this.board.talk(n, done)) return true; // (what you carry for them comes before what they ask)
    return this.feast.talk(n, done) || this.loom.talk(n, done) || this.mend.talk(n, done) || this.air.talk(n, done) || this.voyage.talk(n, done) || this.market.talk(n, done);
  }

  hasNews(id) { return this.camp.hasNews(id) || this.loom.hasNews(id) || this.mend.hasNews(id) || this.air.hasNews(id) || this.voyage.hasNews(id) || this.feast.hasNews(id) || this.market.hasNews(id) || this.board.hasNews(id); }

  mapItems() {
    const out = this.host.story.mapItems().concat(this.parts.flatMap((p) => p.mapItems?.() || []));
    const G = this.T.goals;
    if (this.S.intro && !this.open) {
      if (!G.roof) out.push({ key: 'goal:roof', icon: '🔨', name: t('town.roof'), x: LADDER.x, z: LADDER.z + 0.8 });
      if (!G.lamps) out.push({ key: 'goal:lamps', icon: '💡', name: t('town.lampBox'), x: LAMP_BOX.x, z: LAMP_BOX.z + 0.8 });
      if (this.dinnerReady) out.push({ key: 'goal:dinner', icon: '🍽️', name: t('town.map.dinner'), x: TABLE.x, z: TABLE.z + 2 });
    }
    return out;
  }

  /** Lines for the task list (after the farming steps and the story). */
  tasks() {
    const out = [];
    if (this.dinnerReady) out.push(`🍽️ ${t('town.task.dinner')}`);
    else if (!this.open) out.push(...this.goalsLeft.map((g) => this.goalTask(g)).filter(Boolean).map((s) => `🏠 ${s}`));
    out.push(...this.camp.tasks(), ...this.upkeep.tasks());
    return out;
  }

  /** ...and the lines that come further down: what you have taken on yourself. */
  jobs() { return [...this.loom.tasks(), ...this.school.tasks(), ...this.mend.tasks(), ...this.air.tasks(), ...this.voyage.tasks(), ...this.feast.tasks(), ...this.market.tasks(), ...this.board.tasks(), ...this.house.tasks()]; }

  /** Where a newcomer in the camp is now (talk.js scheduleNpc), or null. */
  schedule(id, at) { return this.camp.schedule(id, at); }
  /** ...and where everybody is on a market day; null: their usual day. */
  gathering(id, at) { return this.market.schedule(id, at); }

  update(dt) {
    const host = this.host, P = host.player;
    if (!this.S.intro && this.T.arrived && P && host.mode === 'walk' && Math.hypot(P.x - HOME.x - 1.5, P.z - HOME.z - 5) < 5) this.hazelWelcome();
    if (this.table.visible) this.table.userData.candles.forEach((c, i) => c.scale.set(1, 1 + Math.sin(host.time * 9 + i * 2) * 0.15, 1));
    this.updateFerry(dt);
    for (const p of this.parts) p.update?.(dt);
  }

  // ---------- the ferry ----------

  /** The ferry comes in with somebody, or sails off again; between times the jetty is empty. */
  sail(kind) { this.ferry = { kind, t: 0 }; this.host.map.ferry.visible = true; }

  updateFerry(dt) {
    const f = this.host.map.ferry, A = this.ferry;
    if (!A) { if (this.T.arrived && f.visible) f.visible = false; return; }
    A.t += dt;
    const dur = 9, k = Math.min(1, A.t / dur), far = 34;
    if (A.kind === 'off') { const e = Math.max(0, (A.t - 1.5) / (dur - 1.5)); f.position.x = FERRY.x + e * e * far; } else f.position.x = FERRY.x + (1 - k) * (1 - k) * far;
    f.rotation.z = Math.sin(this.host.time * 1.7) * 0.02;
    if (k < 1) return;
    this.ferry = null;
    f.position.x = FERRY.x;
    if (A.kind === 'in') { A.then?.(); this.ferry = { kind: 'off', t: -4 }; } else f.visible = false;
  }

  dispose() { for (const p of this.parts) p.dispose?.(); }
}

