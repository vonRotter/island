import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { mesh, box, cyl, sph, cone, ico, makeCrate, makeBarrel, WOOD, WOOD_DARK } from './island.js';

// The town's own things: the travellers' camp, what is broken and what it is mended with, the long table of the welcome
// dinner, boarded-up doors, parcels, and what the community house and the newcomers' homes get when they are done.

const CANVAS = 0xf3e3c2, CANVAS2 = 0xe0a458, STONE = 0xbdb8cf, ROPE = 0xd9c08a;

const triGeo = (w, h, d) => sharedGeo(`town-tri${w}|${h}|${d}`, () => {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
});

/**
 * The camp's tent: a ridge tent of canvas, open at +z with a flap that swings aside. userData.rig: the flap as a door for
 * homes.js ({ pivot, w, h }).
 */
export function makeCampTent() {
  const g = new THREE.Group();
  const W = 2.9, H = 2.2, D = 2.9, side = Math.hypot(W / 2, H), a = Math.atan2(H, W / 2);
  for (const s of [-1, 1]) {
    const p = mesh(box(side + 0.25, 0.07, D), s < 0 ? CANVAS : 0xead6ae, s * W / 4, H / 2, 0);
    p.rotation.z = -s * a;
    g.add(p);
    const band = mesh(box(side + 0.27, 0.075, 0.5), CANVAS2, s * W / 4, H / 2, -D / 2 + 0.6, false);
    band.rotation.z = -s * a;
    g.add(band);
  }
  g.add(mesh(triGeo(W, H, 0.05), CANVAS, 0, 0, -D / 2)); // the back
  g.add(mesh(triGeo(W - 0.2, H - 0.1, 0.02), 0x3a3048, 0, 0, D / 2 - 0.35, false)); // the dark inside
  g.add(mesh(cyl(0.05, 0.05, D + 0.5, 6), WOOD_DARK, 0, H + 0.02, 0).rotateX(Math.PI / 2));
  for (const z of [-D / 2 - 0.1, D / 2 + 0.1]) g.add(mesh(cyl(0.05, 0.06, H + 0.35, 6), WOOD_DARK, 0, H / 2 + 0.1, z));
  for (const s of [-1, 1]) for (const z of [-D / 2 + 0.2, D / 2 - 0.2]) g.add(mesh(cyl(0.05, 0.03, 0.3, 5), WOOD_DARK, s * (W / 2 + 0.25), 0.1, z, false).rotateZ(-s * 0.5));
  // the flap: a triangle of canvas on the left pole
  const rig = new THREE.Group(), pivot = new THREE.Group();
  const flap = mesh(triGeo(1.3, 1.9, 0.04), CANVAS2, 0.65, 0, 0);
  pivot.add(flap);
  rig.add(pivot);
  rig.position.set(-0.65, 0, D / 2 + 0.02);
  rig.userData = { pivot, w: 1.3, h: 1.6 };
  g.add(rig);
  g.userData.rig = rig;
  return g;
}

/** A log to sit on. */
export function makeLogSeat(len = 1.7) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.26, 0.26, len, 10), WOOD, 0, 0.26, 0).rotateZ(Math.PI / 2));
  for (const s of [-1, 1]) g.add(mesh(cyl(0.2, 0.2, 0.02, 10), 0xf0c890, s * (len / 2 + 0.01), 0.26, 0, false).rotateZ(Math.PI / 2));
  return g;
}

