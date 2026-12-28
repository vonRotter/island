import * as THREE from 'three';
import { COLORS, toon, sharedGeo } from '../core/palette.js';
import { makeGrumble } from '../core/critters.js';

// Three old friends from other games who live here: Grumbleton and his ship (Pudding Island), and Mitten the cat
// (Lighthouse Caves).

const sph = (r, w = 16, h = 12) => sharedGeo(`fr-sph${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));
const boxG = (w, h, d) => sharedGeo(`fr-box${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
const cylG = (rt, rb, h, seg = 14) => sharedGeo(`fr-cyl${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
const coneG = (r, h, seg = 12) => sharedGeo(`fr-cone${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg));

function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  return m;
}

const NAVY = 0x2f4b8f;

/** Harbor Master Grumbleton: a grumble in a uniform two sizes too small. userData: body, feather, cap. */
export function makeGrumbleton() {
  const outer = new THREE.Group();
  const g = makeGrumble(0x8c7ae6);
  g.scale.setScalar(1.7);
  outer.add(g);
  // The jacket: a tight navy band that only just covers the lower half
  const jacket = mesh(cylG(0.455, 0.33, 0.27, 18), toon(NAVY), 0, 0.24, 0);
  g.add(jacket);
  const belt = mesh(cylG(0.335, 0.31, 0.04, 18), toon(COLORS.gold), 0, 0.12, 0);
  g.add(belt);
  // Straining brass buttons, one of them hanging on by a thread
  for (let i = 0; i < 3; i++) {
    const b = mesh(sph(0.03, 8, 6), toon(COLORS.gold), (i === 1 ? 0.03 : 0), 0.18 + i * 0.07, 0.395 - i * 0.03);
    g.add(b);
  }
  const loose = mesh(sph(0.03, 8, 6), toon(COLORS.gold), 0.09, 0.08, 0.36);
  g.add(loose);
  g.add(mesh(cylG(0.004, 0.004, 0.08, 4), toon(COLORS.ink), 0.085, 0.12, 0.36, false));
  // Epaulettes perched on the "shoulders"
  for (const s of [-1, 1]) {
    const ep = mesh(boxG(0.14, 0.04, 0.12), toon(COLORS.gold), s * 0.4, 0.52, 0.02);
    ep.rotation.z = -s * 0.6;
    g.add(ep);
  }
  // A medal for "Most Grumbled"
  g.add(mesh(cylG(0.04, 0.04, 0.015, 10), toon(0xff5d73), -0.18, 0.3, 0.36).rotateX(Math.PI / 2 - 0.4));
  // A splendid mustache
  for (const s of [-1, 1]) {
    const m = mesh(sph(0.08, 10, 8), toon(0x3b2f55), s * 0.08, 0.43, 0.42);
    m.scale.set(1.4, 0.5, 0.6);
    m.rotation.z = s * 0.35;
    g.add(m);
  }
  // A captain's cap far too small, on the very top
  const cap = new THREE.Group();
  cap.position.set(0.04, 0.88, 0);
  cap.rotation.z = -0.15;
  cap.add(mesh(cylG(0.12, 0.12, 0.09, 14), toon(0xffffff), 0, 0.05, 0));
  cap.add(mesh(cylG(0.125, 0.125, 0.035, 14), toon(NAVY), 0, 0.015, 0));
  const brim = mesh(cylG(0.09, 0.09, 0.015, 12, 1), toon(COLORS.ink), 0, 0, 0.09);
  brim.scale.set(1, 1, 0.6);
  cap.add(brim, mesh(sph(0.025, 8, 6), toon(COLORS.gold), 0, 0.05, 0.12));
  g.add(cap);
  // Tickle feather, shown during the duel
  const feather = new THREE.Group();
  feather.add(mesh(cylG(0.012, 0.012, 0.5, 5), toon(0xffffff), 0, 0.25, 0));
  for (let i = 0; i < 5; i++) {
    const p = mesh(sph(0.06, 8, 6), toon(i % 2 ? 0xff9fd0 : 0xff6fae), 0, 0.3 + i * 0.07, 0);
    p.scale.set(1.6 - i * 0.2, 0.7, 0.4);
    feather.add(p);
  }
  feather.position.set(0.5, 0.25, 0.15);
  feather.rotation.z = -0.5;
  feather.visible = false;
  g.add(feather);
  outer.userData = { body: g.userData.body, feather, cap, inner: g };
  return outer;
}

/** The Soggy Biscuit: a very tired ship. */
export function makeShip() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-3.0, 1.0);
  shape.lineTo(2.7, 1.0);
  shape.quadraticCurveTo(3.4, 1.2, 3.3, 1.5);
  shape.quadraticCurveTo(2.9, -0.4, 2.0, -0.6);
  shape.lineTo(-2.4, -0.6);
  shape.quadraticCurveTo(-3.1, -0.3, -3.0, 1.0);
  const hullGeo = sharedGeo('fr-hull', () => {
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.8, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.15, bevelSegments: 2, curveSegments: 10 });
    geo.translate(0, 0, -0.9);
    return geo;
  });
  const hull = mesh(hullGeo, toon(0x9a6440), 0, 0, 0);
  hull.receiveShadow = true;
  g.add(hull);
  g.add(mesh(boxG(5.9, 0.12, 2.1), toon(0xf3d9a4), -0.1, 0.62, 0.02));
  // Deck and portholes
  g.add(mesh(boxG(5.7, 0.08, 1.9), toon(0xc9955f), -0.15, 1.02, 0));
  for (let i = 0; i < 4; i++) {
    const ph = mesh(cylG(0.13, 0.13, 0.05, 14), toon(0x2e3b6b), -1.9 + i * 1.2, 0.3, 1.12, false);
    ph.rotation.x = Math.PI / 2;
    const rim = mesh(sharedGeo('fr-rim', () => new THREE.TorusGeometry(0.14, 0.03, 6, 14)), toon(COLORS.gold), -1.9 + i * 1.2, 0.3, 1.14, false);
    g.add(ph, rim);
  }
  // A patch on the hull, and another patch on the patch
  g.add(mesh(boxG(0.5, 0.4, 0.04), toon(0xb98a5a), 1.4, 0.1, 1.13, false));
  g.add(mesh(boxG(0.22, 0.2, 0.04), toon(0x7a8fb8), 1.5, 0.14, 1.16, false));
  // Stern cabin
  g.add(mesh(boxG(1.2, 0.9, 1.5), toon(0xb07a4a), -2.2, 1.5, 0));
  g.add(mesh(boxG(1.4, 0.12, 1.7), toon(0x7a4a2e), -2.2, 2.0, 0));
  g.add(mesh(boxG(0.36, 0.3, 0.04), toon(0xffe08a), -2.2, 1.55, 0.77, false));
  // Mast, sail and flag
  g.add(mesh(cylG(0.09, 0.12, 4.6, 10), toon(0x7a4a2e), 0.4, 3.2, 0));
  g.add(mesh(cylG(0.04, 0.04, 2.6, 6), toon(0x7a4a2e), 0.4, 4.6, 0).rotateZ(Math.PI / 2));
  const sail = mesh(sharedGeo('fr-sail', () => {
    const geo = new THREE.PlaneGeometry(2.4, 2.3, 6, 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getY(i) + 1.15) / 2.3 * Math.PI) * 0.25 + Math.sin(p.getX(i) * 2) * 0.05);
    geo.computeVertexNormals();
    return geo;
  }), toon(0xfff1d6).clone(), 0.4, 3.4, 0.15);
  sail.material.side = THREE.DoubleSide;
  sail.material.userData = {};
  g.add(sail);
  // Patches and a biscuit emblem on the sail (sailParts: hidden once the sail is gone, scene 2)
  const sailParts = [sail];
  sailParts.push(mesh(boxG(0.4, 0.35, 0.02), toon(0xff9fd0), -0.3, 2.7, 0.33, false));
  sailParts.push(mesh(boxG(0.3, 0.3, 0.02), toon(0x8fd8ff), 1.15, 4.1, 0.3, false));
  const biscuit = mesh(cylG(0.45, 0.45, 0.04, 20), toon(0xe2b06a), 0.4, 3.5, 0.42, false);
  biscuit.rotation.x = Math.PI / 2;
  sailParts.push(biscuit);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    sailParts.push(mesh(sph(0.04, 6, 4), toon(0x9a6440), 0.4 + Math.cos(a) * 0.24, 3.5 + Math.sin(a) * 0.24, 0.45, false));
  }
  g.add(...sailParts.slice(1));
  g.userData.sailParts = sailParts;
  const flag = mesh(coneG(0.25, 0.7, 3), toon(0xff5d73), 0.75, 5.55, 0);
  flag.rotation.z = -Math.PI / 2;
  flag.scale.set(1, 1, 0.2);
  g.add(flag);
  // Crow's nest
  g.add(mesh(cylG(0.32, 0.26, 0.3, 12), toon(0xa0704a), 0.4, 5.15, 0));
  // Rigging
  const rope = toon(0xe8d5a8);
  for (const [x1, y1, x2, y2] of [[0.4, 5.0, 2.9, 1.2], [0.4, 5.0, -2.7, 2.0]]) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const r = mesh(cylG(0.015, 0.015, len, 4), rope, (x1 + x2) / 2, (y1 + y2) / 2, 0.05, false);
    r.rotation.z = Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2;
    g.add(r);
  }
  return g;
}

