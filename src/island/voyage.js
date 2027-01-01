import * as THREE from 'three';
import { t, tFor, cap } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { icon } from './items.js';
import { markA11y } from '../core/outline.js';
import { count, take, hourOf, now } from './save.js';
import { dayIndex, dayKey, dayRand } from './calendar.js';
import { PIER, SEA_Y } from './map.js';
import { itemName, PARTY } from './common.js';
import { npcState, heartsOf } from './npcs.js';
import { WANTS, worth } from './market.js';
import { shipRepairs, makeCargo } from './models/voyage.js';
import './texts/voyage.js';

// The Soggy Biscuit, the last of the big jobs: Grumbleton admits that the ship does not sail (when Asta has lived here for
// three days, the workshop is open, and you are friends). You close the hole, rig the sail and light the lantern, everybody
// comes down to the pier, and it sails.
// From then on it sails at night: in the day you fill the hold with up to twelve things for one of three harbours (each asks
// for something of its own every day), and when the sun is up it is back, with the money and something from out there.
// Each neighbour has a harbour they long for. When they have told you about it in the balloon (air.js) they ask to come along,
// and the morning after they tell you how it went.
// Nothing is lost by waiting: the ship stays by the pier until you send it, and then until you ask how it went.
// Save: S.sail = { step: 0 (Grumbleton has not said it) | 1 hull | 2 sail | 3 lantern | 4 (ready) | 5 (it sails), out: { to, back (ms), pay,
// best, crew } (on its way, or back with news), n: { port: voyages }, crew: { who: 1 }, tale: { who, to } }.

const JOBS = [null,
  { id: 'hull', need: [['wood', 20], ['stone', 6]], game: 'crates', lv: 3, who: 'bram' },
  { id: 'sail', need: [['wood', 8], ['seaShell', 6]], game: 'maze', lv: 3, who: 'ulla' },
  { id: 'lamp', need: [['stone', 6], ['seaGlass', 3]], game: 'lights', lv: 3, who: 'pip' },
];
/** What each harbour may ask for, what it sends with the second cargo, and with the others. */
export const PORTS = {
  crow: { wants: ['soup', 'ground', 'red'], deco: 'crowVane', item: ['goldenAcorn', 1] },
  lemon: { wants: ['fish', 'sea', 'ready'], deco: 'lemonTree', item: ['starfruitSeed', 1] },
  north: { wants: ['barn', 'sweet', 'build'], deco: 'iceLamp', item: ['starBit', 2] },
};
const PORT_IDS = Object.keys(PORTS);
/** The harbour each of them longs for. */
export const LONGS = { hazel: 'lemon', rosa: 'crow', bram: 'north', coach: 'lemon', hoot: 'crow', pip: 'north', asta: 'lemon', ulla: 'crow', mumble: 'north' };
const HOLD = 12, BEST = 1.8, GOOD = 1.3;
const UP = 6, BED = 22.5, SAILS = 23; // the hours: back, too late to load, and out it goes
const AT = { x: 4.7, z: 50.4 }, CARGO = { x: 5.1, z: 49.2 };
const SHIP = { x: PIER.x + 7.5, z: 54 };
const DECK = 0.86;

/** What a harbour asks for on a day (the best price), one of the three things it likes. */
export const wish = (port, di = dayIndex()) => PORTS[port].wants[Math.floor(dayRand(`sail:${di}:${port}`) * 3)];
/** What they pay for one of these: 0 when they do not want it. */
export const pays = (port, id, di) => (WANTS[wish(port, di)](id) ? Math.round(worth(id) * BEST) : PORTS[port].wants.some((w) => WANTS[w](id)) ? Math.round(worth(id) * GOOD) : 0);