/** The camp fire: a ring of stones, logs, and flames (userData.flames: they flicker, camp.js) with a pot on a tripod. */
export function makeCampFire() {
  const g = new THREE.Group();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; g.add(mesh(ico(0.17, 0), i % 2 ? STONE : 0x9a94b2, Math.cos(a) * 0.58, 0.08, Math.sin(a) * 0.58)); }
  g.add(mesh(cyl(0.5, 0.5, 0.04, 16), 0x4a3a34, 0, 0.03, 0, false));
  for (let i = 0; i < 3; i++) { const l = mesh(cyl(0.07, 0.08, 0.7, 6), WOOD_DARK, 0, 0.14, 0); l.rotation.set(Math.PI / 2, 0, (i / 3) * Math.PI * 2); g.add(l); }
  const flames = new THREE.Group();
  for (const [r, h, c, x, z] of [[0.24, 0.75, 0xff7a2e, 0, 0], [0.15, 0.5, 0xffb03a, 0.12, 0.08], [0.15, 0.45, 0xffb03a, -0.12, 0.05], [0.12, 0.4, 0xffe27a, 0, 0.1]]) flames.add(mesh(cone(r, h, 7), basic(c), x, 0.12 + h / 2, z, false));
  g.add(flames);
  g.userData.flames = flames;
  // the tripod and its pot
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5, p = mesh(cyl(0.03, 0.035, 1.75, 5), WOOD_DARK, Math.cos(a) * 0.36, 0.82, Math.sin(a) * 0.36); p.rotation.set(-Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42, 'XYZ'); g.add(p); }
  g.add(mesh(cyl(0.012, 0.012, 0.5, 4), 0x2b2340, 0, 1.35, 0, false), mesh(sph(0.24, 12, 8), 0x3a3a4a, 0, 1.02, 0), mesh(cyl(0.22, 0.22, 0.05, 12), 0xe08a4a, 0, 1.16, 0, false));
  return g;
}

/** What a newcomer brought along, beside the tent. */
export function makeLuggage(id) {
  const g = new THREE.Group();
  const trunk = (w, h, d, c, x, y, z, r = 0) => { const b = new THREE.Group(); b.add(mesh(box(w, h, d), c, 0, h / 2, 0), mesh(box(w + 0.04, 0.07, d + 0.04), WOOD_DARK, 0, h * 0.68, 0, false), mesh(box(0.14, 0.16, 0.04), COLORS.gold, 0, h * 0.62, d / 2 + 0.03, false)); b.position.set(x, y, z); b.rotation.y = r; g.add(b); };
  if (id === 'pip') {
    trunk(1.0, 0.6, 0.6, 0x5b4fd8, 0, 0, 0, 0.2);
    g.add(mesh(cone(0.3, 0.6, 14), 0xff5d73, 0.05, 0.9, 0), mesh(box(0.08, 0.6, 0.5), 0x5b4fd8, 0.75, 0.3, 0.1).rotateZ(0.25));
  } else if (id === 'hoot') {
    trunk(0.9, 0.5, 0.6, 0x7a4a2e, 0, 0, 0, -0.15);
    [[0x4c8bd6, 0.1], [0xff7a59, -0.08], [0x8ac926, 0.14], [0xffc93c, -0.1]].forEach(([c, r], i) => g.add(mesh(box(0.5, 0.11, 0.38), c, 0, 0.56 + i * 0.12, 0).rotateY(r)));
    g.add(mesh(sph(0.2, 12, 8), 0x4cc9f0, 0.75, 0.32, 0.1), mesh(cyl(0.12, 0.15, 0.12, 8), WOOD_DARK, 0.75, 0.06, 0.1));
  } else if (id === 'coach') {
    trunk(1.1, 0.45, 0.6, 0xff9f1c, 0, 0, 0, 0.1);
    g.add(mesh(sph(0.24, 12, 10), 0xffffff, -0.2, 0.68, 0), mesh(sph(0.2, 12, 10), 0x4cc9f0, 0.72, 0.2, 0.2));
    for (let i = 0; i < 3; i++) g.add(mesh(cone(0.16, 0.34, 10), 0xff5d73, 0.28, 0.62 + i * 0.1, 0));
  } else if (id === 'ulla') { // a chest with wool pouring out, and balls of yarn
    trunk(1.0, 0.5, 0.6, 0x8a63c9, 0, 0, 0, 0.12);
    for (const [x, z, r] of [[-0.25, 0, 0.2], [0.05, 0.05, 0.24], [0.3, -0.04, 0.18]]) g.add(mesh(sph(r, 10, 8), 0xfff6e6, x, 0.6, z));
    g.add(mesh(sph(0.19, 12, 8), 0x4cc9f0, 0.75, 0.19, 0.15), mesh(sph(0.15, 12, 8), 0xffd23f, 0.62, 0.15, 0.45));
  } else if (id === 'asta') { // a satchel, a roll of maps, and a globe of the world
    trunk(0.8, 0.5, 0.35, 0xa8663a, 0, 0, 0, -0.1);
    for (const [y, c] of [[0.62, 0xfff3dc], [0.75, 0xe2c88a]]) g.add(mesh(cyl(0.07, 0.07, 1.0, 9), c, 0, y, 0).rotateZ(Math.PI / 2));
    g.add(mesh(sph(0.24, 14, 10), 0x4c9be0, 0.75, 0.42, 0.1), mesh(sph(0.14, 8, 6), 0x6fbf5a, 0.8, 0.5, 0.2), mesh(cyl(0.14, 0.17, 0.12, 10), WOOD_DARK, 0.75, 0.06, 0.1), mesh(cyl(0.03, 0.03, 0.2, 6), WOOD_DARK, 0.75, 0.15, 0.1));
  } else {
    // Mumble: one bundle on a stick, and a radish
    g.add(mesh(cyl(0.03, 0.03, 1.4, 5), WOOD_DARK, 0, 0.5, 0).rotateZ(0.9), mesh(sph(0.28, 10, 8), 0xff5d73, -0.5, 0.3, 0), mesh(sph(0.12, 8, 6), 0xff4f6d, 0.4, 0.12, 0.25), mesh(cone(0.07, 0.18, 6), 0x58b947, 0.4, 0.28, 0.25, false));
  }
  return g;
}

