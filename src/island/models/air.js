import * as THREE from 'three';
import { COLORS, toon } from '../../core/palette.js';
import { mesh, box, cyl, sph, cone, ico, WOOD, WOOD_DARK } from './island.js';
import { makePalm, makeBeachShell } from './seasons.js';

// The balloon you sew with Ulla (air.js), and the islets far out where it can take you.

const PATCH = [0xe2574c, 0xfff3dc, 0x4c9be0, 0xffd23f, 0x6fbf5a, 0xff9fd0, 0xf0883e, 0x8a5cc8, 0xfff3dc, 0x3ddc97, 0xe2574c, 0xffd23f];

/** The balloon: a basket, a burner (userData.flame) and a big patchwork bag (userData.bag). Origin under the basket. */
export function makeBalloon() {
  const g = new THREE.Group();
  const basket = new THREE.Group();
  basket.add(mesh(box(1.7, 0.1, 1.5), WOOD_DARK, 0, 0.06, 0));
  for (const s of [-1, 1]) basket.add(mesh(box(1.7, 0.62, 0.09), 0xb9814a, 0, 0.4, s * 0.72), mesh(box(0.09, 0.62, 1.5), 0xb9814a, s * 0.82, 0.4, 0), mesh(box(1.82, 0.1, 0.15), 0x7a4a2e, 0, 0.74, s * 0.72), mesh(box(0.15, 0.1, 1.5), 0x7a4a2e, s * 0.82, 0.74, 0));
  for (const s of [-1, 1]) for (const y of [0.28, 0.5]) basket.add(mesh(box(1.72, 0.03, 0.1), 0x9a6a3a, 0, y, s * 0.725, false));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) basket.add(mesh(cyl(0.022, 0.022, 2.3, 5), 0x5a4a3a, sx * 0.72, 1.85, sz * 0.62, false));
  g.add(basket);
  const top = new THREE.Group();
  top.add(mesh(cyl(0.2, 0.16, 0.3, 12), 0xb9b4cc, 0, 2.55, 0), mesh(box(1.5, 0.05, 0.05), 0x5a4a3a, 0, 2.42, 0, false), mesh(box(0.05, 0.05, 1.3), 0x5a4a3a, 0, 2.42, 0, false));
  const flame = mesh(cone(0.2, 0.8, 10), new THREE.MeshBasicMaterial({ color: 0xffb13d, transparent: true, opacity: 0.9 }), 0, 3.1, 0, false);
  flame.visible = false;
  const bag = new THREE.Group(), n = PATCH.length, R = 2.9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, w = (Math.PI * 2) / n;
    // (two rows of patches, a colour or two apart)
    const up = new THREE.Mesh(new THREE.SphereGeometry(R, 3, 7, a, w, 0, Math.PI * 0.5), toon(PATCH[i])), down = new THREE.Mesh(new THREE.SphereGeometry(R, 3, 5, a, w, Math.PI * 0.5, Math.PI * 0.3), toon(PATCH[(i + 5) % n]));
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(R * Math.sin(Math.PI * 0.8), 0.95, 1.1, 3, 1, true, a - Math.PI / 2, w), toon(PATCH[(i + 2) % n], { side: THREE.DoubleSide }));
    skirt.position.y = R * Math.cos(Math.PI * 0.8) - 0.5;
    up.castShadow = down.castShadow = true;
    bag.add(up, down, skirt);
  }
  bag.position.y = 6.2;
  top.add(flame, bag);
  g.add(top);
  Object.assign(g.userData, { flame, bag, top });
  return g;
}

/** Before it is sewn: the drawing on a stick, and (cloth) Ulla's bundles beside the basket. */
export function makeBalloonParts() {
  const g = new THREE.Group(), cloth = new THREE.Group();
  g.add(mesh(cyl(0.04, 0.05, 1.3, 6), WOOD_DARK, 1.5, 0.65, 0.4), mesh(box(0.7, 0.55, 0.04), 0xfff3dc, 1.5, 1.2, 0.44));
  g.add(mesh(sph(0.15, 12, 10), 0xe2574c, 1.5, 1.28, 0.46, false).rotateX(0), mesh(box(0.1, 0.08, 0.03), WOOD, 1.5, 1.03, 0.47, false));
  [0xe2574c, 0xffd23f, 0x4c9be0, 0x6fbf5a, 0xff9fd0].forEach((c, i) => cloth.add(mesh(cyl(0.17, 0.17, 1.1, 10), c, -1.45 - (i % 2) * 0.34, 0.17 + Math.floor(i / 2) * 0.3, -0.2 + (i % 3) * 0.1).rotateX(Math.PI / 2)));
  g.add(cloth);
  g.userData.cloth = cloth;
  return g;
}

