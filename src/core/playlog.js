// How long each child has played the island, day by day, and which help offers were taken: the parent page in Couch shows
// both. Kept in this browser only, in the record Couch keeps per child (localStorage 'couch-party.passport.<id>'); its other
// fields are Couch's and are written back as they were.

const KEY = (id) => `couch-party.passport.${id}`;
const DAYS_KEPT = 60;
const HELP_KEPT = 40;
export const IDLE_AFTER = 180; // seconds without a button press: not counted as playing

const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});

function edit(id, fn) {
  if (!id) return;
  let P = null;
  try { P = JSON.parse(localStorage.getItem(KEY(id))); } catch { /* unreadable: a new record */ }
  P = { v: 1, ...obj(P) };
  P.days = obj(P.days);
  P.assists = Array.isArray(P.assists) ? P.assists : [];
  fn(P);
  try { localStorage.setItem(KEY(id), JSON.stringify(P)); } catch { /* storage unavailable */ }
}

/** Help that was offered and taken: { kind, game, at } (the newest 40). */
export function logAssist(id, kind, key) {
  edit(id, (P) => { P.assists = [...P.assists, { kind, game: key || '', at: Date.now() }].slice(-HELP_KEPT); });
}

/** 'YYYY-MM-DD' in local time. */
export function dayOf(ms = Date.now()) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

let pending = {}; // seconds not written yet, by what was on the screen
let who = null, flushT = 0;

/** core/shell.js calls this every frame with real seconds. Written every 20 seconds and by flushPlayTime(). */
export function tickPlayTime(id, dt, key, idle = 0) {
  if (!id || dt <= 0 || idle > IDLE_AFTER) return;
  if (who && who !== id) flushPlayTime();
  who = id;
  pending[key] = (pending[key] || 0) + dt;
  if ((flushT += dt) >= 20) flushPlayTime();
}

export function flushPlayTime(at = Date.now()) {
  flushT = 0;
  const add = Object.entries(pending);
  if (!who || !add.length) return;
  pending = {};
  edit(who, (P) => {
    const D = obj(P.days[dayOf(at)]), r1 = (n) => Math.round(n * 10) / 10;
    D.g = obj(D.g);
    for (const [k, s] of add) { D.g[k] = r1((D.g[k] || 0) + s); D.s = r1((D.s || 0) + s); }
    P.days[dayOf(at)] = D;
    for (const k of Object.keys(P.days).sort().slice(0, -DAYS_KEPT)) delete P.days[k];
  });
}