/** Boards nailed across a door or a window (w wide, h high), on the +z face. */
export function makeBoards(w = 1.4, h = 1.8) {
  const g = new THREE.Group();
  for (const [y, r] of [[h * 0.28, 0.1], [h * 0.6, -0.13], [h * 0.9, 0.06]]) {
    const p = new THREE.Group();
    p.add(mesh(box(w + 0.35, 0.24, 0.07), WOOD, 0, 0, 0));
    for (const s of [-1, 1]) p.add(mesh(cyl(0.035, 0.035, 0.03, 6), 0x5a4a3a, s * (w / 2 + 0.05), 0, 0.05, false).rotateX(Math.PI / 2));
    p.position.y = y;
    p.rotation.z = r;
    g.add(p);
  }
  return g;
}

/** A ladder leaning on a wall behind it (-z), with a stack of planks at its foot. */
export function makeLadder(h = 2.9) {
  const g = new THREE.Group(), l = new THREE.Group();
  for (const s of [-0.26, 0.26]) l.add(mesh(box(0.08, h, 0.08), WOOD_DARK, s, h / 2, 0));
  for (let y = 0.3; y < h - 0.1; y += 0.36) l.add(mesh(box(0.5, 0.06, 0.06), WOOD, 0, y, 0, false));
  l.rotation.x = -0.24;
  g.add(l);
  return g;
}

/** A hole in a roof: dark, with broken laths round it. Lies on the slope (rotate it to fit). */
export function makeRoofHole(w = 1.1, d = 0.8) {
  const g = new THREE.Group();
  const hole = mesh(cyl(0.5, 0.5, 0.05, 9), 0x2b2333, 0, 0.02, 0, false);
  hole.scale.set(w, 1, d);
  g.add(hole);
  [[-0.42, -0.2, 0.5], [0.4, 0.15, -0.4], [0.05, 0.32, 1.2], [-0.15, -0.3, -0.9]].forEach(([x, z, r], i) => { const p = mesh(box(0.5, 0.05, 0.13), i % 2 ? WOOD : WOOD_DARK, x * w, 0.07, z * d * 1.3); p.rotation.set(0.12, r, 0.2 * (i % 2 ? 1 : -1)); g.add(p); });
  return g;
}

