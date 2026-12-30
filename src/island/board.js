import { t, tFor } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { say as speak } from '../core/voice.js';
import { markA11y } from '../core/outline.js';
import { take } from './save.js';
import { ITEMS } from './items.js';
import { FISH } from './sea.js';
import { dayIndex, dayKey, dayRand, weekIndex } from './calendar.js';
import { heightAt } from './map.js';
import { itemName } from './common.js';
import { makeLostThing } from './models/play.js';
import { makeDriftHeap } from './models/town.js';

// The notice board on the square. Every day it has three small jobs for the people who live here (four when the community
// house has its hall), and one big one that runs until it is done, a new one each week. You take the jobs you want;
// one you have taken stays yours until it is done, the others make way for new ones the next day.
// The kinds (never two of a kind on one day): carry something from one neighbour to another, bring what somebody
// needs, find what somebody has lost, clear a place, and make peace between two who disagree (you hear both sides, then
// say what they should do: only one answer gives them both what they told you).
// The letters from people who want to move here hang on the board too (camp.js).
// Save: S.town.board { day, jobs: [{ k, a, b, v, st (0 offered, 1 yours, 2 done), ... }], done, week: { w, cat, need, got, done }, weeks }.

const A_DAY = 3;
const DELIVER = 5; // things to carry (board.item.<n>)
const PEACE = 4; // disagreements (board.peace.<n>.*)
/** The right answer to each disagreement (their two hints say so). */
export const PEACE_RIGHT = [1, 0, 2, 1];
const BRING = [['wood', 4], ['radish', 3], ['carrot', 2], ['fish', 1], ['fish', 2], ['stone', 3], ['egg', 1], ['wildBerry', 2]];
const THINGS = ['hat', 'cat', 'hen', 'goggles', 'float', 'book', 'ball'];
export const FIND_SPOTS = [[29.6, 20.4], [16.4, -22.6], [-9.6, -22.6], [2.4, 27.4], [42.6, 12.4], [21.8, 37.0], [-4.4, 8.4]];
export const CLEAR = { beach: [[13.6, 39.8], [18.8, 41.0], [25.0, 40.4]], meadow: [[43.4, -12.6], [45.6, -9.8], [49.6, -12.8]], river: [[-16.2, -22.4], [-13.2, -16.9], [-19.0, -16.4]] };
const CLEARS = Object.keys(CLEAR);
const WEEK = [['wood', 14], ['crop', 12], ['fish', 5], ['stone', 10]];
const KINDS = ['deliver', 'bring', 'find', 'clear', 'peace'];
const KIND_ICON = { deliver: '📦', bring: '🧺', find: '🔍', clear: '🧹', peace: '🕊️' };
const COINS = { deliver: 20, find: 25, clear: 25, peace: 30 };
const CUP = 4; // big jobs done before the town cup

/** Is this item what a job wants: a kind of thing ('fish', 'crop') or one item? */
const fits = (want, id) => (want === 'fish' ? !!FISH[id] : want === 'crop' ? ITEMS[id]?.kind === 'crop' : id === want);
const wantName = (want) => (want === 'fish' || want === 'crop' ? t(`board.any.${want}`) : itemName(want));

const pick = (list, key) => list[Math.floor(dayRand(key) * list.length)];

