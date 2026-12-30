import { t } from '../core/i18n.js';
import { dayKey, dayRand } from './calendar.js';
import { itemName } from './common.js';
import { puzzleSpec, puzzleSeed, HARDEST } from './work.js';

// The old mine in the cliff (behind the rockfall): twelve levels down, and a door with a puzzle on every one of them. Each
// is harder than the last, and solving it opens the seam behind it: stone, then crystals. Two new levels a day; from
// the bottom on, a new seam every day at the hardest step. A door you get help with opens too, but the seam stays shut
// (what you win in there, you have won).
// Save: S.town.mine { lv: levels opened, day, n: doors opened that day }.

export const LEVELS = 12;
const A_DAY = 2;
const GAMES = ['maze', 'crates', 'rocks', 'lights', 'simon', 'bonk', 'maze', 'blocks', 'lights', 'snake', 'crates', 'rocks'];
const GEMS = ['roseQuartz', 'skyTopaz', 'sunCitrine'];

/** The door on level i (0 to LEVELS - 1): its game and how hard it is. */
export const levelDoor = (i) => ({ game: GAMES[i % GAMES.length], lv: Math.min(HARDEST, Math.floor((i / (LEVELS - 1)) * HARDEST + 0.3)) });

/** What the seam on level i holds: [[item, n]]. */
export function seam(i, key = '') {
  const out = [['stone', 2 + Math.floor(i / 3)]];
  if (i >= 2) out.push([GEMS[Math.floor(dayRand(`seam:${key}:${i}`) * GEMS.length)], i >= 8 ? 2 : 1]);
  return out;
}

export class Mine {
  constructor(host, town) { this.host = host; this.town = town; }

  get M() { return this.town.T.mine; }
  get today() { return this.M.day === dayKey() ? this.M.n : 0; }
  get left() { return (this.M.lv >= LEVELS ? 1 : A_DAY) - this.today; }

  place(out, nm) {
    const lv = this.M.lv;
    if (this.left <= 0) out.b = { text: t('mine.h.tomorrow'), fn: () => this.host.say([{ key: 'mine.tired' }]) };
    else out.b = { text: nm(lv >= LEVELS ? 'mine.h.seam' : 'mine.h.down', { n: lv + 1 }), fn: () => this.go() };
    return true;
  }

  go() {
    const lv = this.M.lv, deep = lv >= LEVELS, key = deep ? `mine:${dayKey()}` : `mine:${lv}`;
    const door = deep ? { game: GAMES[Math.floor(dayRand(key) * GAMES.length)], lv: HARDEST } : levelDoor(lv);
    this.host.puzzles.play(puzzleSpec('mine', door.game, door.lv, key), { seed: puzzleSeed(key), onDone: (r) => { if (r.solved || r.skipped) this.opened(deep ? LEVELS - 1 : lv, deep, r.solved); } });
  }

  opened(i, deep, won) {
    const { host } = this, M = this.M;
    M.n = this.today + 1;
    M.day = dayKey();
    if (!deep) M.lv++;
    host.markDirty();
    host.game.audio.play('fanfare');
    if (!won) { host.game.ui.toast(t('mine.t.helped', { n: i + 1 }), 3200); return; }
    const loot = seam(i, deep ? dayKey() : '');
    host.giveItems(loot, true);
    host.game.ui.toast(t('mine.t.found', { list: loot.map(([it, n]) => `${n} ${itemName(it)}`).join(', ') }), 3200);
    if (!deep && M.lv === LEVELS) host.later(1.8, () => host.say([{ key: 'mine.bottom' }], () => host.grant({ deco: 'mineCup', coins: 150 })));
  }

  info() { return this.host.save.unlocks.mine ? t('mine.info', { n: this.M.lv, m: LEVELS }) : ''; }
}
