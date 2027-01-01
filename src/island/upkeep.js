import { t } from '../core/i18n.js';
import { markA11y } from '../core/outline.js';
import { dayIndex, dayRand, rareEventOn, rainyOn } from './calendar.js';
import { STORE, WELL, PIER, heightAt } from './map.js';
import { CAFE_SPOTS } from './cafe.js';
import { makeLadder, makeRoofHole, makeLeakyPipe, makeFallenFence, makeBrokenPlanks, makeSootyStove } from './models/town.js';

// Things break: wind takes a roof tile, a pipe clogs up, the lamps go out. What is broken STAYS broken until you mend it,
// and it matters (the owner's decision): the store keeps closed under a leaking roof, nothing is watered through a
// clogged pipe, nobody can land at a broken pier. You never lose anything you own, and nobody stops being your friend.
// At most two at a time, a new one about every second day you visit (every third with the bells in the community
// house: house.js), more surely after a storm. A neighbour with three hearts brings some of the materials (town.js site).
// Save: S.town.broken [{ id, day }], S.town.broke { day, past, n } (past: what has broken, the last one last; n: mended so far; the puzzles get harder with it).

const MAX = 2, EVERY = 2, EVERY_BELLS = 3;
const FIRST = 2; // days after the welcome dinner before anything breaks

/**
 * can(S, town): is it there to break? at: where you mend it; need; game: the puzzle (none: a hammer will do);
 * who: whose worry it is (they thank you). icon: map and list.
 */
export const FAULTS = {
  lamps: { icon: '💡', at: { x: 20.7, z: -2.8 }, need: [], game: 'lights', who: 'bram' },
  roof: { icon: '🏚️', at: { x: STORE.x - 4.5, z: STORE.z + 2.3 }, need: [['wood', 6]], who: 'rosa' },
  pipe: { icon: '🚰', at: { x: WELL.x + 1.9, z: WELL.z + 1.6 }, need: [], game: 'maze', who: 'hazel' },
  pier: { icon: '🌊', at: { x: PIER.x, z: 45.6 }, need: [['wood', 5]], who: 'grumbleton' },
  fence: { icon: '🐔', at: { x: -7.4, z: 8.2 }, need: [['wood', 4]], who: 'hazel', can: (S) => !!S.unlocks.barn },
  stove: { icon: '🍳', at: { x: CAFE_SPOTS.STOVE.x, z: CAFE_SPOTS.STOVE.z + 1.2 }, need: [['stone', 2]], who: 'grumbleton', can: (S) => !!S.cafe?.repaired && !!S.unlocks.rockBuster },
};
export const FAULT_IDS = Object.keys(FAULTS);

/** What breaks on this day, or null. Pure: the save and the date decide (tests go through weeks of it). */
export function breaksOn(S, at) {
  const T = S.town, di = dayIndex(at);
  if (T.phase < 1 || di < T.openDay + FIRST || T.broken.length >= MAX || T.broke.day === di) return null;
  const storm = rareEventOn(at) === 'storm', every = T.rooms.bells !== undefined ? EVERY_BELLS : EVERY;
  if (!storm && T.broke.day !== null && di - T.broke.day < every) return null;
  const list = FAULT_IDS.filter((id) => !T.broken.some((b) => b.id === id) && (FAULTS[id].can?.(S) ?? true));
  list.sort((a, b) => T.broke.past.indexOf(a) - T.broke.past.indexOf(b)); // (what broke longest ago, or never, comes first)
  return list[Math.floor(dayRand(`break:${di}`) * Math.ceil(list.length / 2))] || null;
}

