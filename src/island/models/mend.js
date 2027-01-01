import * as THREE from 'three';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { glyphMaterial } from '../../core/edu.js';
import { mesh, box, cyl, sph, cone, WOOD, WOOD_DARK } from './island.js';

// The things people leave at the workshop (mend.js), each built of parts. A part's origin is where it sits in the finished thing, so
// that a part at its own place is at (0, 0, 0). The first part stays on the bench; the others go on in the order they stand
// here, and come off the other way round: what lies in front or on top is later.

const BRASS = 0xd9a441, STEEL = 0xb9b4cc, INK = COLORS.ink, CREAM = 0xfff3dc, RED = 0xe2574c;
const torus = (r, k, seg = 20) => sharedGeo(`mend-t${r}|${k}|${seg}`, () => new THREE.TorusGeometry(r, k, 7, seg));
const glass = (c = 0xbfeaff, o = 0.45) => toon(c, { transparent: true, opacity: o });
/** A cog standing up, its face to +z. */
function cog(r, c = BRASS, teeth = 9) {
  const g = new THREE.Group();
  g.add(mesh(cyl(r * 0.82, r * 0.82, 0.05, 18), c, 0, 0, 0).rotateX(Math.PI / 2), mesh(cyl(r * 0.25, r * 0.25, 0.07, 10), INK, 0, 0, 0, false).rotateX(Math.PI / 2));
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * Math.PI * 2; g.add(mesh(box(r * 0.3, r * 0.3, 0.05), c, Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88, 0, false).rotateZ(a)); }
  return g;
}
function coil(r, h, turns = 5, c = STEEL) {
  const pts = Array.from({ length: turns * 10 + 1 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, (i / (turns * 10)) * h, Math.sin(a) * r); });
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 14, 0.016, 5), c);
}
/** A dial with strokes round the edge, its face to +z. */
function dial(r, c = CREAM) {
  const g = new THREE.Group();
  g.add(mesh(cyl(r, r, 0.03, 24), c, 0, 0, 0).rotateX(Math.PI / 2));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.add(mesh(box(0.014, i % 3 ? 0.03 : 0.055, 0.01), INK, Math.sin(a) * r * 0.82, Math.cos(a) * r * 0.82, 0.02, false).rotateZ(-a)); }
  return g;
}
const hand = (l, a, c = INK) => { const g = new THREE.Group(); g.add(mesh(box(0.025, l, 0.015), c, 0, l / 2, 0, false)); g.rotation.z = a; return g; };
const G = (...list) => { const g = new THREE.Group(); g.add(...list); return g; };
/** Move a part's own pieces: at(x, y, z, ...pieces). */
const at = (x, y, z, ...list) => { const g = G(...list); g.position.set(x, y, z); return g; };
/** A wind-up key, its bow to +x. */
const key = (c = BRASS) => G(mesh(cyl(0.02, 0.02, 0.16, 8), c, 0.06, 0, 0).rotateZ(Math.PI / 2), mesh(torus(0.05, 0.016), c, 0.16, 0.045, 0), mesh(torus(0.05, 0.016), c, 0.16, -0.045, 0));

