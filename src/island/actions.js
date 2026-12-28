import * as THREE from 'three';
import { timingScale } from '../core/assist.js';
import { t, tFor } from '../core/i18n.js';
import { now, count, give, take, HOTBAR } from './save.js';
import { ITEMS, CROPS, inSeason } from './items.js';
import { heightAt, SEA_Y, DIVE_BOAT, BIN, MAILBOX, STORE, BRIDGE, ROCKFALL, SPREAD } from './map.js';
import { tileAt, tileCenter, stageOf, minutesLeft, FIELDS, cropNight } from './farm.js';
import { dayKey } from './calendar.js';
import { BRIDGE_WOOD, PARTY, itemName } from './common.js';

// What the player does (part of SoloIslandScene): what [A] and [B] mean where you stand, jumping, tools, planting, and harvesting.

const FARM_OBJS = ['sprinkler', 'scarecrow'];
const SELLABLE = new Set(['crop', 'fish', 'sea', 'treasure', 'dish', 'produce', 'crystal', 'forage']);
const TALK_R = 2.0;
const DOOR_R = 1.9;
const CAB_R = 1.2; // a Game Hall cabinet (the nearest one: they stand 1.1 apart)
// The solo island's buttons: [A] jumps, [B] is the one "use" button (tools, talking, picking up, going in),
// [C] is back in panels. Keyboard: Space / E / Q, Esc opens the menu (Q too), Tab the bag, F the journal, 1-9 the
// hotbar. Gamepad (padLayout 'island', input.js): A jumps, X uses, B is back (it never picks), Start opens
// the menu, the D-pad picks the hotbar slot (left/right), opens the bag (up) and the journal (down).
const JUMP_V = 7.4, GRAVITY = 26; // a bean hop: about a meter high, 0.57 s and 3.5 m in the air
const SNAP = 0.3; // walking down a slope or a small step keeps your feet on the ground (more: you fall)
// Signs you can read with [B].
const SIGNS = [
  { x: BRIDGE.x + BRIDGE.len / 2 + 1.0, z: BRIDGE.z + 2.0, key: 'isl.sign.bridge', bridge: true },
  { x: -5.2, z: 40.6, key: 'isl.sign.cafe', key2: 'isl.sign.cafe2', when: (S) => S.cafe.repaired },
  { x: -2, z: 42.6, key: 'isl.sign.dive2' },
  { x: -7.6, z: 4.2, key: 'isl.sign.barn', key2: 'isl.sign.barn2', when: (S) => S.unlocks.barn },
];
const BERRIES = SPREAD.find((p) => p.id === 'berries');

export class Actions {
  // ---------- the player's actions ----------

