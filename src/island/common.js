import { t } from '../core/i18n.js';
import { ITEMS } from './items.js';

// What more than one part of SoloIslandScene uses (island.js, talk.js, tasks.js, actions.js, panels.js).

export const BRIDGE_WOOD = 10;
export const PARTY = [0xff5d73, 0xffc93c, 0x3ddc97, 0x4cc9f0, 0x9b5de5];
export const itemName = (id) => t(ITEMS[id] ? `isl.i.${id}` : `isl.d.${id}`);
