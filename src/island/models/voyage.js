import * as THREE from 'three';
import { toon } from '../../core/palette.js';
import { glowMat } from './zipzap.js';
import { mesh, box, cyl, sph, WOOD, WOOD_DARK } from './island.js';

// The Soggy Biscuit's wounds and what mends them (on the ship itself, in its own measures), and the cargo on the pier (voyage.js).

/** { hole, planks, rag, ropes, lamp }: what shows before and after each job. */
export function shipRepairs(ship) {
  const part = (...m) => { const g = new THREE.Group(); for (const x of m) g.add(x); ship.add(g); return g; };
  const hole = part(mesh(cyl(0.34, 0.34, 0.03, 9), 0x2b2340, 1.0, 0.25, -1.12, false).rotateX(Math.PI / 2));
  for (const [a, r] of [[0.3, 0.3], [2.2, 0.34], [4.1, 0.28]]) { const s = mesh(box(0.34, 0.08, 0.05), 0xb07a4a, 1.0 + Math.cos(a) * r, 0.25 + Math.sin(a) * r, -1.14, false); s.rotation.z = a + 0.7; hole.add(s); }
  const planks = part(...[-0.22, 0, 0.22].map((y, i) => { const p = mesh(box(1.15, 0.19, 0.06), i % 2 ? 0xe2b06a : 0xd39a58, 1.0 + (i - 1) * 0.06, 0.25 + y, -1.14); p.rotation.z = (i - 1) * 0.04; return p; }));
  for (const sx of [-1, 1]) for (const y of [-0.22, 0, 0.22]) planks.add(mesh(sph(0.03, 6, 5), 0x4a4560, 1.0 + sx * 0.46, 0.25 + y, -1.18, false));
  const rag = part();
  [[-0.55, 0.9], [-0.1, 0.5], [0.3, 1.25], [0.75, 0.7]].forEach(([x, h], i) => { const s = mesh(box(0.34, h, 0.03), i % 2 ? 0xd8ccb4 : 0xe6dcc6, 0.4 + x, 4.58 - h / 2, 0.1); s.rotation.z = (i - 1.5) * 0.05; rag.add(s); });
  const ropes = part(...[0xe2574c, 0xffd23f, 0x4c9be0, 0x6fbf5a, 0xff9fd0, 0xf0883e, 0x8a5cc8].map((c, i) => { const k = i / 6, f = mesh(new THREE.ConeGeometry(0.13, 0.3, 3), c, 0.4 + k * 2.3, 4.85 - k * 3.45 - Math.sin(k * Math.PI) * 0.25, 0, false); f.rotation.x = Math.PI; f.scale.z = 0.3; return f; }));
  const lamp = part(mesh(cyl(0.03, 0.04, 0.5, 6), WOOD_DARK, -2.75, 2.25, 0), mesh(cyl(0.13, 0.15, 0.3, 8), glowMat(0xffe08a, 0.9, false), -2.75, 2.62, 0, false), mesh(cyl(0.17, 0.17, 0.05, 8), 0x4a4560, -2.75, 2.46, 0), mesh(new THREE.ConeGeometry(0.19, 0.16, 8), 0x4a4560, -2.75, 2.85, 0));
  return { hole, planks, rag, ropes, lamp };
}

/** On the pier by the gangplank: a few crates and a barrel (userData.load: what is packed for tonight). */
export function makeCargo() {
  const g = new THREE.Group(), load = new THREE.Group();
  const crate = (x, y, z, s, c) => { const k = new THREE.Group(); k.add(mesh(box(s, s, s), c, 0, s / 2, 0)); for (const q of [-1, 1]) k.add(mesh(box(s * 1.04, s * 0.14, s * 1.04), WOOD_DARK, 0, s / 2 + q * s * 0.4, 0)); k.position.set(x, y, z); return k; };
  g.add(crate(0, 0, 0, 0.62, WOOD));
  load.add(crate(0.02, 0.62, 0, 0.48, 0xc9955f), crate(-0.02, 0, 0.72, 0.5, 0xd9a86a));
  [0xff8c42, 0xe8433a, 0x7ad04a].forEach((c, i) => load.add(mesh(sph(0.13, 10, 8), c, -0.14 + i * 0.13, 0.56, 0.72 + (i % 2) * 0.1, false)));
  g.add(load);
  g.userData.load = load;
  return g;
}

