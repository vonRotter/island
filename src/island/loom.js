import * as THREE from 'three';
import { t, tFor, cap } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { markA11y } from '../core/outline.js';
import { Character } from '../core/character.js';
import { count, take, now } from './save.js';
import { icon } from './items.js';
import { dayIndex, dayKey } from './calendar.js';
import { npcState, heartsOf, makeNpcModel } from './npcs.js';
import { PLACES, heightAt } from './map.js';
import { itemName, PARTY } from './common.js';
import { thumb } from './thumbs.js';
import { makeWear, makeScarf, makeLoom, CLOTH, PATTERNS } from './models/wear.js';
import './texts/loom.js';

// Ulla the weaver, in the old tower over the river: clothes for you, and scarves for your neighbours. (How Ulla comes to
// live here: camp.js.)
// The wool is Ulla's own, and grows back overnight: one piece a day. You choose what it is (more kinds when you know Ulla
// better), its pattern, and its colour: a colour is dyed with three of something you have grown or found.
// A scarf can be for a neighbour. Each has a colour of their own (LIKES), and nobody says it straight out: Ulla drops a hint,
// and so do they when you wear it. You take the scarf to them yourself, and they wear it from then on. The right
// colour makes a friend very happy; another one still keeps them warm.
// Save: S.wear { on: { head, neck, body } (pieces you wear), have: [pieces], day (the last one woven), carry: { to, c, p } (a scarf to
// hand over), gave: { id: { c, p } }, fresh: { i (the day), c, told: [ids] } (something new to notice) }.

const KEEP = PLACES.find((p) => p.id === 'keep');
const LOOM = { x: KEEP.x - 4.3, z: KEEP.z + 3.4 };
/** The kinds: where it is worn, and how many hearts with Ulla it takes. */
export const KINDS = { scarf: ['neck', 0], beanie: ['head', 0], jumper: ['body', 0], ears: ['head', 1], cape: ['body', 2], nightcap: ['head', 3], bow: ['head', 4] };
const SLOTS = ['head', 'neck', 'body'];
/** What gives a colour (three of any one of them); white is the wool as it is. */
export const DYES = {
  white: [], red: ['tomato', 'strawberry', 'apple'], orange: ['carrot', 'pumpkin'], yellow: ['corn', 'sunflower', 'starfruit'], green: ['lettuce', 'cabbage', 'pea', 'seaweed'],
  blue: ['blueberry', 'seaGlass', 'snowberry'], purple: ['beet', 'wildBerry'], pink: ['radish', 'bouquet'],
};
const DYE_N = 3;
/** Each neighbour's own colour. */
export const LIKES = { hazel: 'red', rosa: 'pink', bram: 'yellow', grumbleton: 'blue', pip: 'white', hoot: 'purple', coach: 'orange', mumble: 'green', asta: 'red' };
/** Where a scarf sits on those who are not beans: height and width. */
const NECK = { hoot: { y: 0.66, r: 0.45 }, mumble: { y: 0.34, r: 0.47 }, grumbleton: { y: 0.57, r: 0.44 } };
const NOTICE = 3; // neighbours who say something about what is new, within as many days

export const freshWear = () => ({ on: { head: null, neck: null, body: null }, have: [], day: '', carry: null, gave: {}, fresh: null });
const same = (a, b) => !!a && !!b && a.g === b.g && a.c === b.c && a.p === b.p;
const keyOf = (w) => (w ? `${w.g}.${w.c}.${w.p}` : '');

