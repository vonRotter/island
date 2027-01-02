import * as THREE from 'three';
import { t, tFor } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { nameList } from '../core/names.js';
import { take } from './save.js';
import { ITEMS } from './items.js';
import { dayIndex } from './calendar.js';
import { heightAt } from './map.js';
import { itemName, PARTY } from './common.js';
import { NEWCOMERS } from './residents.js';
import { makeLongTable, makeLanterns, makeStool } from './models/town.js';
import { markA11y } from '../core/outline.js';
import './texts/feast.js';

// The long table: what the whole island has been on its way to. When everybody has moved in and every big job is done, Aunt
// Hazel's list is empty, and she asks you to lay the table they once laid for you (the welcome dinner: town.js): chairs and
// something sweet, every neighbour asked in person, and one dish from you. Then an evening with all of them, where you
// give it a name, and a page with what you have done together. Afterwards the days go on.
// Nothing hurries: the table stands there until you sit down.
// Save: S.feast = { step: 0 (not yet) | 1 (set it up) | 2 (ask them) | 3 (it has been), said: { id: 1 }, name: 0-2, day }.

const AT = { x: 12.5, z: 32.8 }; // on the grass above the beach (no path of the neighbours' goes through it)
const LEN = 8;
const SEAT = 0.26; // how high a stool is
const NEED = [['wood', 12], ['wildBerry', 4]];
const PRIZE = 'feastTable';
/** Who sits where (from the middle of the table): six on the far side, two at either end on yours; you sit between those. */
const SEATS = {
  grumbleton: [-3.3, -1], ulla: [-2, -1], rosa: [-0.7, -1], hazel: [0.7, -1], bram: [2, -1], asta: [3.3, -1],
  mumble: [-3.4, 1], coach: [-2, 1], pip: [2, 1], hoot: [3.4, 1],
};

