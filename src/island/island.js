import * as THREE from 'three';
import { BaseScene } from '../core/scene.js';
import { Character } from '../core/character.js';
import { toon, basic } from '../core/palette.js';
import { addLights } from '../core/world.js';
import { t, tFor, cap } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { Emotes, NO_INPUT } from '../core/emotes.js';
import './texts/island.js';
import './texts/sea.js';
import './texts/yard.js';
import './texts/seasons.js';
import './texts/lighthouse.js';
import './texts/brigade.js';
import './texts/pillowkeep.js';
import './texts/homes.js';
import { Ranch } from './animals.js';
import { Builder } from './build.js';
import { Seasons } from './seasons.js';
import { now, hourOf, since, loadIsland, owns, give, fixSlots, HOTBAR, MIN, HOUR } from './save.js';
import { ITEMS, TOOLS, setPictures } from './items.js';
import { FISH, RECIPES, seaModel, makeDish, hasSeaModel } from './sea.js';
import { thumb } from './thumbs.js';
import { Fishing } from './fishing.js';
import { Cafe } from './cafe.js';
import { IslandMap, heightAt, slopeAt, SEA_Y, DIVE_BOAT, HOME, HALL, BRIDGE, ROCKFALL, BRANCHES, FINDS, FERRY } from './map.js';
import { Farm, stageOf } from './farm.js';
import { Homes, makeHomeMats } from './homes.js';
import { FriendsBook } from './friends.js';
import { Journal } from './journal.js';
import { CrabCare } from './crabs.js';
import './texts/crabs.js';
import './texts/zipzap.js';
import { ZipZap } from './zipzap.js';
import { BagUi } from './bagui.js';
import { makeZipZap } from './models/zipzap.js';
import { NPCS, NPC_IDS, scheduleNow, makeNpcModel } from './npcs.js';
import { IslandHud } from './hud.js';
import { Life } from './life.js';
import { SEASON_ICON, dayKey, dayRand, dayIndex } from './calendar.js';
import { ToastQueue } from './toasts.js';
import { Greenhouse } from './greenhouse.js';
import { TrophyShelf, isTrophy } from './shelf.js';
import { Museum } from './museum.js';
import { Isle2 } from './isle2.js';
import { Photo } from './photo.js';
import { Tournament } from './contest.js';
import { Story } from './story.js';
import { Asks, askList } from './asks.js';
import { LightTop } from './lighttop.js';
import { mesh, box, sph, makeDeco, makeBranch } from './models/island.js';
import { Hops } from './hops.js';
import { HallArcade } from './arcade.js';
import { Puzzles } from './puzzles.js';
import { Surprises } from './surprise.js';
import { TodayBoard } from './today.js';
import './texts/village.js';
import { Village } from './village.js';
import { Fair } from './fair.js';
import { OtherWorlds } from './worlds.js';
import { IslandEvents } from './events.js';
import { musicFor, ambienceFor } from './soundscape.js';
import { Robot } from './robot.js';
import { Odd } from './odd.js';
import { EventLock } from './lock.js';
import { IslandGames } from './games.js';
import { Play } from './play.js';
import { FestGame } from './festgame.js';
import { SeeThrough } from './seethrough.js';
import { Ferry, deliverCoopMail } from './ferry.js';
import { Post } from './post.js';
import { SmallTalk } from './smalltalk.js';
import { School } from './school.js';
import { IslandAtlas } from './atlas.js';
import { PassportBook } from './passport.js';
import { Coach } from './coach.js';
import { syncProfile } from '../core/passport.js';
import { OUTSIDE, guestDone } from '../core/guestlink.js';
import { MOVED, BREACH_ISLES, secondsOn } from '../core/moved.js';
import { IslandLook } from './gfxlook.js';
import { PARTY, itemName } from './common.js';
import { Talk } from './talk.js';
import { Tasks } from './tasks.js';
import { Actions } from './actions.js';
import { Panels } from './panels.js';

// The solo island: a little farming town that is also the menu to the solo games.
// One player (with the profile's name, color and hat). Games are PLACES you walk to; some open through
// island play (fix the bridge, clear the rockfall, befriend Mumble). Crops grow in real time, the light
// follows the real clock, and the townsfolk keep their own daily routines. Saved per profile in
// roster.progress.island (see save.js). Tests can shift the clock with window.__islandTimeOffset (ms).

const SPEED = 6.2;
const PR = 0.42;
const CAM_UP = 14.8, CAM_BACK = 13; // a little higher up (a more top-down view) and never closer than before (12.5 / 13)
const HALL_UP = 5.6, HALL_BACK = 7.6, HALL_LOOK = 1.6; // inside the Game Hall: lower and closer, so the cabinets' emblems read (the roof hides)
// the open-fronted buildings you walk into without a door: their floor, and where the name floats
const ROOMS = [
  { id: 'hall', name: 'isl.hall', x: HALL.x, z: HALL.z, hw: 5.4, z0: HALL.z + 2.6 - HALL.d, z1: HALL.z + 2.6, tag: [5.6, 2.8] },
];
// panels where Esc closes (it arrives as their [C]); anywhere else that is not walking it pauses (freezePause)
const ESC_BACK = new Set(['bag', 'zzbench', 'shop', 'letter', 'cook', 'bench', 'shelf', 'deco', 'museum', 'album', 'board', 'journal', 'crabs', 'today', 'mystery', 'school', 'pier', 'photo', 'scope', 'post']);
const BRANCH_RESPAWN = 15 * MIN;
const ZZ_SCALE = 0.8; // the Zip-Zap in the hand: about half the bean's height (it was 1.55, longer than the bean)
const SLIDE = 1.6, SLIDE_V = 5; // ground steeper than this (a cliff face) has no foothold: you slide down it, this fast

// (The trophy garden between the farm and the square is gone: the greenhouse stands there, and game trophies
// have a shelf in the cottage now: shelf.js. Other decorations arrive in the yard by the cottage: build.js.)

// Day and night from the real clock: [hour, look].
const NIGHT = { hemi: 0x7a88d8, ground: 0x3a4070, hi: 0.8, sun: 0x9fb4ff, si: 0.5, fog: 0x1c2550, water: 0x3a6aa8, night: 1 };
const DAY = { hemi: 0xffffff, ground: 0x9ad48a, hi: 1.45, sun: 0xfff2dd, si: 1.85, fog: 0xbfeeff, water: 0x56c6f0, night: 0 };
const SKY = [
  [0, NIGHT], [4.6, NIGHT],
  [6, { hemi: 0xffb08a, ground: 0x6a7a8a, hi: 1.0, sun: 0xffa070, si: 1.0, fog: 0xffb89a, water: 0x5aa8d8, night: 0.45 }],
  [8, DAY], [16.5, DAY],
  [18.5, { hemi: 0xffc59a, ground: 0x8a8a7a, hi: 1.2, sun: 0xff9a5a, si: 1.35, fog: 0xffb48a, water: 0x58a8d8, night: 0.2 }],
  [20, { hemi: 0x9a8ad0, ground: 0x4a4070, hi: 0.85, sun: 0xb090ff, si: 0.7, fog: 0x4a3a7a, water: 0x3a6aaa, night: 0.7 }],
  [21.5, NIGHT], [24, NIGHT],
];
const _ca = new THREE.Color(), _cb = new THREE.Color();
function skyAt(h) {
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1][0] <= h) i++;
  const [h0, a] = SKY[i], [h1, b] = SKY[i + 1];
  const k = h1 > h0 ? THREE.MathUtils.clamp((h - h0) / (h1 - h0), 0, 1) : 0;
  const col = (key) => _ca.set(a[key]).lerp(_cb.set(b[key]), k).getHex();
  return { hemi: col('hemi'), ground: col('ground'), sun: col('sun'), fog: col('fog'), water: col('water'), hi: a.hi + (b.hi - a.hi) * k, si: a.si + (b.si - a.si) * k, night: a.night + (b.night - a.night) * k };
}

const SKYHOP_LEVELS = 6; // Sky Hop (in Couch)
const BATTLE_COUNT = BREACH_ISLES.reduce((a, b) => a + b, 0);

