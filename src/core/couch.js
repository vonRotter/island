// The link with Couch (vonrotter.github.io/couch), the living room the island is opened from, and with the other games.
//
// Everything is on the same site, so it shares the browser's storage. Couch owns the profiles (name, colour, hat,
// read-aloud, "Help me play") and its own games' progress, which the island only reads. The island's save is its own:
//   p.<id>.island            { v: 1, progress: { island, arcade, post, ... } }   (roster.js)
//   p.<id>.coop              the ferry's mailbox: Couch puts the letters about games played together in, the island takes
//                            them out (core/coop.js)
//   p.<id>.island.from.<g>   what a game of its own tells: { v: 1, done: { <event>: <ms> } } (core/guestlink.js)
//   couch-party.passport.<id>  the genre passport: whoever is being played adds to it (core/passport.js)
//
// Couch opens the island as ?profile=<id>&name=<name>&return=<url>&lang=en|no, and
//   &play=<key>    only for that Game Hall game (the living room's television): its end leads straight back
//   &from=ferry    home from playing together
// The island opens Couch's games as couch/?play=<key>&profile=<id>&return=<here>, and playing together as couch/?together=<id>.

const SESSION_KEY = 'couch.session.island';
const SITE = 'https://vonrotter.github.io';

function readJSON(store, key) {
  try { return JSON.parse(store.getItem(key) ?? 'null'); } catch { return null; }
}

/** Only send players back to our own site (or a local dev server). */
function safeBack(url) {
  try {
    const u = new URL(url);
    const ok = (u.protocol === 'https:' && u.hostname === 'vonrotter.github.io') || u.host === location.host || u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    return ok && /^https?:$/.test(u.protocol) ? u.href : '';
  } catch { return ''; }
}

function readSession() {
  const q = new URLSearchParams(location.search), profile = q.get('profile');
  if (!profile) {
    const s = readJSON(sessionStorage, SESSION_KEY);
    if (s?.profile) return s;
    const last = readJSON(localStorage, 'couch.profile'); // opened on its own: the profile that played last in Couch
    return last?.id ? { profile: last.id, name: last.name || '', back: '', lang: '' } : null;
  }
  const s = { profile, name: q.get('name') ?? '', back: safeBack(q.get('return')), lang: q.get('lang') === 'no' ? 'no' : 'en' };
  if (q.get('play')) s.play = q.get('play');
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* storage unavailable: until the next reload */ }
  // (where to come ashore is for this once)
  if (q.get('from')) s.from = q.get('from');
  for (const k of ['profile', 'name', 'return', 'lang', 'play', 'from']) q.delete(k); // tidy the address bar
  const rest = q.toString();
  history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash);
  return s;
}

export const couch = readSession();

/** The other games' address: the live site, also from a dev server. */
const site = () => (location.hostname.endsWith('github.io') ? location.origin : SITE);
export const couchUrl = (params = {}) => { const q = new URLSearchParams(params).toString(); return `${site()}/couch/${q ? `?${q}` : ''}`; };
/** Home to the living room (or wherever we were opened from). */
export const homeUrl = () => couch?.back || couchUrl();

/** The way back here from another game, as the same child and with the same way home. */
export function hereUrl(prof, lang) {
  return `${location.origin}${location.pathname}?${new URLSearchParams({ profile: prof.id, name: prof.name, lang, ...(couch?.back ? { return: couch.back } : {}) })}`;
}
/** Another game on our site, opened for this child, coming back here. */
export const gameUrl = (name, prof, lang) => `${site()}/${name}/?${new URLSearchParams({ profile: prof.id, name: prof.name, return: hereUrl(prof, lang), lang })}`;

export function setSessionLang(lang) {
  if (!couch) return;
  couch.lang = lang;
  const s = { ...couch };
  delete s.from;
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
}

// ---------- read from Couch ----------

const COUCH_KEYS = ['castleCampaign', 'guides', 'skyhop', 'duckhunt', 'school'];

/** This child's progress in the games built into Couch: { castleCampaign, guides, skyhop, duckhunt, school }, and couchSkipped: { game: [part] }. */
export function couchProgress(id) {
  const p = readJSON(localStorage, `couch-party.solo.${id}`)?.progress || {};
  return { ...Object.fromEntries(COUCH_KEYS.filter((k) => p[k] !== undefined).map((k) => [k, p[k]])), couchSkipped: p.skipped || {} };
}

/** What the group has won and built on the shared island: [{ d, k, what, who }]. */
export const togetherLog = () => readJSON(localStorage, 'couch-party.v1')?.progress?.place?.log || [];
