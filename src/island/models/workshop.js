import * as THREE from 'three';
import { COLORS, sharedGeo } from '../../core/palette.js';
import { mesh, box, cyl, sph, cone, WOOD, WOOD_DARK } from './island.js';

// The old workshop on the little hill east of the museum, with its lookout tower, and two yard decorations.

const INK = COLORS.ink;
const roofGeo = () => sharedGeo('isl5-hangar', () => new THREE.CylinderGeometry(2.3, 2.3, 4.4, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2));

/** A goofy purple bug (beetle), about 0.8 tall. */
function toyBug(color = 0x7b6cf6, s = 1) {
  const g = new THREE.Group();
  const shell = mesh(sph(0.42, 14, 10), color, 0, 0.42, 0);
  shell.scale.set(1, 0.8, 1.1);
  g.add(shell, mesh(sph(0.25, 12, 8), 0xc9a8ff, 0, 0.4, 0.38));
  for (const k of [-1, 1]) {
    g.add(mesh(sph(0.09, 8, 6), 0xffffff, k * 0.12, 0.5, 0.56, false), mesh(sph(0.05, 6, 4), INK, k * 0.12, 0.5, 0.63, false));
    g.add(mesh(box(0.16, 0.03, 0.03), INK, k * 0.12, 0.62, 0.58, false).rotateZ(k * -0.4));
    for (let i = 0; i < 3; i++) g.add(mesh(cyl(0.03, 0.025, 0.24, 5), INK, k * 0.38, 0.16, (i - 1) * 0.2, false).rotateZ(k * 0.9));
  }
  g.scale.setScalar(s);
  return g;
}

/** The workshop: a round-roofed hall with a workbench, wheels and planks inside, and a lookout tower. */
export function makeGarage(M) {
  const g = new THREE.Group();
  // floor slab and back/side walls
  g.add(mesh(box(5.0, 0.2, 4.6), 0xb9b0a0, 0, 0.1, 0));
  g.add(mesh(box(4.6, 2.3, 0.2), 0xfff3dc, 0, 1.25, -2.1));
  for (const s of [-1, 1]) g.add(mesh(box(0.2, 2.3, 4.2), 0xfff3dc, s * 2.2, 1.25, 0));
  // the round roof in stripes
  const roof = mesh(roofGeo(), 0x4cc9f0, 0, 2.4, 0);
  g.add(roof);
  for (const z of [-1.4, 0, 1.4]) g.add(mesh(sharedGeo('isl5-rib', () => new THREE.TorusGeometry(2.32, 0.08, 6, 18, Math.PI)), 0xffc93c, 0, 2.4, z, false));
  // front: a door frame with a sign (a gear)
  for (const s of [-1, 1]) g.add(mesh(box(0.5, 2.4, 0.3), 0xff5d73, s * 2.1, 1.3, 2.2));
  g.add(mesh(box(4.6, 0.4, 0.3), 0xff5d73, 0, 2.5, 2.2));
  const sign = new THREE.Group();
  sign.position.set(0, 3.25, 2.25);
  sign.add(mesh(cyl(0.6, 0.6, 0.12, 20), 0xffffff, 0, 0, 0).rotateX(Math.PI / 2));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; sign.add(mesh(box(0.14, 0.14, 0.1), 0x8a5a32, Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.08, false).rotateZ(a)); }
  sign.add(mesh(cyl(0.34, 0.34, 0.1, 16), 0x8a5a32, 0, 0, 0.08, false).rotateX(Math.PI / 2), mesh(cyl(0.12, 0.12, 0.12, 12), 0xffffff, 0, 0, 0.1, false).rotateX(Math.PI / 2));
  g.add(sign);
  // cart wheels against the wall, and planks on two trestles
  for (const [x, z, r] of [[1.5, -1.8, 0.55], [0.7, -1.85, 0.4]]) {
    const wh = new THREE.Group();
    wh.add(mesh(sharedGeo(`isl5-wheel${r}`, () => new THREE.TorusGeometry(r, 0.07, 6, 18)), WOOD_DARK, 0, 0, 0));
    for (let i = 0; i < 3; i++) wh.add(mesh(box(r * 2, 0.07, 0.06), WOOD, 0, 0, 0, false).rotateZ((i / 3) * Math.PI));
    wh.position.set(x, 0.2 + r, z);
    wh.rotation.x = -0.15;
    g.add(wh);
  }
  const planks = new THREE.Group();
  for (const x of [-0.7, 0.9]) planks.add(mesh(box(0.1, 0.5, 0.7), WOOD_DARK, x, 0.45, 0.3));
  for (let i = 0; i < 3; i++) planks.add(mesh(box(2.4, 0.08, 0.2), i === 1 ? 0xc68a52 : WOOD, 0.1, 0.74, 0.08 + i * 0.23));
  g.add(planks);
  g.userData.planks = planks; // (your workbench stands there once the workshop is open: mend.js)
  // workbench with a wrench
  g.add(mesh(box(1.2, 0.6, 0.5), WOOD, -1.5, 0.5, -1.6), mesh(box(0.5, 0.06, 0.1), 0x9a94b2, -1.5, 0.83, -1.55, false));
  // lamps by the door (lit at night)
  for (const s of [-1, 1]) g.add(mesh(sph(0.14, 8, 6), M.lamp, s * 2.1, 2.2, 2.42, false));
  // the lookout tower with a flag
  const tower = new THREE.Group();
  tower.position.set(3.4, 0, -0.6);
  for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) tower.add(mesh(cyl(0.07, 0.09, 3.2, 6), WOOD_DARK, x, 1.6, z));
  tower.add(mesh(box(1.3, 0.14, 1.3), WOOD, 0, 3.2, 0));
  // rails between the legs: you stop at the tower's side, and you see it (no invisible wall between the legs)
  for (const y of [0.45, 1.2]) for (const s of [-1, 1]) tower.add(mesh(box(0.9, 0.08, 0.06), WOOD, 0, y, s * 0.45), mesh(box(0.06, 0.08, 0.9), WOOD, s * 0.45, y, 0));
  for (const s of [-1, 1]) tower.add(mesh(box(1.3, 0.4, 0.06), WOOD, 0, 3.45, s * 0.62), mesh(box(0.06, 0.4, 1.3), WOOD, s * 0.62, 3.45, 0));
  tower.add(mesh(cyl(0.03, 0.03, 1.3, 5), WOOD_DARK, 0.5, 4.0, 0.5));
  const flag = mesh(box(0.6, 0.36, 0.03), 0xffc93c, 0.82, 4.45, 0.5);
  tower.add(flag);
  g.add(tower);
  return g;
}