/** New planks where the hole was. */
export function makeRoofPatch(w = 1.1, d = 0.8) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) g.add(mesh(box(w * 1.15, 0.05, d * 0.27), i % 2 ? 0xd9a066 : 0xe2b27a, (i % 2 ? 0.04 : -0.03), 0.04, (i - 1.5) * d * 0.28));
  return g;
}

/** Keeper Bram's lamp box: the switches for the island's lamps, on a post with a little roof. */
export function makeLampBox() {
  const g = new THREE.Group();
  g.add(mesh(box(0.16, 1.0, 0.16), WOOD_DARK, 0, 0.5, 0), mesh(box(0.8, 0.75, 0.32), 0x2e5a8f, 0, 1.3, 0), mesh(box(0.96, 0.1, 0.48), 0x24487a, 0, 1.72, 0.02), mesh(box(0.66, 0.58, 0.04), 0xf3e8d2, 0, 1.3, 0.17, false));
  const bulbs = [];
  for (let i = 0; i < 6; i++) { const b = mesh(sph(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0x5d6478 }), -0.2 + (i % 3) * 0.2, 1.42 - Math.floor(i / 3) * 0.24, 0.2, false); g.add(b); bulbs.push(b); }
  g.userData.bulbs = bulbs;
  return g;
}

/** Two planks gone from the pier: dark gaps with broken ends (nobody falls in: you step over). */
export function makeBrokenPlanks(w = 2.6) {
  const g = new THREE.Group();
  for (const z of [-0.55, 0.5]) {
    g.add(mesh(box(w, 0.03, 0.42), 0x1f3a55, 0, 0.02, z, false));
    for (const s of [-1, 1]) { const p = mesh(box(0.5, 0.09, 0.36), WOOD_DARK, s * (w / 2 - 0.22), 0.05, z); p.rotation.set(0, s * 0.18, s * 0.16); g.add(p); }
  }
  const loose = mesh(box(1.7, 0.09, 0.32), WOOD, 0.3, 0.1, 1.25);
  loose.rotation.y = 0.5;
  g.add(loose);
  return g;
}

/** A stretch of fence that blew over, lying in the grass. */
export function makeFallenFence() {
  const g = new THREE.Group();
  for (const x of [-0.8, 0.1, 0.9]) { const p = mesh(box(0.14, 1.0, 0.14), WOOD_DARK, x, 0.1, 0); p.rotation.x = Math.PI / 2 - 0.1; g.add(p); }
  for (const z of [-0.2, 0.2]) { const r = mesh(box(2.2, 0.1, 0.12), WOOD, 0, 0.2, z); r.rotation.y = 0.05; g.add(r); }
  return g;
}

/** Water that spurts out of a clogged pipe: a puddle, a bent pipe and drops (userData.drops: they hop, upkeep.js). */
export function makeLeakyPipe() {
  const g = new THREE.Group();
  const puddle = mesh(cyl(0.95, 0.95, 0.03, 18), toon(0x56c6f0, { transparent: true, opacity: 0.85 }), 0, 0.03, 0.2, false);
  g.add(puddle);
  g.add(mesh(cyl(0.11, 0.11, 0.8, 10), 0x9a94b2, -0.1, 0.35, 0), mesh(cyl(0.15, 0.15, 0.12, 10), 0x7a7494, -0.1, 0.72, 0), mesh(cyl(0.11, 0.11, 0.5, 10), 0x9a94b2, 0.12, 0.78, 0).rotateZ(Math.PI / 2));
  const drops = new THREE.Group();
  for (let i = 0; i < 5; i++) drops.add(mesh(sph(0.07, 6, 5), basic(0xbff0ff), 0, 0, 0, false));
  drops.position.set(0.4, 0.78, 0);
  g.add(drops);
  g.userData.drops = drops;
  return g;
}

