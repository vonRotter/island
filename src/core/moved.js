import { guestDone } from './guestlink.js';

// Games that were built into Couch, together with the island, before they got addresses of their own. The island knows
// them by their old keys (places, letters, passport) and by the progress their saves used to show, so what they tell
// now (guestlink.js) is read as that.

/** Old key -> the game's address on our site. */
export const MOVED = { lighthouse: 'lighthousecaves', adventure: 'puddingisland', breach: 'beanbrigade', cave: 'crystalcaves', keepsolo: 'pillowkeep' };
const OLD_KEY = Object.fromEntries(Object.entries(MOVED).map(([k, v]) => [v, k]));

/** The key the passport and the play log know a game by. */
export const oldKey = (name) => OLD_KEY[name] || name;

/** Battles on each of Bean Brigade's islands. */
export const BREACH_ISLES = [4, 3, 3, 4, 1];

/** What those games tell of this child, as { lighthouse, adventure, breach, keepSolo } (only the games with something to tell). */
export function movedProgress(id, store = globalThis.localStorage) {
  const done = (key) => { const l = guestDone(id, MOVED[key], store); return l.length ? (e) => l.includes(e) : null; };
  const out = {};
  const lh = done('lighthouse'), adv = done('adventure'), br = done('breach'), ks = done('keepsolo');
  if (lh) out.lighthouse = { crystals: lh('beaten') ? 3 : lh('crystal2') ? 2 : 1, flags: { finale: lh('beaten') } };
  if (adv) out.adventure = { done: true, done2: adv('scene2') || adv('finished'), done3: adv('finished'), noSkip: adv('beaten') };
  if (br) {
    let n = 0; // battles in a row that are known to be won
    for (const [i, size] of BREACH_ISLES.slice(0, 4).entries()) { if (!br(`isle${i + 1}`)) break; n += size; }
    out.breach = { bestBattles: br('beaten') ? 15 : n, done: br('beaten') };
  }
  if (ks) out.keepSolo = { act1: ks('act1'), final: ks('beaten'), acts: ks('beaten') ? 4 : [1, 2, 3].filter((i) => ks(`act${i}`)).length };
  return out;
}

/** The seconds a game wrote down for a day ('YYYY-MM-DD'): p.<id>.time.<game> = { v: 1, days: { day: seconds } }. */
export function secondsOn(id, game, day, store = globalThis.localStorage) {
  try { return Math.max(0, +JSON.parse(store.getItem(`p.${id}.time.${game}`))?.days?.[day] || 0); } catch { return 0; }
}
