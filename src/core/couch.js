// The link with Couch (vonrotter.github.io/couch), the living room the island is opened from.
//
// Everything is on the same site, so it shares the browser's storage. Couch owns the profiles (name, colour, hat,
// read-aloud, "Help me play"). The island's save is its own: p.<id>.island { v: 1, progress: { island, arcade, post, ... } }
// (roster.js). How long a child has played is written where Couch's parent page looks for it (playlog.js).
//
// Couch opens the island as ?profile=<id>&name=<name>&return=<url>&lang=en|no, and with &play=<key> only for that Game Hall
// game (the living room's television): its end leads straight back.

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

export function setSessionLang(lang) {
  if (!couch) return;
  couch.lang = lang;
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(couch)); } catch { /* storage unavailable */ }
}