  /** What [A] and [B] would do right now: { a: { text, fn }, b: { text, fn }, tile }. */
  interactions() {
    const P = this.player;
    const S = this.save;
    const out = { a: null, b: null, tile: null, hl: null };
    if (!P) return out;
    const fx = P.x + P.fx * 0.95, fz = P.z + P.fz * 0.95;
    const held = this.held;
    const nm = (k, v) => tFor(P.p, k, v);
    // a game that takes over [B] (throwing snowballs, searching the bushes)
    if (this.games.override(P, out, nm)) return this.fillDefaults(out, held);
    // up on a roof, a ledge, a rock or in the air: only what is up there (a chest, a bell), not the doors,
    // villagers or fields down below
    if (!this.indoors && (P.air || P.fy > this.map.floorAt(P.x, P.z, S.unlocks.bridge) + 1.0)) {
      if (!this.play.interactions(P, out, nm) && !this.hops.interactions(P, out, nm, true)) this.surprise.interactions(P, out, nm);
      if (!out.a) out.a = this.odd.heldAction(held?.id, nm); // the magic ball (magicball.js)
      return this.fillDefaults(out, held);
    }
    if (this.indoors) {
      this.bagUi.interactions(P, out, nm); // the storage chest
      if (!out.b) this.shelf.interactions(P, out, nm); // the trophy shelf
      if (!out.b) this.builder.interactions(P, out, nm);
      if (!out.b) out.b = { text: '', fn: () => this.openBag() };
      if (!out.a) out.a = { text: '', fn: () => this.doTool(held?.id, null) };
      return out;
    }
    // game places (the nearest: the Game Hall's cabinets and the fairground's attractions stand side by side)
    let door = null, nd = Infinity;
    for (const pl of this.map.places) {
      if (pl.id === 'burrow' && !S.unlocks.burrow) continue;
      const d = Math.hypot(P.x - pl.door.x, P.z - pl.door.z);
      if (d > (pl.cabinet !== undefined && pl.room !== 'fair' ? CAB_R : DOOR_R) || d >= nd) continue;
      if (pl.lock === 'mine' && !S.unlocks.mine) continue; // the rockfall below says what to do
      door = pl; nd = d;
    }
    for (const pl of door ? [door] : []) {
      if (this.placeOpen(pl)) {
        const fn = () => this.enterPlace(pl);
        out.a = { text: `${nm('isl.enter')} · ${t(`game.${pl.key}`)}`, fn };
        out.b = { text: '', fn };
      } else out.a = { text: t(`isl.locked.${pl.lock}`), fn: () => this.game.audio.play('bump') };
      return out;
    }
    // knocking on the door of someone who is at home (homes.js)
    if (this.puzzles.interactions(P, out, nm)) return this.fillDefaults(out, held); // a puzzle door (puzzles.js)
    if (this.homes.interactions(P, out, nm)) return this.fillDefaults(out, held);
    // a crab right at your feet that needs a hand wins over a villager standing by (crabs.js)
    if (this.crabs.interactions(P, out, nm, 1.25)) return this.fillDefaults(out, held);
    // townsfolk
    let best = null, bd = TALK_R;
    for (const n of this.npcs) {
      if (n.away || n.inside || n.doorAnim || this.festGame?.run) continue; // (nobody stops to chat in the middle of a festival game)
      const d = Math.hypot(P.x - n.x, P.z - n.z);
      if (d < bd) { bd = d; best = n; }
    }
    // two who disagree and wait for your word (village.js, smalltalk.js)
    const C = this.village.chat, wait = C?.phase === 'ask' && Math.hypot(P.x - (C.a.x + C.b.x) / 2, P.z - (C.a.z + C.b.z) / 2) < 3.6;
    if (wait) out.b = { text: nm('sm.join'), fn: () => this.smalltalk.join(C) };
    else if (best) {
      const name = t(`isl.npc.${best.id}`);
      out.b = { text: best.sleep ? t('isl.h.asleep', { name }) : nm('isl.h.talk', { name }), fn: () => this.talkTo(best), npc: best };
    }
    const near = (x, z, r = 1.7) => Math.hypot(fx - x, fz - z) < r || Math.hypot(P.x - x, P.z - z) < r;
    // the egg basket or the mystery pot stands a step from the shipping bin: at the basket, the basket wins
    // (play-test: walking up to the egg said "Shipping bin: hold a crop")
    if (!out.b) this.todayBoard.interactions(P, out, nm);
    // (an empty mailbox gives way to the Cinderpup, who lives next to it)
    // (turned to the mailbox with somebody to write to: the mailbox)
    const write = !S.mail.length && S.intro && this.post.others.length > 0, mbx = MAILBOX.x - P.x, mbz = MAILBOX.z - P.z;
    const toBox = write && (mbx * P.fx + mbz * P.fz) / (Math.hypot(mbx, mbz) || 1) > 0.8;
    if (!out.b && !S.mail.length && !toBox && this.worlds.has('soulspire')) this.worlds.pup.interactions(P, out, nm);
    if (!out.b && near(MAILBOX.x, MAILBOX.z)) out.b = S.mail.length ? { text: nm('isl.h.mail'), fn: () => this.openLetter() } : write ? { text: nm('post.h.write'), fn: () => this.post.open() } : S.photos?.length ? { text: nm('isl.h.album'), fn: () => this.photo.openAlbum() } : { text: t('isl.h.mailNone'), fn: () => this.game.audio.play('bump') };
    if (!out.b && near(BIN.x, BIN.z, 1.9)) {
      out.b = held && SELLABLE.has(ITEMS[held.id]?.kind) ? { text: nm('isl.h.ship', { item: itemName(held.id) }), fn: () => this.ship(held.id) } : { text: nm('isl.h.shipNone'), fn: () => this.game.audio.play('bump') };
    }
    if (!out.b && near(STORE.x, STORE.z + 3.2, 1.8)) {
      const rosa = this.npc('rosa');
      out.b = rosa.sleep ? { text: t('isl.h.asleep', { name: t('isl.npc.rosa') }), fn: () => this.talkTo(rosa) } : { text: nm('isl.h.shop'), fn: () => this.talkTo(rosa) };
    }
    // the barn, the workbench, the cottage door, the calendar board
    if (!out.b) this.ranch.interactions(P, out, nm);
    if (!out.b) this.builder.interactions(P, out, nm);
    if (!out.b) this.zipzap.interactions(P, out, nm); // Pip's gadget bench by the rocket
    if (!out.b) this.greenhouse.interactions(P, out, nm);
    if (!out.b) this.museum.interactions(P, out, nm);
    if (!out.b) this.story.interactions(P, out, nm);
    if (!out.b) this.seasons.interactions(P, out, nm);
    if (!out.b) this.seasons.shellAction(P, out, nm);
    if (!out.b) this.crabs.interactions(P, out, nm); // crabs to help, Crab Cove's sign and dance
    if (!out.b) this.hops.interactions(P, out, nm, false); // hop trails, chests, the lookout (hops.js)
    if (!out.b) this.surprise.interactions(P, out, nm); // the day's surprise (surprise.js)
    if (!out.b) this.todayBoard.interactions(P, out, nm);
    if (!out.b) this.village.interactions(P, out, nm); // Aunt Hazel's prize pumpkin
    if (!out.b) this.robot.interactions(P, out, nm); // Bolt: eggs for you, chores or rest
    if (!out.b) this.odd.interactions(P, out, nm); // the odd-adventure round's places and guests (odd.js)
    if (!out.b) this.events.interactions(P, out, nm); // a storm's finds, the ghost captain, the rainbow, the mystery // the egg basket or the mystery pot (today.js)
    if (!out.b) this.games.interactions(P, out, nm); // island mini-games (games.js)
    if (!out.b) this.play.interactions(P, out, nm); // villagers at play (play.js)
    // the Party Pier: the ferry to play together, and the badge board (ferry.js)
    if (!out.b) this.ferry.interactions(P, out, nm);
    // Shell Isle: the boat trip, and the palms, pools and treasure there
    if (!out.b) this.isle2.boatAction(P, out, nm);
    this.isle2.interactions(P, out, nm);
    // the dive boat's ladder
    if (!out.b && Math.hypot(P.x - (DIVE_BOAT.x - 1.0), P.z - (DIVE_BOAT.z + 1.1)) < 1.4) {
      out.b = S.sea.suit ? { text: nm('isl.h.dive'), fn: () => this.startDive() } : { text: t('isl.h.diveNeed'), fn: () => this.game.audio.play('bump') };
    }
    // the café (repair, stove, counter)
    if (!out.b) this.cafe.interactions(P, out, nm);
    // the bridge
    const bx = BRIDGE.x + BRIDGE.len / 2 + 0.4;
    if (!out.b && !S.unlocks.bridge && Math.hypot(P.x - bx, P.z - BRIDGE.z) < 2.4) {
      out.b = count(S, 'wood') ? { text: nm('isl.h.bridge', { n: S.unlocks.bridgeWood, m: BRIDGE_WOOD }), fn: () => this.giveWood() } : { text: t('isl.h.bridgeNeed', { n: S.unlocks.bridgeWood, m: BRIDGE_WOOD }), fn: () => this.readSign(SIGNS[0]) };
    }
    // pickups
    if (!out.b) {
      for (const b of this.branches) {
        if (b.g.visible && near(b.x, b.z, 1.4)) { out.b = { text: nm('isl.h.pick', { item: t('isl.i.wood') }), fn: () => this.pickBranch(b) }; break; }
      }
    }
    if (!out.b) {
      for (const [id, f] of Object.entries(this.finds)) {
        if (f.g.visible && near(f.x, f.z, 1.5)) { out.b = { text: nm('isl.h.pick', { item: t(`isl.i.${id}`) }), fn: () => this.pickFind(id) }; break; }
      }
    }
    if (!out.b) {
      for (const s of SIGNS) if (near(s.x, s.z, 1.3)) { out.b = { text: nm('isl.h.sign'), fn: () => this.readSign(s) }; break; }
    }
    // the wild berry bush on the meadow: a few berries once a day
    if (!out.b && near(BERRIES.x, BERRIES.z, 1.5) && !this.isle2?.here()) {
      out.b = S.berryDay === dayKey() ? { text: t('spr.h.picked'), fn: () => this.game.ui.toast(t('spr.h.picked'), 1400) } : { text: nm('spr.h.berries'), fn: () => this.pickBerries() };
    }
    // the rockfall (the Zip-Zap's rock buster breaks it)
    if (!S.unlocks.mine && Math.hypot(P.x - ROCKFALL.x, P.z - ROCKFALL.z) < 3.4) {
      const zip = held?.id === 'zipzap';
      out.a = zip && S.unlocks.rockBuster ? { text: nm('isl.h.rocks'), fn: () => this.hitRocks(), ok: true, zz: { kind: 'break', pos: new THREE.Vector3(ROCKFALL.x, heightAt(ROCKFALL.x, ROCKFALL.z) + 1.8, ROCKFALL.z + 1.2) } }
        : { text: t(S.unlocks.rockBuster ? 'zz.h.holdZipRocks' : 'isl.h.rocksNeed', { bag: this.zapKey() }), fn: () => this.game.audio.play('bump') };
    }
    // ore rocks, big boulders, tall grass and trees (zipzap.js), the winter sled
    if (!out.a) out.a = this.zipzap.gatherAction(P, held?.id, nm);
    this.seasons.sled.interactions(P, out, nm);
    // fishing, and the books
    if (!out.a && held?.id === 'rod') {
      const spot = this.fishSpot();
      if (spot) out.a = { text: nm('isl.h.cast'), fn: () => { this.mode = 'fish'; this.fishing.start(spot.where, spot.x, spot.z); }, ok: true };
    }
    if (!out.a && held?.id === 'fishlog') out.a = { text: nm('isl.h.log'), fn: () => this.openLog() };
    if (!out.a && held?.id === 'camera') out.a = { text: nm('isl.h.photo'), fn: () => this.photo.start() };
    if (!out.a) out.a = this.odd.heldAction(held?.id, nm); // the magic ball (magicball.js)
    if (!out.a && held?.id === 'album') out.a = { text: nm('isl.h.albumBook'), fn: () => this.photo.openAlbum() };
    if (!out.a && held?.id === 'recipes') out.a = { text: nm('isl.h.book'), fn: () => this.cafe.openCook(true) };
    // the field: the tile in front (with the Zip-Zap's long reach also the one behind it, when the first
    // has nothing to do)
    if (!out.a) {
      const tiles = [];
      for (const d of held?.id === 'zipzap' ? this.zipzap.reaches() : [0.9]) {
        const tl = tileAt(P.x + P.fx * (d + 0.05), P.z + P.fz * (d + 0.05), !!S.unlocks.greenhouse);
        if (tl && !tiles.some((x) => x.key === tl.key)) tiles.push(tl);
      }
      let pick = null;
      for (const tile of tiles) {
        const a = this.fieldAction(tile, held, nm);
        if (!pick) pick = { tile, a };
        if (a?.ok) { pick = { tile, a }; break; }
      }
      if (pick) {
        out.tile = pick.tile;
        out.a = pick.a;
        out.hl = out.a?.ok ? 0x9ff07a : out.a?.bad ? 0xff8fa8 : 0xffffff;
      }
    }
    return this.fillDefaults(out, held);
  }

