import * as THREE from 'three';
import { t, tFor, cap } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { markA11y } from '../core/outline.js';
import { Character } from '../core/character.js';
import { PLAYER_COLORS } from '../core/palette.js';
import { take, count, hourOf, now } from './save.js';
import { ITEMS, icon } from './items.js';
import { FISH } from './sea.js';
import { dayKey, dayRand, marketOn } from './calendar.js';
import { taste } from './npcs.js';
import { heightAt } from './map.js';
import { itemName, PARTY } from './common.js';
import { NEWCOMERS } from './residents.js';
import { makeMarketStall, makeCakeStall, makeGoods } from './models/market.js';
import './texts/market.js';

// The market on the lawn: every Wednesday and Sunday (not on a festival day) neighbours and travellers come to buy. You
// have a stall of your own, once it is mended: Rosa asks for it when the first newcomer has moved in.
// You put out two to four kinds of goods. Then people come by one at a time, and each says two things: what they are
// after (WANTS: something for a soup, something that grew in the ground...; a neighbour may just say that you know what
// they like) and what is in their purse. You choose what to offer (or say that you do not have it: one of them wants
// something you never put out), and what to ask for it. The right thing at a price they can pay is a sale; the wrong thing, or
// too much, and they walk on. A low price for somebody with a thin purse is remembered (hearts).
// The more people have gone home happy, the more of them come next time.
// Save: S.town.market { step (0 nothing yet, 1 Rosa has asked, 2 the stall stands), day (the last one you sold on), goods (last
// time's), happy (people sold to in all), best (coins on the best day) }.

const OPEN = [9, 18]; // the hours
const STALL = { x: 20.6, z: 7.2 }, CAKES = { x: 15.9, z: 7.4 };
const AT = { x: STALL.x, z: STALL.z + 2.1 }; // where you open it, and where a customer stands
const COMES = { x: STALL.x - 6.5, z: STALL.z + 4.6 }, GOES = { x: STALL.x + 6.5, z: STALL.z + 4.4 };
const NEED = [['wood', 12]];
const KINDS = [2, 4]; // kinds of goods on the stall: at least, at most
const FEW = 3, MANY = 7, HAPPY_STEP = 5; // customers on a day: one more for every five who went home happy
/** What each price is times the worth of the goods, and who can pay it (purse 0 thin, 1 ordinary, 2 fat). */
export const PRICES = [1, 1.5, 2.2];
const WHO = 8; // kinds of travellers (market.who.<n>)
const GREENS = ['carrot', 'tomato', 'pumpkin', 'pea', 'corn', 'beet', 'cabbage', 'radish', 'lettuce'];
const SWEET = ['strawberry', 'blueberry', 'snowberry', 'wildBerry', 'starfruit', 'apple', 'strawberryShake', 'pumpkinPie', 'custardPie', 'milkshake', 'pancakes', 'cocoa', 'seaweedCake', 'coconut'];
const has = (...ids) => (id) => ids.includes(id), kind = (...ks) => (id) => ks.includes(ITEMS[id]?.kind);

/** What people ask for, and what will do. */
export const WANTS = {
  soup: has(...GREENS),
  ground: has('radish', 'carrot', 'beet'),
  sweet: has(...SWEET),
  red: has('radish', 'tomato', 'strawberry', 'apple'),
  berries: has('strawberry', 'blueberry', 'snowberry', 'wildBerry'),
  fish: kind('fish'),
  ready: kind('dish'),
  barn: kind('produce'),
  sea: (id) => ['sea', 'shell'].includes(ITEMS[id]?.kind) || id === 'pearl' || (!!FISH[id] && !FISH[id].pond && FISH[id].where !== 'river'),
  shiny: kind('crystal', 'treasure'),
  flowers: has('bouquet', 'sunflower'),
  build: has('wood', 'stone'),
  odd: has('starBit', 'goldenAcorn', 'moonCheese', 'puffball', 'oddSock', 'mysterySeed'),
};
const WANT_IDS = Object.keys(WANTS);

/** What an item is worth (a bouquet is never sold at the bin). */
export const worth = (id) => ITEMS[id].sell || ITEMS[id].buy || 1;
/** Can it lie on the stall? */
export const canSell = (id) => !!ITEMS[id]?.sell && WANT_IDS.some((w) => WANTS[w](id)) || id === 'bouquet';

