import * as THREE from 'three';
import { t, tFor, cap } from '../core/i18n.js';
import { markA11y } from '../core/outline.js';
import { basic } from '../core/palette.js';
import { count, take } from './save.js';
import { dayIndex } from './calendar.js';
import { PLACES, heightAt } from './map.js';
import { itemName, PARTY } from './common.js';
import { NEWCOMERS } from './residents.js';
import { PARTS, breakPart, fixPart, makeMendBench } from './models/mend.js';
import { makeBoards } from './models/town.js';
import './texts/mend.js';

// The workshop on the east hill is yours: people leave things there that they once hoped somebody would mend. Keeper Bram asks
// (when two newcomers live here), and then you clear the workshop together (camp-like: materials and a puzzle).
// Every other day a neighbour's thing stands on the bench with a note. You take it apart, one part after the other, and find
// the broken one; a new one is made from something you carry; and then it goes together again, the last part off the first
// one on. Three parts in the wrong place and it all comes apart. Then you take it back yourself, and hear what it is to
// them. They want to pay; you may say no.
// Each thing once: when all have been mended, everything on the island works. For now.
// Save: S.mend = { step: 0 (Bram has not asked) | 1 (clear it) | 2 (open), job: { id, known (you know what it needs), ready (mended: take it back) },
// done: { id: 1 | 2 } (2: no mistakes), last: the day the last one went home }.

/** The things: whose, the part that is broken, and what makes a new one. */
export const THINGS = {
  cuckoo: { who: 'hazel', part: 'bird', need: ['wood', 1] },
  lantern: { who: 'bram', part: 'glass', need: ['seaGlass', 1] },
  musicbox: { who: 'rosa', part: 'comb', need: ['seaShell', 1] },
  robot: { who: 'pip', part: 'battery', need: ['radish', 2] },
  compass: { who: 'grumbleton', part: 'needle', need: ['stone', 1] },
  jackbox: { who: 'mumble', part: 'spring', need: ['wood', 2] },
  stopwatch: { who: 'coach', part: 'cog', need: ['stone', 2] },
  microscope: { who: 'hoot', part: 'lens', need: ['seaGlass', 1] },
  spinwheel: { who: 'ulla', part: 'wheel', need: ['wood', 3] },
  hare: { who: 'asta', part: 'ears', need: ['carrot', 2] },
};
export const THING_IDS = Object.keys(THINGS);
const EVERY = 2, SLIPS = 3, PAY = 45;
const NEED = [['wood', 14]];
const G = PLACES.find((p) => p.id === 'garage');
const TOP = 0.865, THING_Z = -0.4, TRAY_Z = 0.4, SLOT = 0.46;

export const freshMend = () => ({ step: 0, job: null, done: {}, last: null });

