import * as THREE from 'three';
import { toon } from '../../core/palette.js';
import { mesh, box, cyl, sph, cone, WOOD, WOOD_DARK } from './island.js';

import { CROPS, ITEMS } from '../items.js';
import { FISH, SEA, makeDish } from '../sea.js';

// The market on the lawn: your stall (bare posts until it is mended), Rosa's cakes, and what lies on your counter.

const STRIPES = [0xff5d73, 0xfff6e4];

function frame(g, w, d, h) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(cyl(0.06, 0.07, h + (sz < 0 ? 0.35 : 0), 7), WOOD_DARK, sx * (w / 2), (h + (sz < 0 ? 0.35 : 0)) / 2, sz * (d / 2)));
}
/** A striped awning, sloping to +z, with a scalloped edge. */
function awning(w, d, h, colors) {
  const a = new THREE.Group(), n = 7, tilt = Math.atan2(0.35, d);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (w / n);
    a.add(mesh(box(w / n, 0.06, d + 0.5), colors[i % 2], x, 0, 0), mesh(cyl(w / n / 2, w / n / 2, 0.05, 12), colors[i % 2], x, -0.02, (d + 0.5) / 2, false).rotateX(Math.PI / 2));
  }
  a.position.set(0, h + 0.2, 0.05);
  a.rotation.x = tilt;
  return a;
}

/** Your stall. userData: awning (with the counter's cloth), bare (planks leaning on it while it is broken), bunting. */
export function makeMarketStall() {
  const g = new THREE.Group(), w = 2.9, d = 1.0, h = 2.15;
  frame(g, w, d, h);
  g.add(mesh(box(w, 0.1, d), WOOD, 0, 0.9, 0), mesh(box(w - 0.15, 0.75, 0.06), 0xb98a5a, 0, 0.47, d / 2 - 0.06));
  const top = new THREE.Group();
  top.add(awning(w + 0.2, d, h, STRIPES), mesh(box(w + 0.04, 0.03, d + 0.06), 0xfff6e4, 0, 0.96, 0, false), mesh(box(w + 0.05, 0.22, 0.03), 0x4cc9f0, 0, 0.84, d / 2 + 0.03, false));
  const bare = new THREE.Group();
  for (let i = 0; i < 3; i++) bare.add(mesh(box(0.2, 1.7, 0.07), i % 2 ? WOOD_DARK : WOOD, -0.7 + i * 0.5, 0.82, d / 2 + 0.12).rotateZ(0.18 - i * 0.16));
  const rag = mesh(box(1.2, 0.05, 0.7), STRIPES[0], 0.5, 1.02, 0.05); rag.rotation.set(0.12, 0.4, 0.1);
  bare.add(rag, mesh(box(0.5, 0.05, 0.6), STRIPES[1], 1.15, 1.0, -0.05).rotateY(-0.3));
  const bunting = new THREE.Group();
  for (let i = 0; i < 9; i++) { const k = (i / 8) * 2 - 1, f = mesh(cone(0.11, 0.26, 3), [0xffc93c, 0x3ddc97, 0x9b5de5][i % 3], k * (w / 2 - 0.1), 1.86 - (1 - k * k) * 0.16, d / 2 + 0.16, false); f.rotation.x = Math.PI; bunting.add(f); }
  g.add(top, bare, bunting);
  g.userData = { awning: top, bare, bunting };
  return g;
}

/** Rosa's cakes: a smaller table under a yellow awning. */
export function makeCakeStall() {
  const g = new THREE.Group(), w = 2.5, d = 1.0;
  frame(g, w, d, 2.05);
  g.add(awning(w + 0.2, d, 2.05, [0xffc93c, 0xfff6e4]), mesh(box(w, 0.1, d), WOOD, 0, 0.88, 0), mesh(box(w + 0.02, 0.55, 0.04), 0xffe3ec, 0, 0.66, d / 2 + 0.01));
  // a cake with a cherry, buns, and a pie
  g.add(mesh(cyl(0.26, 0.26, 0.2, 18), 0xfff3f8, -0.7, 1.05, 0.05), mesh(cyl(0.27, 0.27, 0.06, 18), 0xff8fb8, -0.7, 1.17, 0.05, false), mesh(sph(0.06, 8, 6), 0xf2402e, -0.7, 1.24, 0.05, false));
  for (let i = 0; i < 5; i++) { const b = mesh(sph(0.12, 10, 7), 0xd9964a, -0.1 + (i % 3) * 0.24, i > 2 ? 1.15 : 0.98, i > 2 ? 0.02 : 0.12); b.scale.y = 0.7; g.add(b); }
  g.add(mesh(cyl(0.24, 0.18, 0.1, 16), 0xe2b06a, 0.82, 0.98, 0.05), mesh(cyl(0.2, 0.2, 0.03, 16), 0xa8204f, 0.82, 1.03, 0.05, false));
  return g;
}

/** Some of this on the counter: a plate for a dish, or a little crate heaped with it in its own color. */
export function makeGoods(id) {
  const g = new THREE.Group(), it = ITEMS[id];
  if (it?.kind === 'dish') { const d = makeDish(id); d.scale.setScalar(0.75); g.add(d); return g; }
  g.add(mesh(box(0.52, 0.16, 0.42), WOOD, 0, 0.08, 0), mesh(box(0.44, 0.02, 0.34), WOOD_DARK, 0, 0.165, 0, false));
  const color = CROPS[id]?.color ?? FISH[id]?.color ?? SEA[id]?.color ?? { egg: 0xfff3dc, milk: 0xffffff, wood: 0xa0683a, stone: 0xbdb8cf, bouquet: 0xff8fb8, wildBerry: 0xa8204f, coconut: 0x8a5a32, starBit: 0xffe14a, goldenAcorn: 0xffc93c, apple: 0xf2402e }[id] ?? 0x9fdcff;
  const long = it?.kind === 'fish' || ['carrot', 'corn', 'wood', 'pea'].includes(id);
  for (let i = 0; i < 6; i++) {
    const m = mesh(long ? cyl(0.06, 0.04, 0.34, 7) : sph(0.09, 9, 7), toon(color), -0.14 + (i % 3) * 0.14, i > 2 ? 0.34 : 0.23, i > 2 ? 0 : (i % 2 ? 0.06 : -0.06), i < 3);
    if (long) m.rotation.set(Math.PI / 2, 0, 0.15 * (i % 2 ? 1 : -1));
    g.add(m);
  }
  return g;
}
