import * as THREE from 'three';
import { t, tFor, cap } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { glyphMaterial } from '../core/edu.js';
import { now, hourOf } from './save.js';
import { dayIndex, dayRand, dayKey } from './calendar.js';
import { PLACES } from './map.js';
import { STARTERS, NEWCOMERS } from './residents.js';
import { PARTY } from './common.js';
import { LESSON_KEYS } from './texts/school.js';

// The school: open again once Asta the teacher lives there (how she comes: camp.js). One lesson a day, and it is not Asta who
// holds it: she has something she wants the class to hear about, and you work out which neighbour knows about it. They come and
// tell, the others sit on the grass and listen, and then they ask you about it. Everything they tell is true.
// Nobody laughs at a wrong answer: you think again. What you have heard is in the class book, with a star if you had it
// at the first try; when every lesson has been held, those without a star come back.
// Save: S.school = { t: { di, key } (what Asta wants to hear about today), out: [ids] (asked already), day (the last lesson),
// seen: { key: 1 | 2 } (held; 2: a star) }.

/** Who knows about what, and its picture for the blackboard. */
export const LESSONS = {
  carrot: ['hazel', '🥕'], bees: ['hazel', '🐝'], dough: ['rosa', '🍞'], price: ['rosa', '💰'], blink: ['bram', '💡'], north: ['bram', '⭐'],
  salt: ['grumbleton', '🌊'], float: ['grumbleton', '⛵'], moon: ['pip', '🌙'], silence: ['pip', '🚀'], ears: ['hoot', '🦉'], fossil: ['hoot', '🐚'],
  heart: ['coach', '❤️'], rest: ['coach', '💤'], mushroom: ['mumble', '🍄'], worm: ['mumble', '🪱'], wool: ['ulla', '🧶'], cloth: ['ulla', '🧵'],
};
const S0 = PLACES.find((p) => p.id === 'school');
const at = (dx, dz) => ({ x: S0.x + dx, z: S0.z + dz });
/** Where everybody is in a lesson: the blackboard stands at (2.1, 3.0) from the middle of the house. */
const BOARD_L = at(0.7, 3.7), BOARD_R = at(3.5, 3.6), YOU = at(2.1, 5.9);
const GRASS = [at(0.7, 6.1), at(3.6, 6.1), at(-0.5, 5.2), at(4.9, 5.3)];

export const freshSchool = () => ({ t: null, out: [], day: '', seen: {} });