/** thing -> [[part, builder], ...] (the broken one and what mends it: mend.js THINGS). */
export const PARTS = {
  cuckoo: [
    ['house', () => G(mesh(box(0.52, 0.5, 0.26), WOOD_DARK, 0, 0.25, 0), mesh(box(0.42, 0.06, 0.34), WOOD, -0.15, 0.58, 0).rotateZ(0.62), mesh(box(0.42, 0.06, 0.34), WOOD, 0.15, 0.58, 0).rotateZ(-0.62))],
    ['cog', () => at(-0.09, 0.2, 0.16, cog(0.11), at(0.17, 0.05, 0, cog(0.075, STEEL, 7)))],
    ['bird', () => at(0, 0.45, 0.17, mesh(sph(0.065, 10, 8), 0x4cc9f0, 0, 0, 0), mesh(sph(0.05, 10, 8), 0x4cc9f0, 0, 0.07, 0.03), mesh(cone(0.02, 0.05, 6), 0xff9f1c, 0, 0.07, 0.09, false).rotateX(Math.PI / 2))],
    ['dial', () => at(0, 0.21, 0.21, dial(0.16))],
    ['hands', () => at(0, 0.21, 0.24, hand(0.13, 0.7), hand(0.09, -1.3), mesh(sph(0.02, 8, 6), BRASS, 0, 0, 0.01, false))],
    ['door', () => at(0, 0.44, 0.27, mesh(box(0.17, 0.17, 0.03), RED, 0, 0, 0), mesh(sph(0.014, 6, 5), BRASS, 0.05, 0, 0.02, false))],
  ],
  lantern: [
    ['foot', () => G(mesh(cyl(0.2, 0.24, 0.07, 16), INK, 0, 0.035, 0), ...[0, 1, 2, 3].map((i) => mesh(cyl(0.012, 0.012, 0.44, 6), INK, Math.cos(i * 1.57 + 0.78) * 0.2, 0.28, Math.sin(i * 1.57 + 0.78) * 0.2, false)))],
    ['tank', () => at(0, 0.13, 0, mesh(cyl(0.14, 0.16, 0.12, 16), BRASS, 0, 0, 0))],
    ['wick', () => at(0, 0.24, 0, mesh(cyl(0.05, 0.05, 0.04, 12), STEEL, 0, -0.02, 0), mesh(cyl(0.018, 0.018, 0.1, 7), CREAM, 0, 0.04, 0), mesh(sph(0.03, 8, 6), 0xff9f1c, 0, 0.1, 0, false))],
    ['glass', () => at(0, 0.34, 0, mesh(cyl(0.11, 0.13, 0.28, 16), glass(), 0, 0, 0, false))],
    ['cap', () => at(0, 0.53, 0, mesh(cone(0.24, 0.14, 16), INK, 0, 0.03, 0), mesh(cyl(0.06, 0.08, 0.08, 12), INK, 0, 0.12, 0))],
    ['ring', () => at(0, 0.75, 0, mesh(torus(0.1, 0.015), BRASS, 0, 0, 0))],
  ],
  musicbox: [
    ['box', () => G(mesh(box(0.6, 0.06, 0.4), 0xc9688f, 0, 0.03, 0), ...[-1, 1].map((s) => mesh(box(0.04, 0.24, 0.4), 0xff8fb8, s * 0.28, 0.14, 0)), mesh(box(0.6, 0.24, 0.04), 0xff8fb8, 0, 0.14, -0.18), mesh(box(0.6, 0.1, 0.04), 0xff8fb8, 0, 0.07, 0.18))],
    ['drum', () => at(0, 0.15, 0.02, mesh(cyl(0.07, 0.07, 0.42, 14), BRASS, 0, 0, 0).rotateZ(Math.PI / 2), ...Array.from({ length: 9 }, (_, i) => mesh(sph(0.012, 5, 4), INK, -0.17 + i * 0.042, 0.05 + (i % 3) * 0.008, 0.045, false)))],
    ['comb', () => at(0, 0.21, 0.11, mesh(box(0.42, 0.015, 0.05), STEEL, 0, 0, 0.05), ...Array.from({ length: 9 }, (_, i) => mesh(box(0.025, 0.012, 0.1), STEEL, -0.18 + i * 0.045, 0, 0, false)))],
    ['plate', () => at(0, 0.27, 0, mesh(box(0.56, 0.025, 0.36), CREAM, 0, 0, 0), mesh(cyl(0.1, 0.1, 0.02, 16), BRASS, 0, 0.02, 0))],
    ['dancer', () => at(0, 0.3, 0, mesh(cyl(0.012, 0.012, 0.1, 6), BRASS, 0, 0.05, 0), mesh(cone(0.1, 0.12, 12), 0xffffff, 0, 0.14, 0), mesh(sph(0.04, 10, 8), 0xffc9a0, 0, 0.24, 0), mesh(sph(0.022, 8, 6), 0x8a4a3a, 0, 0.285, 0))],
    ['key', () => at(0.3, 0.13, 0, key())],
  ],
  robot: [
    ['legs', () => G(...[-1, 1].map((s) => G(mesh(box(0.13, 0.05, 0.2), INK, s * 0.1, 0.025, 0.02), mesh(cyl(0.035, 0.035, 0.13, 8), STEEL, s * 0.1, 0.11, 0))), mesh(box(0.34, 0.04, 0.22), STEEL, 0, 0.18, 0))],
    ['battery', () => at(0, 0.28, 0, mesh(cyl(0.07, 0.07, 0.15, 14), 0x3ddc97, 0, 0, 0), mesh(cyl(0.025, 0.025, 0.03, 8), BRASS, 0, 0.09, 0))],
    ['body', () => at(0, 0.34, 0, mesh(box(0.34, 0.28, 0.24), 0x4cc9f0, 0, 0, 0), ...[0xff5d73, 0xffc93c, 0x3ddc97].map((c, i) => mesh(sph(0.024, 8, 6), c, -0.08 + i * 0.08, -0.03, 0.125, false)))],
    ['arms', () => at(0, 0.38, 0, ...[-1, 1].map((s) => G(mesh(cyl(0.03, 0.03, 0.22, 8), STEEL, s * 0.22, -0.06, 0).rotateZ(s * 0.25), mesh(sph(0.05, 8, 6), RED, s * 0.255, -0.18, 0))))],
    ['head', () => at(0, 0.59, 0, mesh(box(0.24, 0.19, 0.2), STEEL, 0, 0, 0), ...[-1, 1].map((s) => mesh(sph(0.035, 8, 6), 0xfff1a8, s * 0.055, 0.02, 0.1, false)), mesh(box(0.1, 0.02, 0.01), INK, 0, -0.055, 0.105, false))],
    ['aerial', () => at(0, 0.69, 0, mesh(cyl(0.01, 0.01, 0.15, 5), INK, 0, 0.07, 0), mesh(sph(0.03, 8, 6), RED, 0, 0.16, 0))],
  ],
  compass: [
    ['bowl', () => G(mesh(cyl(0.27, 0.22, 0.13, 24), BRASS, 0, 0.065, 0), mesh(cyl(0.24, 0.24, 0.01, 24), 0x2b2340, 0, 0.131, 0, false))],
    ['rose', () => at(0, 0.15, 0, mesh(cyl(0.22, 0.22, 0.012, 24), CREAM, 0, 0, 0), ...['N', 'E', 'S', 'W'].map((c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), glyphMaterial(c, { fg: i ? '#2b2340' : '#e2574c', stroke: '#fff3dc' })); m.rotation.x = -Math.PI / 2; m.position.set([0, 0.16, 0, -0.16][i], 0.012, [-0.16, 0, 0.16, 0][i]); return m; }))],
    ['pin', () => at(0, 0.185, 0, mesh(cyl(0.012, 0.018, 0.06, 8), STEEL, 0, 0, 0))],
    ['needle', () => at(0, 0.215, 0, mesh(cone(0.03, 0.15, 4), RED, 0, 0, -0.075).rotateX(-Math.PI / 2), mesh(cone(0.03, 0.15, 4), 0xffffff, 0, 0, 0.075).rotateX(Math.PI / 2))],
    ['glass', () => at(0, 0.245, 0, mesh(cyl(0.24, 0.24, 0.02, 24), glass(), 0, 0, 0, false))],
    ['rim', () => at(0, 0.25, 0, mesh(torus(0.25, 0.028, 28), BRASS, 0, 0, 0).rotateX(Math.PI / 2))],
  ],
  jackbox: [
    ['box', () => G(...[-1, 1].map((s) => mesh(box(0.04, 0.34, 0.36), 0x9b5de5, s * 0.17, 0.17, 0)), mesh(box(0.38, 0.34, 0.04), 0x8349d0, 0, 0.17, -0.17), mesh(box(0.38, 0.2, 0.04), 0x8349d0, 0, 0.1, 0.17), mesh(sph(0.05, 8, 6), 0xffc93c, 0, 0.1, 0.18, false))],
    ['crank', () => at(0.2, 0.17, 0, mesh(cyl(0.015, 0.015, 0.08, 6), STEEL, 0.03, 0, 0).rotateZ(Math.PI / 2), mesh(cyl(0.015, 0.015, 0.1, 6), STEEL, 0.07, 0.05, 0), mesh(sph(0.03, 8, 6), RED, 0.09, 0.1, 0))],
    ['spring', () => at(0, 0.06, 0, coil(0.09, 0.34))],
    ['head', () => at(0, 0.49, 0, mesh(sph(0.12, 14, 10), 0xffdcb0, 0, 0, 0), mesh(sph(0.03, 8, 6), RED, 0, -0.01, 0.12), ...[-1, 1].map((s) => mesh(sph(0.018, 6, 5), INK, s * 0.045, 0.035, 0.11, false)), mesh(cyl(0.14, 0.16, 0.04, 12), 0xffffff, 0, -0.12, 0))],
    ['hat', () => at(0, 0.6, 0, mesh(cone(0.1, 0.2, 12), 0x3ddc97, 0, 0.07, 0), mesh(sph(0.03, 8, 6), 0xffc93c, 0, 0.18, 0))],
    ['lid', () => at(0, 0.35, -0.19, mesh(box(0.38, 0.34, 0.035), 0xffc93c, 0, 0.17, -0.02).rotateX(-0.35))],
  ],
  stopwatch: [
    ['case', () => G(mesh(cyl(0.3, 0.3, 0.1, 28), STEEL, 0, 0.32, -0.04).rotateX(Math.PI / 2), mesh(cyl(0.25, 0.25, 0.02, 28), INK, 0, 0.32, 0.015, false).rotateX(Math.PI / 2), mesh(box(0.34, 0.05, 0.2), WOOD_DARK, 0, 0.025, -0.02))],
    ['spring', () => at(0.09, 0.4, 0.035, mesh(torus(0.05, 0.01), BRASS, 0, 0, 0, false), mesh(torus(0.075, 0.01), BRASS, 0, 0, 0, false), mesh(torus(0.026, 0.01), BRASS, 0, 0, 0, false))],
    ['cog', () => at(-0.04, 0.29, 0.06, cog(0.13, RED, 10))],
    ['dial', () => at(0, 0.32, 0.1, dial(0.24, 0xffffff))],
    ['hands', () => at(0, 0.32, 0.125, hand(0.19, -0.9, RED), mesh(sph(0.025, 8, 6), INK, 0, 0, 0, false))],
    ['glass', () => at(0, 0.32, 0.15, mesh(cyl(0.25, 0.25, 0.02, 28), glass(), 0, 0, 0, false).rotateX(Math.PI / 2), mesh(torus(0.27, 0.025, 28), STEEL, 0, 0, 0))],
    ['button', () => at(0, 0.66, -0.02, mesh(cyl(0.03, 0.03, 0.07, 8), STEEL, 0, -0.02, 0), mesh(cyl(0.06, 0.06, 0.05, 14), RED, 0, 0.035, 0))],
  ],
  microscope: [
    ['stand', () => G(mesh(box(0.34, 0.06, 0.34), INK, 0, 0.03, 0), mesh(box(0.07, 0.5, 0.07), INK, 0, 0.3, -0.14), mesh(box(0.08, 0.07, 0.2), INK, 0, 0.52, -0.06))],
    ['mirror', () => at(0, 0.11, 0.05, mesh(cyl(0.07, 0.07, 0.02, 16), 0xd9f4ff, 0, 0, 0).rotateX(0.7), mesh(torus(0.075, 0.012), BRASS, 0, 0, 0).rotateX(0.7 - Math.PI / 2))],
    ['table', () => at(0, 0.22, 0.04, mesh(box(0.26, 0.025, 0.24), STEEL, 0, 0, 0))],
    ['slide', () => at(0, 0.245, 0.05, mesh(box(0.2, 0.014, 0.07), glass(0xd9f4ff, 0.7), 0, 0, 0, false), mesh(sph(0.02, 8, 5), 0x3ddc97, 0, 0.01, 0, false))],
    ['tube', () => at(0, 0.5, 0.06, mesh(cyl(0.055, 0.055, 0.28, 14), BRASS, 0, 0, 0))],
    ['lens', () => at(0, 0.335, 0.06, mesh(cyl(0.045, 0.025, 0.07, 14), 0x8fd8ff, 0, 0, 0))],
    ['eyepiece', () => at(0, 0.67, 0.06, mesh(cyl(0.065, 0.04, 0.08, 14), INK, 0, 0, 0))],
  ],
  spinwheel: [
    ['bench', () => G(mesh(box(0.72, 0.05, 0.16), WOOD, 0, 0.2, 0), ...[[-0.3, 0.06], [-0.3, -0.06], [0.3, 0]].map(([x, z]) => mesh(cyl(0.02, 0.025, 0.2, 7), WOOD_DARK, x, 0.1, z)))],
    ['posts', () => at(0.16, 0.34, 0, ...[-1, 1].map((s) => mesh(cyl(0.02, 0.02, 0.28, 7), WOOD_DARK, 0, 0, s * 0.06)))],
    ['wheel', () => at(0.16, 0.47, 0, mesh(torus(0.22, 0.024, 26), WOOD, 0, 0, 0), ...[0, 1, 2].map((i) => mesh(box(0.42, 0.022, 0.02), WOOD_DARK, 0, 0, 0, false).rotateZ(i * 1.047)))],
    ['axle', () => at(0.16, 0.47, 0, mesh(cyl(0.022, 0.022, 0.2, 8), BRASS, 0, 0, 0).rotateX(Math.PI / 2), mesh(sph(0.032, 8, 6), BRASS, 0, 0, 0.1))],
    ['spindle', () => at(-0.25, 0.3, 0, mesh(cyl(0.02, 0.025, 0.16, 7), WOOD_DARK, 0, 0, 0), mesh(cyl(0.05, 0.05, 0.14, 12), 0xffffff, 0, 0.09, 0).rotateX(Math.PI / 2))],
    ['thread', () => at(-0.05, 0.47, 0.03, mesh(cyl(0.008, 0.008, 0.46, 5), RED, 0, 0.06, 0, false).rotateZ(-1.05), mesh(cyl(0.008, 0.008, 0.42, 5), RED, 0, -0.13, 0, false).rotateZ(-1.9))],
  ],
  hare: [
    ['cart', () => G(mesh(box(0.34, 0.05, 0.26), RED, 0, 0.1, 0), ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => mesh(cyl(0.06, 0.06, 0.04, 14), BRASS, x * 0.13, 0.06, z * 0.15).rotateX(Math.PI / 2)))],
    ['cog', () => at(0, 0.21, 0, cog(0.08))],
    ['body', () => at(0, 0.26, 0, mesh(sph(0.15, 14, 10), 0xd9b48a, 0, 0, 0), mesh(sph(0.05, 8, 6), 0xffffff, 0, 0, -0.15))],
    ['key', () => at(0.13, 0.27, 0, key())],
    ['head', () => at(0, 0.46, 0.04, mesh(sph(0.11, 14, 10), 0xd9b48a, 0, 0, 0), mesh(sph(0.02, 6, 5), 0xff8fb8, 0, -0.01, 0.11, false), ...[-1, 1].map((s) => mesh(sph(0.018, 6, 5), INK, s * 0.045, 0.035, 0.1, false)))],
    ['ears', () => at(0, 0.57, 0.03, ...[-1, 1].map((s) => { const e = mesh(cone(0.032, 0.24, 9), 0xd9b48a, s * 0.05, 0.1, 0); e.rotation.z = -s * 0.15; return e; }))],
    ['drum', () => at(0, 0.3, 0.2, mesh(cyl(0.09, 0.09, 0.09, 16), 0x4cc9f0, 0, 0, 0), mesh(cyl(0.085, 0.085, 0.01, 16), CREAM, 0, 0.05, 0, false), ...[-1, 1].map((s) => mesh(cyl(0.008, 0.008, 0.16, 5), WOOD, s * 0.08, 0.1, 0).rotateZ(s * 0.7)))],
  ],
};

