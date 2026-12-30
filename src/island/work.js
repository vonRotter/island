import { CRATE_LEVELS } from '../arcade/games/cratelevels.js';
import { dayRand } from './calendar.js';

// The town's work as puzzles: clearing pipes is a maze, lighting lamps is Sleepy Lanterns, sorting a storeroom is Crate
// Shove... (one-screen versions of the Game Hall's games, played over the island: puzzles.js play). Pure.

/** How hard a puzzle can get: steps 0 (a first one) to 5. */
export const HARDEST = 5;

const MAZE = [[5, 4], [6, 5], [8, 5], [9, 6], [10, 7], [12, 7]];
const LIGHTS = [[4, 3], [4, 4], [4, 5], [4, 7], [5, 7], [5, 9]];
const CRATES = [1, 2, 4, 8, 13, 16];
const BONK = [['.1111.', '111111'], ['112211', '111111'], ['.1221.', '112211', '111111'], ['121121', '112211', '.1111.'], ['122221', '2.11.2', '112211'], ['221122', '1.22.1', '221122', '111111']];

/**
 * A puzzle for puzzles.play: game is the Game Hall's key, lv 0 to HARDEST, key makes it this one (the same key: the same
 * puzzle again after you left it).
 */
export function puzzleSpec(id, game, lv = 0, key = id) {
  const k = Math.max(0, Math.min(HARDEST, Math.round(lv))), p = { id: `town.${id}`, game };
  if (game === 'maze') { const [w, h] = MAZE[k]; p.maze = { w, h }; p.seed = 11 + Math.floor(dayRand(`maze:${key}`) * 900); }
  if (game === 'lights') {
    const [n, taps] = LIGHTS[k], all = Array.from({ length: n * n }, (_, c) => [c % n, Math.floor(c / n)]);
    p.lights = { n, taps: all.map((c, j) => [dayRand(`lights:${key}:${j}`), c]).sort((a, b) => a[0] - b[0]).slice(0, taps).map((x) => x[1]) };
  }
  if (game === 'simon') p.goal = { notes: 4 + k };
  if (game === 'crates') { // (mirrored: not the hall's own)
    const L = CRATE_LEVELS[CRATES[k]], w = Math.max(...L.map((l) => l.length));
    p.crates = L.map((l) => [...l.padEnd(w)].reverse().join(''));
  }
  if (game === 'blocks') Object.assign(p, { goal: { lines: 2 + 2 * k }, rows: k > 1 ? 14 : 12, garbage: 3 + Math.floor(k / 2), well: 2 + Math.floor(dayRand(`blocks:${key}`) * 6), pieces: ['O', 'T', 'L', 'I'] });
  if (game === 'bonk') p.wall = BONK[k];
  if (game === 'snake') Object.assign(p, { goal: { eat: 6 + 3 * k }, cols: 11, rows: 9, pace: 0.25 - 0.014 * k });
  if (game === 'rocks') p.goal = { rocks: 2 + Math.ceil(k / 2), kinds: [null, k > 1 ? 'ice' : null, k > 2 ? 'iron' : null, k > 3 ? 'ice' : null, k > 4 ? 'iron' : null] };
  return p;
}
export const puzzleSeed = (key) => 1 + Math.floor(dayRand(`seed:${key}`) * 9000);