/** The jobs for a day: n of them, none like those you still have. Pure: the save, who lives here, and the date. */
export function jobsFor(S, di, n, people, keep = []) {
  const out = [], used = new Set(keep.map((j) => j.k)), busy = new Set(keep.flatMap((j) => [j.a, j.b]));
  const order = KINDS.map((k) => [dayRand(`job:${di}:${k}`), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const person = (key, not) => { const free = people.filter((p) => p !== not && !busy.has(p)); const p = pick(free.length ? free : people.filter((x) => x !== not), `${key}:${di}`); busy.add(p); return p; };
  for (const k of order) {
    if (out.length >= n) break;
    if (used.has(k)) continue;
    const j = { k, st: 0, id: `${di}:${k}` };
    if (k !== 'clear') j.a = person(`${k}:a`);
    if (k === 'deliver' || k === 'peace') j.b = person(`${k}:b`, j.a);
    if (k === 'deliver') j.v = Math.floor(dayRand(`what:${di}`) * DELIVER);
    if (k === 'peace') j.v = Math.floor(dayRand(`peace:${di}`) * PEACE);
    if (k === 'find') { j.v = pick(THINGS, `thing:${di}`); j.at = Math.floor(dayRand(`where:${di}`) * FIND_SPOTS.length); }
    if (k === 'clear') { j.v = pick(CLEARS, `clear:${di}`); j.left = [0, 1, 2]; }
    if (k === 'bring') {
      const list = BRING.filter(([it]) => (it === 'stone' ? S.unlocks.rockBuster : it === 'egg' ? S.unlocks.barn : it === 'fish' ? S.sea?.rod : true));
      const [it, m] = pick(list, `bring:${di}`);
      j.v = it; j.n = m;
    }
    out.push(j);
  }
  return out;
}

export class Board {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    this.views = []; // the lost thing and the heaps out there: { g, job, i }
  }

  get B() { return this.town.T.board; }
  get mine() { return this.B.jobs.filter((j) => j.st === 1); }
  get at() { return this.host.seasons.calBoard; }

  newDay(at) {
    if (!this.town.open) return;
    const B = this.B, day = dayKey(at), w = weekIndex(at);
    if (!B.week || (B.week.done && B.week.w !== w)) {
      const list = WEEK.filter(([c]) => c !== 'stone' || this.host.save.unlocks.rockBuster).filter(([c]) => c !== B.week?.cat);
      const [cat, need] = pick(list, `week:${w}`);
      B.week = { w, cat, need, got: 0, done: false };
    }
    if (B.day === day) return;
    B.day = day;
    const keep = this.mine;
    B.jobs = [...keep, ...jobsFor(this.host.save, dayIndex(at), Math.max(0, A_DAY + (this.town.house.has('hall') ? 1 : 0) - keep.length), this.town.residents(), keep)];
    this.host.markDirty();
  }

  // ---------- what lies about ----------

  refresh() {
    const { scene } = this.host;
    for (const v of this.views) v.g.removeFromParent();
    this.views = [];
    const add = (g, x, z, job, i) => { g.position.set(x, heightAt(x, z), z); markA11y(g, 'item'); scene.add(g); this.views.push({ g, x, z, job, i }); };
    for (const j of this.mine) {
      if (j.k === 'find' && !j.got) add(makeLostThing(j.v), ...FIND_SPOTS[j.at], j, 0);
      if (j.k === 'clear') for (const i of j.left) add(makeDriftHeap(i), ...CLEAR[j.v][i], j, i);
    }
  }

  first(P, out, nm) {
    if (this.town.open && Math.hypot(P.x - this.at.x, P.z - this.at.z) < 1.9) { out.b = { text: nm(this.town.camp.letters.length ? 'board.h.letter' : 'board.h.open'), fn: () => this.open() }; return true; }
    for (const v of this.views) {
      if (Math.hypot(P.x - v.x, P.z - v.z) > 1.4) continue;
      const j = v.job;
      out.b = j.k === 'find' ? { text: nm('board.h.pick', { item: t(`board.thing.${j.v}`) }), fn: () => this.pickUp(j) } : { text: nm('board.h.clear'), fn: () => this.clear(j, v) };
      return true;
    }
    return false;
  }

  pickUp(j) {
    const { host } = this;
    j.got = true;
    host.game.audio.play('star');
    host.game.ui.toast(t('board.t.found', { item: t(`board.thing.${j.v}`), name: this.town.name(j.a) }), 2800);
    host.markDirty();
    this.refresh();
  }

  clear(j, v) {
    const { host } = this;
    j.left = j.left.filter((i) => i !== v.i);
    host.puffs.burst(v.g.position.clone().setY(v.g.position.y + 0.5), 0xe2c49a, { count: 14, speed: 3, size: 0.35 });
    host.game.audio.play('land');
    host.swingTool();
    if (v.i % 2 === 0) host.giveItems([['wood', 1]]);
    if (!j.left.length) this.finish(j);
    this.refresh();
    host.markDirty();
  }

  finish(j) {
    const { host } = this, B = this.B;
    const coins = COINS[j.k] ?? 15 + j.n * Math.round((ITEMS[j.v]?.sell || 15) * 1.6);
    j.st = 2;
    B.done++;
    for (const id of [j.a, j.b]) if (id) host.addPts(id, 5);
    host.game.ui.toast(t('board.t.done'), 2200);
    host.later(0.9, () => host.grant({ coins }));
    host.markDirty();
    this.refresh();
  }

  // ---------- talking ----------

  /** What you carry of something: how many. */
  carry(want) { return this.host.save.inv.reduce((n, i) => n + (fits(want, i.id) ? i.n : 0), 0); }
  /** Hand over n of it, the cheapest first. */
  pay(want, n) {
    const S = this.host.save;
    while (n > 0) {
      const it = S.inv.filter((i) => fits(want, i.id)).sort((a, b) => (ITEMS[a.id].sell || 0) - (ITEMS[b.id].sell || 0))[0];
      if (!it) return;
      const k = Math.min(n, it.n);
      take(S, it.id, k);
      n -= k;
    }
  }

  /** The job this villager has something to say about now, or null. */
  jobAt(id) {
    return this.mine.find((j) => (j.k === 'deliver' ? (j.got ? j.b : j.a) === id
      : j.k === 'bring' ? j.a === id && this.carry(j.v) >= j.n
        : j.k === 'find' ? j.a === id && j.got
          : j.k === 'peace' ? (j.a === id || j.b === id) && (this.bothHeard(j) || !j.heard?.includes(id)) : false)) || null;
  }
  bothHeard(j) { return (j.heard?.length || 0) >= 2; }
  hasNews(id) { return !!this.jobAt(id); }

  talk(n, done) {
    const j = this.jobAt(n.id), { host, town } = this;
    if (!j) return false;
    const L = (key, vars, extra = {}) => ({ who: n.id, key: `board.${key}`, vars, ...extra });
    const hop = { fx: () => { n.hop = 1; } };
    if (j.k === 'deliver' && !j.got) host.say([L('deliver.give', { item: t(`board.item.${j.v}`), to: town.name(j.b) })], () => { j.got = true; host.game.audio.play('star'); host.markDirty(); done(); });
    else if (j.k === 'deliver') host.say([L('deliver.thanks', { item: t(`board.item.${j.v}`), from: town.name(j.a) }, hop)], () => { this.finish(j); done(); });
    else if (j.k === 'find') host.say([L('find.thanks', { item: t(`board.thing.${j.v}`) }, hop)], () => { this.finish(j); done(); });
    else if (j.k === 'bring') {
      host.say([L('bring.ask', { list: `${j.n} ${wantName(j.v)}` }, { choices: ['isl.yes', 'isl.no'], onChoice: (i) => {
        if (i !== 0) { done(); return; }
        this.pay(j.v, j.n);
        host.say([L('bring.thanks', null, hop)], () => { this.finish(j); done(); });
      } })]);
    } else this.peace(j, n, done, L);
    return true;
  }

  /** Two who disagree: first both sides, then your word. */
  peace(j, n, done, L) {
    const { host, town } = this, side = j.a === n.id ? 'a' : 'b', names = { a: town.name(j.a), b: town.name(j.b) };
    const key = `peace.${j.v}`;
    if (!this.bothHeard(j)) {
      j.heard = [...(j.heard || []), n.id];
      host.say([L(`${key}.${side}`, names)], () => { host.markDirty(); if (this.bothHeard(j)) host.game.ui.toast(t('board.t.both'), 3000); done(); });
      return;
    }
    host.say([L(`${key}.ask`, names, { choices: [0, 1, 2].map((i) => ({ text: t(`board.${key}.o${i}`, names) })), onChoice: (i) => {
      if (i !== PEACE_RIGHT[j.v]) { host.game.audio.play('bump'); host.say([L(`${key}.no${i}`, names)], done); return; }
      host.say([L(`${key}.yes`, names, { fx: () => { n.hop = 1; host.npc(side === 'a' ? j.b : j.a).hop = 1; } })], () => { this.finish(j); done(); });
    } })]);
  }

  // ---------- the panel ----------

  /** One line for a job. */
  text(j) {
    const N = (id) => this.town.name(id);
    if (j.k === 'deliver') return t('board.deliver', { item: t(`board.item.${j.v}`), a: N(j.a), b: N(j.b) });
    if (j.k === 'bring') return t('board.bring', { a: N(j.a), list: `${j.n} ${wantName(j.v)}` });
    if (j.k === 'find') return t('board.find', { a: N(j.a), item: t(`board.thing.${j.v}`) });
    if (j.k === 'clear') return t(`board.clear.${j.v}`);
    return t(`board.peace.${j.v}`, { a: N(j.a), b: N(j.b) });
  }

  /** What to do next about a job you have taken (the task list). */
  nextStep(j) {
    const N = (id) => this.town.name(id);
    if (j.k === 'deliver') return t(j.got ? 'board.do.bringTo' : 'board.do.fetch', { item: t(`board.item.${j.v}`), name: N(j.got ? j.b : j.a) });
    if (j.k === 'bring') return t('board.do.bring', { list: `${wantName(j.v)} ${Math.min(j.n, this.carry(j.v))}/${j.n}`, name: N(j.a) });
    if (j.k === 'find') return t(j.got ? 'board.do.bringTo' : 'board.do.find', { item: t(`board.thing.${j.v}`), name: N(j.a) });
    if (j.k === 'clear') return `${t(`board.clear.${j.v}`)} (${3 - j.left.length}/3)`;
    return t(this.bothHeard(j) ? 'board.do.peace' : 'board.do.hear', { a: N(j.a), b: N(j.b) });
  }

  rows() {
    const out = [], camp = this.town.camp, W = this.B.week;
    for (const id of camp.letters) out.push({ icon: '✉️', text: t('board.letter', { name: this.town.name(id) }), sub: t(`camp.${id}.letter`), tag: t('board.invite'), fn: () => this.invite(id) });
    for (const j of this.B.jobs) out.push({ icon: KIND_ICON[j.k], text: this.text(j), sub: j.st === 1 ? this.nextStep(j) : '', tag: t(`board.st.${j.st}`), done: j.st === 2, fn: j.st ? null : () => this.accept(j) });
    if (W) out.push({ icon: '🏘️', text: t(`board.week.${W.cat}`), sub: `${Math.min(W.got, W.need)}/${W.need} ${wantName(W.cat)}`, tag: W.done ? t('board.st.2') : this.carry(W.cat) ? t('board.give') : t('board.week'), done: W.done, fn: W.done ? null : () => this.giveWeek() });
    return out;
  }

  open() {
    this.i = 0;
    this.wait = 0;
    this.host.mode = 'jobs';
    this.host.game.audio.play('select');
    this.render(true);
  }

  close() { this.host.hud.setPanel(null); this.host.mode = 'walk'; }

  render(read = false) {
    const rows = this.rows(), host = this.host;
    this.i = Math.max(0, Math.min(this.i, rows.length - 1));
    const html = rows.map((r, i) => `<div class="isl-row ${i === this.i ? 'on' : ''}" style="grid-template-columns:auto 1fr auto;${r.done ? 'opacity:.55' : ''}"><span style="font-size:1.5em">${r.icon}</span>
      <div>${esc(r.text)}${r.sub ? `<br><small>${esc(r.sub)}</small>` : ''}</div><div class="p">${esc(r.tag)}</div></div>`).join('');
    host.hud.setPanel(`<h2>${esc(t('board.title'))}</h2><div class="isl-rows">${html}</div><div class="isl-foot">${esc(tFor(host.player?.p, 'board.hint'))}</div>`);
    if (read && rows[this.i]) speak([rows[this.i].text, rows[this.i].sub].filter(Boolean).join('. '), 'narrator');
  }

  updatePanel(inp, dt) {
    this.wait += dt;
    if (inp.stepY) { this.i -= inp.stepY; this.host.game.audio.play('select'); this.render(true); }
    if (this.wait < 0.25) return;
    if (inp.bPressed) { this.close(); return; }
    if (inp.aPressed) { const r = this.rows()[this.i]; if (r?.fn) r.fn(); else this.host.game.audio.play('bump'); }
  }

  accept(j) {
    j.st = 1;
    this.host.game.audio.play('beep');
    this.host.markDirty();
    this.refresh();
    this.render();
  }

  invite(id) {
    const { host, town } = this;
    if (town.upkeep.is('pier')) { host.game.audio.play('bump'); host.game.ui.toast(t('up.pier.block'), 3200); return; }
    this.close();
    town.camp.invite(id);
  }

  giveWeek() {
    const { host } = this, B = this.B, W = B.week, k = Math.min(W.need - W.got, this.carry(W.cat));
    if (!k) { host.game.audio.play('bump'); return; }
    this.pay(W.cat, k);
    W.got += k;
    host.game.audio.play('land');
    host.markDirty();
    if (W.got >= W.need) {
      W.done = true;
      B.weeks++;
      this.close();
      for (const id of this.town.residents()) host.addPts(id, 3);
      host.game.ui.toast(t(`board.week.${W.cat}.done`), 3600);
      host.game.audio.play('fanfare');
      host.later(1.4, () => host.grant({ coins: 120, ...(B.weeks === CUP ? { deco: 'townCup' } : {}) }));
    } else this.render();
  }

  // ---------- the lists ----------

  tasks() { return this.mine.map((j) => `${KIND_ICON[j.k]} ${this.nextStep(j)}`); }

  mapItems() {
    const out = this.views.map((v, k) => ({ key: `job:${v.job.id}:${k}`, icon: KIND_ICON[v.job.k], name: v.job.k === 'find' ? t(`board.thing.${v.job.v}`) : t('board.heap'), x: v.x, z: v.z, ...(v.job.k === 'find' ? { r: 6 } : {}) }));
    return out;
  }

  todayNews() {
    if (!this.town.open || !this.B.jobs.some((j) => !j.st)) return [];
    const j = this.B.jobs.find((x) => !x.st);
    return [{ kind: 'changed', pri: 3, icon: '📌', keys: [1, 2, 3].map((i) => `board.td.${i}`), v: { job: this.text(j) }, x: this.at.x, z: this.at.z + 1 }];
  }
}