// ---------- decorations ----------

export const DECO5 = new Set(['bugPlush', 'pillowFort', 'tinyBlanket', 'slate']);

export function makeDeco5(id) {
  const g = new THREE.Group();
  if (id === 'pillowFort') { // a ring of stacked pillows with a blanket roof and a tiny flag
    const cols = [0xff9fd0, 0x8fd8ff, 0xffe47a, 0xc9a8ff, 0x9ff0c8];
    for (let i = 0; i < 7; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      for (let k = 0; k < 2; k++) {
        const p = mesh(box(0.55, 0.22, 0.36), cols[(i + k) % cols.length], Math.cos(a) * 0.62, 0.12 + k * 0.23, Math.sin(a) * 0.62);
        p.rotation.y = -a + (k ? 0.2 : 0);
        g.add(p);
      }
    }
    g.add(mesh(cone(0.85, 0.5, 8), 0xff5d73, 0, 0.75, 0));
    g.add(mesh(cyl(0.02, 0.02, 0.5, 5), INK, 0, 1.2, 0, false), mesh(box(0.26, 0.16, 0.02), 0xffd23f, 0.13, 1.36, 0, false));
  } else if (id === 'tinyBlanket') { // the first cloth off the loom, folded over a little rail
    for (const s of [-1, 1]) g.add(mesh(cyl(0.05, 0.05, 0.9, 7), WOOD_DARK, s * 0.55, 0.45, 0), mesh(box(0.12, 0.08, 0.6), WOOD_DARK, s * 0.55, 0.04, 0));
    g.add(mesh(cyl(0.045, 0.045, 1.2, 7), WOOD, 0, 0.88, 0).rotateZ(Math.PI / 2));
    [0xe8433a, 0xffd23f, 0x4fae5a, 0x3f8fe0, 0x8a5cc8, 0xff8fc0].forEach((c, i) => { for (const s of [-1, 1]) g.add(mesh(box(0.15, 0.62, 0.05), c, -0.375 + i * 0.15, 0.6, s * 0.09, false)); g.add(mesh(box(0.15, 0.05, 0.22), c, -0.375 + i * 0.15, 0.93, 0, false)); });
  } else if (id === 'slate') { // a pupil's slate on a stand: a round face in chalk, and a stub of chalk
    const s = new THREE.Group();
    s.add(mesh(box(0.95, 0.75, 0.06), WOOD, 0, 0, 0), mesh(box(0.8, 0.6, 0.07), 0x35524a, 0, 0, 0.005, false));
    const face = mesh(new THREE.TorusGeometry(0.2, 0.014, 6, 24), 0xffffff, 0, 0, 0.045, false);
    face.scale.set(1.05, 0.9, 1);
    const smile = mesh(new THREE.TorusGeometry(0.1, 0.013, 6, 12, Math.PI), 0xffffff, 0, -0.02, 0.045, false);
    smile.rotation.z = Math.PI;
    s.add(face, smile, mesh(box(0.03, 0.06, 0.01), 0xffffff, -0.07, 0.06, 0.045, false), mesh(box(0.03, 0.06, 0.01), 0xffffff, 0.07, 0.06, 0.045, false));
    s.position.set(0, 0.45, 0);
    s.rotation.x = -0.22;
    g.add(s, mesh(box(0.9, 0.08, 0.34), WOOD_DARK, 0, 0.04, 0.04), mesh(box(0.08, 0.55, 0.06), WOOD_DARK, 0, 0.28, -0.2).rotateX(0.25), mesh(cyl(0.025, 0.025, 0.14, 7), 0xffffff, 0.25, 0.1, 0.16, false).rotateZ(Math.PI / 2));
  } else { // a cuddly bug plushie on a cushion
    g.add(mesh(cyl(0.45, 0.5, 0.18, 14), 0xff9fd0, 0, 0.09, 0));
    const b = toyBug(0x9b5de5, 0.75);
    b.position.y = 0.16;
    g.add(b);
    g.add(mesh(cyl(0.02, 0.02, 0.2, 5), INK, -0.1, 0.78, 0.2, false).rotateZ(0.3), mesh(cyl(0.02, 0.02, 0.2, 5), INK, 0.1, 0.78, 0.2, false).rotateZ(-0.3));
  }
  return g;
}