export class Upkeep {
  constructor(host, town) {
    this.host = host;
    this.town = town;
    const add = (o, x, z, ry = 0, y = heightAt(x, z)) => { o.position.set(x, y, z); o.rotation.y = ry; o.visible = false; markA11y(o, 'item'); host.scene.add(o); return o; };
    const A = (id) => FAULTS[id].at;
    const hole = makeRoofHole(1.2, 0.8);
    this.views = {
      lamps: [],
      roof: [add(makeLadder(3.2), A('roof').x, A('roof').z - 0.8), add(hole, STORE.x - 1.5, STORE.z + 1.6, 0, 4.6)],
      pipe: [add(makeLeakyPipe(), A('pipe').x, A('pipe').z - 1.1)],
      pier: [add(makeBrokenPlanks(), PIER.x, A('pier').z + 1.4, 0, 0.13)],
      fence: [add(makeFallenFence(), A('fence').x + 0.1, A('fence').z - 1.1, 1.4)],
      stove: [add(makeSootyStove(), CAFE_SPOTS.STOVE.x, CAFE_SPOTS.STOVE.z, 0, heightAt(CAFE_SPOTS.STOVE.x, CAFE_SPOTS.STOVE.z) + 1.05)],
    };
    hole.rotation.x = 0.73;
  }

  get list() { return this.town.T.broken; }
  /** Is this broken now? */
  is(id) { return this.list.some((b) => b.id === id); }

  refresh() {
    for (const id of FAULT_IDS) for (const o of this.views[id]) o.visible = this.is(id);
  }

  newDay(at) {
    const T = this.town.T, id = breaksOn(this.host.save, at);
    if (!id) return;
    T.broken.push({ id, day: dayIndex(at) });
    T.broke.day = dayIndex(at);
    T.broke.past = [...T.broke.past.filter((x) => x !== id), id];
    this.host.markDirty();
    if (id === 'lamps') this.host.applySky();
  }

  todayNews(at) {
    const b = this.list.find((x) => x.day === dayIndex(at));
    if (!b) return [];
    const wild = rareEventOn(at) === 'storm' || rainyOn(at);
    const { at: p, icon } = FAULTS[b.id];
    return [{ kind: 'changed', pri: 8.5, icon, keys: wild ? [`up.${b.id}.td.wild`, `up.${b.id}.td`] : [`up.${b.id}.td`, `up.${b.id}.td.wild`], x: p.x, z: p.z }];
  }

  first(P, out, nm) {
    for (const { id } of this.list) {
      const F = FAULTS[id];
      if (Math.hypot(P.x - F.at.x, P.z - F.at.z) > 1.5) continue;
      return this.town.siteAction(out, nm, `up.${id}`, {
        base: F.need, what: t(`up.${id}.what`), work: `up.${id}.do`, game: F.game, lv: Math.floor(this.town.T.broke.n / 4) + 1, key: `${id}:${this.town.T.broke.n}`, done: () => this.mended(id),
      });
    }
    return false;
  }

  mended(id) {
    const { host, town } = this, T = town.T, F = FAULTS[id];
    T.broken = T.broken.filter((b) => b.id !== id);
    T.broke.n++;
    host.addPts(F.who, 6);
    host.smalltalk.add('mend', { what: `@up.${id}.what` });
    host.game.ui.toast(t(`up.${id}.done`), 3400);
    if (id === 'lamps') host.applySky();
  }

  mapItems() { return this.list.map(({ id }) => ({ key: `up:${id}`, icon: FAULTS[id].icon, name: t(`up.${id}.what`), x: FAULTS[id].at.x, z: FAULTS[id].at.z })); }

  tasks() {
    return this.list.map(({ id }) => {
      const F = FAULTS[id], s = F.need.length ? this.town.site(`up.${id}`, F.need) : null;
      const list = s && this.town.lacks(s).length ? ` (${this.town.siteList(s)})` : '';
      return `${F.icon} ${t(`up.${id}.task`)}${list}`;
    });
  }

  update() {
    const d = this.views.pipe[0];
    if (!d.visible) return;
    const T = this.host.time;
    d.userData.drops.children.forEach((c, i) => { const k = (T * 1.3 + i * 0.2) % 1; c.position.set(k * 0.8, k * 0.9 - k * k * 1.7, Math.sin(i * 2.4) * k * 0.4); });
  }
}
