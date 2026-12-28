import { t, addStrings } from './i18n.js';

// Rewards for playing together. When a game is finished on the shared island in Couch, every child who joined as a
// profile gets something for their own island: coins once per game and day, a badge the first time (the board on the
// Party Pier, solo/ferry.js), and a decoration at 3 and 10 badges. Couch writes them to the child's mailbox
//   p.<id>.coop = { badges: { key: day }, days: { key: day }, pending: [letter] }
//   letter = { day, games: [key], badges: [key], coins, decos: [id] }     (one a day)
// and the island takes the letters out the next time the child is home.

addStrings({ en: { 'coop.and': '{a} and {b}' }, no: { 'coop.and': '{a} og {b}' } });

const boxKey = (id) => `p.${id}.coop`;
function readBox(id) {
  try { return JSON.parse(localStorage.getItem(boxKey(id))) || {}; } catch { return {}; }
}

/** The games this child has finished together with others: [key]. */
export const coopBadges = (id) => Object.keys(readBox(id).badges || {});

/** The letters waiting for this child (taken out of the mailbox). */
export function takeCoopMail(id) {
  const box = readBox(id), list = Array.isArray(box.pending) ? box.pending : [];
  if (!list.length) return [];
  box.pending = [];
  try { localStorage.setItem(boxKey(id), JSON.stringify(box)); } catch { return []; } // (else they would come again)
  return list;
}

/** "Ola", "Ola and Kari", "Ola, Kari and Ida". */
export function nameList(names) {
  if (names.length < 2) return names[0] || '';
  return t('coop.and', { a: names.slice(0, -1).join(', '), b: names[names.length - 1] });
}