/** Mitten the cat: the same little API as a Character (group, update). */
export class Cat {
  constructor() {
    this.group = new THREE.Group();
    this.group.scale.setScalar(0.95);
    this.pivot = new THREE.Group();
    this.group.add(this.pivot);
    this.t = Math.random() * 6;
    const P = this.pivot;
    const fur = 0xff9f2e, light = 0xffe0b0;
    const body = mesh(sph(0.26, 12, 10), toon(fur), 0, 0.24, -0.05);
    body.scale.set(0.9, 0.8, 1.2);
    P.add(body);
    P.add(mesh(sph(0.2, 12, 10), toon(fur), 0, 0.5, 0.2));
    P.add(mesh(sph(0.1, 8, 6), toon(light), 0, 0.44, 0.36));
    for (const s of [-1, 1]) {
      const ear = mesh(coneG(0.07, 0.14, 4), toon(fur), s * 0.11, 0.68, 0.18);
      ear.rotation.z = -s * 0.25;
      P.add(ear);
      P.add(mesh(sph(0.04, 6, 5), toon(COLORS.ink), s * 0.08, 0.53, 0.37, false));
    }
    this.tail = mesh(cylG(0.035, 0.05, 0.42, 6), toon(fur), 0, 0.36, -0.36);
    this.tail.rotation.x = -0.7;
    P.add(this.tail);
  }

  update(dt) {
    this.t += dt;
    this.tail.rotation.z = Math.sin(this.t * 3) * 0.5;
    this.pivot.position.y = Math.sin(this.t * 2) * 0.01;
    this.pivot.scale.y = 1 + Math.sin(this.t * 2.2) * 0.03;
  }
}