/** Black smoke marks and a crooked pipe: the café's stove is out. */
export function makeSootyStove() {
  const g = new THREE.Group();
  const soot = mesh(cyl(0.42, 0.42, 0.02, 12), 0x2b2333, 0, 0.01, 0, false);
  g.add(soot, mesh(cyl(0.12, 0.12, 0.7, 10), 0x5a5a6a, 0.2, 0.3, 0).rotateZ(0.8), mesh(ico(0.14, 0), STONE, -0.25, 0.1, 0.1), mesh(ico(0.1, 0), 0x9a94b2, -0.05, 0.08, 0.25));
  return g;
}

/** A heap of driftwood and seaweed to clear away. */
export function makeDriftHeap(k = 0) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) { const p = mesh(cyl(0.07, 0.09, 0.9 - i * 0.1, 6), i % 2 ? 0xb8a898 : 0x9a8878, (i - 1.5) * 0.12, 0.12 + (i % 2) * 0.1, (i % 3) * 0.12 - 0.1); p.rotation.set(Math.PI / 2, 0, i * 0.9 + k); g.add(p); }
  for (let i = 0; i < 3; i++) { const s = mesh(sph(0.2, 8, 6), 0x3f8a5a, Math.cos(i * 2.1 + k) * 0.35, 0.07, Math.sin(i * 2.1 + k) * 0.3); s.scale.set(1.3, 0.35, 0.8); g.add(s); }
  return g;
}

/** A parcel with string, for the notice board's errands. */
export function makeParcel(color = 0xd9a066) {
  const g = new THREE.Group();
  g.add(mesh(box(0.42, 0.3, 0.34), color, 0, 0.15, 0), mesh(box(0.44, 0.31, 0.05), 0xff5d73, 0, 0.155, 0, false), mesh(box(0.05, 0.31, 0.36), 0xff5d73, 0, 0.155, 0, false));
  for (const s of [-1, 1]) { const b = mesh(sph(0.07, 8, 6), 0xff5d73, s * 0.08, 0.34, 0, false); b.scale.set(1.3, 0.6, 0.6); g.add(b); }
  return g;
}

/** The long table on the lawn, laid for the welcome dinner (len along x). userData.candles light up (M.lamp-like). */
export function makeLongTable(len = 5) {
  const g = new THREE.Group();
  g.add(mesh(box(len, 0.1, 1.15), WOOD, 0, 0.78, 0), mesh(box(len + 0.04, 0.03, 0.62), 0xfff6e4, 0, 0.845, 0, false));
  for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) g.add(mesh(box(0.12, 0.75, 0.12), WOOD_DARK, s * (len / 2 - 0.25), 0.38, z));
  const n = Math.round(len);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (len / n);
    for (const z of [-0.36, 0.36]) g.add(mesh(cyl(0.17, 0.14, 0.03, 14), 0xffffff, x, 0.86, z, false), mesh(cyl(0.05, 0.045, 0.12, 8), 0x9fdcff, x + 0.24, 0.9, z, false));
  }
  // the food: a pie, a bowl of carrots, bread and a jug of flowers
  g.add(mesh(cyl(0.24, 0.19, 0.1, 16), 0xe2b06a, -0.5, 0.91, 0), mesh(cyl(0.2, 0.2, 0.03, 16), 0xff9f1c, -0.5, 0.97, 0, false));
  g.add(mesh(cyl(0.22, 0.14, 0.12, 14), 0x4cc9f0, 0.55, 0.92, 0));
  for (let i = 0; i < 4; i++) g.add(mesh(cone(0.05, 0.24, 6), 0xff8c2a, 0.47 + i * 0.055, 1.02, (i % 2 ? 0.05 : -0.05), false).rotateZ(Math.PI + 0.5 - i * 0.3));
  const bread = mesh(sph(0.16, 10, 8), 0xc98a4a, -1.45, 0.93, 0); bread.scale.set(1.7, 0.7, 0.8); g.add(bread);
  g.add(mesh(cyl(0.09, 0.12, 0.24, 10), 0xffffff, 1.45, 0.97, 0));
  for (let i = 0; i < 5; i++) g.add(mesh(sph(0.07, 8, 6), [0xff7eb6, 0xffd23f, 0x9b82ff, 0xff7a59, 0xffffff][i], 1.45 + Math.cos(i * 1.26) * 0.1, 1.17 + (i % 2) * 0.05, Math.sin(i * 1.26) * 0.1, false));
  if (len > 6) for (const s of [-1, 1]) { // a big one: two more pies, soup and a cabbage each way
    g.add(mesh(cyl(0.24, 0.19, 0.1, 16), 0xe2b06a, s * 2.7, 0.91, 0), mesh(cyl(0.2, 0.2, 0.03, 16), s > 0 ? 0xd94a6a : 0x7a4fb0, s * 2.7, 0.97, 0, false));
    g.add(mesh(cyl(0.24, 0.15, 0.16, 14), 0xffffff, s * 3.45, 0.94, 0), mesh(cyl(0.21, 0.21, 0.02, 14), s > 0 ? 0xff9f4a : 0x9cc957, s * 3.45, 1.02, 0, false));
  }
  const candles = [];
  for (const x of [-2.0, 0, 2.0]) { g.add(mesh(cyl(0.035, 0.035, 0.2, 6), 0xfff6e4, x, 0.95, 0, false)); const f = mesh(cone(0.045, 0.14, 6), basic(0xffd27a), x, 1.12, 0, false); g.add(f); candles.push(f); }
  g.userData.candles = candles;
  return g;
}