/** Will this do for what they want? (love: what this neighbour likes.) */
export const suits = (c, id) => (c.want === 'like' ? ['love', 'like'].includes(taste(c.who, id)) : WANTS[c.want](id));

/**
 * The next customer: { who (a neighbour) or trav (a kind of traveller), want, purse }. goods: what is on the stall now; people: the
 * neighbours who have not been yet; last: what the one before wanted; none: this one wants something that is not there.
 */
export function customer(goods, people, last, none, rnd) {
  const c = people.length && rnd() < 0.6 ? { who: people[Math.floor(rnd() * people.length)] } : { trav: Math.floor(rnd() * WHO) };
  c.purse = Math.floor(rnd() * 3);
  const fit = (w) => goods.filter((id) => suits({ ...c, want: w }, id)).length;
  let list = WANT_IDS.filter((w) => w !== last && (none ? fit(w) === 0 : fit(w) > 0 && fit(w) < goods.length));
  if (!none && !list.length) list = WANT_IDS.filter((w) => fit(w) > 0);
  if (!none && c.who && fit('like') > 0 && fit('like') < goods.length && rnd() < 0.7) list = ['like'];
  c.want = list[Math.floor(rnd() * list.length)] || WANT_IDS.find((w) => fit(w) > 0);
  return c;
}