export class Voyage {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    this.ship = host.map.ship;
    this.fix = shipRepairs(this.ship);
    this.cargo = makeCargo();
    this.cargo.position.set(CARGO.x, 0.12, CARGO.z);
    markA11y(this.cargo, 'item');
    host.scene.add(this.cargo);
    this.cargoObs = host.map.boxObs(1e5, CARGO.z, 0.34, 0.34, { ox: CARGO.x });
    this.shipObs = host.map.shipObs;
    this.pick = null; // the panel where you fill the hold
    this.scene = null; // the maiden voyage
  }

  get D() {
    const S = this.host.save;
    if (!S.sail?.n) S.sail = { step: 0, out: null, n: {}, crew: {}, tale: null };
    return S.sail;
  }
  get open() { return this.D.step >= 5; }
  get n() { return Object.values(this.D.n).reduce((a, b) => a + b, 0); }
  get job() { return JOBS[this.D.step]; }
  /** Out at sea right now (at night, with a cargo)? */
  get gone() { const O = this.D.out, at = now(); return !!O && at < O.back && (hourOf(at) >= SAILS || hourOf(at) < UP || at > O.back - UP * 3600e3); }
  /** In again, with news nobody has heard yet? */
  get home() { const O = this.D.out; return !!O && now() >= O.back; }

  refresh() {
    const s = this.D.step, F = this.fix, U = this.ship.userData;
    F.hole.visible = s < 2;
    F.planks.visible = s >= 2;
    F.rag.visible = s < 3;
    F.ropes.visible = s >= 3;
    F.lamp.visible = s >= 4;
    for (const p of U.sailParts) p.visible = s >= 3;
    U.list = s < 2 ? 0.07 : 0; // (the hole lets the sea in)
    this.cargo.visible = this.open;
    this.cargo.userData.load.visible = !!this.D.out && !this.home;
    this.cargoObs.x = this.open ? CARGO.x : 1e5;
    this.look();
  }

  /** The ship by the pier, or not. */
  look() {
    if (this.scene) return;
    const gone = this.gone, H = this.host.homes?.list?.grumbleton;
    this.ship.visible = !gone;
    this.shipObs.x = gone ? 1e5 : SHIP.x;
    if (H) H.gone = gone;
    const g = this.host.npc('grumbleton'); // (he is on board)
    if (g && (gone || this.was)) g.away = gone;
    this.was = gone;
  }
  tick() { if (this.was !== this.gone) this.refresh(); }

  // ---------- Grumbleton admits it ----------

  get asking() {
    const at = this.town.T.settled.asta;
    return this.D.step === 0 && this.town.mayAsk('grumbleton') && this.town.mend.open && at !== undefined && dayIndex() >= at + 3 && heartsOf(npcState(this.host.save, 'grumbleton')) >= 3;
  }
  hasNews(id) { return id === 'grumbleton' && (this.asking || this.home) || this.D.tale?.who === id; }

  talk(n, done) {
    const { host } = this, D = this.D;
    if (D.tale?.who === n.id) {
      const L = (i) => ({ who: n.id, key: `sail.${n.id}.${i}`, fx: i === 1 ? () => { n.hop = 1; host.celebrate(n); } : undefined });
      host.say([L(1), L(2), L(3)], () => { D.crew[n.id] = 1; D.tale = null; host.addPts(n.id, 30); host.markDirty(); done(); });
      return true;
    }
    if (n.id !== 'grumbleton') return false;
    if (this.asking) {
      host.say([1, 2, 3].map((i) => ({ who: n.id, key: `sail.g.ask.${i}` })), () => { D.step = 1; host.markDirty(); this.town.refresh(); done(); });
      return true;
    }
    if (!this.home) return false;
    this.tell(done);
    return true;
  }

  // ---------- [B] at the gangplank ----------

  first(P, out, nm) {
    const D = this.D, { host } = this, J = this.job;
    if (D.step === 0 || this.scene || Math.hypot(P.x - AT.x, P.z - AT.z) > 1.25) return false;
    const idle = (text) => { out.b = { text, fn: () => host.game.audio.play('beep') }; return true; };
    if (J) return this.town.siteAction(out, nm, `ship.${J.id}`, { base: J.need, what: t(`sail.${J.id}`), work: `sail.h.${J.id}`, game: J.game, lv: J.lv, done: () => this.done(J) });
    if (this.gone) return idle(t('sail.h.gone'));
    const h = hourOf(now()), late = h < UP || h >= BED;
    if (D.step === 4) { if (late) return false; out.b = { text: nm('sail.h.launch'), fn: () => this.launch() }; return true; }
    if (this.home) { out.b = { text: nm('sail.h.back'), fn: () => this.tell() }; return true; }
    if (D.out) return idle(t('sail.h.sent', { port: t(`sail.port.${D.out.to}`) }));
    if (late) return false;
    out.b = { text: nm('sail.h.cargo'), fn: () => this.ask() };
    return true;
  }

  done(J) {
    const { host } = this, who = this.town.lives(J.who) ? J.who : 'grumbleton';
    this.D.step++;
    host.later(1.2, () => { if (host.mode === 'walk') host.say([{ who, key: `sail.did.${J.id}` }]); });
  }

  // ---------- the maiden voyage ----------

  launch() {
    const { host, town } = this, P = host.player, g = host.npc('grumbleton');
    host.mode = 'festival';
    host.hud.setPrompt('');
    host.story.fadeTo(1, 0.6, '', () => {
      const folk = town.residents().filter((id) => id !== 'grumbleton').map((id) => host.npc(id)).filter(Boolean);
      // along the pier, facing the ship; you in the middle
      folk.forEach((n, i) => { const k = i + (i > 3 ? 1 : 0); town.hold(n, 4.9 - (i % 2) * 1.1, 47.2 + k * 1.02, 1, 0); });
      P.x = 5.0; P.z = 47.2 + 4 * 1.02; P.lx = undefined; P.fx = 1; P.fz = 0;
      P.ch.face(1, 0);
      town.hold(g, SHIP.x - 0.6, SHIP.z - 0.6, -1, 0);
      this.scene = { folk, g, go: 0, off: 0 };
      host.hud.setCinema(true);
      this.place();
      this.view(1);
      const who = (id, other) => (town.lives(id) ? id : other), L = (i, id, extra = {}) => ({ who: id, key: `sail.launch.${i}`, fx: () => { host.npc(id).hop = 1; }, ...extra });
      host.story.fadeTo(0, 0.6, '', () => host.say([L(1, 'hazel'), L(2, 'bram'), L(3, 'grumbleton'), L(4, 'grumbleton'),
        L(5, 'grumbleton', { choices: ['sail.launch.yes', 'sail.launch.both'], onChoice: () => this.castOff(who('pip', 'rosa')) })]));
    });
  }

  castOff(who) {
    const { host } = this, N = this.scene, P = host.player;
    host.mode = 'festival';
    host.hud.setDialog(null);
    N.go = 1;
    host.game.audio.play('fanfare');
    host.confetti.burst(new THREE.Vector3(SHIP.x, 3.2, SHIP.z), 0, { colors: PARTY, count: 90, speed: 7, up: 6, life: 2.2, gravity: -5 });
    host.later(5.5, () => host.say([{ who, key: 'sail.launch.6', fx: () => { for (const n of N.folk) n.hop = 1; } }], () => {
      host.mode = 'festival';
      host.story.fadeTo(1, 0.9, '', () => {
        N.go = 0; N.off = 0;
        this.place();
        this.view(1);
        N.g.model.face(-1, 0);
        host.story.fadeTo(0, 0.9, '', () => host.say([{ who: 'grumbleton', key: 'sail.launch.7', fx: () => { N.g.hop = 1; } }, { who: 'grumbleton', key: 'sail.launch.8' }], () => {
          this.scene = null;
          this.D.step = 5;
          N.g.yOverride = null;
          N.g.x = 4.2; N.g.z = 52;
          this.town.letGo([...N.folk, N.g]);
          for (const n of [...N.folk, N.g]) host.addPts(n.id, 10);
          this.ship.position.z = SHIP.z;
          host.camView = null;
          host.hud.setCinema(false);
          host.mode = 'walk';
          P.lx = undefined;
          host.groundCheck(P, host.walkState);
          host.snapCamera();
          host.markDirty();
          this.town.refresh();
        }));
      });
    }));
  }

  /** The ship on its way out, and Grumbleton on the deck. */
  place() {
    const N = this.scene;
    this.ship.position.z = SHIP.z + N.off;
    N.g.x = SHIP.x - 0.6; N.g.z = SHIP.z - 0.6 + N.off; N.g.yOverride = DECK + this.ship.position.y - SEA_Y;
  }
  view(k) {
    const N = this.scene, z = SHIP.z - 2.5 + N.off * 0.68;
    const pos = new THREE.Vector3(-5.5, 8.2, 60.5), look = new THREE.Vector3(8.2, 0.5, z);
    if (!N.look) { N.look = look.clone(); }
    N.look.lerp(look, k);
    this.host.camView = { pos, look: N.look.clone(), fov: 46 };
  }

  update(dt) {
    const N = this.scene;
    if (!N) return;
    if (N.go) {
      N.off += Math.min(4.2, N.go * 1.3) * dt;
      N.go += dt;
      if (Math.random() < dt * 5) { const n = N.folk[Math.floor(Math.random() * N.folk.length)]; if (n) n.hop = 1; }
      if (Math.random() < dt * 14) this.host.puffs.burst(new THREE.Vector3(SHIP.x + (Math.random() - 0.5) * 2, SEA_Y + 0.1, SHIP.z - 4 + N.off), 0xffffff, { count: 1, speed: 1, up: 0.8, size: 0.4, life: 0.8 });
    }
    this.place();
    this.view(Math.min(1, dt * 2));
  }

  // ---------- where to, who comes, and what goes in the hold ----------

  wishes() { return Object.fromEntries(PORT_IDS.map((p) => [p, t(`sail.w.${wish(p)}`)])); }

  ask() {
    const { host } = this;
    host.say([{ who: 'grumbleton', key: 'sail.where', vars: this.wishes(), choices: [...PORT_IDS.map((p) => `sail.port.${p}`), 'sail.later'], onChoice: (i) => {
      const to = PORT_IDS[i];
      if (!to) return;
      const list = this.stock(to);
      if (!list.length) { host.game.audio.play('bump'); host.game.ui.toast(t('sail.t.nothing'), 3800); return; }
      const who = this.longing(to), fill = (crew) => this.openPick(to, list, crew);
      if (!who) { fill(null); return; }
      host.say([{ who, key: `sail.${who}.ask`, choices: ['sail.crew.yes', 'sail.crew.no'], onChoice: (k) => { if (k) fill(null); else host.say([{ who, key: 'sail.crew.ok', fx: () => { host.npc(who).hop = 1; } }], () => fill(who)); } }]);
    } }]);
  }

  /** Who would like to come along there: they have told you in the balloon, and have not been yet. */
  longing(to) {
    const talks = this.host.save.air?.talks || {};
    return Object.keys(LONGS).find((id) => LONGS[id] === to && talks[id] && !this.D.crew[id] && this.D.tale?.who !== id && this.town.lives(id)) || null;
  }

  /** What you carry that they would buy there, the best first. */
  stock(to) { return [...new Set(this.host.save.inv.filter((i) => pays(to, i.id)).map((i) => i.id))].sort((a, b) => pays(to, b) / worth(b) - pays(to, a) / worth(a) || worth(b) - worth(a)); }

  openPick(to, list, crew) {
    this.pick = { to, list, crew, n: Object.fromEntries(list.map((id) => [id, 0])), i: 0, wait: 0 };
    this.host.mode = 'voyage';
    this.host.game.audio.play('select');
    this.render();
  }
  get loaded() { return Object.values(this.pick.n).reduce((a, b) => a + b, 0); }
  get value() { const K = this.pick; return K.list.reduce((a, id) => a + K.n[id] * pays(K.to, id), 0); }

  render() {
    const K = this.pick, S = this.host.save, n = this.loaded, best = WANTS[wish(K.to)];
    const rows = K.list.map((id, i) => `<div class="isl-row ${K.i === i ? 'on' : ''}" style="grid-template-columns:clamp(28px,2.8vw,40px) 1fr auto auto">${icon(id)}<div>${esc(cap(itemName(id)))} <small>${esc(t(best(id) ? 'sail.best' : 'sail.good'))}</small></div>
      <div><b>‹ ${K.n[id]} ›</b> / ${count(S, id)}</div><div class="p">${icon('coin')}${pays(K.to, id)}</div></div>`);
    rows.push(`<div class="isl-row ${K.i === K.list.length ? 'on' : ''}" style="grid-template-columns:auto 1fr;${n ? '' : 'opacity:.55'}"><span>⛵</span><div>${esc(t('sail.go', { n, m: HOLD, c: this.value }))}</div></div>`);
    const from = Math.max(0, Math.min(K.i - 4, rows.length - 8)); // (eight at a time)
    this.host.hud.setPanel(`<h2>${esc(t('sail.title', { port: t(`sail.port.${K.to}`) }))}</h2><div class="isl-rows">${rows.slice(from, from + 8).join('')}</div><div class="isl-foot">${esc(tFor(this.host.player?.p, 'sail.hint'))}</div>`);
  }

  updatePanel(inp, dt) {
    const K = this.pick, { host } = this, audio = host.game.audio;
    K.wait += dt;
    if (inp.stepY) { K.i = (K.i - inp.stepY + K.list.length + 1) % (K.list.length + 1); audio.play('select'); this.render(); }
    const id = K.list[K.i], room = HOLD - this.loaded;
    if (inp.stepX && id) {
      const to = Math.max(0, Math.min(count(host.save, id), K.n[id] + Math.min(inp.stepX, room)));
      audio.play(to === K.n[id] ? 'bump' : 'beep');
      K.n[id] = to;
      this.render();
    }
    if (K.wait < 0.25) return;
    if (inp.bPressed) { this.close(); return; }
    if (!inp.aPressed) return;
    if (!id) { if (this.loaded) this.send(); else audio.play('bump'); return; }
    // all of it, as far as there is room; or none of it
    const more = Math.min(count(host.save, id) - K.n[id], room);
    K.n[id] = more > 0 ? K.n[id] + more : 0;
    audio.play('beep');
    this.render();
  }

  close() { this.pick = null; this.host.hud.setPanel(null); this.host.mode = 'walk'; }

  send() {
    const { host } = this, K = this.pick, D = this.D, at = now(), back = new Date(at);
    back.setDate(back.getDate() + 1);
    back.setHours(UP, 0, 0, 0);
    D.out = { to: K.to, back: back.getTime(), pay: this.value, best: K.list.every((id) => !K.n[id] || WANTS[wish(K.to)](id)), crew: K.crew };
    for (const id of K.list) if (K.n[id]) take(host.save, id, K.n[id]);
    this.close();
    host.markDirty();
    host.game.audio.play('fanfare');
    host.game.ui.toast(t('sail.t.sent', { port: t(`sail.port.${K.to}`) }), 4600);
    this.refresh();
  }

  /** The morning after: how it went. */
  tell(done) {
    const { host } = this, D = this.D, O = D.out, port = PORTS[O.to], n = (D.n[O.to] || 0) + 1, deco = n === 2;
    D.n[O.to] = n;
    D.out = null;
    if (O.crew) D.tale = { who: O.crew, to: O.to };
    host.markDirty();
    const L = (key, extra = {}) => ({ who: 'grumbleton', key, ...extra });
    host.say([L(`sail.in.${O.to}`), L(O.best ? 'sail.pay.best' : 'sail.pay', { vars: { c: O.pay }, fx: () => host.grant({ coins: O.pay }) }),
      L('sail.gift', { fx: () => host.grant(deco ? { deco: port.deco } : { items: [port.item] }) }), ...(O.crew ? [L('sail.crewback', { vars: { who: this.town.name(O.crew) } })] : [])], () => { host.addPts('grumbleton', 4); this.refresh(); done?.(); });
  }

  // ---------- the island's hooks ----------

  tasks() {
    const D = this.D, J = this.job, out = [];
    if (J) { const s = this.town.site(`ship.${J.id}`, J.need), what = t(`sail.${J.id}`); out.push(t(this.town.lacks(s).length ? 'sail.task.ask' : 'sail.task.work', { list: this.town.siteList(s), what, What: cap(what) })); }
    if (D.step === 4) out.push(t('sail.task.launch'));
    if (this.home) out.push(t('sail.task.back'));
    if (D.tale) out.push(t('sail.task.tale', { who: this.town.name(D.tale.who), port: t(`sail.port.${D.tale.to}`) }));
    return out.map((s) => `⛵ ${cap(s)}`);
  }

  todayNews() {
    if (!this.open) return [];
    const at = { x: AT.x, z: AT.z };
    if (this.home) return [{ kind: 'changed', pri: 6, icon: '⛵', keys: ['sail.td.back'], ...at }];
    const i = Math.floor(dayRand(`sail-td:${dayKey()}`) * 3), p = PORT_IDS[i];
    return this.D.out ? [] : [{ kind: 'rumor', pri: 3, icon: '⛵', keys: [`sail.td.${i + 1}`], v: { [p]: `@sail.w.${wish(p)}` }, ...at }];
  }

  mapItems() { return this.D.step && !this.gone ? [{ key: 'sail', icon: '⛵', name: t('sail.map'), x: AT.x, z: AT.z }] : []; }

  dispose() { if (this.scene) { this.scene = null; this.host.camView = null; } }
}