/** A stool with a cushion. */
export function makeStool() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.3, 0.26, 0.2, 12), WOOD, 0, 0.1, 0), mesh(cyl(0.31, 0.31, 0.07, 14), 0xe8736a, 0, 0.225, 0));
  return g;
}

/** A string of paper lanterns between two posts, len apart. */
export function makeLanterns(len = 9) {
  const g = new THREE.Group(), n = Math.round(len), y = (k) => 2.75 - Math.sin(k * Math.PI) * 0.55, pts = [];
  for (const s of [-1, 1]) g.add(mesh(cyl(0.06, 0.08, 2.85, 8), WOOD_DARK, (s * len) / 2, 1.42, 0), mesh(sph(0.11, 10, 8), 0xffd23f, (s * len) / 2, 2.9, 0));
  for (let i = 0; i <= 24; i++) pts.push(new THREE.Vector3((i / 24 - 0.5) * len, y(i / 24), 0));
  const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 5), toon(0x6a4a36));
  g.add(rope);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, c = [0xff8f6a, 0xffd27a, 0x9fd6ff, 0xffa6cf, 0xb8f0a0][i % 5], b = mesh(sph(0.19, 14, 10), basic(c), (k - 0.5) * len, y(k) - 0.24, 0, false);
    b.scale.y = 1.15;
    g.add(b, mesh(cyl(0.07, 0.07, 0.05, 8), WOOD_DARK, (k - 0.5) * len, y(k) - 0.03, 0, false));
  }
  return g;
}

/** Pip's launch pad before the rocket is built: crates and pieces under a tarpaulin (as wide as the rocket's foot). */
export function makeRocketCrates() {
  const g = new THREE.Group();
  const a = makeCrate(), b = makeCrate(), c = makeCrate();
  a.position.set(-0.45, 0, 0.2); b.position.set(0.45, 0, -0.1); b.rotation.y = 0.4; c.position.set(0, 0.75, 0); c.rotation.y = 0.8;
  g.add(a, b, c);
  const tarp = mesh(cone(1.05, 0.7, 7), 0x7a8fb8, 0, 1.55, 0);
  tarp.scale.y = 0.6;
  g.add(tarp, mesh(cyl(0.02, 0.02, 1.9, 4), ROPE, 0.4, 0.95, 0.62, false).rotateZ(0.3));
  return g;
}