export class Loom {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    this.view = makeLoom();
    this.view.position.set(LOOM.x, heightAt(LOOM.x, LOOM.z), LOOM.z);
    markA11y(this.view, 'item');
    host.scene.add(this.view);
    this.obs = host.map.boxObs(1e5, LOOM.z + 0.05, 0.92, 0.4);
    this.obs2 = host.map.circObs(1e5, LOOM.z + 0.25, 0.36);
    host.map.addKeepOut(LOOM.x, LOOM.z + 0.6, 2, "Ulla's loom");
    this.scarves = {};
    this.panel = null;
  }

  get W() {
    const S = this.host.save;
    if (!S.wear?.on) S.wear = freshWear();
    return S.wear;
  }
  get open() { return this.town.lives('ulla'); }
  /** Has Ulla wool today? */
  get wool() { return this.W.day !== dayKey(now()); }

  // ---------- the look ----------

  refresh() {
    const on = this.open;
    this.view.visible = on;
    this.obs.x = on ? LOOM.x : 1e5;
    this.obs2.x = on ? LOOM.x + 1.35 : 1e5;
    for (const n of this.host.npcs || []) this.dressNpc(n.id, n.model);
  }

  /** Put your clothes on your bean (a knitted hat goes instead of the one you came with). */
  dress(ch) {
    if (!ch) return;
    ch.wear?.removeFromParent();
    ch.wear = this.pieces(this.W.on);
    ch.pivot.add(ch.wear);
    ch.hatSlot.visible = !this.W.on.head;
  }
  pieces(on) { const g = new THREE.Group(); for (const s of SLOTS) if (on[s]) g.add(makeWear(on[s])); return g; }

  /** The scarf you gave them. */
  dressNpc(id, model) {
    const s = this.W.gave[id], key = s ? `${s.c}.${s.p}` : '';
    if (!model?.pivot || (model.scarfKey || '') === key) return;
    model.scarf?.removeFromParent();
    model.scarfKey = key;
    if (s) model.pivot.add(model.scarf = makeScarf(s.c, s.p, NECK[id]));
  }

  /** A villager's model for a stand-in (the market, the café, the Friends book), in their scarf. */
  npcModel(id) { const m = makeNpcModel(id); this.dressNpc(id, m); return m; }
  npcKey(id) { const s = this.W.gave[id]; return s ? `${id}:${s.c}.${s.p}` : id; }

  // ---------- at the tower ----------

  /** [B] at the tower's door (town.js place). */
  place(out, nm) {
    if (!this.open) return false;
    const n = this.host.npc('ulla');
    if (n.sleep || n.inside) { out.b = { text: t('loom.closed'), fn: () => this.host.game.audio.play('bump') }; return true; }
    out.b = { text: nm('loom.h.open'), fn: () => this.ask() };
    return true;
  }
  info() { return this.open ? t(this.wool ? 'loom.map.wool' : 'loom.map.none') : t('town.closed'); }

  /** After a chat with Ulla, or at the door: what shall it be? */
  ask() {
    const { host } = this, n = host.npc('ulla');
    host.say([{ who: 'ulla', key: this.wool ? 'loom.ask' : 'loom.noWool', choices: ['loom.c.make', 'loom.c.wear', 'loom.c.bye'], onChoice: (i) => {
      n.talking = false;
      if (i === 1) this.openPanel('wear');
      else if (i === 0 && this.wool) this.openPanel('make');
      else if (i === 0) host.say([{ who: 'ulla', key: 'loom.grows' }]);
    } }], () => { n.talking = false; });
  }

  get kinds() { const h = heartsOf(npcState(this.host.save, 'ulla')); return Object.keys(KINDS).filter((k) => KINDS[k][1] <= h); }
  /** Who a scarf can be for: you ('') or a neighbour. */
  get folk() { return ['', ...this.town.residents().filter((id) => LIKES[id])]; }
  /** What you carry enough of for a colour: an item, '' (needs none), or null. */
  dye(c) { return c === 'white' ? '' : DYES[c].find((id) => count(this.host.save, id) >= DYE_N) || null; }

  openPanel(kind) {
    const K = this.panel = { kind, i: 0, wait: 0, g: 'scarf', c: 'white', p: 'plain', to: '' };
    if (kind === 'make') K.c = Object.keys(CLOTH).find((c) => c !== 'white' && this.dye(c) !== null) || 'white';
    this.host.mode = 'loom';
    this.host.game.audio.play('select');
    this.render();
  }

  close() { this.panel = null; this.host.hud.setPanel(null); this.host.mode = 'walk'; }

  /** A picture of you (or a neighbour) in these things. */
  picture(on, to = '') {
    const { host } = this, p = host.player.p;
    if (to) return thumb(host.game.renderer, `wear:${to}:${keyOf(on.neck)}`, () => { const m = makeNpcModel(to); m.pivot.add(makeScarf(on.neck.c, on.neck.p, NECK[to])); return m.group; }, { ry: -0.3 });
    return thumb(host.game.renderer, `wear:${p.color}:${p.hat}:${SLOTS.map((s) => keyOf(on[s])).join()}`, () => {
      const ch = new Character(p.color, { hat: on.head ? 0 : p.hat, animal: p.animal });
      ch.pivot.add(this.pieces(on));
      return ch.group;
    }, { ry: -0.3 });
  }

  /** The rows of the weaving panel. */
  get rows() { return ['g', 'c', 'p', ...(this.panel.g === 'scarf' ? ['to'] : []), 'go']; }

  name(w) { return t('loom.name', { c: t(`loom.c.${w.c}`), p: w.p === 'plain' ? '' : `${t(`loom.p.${w.p}`)} `, g: t(`loom.g.${w.g}`) }); }

  render() {
    const K = this.panel, { host } = this;
    if (K.kind === 'wear') { this.renderWear(); return; }
    const piece = { g: K.g, c: K.c, p: K.p }, dye = this.dye(K.c), S = host.save, rows = this.rows;
    const val = {
      g: () => esc(cap(t(`loom.g.${K.g}`))),
      c: () => `<span style="display:inline-block;width:1em;height:1em;border-radius:50%;vertical-align:-.12em;border:2px solid rgba(43,35,64,.35);background:#${CLOTH[K.c][0].toString(16).padStart(6, '0')}"></span> ${esc(cap(t(`loom.c.${K.c}`)))}`,
      p: () => esc(cap(t(`loom.p.${K.p}`))),
      to: () => esc(K.to ? this.town.name(K.to) : t('loom.me')),
    };
    const html = rows.map((r, i) => (r === 'go'
      ? `<div class="isl-row ${K.i === i ? 'on' : ''}" style="grid-template-columns:1fr;justify-items:center;${dye === null ? 'opacity:.5' : ''}"><b>${esc(t('loom.go'))}</b></div>`
      : `<div class="isl-row ${K.i === i ? 'on' : ''}" style="grid-template-columns:5em 1fr"><small>${esc(t(`loom.r.${r}`))}</small><div style="display:flex;justify-content:space-between"><span>◀</span><span>${val[r]()}</span><span>▶</span></div></div>`)).join('');
    const need = K.c === 'white' ? esc(t('loom.need.none')) : dye ? `${icon(dye)} ${esc(t('loom.need.ok', { n: DYE_N, item: itemName(dye) }))}` : DYES[K.c].map((id) => `${icon(id)} ${esc(itemName(id))} ${Math.min(DYE_N, count(S, id))}/${DYE_N}`).join(` ${esc(t('isl.or').trim())} `);
    const on = { ...this.W.on, [KINDS[K.g][0]]: piece };
    host.hud.setPanel(`<h2>${esc(t('loom.title'))}</h2><div style="display:grid;grid-template-columns:clamp(150px,20vw,260px) 1fr;gap:18px;align-items:center">
      <img src="${this.picture(on, K.to)}" alt="" style="width:100%"><div><div class="isl-rows">${html}</div>
      <div class="isl-foot loom-need" style="opacity:1;margin-top:10px;display:flex;flex-wrap:wrap;gap:4px 8px;justify-content:center;align-items:center">${need}</div>
      <div class="isl-foot" style="opacity:1;min-height:2.6em">${esc(K.to ? t(`loom.hint.${K.to}`) : '')}</div></div></div>
      <div class="isl-foot">${esc(tFor(host.player?.p, 'loom.keys'))}</div>`);
  }

  renderWear() {
    const K = this.panel, W = this.W, { host } = this;
    const rows = [...W.have.map((w) => [same(W.on[KINDS[w.g][0]], w) ? '✔' : '·', cap(this.name(w))]), ['✕', t('loom.bare')]].map(([a, b], i) => `<div class="isl-row ${K.i === i ? 'on' : ''}" style="grid-template-columns:1.2em 1fr"><span>${a}</span><div>${esc(b)}</div></div>`);
    const from = Math.max(0, Math.min(K.i - 3, rows.length - 7));
    host.hud.setPanel(`<h2>${esc(t('loom.wear'))}</h2><div style="display:grid;grid-template-columns:clamp(150px,20vw,260px) 1fr;gap:18px;align-items:center">
      <img src="${this.picture(W.on)}" alt="" style="width:100%"><div class="isl-rows">${rows.slice(from, from + 7).join('')}</div></div>
      <div class="isl-foot">${esc(tFor(host.player?.p, 'loom.wearKeys'))}</div>`);
  }

  updatePanel(inp, dt) {
    const K = this.panel, { host } = this, n = K.kind === 'wear' ? this.W.have.length + 1 : this.rows.length;
    K.wait += dt;
    if (inp.stepY) { K.i = (K.i - inp.stepY + n) % n; host.game.audio.play('select'); this.render(); }
    if (K.wait < 0.25) return;
    if (inp.bPressed) { this.close(); return; }
    if (K.kind === 'wear') { if (inp.aPressed) this.toggle(this.W.have[K.i]); return; }
    const row = this.rows[K.i];
    if (inp.aPressed && row === 'go') { if (this.dye(K.c) === null) host.game.audio.play('bump'); else this.weave(); return; }
    const d = inp.stepX || (inp.aPressed ? 1 : 0);
    if (!d || row === 'go') return;
    const list = { g: this.kinds, c: Object.keys(CLOTH), p: PATTERNS, to: this.folk }[row];
    K[row] = list[(list.indexOf(K[row]) + d + list.length) % list.length];
    if (K.g !== 'scarf') K.to = '';
    host.game.audio.play('beep');
    this.render();
  }

  /** Put it on, or take it off (nothing: take everything off). */
  toggle(w) {
    const on = this.W.on;
    if (!w) for (const s of SLOTS) on[s] = null;
    else { const s = KINDS[w.g][0]; on[s] = same(on[s], w) ? null : w; }
    this.dress(this.host.player.ch);
    this.host.game.audio.play('beep');
    this.host.markDirty();
    this.render();
  }

  weave() {
    const K = this.panel, { host } = this, W = this.W, dye = this.dye(K.c), w = { g: K.g, c: K.c, p: K.p }, to = K.to, n = host.npc('ulla');
    if (dye) take(host.save, dye, DYE_N);
    W.day = dayKey(now());
    this.close();
    host.mode = 'festival';
    host.hud.setPrompt('');
    for (let i = 0; i < 5; i++) host.later(0.1 + i * 0.22, () => { host.game.audio.tone?.(i % 2 ? 300 : 240, 0.07, { type: 'triangle', vol: 0.12 }); n.hop = 0.3; });
    host.later(1.4, () => {
      host.mode = 'walk';
      host.game.audio.play('fanfare');
      const P = host.player;
      if (to) W.carry = { to, c: w.c, p: w.p };
      else {
        if (!W.have.some((h) => same(h, w))) W.have.push(w);
        W.on[KINDS[w.g][0]] = w;
        W.fresh = { i: dayIndex(), c: w.c, g: w.g, told: [] };
        this.dress(P.ch);
      }
      host.confetti.burst(new THREE.Vector3(P.x, 2.2, P.z), 0, { count: 40, speed: 5, up: 4, life: 1.3, gravity: -7, colors: PARTY });
      host.addPts('ulla', 4);
      host.markDirty();
      host.say([{ who: 'ulla', key: to ? 'loom.done.to' : 'loom.done', vars: to ? { name: this.town.name(to) } : { item: this.name(w), Item: cap(this.name(w)) }, fx: () => { n.hop = 1; } }]);
    });
  }

  // ---------- with the neighbours ----------

  hasNews(id) { return !!id && this.W.carry?.to === id; }

  /** You have a scarf for them. */
  talk(n, done) {
    const W = this.W, c = W.carry, { host } = this;
    if (c?.to !== n.id) return false;
    const right = LIKES[n.id] === c.c, first = !W.gave[n.id];
    W.carry = null;
    W.gave[n.id] = { c: c.c, p: c.p };
    host.addPts(n.id, right ? 16 : first ? 7 : 3);
    host.markDirty();
    host.say([{ who: n.id, key: 'loom.give', fx: () => { this.dressNpc(n.id, n.model); host.game.audio.play('star'); } },
      { who: n.id, key: right ? `loom.right.${n.id}` : `loom.warm.${1 + dayIndex() % 2}`, fx: () => { if (right) host.celebrate(n); else n.hop = 0.6; } }], done);
    return true;
  }

  /** What they say about something new you are wearing (talk.js): a line, or null. */
  notice(n) {
    const W = this.W, f = W.fresh, w = f && W.on[KINDS[f.g]?.[0]];
    if (!f || !w || w.c !== f.c || dayIndex() - f.i >= NOTICE || f.told.length >= NOTICE || f.told.includes(n.id) || n.id === 'ulla') return null;
    f.told.push(n.id);
    this.host.markDirty();
    return { who: n.id, key: LIKES[n.id] === f.c ? 'loom.see.mine' : `loom.see.${1 + (f.i + f.told.length) % 4}`, vars: { item: t(`loom.g.${f.g}`), Item: cap(t(`loom.g.${f.g}`)), color: t(`loom.c.${f.c}`) } };
  }

  // ---------- the island's hooks ----------

  tasks() { const c = this.W.carry; return c ? [`🧣 ${t('loom.task', { name: this.town.name(c.to) })}`] : []; }
}