export class Mend {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    this.y = heightAt(G.x, G.z) + 0.2;
    this.boards = makeBoards(3.7, 2.1);
    this.boards.position.set(G.x, this.y - 0.1, G.z + 2.4);
    this.bench = makeMendBench();
    this.bench.position.set(G.x, this.y, G.z + 0.35);
    this.thing = new THREE.Group();
    this.thing.position.y = TOP;
    this.bench.add(this.thing);
    for (const o of [this.boards, this.bench]) { markA11y(o, 'item'); host.scene.add(o); }
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 28).rotateX(Math.PI / 2), basic(0xffd84a)); // under the part you have chosen
    this.ring.visible = false;
    this.ring.position.set(0, TOP + 0.01, TRAY_Z);
    this.bench.add(this.ring);
    this.parts = [];
    this.run = null;
  }

  get D() {
    const S = this.host.save;
    if (!S.mend?.done) S.mend = freshMend();
    return S.mend;
  }
  get open() { return this.D.step >= 2; }
  get n() { return Object.keys(this.D.done).length; }
  get total() { return THING_IDS.length; }
  name(id) { return t(`mend.${id}.name`); }

  // ---------- the look ----------

  refresh() {
    const D = this.D;
    this.boards.visible = D.step < 2;
    this.bench.visible = this.open;
    this.host.map.garage.userData.planks.visible = !this.open;
    const id = this.open && D.job && !D.job.ready ? D.job.id : null;
    if (id === this.shown) return;
    this.shown = id;
    this.thing.clear();
    this.parts = [];
    if (!id) return;
    for (const [part, make] of PARTS[id]) {
      const g = new THREE.Group();
      g.add(make());
      g.userData = { part, to: new THREE.Vector3(0, 0, THING_Z), home: middle(g) };
      g.position.copy(g.userData.to);
      if (part === THINGS[id].part) breakPart(g);
      markA11y(g, 'item');
      this.thing.add(g);
      this.parts.push(g);
    }
  }

  // ---------- Bram asks; things come in and go home ----------

  get asking() { return this.D.step === 0 && this.town.mayAsk('bram') && NEWCOMERS.filter((id) => this.town.lives(id)).length >= 2; }

  /** The next thing that comes in, or null: those whose owners live here, in order. */
  next() {
    const D = this.D;
    if (!this.open || D.job || (D.last !== null && dayIndex() - D.last < EVERY)) return null;
    return THING_IDS.find((id) => !D.done[id] && this.town.lives(THINGS[id].who)) || null;
  }

  bring() {
    const id = this.next();
    if (!id) return;
    this.D.job = { id, known: false, ready: false };
    this.host.markDirty();
    this.refresh();
  }
  tick() { if (!this.run) this.bring(); }

  hasNews(id) { const J = this.D.job; return id === 'bram' && this.asking || !!J?.ready && THINGS[J.id].who === id; }

  talk(n, done) {
    const { host } = this, D = this.D, J = D.job;
    if (n.id === 'bram' && this.asking) {
      host.say([1, 2, 3].map((i) => ({ who: 'bram', key: `mend.bram.${i}` })), () => { D.step = 1; host.markDirty(); this.town.refresh(); done(); });
      return true;
    }
    if (!J?.ready || THINGS[J.id].who !== n.id) return false;
    const id = J.id, fine = J.fine, L = (k, extra = {}) => ({ who: n.id, key: `mend.${id}.${k}`, ...extra });
    D.done[id] = fine ? 2 : 1;
    D.job = null;
    D.last = dayIndex();
    host.markDirty();
    host.say([L('back.1', { fx: () => { host.celebrate(n); } }), L('back.2'), { who: n.id, key: fine ? 'mend.pay.fine' : 'mend.pay', choices: ['mend.pay.yes', 'mend.pay.no'], onChoice: (i) => {
      if (i === 0) host.grant({ coins: PAY });
      host.addPts(n.id, (fine ? 12 : 8) + (i ? 6 : 0));
      host.say([{ who: n.id, key: i ? 'mend.paid.no' : 'mend.paid.yes', fx: () => { n.hop = 1; } }, ...(this.n === this.total ? [{ who: n.id, key: 'mend.last' }] : [])], done);
    } }]);
    return true;
  }

  // ---------- [B] at the workshop ----------

  place(out, nm) {
    const D = this.D, { host } = this, J = D.job;
    if (D.step === 0) return false;
    if (D.step === 1) return this.town.siteAction(out, nm, 'garage', { base: NEED, what: t('place.garage'), work: 'mend.h.clear', game: 'crates', lv: 2, done: () => this.opened() });
    if (J && !J.ready) { out.b = { text: `${nm('mend.h.look')} · ${cap(this.name(J.id))}`, fn: () => this.note() }; return true; }
    out.b = { text: J ? t('mend.h.ready', { thing: cap(this.name(J.id)), who: this.town.name(THINGS[J.id].who) }) : t(this.n === this.total ? 'mend.h.all' : 'mend.h.none'), fn: () => host.game.audio.play('beep') };
    return true;
  }
  info() { return !this.open ? t('town.closed') : this.D.job && !this.D.job.ready ? cap(this.name(this.D.job.id)) : t(this.n === this.total ? 'mend.map.all' : 'mend.map.none'); }

  opened() {
    this.D.step = 2;
    this.host.later(0.8, () => this.host.game.ui.toast(t('mend.t.open'), 4200));
    this.bring();
  }

  /** The note on the bench, and then: to work. */
  note() {
    const { host } = this, J = this.D.job, T = THINGS[J.id];
    host.say([{ name: t('mend.from', { who: this.town.name(T.who) }), css: host.npc(T.who).def.voice.css, key: `mend.${J.id}.note`, choices: ['mend.c.go', 'mend.c.later'], onChoice: (i) => { if (i === 0) this.start(); } }]);
  }

  // ---------- at the bench ----------

  start() {
    const { host } = this, x = G.x;
    host.mode = 'mend';
    host.hud.setPrompt('');
    host.camView = { pos: new THREE.Vector3(x, this.y + 2.2, G.z + 1.95), look: new THREE.Vector3(x, this.y + 0.78, G.z + 0.45), fov: 58 };
    this.run = { phase: 'apart', on: this.parts.length, slots: shuffled(this.parts.length - 1), slips: 0, all: 0, pick: 0, wait: 0 };
    this.say('mend.s.apart');
  }

  /** The line under the bench. */
  say(key, vars = {}) {
    const { host } = this, J = this.D.job;
    host.hud.setDialog({ who: cap(this.name(J.id)), css: '#8a5a32', text: tFor(host.player?.p, key, vars) });
  }
  partName(g) { return t(`mend.p.${g.userData.part}`); }

  stop() {
    const { host } = this;
    this.run = null;
    host.hud.setDialog(null);
    host.camView = null;
    host.mode = 'walk';
    for (const g of this.parts) g.userData.to.set(0, 0, THING_Z);
  }

  /** The parts on the table that are not in the thing, from left to right. */
  get tray() { return this.parts.filter((g) => g.userData.slot !== undefined).sort((a, b) => a.userData.slot - b.userData.slot); }

  /** Put a part down in its place on the tray. */
  lay(g, slot) {
    const u = g.userData, n = this.parts.length - 1;
    u.slot = slot;
    u.to.set((slot - (n - 1) / 2) * SLOT - u.home.x, 0.01 - u.home.y0, TRAY_Z - u.home.z);
  }
  seat(g) { delete g.userData.slot; g.userData.to.set(0, 0, THING_Z); }

  update(dt) {
    const R = this.run, k = 1 - Math.exp(-dt * 11), cur = R?.phase === 'build' ? this.tray[R.pick] : null;
    this.ring.visible = !!cur;
    if (cur) this.ring.position.x += ((cur.userData.slot - (this.parts.length - 2) / 2) * SLOT - this.ring.position.x) * k;
    for (const g of this.parts) {
      const u = g.userData, far = Math.hypot(u.to.x - g.position.x, u.to.z - g.position.z), lift = g === cur ? 0.1 : 0;
      g.position.x += (u.to.x - g.position.x) * k;
      g.position.z += (u.to.z - g.position.z) * k;
      g.position.y += (u.to.y + lift + Math.min(0.45, far * 0.8) - g.position.y) * k;
      u.shake = Math.max(0, (u.shake || 0) - dt);
      g.rotation.y = u.shake ? Math.sin(u.shake * 45) * 0.12 : 0;
    }
  }

  updatePanel(inp, dt) {
    const R = this.run, { host } = this, J = this.D.job, T = THINGS[J.id], audio = host.game.audio;
    R.wait += dt;
    if (R.wait < 0.3) return;
    if (inp.bPressed) { this.stop(); return; }
    if (R.phase === 'apart') {
      if (!inp.aPressed) return;
      R.wait = 0;
      const g = this.parts[--R.on];
      this.lay(g, R.slots[R.on - 1]);
      audio.play('beep');
      if (g.userData.part === T.part) { R.found = true; audio.play('bump'); this.say('mend.s.broken', { part: this.partName(g), Part: cap(this.partName(g)) }); } else this.say('mend.s.off', { part: this.partName(g), Part: cap(this.partName(g)) });
      if (R.on === 1) { R.phase = 'new'; R.wait = -0.9; R.told = false; if (J.known === 'fixed') this.toBuild(); }
      return;
    }
    if (R.phase === 'new') {
      const [id, n] = T.need, have = count(host.save, id) >= n, vars = { part: t(`mend.p.${T.part}`), Part: cap(t(`mend.p.${T.part}`)), n, item: itemName(id) };
      if (!R.told) { R.told = true; this.say(have ? 'mend.s.need' : 'mend.s.lacks', vars); J.known = J.known || true; host.markDirty(); return; }
      if (!inp.aPressed) return;
      if (!have) { this.stop(); return; }
      take(host.save, id, n);
      J.known = 'fixed';
      host.markDirty();
      fixPart(this.parts.find((g) => g.userData.part === T.part));
      audio.play('star');
      this.toBuild();
      return;
    }
    if (R.phase !== 'build') return;
    const tray = this.tray;
    if (inp.stepX) { R.pick = (R.pick + inp.stepX + tray.length) % tray.length; audio.play('select'); this.sayPick(); }
    if (!inp.aPressed) return;
    R.wait = 0;
    const g = tray[R.pick];
    if (g === this.parts[R.on]) {
      this.seat(g);
      R.on++;
      audio.play('coin');
      if (R.on === this.parts.length) { this.finish(); return; }
      R.pick = Math.min(R.pick, this.tray.length - 1);
      this.sayPick();
      return;
    }
    audio.play('bump');
    g.userData.shake = 0.35;
    R.slips++;
    R.all++;
    if (R.slips < SLIPS) { this.say(`mend.s.no.${R.slips}`, { Part: cap(this.partName(g)) }); return; }
    // it all comes apart: together again, and from the top
    for (const p of this.parts.slice(1)) this.seat(p);
    Object.assign(R, { phase: 'apart', on: this.parts.length, slots: shuffled(this.parts.length - 1), slips: 0, wait: -0.6 });
    this.say('mend.s.over');
  }

  toBuild() { const R = this.run; R.phase = 'build'; R.pick = 0; R.on = 1; R.wait = -0.3; this.sayPick(true); }
  sayPick(first = false) { const g = first ? this.parts.find((p) => p.userData.part === THINGS[this.D.job.id].part) : this.tray[this.run.pick]; this.say(first ? 'mend.s.build' : 'mend.s.pick', { Part: cap(this.partName(g)) }); }

  finish() {
    const R = this.run, { host } = this, J = this.D.job, who = this.town.name(THINGS[J.id].who);
    R.phase = 'done';
    J.fine = R.all === 0;
    J.ready = true;
    host.markDirty();
    host.hud.setDialog(null);
    host.later(0.5, () => {
      host.game.audio.play('fanfare');
      host.confetti.burst(new THREE.Vector3(G.x, this.y + 1.6, G.z + 0.4), 0, { colors: PARTY, count: 50, speed: 3, up: 3, life: 1.4, gravity: -5 });
    });
    host.later(2.1, () => {
      this.stop();
      this.town.refresh();
      host.game.ui.toast(t(J.fine ? 'mend.t.fine' : 'mend.t.done', { thing: this.name(J.id), Thing: cap(this.name(J.id)), who }), 4200);
    });
  }

  // ---------- the island's hooks ----------

  tasks() {
    const D = this.D, J = D.job;
    if (D.step === 1) { const s = this.town.site('garage', NEED); return [`🔧 ${t(this.town.lacks(s).length ? 'mend.task.clear' : 'mend.task.clearGo', { list: this.town.siteList(s) })}`]; }
    if (!J) return [];
    const T = THINGS[J.id], thing = this.name(J.id), who = this.town.name(T.who);
    if (J.ready) return [`🔧 ${t('mend.task.back', { thing, who })}`];
    if (J.known === true && count(this.host.save, T.need[0]) < T.need[1]) return [`🔧 ${t('mend.task.need', { thing, n: T.need[1], item: itemName(T.need[0]) })}`];
    return [`🔧 ${t('mend.task.bench', { thing, who })}`];
  }

  todayNews() {
    const J = this.D.job;
    if (!J || J.ready) return [];
    return [{ kind: 'rumor', pri: 4, icon: '🔧', keys: [`mend.td.${1 + THING_IDS.indexOf(J.id) % 3}`], v: { who: `@isl.npc.${THINGS[J.id].who}` }, x: G.door.x, z: G.door.z + 1 }];
  }

  dispose() { if (this.run) { this.run = null; this.host.camView = null; } }
}

/** Where a part is in the finished thing: its middle, and its lowest point. */
function middle(g) {
  const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3());
  return { x: c.x, z: c.z, y0: b.min.y };
}
function shuffled(n) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