export class School {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    const U = host.map.school.userData;
    this.bell = U.bell;
    this.letters = U.letters;
    this.slate = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), glyphMaterial('⭐', { stroke: '#2f5d50' }));
    this.slate.position.set(0, 0, 0.08);
    U.board.add(this.slate);
    this.ringing = 0;
    this.scene = null;
    this.page = null;
  }

  get D() {
    const S = this.host.save;
    if (!S.school?.seen) S.school = freshSchool();
    return S.school;
  }
  get open() { return this.town.lives('asta'); }
  get done() { return this.D.day === dayKey(now()); }
  get total() { return LESSON_KEYS.length; }
  /** How many of the lessons have been held. */
  get n() { return LESSON_KEYS.filter((k) => this.D.seen[k]).length; }

  // ---------- the look ----------

  refresh() {
    const D = this.D, show = this.open && (this.scene?.key || (this.done && D.t?.key));
    this.slate.visible = !!show;
    this.letters.visible = !show;
    if (show) this.slate.material = glyphMaterial(LESSONS[show][1], { stroke: '#2f5d50' });
  }

  /** Ring the bell: it swings, and you hear it if you are near. */
  ring(s = 3) {
    const { host } = this, P = host.player;
    this.ringing = s;
    if (!P || Math.hypot(P.x - S0.x, P.z - S0.z) > 30) return;
    for (let i = 0; i < 4; i++) host.later(i * 0.45, () => host.game.audio.tone?.(i % 2 ? 660 : 880, 0.5, { type: 'sine', vol: 0.12 }));
  }

  // ---------- at the school ----------

  /** [B] at the door (town.js place). */
  place(out, nm) {
    if (!this.open) return false;
    const n = this.host.npc('asta');
    if (n.sleep || n.inside) out.b = { text: t('school.closed'), fn: () => this.host.game.audio.play('bump') };
    else out.b = { text: nm('school.h'), fn: () => this.ask() };
    return true;
  }
  info() { return this.open ? t(this.done ? 'school.map.off' : 'school.map.on') : t('town.closed'); }

  /** What Asta wants to hear about today: something new, then what has no star yet, then anything. */
  today() {
    const D = this.D, di = dayIndex();
    if (D.t?.di === di && LESSONS[D.t.key]) return D.t.key;
    const all = LESSON_KEYS.filter((k) => this.town.lives(LESSONS[k][0]));
    const pool = [all.filter((k) => !D.seen[k]), all.filter((k) => D.seen[k] === 1), all].find((p) => p.length);
    const key = pool.map((k) => [dayRand(`school:${di}:${k}`), k]).sort((a, b) => a[0] - b[0])[0][1];
    D.t = { di, key };
    D.out = [];
    this.host.markDirty();
    return key;
  }

  /** Neighbours who can come: awake, and not in the middle of something. */
  awake() { return [...STARTERS, ...NEWCOMERS].filter((id) => { const n = id !== 'asta' && this.town.lives(id) && this.host.npc(id); return n && !n.sleep && !n.inside && !n.busy; }); }

  /** The one who knows, and two who do not, in the day's order (without those you have asked). */
  candidates(key) {
    const who = LESSONS[key][0], free = this.awake(), di = dayIndex(), rnd = (id, s) => dayRand(`school:${s}:${di}:${id}`);
    if (!free.includes(who)) return [];
    const others = free.filter((id) => id !== who).sort((a, b) => rnd(a, 'o') - rnd(b, 'o')).slice(0, 2);
    return [who, ...others].filter((id) => !this.D.out.includes(id)).sort((a, b) => rnd(a, 's') - rnd(b, 's'));
  }

  /** At the door, or after a chat with Asta: who shall hold today's lesson? */
  ask(again = false) {
    const { host } = this, n = host.npc('asta'), key = this.today(), ids = this.done ? [] : this.candidates(key), free = () => { n.talking = false; };
    const line = this.done ? 'school.done' : !ids.length ? 'school.none' : again ? 'school.try' : this.n >= LESSON_KEYS.length ? 'school.all' : 'school.ask';
    host.say([{ who: 'asta', key: line, vars: { topic: t(`les.${key}.topic`) }, choices: [...ids.map((id) => `isl.npc.${id}`), 'school.c.book', 'school.c.bye'], onChoice: (i) => {
      const id = ids[i];
      if (!id) { free(); if (i === ids.length) this.openBook(); return; }
      if (id === LESSONS[key][0]) { this.hold(key); return; }
      this.D.out.push(id);
      host.markDirty();
      host.say([{ who: id, key: `school.wrong.${1 + this.D.out.length % 2}` }], () => this.ask(true));
    } }], free);
  }

  // ---------- a lesson ----------

  hold(key) {
    const { host, town } = this, who = LESSONS[key][0], P = host.player, di = dayIndex();
    const pupils = this.awake().filter((id) => id !== who).sort((a, b) => dayRand(`seat:${di}:${a}`) - dayRand(`seat:${di}:${b}`)).slice(0, GRASS.length);
    host.mode = 'festival';
    host.hud.setPrompt('');
    this.ring();
    host.story.fadeTo(1, 0.6, t('school.fade'), () => {
      this.scene = { key, who, pupils, left: [0, 1, 2].sort((a, b) => dayRand(`ans:${di}:${key}:${a}`) - dayRand(`ans:${di}:${key}:${b}`)), tries: 0, cast: ['asta', who, ...pupils].map((id) => host.npc(id)) };
      town.hold(host.npc('asta'), BOARD_L.x, BOARD_L.z, 0.5, 1);
      town.hold(host.npc(who), BOARD_R.x, BOARD_R.z, -0.5, 1);
      pupils.forEach((id, i) => town.hold(host.npc(id), GRASS[i].x, GRASS[i].z, S0.x + 2.1 - GRASS[i].x, -3));
      P.x = YOU.x; P.z = YOU.z; P.fx = 0; P.fz = -1; P.ch.face(0, -1);
      host.camView = { pos: new THREE.Vector3(S0.x + 3.0, 9.2, S0.z + 12.4), look: new THREE.Vector3(S0.x + 2.1, 0.6, S0.z + 4.9) };
      this.refresh();
      host.story.fadeTo(0, 0.6, '', () => this.tell());
    });
  }

  tell() {
    const A = this.scene, { host } = this, L = (who, key, vars) => ({ who, key, vars, fx: () => { host.npc(who).hop = 0.7; } }), name = this.town.name(A.who);
    host.mode = 'walk';
    const heard = A.pupils[0] && `school.pup.${A.pupils[0]}`;
    host.say([L('asta', 'school.start', { who: name, topic: t(`les.${A.key}.topic`) }), L(A.who, `les.${A.key}.t1`), L(A.who, `les.${A.key}.t2`), ...(heard ? [L(A.pupils[0], heard)] : []), this.question()]);
  }

  question() {
    const A = this.scene, { host } = this;
    return { who: A.who, key: `les.${A.key}.q`, choices: A.left.map((i) => `les.${A.key}.a${i}`), onChoice: (i) => {
      const a = A.left[i];
      A.tries++;
      if (a === 0) { this.right(); return; }
      A.left.splice(i, 1);
      host.say([{ who: 'asta', key: 'school.no' }, this.question()]);
    } };
  }

  right() {
    const A = this.scene, D = this.D, { host } = this, star = A.tries === 1;
    D.seen[A.key] = Math.max(D.seen[A.key] || 0, star ? 2 : 1);
    D.day = dayKey(now());
    host.addPts(A.who, star ? 10 : 6);
    host.addPts('asta', 4);
    host.markDirty();
    host.game.audio.play(star ? 'fanfare' : 'star');
    if (star) host.confetti.burst(new THREE.Vector3(YOU.x, 2.4, YOU.z), 0, { count: 40, speed: 5, up: 4, life: 1.3, gravity: -7, colors: PARTY });
    for (const id of A.pupils) host.npc(id).hop = 1;
    host.say([{ who: A.who, key: `les.${A.key}.yes` }, { who: 'asta', key: 'school.end', vars: { who: this.town.name(A.who) } }], () => this.end());
  }

  /** The class goes home (also when you leave the island in the middle of it: dispose). */
  end() {
    if (!this.scene) return;
    this.town.letGo(this.scene.cast);
    this.scene = null;
    this.host.camView = null;
    this.host.mode = 'walk';
    this.refresh();
  }

  // ---------- the class book ----------

  get pages() { return LESSON_KEYS.filter((k) => this.D.seen[k]); }

  openBook() {
    this.page = { i: Math.max(0, this.pages.indexOf(this.D.t?.key)), wait: 0 };
    this.host.mode = 'school';
    this.host.game.audio.play('select');
    this.renderBook();
  }

  renderBook() {
    const { host } = this, L = this.pages, k = L[this.page.i], D = this.D;
    const body = k ? `<div style="display:grid;grid-template-columns:5em 1fr;gap:16px;align-items:center;min-height:7.5em"><div style="font-size:3.4em;text-align:center">${LESSONS[k][1]}</div><div>
      <b>${esc(cap(t(`les.${k}.topic`)))}${D.seen[k] === 2 ? ' ★' : ''}</b><p style="margin:.5em 0">${esc(t(`les.${k}.book`))}</p><small>${esc(t('school.by', { who: this.town.name(LESSONS[k][0]) }))}</small></div></div>
      <div style="text-align:center;letter-spacing:.3em">${L.map((_, i) => (i === this.page.i ? '●' : '○')).join('')}</div>` : `<p>${esc(t('school.book.none'))}</p>`;
    host.hud.setPanel(`<h2>${esc(t('school.book'))}</h2>${body}<div class="isl-foot" style="opacity:1">${esc(t('school.book.n', { n: L.length, m: LESSON_KEYS.length }))}</div><div class="isl-foot">${esc(tFor(host.player?.p, 'school.book.hint'))}</div>`);
  }

  updatePanel(inp, dt) {
    const B = this.page, n = this.pages.length, { host } = this;
    B.wait += dt;
    const d = inp.stepX || -inp.stepY || 0;
    if (d && n > 1) { B.i = (B.i + d + n) % n; host.game.audio.play('select'); this.renderBook(); }
    if (B.wait > 0.25 && (inp.aPressed || inp.bPressed)) { this.page = null; host.hud.setPanel(null); host.mode = 'walk'; }
  }

  // ---------- the island's hooks ----------

  todayNews() {
    if (!this.open || this.done) return [];
    return [{ kind: 'rumor', pri: 3, icon: '🔔', keys: [1, 2, 3].map((i) => `school.td.${i}`), x: S0.door.x, z: S0.door.z + 1 }];
  }

  /** Once Asta has told you what today's lesson is about. */
  tasks() { const D = this.D; return this.open && !this.done && D.t?.di === dayIndex() ? [`🔔 ${t('school.task', { topic: t(`les.${D.t.key}.topic`) })}`] : []; }

  tick() {
    const di = dayIndex(), h = hourOf();
    if (this.di !== undefined && this.di !== di) this.refresh();
    this.di = di;
    if (this.open && h >= 8 && h < 8.1 && this.rung !== di) { this.rung = di; this.ring(); }
  }

  update(dt) {
    if (this.ringing <= 0 && !this.bell.rotation.z) return;
    this.ringing = Math.max(0, this.ringing - dt);
    this.bell.rotation.z = this.ringing ? Math.sin(this.ringing * 9) * 0.6 * Math.min(1, this.ringing) : 0;
  }

  dispose() { if (this.scene) this.end(); }
}
