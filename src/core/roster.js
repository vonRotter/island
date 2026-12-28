import { PLAYER_COLORS } from './palette.js';
import { t } from './i18n.js';

export const deviceLabel = (id) => (id.startsWith('gp') ? t('device.gp', { n: Number(id.slice(2)) + 1 }) : t(`device.${id}`));

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
function load(key) {
  try { const p = JSON.parse(localStorage.getItem(key))?.progress; return isObj(p) ? p : {}; } catch { return {}; }
}
function store(key, progress) {
  try { localStorage.setItem(key, JSON.stringify({ v: 1, progress })); } catch { /* storage unavailable: this visit only */ }
}

/** Who is playing (one child, and in Paddle Pals a friend on another controller), and the save: { progress }. */
export class Roster {
  constructor() {
    this.players = [];
    this.storeKey = null;
    this.progress = {};
  }

  useSave(key) {
    this.storeKey = key;
    this.progress = load(key);
  }

  save() { if (this.storeKey) store(this.storeKey, this.progress); }

  /** Change another child's save (a letter in their mailbox: core/post.js). */
  editSave(key, fn) {
    if (key === this.storeKey) { fn(this.progress); this.save(); return; }
    const p = load(key);
    fn(p);
    store(key, p);
  }

  /** Put what other games know beside the island's own progress: read like the rest, never written into the save. */
  lend(more) {
    for (const [k, value] of Object.entries(more)) Object.defineProperty(this.progress, k, { value, enumerable: false, configurable: true, writable: true });
  }

  has(deviceId) { return this.players.some((p) => p.deviceId === deviceId); }

  join(device, prof) {
    if (this.has(device.id)) return null;
    const c = PLAYER_COLORS[prof?.colorIndex] || PLAYER_COLORS[0];
    const p = {
      deviceId: device.id, colorIndex: PLAYER_COLORS.indexOf(c), color: c.hex, css: c.css, hat: prof?.hat ?? 1,
      profileId: prof?.id, profileName: prof?.name,
      get name() { return this.profileName || t(`color.${this.colorIndex}`); },
      get deviceLabel() { return deviceLabel(this.deviceId); },
    };
    this.players.push(p);
    return p;
  }

  leave(player) { this.players = this.players.filter((p) => p !== player); }
}
