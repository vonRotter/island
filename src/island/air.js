import * as THREE from 'three';
import { t, tFor, cap } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { markA11y } from '../core/outline.js';
import { dayIndex, dayKey, dayRand } from './calendar.js';
import { hourOf } from './save.js';
import { SEA_Y, heightAt } from './map.js';
import { npcState, heartsOf } from './npcs.js';
import { makeBalloon, makeBalloonParts, makeIslet, makeWisp } from './models/air.js';
import './texts/air.js';

// The balloon: Pip has a drawing, Ulla has the cloth, and you sew it together on the meadow (when Ulla has lived here for
// three days). Then one trip a day, alone or with a neighbour, to one of five islets far out at sea.
// You do not steer a balloon: every height has a wind of its own, so you go up and down to find the one that goes your way.
// None goes straight there: it takes at least two of them. The ring on the water shows where you come down if you let the
// air out now. Into the sea, or down at home: no harm done, and the trip is still yours to take.
// Out there the two of you sit for a while. Each neighbour has one thing they only say so far from home (once; later a few
// words), and you bring home what the islet has.
// Save: S.air = { step: 0 (Pip has the drawing) | 1 (ask Ulla) | 2 (sew it) | 3 (it flies), t: { di }, flown: the day of the last trip,
// trips, isles: { id: 1 }, talks: { who: 1 } }.

const SPOT = { x: 21.5, z: 20.5 }, BOARD = { x: 0, z: 1.9 }, BASKET_R = 1.15;
const HOURS = [8, 19];
const NEED = [['wood', 10]];
const DIST = 80, ISLE_R = 8.2;
const LAYER = 11, LOW = 5; // the winds: five of them, each so many metres high, the lowest this far up
const BURN = 6.4, VENT = 6, SINK = 0.5, DRAG = 0.95, FUEL = 36;
/** The islets, and what lies there for you. */
export const ISLES = {
  birds: [['seaGlass', 4]],
  sun: [['starfruitSeed', 3]],
  palms: [['coconut', 4]],
  shells: [['seaShell', 4], ['pearl', 1]],
  moon: [['starBit', 5]],
};
const IDS = Object.keys(ISLES);
/** Those who have something to tell up there. */
export const FLYERS = ['hazel', 'rosa', 'bram', 'grumbleton', 'pip', 'hoot', 'coach', 'mumble', 'ulla', 'asta'];
const COLORS = ['#e2574c', '#f0a030', '#4caf50', '#2f8fe0', '#8a5cc8'];

/**
 * The winds of a day: where the islet lies (an angle from the spot), and for every layer { a (the way it blows), v }.
 * The two that go (nearly) your way are never more than one layer apart: it is a long way up and down between them.
 */
export function winds(di) {
  const r = (k) => dayRand(`air:${di}:${k}`), goal = -0.8 + r('goal') * 1.7;
  const ways = [0.62, -0.62, 1.75, -1.75, Math.PI].map((w, i) => ({ a: goal + w + (r(`w${i}`) - 0.5) * 0.24, v: i < 2 ? 6 : 4.2 }));
  const lo = Math.floor(r('lo') * 4), hi = Math.min(4, lo + 1 + Math.floor(r('gap') * 2)), good = r('side') < 0.5 ? [lo, hi] : [hi, lo];
  const rest = [2, 3, 4].sort((a, b) => r(`o${a}`) - r(`o${b}`)), layers = [];
  for (let i = 0; i < 5; i++) layers.push(ways[good.includes(i) ? good.indexOf(i) : rest.pop()]);
  return { goal, layers };
}

