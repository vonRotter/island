import { t } from '../core/i18n.js';
import { toon } from '../core/palette.js';
import { markA11y } from '../core/outline.js';
import { dayIndex, dayKey, dayRand } from './calendar.js';
import { PLACES, heightAt } from './map.js';
import { itemName } from './common.js';
import { makeScaffold, makeBoards, makeHouseHall, makeHouseKitchen, makeHouseBell } from './models/town.js';

// The old gatehouse over the river becomes the island's community house again, one room after the other (you need the
// bridge to get there). Each room takes materials and a puzzle, shows on the building, and changes something for
// everybody: the hall brings one more job a day to the notice board, the kitchen has a dish ready for you every day,
// and with the bells people hear the weather coming, so things break less often (upkeep.js).

const P = PLACES.find((p) => p.id === 'castle');
export const ROOMS = [
  { id: 'hall', icon: '🪑', need: [['wood', 16]], game: 'crates', lv: 2, deco: 'pillowFort', coins: 100 },
  { id: 'kitchen', icon: '🍲', need: [['wood', 10], ['stone', 8]], game: 'maze', lv: 3, coins: 150 },
  { id: 'bells', icon: '🔔', need: [['wood', 8], ['stone', 12]], game: 'simon', lv: 2, coins: 200 },
];
/** What the kitchen has ready (one a day, by the date). */
const DISHES = ['carrotSoup', 'radishSalad', 'grilledFish', 'omelette', 'pumpkinPie'];

export class House {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    this.id = 'castle';
    const add = (o, dx, dz, dy = 0) => { o.position.set(P.x + dx, heightAt(P.x, P.z) + dy, P.z + dz); markA11y(o, 'item'); host.scene.add(o); return o; };
    this.mat = toon(0x9fdcff).clone();
    this.boards = add(makeBoards(2.2, 2.6), 0, 0.76);
    this.scaffold = add(makeScaffold(3.2, 4.2), -2.6, 1.55);
    this.views = { hall: add(makeHouseHall(this.mat), 0, 0), kitchen: add(makeHouseKitchen(), 5.4, 0.4), bells: add(makeHouseBell(), 0, 0.1, 4.7) };
    this.scaffoldObs = host.map.boxObs(P.x - 2.6, P.z + 1.55, 1.75, 0.3, { top: 4.2 });
    this.kitchenObs = host.map.boxObs(1e5, P.z + 0.4, 0.85, 0.45);
  }

  /** The room being put in order now, or null: all done. */
  get next() { return ROOMS.find((r) => this.town.T.rooms[r.id] === undefined) || null; }
  has(id) { return this.town.T.rooms[id] !== undefined; }

  refresh() {
    this.boards.visible = !this.has('hall');
    this.scaffold.visible = !!this.next; // (taken down when the last room is in order)
    for (const r of ROOMS) this.views[r.id].visible = this.has(r.id);
    this.scaffoldObs.x = this.next ? P.x - 2.6 : 1e5;
    this.kitchenObs.x = this.has('kitchen') ? P.x + 5.4 : 1e5;
  }

  place(out, nm) {
    const { town, host } = this, r = this.next;
    if (!town.open) return false; // (its sign says what it was)
    const dish = this.has('kitchen') && town.T.dish !== dayKey();
    if (dish) { out.b = { text: nm('house.h.eat'), fn: () => this.eat() }; return true; }
    if (!r) { out.b = { text: nm('isl.h.sign'), fn: () => host.say([{ key: 'house.all' }]) }; return true; }
    return town.siteAction(out, nm, `house.${r.id}`, { base: r.need, what: t(`house.${r.id}`), work: `house.${r.id}.do`, game: r.game, lv: r.lv, done: () => this.done(r) });
  }

  eat() {
    const { host, town } = this, id = DISHES[Math.floor(dayRand(`dish:${dayKey()}`) * DISHES.length)];
    town.T.dish = dayKey();
    host.giveItems([[id, 1]], true);
    host.game.ui.toast(t('house.t.dish', { item: itemName(id) }), 2800);
    host.game.audio.play('star');
    host.markDirty();
  }

  done(r) {
    const { host, town } = this;
    town.T.rooms[r.id] = dayIndex();
    for (const id of town.residents()) host.addPts(id, 3);
    this.refresh();
    host.say([{ who: 'hazel', key: `house.${r.id}.done` }], () => host.grant({ coins: r.coins, ...(r.deco ? { deco: r.deco } : {}) }));
    if (r.id === 'bells') host.game.audio.play('win');
  }

  info() { const r = this.next; return r ? t('house.info', { n: ROOMS.indexOf(r), m: ROOMS.length }) : t('house.infoAll'); }

  tasks() {
    const r = this.next, { town, host } = this;
    if (!town.open || !r || !host.save.unlocks.bridge) return [];
    const s = town.T.sites[`house.${r.id}`];
    return s ? [`${r.icon} ${t('house.task', { room: t(`house.${r.id}`), list: town.siteList(s) || t('house.ready') })}`] : []; // (once you have begun)
  }

  update() {
    const lit = (this.host.night || 0) > 0.3;
    if (lit !== this.lit) { this.lit = lit; this.mat.color.setHex(lit ? 0xffd27a : 0x9fdcff); this.mat.emissive.setHex(lit ? 0x9a6a10 : 0); }
    if (this.views.bells.visible) this.views.bells.userData.bell.rotation.x = Math.sin(this.host.time * 1.6) * 0.12;
  }
}