/** Rewards the games send by mail, from the profile's game progress. */
function gameRewards(p) {
  const out = [];
  const lh = p.lighthouse || {};
  if (lh.crystals > 0) out.push({ id: 'lh1', from: 'lh', items: [['pumpkinSeed', 2]], deco: 'lhLamp' });
  if (lh.flags?.finale) out.push({ id: 'lh2', from: 'lh', items: [['starfruitSeed', 1]], deco: 'lhTrophy' });
  if (lh.crystals > 0) out.push({ id: 'lhc1', from: 'lh', items: [['lampCrystal', 1]] }); // milestone B3: for the museum
  const adv = p.adventure || {};
  if (adv.done) out.push({ id: 'adv1', from: 'adv', items: [['strawberrySeed', 3]], deco: 'flag' });
  if (adv.done2) out.push({ id: 'adv2', from: 'adv', items: [['tomatoSeed', 3]], coins: 100 });
  if (adv.done3) out.push({ id: 'adv3', from: 'adv', items: [['strawberrySeed', 3]], deco: 'bigPudding' }); // the whole story
  const dh = p.duckhunt || {};
  if (dh.best > 0) out.push({ id: 'duck1', from: 'duck', deco: 'duckTrophy', coins: 20 });
  if (dh.bestRound >= 5) out.push({ id: 'duck2', from: 'duck', deco: 'duckGold' });
  const hop = p.skyhop || 0;
  if (hop >= 1) out.push({ id: 'hop1', from: 'hop', items: [['cornSeed', 2]], deco: 'kite' });
  if (hop >= SKYHOP_LEVELS) out.push({ id: 'hop2', from: 'hop', deco: 'hopTrophy' });
  if (p.castleCampaign?.won?.some(Boolean)) out.push({ id: 'castle1', from: 'castle', items: [['pumpkinSeed', 1]], deco: 'banner' });
  const gs = (p.guides?.stars || []).reduce((a, b) => a + (b || 0), 0);
  if (gs >= 3) out.push({ id: 'guides1', from: 'guides', items: [['radishSeed', 5]], deco: 'statue' });
  const br = p.breach || {};
  if (br.bestBattles >= BREACH_ISLES[0]) out.push({ id: 'breach1', from: 'breach', deco: 'bugPlush', coins: 30 });
  if (br.done) out.push({ id: 'breach2', from: 'breach', items: [['starfruitSeed', 1]], deco: 'mechStatue', coins: 100 });
  const ks = p.keepSolo || {};
  if (ks.act1) out.push({ id: 'ks1', from: 'keepsolo', deco: 'pillowFort', coins: 40 }); // Pillow Keep Solo: Big Teddy (Act 1) asleep
  if (ks.final) out.push({ id: 'ks2', from: 'keepsolo', items: [['starfruitSeed', 1]], deco: 'featherTrophy', coins: 120 }); // the Sleepy Sheep (Act 4)
  return out;
}

const _sv = new THREE.Vector3();
const _bean = new THREE.Vector3();
/** Screen pixels of a world point (the same math as UI.place). */
function screenAt(pos, cam) {
  _sv.copy(pos).project(cam);
  return { x: ((_sv.x + 1) / 2) * window.innerWidth, y: ((1 - _sv.y) / 2) * window.innerHeight };
}

const visited = (save, id) => !!save.visited?.[id];

export class SoloIslandScene extends BaseScene {
  // hold to toggle ("Help me play", input.js): decorating's "hold [A]: next thing" (a tap turns): a double tap holds
  get tapHoldButtons() { return this.mode === 'deco' ? ['a'] : null; }
  // a puzzle lock's held buttons (Rock Patrol's push)
  get holdButtons() { return this.mode === 'puzzle' ? this.puzzles?.holds || null : null; }

  /** The island draws with the graphics looks that are on (core/gfx.js, gfxlook.js); a puzzle lock over it (puzzles.js). */
  render(renderer) {
    if (this.look) this.look.render(renderer);
    else renderer.render(this.scene, this.camera);
    this.puzzles?.render(renderer);
  }