const WORN = new Map();
/** A broken part: the same shape, grey and askew (fix puts its own look back). */
export function breakPart(g) {
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.userData.whole = o.material;
    const see = !!o.material.transparent;
    const k = see ? 'see' : 'grey';
    if (!WORN.has(k)) WORN.set(k, toon(0x8d869b, see ? { transparent: true, opacity: 0.6 } : {}));
    o.material = WORN.get(k);
  });
}
export function fixPart(g) { g.traverse((o) => { if (o.userData.whole) { o.material = o.userData.whole; delete o.userData.whole; } }); }

/** The workbench in the middle of the workshop (top at 0.86), with a vice and a jar of screws. */
export function makeMendBench() {
  const g = new THREE.Group();
  g.add(mesh(box(3.0, 0.1, 1.5), WOOD, 0, 0.81, 0));
  for (let i = 1; i < 4; i++) g.add(mesh(box(3.0, 0.004, 0.015), WOOD_DARK, 0, 0.862, -0.75 + i * 0.375, false));
  for (const x of [-1.3, 1.3]) for (const z of [-0.6, 0.6]) g.add(mesh(box(0.13, 0.76, 0.13), WOOD_DARK, x, 0.38, z));
  g.add(mesh(box(0.16, 0.2, 0.2), 0x5b7fa8, -1.3, 0.96, -0.5), mesh(box(0.05, 0.14, 0.2), 0x44618a, -1.16, 1.02, -0.5), mesh(cyl(0.015, 0.015, 0.24, 6), STEEL, -1.06, 0.97, -0.5));
  g.add(mesh(cyl(0.09, 0.09, 0.2, 14), glass(0xd9f4ff, 0.5), 1.25, 0.96, -0.5, false), mesh(cyl(0.08, 0.08, 0.09, 12), BRASS, 1.25, 0.91, -0.5, false), mesh(cyl(0.095, 0.095, 0.03, 14), RED, 1.25, 1.075, -0.5));
  return g;
}