export class Market {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    const { scene, map } = host;
    const add = (o, x, z) => { o.position.set(x, heightAt(x, z), z); markA11y(o, 'item'); scene.add(o); return o; };
    this.stall = add(makeMarketStall(), STALL.x, STALL.z);
    this.cakes = add(makeCakeStall(), CAKES.x, CAKES.z);
    this.stallObs = map.boxObs(1e5, STALL.z, 1.5, 0.55);
    this.cakesObs = map.boxObs(1e5, CAKES.z, 1.3, 0.55);
    map.addKeepOut(STALL.x, STALL.z + 1, 2.6, 'the market stall');
    this.goods = new THREE.Group();
    this.stall.add(this.goods);
    this.run = null; // while you sell
    this.pick = null; // the panel where you choose your goods
  }

  get M() { return this.town.T.market; }
  get built() { return this.M.step >= 2; }
  get today() { return this.built && marketOn(this.at); }
  /** Can you sell now: a market day, its hours, and not done yet? */
  get openNow() { const h = hourOf(this.at); return this.today && h >= OPEN[0] && h < OPEN[1] && this.M.day !== dayKey(this.at); }
  get at() { return now(); }

  // ---------- the look ----------

  refresh() {
    const M = this.M, dinner = this.town.table.visible, on = M.step > 0 && !dinner;
    this.stall.visible = on;
    this.stallObs.x = on ? STALL.x : 1e5;
    const u = this.stall.userData;
    u.awning.visible = this.built;
    u.bare.visible = !this.built;
    u.bunting.visible = this.today;
    this.cakes.visible = this.today && !dinner;
    this.cakesObs.x = this.cakes.visible ? CAKES.x : 1e5;
    this.showGoods();
  }

  /** What lies on the counter. */
  showGoods() {
    this.goods.clear();
    const list = this.run ? this.run.goods : [];
    list.forEach((id, i) => { const g = makeGoods(id); g.position.set((i - (list.length - 1) / 2) * 0.66, 1.0, 0.12); this.goods.add(g); });
  }

  /** On a market day Rosa stands at her cakes, and the others come by around noon (talk.js scheduleNpc). */
  schedule(id, at) {
    if (!this.built || !marketOn(at)) return null;
    const h = hourOf(at);
    if (id === 'rosa') return h >= OPEN[0] && h < OPEN[1] ? { spot: { x: CAKES.x, z: CAKES.z + 1.35 }, sleep: false, inside: false, name: 'market', still: true } : null;
    const i = ['hazel', 'bram', 'hoot', 'mumble', 'pip', 'coach', 'ulla'].indexOf(id);
    if (i < 0 || h < 11 || h >= 14) return null;
    return { spot: { x: [13.9, 17.9, 22.9, 14.6, 23.6, 18.4, 25.0][i], z: [9.3, 9.9, 9.0, 5.6, 6.4, 5.4, 8.6][i] }, sleep: false, inside: false, name: `market${i}`, still: true };
  }

  // ---------- Rosa asks ----------

  get asking() { return this.M.step === 0 && this.town.mayAsk('rosa') && NEWCOMERS.some((id) => this.town.lives(id)); }
  hasNews(id) { return id === 'rosa' && this.asking; }
  talk(n, done) {
    if (!this.hasNews(n.id)) return false;
    const R = (i) => ({ who: 'rosa', key: `market.rosa.${i}`, fx: i === 1 ? () => { n.hop = 1; } : undefined });
    this.host.say([R(1), R(2), R(3)], () => { this.M.step = 1; this.town.refresh(); this.host.markDirty(); done(); });
    return true;
  }

  // ---------- [B] ----------

  first(P, out, nm) {
    if (this.M.step < 1 || !this.stall.visible || Math.hypot(P.x - AT.x, P.z - AT.z + 0.7) > 1.5) return false;
    if (!this.built) {
      return this.town.siteAction(out, nm, 'market', { base: NEED, what: t('market.stall'), work: 'market.h.mend', game: 'blocks', lv: 1, done: () => { this.M.step = 2; this.host.later(0.6, () => this.host.game.ui.toast(t('market.t.built'), 4600)); } });
    }
    if (this.openNow) out.b = { text: nm('market.h.open'), fn: () => this.openPick() };
    else out.b = { text: this.nextText(), fn: () => this.host.game.audio.play('bump') };
    return true;
  }

  /** "The next market is on Sunday." */
  nextText() {
    const at = this.at, h = hourOf(at);
    if (this.today && this.M.day !== dayKey(at) && h < OPEN[0]) return t('market.soon', { h: OPEN[0] });
    for (let d = 1; d < 15; d++) { const ms = at + d * 864e5; if (marketOn(ms)) return t('market.next', { day: t(`market.day.${new Date(ms).getDay()}`) }); }
    return t('market.stall');
  }

  // ---------- your goods ----------

  /** What you carry that somebody might buy: one row for each kind. */
  stock() { return [...new Set(this.host.save.inv.filter((i) => canSell(i.id)).map((i) => i.id))]; }

  openPick() {
    const list = this.stock();
    if (list.length < KINDS[0]) { this.host.game.audio.play('bump'); this.host.game.ui.toast(t('market.t.few', { n: KINDS[0] }), 3200); return; }
    this.pick = { list, on: (this.M.goods || []).filter((id) => list.includes(id)).slice(0, KINDS[1]), i: 0, wait: 0 };
    this.host.mode = 'market';
    this.host.game.audio.play('select');
    this.render();
  }

  render() {
    const K = this.pick, S = this.host.save, ready = K.on.length >= KINDS[0];
    const rows = K.list.map((id, i) => `<div class="isl-row ${K.i === i ? 'on' : ''}" style="grid-template-columns:1.2em clamp(28px,2.8vw,40px) 1fr auto"><span>${K.on.includes(id) ? '✔' : '·'}</span>${icon(id)}
      <div>${esc(cap(itemName(id)))} ×${count(S, id)}</div><div class="p">${icon('coin')}${worth(id)}</div></div>`);
    rows.push(`<div class="isl-row ${K.i === K.list.length ? 'on' : ''}" style="grid-template-columns:auto 1fr;${ready ? '' : 'opacity:.55'}"><span>🔔</span><div>${esc(t('market.go', { n: K.on.length }))}</div></div>`);
    const from = Math.max(0, Math.min(K.i - 4, rows.length - 8)); // (eight at a time)
    this.host.hud.setPanel(`<h2>${esc(t('market.title'))}</h2><div class="isl-rows">${rows.slice(from, from + 8).join('')}</div><div class="isl-foot">${esc(tFor(this.host.player?.p, 'market.hint', { a: KINDS[0], b: KINDS[1] }))}</div>`);
  }

  updatePanel(inp, dt) {
    const K = this.pick, { host } = this;
    K.wait += dt;
    if (inp.stepY) { K.i = (K.i - inp.stepY + K.list.length + 1) % (K.list.length + 1); host.game.audio.play('select'); this.render(); }
    if (K.wait < 0.25) return;
    if (inp.bPressed) { this.pick = null; host.hud.setPanel(null); host.mode = 'walk'; return; }
    if (!inp.aPressed) return;
    const id = K.list[K.i];
    if (!id) { if (K.on.length >= KINDS[0]) this.start(K.on); else host.game.audio.play('bump'); return; }
    if (K.on.includes(id)) K.on = K.on.filter((x) => x !== id);
    else if (K.on.length < KINDS[1]) K.on.push(id);
    else { host.game.audio.play('bump'); return; }
    host.game.audio.play('beep');
    this.render();
  }

  // ---------- selling ----------

  start(goods) {
    const { host, M } = this, P = host.player, day = dayKey(this.at);
    this.pick = null;
    host.hud.setPanel(null);
    M.goods = [...goods];
    M.day = day;
    const n = Math.min(MANY, FEW + Math.floor(M.happy / HAPPY_STEP));
    let k = 0;
    this.run = { goods: [...goods], n, i: 0, sold: 0, coins: 0, been: [], last: null, none: n > FEW ? 1 + Math.floor(dayRand(`none:${day}`) * (n - 1)) : n - 1, rnd: () => dayRand(`market:${day}:${k++}`), c: null, t: 0 };
    P.x = STALL.x; P.z = STALL.z - 1.15; P.fx = 0; P.fz = 1; P.lx = undefined;
    P.ch.face(0, 1);
    host.mode = 'festival';
    host.hud.setPrompt('');
    host.game.audio.play('go');
    this.showGoods();
    host.markDirty();
    this.nextOne();
  }

  nextOne() {
    const R = this.run, { host, town } = this;
    R.goods = R.goods.filter((id) => count(host.save, id) > 0);
    this.showGoods();
    if (R.i >= R.n || !R.goods.length) { this.finish(); return; }
    const free = town.residents().filter((id) => { const n = host.npc(id); return !R.been.includes(id) && !n.sleep && !n.inside && !n.away && !n.busy && !n.doorAnim; });
    const c = customer(R.goods, free, R.last, R.i === R.none, R.rnd);
    R.i++;
    R.last = c.want;
    if (c.who) {
      R.been.push(c.who);
      const real = host.npc(c.who);
      real.away = true; real.model.group.visible = false;
      c.model = this.town.loom.npcModel(c.who);
    } else c.model = new Character(PLAYER_COLORS[Math.floor(R.rnd() * PLAYER_COLORS.length)].hex, { hat: [0, 5, 2, 4, 1, 3, 2, 5][c.trav] });
    c.x = COMES.x; c.z = COMES.z; c.state = 'in';
    c.model.group.position.set(c.x, heightAt(c.x, c.z), c.z);
    host.scene.add(c.model.group);
    R.c = c;
  }

  /** How many they take of it. */
  amount(c, id) { return Math.min(count(this.host.save, id), 1 + c.purse); }
  price(c, id, k) { return Math.max(1, Math.round(worth(id) * this.amount(c, id) * PRICES[k])); }

  line(c, key, extra = {}) { return { ...(c.who ? { who: c.who } : { name: t(`market.who.${c.trav}`), css: '#8a5a32' }), key, ...extra }; }

  ask() {
    const R = this.run, { host } = this, c = R.c, v = 1 + Math.floor(R.rnd() * 2);
    c.model.face(0, -1);
    const text = `${t(c.want === 'like' ? 'market.want.like' : `market.want.${c.want}.${v}`)} ${t(`market.purse.${c.purse}.${v}`)}`;
    host.say([this.line(c, 'market.want', { text, choices: [...R.goods.map((id) => ({ text: `${itemName(id)} ×${this.amount(c, id)}` })), 'market.none'], onChoice: (i) => this.offer(R.goods[i]) })]);
  }

  offer(id) {
    const { host } = this, c = this.run.c, R = this.run;
    if (!id) { // you said you do not have it
      const honest = !R.goods.some((x) => suits(c, x));
      if (honest && c.who) host.addPts(c.who, 2);
      this.reply(honest ? 'honest' : 'missed', honest);
      return;
    }
    if (!suits(c, id)) { this.reply('wrong', false); return; }
    host.say([this.line(c, 'market.price', { vars: { item: `${itemName(id)} ×${this.amount(c, id)}` }, choices: [0, 1, 2].map((k) => ({ text: t('market.coins', { n: this.price(c, id, k) }) })), onChoice: (k) => {
      if (k > c.purse) { this.reply('dear', false); return; }
      const n = this.amount(c, id), got = this.price(c, id, k);
      take(host.save, id, n);
      host.save.coins += got;
      R.coins += got;
      R.sold++;
      this.M.happy++;
      host.game.audio.play('coin');
      host.confetti.burst(new THREE.Vector3(c.x, 2.2, c.z), 0, { count: 22, speed: 4, up: 4, life: 1, gravity: -8, colors: PARTY });
      const kindly = k === 0 && c.purse === 0;
      if (c.who) host.addPts(c.who, kindly ? 6 : 4);
      host.markDirty();
      this.reply(kindly ? 'kind' : 'sold', true);
    } })]);
  }

  reply(key, good) {
    const { host } = this, R = this.run, c = R.c;
    if (!good) host.game.audio.play('bump');
    host.say([this.line(c, `market.r.${key}.${1 + Math.floor(R.rnd() * 2)}`, { fx: () => { if (good) c.hop = 1; } })], () => { host.mode = 'festival'; c.state = 'out'; });
  }

  finish() {
    const { host, M } = this, R = this.run;
    const best = R.coins > M.best && M.best > 0;
    M.best = Math.max(M.best, R.coins);
    this.run = null;
    const P = host.player;
    P.x = AT.x; P.z = AT.z; P.fx = 0; P.fz = -1; P.lx = undefined;
    host.mode = 'walk';
    this.refresh();
    host.game.audio.play(R.sold ? 'fanfare' : 'leave');
    host.say([{ key: R.sold ? (R.sold >= R.i ? 'market.end.all' : 'market.end') : 'market.end.none', vars: { n: R.sold, m: R.i, c: R.coins } }, ...(best ? [{ key: 'market.end.best' }] : []), { text: this.nextText() }]);
    host.markDirty();
  }

  dropCustomer() {
    const c = this.run?.c;
    if (!c) return;
    c.model.group.removeFromParent();
    if (c.who) { const real = this.host.npc(c.who); real.away = false; real.model.group.visible = true; }
    this.run.c = null;
  }

  // ---------- the island's hooks ----------

  newDay() { this.refresh(); }

  todayNews(at) {
    if (!this.built || !marketOn(at) || this.M.day === dayKey(at)) return [];
    return [{ kind: 'changed', pri: 7, icon: '🧺', keys: [1, 2, 3].map((i) => `market.td.${i}`), x: AT.x, z: AT.z }];
  }

  tasks() {
    if (this.M.step === 1) { const s = this.town.site('market', NEED); return [`🧺 ${t('market.task.mend', { list: this.town.siteList(s) || t('house.ready') })}`]; }
    return this.openNow ? [`🧺 ${t('market.task.open')}`] : [];
  }

  mapItems() { return this.M.step === 1 || this.openNow ? [{ key: 'market', icon: '🧺', name: t(this.built ? 'market.map' : 'market.stall'), x: AT.x, z: AT.z }] : []; }

  update(dt) {
    const c = this.run?.c;
    if (!c) return;
    const to = c.state === 'in' ? AT : c.state === 'out' ? GOES : null;
    let moving = 0;
    if (to) {
      const dx = to.x - c.x, dz = to.z - c.z, d = Math.hypot(dx, dz), s = 4.2 * dt;
      if (d <= s) {
        c.x = to.x; c.z = to.z;
        if (c.state === 'in') { c.state = 'here'; this.ask(); } else { this.dropCustomer(); this.nextOne(); return; }
      } else { c.x += (dx / d) * s; c.z += (dz / d) * s; c.model.face(dx, dz); moving = 1; }
    }
    c.hop = Math.max(0, (c.hop || 0) - dt * 2.5);
    c.model.group.position.set(c.x, heightAt(c.x, c.z) + Math.sin(c.hop * Math.PI) * 0.6, c.z);
    c.model.update(dt, { moving, grounded: true, vy: 0 });
  }

  dispose() { this.dropCustomer(); }
}