  constructor(game, { fromGame = null } = {}) {
    super(game);
    this.toasts = new ToastQueue(game.ui); // one or two pop-ups at a time, paused under panels
    this.key = null;
    this.ownMenu = true; // core/shell.js: out walking, Esc and Start open our own menu, not the game's pause
    // Tab opens the bag here: keep the browser from moving the focus
    this.onTabKey = (e) => { if (e.code === 'Tab') e.preventDefault(); };
    window.addEventListener('keydown', this.onTabKey);
    this.camera.fov = 45;
    this.camera.far = 320;
    this.camera.updateProjectionMatrix();
    this.save = loadIsland(game.roster);
    const S = this.save;
    if (!S.intro && S.born === undefined) S.born = dayIndex(); // (a new island: its first days are quieter: calendar.js newcomer)
    this.asks = new Asks(this); // what villagers ask: one ask each at a time, crops that grow now (asks.js)
    this.asks.fixOld(); // (an old save's open request with a crop that cannot grow now gets its stand-in)
    this.lock = new EventLock(this); // a coming event saved for later (lock.js): first, so today's calendar knows what plays late
    this.lock.prepare(now());

    // night-aware materials: windows, lamps, the lighthouse beam, arcade screens
    const gm = toon(0xffffff).gradientMap;
    this.M = {
      win: new THREE.MeshToonMaterial({ color: 0x9fdcff, gradientMap: gm }),
      lamp: new THREE.MeshBasicMaterial({ color: 0xf3ead2 }),
      beam: new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0, depthWrite: false }),
      screen: new THREE.MeshBasicMaterial({ color: 0x5ad6ff }),
      home: makeHomeMats(), // each villager's own windows (dark while they sleep, homes.js)
    };
    this.scene.background = new THREE.Color(0xbfeeff);
    this.scene.fog = new THREE.Fog(0xbfeeff, 60, 150);
    this.lights = addLights(this.scene, { size: 30 });
    this.lamps = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(0xffc070, 0, 11, 1.4);
      this.scene.add(l);
      this.lamps.push(l);
    }

    this.map = new IslandMap(this.scene, this.M);
    this.farm = new Farm(this.scene, S);
    this.life = new Life(this, this.map);
    this.hud = new IslandHud(game);
    setPictures((id) => this.picture(id));
    this.fishing = new Fishing(this);
    this.cafe = new Cafe(this);

    this.mode = 'walk';
    this.dlg = null;
    this.modeEl = null;
    this.helpEl = null;
    this.launching = false;
    this.secT = 0;
    this.saveT = 0;
    this.dirty = false;
    this.swing = 0;
    this.camPos = new THREE.Vector3();
    this.camTarget = new THREE.Vector3();

    this.buildDynamic();
    this.ferry = new Ferry(this); // the Party Pier: the ferry to play together, and the badge board
    this.school = new School(this); // the school house: the learning games, saved per profile
    this.ranch = new Ranch(this);
    this.builder = new Builder(this);
    this.shelf = new TrophyShelf(this); // game trophies on a shelf in the cottage, with a close-up view (shelf.js)
    this.greenhouse = new Greenhouse(this);
    this.museum = new Museum(this);
    this.isle2 = new Isle2(this);
    this.photo = new Photo(this);
    this.smalltalk = new SmallTalk(this); // your part in the conversations (smalltalk.js)
    this.post = new Post(this); // letters between the children on this device (post.js)
    this.tour = new Tournament(this);
    this.homes = new Homes(this); // everyone's front door (milestone C)
    this.friends = new FriendsBook(this); // hearts, birthdays and favorite gifts (milestone C)
    this.journal = new Journal(this); // Friends, Tasks, Calendar, Fish log, Museum and Passport in one book with tabs
    this.coach = new Coach(this, { fromGame }); // Coach Bo in the Game Hall and the genre passport (core/passport.js)
    this.passport = new PassportBook(this); // the journal's Passport tab
    this.crabs = new CrabCare(this); // crab friends: help crabs, Crab Cove, a crab who follows you (crabs.js)
    this.zipzap = new ZipZap(this); // Pip's Zip-Zap: rocks, grass and trees to zap, the beam, the scan, upgrades
    this.hops = new Hops(this); // jumping: stepping stones, hidden areas with chests, hop trails and races
    this.arcade = new HallArcade(this); // the Game Hall's classic games: the high-score board, Coach's lines (arcade.js)
    this.puzzles = new Puzzles(this); // puzzle locks on chests and three puzzle doors, about one a week (puzzles.js)
    this.bagUi = new BagUi(this); // the bag panel (bag rows + hotbar) and the cottage chest
    this.farm.objModel = (id) => this.builder.model(id); // sprinklers and scarecrows on the field
    this.seasons = new Seasons(this);
    this.spawnNpcs();
    this.surprise = new Surprises(this); // daily surprises: meteor shower, merchant, balloon visitor, bottle map
    this.village = new Village(this); // the villagers' own lives: conversations, reactions, dramas, projects (village.js)
    this.events = new IslandEvents(this); // rare weather events and the seasonal mystery (events.js)
    this.robot = new Robot(this); // Bolt, Pip's chore robot after the greenhouse (robot.js)
    this.odd = new Odd(this); // the odd-adventure round: behaviour modes, the magic ball and what comes slowly after (odd.js)
    this.fair = this.odd.add(new Fair(this)); // the fairground (fair.js)
    this.worlds = this.odd.add(new OtherWorlds(this)); // what you did in the guest games shows on the island (worlds.js)
    this.todayBoard = new TodayBoard(this); // the Today board and the tomorrow hooks (today.js)
    this.games = new IslandGames(this); // skipping stones, kites, hide-and-seek, snowballs, leaf piles
    this.festGame = new FestGame(this); // the festivals' catching games
    this.play = new Play(this); // villagers play: tag, waves, sunset and stars together, little tasks
    // emotes: [EMOTE] (Y / G) opens a wheel over the bean; villagers, animals and crab friends nearby react
    this.emotes = new Emotes(this, { onEmote: (p, kind) => this.reactToEmote(kind) });
    this.story = new Story(this); // milestone B4: the lighthouse story and the lighthouse top
    this.lightTop = new LightTop(this);
    this.atlas = new IslandAtlas(this); // the map (the journal's first tab, M / View) and the arrow that shows the way
    this.mapKey = true; // core/shell.js: M opens the map here instead of switching the sound (the menu has Sound)
    this.checkRewards();

    // the player
    this.player = null;
    const place = this.map.places.find((p) => p.key === fromGame) || (S.last.place && !since(S.last.at, 6 * HOUR) && this.map.places.find((p) => p.id === S.last.place));
    this.spawnAt = place ? (place.face ? { x: place.door.x + place.face.x * 0.7, z: place.door.z + place.face.z * 0.7 } : { x: place.door.x, z: place.door.z + 1.2 }) : { x: HOME.x + 0.8, z: HOME.z + 4.2 };
    if (fromGame === 'dive') this.spawnAt = { x: DIVE_BOAT.x - 1.0, z: DIVE_BOAT.z + 1.0 };
    if (fromGame === 'ferry') this.spawnAt = { x: FERRY.jetty.x0 + 1.2, z: FERRY.jetty.z }; // home from playing together
    if (this.players.length) this.spawn(this.players[0]);
    S.last.place = null;
    this.photo.check();
    this.applyUnlocks(true);
    this.applySky(true);
    this.secondTick();
    this.snapCamera();

    if (fromGame === 'dive' && S.sea.haul) {
      const h = S.sea.haul;
      const n = h.items.reduce((a, [, k]) => a + k, 0);
      this.later(0.8, () => this.game.ui.toast(t('isl.t.got', { item: `${n} × ${t('dive.title')}` }), 1800));
      S.sea.haul = null;
    }
    if (guestDone(this.profile?.id, MOVED.cave).includes('beaten') && secondsOn(this.profile.id, MOVED.cave, dayKey(Date.now()))) this.caveCrystal();
    if (!S.intro) this.later(0.9, () => this.startIntro());
    else if (S.mail.length) this.later(1.2, () => this.mailToast());
    this.updateSound(0, true); // calm island music and ambience (soundscape.js)
    this.look = new IslandLook(this); // the graphics looks that are on (core/gfx.js): glow, wind, softer light, miniature
  }

  // ---------- building ----------

  buildDynamic() {
    const S = this.save;
    // decorations
    this.decoViews = new Map();
    if (S.deco.flag) this.placeDeco('flag', false); // other decorations are yard pieces (build.js), trophies stand on the shelf (shelf.js)
    // branches (wood)
    this.branches = BRANCHES.map(([x, z], i) => {
      const g = makeBranch();
      g.rotation.y = i * 1.7;
      this.put(g, x, z);
      return { i, x, z, g };
    });
    // quest finds
    this.finds = {};
    for (const [id, p] of Object.entries(FINDS)) {
      const g = new THREE.Group();
      if (id === 'feather') { const f = mesh(sph(0.2, 8, 6), 0xff9fd0, 0, 0.3, 0); f.scale.set(0.5, 0.3, 1.6); g.add(f); }
      else if (id === 'starmap') { g.add(mesh(box(0.7, 0.04, 0.5), 0x2e3b6b, 0, 0.1, 0), mesh(sph(0.05, 6, 4), 0xffe14a, 0.1, 0.14, 0.05), mesh(sph(0.05, 6, 4), 0xffe14a, -0.15, 0.14, -0.1)); }
      else g.add(mesh(sph(0.25, 12, 8), toon(0xbff6ff, { emissive: 0x2a5560 }), 0, 0.25, 0));
      const glint = mesh(box(0.08, 0.5, 0.08), basic(0xffffff), 0, 0.9, 0, false);
      g.add(glint);
      g.userData.glint = glint;
      this.put(g, p.x, p.z);
      this.finds[id] = { ...p, g };
    }
    // place labels (game names on their signs)
    this.placeTags = this.map.places.map((pl) => {
      const el = this.game.ui.label('label isl-tag');
      if (pl.room === 'fair') return { pl, el, pos: new THREE.Vector3(pl.door.x, heightAt(pl.door.x, pl.door.z), pl.door.z + 1.7) }; // (on the ground before it: the place itself stays in view)
      return { pl, el, pos: new THREE.Vector3(pl.door.x, heightAt(pl.door.x, pl.door.z) + (pl.cabinet !== undefined ? 3.8 : 2.6), pl.door.z) };
    });
    this.markEl = this.game.ui.label('label isl-mark');
    this.roomTags = ROOMS.filter((R) => R.tag).map((R) => ({ R, el: this.game.ui.label('label isl-tag'), pos: new THREE.Vector3(R.x, heightAt(R.x, R.z) + R.tag[0], R.z + R.tag[1]) }));
  }

  /** Picture of a sea thing or dish (rendered once). */
  picture(id) {
    if (!hasSeaModel(id)) return this.builder ? thumb(this.game.renderer, `craft:${id}`, () => this.builder.model(id), { rx: 0.35, ry: -0.6 }) : '';
    return thumb(this.game.renderer, id, () => seaModel(id), FISH[id] ? { ry: -0.35 } : RECIPES[id] ? { rx: 0.85 } : { rx: 0.45 });
  }

  dishModel(id) {
    const m = makeDish(id);
    m.scale.setScalar(0.7);
    return m;
  }

  put(obj, x, z, y = null) {
    obj.position.set(x, y ?? heightAt(x, z), z);
    this.scene.add(obj);
    return obj;
  }

  /** The pirate flag on the front corner of the house (the one decoration with a spot of its own). */
  placeDeco(id, celebrate) {
    if (this.decoViews.has(id) || id !== 'flag') return;
    const g = makeDeco('flag', this.M);
    this.put(g, HOME.x - 2.35, HOME.z + 2.15, 2.6);
    this.decoViews.set(id, g);
    if (celebrate) this.confetti.burst(g.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0, { colors: PARTY, count: 40, speed: 6, up: 4, life: 1.4, gravity: -6 });
  }

  spawnNpcs() {
    this.npcs = NPC_IDS.map((id) => {
      const model = makeNpcModel(id);
      const at = now();
      const s = scheduleNow(id, at, this.save);
      const n = { id, def: NPCS[id], model, x: s.spot.x, z: s.spot.z, y: 0, route: [], spotName: s.name, sleep: s.sleep, wantIn: s.inside, wantSpot: s.spot, inside: s.inside, moving: false, wanderT: 2, hop: 0 };
      model.group.position.set(n.x, heightAt(n.x, n.z), n.z);
      model.face?.(0, 1);
      this.scene.add(model.group);
      n.tag = this.game.ui.label('label isl-tag');
      n.zzz = this.game.ui.label('label isl-zzz');
      n.zzz.textContent = 'Zzz';
      n.tagPos = new THREE.Vector3();
      return n;
    });
    // Mumble only appears once you know about the meadow... he is always there, just shy.
  }

  npc(id) { return this.npcs.find((n) => n.id === id); }

  // ---------- players ----------

  spawn(p) {
    const ch = new Character(p.color, { hat: p.hat });
    const { x, z } = this.spawnAt;
    ch.group.position.set(x, heightAt(x, z), z);
    this.scene.add(ch.group);
    const hand = new THREE.Group();
    hand.position.set(0.42, 0.42, 0.12);
    ch.pivot.add(hand);
    this.player = { p, ch, x, z, y: heightAt(x, z), jy: 0, vy: 0, fx: 0, fz: 1, hand, toolId: null, toolMesh: null };
    this.groundCheck(this.player, this.walkState);
    ch.face(0, 1);
    this.puffs.burst(new THREE.Vector3(x, 0.6, z), 0xffffff, { count: 14, speed: 4, size: 0.4 });
  }

  /** One player, whichever controls are used: a pad picked up, or the arrow keys, at the first press or push. */
  takeOver() {
    const { input, roster, ui } = this.game, p = roster.players[0], now = p && input.get(p.deviceId);
    if (!p || (now && (now.a || now.b || now.c || Math.abs(now.x) + Math.abs(now.y) > 0.3))) return;
    for (const d of input.devices.values()) {
      const press = d.aPressed || ((d.id === 'kb0' || d.type !== 'keyboard') && (d.bPressed || d.cPressed)); // (other letters are the island's own keys)
      const push = (d.id === 'kb0' || d.id === 'kb1' || d.type !== 'keyboard') && (d.stepX || d.stepY);
      if (d === now || !(press || push)) continue;
      if (d.type !== now?.type) ui.toast(t('solo.takeover'));
      p.deviceId = d.id;
      return;
    }
  }

  handleJoins() {
    const roster = this.game.roster;
    this.takeOver();
    for (const d of this.game.input.joinRequests()) {
      if (roster.players.length) break;
      const p = roster.join(d);
      if (!p) continue;
      this.game.applyProfile(p);
      this.spawn(p);
      this.game.audio.play('join');
    }
    if (this.player && !this.players.includes(this.player.p)) {
      this.scene.remove(this.player.ch.group);
      this.player = null;
    }
    if (!this.player && this.players.length) this.spawn(this.players[0]);
  }

  // ---------- real time ----------

  secondTick() {
    // the season turned while you play: a request whose crop cannot grow now changes (asks.js), and the villager says so
    for (const id of this.asks.seasonCheck()) this.game.ui.toast(t('isl.ask.season', { name: t(`isl.npc.${id}`), list: askList(this.asks.need(id, this.save.quests[id].n)) }), 5000);
    const at = now();
    this.lock.prepare(at); // (first: a locked event played late changes today's calendar)
    // the genre passport: what island life shows (a first harvest, yard pieces, chests found, dishes served...)
    if ((this.ppT = (this.ppT || 0) + 1) % 5 === 0) syncProfile(this.game, { quiet: false });
    fixSlots(this.save); // every stack keeps its own slot (a full bag sends extras to the chest)
    this.farm.tick(at);
    // tutorial: a crop became ripe
    if (this.save.tut === 4 && Object.values(this.save.tiles).some((tl) => stageOf(tl) === 3)) this.setTut(5);
    // tutorial: the seeds got wet another way (rain, snow, a sprinkler): the watering step is done
    if (this.save.tut === 3 && Object.values(this.save.tiles).some((tl) => tl.crop && tl.wetUntil > at)) this.setTut(4);
    for (const n of this.npcs) this.scheduleNpc(n, at);
    for (const b of this.branches) b.g.visible = since(this.save.branches[b.i], BRANCH_RESPAWN, at);
    for (const [id, f] of Object.entries(this.finds)) f.g.visible = this.findActive(id);
    this.ranch.tick(at);
    this.zipzap.tick(at);
    this.seasons.tick(at);
    this.isle2.tick(at);
    this.crabs.tick(at);
    this.hops.tick(at);
    this.surprise.tick(at);
    this.games.tick(at);
    this.arcade?.tick();
    this.puzzles?.tick();
    this.play.tick(at);
    this.photo.check();
    this.story.tick(at);
    this.village.tick(at);
    this.events.tick(at);
    this.robot.tick(at);
    this.odd.tick(at);
    if (this.player?.on?.secret === 'roof') this.village.note('roof'); // up on the game hall roof: someone saw you
    this.todayBoard.tick(at); // (after the others: it tells what they did on a new day)
    const ind = this.indoors;
    if (ind && !this.wasIndoors) this.todayBoard.onEnterHome(); // the evening: what tomorrow brings
    this.wasIndoors = ind;
    this.applySky(false);
    this.chooseLamps();
  }

  applySky() {
    const h = this.forceHour ?? hourOf(); // the Lamp Festival happens at night, whatever the clock says
    this.hour = h;
    const s = this.seasons ? this.seasons.weatherSky(skyAt(h)) : skyAt(h);
    this.night = s.night;
    const L = this.lights;
    L.hemi.color.setHex(s.hemi);
    L.hemi.groundColor.setHex(s.ground);
    L.hemi.intensity = s.hi;
    L.sun.color.setHex(s.sun);
    L.sun.intensity = s.si;
    this.scene.fog.color.setHex(s.fog);
    this.scene.background.setHex(s.fog);
    this.map.water.material.color.setHex(s.water);
    // the sun travels east to west during the day; the moon hangs high in the south-west at night
    const dayK = THREE.MathUtils.clamp((h - 6) / 13, 0, 1);
    this.sunDir = s.night > 0.6 ? new THREE.Vector3(-0.4, 1, 0.5) : new THREE.Vector3(0.9 - dayK * 1.8, 1, 0.55);
    const lit = s.night > 0.3;
    this.M.win.color.setHex(lit ? 0xffd27a : 0x9fdcff);
    this.M.win.emissive.setHex(lit ? 0x9a6a10 : 0x000000);
    this.M.lamp.color.setHex(lit ? 0xffe08a : 0xf3ead2);
    this.M.beam.opacity = lit ? 0.22 : 0;
    this.M.screen.color.setHex(lit ? 0x8ff0ff : 0x5ad6ff);
    // off by day, not just dark: a light at 0 still costs every pixel of every lit material (about a quarter of a frame
    // in simple graphics); switching them on recompiles the materials once, at dusk
    for (const l of this.lamps) { l.intensity = lit ? 14 * Math.min(1, (s.night - 0.3) * 2 + 0.3) : 0; l.visible = lit; }
    this.greenhouse?.lights(lit);
    this.story?.applyLamp(lit); // dark while the story is on, a long beam after the festival
    this.lightTop?.afterSky();
  }

  /** Put the few real point lights on the lamps closest to the player. */
  chooseLamps() {
    const p = this.player || { x: HOME.x, z: HOME.z };
    const spots = [...this.map.lampSpots].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    this.lamps.forEach((l, i) => { const s = spots[i]; if (s) l.position.set(s.x, s.y - 0.4, s.z); });
  }

  phaseName(h) {
    return t(h < 5 || h >= 21 ? 'isl.night' : h < 11 ? 'isl.morning' : h < 17 ? 'isl.day' : 'isl.evening');
  }

  // ---------- inventory and rewards ----------

  giveItems(list, quiet = false) {
    for (const [id, n] of list) {
      give(this.save, id, n);
      if (!quiet) this.gotToast(n > 1 ? `${n} ${itemName(id)}` : itemName(id));
    }
    this.game.audio.play('star');
    this.markDirty();
  }

  /** Hand out a reward: { items, coins, deco, unlock }. */
  grant(r) {
    if (!r) return;
    if (r.items) this.giveItems(r.items);
    if (r.coins) { this.save.coins += r.coins; this.game.audio.play('coin'); this.coinToast(r.coins); }
    if (r.deco) this.addDeco(r.deco);
    if (r.unlock) this.unlock(r.unlock);
    this.markDirty();
  }

  // ---------- toasts that merge (see toasts.js) ----------

  /** "You got: a, b, c" (several gifts at once become one toast). */
  gotToast(item, ms = 1800) {
    this.game.ui.toast('', ms, { group: 'got', add: item, fmt: (v) => t('isl.t.got', { item: v.join(', ') }) });
  }

  /** "+n coins" (coins that arrive together are added up). */
  coinToast(n) {
    this.game.ui.toast('', 1600, { group: 'coins', add: n, fmt: (v) => t('isl.t.coins', { n: v.reduce((a, b) => a + b, 0) }) });
  }

  /** "A letter in the mailbox" / "3 letters in the mailbox". */
  mailToast() {
    const n = this.save.mail.length;
    if (!n) return;
    this.game.ui.toast('', 2600, { group: 'mail', add: n, fmt: (v) => (v[v.length - 1] > 1 ? t('isl.t.mailN', { n: v[v.length - 1] }) : t('isl.t.mail')) });
  }

  /** News of the day (festival, rain, birthday) in one toast. */
  dayToast(text) {
    this.game.ui.toast('', 2800, { group: 'day', add: text, fmt: (v) => v.join(' · ') });
  }

  /** True while a full panel (or the bag) covers the screen: the toast queue waits. */
  get panelOpen() {
    return this.hud.panel.style.display !== 'none' || ['bag', 'zzbench', 'shop', 'letter', 'cook', 'log', 'bench', 'cal', 'menu', 'photo', 'album', 'museum', 'sail', 'board', 'tourEnd', 'festival', 'journal', 'crabs', 'map', 'school', 'pier', 'shelf', 'today', 'mystery', 'post'].includes(this.mode) || !!this.helpEl || !!this.story?.fest;
  }

  picture3d(key, make) {
    return thumb(this.game.renderer, key, make, { rx: 0.35, ry: -0.6 });
  }

  addDeco(id) {
    this.save.deco[id] = true;
    if (isTrophy(id)) { this.village?.note('trophy', { item: `@isl.d.${id}` }); this.shelf.add(id); this.game.ui.toast(t('shelf.t.new', { item: t(`isl.d.${id}`) }), 2400); return; } // onto the trophy shelf in the cottage
    if (id === 'flag') this.placeDeco(id, true);
    else this.builder.addDecoration(id, true);
    this.game.ui.toast(t('isl.t.deco', { item: t(`isl.d.${id}`) }), 2200);
  }

  unlock(key) {
    const S = this.save;
    if (S.unlocks[key]) return;
    S.unlocks[key] = true;
    const msg = { rockBuster: 'zz.t.rockBuster', bridge: 'isl.t.bridge', mine: 'isl.t.mine', burrow: 'isl.t.burrow', bigCan: 'isl.t.bigCan', discount: 'isl.t.discount', starfruit: 'isl.t.starfruit', barn: 'isl.t.barn', rosaHelps: 'isl.t.rosaHelps', goldRod: 'isl.t.goldRod', greenhouse: 'isl.t.greenhouse' }[key];
    if (key === 'greenhouse') this.greenhouse.fix();
    if (key === 'bridge') this.hops.addRiverStones();
    if (key === 'barn') { this.ranch.addAnimal('chicken'); this.ranch.addAnimal('chicken'); this.ranch.refresh(); }
    if (msg) this.game.ui.toast(t(msg), 3000); // (toasts are not read aloud: the narrator reads story and help)
    this.game.audio.play('fanfare');
    this.applyUnlocks(false);
    this.markDirty();
  }

  /** Show the world as the unlocks say (bridge fixed, rocks gone, burrow up). */
  applyUnlocks(first) {
    const U = this.save.unlocks;
    const m = this.map;
    m.bridgeBroken.visible = !U.bridge;
    m.bridgeFixed.visible = !!U.bridge;
    m.rockfall.visible = !U.mine;
    m.burrow.visible = !!U.burrow;
    if (!first) {
      const burst = (x, y, z) => this.confetti.burst(new THREE.Vector3(x, y, z), 0, { colors: PARTY, count: 60, speed: 8, up: 5, life: 1.6, gravity: -7 });
      if (U.bridge && !this.shownBridge) burst(BRIDGE.x, 1.5, BRIDGE.z);
      if (U.mine && !this.shownMine) { burst(ROCKFALL.x, 1.5, ROCKFALL.z); this.puffs.burst(new THREE.Vector3(ROCKFALL.x, 1, ROCKFALL.z), 0xbdb8cf, { count: 30, speed: 5, size: 0.8, life: 1.2 }); }
      if (U.burrow && !this.shownBurrow) { const b = m.places.find((p) => p.id === 'burrow'); burst(b.x, 2, b.z); }
    }
    this.shownBridge = U.bridge;
    this.shownMine = U.mine;
    this.shownBurrow = U.burrow;
  }

  /**
   * Start (Esc) pauses the whole game (core/shell.js) during anything that runs on its own: an activity or a mini-game,
   * a puzzle lock, a panel, a hop trail's run. Out walking (no run) both open the island's own menu instead, and
   * close it again. In a panel you opened yourself (the bag, a shop, the journal...) Esc is one step back: it closes
   * the panel, as people expect of Esc; Start still pauses there.
   */
  freezePause() {
    if (this.launching || this.camView && this.mode === 'walk') return false;
    if (this.mode === 'menu') return false;
    if (ESC_BACK.has(this.mode) && this.game.input.escPressed) return false;
    if (this.mode === 'walk') return !!(this.hops?.run && !this.hops.run.done);
    return true;
  }

  /** The child whose island this is. */
  get profile() { return this.game.solo?.profile || null; }

  /** True while the player is inside the cottage. */
  get indoors() {
    return !!(this.player && this.builder?.inside(this.player));
  }

  get walkState() {
    const U = this.save.unlocks;
    return { bridge: U.bridge, mine: U.mine, burrow: U.burrow, cafe: this.save.cafe.repaired };
  }

  checkRewards() {
    const S = this.save;
    for (const r of gameRewards(this.game.roster.progress)) {
      if (S.rewards[r.id]) continue;
      S.rewards[r.id] = true;
      S.mail.push(r);
    }
    deliverCoopMail(this.profile?.id, S); // gifts for playing together on the shared island (core/coop.js)
    this.post.arrive(); // letters from the other children (core/post.js)
    this.smalltalk.arrive(); // news to tell the villagers
    this.markDirty();
  }

  /** Crystal Caves won, and played today: once a day, Keeper Bram sends a crystal you found (new kinds first). */
  caveCrystal() {
    const S = this.save, today = dayKey();
    if (!S.museum) S.museum = { got: {}, steps: 0 };
    if (S.museum.caveDay === today) return;
    S.museum.caveDay = today;
    const kinds = ['roseQuartz', 'skyTopaz', 'sunCitrine'];
    const id = kinds.find((k) => !S.museum.got[k] && !owns(S, k) && !S.mail.some((m) => m.items?.[0]?.[0] === k)) || kinds[Math.floor(dayRand(`cave:${today}`) * 3)];
    S.mail.push({ id: 'cave', from: 'cave', items: [[id, 1]] });
    this.markDirty();
  }

  /** Today's things with a place, for the map (atlas.js): the Today board, the villagers' projects, rare events. */
  mapToday() {
    return [...this.todayBoard.mapItems(), ...(this.village?.mapItems?.() || []), ...(this.events?.mapItems?.() || []), ...(this.robot?.mapItems?.() || []), ...(this.odd?.mapItems?.() || [])];
  }

  /** The island's music and ambience switches (per profile; old saves: both on). */
  get soundPrefs() {
    const S = this.save;
    if (!S.sound || typeof S.sound !== 'object') S.sound = { music: true, amb: true };
    return S.sound;
  }

  /** Music for the time of day and season (a soft crossfade), ambience for where you are (a few times a second). */
  updateSound(dt, first = false) {
    if (!first && (this.soundT = (this.soundT || 0) - dt) > 0) return;
    this.soundT = 0.25;
    const pr = this.soundPrefs, P = this.player, h = this.forceHour ?? hourOf();
    const season = this.seasons?.season || 'summer';
    const music = musicFor(h, this.isle2?.here() ? 'summer' : season);
    this.game.audio.playMusic(music, { fade: first ? 0 : 4, level: pr.music ? 1 : 0 });
    const amb = P ? ambienceFor({ x: P.x, z: P.z, y: P.fy, h, season, rainy: !!this.seasons?.rainy, indoors: this.indoors, isle: !!this.isle2?.here() }) : {};
    this.game.audio.setAmbience(amb, { level: pr.amb ? 1 : 0 });
    this.soundState = { music, amb, musicOn: pr.music, ambOn: pr.amb };
  }

  markDirty() { this.dirty = true; }

  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    this.game.roster.save();
  }

  // ---------- places ----------

  placeInfo(pl) {
    const p = this.game.roster.progress;
    if (OUTSIDE[pl.guest]) return t('isl.guestOut');
    if (pl.guest) return t('isl.guest') + this.worlds.cabinetInfo(pl.guest);
    if (pl.arcade) return this.arcade.info(pl.key); // a classic game's cabinet: your best (arcade.js)
    switch (pl.key) {
      case 'lighthouse': return p.lighthouse?.flags?.finale ? t('isl.best.lhDone') : p.lighthouse ? t('isl.best.lh', { n: p.lighthouse.crystals || 0 }) : t('isl.best.new');
      case 'adventure': return p.adventure?.done3 ? t('isl.best.adv3') : p.adventure?.done2 ? t('isl.best.adv2') : p.adventure?.done ? t('isl.best.adv1') : p.adventure ? t('isl.best.adv', { n: p.adventure.scene || 1 }) : t('isl.best.new');
      case 'duckhunt': return p.duckhunt?.best ? t('isl.best.duck', { n: p.duckhunt.best }) : t('isl.best.new');
      case 'platformer': return p.skyhop ? t('isl.best.hop', { n: p.skyhop, m: SKYHOP_LEVELS }) : t('isl.best.new');
      case 'castle': { const w = (p.castleCampaign?.won || []).filter(Boolean).length; return w ? t('isl.best.castle', { n: w }) : t('isl.best.new'); }
      case 'guides': { const s = (p.guides?.stars || []).reduce((a, b) => a + (b || 0), 0); return s ? t('isl.best.guides', { n: s }) : t('isl.best.new'); }
      case 'breach': return p.breach?.done ? t('isl.best.breachDone') : p.breach?.bestBattles ? t('isl.best.breach', { n: p.breach.bestBattles, m: BATTLE_COUNT }) : t('isl.best.new');
      case 'school': return this.school.info();
      case 'keepsolo': return p.keepSolo ? t('isl.best.ks', { n: p.keepSolo.acts }) : t('isl.best.new');
      default: return visited(this.save, pl.id) ? '' : t('isl.best.new');
    }
  }

  placeOpen(pl) {
    return !pl.lock || !!this.save.unlocks[pl.lock];
  }

  /** Go in: start the place's game (launch: { key, opts } instead, e.g. a game picked in the school house). */
  enterPlace(pl, launch = null) {
    if (this.launching) return;
    if (pl.school && !launch) { this.school.open(); return; } // the school house: pick a learning game first
    this.launching = true;
    const S = this.save;
    S.last = { place: pl.id, at: now() };
    S.visited = { ...(S.visited || {}), [pl.id]: true };
    this.dirty = true;
    this.flush();
    if (pl.guest) this.game.launchGuest(pl.guest);
    else if (launch) this.game.startGame(launch.key, launch.opts || {});
    else if (MOVED[pl.key]) this.game.launchGuest(MOVED[pl.key]);
    else this.game.startGame(pl.key, pl.opts || {});
  }

  // ---------- frame ----------

  movePlayer(inp, dt) {
    const P = this.player;
    let mx = inp.x, mz = -inp.y;
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    const st = this.walkState;
    this.groundCheck(P, st);
    // behaviour modes (modes.js): Sporty runs faster and keeps sliding a moment after a turn, Sneaky tiptoes slowly
    const fxm = this.odd?.modes.fx() || { speed: 1, steer: 0 };
    const wx = len > 0.15 ? mx * SPEED * fxm.speed : 0, wz = len > 0.15 ? mz * SPEED * fxm.speed : 0;
    if (fxm.steer) { const k = Math.min(1, dt * fxm.steer); P.vx = (P.vx || 0) + (wx - (P.vx || 0)) * k; P.vz = (P.vz || 0) + (wz - (P.vz || 0)) * k; } else { P.vx = wx; P.vz = wz; }
    if (Math.hypot(P.vx, P.vz) > 0.05) {
      const dx = P.vx * dt, dz = P.vz * dt;
      if (this.canMove(P, P.x + dx, P.z, st)) P.x += dx; else P.vx = 0;
      if (this.canMove(P, P.x, P.z + dz, st)) P.z += dz; else P.vz = 0;
    }
    if (len > 0.15) {
      P.fx = mx / Math.max(len, 1e-3);
      P.fz = mz / Math.max(len, 1e-3);
      P.ch.face(mx, mz);
    }
    // never get stuck (e.g. after an unlock changes the map): nudge toward home
    if (!this.indoors && !P.air && this.map.overlap(P.x, P.z, PR * 0.5, st, P.fy) > 0) this.unstick(P, st);
    // and the safety net: pushing the stick for a while without moving an inch while inside something
    // (a gap between props that is narrower than the bean): out to the nearest free spot
    const pushed = len > 0.5 && !P.air && !this.indoors && Math.hypot(P.x - (P.lx ?? P.x), P.z - (P.lz ?? P.z)) < 0.002;
    P.stuckT = pushed && (this.map.overlap(P.x, P.z, PR, st, P.fy) > 0 || ((P.stuckT || 0) > 0.3 ? this.boxedIn(P, st) : true)) ? (P.stuckT || 0) + dt : 0;
    if (P.stuckT > 0.6) { P.stuckT = 0; this.unstick(P, st); this.puffs.burst(new THREE.Vector3(P.x, P.fy + 0.4, P.z), 0xffffff, { count: 6, speed: 2, size: 0.25, life: 0.4 }); }
    if (this.indoors) this.builder.clampInside(P);
    // a cliff face has no foothold: you slide down it (so the cliffs cannot be hopped or crept up)
    const sd = P.air ? null : this.slideDir(P, st);
    P.slid = false;
    if (sd) {
      const nx = P.x + sd.x * SLIDE_V * dt, nz = P.z + sd.z * SLIDE_V * dt;
      if (this.canMove(P, nx, nz, st)) { P.x = nx; P.z = nz; P.slid = true; }
    }
    this.updateVertical(P, dt, st);
    P.lx = P.x; P.lz = P.z;
    P.moving = Math.min(1, len);
  }

  /**
   * Can the bean step to (x, z)? Not into things (but always out of them), not up a bank higher than a
   * step, and never into water on foot (jumping over water is fine: landing in it puts you back).
   */
  canMove(P, x, z, st) {
    const map = this.map;
    const d = map.overlap(x, z, PR, st, P.fy);
    if (d > 0) {
      // into things: never. Already a little inside something (landed in a narrow gap, pushed by a visitor):
      // any move that does not go deeper is fine, so you can always slide out along it. (Inside a terrain
      // wall, 9, only a move out of it.)
      const d0 = map.overlap(P.x, P.z, PR, st, P.fy);
      if (d0 <= 0 || (d0 >= 9 ? d >= 9 : d > d0 + 1e-4)) return false;
    }
    if (!P.air && map.supportAt(x, z, P.fy, st).water) return false;
    // on foot, no climbing up steep banks and cliff faces (whatever the frame rate): jump instead
    if (!P.air && !map.deckAt(x, z, st.bridge) && heightAt(x, z) - P.fy > Math.max(0.06, 1.1 * Math.hypot(x - P.x, z - P.z))) return false;
    // and in the air, never onto a cliff face higher than your feet (you would land on it a little higher each
    // time and hop up it): you fall down along it. (On foot the slide down it beats any creeping up.)
    if (P.air) {
      const h = heightAt(x, z);
      if (h > P.fy && h > heightAt(P.x, P.z) && !map.deckAt(x, z, st.bridge) && slopeAt(x, z) > SLIDE) return false;
    }
    return true;
  }

  /** After a jump to another place (a door, a boat, a scene) or a ride that moved us: stand on the ground there. */
  groundCheck(P, st) {
    const moved = P.lx === undefined || Math.hypot(P.x - P.lx, P.z - P.lz) > 2.5;
    if (!moved && P.fy !== undefined && (P.air || Math.abs(P.y - P.sy) < 0.01)) return;
    const base = this.map.floorAt(P.x, P.z, st.bridge);
    const s = this.map.supportAt(P.x, P.z, moved ? base : Math.max(base, P.y ?? base), st);
    P.fy = s.water ? SEA_Y : s.y;
    P.air = false; P.vy = 0; P.coyote = 0; P.buffer = 0;
    P.standY = P.fy; P.y = P.fy; P.jy = 0; P.sy = P.y;
    P.safe = { x: P.x, z: P.z, fy: P.fy };
    P.takeoff = null;
    if (s.water && !this.indoors) this.unstick(P, st); // (never left standing in the water)
    P.lx = P.x; P.lz = P.z;
  }

  /**
   * Standing on ground too steep to stand on (a cliff face; not on a deck or a top): the way down it, or null
   * (also when that way is blocked, by the water's edge say: then you just stand there).
   */
  slideDir(P, st) {
    if (this.indoors || P.on || this.map.deckAt(P.x, P.z, st.bridge) || P.fy - heightAt(P.x, P.z) > 0.05) return null;
    if (slopeAt(P.x, P.z) <= SLIDE) return null;
    const e = 0.12;
    let gx = heightAt(P.x - e, P.z) - heightAt(P.x + e, P.z), gz = heightAt(P.x, P.z - e) - heightAt(P.x, P.z + e);
    const L = Math.hypot(gx, gz) || 1;
    gx /= L; gz /= L;
    return this.canMove(P, P.x + gx * 0.1, P.z + gz * 0.1, st) ? { x: gx, z: gz } : null;
  }

  /** Wedged in a spot smaller than a step (between a fence end and a post, say): no way to walk at all. */
  boxedIn(P, st) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      if (this.canMove(P, P.x + Math.cos(a) * 0.15, P.z + Math.sin(a) * 0.15, st)) return false;
    }
    return true;
  }

  /** Step out of anything we ended up inside (an unlock or a teleport): the nearest free spot. */
  unstick(P, st) {
    // (first no higher than a hop up: never popped up a cliff onto the top)
    for (const up of [1.2, Infinity]) {
      for (let r = 0.3; r < 6; r += 0.3) {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
          const floor = this.map.floorAt(x, z, st.bridge), feet = Math.max(P.fy ?? -9, floor);
          if (P.fy !== undefined && floor > P.fy + up) continue;
          if (this.map.walkable(x, z, PR, st, feet) && !this.map.supportAt(x, z, feet, st).water) { P.x = x; P.z = z; P.lx = x; P.lz = z; return; }
        }
      }
    }
  }

  updatePlayerLook(dt) {
    const P = this.player;
    if (!P) return;
    const held = this.held;
    const tool = held && TOOLS.includes(held.id) ? held.id : null; // the Zip-Zap in the bean's hand
    if (tool !== P.toolId) {
      if (P.toolMesh) P.hand.remove(P.toolMesh);
      P.toolMesh = tool ? makeZipZap() : null;
      if (P.toolMesh) { P.toolMesh.scale.setScalar(ZZ_SCALE); P.hand.add(P.toolMesh); }
      P.toolId = tool;
    }
    this.swing = Math.max(0, this.swing - dt * 3.5);
    P.hand.rotation.x = this.swing > 0 ? -Math.sin(this.swing * Math.PI) * 1.6 + 0.3 : 0.3;
    this.updateJump(dt);
    P.ch.group.position.set(P.x, P.y + (P.jy || 0), P.z);
    P.ch.update(dt, { moving: this.mode === 'walk' ? P.moving : 0, grounded: !P.air, vy: P.vy || 0 });
  }

  snapCamera() {
    const P = this.player || { x: HOME.x, y: 0, z: HOME.z + 4 };
    this.camTarget.set(P.x, P.y || 0, P.z);
    this.camPos.set(P.x, (P.y || 0) + CAM_UP, P.z + CAM_BACK);
    this.updateCamera(0);
  }

  updateCamera(dt) {
    const P = this.player;
    // a view of its own (the boat trip, the lighthouse top, the telescope): { pos, look, fov? }
    const v = this.camView;
    if (v) {
      this.camera.position.copy(v.pos);
      this.camera.lookAt(v.look);
      const fov = v.fov || 45;
      if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
      const sun = this.lights.sun;
      sun.position.copy(v.look).add((this.sunDir || new THREE.Vector3(-0.5, 1, 0.6)).clone().normalize().multiplyScalar(40));
      sun.target.position.copy(v.look);
      return;
    }
    if (this.camera.fov !== 45) { this.camera.fov = 45; this.camera.updateProjectionMatrix(); }
    if (P) {
      const k = dt ? Math.min(1, dt * 4) : 1;
      const ox = this.camOffset?.x || 0, oz = this.camOffset?.z || 0; // photo mode slides the view (same distance)
      // inside the Game Hall (on the floor, not up on the roof): ease to the low, close view
      const room = this.mode === 'walk' && (P.fy ?? P.y) - heightAt(P.x, P.z) < 1.2 ? ROOMS.find((R) => Math.abs(P.x - R.x) < R.hw && P.z > R.z0 && P.z < R.z1) : null;
      if (room) this.room = room.id; // (kept while the view eases out again)
      const want = room ? 1 : 0, was = this.hallCam || 0;
      this.hallCam = dt ? was + (want - was) * Math.min(1, dt * 3) : want;
      // in there the cabinet's name tag floats where toasts show: toasts go up under the clock instead (hud.js)
      this.game.ui.toastEl?.classList.toggle('isl-toasts-high', this.hallCam > 0.5);
      // serving at the café: down to the counter, so the guests, the food and the gull are easy to follow
      const cw = this.mode === 'service' ? 1 : 0, c = this.cafeCam = dt ? (this.cafeCam || 0) + (cw - (this.cafeCam || 0)) * Math.min(1, dt * 3) : cw;
      const h = this.hallCam, up0 = CAM_UP + (HALL_UP - CAM_UP) * h, back0 = CAM_BACK + (HALL_BACK - CAM_BACK) * h;
      // on the sled: closer, and a little ahead of it
      const dw = this.mode === 'sled' ? 1 : 0, sl = this.sledCam = dt ? (this.sledCam || 0) + (dw - (this.sledCam || 0)) * Math.min(1, dt * 2.5) : dw;
      const up1 = up0 + (4.6 - up0) * c, back1 = back0 + (6.4 - back0) * c, up = up1 + (12.2 - up1) * sl, back = back1 + (4.6 - back1) * sl;
      for (const R of ROOMS) {
        const roof = this.map[R.id]?.userData.roof, on = h < 0.5 || this.room !== R.id;
        if (roof && roof[0].visible !== on) for (const r of roof) r.visible = on;
      }
      this.camTarget.lerp(new THREE.Vector3(P.x + ox + 2.6 * sl, (dw ? P.fy : P.y) + 0.5 * c, P.z + oz - 1.2 * c), k);
      this.camPos.lerp(new THREE.Vector3(P.x + ox + 2.6 * sl, (dw ? P.fy : P.y) + up, P.z + oz + back), k);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget.x, this.camTarget.y + 0.6 + HALL_LOOK * (this.hallCam || 0), this.camTarget.z);
    const sun = this.lights.sun;
    const d = this.sunDir || new THREE.Vector3(-0.5, 1, 0.6);
    sun.position.copy(this.camTarget).add(d.clone().normalize().multiplyScalar(40));
    sun.target.position.copy(this.camTarget);
  }

  updateLabels() {
    const W = this.mode === 'walk' ? this.player : null; // no tags over panels (the bag is a panel now)
    // up on a roof or a ledge: no game signs (the doors are down below)
    const P = W && W.fy > this.map.floorAt(W.x, W.z, this.save.unlocks.bridge) + 1.0 ? null : W;
    const S = this.save;
    const cam = this.camera;
    // cabinets and the fairground's attractions: only the nearest one gets a label (for the hall, else the building's own name)
    let cab = null, cd = 3.2;
    for (const tg of this.placeTags) if (tg.pl.cabinet !== undefined && P && (P.z > tg.pl.z || tg.pl.room === 'fair')) { // (not through the back wall)
      const d = Math.hypot(P.x - tg.pl.door.x, P.z - tg.pl.door.z); if (d < cd) { cd = d; cab = tg; } }
    for (const { R, el, pos } of this.roomTags) {
      if (!P || cab?.pl.room === R.id || Math.hypot(P.x - R.x, P.z - R.z) >= 12) { el.style.display = 'none'; continue; }
      const html = esc(t(R.name));
      if (el.innerHTML !== html) el.innerHTML = html;
      this.game.ui.place(el, pos, cam);
    }
    const signRects = []; // place signs on screen, so the "!" marker can keep off them
    for (const tg of this.placeTags) {
      const pl = tg.pl;
      const vis = P && (pl.id !== 'burrow' || S.unlocks.burrow) && Math.hypot(P.x - pl.door.x, P.z - pl.door.z) < 11 && (pl.cabinet === undefined || tg === cab);
      if (!vis) { tg.el.style.display = 'none'; continue; }
      const sub = this.placeOpen(pl) ? this.placeInfo(pl) : t(`isl.locked.${pl.lock}`);
      const html = `${esc(t(`game.${pl.key}`))}${sub ? `<small>${esc(sub)}</small>` : ''}`;
      if (tg.el.innerHTML !== html) { tg.el.innerHTML = html; tg.size = null; }
      this.game.ui.place(tg.el, tg.pos, cam);
      if (tg.el.style.display === 'none') continue;
      if (!tg.size) tg.size = [tg.el.offsetWidth, tg.el.offsetHeight]; // measured once per text change
      const at = screenAt(tg.pos, cam);
      signRects.push({ l: at.x - tg.size[0] / 2, r: at.x + tg.size[0] / 2, t: at.y - tg.size[1], b: at.y });
    }
    let markShown = false;
    for (const n of this.npcs) {
      const d = P ? Math.hypot(P.x - n.x, P.z - n.z) : 99;
      const h = (n.model.group.scale.y || 1) * (n.id === 'grumbleton' ? 1.8 : 1.55);
      n.tagPos.set(n.x, n.y + h + 0.55, n.z);
      const seen = n.model.group.visible;
      if (d < 8 && seen) {
        // just the name: hearts live in the Friends book (friends.js)
        const html = esc(t(`isl.npc.${n.id}`));
        if (n.tag.innerHTML !== html) n.tag.innerHTML = html;
        this.game.ui.place(n.tag, n.tagPos, cam);
      } else n.tag.style.display = 'none';
      // asleep at home: the zzz floats over the roof; asleep outside (on the way home): over the head
      const home = n.inside && this.homes.home(n.id);
      if (n.sleep && home && P && Math.hypot(P.x - home.zzz.x, P.z - home.zzz.z) < 18) this.game.ui.place(n.zzz, home.zzz, cam);
      else if (n.sleep && !n.inside && seen && d < 14) this.game.ui.place(n.zzz, n.tagPos.clone().add(new THREE.Vector3(0.6, 0.4, 0)), cam);
      else n.zzz.style.display = 'none';
      if (!markShown && seen && !n.sleep && !n.inside && d < 16 && this.hasNews(n.id) && !n.talking) {
        markShown = true;
        this.markEl.textContent = '!';
        const mpos = n.tagPos.clone().add(new THREE.Vector3(0, 0.9, 0));
        this.game.ui.place(this.markEl, mpos, cam);
        if (this.markEl.style.display !== 'none') this.keepMarkOffSigns(screenAt(mpos, cam), signRects);
      }
    }
    if (!markShown) this.markEl.style.display = 'none';
    this.museum.updateLabel(P);
  }

  /**
   * The "!" over a neighbor must not cover a place sign (e.g. Keeper Bram by the Lighthouse Caves
   * sign): if it would, nudge it just beside or above that sign, whichever is the shortest move.
   */
  keepMarkOffSigns(at, rects) {
    const el = this.markEl;
    if (!this.markSize) this.markSize = [el.offsetWidth || 20, el.offsetHeight || 36];
    const [w, h] = this.markSize;
    const gap = 6;
    let x = at.x, y = at.y;
    for (let pass = 0; pass < 2; pass++) {
      const hit = rects.find((r) => x + w / 2 > r.l - gap && x - w / 2 < r.r + gap && y > r.t - gap && y - h < r.b + gap);
      if (!hit) break;
      const opts = [[hit.l - gap - w / 2, y], [hit.r + gap + w / 2, y], [x, hit.t - gap]];
      [x, y] = opts.reduce((a, b) => (Math.hypot(b[0] - at.x, b[1] - at.y) < Math.hypot(a[0] - at.x, a[1] - at.y) ? b : a));
    }
    if (x !== at.x || y !== at.y) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    this.markAt = { x, y, moved: x !== at.x || y !== at.y };
  }

  updateHud(ia) {
    const S = this.save;
    const h = this.hour ?? hourOf();
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    const sea = this.seasons;
    // Shell Isle is warm all year: no season or weather label there
    const isle = this.isle2.here();
    const weather = isle ? '' : sea.festival ? t(`isl.fest.${sea.festival}`) : sea.rainy ? (sea.season === 'winter' ? `❄ ${t('isl.weather.snow')}` : `☂ ${t('isl.weather.rain')}`) : '';
    const season = isle ? '' : `${SEASON_ICON[sea.season]} ${t(`isl.season.${sea.season}`)}`;
    this.hud.setTop({ time: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, night: this.night > 0.5, coins: S.coins, phase: [this.phaseName(h), season, weather].filter(Boolean).join(' · '), mode: this.odd?.modes.badge(), modeKey: tFor(this.player?.p, 'md.key') });
    this.hud.setTasks(this.mode === 'walk' ? this.tasks() : []);
    // the hotbar: nine slots (the bag panel shows its own copy)
    const slots = Array.from({ length: HOTBAR }, (_, i) => { const it = S.inv.find((x) => x.slot === i); return it ? { ...it, kind: ITEMS[it.id]?.kind, name: cap(itemName(it.id)) } : null; });
    if (this.mode !== 'service' && this.mode !== 'deco') this.hud.setSlots(slots, S.sel);
    const hide = this.mode === 'bag' || this.hud.cinemaOn ? 'hidden' : ''; // (cut-scenes hide it too)
    this.hud.hotbar.style.visibility = hide;
    this.hud.selname.style.visibility = hide;
    // things that went to the cottage chest because the bag was full
    if (S.madeRoom && this.mode === 'walk') { this.game.ui.toast(t('zb.t.madeRoom', { item: itemName(S.madeRoom) }), 3200); S.madeRoom = null; }
    if (S.toChest && this.mode === 'walk') {
      const one = S.toChest === 1 && S.toChestId;
      const txt = one ? t('zb.t.toChest1', { item: itemName(S.toChestId) }) : t('zb.t.toChest');
      S.toChest = 0;
      S.toChestId = null;
      this.game.ui.toast(txt, 3200);
    }
    this.hud.setKeys(tFor(this.player?.p, this.mode === 'service' ? 'isl.serve.keys' : this.onPad ? 'isl.keysPad' : 'isl.keys', { bag: this.bagKey() }));
    let prompt = '';
    if (this.mode === 'walk' && ia) prompt = ia.use?.text || '';
    if (!['fish', 'deco', 'sled', 'sail', 'paint', 'glimpse'].includes(this.mode)) this.hud.setPrompt(prompt);
    const mb = this.map.mailbox.userData;
    mb.flag.rotation.z = S.mail.length ? 0 : -Math.PI / 2;
    mb.letter.visible = S.mail.length > 0 && this.mode !== 'letter';
    if (mb.letter.visible) { mb.letter.position.y = 2.1 + Math.sin(this.time * 3) * 0.12; mb.letter.rotation.y += 0.02; }
  }

  update(dt) {
    this.handleJoins();
    let escKey = this.game.input.escPressed && !this.launching;
    if (escKey && this.helpEl) { this.toggleHelp(); escKey = false; } // (the help card first)
    this.toasts.update(dt, this.panelOpen);
    this.secT -= dt;
    if (this.secT <= 0) { this.secT = 1; this.secondTick(); }
    this.saveT -= dt;
    if (this.saveT <= 0) { this.saveT = 2; this.flush(); }

    const P = this.player;
    let inp = P ? this.input(P.p) : null;
    if (escKey && inp && (this.mode === 'menu' || ESC_BACK.has(this.mode))) inp = { ...inp, cPressed: true }; // one step back
    let ia = null;
    // the help card on a gamepad (opened from the menu): A, B or Start puts it away
    const dev = this.playerDevice;
    const helpOff = !!this.helpEl && dev?.type === 'gamepad' && (dev.okPressed || dev.backPressed || dev.btnPressed.start);
    if (helpOff) this.toggleHelp();
    // the emote wheel ([EMOTE]: Y or G) while you walk: its picks never reach the island (core/emotes.js)
    const emo = !!inp && !this.launching && !helpOff && this.emotes.handle(P.p, dev, P.ch, { keys: true, can: this.mode === 'walk' && !this.helpEl && !this.camView && !this.hud.cinemaOn });
    if (inp && !this.launching && !helpOff) {
      // hotbar keys work any time you walk
      for (let k = 1; k <= 9; k++) if (!emo && this.game.input.pressed.has(`Digit${k}`) && this.mode === 'walk') { this.save.sel = k - 1; this.game.audio.play('select'); }
      // the journal's tabs only on its own pages
      if (this.mode !== 'journal' && this.hud.panelPrefix) this.hud.panelPrefix = this.hud.panelSuffix = '';
      if (this.mode !== 'journal' || this.journal.tab !== 'map') this.hud.panel.classList.remove('isl-map-wide');
      // Panels and mini-modes keep their own code: "do it" arrives as their [A] and "close/back" as
      // their [B], so here the island's [B] (use: E / X) becomes their do-it and [C] (Q / B) their back
      // (see README). On a gamepad A picks too, so A picks and B goes back everywhere.
      const pad = this.onPad;
      const panel = { ...inp, aPressed: inp.bPressed || (pad && inp.aPressed), a: inp.b || (pad && inp.a), bPressed: inp.cPressed, b: inp.c };
      switch (this.mode) {
        case 'dialog': this.updateDialog(inp, dt); break;
        case 'bag': this.bagUi.update(inp, dt); break;
        case 'zzbench': this.zipzap.updateBench(panel, dt); break;
        case 'shop': this.updateShop(inp, dt); break;
        case 'letter': this.updateLetter(inp, dt); break;
        case 'menu': this.updateMode(inp, dt); break;
        case 'fish': this.fishing.update(panel, dt); if (!this.fishing.active) this.mode = 'walk'; break;
        case 'cook': this.cafe.updateCook(panel, dt); break;
        case 'service': this.cafe.updateService(panel, dt); break;
        case 'bench': this.builder.updateBench(panel, dt); break;
        case 'shelf': this.shelf.update(panel, dt); break; // the trophy shelf's close-up (shelf.js)
        case 'deco': this.builder.updateDecorate({ ...inp, aPressed: inp.bPressed, a: inp.b, bPressed: inp.aPressed, b: inp.a }, dt); break; // [B] places, [A] turns
        case 'sled': this.seasons.sled.update(inp, dt); break;
        case 'museum': this.museum.update(panel, dt); break;
        case 'sail': this.isle2.updateSail(inp, dt); break;
        case 'photo': this.photo.update(panel, dt); break;
        case 'album': this.photo.updateAlbum(inp, dt); break;
        case 'tourEnd': this.tour.updateEnd(inp, dt); break;
        case 'board': this.cafe.updateMenu(panel, dt); break;
        case 'top': case 'scope': this.lightTop.update(panel, dt); break;
        case 'festival': break; // the Lamp Festival plays by itself
        case 'knock': break; // knock knock... (homes.js)
        case 'journal': this.journal.update(inp, dt); break; // Friends, Tasks, Calendar, Fish log, Museum
        case 'crabs': this.crabs.updatePicker(panel, dt); break;
        case 'hopgo': this.hops.updateCount(dt); break; // 3, 2, 1 before a hop trail
        case 'today': this.todayBoard.updateBoard(panel); break; // the Today board (today.js)
        case 'mystery': this.events.updatePanel(panel, dt); break; // the torn page and the old lock (events.js)
        case 'map': break; // the treasure map from a bottle (surprise.js closes it)
        case 'game': this.games.updateMode(inp, dt); break; // a mini-game with its own controls (games.js)
        case 'puzzle': this.puzzles.update(dt); break; // a puzzle lock, played over the island (puzzles.js)
        case 'school': this.school.update(panel, dt); break; // the school house's game picker (school.js)
        case 'post': this.post.update(panel, dt); break; // writing and reading letters (post.js)
        case 'pier': this.ferry.updateBoard(inp, dt); break; // the Party Pier's badge board (ferry.js)
        case 'spell': case 'teleport': case 'tea': case 'watch': case 'oddgame': case 'glimpse': case 'paint': this.odd.updateMode(this.mode, inp, panel, dt); break; // the odd-adventure round's own modes (odd.js)
        default: {
          this.movePlayer(emo ? NO_INPUT : inp, dt);
          ia = this.interactions();
          ia.use = this.useAction(ia);
          this.farm.showHighlight(ia.tile, ia.hl ?? 0xffffff);
          if (emo) break; // the wheel is open: the D-pad, the keys and the buttons pick an emote
          const keys = this.game.input.pressed;
          const pb = this.playerDevice?.btnPressed || {}; // a gamepad's D-pad and Start (input.js)
          // the menu: Esc, Q, or Start (a gamepad's B is back: it does nothing out here)
          if (escKey || (!pad && inp.cPressed) || pb.start) { this.openMode(0); break; }
          // the map: M, or View (Create / −) on a gamepad
          if (keys.has('KeyM') || pb.view) { this.journal.open('map'); break; }
          if (keys.has('KeyF') || pb.down) { this.journal.open(); break; }
          if (keys.has('Tab') || pb.up) { this.openBag(); break; }
          // [MODE] (R, or RB on a gamepad): the next behaviour mode you know (modes.js)
          if (keys.has('KeyR') || pb.rb) this.odd.modes.cycle();
          // D-pad left/right: the hotbar slot (what you hold)
          if (pb.left || pb.right) { this.save.sel = ((this.save.sel ?? 0) + (pb.right ? 1 : -1) + HOTBAR) % HOTBAR; this.game.audio.play('select'); }
          if (inp.aPressed) this.jump();
          this.useButton(inp, dt, ia.use);
        }
      }
      if (this.mode !== 'walk') this.farm.showHighlight(null);
    }
    this.updateNpcs(dt);
    this.homes.update(dt);
    this.ranch.update(dt);
    this.seasons.update(dt);
    this.isle2.update(dt, this.time);
    this.crabs.update(dt);
    this.hops.update(dt);
    this.puzzles.animate(dt);
    this.surprise.update(dt);
    this.todayBoard.update(dt);
    this.village.update(dt);
    this.events.update(dt);
    this.robot.update(dt);
    this.odd.update(dt);
    this.games.update(dt);
    this.play.update(dt);
    this.festGame.update(dt);
    this.zipzap.update(dt, ia);
    this.bagUi.tick();
    this.tour.update(dt);
    this.story.update(dt);
    this.ferry.update(dt);
    this.school.update3d(dt);
    this.updatePlayerLook(dt);
    if (this.mode !== 'walk' && this.emotes.anyOpen()) this.emotes.closeAll(); // (a scene or a panel took over)
    this.emotes.update(dt); // after the beans' own update: the emote moves add to their pose
    this.farm.animate(dt, this.time);
    this.life.update(dt, this.night || 0, P || { x: 0, z: 0 });
    for (const f of Object.values(this.finds)) if (f.g.visible) { f.g.userData.glint.rotation.y += dt * 3; f.g.userData.glint.scale.y = 0.6 + Math.sin(this.time * 5) * 0.4; }
    this.updateCamera(dt);
    this.atlas.updateCompass(dt); // the arrow to the place picked on the map
    this.updateSound(dt);
    // tall things between the camera and the bean turn see-through around it (seethrough.js)
    if (!this.seeThrough) this.seeThrough = new SeeThrough(this.scene, this.game.renderer);
    if (P) this.seeThrough.update(dt, this.camera, _bean.set(P.x, P.y + (P.jy || 0) + 0.6, P.z), P.y + (P.jy || 0), !this.camView);
    this.updateLabels();
    this.updateHud(ia);
    this.look?.update(dt);
  }

  idle(dt) {
    this.toasts.update(dt, this.panelOpen);
    this.updateNpcs(dt);
    this.updatePlayerLook(dt);
    this.life.update(dt, this.night || 0, this.player || { x: 0, z: 0 });
    this.look?.update(dt);
  }

  dispose() {
    this.look?.dispose();
    this.seeThrough?.dispose();
    this.emotes?.dispose();
    window.removeEventListener('keydown', this.onTabKey);
    this.journal?.dispose();
    this.atlas?.dispose();
    this.toasts.dispose();
    this.cafe?.dispose();
    this.fishing?.dispose();
    this.story?.dispose();
    this.lightTop?.dispose();
    this.hops?.dispose();
    this.surprise?.dispose();
    this.village?.dispose();
    this.lock?.dispose();
    this.odd?.dispose();
    this.game.audio.stopAmbience();
    this.games?.dispose();
    this.festGame?.dispose();
    this.play?.dispose();
    this.zipzap?.dispose();
    this.bagUi?.dispose();
    setPictures(null);
    this.flush();
    this.game.roster.save();
    super.dispose();
  }
}

// The rest of the scene, by what it is about.
for (const Part of [Talk, Tasks, Actions, Panels]) {
  const methods = Object.getOwnPropertyDescriptors(Part.prototype);
  delete methods.constructor;
  Object.defineProperties(SoloIslandScene.prototype, methods);
}