/** Scaffolding before a wall that is being mended (w wide, h high), a step out on +z. */
export function makeScaffold(w = 3, h = 3.4) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) g.add(mesh(cyl(0.06, 0.07, h, 6), WOOD_DARK, s * w / 2, h / 2, 0));
  for (const y of [h * 0.48, h * 0.94]) g.add(mesh(box(w + 0.4, 0.08, 0.5), WOOD, 0, y, 0));
  const x = mesh(box(Math.hypot(w, h * 0.46), 0.06, 0.05), WOOD, 0, h * 0.24, 0.02, false);
  x.rotation.z = Math.atan2(h * 0.46, w);
  g.add(x);
  // boards and a bucket at its foot, as wide as it is: you see what stops you
  for (let i = 0; i < 3; i++) g.add(mesh(box(w + 0.36 - i * 0.03, 0.14, 0.64), i % 2 ? WOOD_DARK : WOOD, i * 0.05, 0.08 + i * 0.15, 0));
  g.add(mesh(cyl(0.2, 0.15, 0.3, 10), 0x7a7fa8, w * 0.3, 0.64, 0));
  return g;
}

/** What the community house gets, room by room: banners and lit windows, a kitchen porch with a pot, and its bell. */
export function makeHouseHall(mat) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) for (const y of [2.0, 3.9]) g.add(mesh(box(0.56, 0.72, 0.06), WOOD_DARK, s * 2.6 + s * 0.55, y, 1.02, false), mesh(box(0.42, 0.58, 0.08), mat, s * 2.6 + s * 0.55, y, 1.03, false));
  g.add(mesh(box(2.6, 0.62, 0.08), 0xfff3dc, 0, 3.95, 0.86), mesh(box(2.7, 0.08, 0.12), WOOD_DARK, 0, 4.28, 0.86, false));
  [0xff5d73, 0xffc93c, 0x3ddc97, 0x4cc9f0, 0x9b5de5].forEach((c, i) => g.add(mesh(cyl(0.15, 0.15, 0.03, 12), c, -0.9 + i * 0.45, 3.95, 0.92, false).rotateX(Math.PI / 2)));
  return g;
}
export function makeHouseKitchen() {
  const g = new THREE.Group();
  g.add(mesh(box(1.5, 0.75, 0.7), WOOD, 0, 0.38, 0), mesh(box(1.7, 0.1, 0.9), 0xfff6e4, 0, 0.8, 0));
  g.add(mesh(cyl(0.3, 0.25, 0.36, 14), 0x3a3a4a, -0.3, 1.03, 0), mesh(cyl(0.27, 0.27, 0.04, 14), 0xe08a4a, -0.3, 1.2, 0, false));
  for (let i = 0; i < 3; i++) g.add(mesh(cyl(0.13, 0.09, 0.09, 12), 0x4cc9f0, 0.4, 0.89 + i * 0.07, 0, false));
  for (const s of [-1, 1]) g.add(mesh(cyl(0.045, 0.045, 1.5, 6), WOOD_DARK, s * 0.78, 1.55, -0.3));
  for (let i = 0; i < 4; i++) { const a = mesh(box(0.45, 0.06, 1.1), i % 2 ? 0xffffff : 0x3ddc97, -0.66 + i * 0.44, 2.3, 0.05); a.rotation.x = 0.28; g.add(a); }
  return g;
}
export function makeHouseBell() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) g.add(mesh(box(0.16, 1.5, 0.3), WOOD_DARK, s * 0.62, 0.75, 0));
  g.add(mesh(box(1.6, 0.16, 0.36), WOOD_DARK, 0, 1.52, 0));
  const bell = new THREE.Group();
  bell.add(mesh(cone(0.44, 0.62, 14), COLORS.gold, 0, -0.42, 0), mesh(sph(0.17, 10, 8), COLORS.gold, 0, -0.14, 0), mesh(sph(0.09, 8, 6), 0x8a5a32, 0, -0.76, 0, false));
  bell.position.y = 1.42;
  g.add(bell);
  g.userData.bell = bell;
  return g;
}

/** A flag on a stick to run round (Coach Bo's course). */
export function makeRunFlag(color = 0xff9f1c) {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.05, 0.06, 1.9, 6), 0xffffff, 0, 0.95, 0), mesh(box(0.7, 0.45, 0.04), color, 0.38, 1.62, 0));
  return g;
}

export { makeCrate, makeBarrel };