export class Feast {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    this.table = makeLongTable(LEN);
    this.table.position.set(AT.x, heightAt(AT.x, AT.z), AT.z);
    markA11y(this.table, 'item');
    host.scene.add(this.table);
    this.obs = host.map.boxObs(1e5, AT.z, LEN / 2 + 0.1, 0.62);
    this.cast = null;
    this.card = null; // the page at the end
  }

  get D() {
    const S = this.host.save;
    if (!S.feast?.said) S.feast = { step: 0, said: {}, name: null, day: null };
    return S.feast;
  }
  get done() { return this.D.step >= 3; }
  /** Those you have not asked yet. */
  get left() { return this.town.residents().filter((id) => !this.D.said[id]); }
  /** The dish you carry, or null. */
  get dish() { return this.host.save.inv.find((i) => ITEMS[i.id]?.kind === 'dish')?.id || null; }

  refresh() {
    this.table.visible = this.D.step === 2 || !!this.cast;
    this.obs.x = this.table.visible ? AT.x : 1e5;
  }

  /** Is everything done that the island was waiting for? */
  get ready() {
    const T = this.town;
    return NEWCOMERS.every((id) => T.lives(id)) && !T.house.next && T.market.built && T.mend.open && T.air.open && T.voyage.open;
  }
  get asking() { return this.D.step === 0 && this.ready && this.town.mayAsk('hazel'); }
  hasNews(id) { return (id === 'hazel' && this.asking) || (this.D.step === 2 && !this.D.said[id]); }

  talk(n, done) {
    const { host } = this, D = this.D;
    if (n.id === 'hazel' && this.asking) {
      host.say([1, 2, 3].map((i) => ({ who: 'hazel', key: `feast.ask.${i}`, vars: { name: host.playerName } })), () => { D.step = 1; host.markDirty(); this.town.refresh(); done(); });
      return true;
    }
    if (D.step !== 2 || D.said[n.id]) return false;
    host.say([{ who: n.id, key: `feast.yes.${n.id}`, fx: () => { n.hop = 1; } }], () => {
      D.said[n.id] = 1;
      const all = this.town.residents().length;
      host.game.audio.play('star');
      host.game.ui.toast(t('feast.said', { who: this.town.name(n.id), n: all - this.left.length, m: all }), 2400, { now: true });
      host.markDirty();
      done();
    });
    return true;
  }

  // ---------- [B] at the table ----------

  first(P, out, nm) {
    const D = this.D, { host } = this;
    if ((D.step !== 1 && D.step !== 2) || Math.abs(P.x - AT.x) > LEN / 2 + 0.6 || Math.abs(P.z - AT.z) > 2) return false;
    if (D.step === 1) return this.town.siteAction(out, nm, 'feast', { base: NEED, what: t('feast.what'), work: 'feast.h.lay', game: 'blocks', lv: 4, done: () => { D.step = 2; } });
    const dish = this.dish;
    if (this.left.length) out.b = { text: t('feast.h.invite', { names: this.names }), fn: () => host.game.audio.play('beep') };
    else if (!dish) out.b = { text: t('feast.h.dish'), fn: () => { host.game.audio.play('bump'); host.game.ui.toast(t('feast.where.dish'), 4800, { now: true }); } };
    else out.b = { text: nm('feast.h.sit', { dish: itemName(dish) }), fn: () => this.start(dish) };
    return true;
  }
  get names() { return nameList(this.left.map((id) => this.town.name(id))); }

  // ---------- the evening ----------

  start(dish) {
    const { host, town } = this;
    take(host.save, dish, 1);
    host.mode = 'festival';
    host.hud.setPrompt('');
    host.toasts?.clear();
    host.story.fadeTo(1, 0.8, t('feast.fade'), () => {
      const P = host.player, Y = heightAt(AT.x, AT.z);
      host.forceHour = 19.6;
      host.applySky();
      host.hud.setCinema(true);
      host.game.audio.playMusic('party');
      this.cast = Object.entries(SEATS).map(([id, [x, side]]) => { const n = host.npc(id); town.hold(n, AT.x + x, AT.z + side * 1.2, 0, -side); return n; });
      P.x = AT.x; P.z = AT.z + 1.25; P.lx = undefined; P.fx = 0; P.fz = -1; P.ch.face(0, -1);
      this.string = makeLanterns(LEN + 1.6); // coloured lanterns behind the table, and warm light on everybody
      this.string.position.set(AT.x, Y, AT.z - 2.1);
      for (const x of [-2.6, 2.6]) { const l = new THREE.PointLight(0xffa878, 11, 11, 1.4); l.position.set(x, 2.3, 3.0); this.string.add(l); }
      for (const [x, z] of [...Object.values(SEATS).map(([a, side]) => [a, side * 1.2]), [0, 1.25]]) { const c = makeStool(); c.position.set(x, 0, z + 2.1); this.string.add(c); }
      host.scene.add(this.string);
      host.camView = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 46 };
      this.to = null;
      this.watch(null);
      host.story.fadeTo(0, 1, '', () => this.lines());
    });
  }

  /** The camera: on whoever speaks, or (null) on the whole table. Whoever sits on your side turns round a little. */
  watch(id) {
    if (!this.cast || this.seen === id && this.to) return;
    const Y = heightAt(AT.x, AT.z), v = (x, y, z) => new THREE.Vector3(AT.x + x, Y + y, AT.z + z), first = !this.to;
    this.seen = id;
    for (const n of this.cast) { const [x, side] = SEATS[n.id]; if (side > 0 && n.id === id) n.model.face(-Math.sign(x), 0.35); else n.model.face(0, -side); }
    if (id === 'card') this.to = [v(0.3, 3.3, 9.4), v(0, 2.75, 0)]; // (the table below the page)
    else if (!id) this.to = [v(0.5, 4.3, 7.6), v(0, 0.75, -0.3)];
    else { const [x, side] = SEATS[id]; this.to = side < 0 ? [v(x * 0.72, 2.75, 4.7), v(x * 0.9, 0.85, -0.5)] : [v(x * 0.35, 2.5, 5.2), v(x * 0.85, 0.8, 0.5)]; }
    if (first) { const C = this.host.camView; C.pos.copy(this.to[0]); C.look.copy(this.to[1]); }
  }

  update(dt) {
    if (!this.cast || !this.to || !this.host.camView) return;
    const d = this.host.dlg, L = d?.lines[d.i], who = L && SEATS[L.who] && !L.choices && d.i > 0 ? L.who : null, C = this.host.camView, k = 1 - Math.exp(-dt * 3.2);
    this.watch(this.card ? 'card' : d ? who : null);
    C.pos.lerp(this.to[0], k); C.look.lerp(this.to[1], k);
    const up = heightAt(AT.x, AT.z) + SEAT;
    for (const n of this.cast) n.model.group.position.y = Math.max(up, n.model.group.position.y);
    this.host.player.ch.group.position.y = up;
    this.table.userData.candles?.forEach((c, i) => { c.scale.y = 1 + Math.sin(this.host.time * 9 + i * 2) * 0.15; });
  }

  /** The lanterns go out. */
  clear() {
    this.string?.traverse((o) => { if (o.isLight) o.dispose(); });
    this.string?.removeFromParent();
    this.string = this.to = this.cast = null;
  }

  line(i, who, extra = {}) { return { who, key: `feast.${i}.${who}`, vars: { name: this.host.playerName }, fx: () => { this.host.npc(who).hop = 1; }, ...extra }; }

  lines() {
    const { host } = this, kind = this.town.T.mem.you, L = (i, who, extra) => this.line(i, who, extra);
    host.mode = 'walk';
    host.say([
      L(1, 'hazel'), ...(kind === 0 || kind === 1 ? [L(2, 'hazel', { key: `feast.2.hazel.${kind}` })] : []),
      L(3, 'rosa'), L(4, 'bram'), L(5, 'grumbleton'), L(6, 'pip'), L(7, 'hoot'), L(8, 'coach'), L(9, 'mumble'), L(10, 'ulla'), L(11, 'asta'),
      L(12, 'hazel', { choices: [0, 1, 2].map((i) => `feast.name.${i}`), onChoice: (i) => this.named(i) }),
    ]);
  }

  named(i) {
    const { host } = this, D = this.D;
    D.name = i;
    host.say([this.line(13, 'hazel', { vars: { title: t(`feast.name.${i}`) } }), this.line(14, 'bram')], () => {
      host.mode = 'festival';
      D.step = 3;
      D.day = dayIndex();
      host.markDirty();
      for (const n of this.cast) { n.hop = 1; host.addPts(n.id, 20); }
      for (const x of [-3, 0, 3]) host.confetti.burst(new THREE.Vector3(AT.x + x, 3, AT.z), 0, { colors: PARTY, count: 60, speed: 7, up: 6, life: 2.2, gravity: -5 });
      host.game.audio.play('fanfare');
      host.later(2.6, () => this.showCard());
    });
  }

  /** What you have done together: [text, n]. */
  sums() {
    const { town } = this, S = this.host.save, T = town.T;
    return [
      ['days', Number.isFinite(S.born) ? dayIndex() - S.born + 1 : 0], ['folk', town.residents().length], ['mended', T.broke.n], ['jobs', T.board.done],
      ['things', town.mend.n], ['market', T.market.happy], ['school', town.school.n], ['sail', town.voyage.n],
    ].filter(([, n]) => n > 1);
  }

  showCard() {
    const { host } = this;
    this.card = { t: 0 };
    host.mode = 'feast';
    host.hud.setPanel(`<h2>${esc(t(`feast.name.${this.D.name}`))}</h2><p style="text-align:center;margin:.2em 0 .8em">${esc(t('feast.card.1'))}</p>
      <div style="display:grid;gap:.35em;justify-items:center">${this.sums().map(([k, n]) => `<div>${esc(t(`feast.c.${k}`, { n }))}</div>`).join('')}</div>
      <p style="text-align:center;margin:.8em 0 0">${esc(t('feast.card.2'))}</p><div class="isl-foot">${esc(tFor(host.player?.p, 'feast.card.ok'))}</div>`);
  }

  updatePanel(inp, dt) {
    this.card.t += dt;
    if (this.card.t > 0.8 && (inp.aPressed || inp.bPressed)) this.end();
  }

  end() {
    const { host, town } = this;
    this.card = null;
    host.hud.setPanel(null);
    host.mode = 'festival';
    host.story.fadeTo(1, 0.8, '', () => {
      town.letGo(this.cast);
      this.clear();
      host.forceHour = null;
      host.camView = null;
      host.hud.setCinema(false);
      town.refresh();
      host.applySky();
      host.game.audio.playMusic('hub');
      host.groundCheck(host.player, host.walkState);
      host.snapCamera();
      host.story.fadeTo(0, 0.8, '', () => { host.mode = 'walk'; host.grant({ deco: PRIZE }); });
    });
  }

  // ---------- the island's hooks ----------

  tasks() {
    const D = this.D;
    if (D.step === 1) { const s = this.town.site('feast', NEED); return [`🍽️ ${this.town.lacks(s).length ? t('feast.task.lay', { list: this.town.siteList(s) }) : t('feast.task.layGo')}`]; }
    if (D.step !== 2) return [];
    return [`🍽️ ${this.left.length ? t('feast.task.invite', { names: this.names }) : t(this.dish ? 'feast.task.sit' : 'feast.task.dish')}`];
  }

  todayNews() {
    if (this.D.step !== 2) return [];
    const n = this.left.length;
    return [{ kind: 'rumor', pri: 7, icon: '🍽️', keys: [n > 1 ? 'feast.td' : n ? 'feast.td.one' : 'feast.td.sit'], v: { n }, x: AT.x, z: AT.z + 2 }];
  }

  mapItems() { return this.D.step === 1 || this.D.step === 2 ? [{ key: 'feast', icon: '🍽️', name: t('feast.map'), x: AT.x, z: AT.z + 1.6 }] : []; }

  dispose() { if (this.cast) { this.clear(); this.host.forceHour = null; this.host.camView = null; } }
}