export class Air {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    const y = heightAt(SPOT.x, SPOT.z);
    this.home = new THREE.Vector3(SPOT.x, y, SPOT.z);
    this.balloon = makeBalloon();
    this.parts = makeBalloonParts();
    this.parts.position.copy(this.home);
    this.obs = host.map.circObs(1e5, SPOT.z, BASKET_R, { ox: SPOT.x });
    this.isle = null;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
    this.ring.visible = false;
    this.ring.renderOrder = 5; // (over the see-through sea)
    for (const o of [this.balloon, this.parts]) { markA11y(o, 'item'); host.scene.add(o); }
    host.scene.add(this.ring);
    this.wisps = COLORS.map((c) => { const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.55), transparent: true, opacity: 0.75, depthWrite: false }); return [0, 1, 2, 3].map(() => { const g = makeWisp(mat); g.visible = false; g.traverse((o) => { o.renderOrder = 5; }); host.scene.add(g); return g; }); });
    this.run = null;
    this.time = 0;
  }

  get D() {
    const S = this.host.save;
    if (!S.air?.isles) S.air = { step: 0, t: {}, flown: null, trips: 0, isles: {}, talks: {} };
    return S.air;
  }
  get open() { return this.D.step >= 3; }
  get n() { return Object.keys(this.D.talks).length; }
  get total() { return FLYERS.length; }
  /** In the air, or on an islet (island.js: no ground under you to check). */
  get away() { return !!this.run; }
  get today() { return IDS[this.D.trips % IDS.length]; }
  get canFly() { return this.open && this.D.flown !== dayKey(); }

  refresh() {
    const D = this.D;
    this.balloon.visible = D.step > 0;
    this.balloon.userData.top.visible = this.open;
    this.parts.visible = D.step > 0 && !this.open;
    this.parts.userData.cloth.visible = D.step === 2;
    if (!this.run) { this.obs.x = D.step > 0 ? this.obs.ox : 1e5; this.balloon.position.copy(this.home); this.balloon.rotation.set(0, 0, 0); }
  }

  // ---------- Pip has a drawing, and Ulla has the cloth ----------

  get asking() {
    const at = this.town.T.settled.ulla;
    return this.D.step === 0 && this.town.open && this.town.lives('pip') && at !== undefined && dayIndex() >= at + 3;
  }
  hasNews(id) { return id === 'pip' && this.asking || id === 'ulla' && this.D.step === 1; }

  talk(n, done) {
    const { host } = this;
    if (!this.hasNews(n.id)) return false;
    host.say([1, 2, 3].map((i) => ({ who: n.id, key: `air.${n.id}.ask.${i}`, fx: i === 2 ? () => { n.hop = 1; } : undefined })), () => { this.D.step++; host.markDirty(); this.town.refresh(); done(); });
    return true;
  }

  // ---------- [B] on the meadow ----------

  first(P, out, nm) {
    const D = this.D, { host } = this;
    if (D.step === 0 || this.run || Math.hypot(P.x - SPOT.x, P.z - SPOT.z) > 2.5) return false;
    if (D.step === 1) { out.b = { text: t('air.h.basket'), fn: () => host.game.audio.play('beep') }; return true; }
    if (D.step === 2) return this.town.siteAction(out, nm, 'balloon', { base: NEED, what: t('air.spot'), work: 'air.h.sew', game: 'blocks', lv: 2, done: () => this.opened() });
    const h = this.hour, day = h >= HOURS[0] && h < HOURS[1];
    out.b = !this.canFly ? { text: t('air.h.done'), fn: () => host.game.audio.play('beep') } : !day ? { text: t('air.h.dark'), fn: () => host.game.audio.play('beep') } : { text: nm('air.h.go'), fn: () => this.ask() };
    return true;
  }
  get hour() { return this.host.forceHour ?? hourOf(this.host.at?.() ?? Date.now() + (window.__islandTimeOffset || 0)); }

  opened() {
    this.D.step = 3;
    this.host.later(0.8, () => this.host.game.ui.toast(t('air.t.open'), 4200));
  }

  /** Who would like to come: awake, a friend already; those with something still to tell first. */
  friends() {
    const { host, town } = this, D = this.D;
    return FLYERS.filter((id) => town.lives(id)).map((id) => ({ id, n: host.npc(id), h: heartsOf(npcState(host.save, id)) })).filter((f) => f.n && !f.n.sleep && !f.n.busy && f.h >= 1)
      .sort((a, b) => (D.talks[a.id] || 0) - (D.talks[b.id] || 0) || b.h - a.h).slice(0, 3).map((f) => f.id);
  }

  ask() {
    const { host } = this, who = this.friends();
    host.say([{ name: cap(t('air.spot')), key: 'air.who', vars: { isle: t(`air.isle.${this.today}`) }, choices: [...who.map((id) => `isl.npc.${id}`), 'air.alone', 'air.later'], onChoice: (i) => {
      if (i > who.length) return;
      const id = who[i];
      if (!id) { this.start(null); return; }
      host.say([{ who: id, key: this.D.talks[id] ? `air.${id}.again` : 'air.yes' }], () => this.start(id));
    } }]);
  }

  // ---------- up, and where the wind goes ----------

  start(id) {
    const { host } = this, W = winds(dayIndex());
    const at = { x: SPOT.x + Math.cos(W.goal) * DIST, z: SPOT.z + Math.sin(W.goal) * DIST };
    if (this.isle) host.scene.remove(this.isle);
    this.isle = makeIslet(this.today);
    this.isle.position.set(at.x, SEA_Y, at.z);
    markA11y(this.isle, 'item');
    host.scene.add(this.isle);
    this.obs.x = 1e5;
    host.mode = 'air';
    host.hud.setPrompt('');
    host.hud.setCinema(true);
    const n = id ? host.npc(id) : null;
    if (n) this.town.hold(n, SPOT.x, SPOT.z, 0, 1);
    this.run = { ...W, at, who: n, phase: 'fly', x: SPOT.x, y: this.home.y, z: SPOT.z, vy: 0, vx: 0, vz: 0, fuel: FUEL, t: 0, high: 0, yaw: W.goal, isle: this.today, said: 0 };
    this.layWisps();
    this.hud = document.createElement('div');
    this.hud.className = 'isl-air';
    this.tip = document.createElement('div');
    this.tip.className = 'isl-air-tip';
    host.hud.root.append(this.hud, this.tip);
    host.game.audio.play('whoosh');
    this.fly({}, 0);
  }

  /** The wind at a height (they blend into each other over a couple of metres). */
  windAt(y) {
    const R = this.run, out = { x: 0, z: 0 }, f = (y - LOW) / LAYER;
    if (y <= LOW - 2) return out;
    const i = Math.max(0, Math.min(4, Math.floor(f))), add = (j, k) => { const L = R.layers[j]; out.x += Math.cos(L.a) * L.v * k; out.z += Math.sin(L.a) * L.v * k; };
    if (y < LOW) { add(0, (y - LOW + 2) / 2); return out; }
    const up = Math.max(0, (f - i) * LAYER - LAYER + 2) / 2;
    if (i < 4 && up > 0) { add(i, 1 - up); add(i + 1, up); } else add(i, 1);
    return out;
  }

  /** One step of flight for a state { x, y, z, vx, vy, vz }. */
  step(s, burn, vent, dt) {
    const w = this.windAt(s.y - SEA_Y), k = Math.min(1, dt * 1.6);
    s.vx += (w.x - s.vx) * k;
    s.vz += (w.z - s.vz) * k;
    s.vy += ((burn ? BURN : 0) - (vent ? VENT : 0) - (this.run.fuel > 0 ? SINK : 4 * SINK)) * dt; // (out of gas: down you come, slowly)
    s.vy *= Math.exp(-DRAG * dt);
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    const top = SEA_Y + LOW + LAYER * 5;
    if (s.y > top) { s.y = top; s.vy = Math.min(0, s.vy); }
  }

  onIsle(s) { const R = this.run; return Math.hypot(s.x - R.at.x, s.z - R.at.z) < ISLE_R; }
  floor(s) { return this.onIsle(s) ? SEA_Y + this.isle.userData.top : Math.max(SEA_Y, heightAt(s.x, s.z)); }

  /** Where you come down if you let the air out from here. */
  comesDown() {
    const { x, y, z, vx, vy, vz } = this.run, s = { x, y, z, vx, vy, vz };
    for (let i = 0; i < 200 && s.y > this.floor(s); i++) this.step(s, false, true, 0.12);
    return s;
  }

  updateAir(inp, dt) {
    const R = this.run;
    if (!R) { this.host.mode = 'walk'; return; }
    if (R.phase === 'fly') this.fly(inp, dt);
  }

  fly(inp, dt) {
    const R = this.run, { host } = this, P = host.player, audio = host.game.audio;
    R.t += dt;
    const burn = R.fuel > 0 && (inp.a || inp.y > 0.4), vent = !burn && inp.y < -0.4;
    if (burn) R.fuel = Math.max(0, R.fuel - dt);
    if (burn && !R.burn) audio.play('whoosh');
    R.burn = burn;
    this.step(R, burn, vent, dt);
    const ground = this.floor(R);
    R.high = Math.max(R.high, R.y - ground);
    if (R.y <= ground) {
      R.y = ground;
      R.vy = Math.max(0, R.vy);
      if (R.high < 3) { R.vx = R.vz = 0; R.x = SPOT.x; R.z = SPOT.z; } // (still on the meadow)
      else { this.down(); return; }
    }
    if (inp.bPressed && R.t > 0.5) { this.goHome('air.t.quit'); return; }
    // the one who came along has something to say on the way
    const line = R.who && !this.D.talks[R.who.id] ? (R.said === 0 && R.y > 12 ? 'up' : R.said === 1 && R.t > 14 ? 'sea' : null) : null;
    if (line) { R.said++; const id = R.who.id; host.hud.setDialog({ who: t(`isl.npc.${id}`), css: R.who.def.voice.css, text: t(`air.${id}.${line}`) }); R.hush = R.t + 6.5; }
    if (R.hush && R.t > R.hush) { R.hush = 0; host.hud.setDialog(null); }
    this.put(P, dt);
    // the ring: where you would come down
    const s = this.comesDown(), good = this.onIsle(s);
    this.ring.visible = R.high >= 3;
    this.ring.position.set(s.x, Math.max(this.floor(s), SEA_Y) + 0.25, s.z);
    this.ring.scale.setScalar((1 + Math.hypot(R.x - s.x, R.y - s.y, R.z - s.z) * 0.012) * (1 + Math.sin(R.t * 5) * 0.06));
    this.ring.material.color.setHex(good ? 0x59e06a : 0xffffff);
    R.good = good;
    // the view: behind the balloon and above it, turned to where the islet lies; further back the higher you are, so that
    // the ring down there is always in it
    const dx = R.at.x - R.x, dz = R.at.z - R.z, left = Math.hypot(dx, dz);
    if (left > 12) { let d = Math.atan2(dz, dx) - R.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); R.yaw += d * Math.min(1, dt * 0.8); }
    const c = Math.cos(R.yaw), q = Math.sin(R.yaw);
    const up = Math.max(0, R.y), back = 17 + up * 0.55, high = 10 + up * 0.15, dip = Math.tan((21 + up * 0.24) * Math.PI / 180) * 30;
    host.camView = { pos: new THREE.Vector3(R.x - c * back, R.y + high, R.z - q * back), look: new THREE.Vector3(R.x - c * (back - 30), R.y + high - dip, R.z - q * (back - 30)), fov: 58 };
    host.scene.fog.near = 120;
    host.scene.fog.far = 320;
    this.draw(left);
  }

  /** The balloon and those in it, where the balloon is. */
  put(P, dt) {
    const R = this.run, B = this.balloon, sway = Math.sin(R.t * 1.1) * 0.025;
    B.position.set(R.x, R.y, R.z);
    B.rotation.set(sway + R.vz * 0.006, 0, -R.vx * 0.006 + sway * 0.7);
    const F = B.userData.flame;
    F.visible = !!R.burn;
    F.scale.set(1, 0.8 + Math.random() * 0.5, 1);
    const c = Math.cos(R.yaw), q = Math.sin(R.yaw), side = R.who ? 0.38 : 0;
    P.x = R.x - q * side; P.z = R.z + c * side; P.y = R.y + 0.12; P.jy = 0; P.fx = c; P.fz = q;
    P.ch.face(c, q);
    if (R.who) { const n = R.who; n.x = R.x + q * side; n.z = R.z - c * side; n.yOverride = R.y + 0.12; n.model.face(c, q); }
    this.host.camTarget.set(P.x, P.y, P.z);
  }

  /** The gauge: the five winds from the top down, seen from where you look, and how high you are. */
  draw(left) {
    const R = this.run, h = R.y - SEA_Y, top = LOW + LAYER * 5, at = Math.max(0, Math.min(1, h / top)), now = h < LOW ? -1 : Math.min(4, Math.floor((h - LOW) / LAYER));
    const deg = (a) => Math.round(((a - R.yaw) * 180) / Math.PI);
    const row = (L, i) => `<div class="w${i === now ? ' on' : ''}" style="--c:${COLORS[i]}"><svg viewBox="-12 -12 24 24" style="transform:rotate(${deg(L.a)}deg)"><path d="M0 -10 L7 1 H3 V10 H-3 V1 H-7 Z"/></svg></div>`;
    const html = `<div class="col">${R.layers.map(row).reverse().join('')}<div class="w calm${now < 0 ? ' on' : ''}"><small>${esc(t('air.calm'))}</small></div><i style="bottom:${(at * 100).toFixed(1)}%">🎈</i></div>`
      + `<div class="side"><b>${esc(cap(t(`air.isle.${R.isle}`)))}</b><span>${esc(t('air.m', { n: Math.max(0, Math.round(left - ISLE_R)) }))}</span><div class="fuel"><u style="width:${Math.round((R.fuel / FUEL) * 100)}%"></u></div><small>${esc(t('air.fuel'))}</small></div>`;
    if (html !== this.html) { this.html = html; this.hud.innerHTML = html; }
    const help = R.t < 12 ? 'air.help' : R.t < 22 ? 'air.help2' : null;
    if (help !== R.help) { R.help = help; this.tip.textContent = help ? tFor(this.host.player.p, help) : ''; }
  }

  layWisps() {
    const R = this.run;
    this.wisps.forEach((row, i) => row.forEach((g, j) => {
      g.visible = true;
      g.userData.o = { x: (j - 1.5) * 24 + dayRand(`wx:${i}:${j}`) * 12, z: (dayRand(`wz:${i}:${j}`) - 0.5) * 60 };
      g.position.set(R.x + g.userData.o.x, SEA_Y + LOW + LAYER * (i + 0.5), R.z + g.userData.o.z);
      g.rotation.y = -R.layers[i].a;
    }));
  }

  // ---------- down ----------

  down() {
    const R = this.run, { host } = this, audio = host.game.audio;
    R.burn = false;
    this.put(host.player, 0);
    if (!this.onIsle(R)) {
      const sea = heightAt(R.x, R.z) < SEA_Y + 0.05;
      audio.play(sea ? 'splat' : 'land');
      if (sea) host.puffs.burst(new THREE.Vector3(R.x, SEA_Y + 0.3, R.z), 0x9fe4ff, { count: 26, speed: 4, up: 4, size: 0.4 });
      this.goHome(sea ? 'air.t.splash' : 'air.t.land');
      return;
    }
    audio.play('land');
    host.hud.setDialog(null);
    this.hideFlight();
    R.phase = 'isle';
    const D = this.D, id = R.who?.id, first = id && !D.talks[id];
    D.flown = dayKey();
    D.trips++;
    D.isles[R.isle] = 1;
    host.markDirty();
    // out of the basket: the balloon stands a little to one side, and you sit in front
    const y = SEA_Y + this.isle.userData.top, P = host.player;
    this.balloon.position.set(R.at.x + 3.4, y, R.at.z - 0.4);
    this.balloon.rotation.set(0, 0, 0);
    R.sit = { x: R.at.x - 1.2, y, z: R.at.z + 1.6 };
    P.ch.face(0.3, 1);
    if (R.who) R.who.model.face(-0.3, 1);
    host.camView = { pos: new THREE.Vector3(R.at.x - 0.4, y + 3.3, R.at.z + 10.6), look: new THREE.Vector3(R.at.x + 0.3, y + 1.6, R.at.z), fov: 46 };
    this.pin();
    audio.play('fanfare');
    const L = (k, extra = {}) => ({ who: id, key: `air.${id}.${k}`, ...extra });
    const end = () => { D.talks[id] = 1; host.markDirty(); host.addPts(id, 25); this.back(); };
    host.later(1.1, () => host.say([{ key: `air.see.${R.isle}` }, ...(first ? [L(1), L(2), L(3, { choices: [`air.${id}.a`, `air.${id}.b`], onChoice: (i) => host.say([L(i ? 'said.b' : 'said.a', { fx: () => { R.who.hop = 1; } })], end) })] : [])], first ? undefined : () => { if (id) host.addPts(id, 10); this.back(); }));
  }

  /** You (and the one who came) where you sit on the islet. */
  pin() {
    const R = this.run, P = this.host.player, s = R?.sit;
    if (!s) return;
    P.x = s.x; P.y = s.y; P.z = s.z; P.jy = 0;
    if (R.who) { R.who.x = s.x + 1.35; R.who.z = s.z; R.who.yOverride = s.y; }
  }

  /** From the islet: night comes, the wind turns, and you stand on the meadow with what you found. */
  back() {
    const { host } = this, items = ISLES[this.run.isle];
    host.mode = 'air';
    host.story.fadeTo(1, 0.8, t('air.fade.home'), () => host.later(1.4, () => {
      this.reset();
      host.story.fadeTo(0, 0.8, '', () => host.grant({ items }));
    }));
  }

  goHome(key) {
    const { host } = this;
    this.run.phase = 'over';
    host.hud.setDialog(null);
    host.story.fadeTo(1, 0.6, '', () => { this.reset(); host.story.fadeTo(0, 0.6, '', () => host.game.ui.toast(t(key), 5200)); });
  }

  hideFlight() {
    this.hud?.remove();
    this.tip?.remove();
    this.hud = this.tip = this.html = null;
    this.ring.visible = false;
    this.balloon.userData.flame.visible = false;
    for (const g of this.wisps.flat()) g.visible = false;
  }

  /** Back on the meadow. */
  reset() {
    const R = this.run, { host } = this, P = host.player;
    this.hideFlight();
    this.run = null;
    if (R.who) { R.who.yOverride = null; R.who.x = SPOT.x + 2.2; R.who.z = SPOT.z + 1.6; this.town.letGo([R.who]); }
    if (this.isle) { host.scene.remove(this.isle); this.isle = null; }
    P.x = SPOT.x + BOARD.x; P.z = SPOT.z + BOARD.z; P.lx = undefined;
    host.scene.fog.near = 60;
    host.scene.fog.far = 150;
    host.camView = null;
    host.hud.setCinema(false);
    host.mode = 'walk';
    host.groundCheck(P, host.walkState);
    this.refresh();
    host.snapCamera();
  }

  update(dt) {
    this.time += dt;
    const R = this.run;
    if (!R) { if (this.open) this.balloon.userData.top.rotation.z = Math.sin(this.time * 0.9) * 0.02; return; }
    if (R.phase === 'isle') { this.pin(); return; }
    this.wisps.forEach((row, i) => {
      const L = R.layers[i];
      for (const g of row) {
        g.position.x += Math.cos(L.a) * L.v * 1.3 * dt;
        g.position.z += Math.sin(L.a) * L.v * 1.3 * dt;
        // (they follow along: out on one side, in on the other)
        for (const ax of ['x', 'z']) { const d = g.position[ax] - R[ax]; if (Math.abs(d) > 50) g.position[ax] -= Math.sign(d) * 100; }
      }
    });
  }

  // ---------- the island's hooks ----------

  tasks() {
    const D = this.D;
    if (D.step === 1) return [`🎈 ${t('air.task.cloth')}`];
    if (D.step !== 2) return [];
    const s = this.town.site('balloon', NEED);
    return [`🎈 ${t(this.town.lacks(s).length ? 'air.task.build' : 'air.task.sew', { list: this.town.siteList(s) })}`];
  }

  todayNews() {
    if (!this.canFly) return [];
    return [{ kind: 'rumor', pri: 3, icon: '🎈', keys: [`air.td.${1 + (this.D.trips % 3)}`], v: { isle: `@air.isle.${this.today}` }, x: SPOT.x, z: SPOT.z + 2 }];
  }

  mapItems() {
    if (!this.D.step) return [];
    return [{ key: 'air', icon: '🎈', name: `${t('air.map')}${this.open ? `: ${t(this.canFly ? 'air.map.go' : 'air.map.off')}` : ''}`, x: SPOT.x, z: SPOT.z + 2 }];
  }

  dispose() { this.hud?.remove(); this.tip?.remove(); this.run = null; }
}
