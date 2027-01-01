import { dayIndex, birthdayOf, BIRTHDAYS } from './calendar.js';

// Who lives on the island, and how far the little town has come. Pure (only the save): the parts of the town that act on
// it are town.js, camp.js, upkeep.js, board.js, house.js, market.js, loom.js, school.js, mend.js, air.js, voyage.js, feast.js and mine.js.
//
// You come with the ferry to a quiet island where only four people stayed. First you make a home for yourself
// (phase 0: GOALS, then the welcome dinner). From then on (phase 1) the ferry brings newcomers, one at a time: they stay in
// the camp until you know each other and they have a home, then they live here and bring their trade with them.

/** The four who stayed. (Shelby lives on Shell Isle, over the sea.) */
export const STARTERS = ['hazel', 'rosa', 'bram', 'grumbleton'];
/** Those who may come with the ferry, in the order their letters arrive. */
export const NEWCOMERS = ['pip', 'hoot', 'coach', 'mumble', 'ulla', 'asta'];
/** Those who want a home on the far side of the river: they write when the bridge is mended. */
export const OVER_RIVER = ['ulla'];
/** What makes this your home (phase 0), in the order they are listed. */
export const GOALS = ['roof', 'harvest', 'meet', 'fish', 'lamps'];

/** The island's era: a save without it is from before the town (it starts over: save.js). */
export const TOWN_V = 1;

export function freshTown() {
  return {
    v: TOWN_V,
    arrived: false, // the ferry scene on the pier is over
    phase: 0, // 0: making a home; 1: a neighbour (newcomers, repairs, jobs)
    openDay: null, // the day of the welcome dinner
    goals: {}, // phase 0: goal -> true
    sites: {}, // what has been handed in at a building site: site -> { item: n }
    settled: {}, // newcomer -> the day they moved in
    camp: null, // the newcomer in the camp: { id, day, step, stepDay }
    mem: {}, // what you told a newcomer by the fire: id -> 0 | 1
    last: null, // the day somebody last arrived or moved in
    broken: [], // what needs mending now: { id, day }
    broke: { day: null, past: [], n: 0 }, // when something last broke, the things that did (the latest last), and how many you have mended
    board: { day: null, jobs: [], done: 0, week: null, weeks: 0 }, // the notice board (board.js)
    rooms: {}, // the community house: room -> the day it was done
    dish: '', // the day you last ate in its kitchen
    market: { step: 0, day: null, goods: [], happy: 0, best: 0 }, // the market on the lawn (market.js)
    mine: { lv: 0, day: '', n: 0 }, // the mine: the deepest level reached, and today's trips
  };
}

/** The save's town part, mended if a field is missing. */
export function townSave(S) {
  if (!S.town || typeof S.town !== 'object') S.town = freshTown();
  const T = S.town;
  if (!T.full) { // (once per load: the flag is not saved, see below)
    const f = freshTown();
    for (const k of Object.keys(f)) if (T[k] === undefined || (T[k] === null && f[k] !== null)) T[k] = f[k];
    Object.defineProperty(T, 'full', { value: true, enumerable: false });
  }
  return T;
}

/** Are you a neighbour yet (after the welcome dinner)? */
export const isOpen = (S) => townSave(S).phase >= 1;

/** Does this villager live on the island? */
export const lives = (S, id) => !NEWCOMERS.includes(id) || townSave(S).settled[id] !== undefined;

/** Are they on the island at all: living here, or staying in the camp? */
export const here = (S, id) => lives(S, id) || townSave(S).camp?.id === id;

/** Those of a list who live here. */
export const residents = (S, ids) => ids.filter((id) => lives(S, id));

/** Whose birthday is it (of those who live here), or undefined. */
export const birthdayHere = (S, ms) => Object.keys(BIRTHDAYS).find((id) => birthdayOf(id, ms) && lives(S, id));

/** Beach Day is Pip's; until Pip lives here Grumbleton looks after it. */
export const beachHost = (S) => (lives(S, 'pip') ? 'pip' : 'grumbleton');

/** Everybody has moved in and you are a neighbour: how the island is for one who has played a while (tests start here). */
export function settleTown(S, di = dayIndex()) {
  const T = townSave(S);
  T.arrived = true;
  T.phase = 1;
  T.openDay = di - 30;
  for (const g of GOALS) T.goals[g] = true;
  NEWCOMERS.forEach((id, i) => { T.settled[id] = di - 25 + i * 4; T.mem[id] = 'told'; });
  T.camp = null;
  T.market.step = 2;
  T.last = di - 13;
  T.broke = { day: di, past: [], n: 0 };
  return S;
}