/** What the three harbours send along with the second cargo. */
export function makeSouvenir(id) {
  const g = new THREE.Group();
  if (id === 'lemonTree') {
    g.add(mesh(cyl(0.3, 0.23, 0.36, 14), 0xd9774a, 0, 0.18, 0), mesh(cyl(0.33, 0.33, 0.08, 14), 0xe88a5a, 0, 0.36, 0), mesh(cyl(0.05, 0.06, 0.5, 7), WOOD_DARK, 0, 0.62, 0));
    for (const [x, y, z, r] of [[0, 1.15, 0, 0.42], [-0.27, 0.98, 0.1, 0.28], [0.27, 1.0, -0.06, 0.3]]) g.add(mesh(sph(r, 12, 9), 0x4fae4a, x, y, z));
    for (let i = 0; i < 7; i++) { const a = i * 2.4, l = mesh(sph(0.085, 8, 7), 0xffe14a, Math.cos(a) * 0.4, 0.92 + (i % 4) * 0.13, 0.12 + Math.abs(Math.sin(a)) * 0.3, false); l.scale.y = 1.3; g.add(l); }
  } else if (id === 'crowVane') {
    g.add(mesh(cyl(0.3, 0.36, 0.1, 12), 0x8f8aa6, 0, 0.05, 0), mesh(cyl(0.035, 0.045, 1.0, 7), 0x4a4560, 0, 0.58, 0));
    for (const r of [0, Math.PI / 2]) { const b = mesh(box(0.8, 0.035, 0.035), 0x4a4560, 0, 0.82, 0); b.rotation.y = r; g.add(b); }
    const c = new THREE.Group(), body = mesh(sph(0.2, 12, 9), 0x3a3550, 0, 0, 0), beak = mesh(new THREE.ConeGeometry(0.05, 0.2, 7), 0xffb13d, 0.37, 0.14, 0, false), tail = mesh(box(0.34, 0.05, 0.16), 0x3a3550, -0.3, 0.0, 0);
    body.scale.set(1.35, 0.95, 0.75);
    beak.rotation.z = -Math.PI / 2;
    tail.rotation.z = -0.35;
    c.add(body, mesh(sph(0.13, 10, 8), 0x3a3550, 0.22, 0.14, 0), beak, tail, ...[-1, 1].flatMap((s) => [mesh(sph(0.035, 7, 6), 0xffffff, 0.27, 0.18, s * 0.1, false), mesh(sph(0.018, 6, 5), 0x2b2340, 0.285, 0.18, s * 0.128, false)]));
    c.position.y = 1.24;
    g.add(c);
    g.userData.wave = c;
  } else {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, b = mesh(box(0.2, 0.2, 0.16), toon(0xcdeaff, { transparent: true, opacity: 0.82 }), Math.cos(a) * 0.32, 0.1, Math.sin(a) * 0.32); b.rotation.y = -a + Math.PI / 2; g.add(b); }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.3, b = mesh(box(0.19, 0.19, 0.15), toon(0xdff3ff, { transparent: true, opacity: 0.82 }), Math.cos(a) * 0.25, 0.3, Math.sin(a) * 0.25); b.rotation.y = -a + Math.PI / 2; g.add(b); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2, b = mesh(box(0.19, 0.17, 0.14), toon(0xf2fbff, { transparent: true, opacity: 0.85 }), Math.cos(a) * 0.13, 0.48, Math.sin(a) * 0.13); b.rotation.y = -a + Math.PI / 2; g.add(b); }
    g.add(mesh(sph(0.15, 10, 8), glowMat(0xffc46a, 1, false), 0, 0.24, 0, false));
  }
  return g;
}
export const SOUVENIRS = new Set(['lemonTree', 'crowVane', 'iceLamp']);