  /** What [B] does on one field tile with what you hold (the Zip-Zap picks the action by the tile). */
  fieldAction(tile, held, nm) {
    const tl0 = this.farm.tile(tile.c, tile.r, tile.f);
    const tl = tl0 && !tl0.grass ? tl0 : null; // grass under a sprinkler counts as untilled
    const weed = this.farm.hasWeed(tile.c, tile.r, tile.f);
    const stage = tl ? stageOf(tl) : -1;
    const id = held?.id, it = ITEMS[id], zip = id === 'zipzap';
    const c = tileCenter(tile.c, tile.r, tile.f);
    const pos = new THREE.Vector3(c.x, heightAt(c.x, c.z) + 0.4, c.z);
    const zz = (kind) => ({ kind, pos });
    const wet = !!tl && tl.wetUntil > now();
    let a = null;
    if (stage === 3) a = { text: nm('isl.h.harvest'), fn: () => this.doHarvest(tile), ok: true, zz: zz('harvest') };
    else if (tl0?.obj) a = { text: nm('isl.h.takeObj', { item: itemName(tl0.obj) }), fn: () => this.takeFarmObj(tile), ok: true };
    else if (FARM_OBJS.includes(id) && !weed && !tl?.crop) a = { text: nm('isl.h.placeObj', { item: itemName(id) }), fn: () => this.placeFarmObj(tile, id), ok: true };
    else if (weed) a = zip ? { text: nm('isl.h.cut'), fn: () => this.doZap('cut', tile), ok: true, zz: zz('cut') } : { text: t('isl.h.weed', { bag: this.zapKey() }), fn: () => this.game.audio.play('bump'), bad: true };
    else if (zip) {
      if (!tl) a = { text: nm('isl.h.till'), fn: () => this.doZap('till', tile), ok: true, zz: zz('till') };
      else if (!wet) a = { text: nm('isl.h.water'), fn: () => this.doZap('water', tile), ok: true, zz: zz('water') };
      else if (!tl.crop) a = { text: t('zz.h.wetSoil', { bag: this.bagKey() }), fn: () => this.zipzap.fizzle() };
    } else if (it?.kind === 'seed' && tl && !tl.crop && !this.canPlantHere(tile, it.crop)) a = { text: this.offSeasonText(it.crop), fn: () => this.offSeason(it.crop), bad: true };
    else if (it?.kind === 'seed') a = tl && !tl.crop ? { text: nm('isl.h.plant', { item: itemName(id) }), fn: () => this.doPlant(tile, id), ok: true } : !tl ? { text: t('isl.t.tillFirst'), fn: () => this.game.audio.play('bump'), bad: true } : null;
    else if (!tl) a = { text: t('isl.h.pickTool', { bag: this.zapKey() }), fn: () => this.game.audio.play('bump') };
    if (tl?.crop && stage < 3) {
      const crop = itemName(tl.crop);
      // outside, crops nearly sleep at night (farm.js); the greenhouse keeps going
      const info = wet ? t(!tile.f && cropNight() ? 'isl.h.growingNight' : 'isl.h.growing', { item: crop, m: minutesLeft(tl) }) : t('isl.h.dry', { item: crop });
      a = a?.ok ? { ...a, text: `${a.text} · ${info}` } : { text: info, fn: a?.fn || (() => (zip ? this.zipzap.fizzle() : this.game.audio.play('dash'))) };
    }
    return a;
  }