/** An islet: a low hump of its own kind (about 7 across); userData.top: where you stand. */
export function makeIslet(kind) {
  const g = new THREE.Group(), rock = kind === 'birds' || kind === 'moon';
  const land = (r, h, c, y) => { const m = mesh(cyl(r * 0.82, r, h, 18), c, 0, y, 0); g.add(m); return m; };
  if (rock) {
    const c = kind === 'moon' ? 0xdfe3f5 : 0xa39cb8;
    land(7.2, 1.0, c, 0);
    land(5.6, 0.7, kind === 'moon' ? 0xeef1ff : 0xb5aecb, 0.75);
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3; g.add(mesh(ico(0.8 + (i % 3) * 0.5, 0), c, Math.cos(a) * 6.3, 0.3, Math.sin(a) * 6.3)); }
  } else {
    land(8.2, 0.8, 0xf3e0b0, 0);
    land(6.2, 0.6, kind === 'shells' ? 0xfbeecb : 0x8ed05a, 0.55);
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.8; g.add(mesh(ico(0.45 + (i % 2) * 0.3, 0), 0xb5aecb, Math.cos(a) * 7.1, 0.25, Math.sin(a) * 7.1)); }
  }
  const put = (o, a, r, y, s = 1, ry = a) => { o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); o.rotation.y = ry; o.scale.multiplyScalar(s); g.add(o); return o; };
  const top = rock ? 1.1 : 0.85;
  if (kind === 'birds') {
    for (let i = 0; i < 5; i++) {
      const n = new THREE.Group();
      for (const [r, y] of [[0.5, 0.08], [0.56, 0.2]]) n.add(mesh(new THREE.TorusGeometry(r, 0.12, 6, 14).rotateX(Math.PI / 2), y > 0.1 ? 0xb98a52 : 0x9a6a3a, 0, y, 0));
      for (let k = 0; k < 3; k++) n.add(mesh(sph(0.15, 10, 8), 0xdff3ff, Math.cos(k * 2.1) * 0.19, 0.18, Math.sin(k * 2.1) * 0.19, false));
      put(n, 3.4 + i * 0.62, 3.9, top);
    }
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group();
      b.add(mesh(sph(0.24, 12, 8), 0xffffff, 0, 0.3, 0), mesh(sph(0.15, 10, 8), 0xffffff, 0, 0.58, 0.14), mesh(cone(0.05, 0.16, 6), 0xff9f1c, 0, 0.57, 0.32, false).rotateX(Math.PI / 2), mesh(box(0.3, 0.1, 0.34), 0x8f8aa6, 0, 0.36, -0.12), ...[-1, 1].map((s) => mesh(sph(0.025, 6, 5), COLORS.ink, s * 0.07, 0.62, 0.26, false)));
      put(b, 2.9 + i * 0.5, 3.0 + (i % 3) * 0.9, top, 1, i * 2.1);
    }
  } else if (kind === 'sun') {
    for (let i = 0; i < 15; i++) {
      const f = new THREE.Group(), h = 1.3 + (i % 4) * 0.22;
      f.add(mesh(cyl(0.04, 0.05, h, 6), 0x4f9e3a, 0, h / 2, 0), mesh(sph(0.16, 8, 6), 0x5cb346, 0.16, h * 0.45, 0, false));
      const d = new THREE.Group();
      d.add(mesh(cyl(0.15, 0.15, 0.07, 14), 0x7a4a2e, 0, 0, 0.02).rotateX(Math.PI / 2));
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, p = mesh(sph(0.09, 8, 6), 0xffc93c, Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0, false); p.scale.set(1.3, 0.8, 0.5); p.rotation.z = a; d.add(p); }
      d.position.set(0, h, 0.06);
      d.rotation.x = -0.25;
      f.add(d);
      put(f, 2.7 + i * 0.27, 2.7 + (i % 3) * 0.95, top, 1, 0.2 * ((i % 5) - 2));
    }
  } else if (kind === 'palms') {
    for (const [a, r, s] of [[3.5, 3.0, 1.3], [4.6, 3.9, 1.05], [5.6, 3.2, 1.45]]) put(makePalm(() => 0.35 + a * 0.05), a, r, top, s);
  } else if (kind === 'shells') {
    for (let i = 0; i < 22; i++) put(makeBeachShell(), i * 2.4, 1.9 + (i % 7) * 0.62, top + 0.02, 0.9 + (i % 3) * 0.35, i);
  } else {
    const m = mesh(ico(1.7, 1), toon(0xf4f6ff, { emissive: 0x3a4470 }), 0, top + 1.0, -2.6);
    m.scale.set(1.1, 1, 0.9);
    g.add(m);
    for (let i = 0; i < 6; i++) put(mesh(ico(0.3, 0), toon(0xcfe0ff, { emissive: 0x304070 }), 0, 0, 0), 3.3 + i * 0.6, 3.9, top + 0.15);
  }
  g.userData.top = top;
  return g;
}

/** A wisp of cloud that drifts with its wind (one geometry, a material of its own for the colour). */
export function makeWisp(mat) {
  const g = new THREE.Group();
  for (const [x, r] of [[-0.9, 0.4], [-0.25, 0.62], [0.45, 0.5], [1.05, 0.3]]) { const b = new THREE.Mesh(sph(r, 10, 7), mat); b.position.x = x; b.scale.y = 0.6; g.add(b); }
  return g;
}