  /** With nothing special around: the bag (b) and a swing of the held tool (a). */
  fillDefaults(out, held) {
    if (!out.b) out.b = { text: '', fn: () => this.openBag() };
    if (!out.a) out.a = { text: '', fn: () => this.doTool(held?.id, null) };
    return out;
  }

  /**
   * The one [B] "use" action out of what interactions() found: b is talking, picking up, doors and shops;
   * a is the held tool. Things and places win over the tool; a villager wins only when you face them.
   */
  useAction(ia) {
    const { a, b } = ia;
    if (b?.text && a?.text) {
      // places and things (sail, sign, bin, mailbox, shop, knock...) win; a villager only when you face them
      const P = this.player, n = b.npc;
      if (!n || !a.ok) return b;
      const dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz) || 1;
      return (dx * P.fx + dz * P.fz) / d > 0.5 ? b : a;
    }
    if (b?.text) return b;
    return a || null;
  }

  /** How this player opens the bag: "Tab" on a keyboard, the D-pad up on a gamepad. */
  bagKey(long = false) {
    const p = this.player?.p;
    const pad = p && this.game.input.get(p.deviceId)?.type === 'gamepad';
    return tFor(p, long ? (pad ? 'isl.bagHow.pad' : 'isl.bagHow.kb') : pad ? 'isl.key.bagPad' : 'isl.key.bagKb');
  }

  /** How to take the Zip-Zap in hand: its hotbar key (1-9, or the pad's hotbar buttons), else how to open the bag. */
  zapKey() {
    const it = this.save.inv.find((x) => x.id === 'zipzap');
    if (!it || !(it.slot >= 0 && it.slot < 9)) return this.bagKey();
    return this.onPad ? tFor(this.player?.p, '[ITEMS]') : String(it.slot + 1);
  }

  get onPad() {
    return this.playerDevice?.type === 'gamepad';
  }

  /** The player's device (gamepads: btnPressed has the D-pad, Start, LB/RB... by name). */
  get playerDevice() {
    const p = this.player?.p;
    return p ? this.game.input.get(p.deviceId) : null;
  }

  /**
   * Game speed ("Help me play", core/shell.js) slows the island's activities, not walking about or its menus:
   * a hop trail run, fishing, the mini-games, sledding.
   */
  get speedable() {
    return !!(this.hops?.run && !this.hops.run.done) || ['fish', 'game', 'sled', 'hopgo', 'puzzle', 'tea', 'spell', 'oddgame'].includes(this.mode);
  }

  /** Gamepad layout (input.js): the island's own, and a puzzle lock.s own. */
  get padLayout() {
    return this.mode === 'puzzle' ? 'arcade' : 'island';
  }

  /**
   * You emoted (core/emotes.js): villagers near you react (play.js), and the farm animals (animals.js), your
   * crab friend and the crabs at Crab Cove (crabs.js) and Mitten the cat. heart: little hearts, wave: a wave
   * back, dance: they dance along, laugh: a giggle.
   */
  reactToEmote(kind) {
    const P = this.player;
    if (!P) return 0;
    let n = this.play.onEmote(kind);
    n += this.ranch.onEmote(kind, P);
    n += this.crabs.onEmote(kind, P);
    n += this.worlds.onEmote(kind, P);
    const cat = this.life?.cat?.group;
    if (cat?.visible && Math.hypot(cat.position.x - P.x, cat.position.z - P.z) < 6) {
      const top = cat.position.clone().setY(cat.position.y + 0.9);
      if (kind === 'heart') this.emotes.heartsAt(top, 2); else this.emotes.floatText(top, t('emote.a.cat'), { css: '#ff9f1c', delay: 0.3 });
      n++;
    }
    if (n) this.later(0.35, () => this.game.audio.play(kind === 'laugh' ? 'emoteLaugh' : 'bubble'));
    return n;
  }

  /** [B] in walk mode (E / X): use. */
  useButton(inp, dt, use) {
    if (inp.bPressed) use?.fn();
  }

  /**
   * [A]: jump. The bean jumps about a meter high and three meters far: onto stumps, crates, rocks and
   * ledges (hops.js). Forgiving: a jump still works a moment after walking off an edge, and a press just
   * before landing jumps again on landing.
   */
  jump() {
    const P = this.player;
    if (!P) return;
    if (P.air && !(P.coyote > 0)) { P.buffer = 0.14 * timingScale(P.p); return; }
    if (!P.air && this.slideDir(P, this.walkState)) return; // no foothold on a cliff face: no hopping up it
    // the hop starts here (a jump just after walking off an edge keeps the edge as its start)
    if (!P.air) P.takeoff = P.safe ? { ...P.safe } : { x: P.x, z: P.z, fy: P.fy };
    P.air = true;
    P.coyote = 0;
    P.buffer = 0;
    P.vy = JUMP_V * (this.odd?.modes.fx().jump ?? 1); // (Sporty mode jumps bigger: modes.js)
    P.peak = P.fy;
    P.ch.squash(0.72);
    this.game.audio.play('jump');
    this.worlds?.onJump(P); // the Cinderpup hops along
    this.crabs?.onJump(); // a crab friend dances when you jump
    this.play?.onJump(); // villagers nearby wave (play.js)
    this.odd?.modes.onJump();
  }

  /** Jump physics in the other modes (talking, a panel...): a hop always lands, nothing moves sideways. */
  updateJump(dt) {
    const P = this.player;
    if (!P || this.mode === 'walk' || this.mode === 'sled' || this.mode === 'sail') return;
    this.groundCheck(P, this.walkState); // (a scene may move you while it talks)
    if (P.air) this.updateVertical(P, dt, this.walkState);
  }

  /**
   * Height (the bean can jump): P.fy is where the feet are; P.air while jumping or falling. P.y stays the
   * height you stand on (it follows a fall down, not a jump up: the camera and the other code use it) and
   * P.jy = P.fy - P.y is drawn on top. Standing spots come from map.supportAt: the ground, decks, and the
   * tops of stumps, crates, rocks, ledges and roofs (map.platform, hops.js).
   */
  updateVertical(P, dt, st) {
    const map = this.map;
    if (!P.air) {
      const s = map.supportAt(P.x, P.z, P.fy, st);
      if (s.y >= P.fy - SNAP) {
        P.fy = s.y;
        P.on = s.plat;
        if (!s.water) P.safe = { x: P.x, z: P.z, fy: s.y, plat: s.plat };
      } else {
        // walked off an edge: fall (a jump still works for a moment, not when sliding down a cliff face)
        P.air = true;
        P.vy = 0;
        P.coyote = P.slid ? 0 : 0.12 * timingScale(P.p); // forgiving timing ("Help me play") makes it longer
        P.peak = P.fy;
        P.takeoff = P.safe ? { ...P.safe } : { x: P.x, z: P.z, fy: P.fy };
      }
    }
    if (P.air) {
      P.coyote = Math.max(0, (P.coyote || 0) - dt);
      P.buffer = Math.max(0, (P.buffer || 0) - dt);
      const prev = P.fy;
      P.vy -= GRAVITY * (this.fair?.gravity(P) ?? 1) * dt; // (light on the moon bounce)
      P.fy += P.vy * dt;
      P.peak = Math.max(P.peak ?? P.fy, P.fy);
      const s = map.supportAt(P.x, P.z, Math.max(prev, P.fy), st);
      if (P.vy <= 0 && P.fy <= s.y) {
        if (s.water) this.splash(P);
        else this.land(P, s, prev);
      }
    }
    P.standY = P.air ? Math.min(P.standY ?? P.fy, P.fy) : P.fy;
    P.y = P.standY;
    P.jy = P.fy - P.y;
    P.sy = P.y;
  }

  /** Feet on something again. */
  land(P, s, prevFy) {
    const fell = (P.peak ?? prevFy) - s.y;
    P.fy = s.y;
    P.vy = 0;
    P.air = false;
    P.on = s.plat;
    P.ch.squash(fell > 2 ? 0.55 : 0.7);
    this.game.audio.play('land');
    this.puffs.burst(new THREE.Vector3(P.x, s.y + 0.1, P.z), 0xffffff, { count: fell > 2 ? 10 : 5, speed: 1.6, up: 0.6, size: 0.22, life: 0.4 });
    P.safe = { x: P.x, z: P.z, fy: s.y, plat: s.plat };
    this.hops?.onLand(P, s.plat); // hop trails: off the trail puts you back
    this.games?.onLand(P, s.plat); // leaf piles in autumn
    if (P.buffer > 0) { P.buffer = 0; this.jump(); }
  }

  /** Into the water (or off a hop trail): a little splash, then back where that hop started. */
  splash(P, color = 0x9fe4ff) {
    const at = new THREE.Vector3(P.x, Math.max(P.fy, SEA_Y) + 0.1, P.z);
    this.puffs.burst(at, color, { count: 14, speed: 3, up: 3, size: 0.3, life: 0.6 });
    this.game.audio.play(color === 0x9fe4ff ? 'splat' : 'boing');
    this.putBack(P);
  }

  /** Back to the start of the last hop (with a poof). */
  putBack(P) {
    const to = P.takeoff || P.safe || { x: P.x, z: P.z, fy: this.map.floorAt(P.x, P.z, this.walkState.bridge) };
    P.x = to.x; P.z = to.z; P.fy = to.fy;
    P.air = false; P.vy = 0; P.coyote = 0; P.buffer = 0;
    P.lx = P.x; P.lz = P.z;
    P.standY = P.fy;
    P.ch.squash(0.7);
    this.puffs.burst(new THREE.Vector3(P.x, P.fy + 0.5, P.z), 0xffffff, { count: 10, speed: 2.5, size: 0.3, life: 0.5 });
    this.hops?.onPutBack(P);
  }

  swingTool() {
    this.swing = 1;
    this.player.ch.squash(0.85);
  }

  /** [B] with nothing to work on: the Zip-Zap fizzles, anything else is a little swing. */
  doTool(id) {
    if (id === 'zipzap') this.zipzap.fizzle();
    else { this.swingTool(); this.game.audio.play('dash'); }
  }

  /** The tiles a beam covers: one, three in a row (across the way you face) or 3x3 (Pip's wide beam). */
  areaTiles(tile, area) {
    const out = [tile];
    if (area === 1) {
      const side = Math.abs(this.player.fx) > Math.abs(this.player.fz) ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
      for (const [dc, dr] of side) out.push({ c: tile.c + dc, r: tile.r + dr, f: tile.f });
    } else if (area >= 2) {
      for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) if (dc || dr) out.push({ c: tile.c + dc, r: tile.r + dr, f: tile.f });
    }
    const F = (tl) => FIELDS[tl.f || 0];
    return out.filter((tl) => tl.c >= 0 && tl.r >= 0 && tl.c < F(tl).cols && tl.r < F(tl).rows);
  }

  /** The Zip-Zap on a field tile: till, water or cut (a beam, then the farm does the work). */
  doZap(kind, tile) {
    const S = this.save, at = now();
    const c0 = tileCenter(tile.c, tile.r, tile.f);
    const pos = new THREE.Vector3(c0.x, heightAt(c0.x, c0.z) + 0.3, c0.z);
    if (!this.zipzap.fire(kind, pos)) return;
    const area = this.zipzap.areaFor(kind);
    const burst = (tl, col, o) => { const c = tileCenter(tl.c, tl.r, tl.f); this.puffs.burst(new THREE.Vector3(c.x, heightAt(c.x, c.z) + 0.4, c.z), col, o); };
    if (kind === 'till') {
      let any = false;
      for (const tl of this.areaTiles(tile, area)) {
        const r = this.farm.till(tl.c, tl.r, at, tl.f);
        if (r === 'tilled') { any = true; burst(tl, 0xa8703f, { count: 10, speed: 3, size: 0.3, life: 0.6 }); }
        else if (r === 'weedFirst' && tl === tile) { this.game.ui.toast(t('isl.t.weedFirst')); this.game.audio.play('bump'); }
      }
      if (any && S.tut === 1) this.setTut(2);
    } else if (kind === 'water') {
      let any = false;
      for (const tl of this.areaTiles(tile, area)) {
        if (this.farm.water(tl.c, tl.r, at, tl.f)) { any = true; burst(tl, 0x6fd0ff, { count: 10, speed: 2, up: 1, size: 0.18, life: 0.6, gravity: -12 }); }
      }
      if (any && S.tut === 3 && Object.values(S.tiles).some((tl) => tl.crop && tl.wetUntil > at)) this.setTut(4);
    } else if (kind === 'cut') {
      if (this.farm.cut(tile.c, tile.r, at)) {
        burst(tile, 0x6fbf4a, { count: 12, speed: 3, size: 0.25, life: 0.6 });
        if (Math.random() < 0.35) {
          const seed = Math.random() < 0.6 ? 'radishSeed' : 'carrotSeed';
          give(S, seed, 1);
          this.game.ui.toast(t('isl.t.drop', { item: itemName(seed) }));
        }
      }
    }
    this.markDirty();
  }

  placeFarmObj(tile, id) {
    if (!this.farm.placeObj(tile.c, tile.r, id, now(), tile.f)) { this.game.audio.play('bump'); return; }
    take(this.save, id, 1);
    this.swingTool();
    const { x, z } = tileCenter(tile.c, tile.r, tile.f);
    this.puffs.burst(new THREE.Vector3(x, heightAt(x, z) + 0.4, z), 0xffffff, { count: 10, speed: 3, size: 0.3 });
    this.game.audio.play('land');
    if (id === 'sprinkler') this.game.ui.toast(t('isl.t.sprinkler'), 2400);
    this.markDirty();
  }

  takeFarmObj(tile) {
    const id = this.farm.takeObj(tile.c, tile.r, now(), tile.f);
    if (!id) return;
    give(this.save, id, 1);
    this.game.audio.play('pop');
    this.markDirty();
  }

  /** Outside, seeds only go in during their season (radishes and carrots grow all year). */
  canPlantHere(tile, crop) {
    return !!tile.f || inSeason(crop, this.seasons.season);
  }

  offSeasonText(crop) {
    const list = CROPS[crop].seasons.map((sn) => t(`isl.seasonIn.${sn}`)).join(t('isl.or'));
    return t(this.save.unlocks.greenhouse ? 'isl.h.offSeasonGh' : 'isl.h.offSeason', { item: itemName(crop), list });
  }

  offSeason(crop) {
    const txt = this.offSeasonText(crop);
    this.game.ui.toast(txt, 2600);
    this.game.audio.play('bump');
  }

  doPlant(tile, seedId) {
    const S = this.save;
    const crop = ITEMS[seedId].crop;
    if (this.farm.plant(tile.c, tile.r, crop, now(), tile.f) !== 'planted') return;
    take(S, seedId, 1);
    this.seasons.onPlant();
    this.swingTool();
    const { x, z } = tileCenter(tile.c, tile.r, tile.f);
    this.puffs.burst(new THREE.Vector3(x, heightAt(x, z) + 0.3, z), 0x7a4a2e, { count: 6, speed: 2, size: 0.2, life: 0.5 });
    this.game.audio.play('pop');
    if (S.tut === 2) this.setTut(3);
    // already wet (watered before planting, rain, a sprinkler): the watering step is done too
    if (S.tut === 3 && this.farm.tile(tile.c, tile.r, tile.f)?.wetUntil > now()) this.setTut(4);
    if (!count(S, seedId)) this.game.ui.toast(t('isl.t.noSeeds'));
    this.markDirty();
  }

  doHarvest(tile) {
    const S = this.save;
    const { x, z } = tileCenter(tile.c, tile.r, tile.f);
    // with the Zip-Zap in hand a harvest beam picks it (it never fails: no cool-down wait for crops)
    if (this.held?.id === 'zipzap') { this.zipzap.cool = 0; this.zipzap.fire('harvest', new THREE.Vector3(x, heightAt(x, z) + 0.5, z)); }
    const crop = this.farm.harvest(tile.c, tile.r, now(), tile.f);
    if (!crop) return;
    give(S, crop, 1);
    S.stats.harvested++;
    this.village.onHarvest();
    this.swingTool();
    // a scarecrow nearby sometimes finds one more
    if (this.farm.nearScarecrow(tile.c, tile.r, tile.f) && Math.random() < 0.3) {
      give(S, crop, 1);
      S.stats.harvested++;
      this.later(0.5, () => this.game.ui.toast(t('isl.t.scarecrow', { item: itemName(crop) }), 2000));
    }
    this.confetti.burst(new THREE.Vector3(x, heightAt(x, z) + 0.8, z), 0, { count: 18, speed: 4, up: 4, colors: [CROPS[crop].color, 0xffffff, 0x9be05a], life: 0.9, gravity: -10 });
    this.game.audio.play('star');
    this.game.ui.toast(t('isl.t.harvest', { item: itemName(crop) }));
    if (S.tut <= 5 && S.tut >= 4) this.setTut(6);
    // select what was just picked, so it is easy to ship or show
    if (S.tut === 6 && S.inv.some((it) => it.id === crop && it.slot < HOTBAR)) this.selectItem(crop);
    this.markDirty();
  }

  ship(id) {
    const S = this.save;
    const n = count(S, id);
    if (!n) return;
    take(S, id, n);
    const coins = n * ITEMS[id].sell;
    S.coins += coins;
    S.stats.shipped += n;
    S.stats.earned += coins;
    const lid = this.map.bin.userData.lid;
    lid.rotation.x = -0.8;
    this.later(0.4, () => { lid.rotation.x = 0; });
    this.confetti.burst(new THREE.Vector3(BIN.x, 1.4, BIN.z), 0, { count: 20, speed: 4, up: 4, colors: [0xffd23f, 0xffe47a], life: 1, gravity: -9 });
    this.game.audio.play('coin');
    this.game.ui.toast(t('isl.t.shipped', { n, item: itemName(id), coins }), 2200);
    if (S.tut === 6) this.setTut(7);
    this.markDirty();
  }

  pickBranch(b) {
    this.save.branches[b.i] = now();
    b.g.visible = false;
    give(this.save, 'wood', 1);
    this.puffs.burst(new THREE.Vector3(b.x, 0.4, b.z), 0xc68a52, { count: 8, speed: 3, size: 0.25 });
    this.game.audio.play('pop');
    this.game.ui.toast(t('isl.t.wood'));
    this.markDirty();
  }

  pickFind(id) {
    this.save.found[id] = true;
    give(this.save, id, 1);
    const f = this.finds[id];
    f.g.visible = false;
    this.confetti.burst(new THREE.Vector3(f.x, 1, f.z), 0, { colors: PARTY, count: 30, speed: 5, up: 4, life: 1.2, gravity: -6 });
    this.game.audio.play('star');
    const txt = t('isl.t.found', { item: t(`isl.i.${id}`) });
    this.game.ui.toast(txt, 2200);
    this.markDirty();
  }

  /** The wild berry bush (map.js SPREAD): two berries, once a day. */
  pickBerries() {
    this.save.berryDay = dayKey();
    give(this.save, 'wildBerry', 2);
    this.swingTool();
    this.puffs.burst(new THREE.Vector3(BERRIES.x, 0.9, BERRIES.z), 0xd94a6a, { count: 10, speed: 2.5, size: 0.18, life: 0.5 });
    this.game.audio.play('pop');
    this.game.ui.toast(t('spr.t.berries'), 2000);
    this.markDirty();
  }

  giveWood() {
    const S = this.save;
    const n = Math.min(count(S, 'wood'), BRIDGE_WOOD - S.unlocks.bridgeWood);
    if (n <= 0) return;
    take(S, 'wood', n);
    S.unlocks.bridgeWood += n;
    this.game.audio.play('land');
    this.puffs.burst(new THREE.Vector3(BRIDGE.x, 0.8, BRIDGE.z), 0xc68a52, { count: 16, speed: 4, size: 0.35 });
    if (S.unlocks.bridgeWood >= BRIDGE_WOOD) this.unlock('bridge');
    else this.game.ui.toast(t('isl.h.bridgeNeed', { n: S.unlocks.bridgeWood, m: BRIDGE_WOOD }));
    this.markDirty();
  }

  hitRocks() {
    const S = this.save;
    if (!this.zipzap.fire('break', new THREE.Vector3(ROCKFALL.x, heightAt(ROCKFALL.x, ROCKFALL.z) + 1.2, ROCKFALL.z + 1.2))) return;
    const need = this.zipzap.hitsFor('rockfall');
    S.unlocks.mineHits++;
    this.puffs.burst(new THREE.Vector3(ROCKFALL.x, 1, ROCKFALL.z), 0xbdb8cf, { count: 10, speed: 4, size: 0.4 });
    this.game.audio.play('bump');
    const k = 1 - S.unlocks.mineHits / need;
    this.map.rockfall.scale.set(1, Math.max(0.2, k), 1);
    if (S.unlocks.mineHits >= need) this.unlock('mine');
    else this.game.ui.toast(t('isl.t.rock', { n: need - S.unlocks.mineHits }));
    this.markDirty();
  }

  readSign(s) {
    this.say([{ key: s.when?.(this.save) ? s.key2 : s.key, vars: { m: BRIDGE_WOOD } }]);
  }
}
