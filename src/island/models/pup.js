import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, sharedGeo } from '../../core/palette.js';
import { box, cyl, sph, cone, ico } from './island.js';

// Models for the things that came from the other worlds (worlds.js). Each is fused into as few meshes as it can be:
// one toon mesh with vertex colours, and one that glows after dark (WORLD_GLOW, gfxlook.js marks it), so a whole
// tree or mast costs two draw calls. Only what moves by itself is a mesh of its own.

const VTOON = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon(0xffffff).gradientMap });
export const WORLD_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Collects coloured parts and fuses them: add(geometry, colour, [x, y, z], { r: turn, s: size, glow }). */
export class Fuse {
  constructor() { this.solid = []; this.glow = []; }

  add(geo, color, at = [0, 0, 0], { r = [0, 0, 0], s = 1, glow = false, q = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    _s.set(...(Array.isArray(s) ? s : [s, s, s]));
    g.applyMatrix4(_m.compose(_p.set(...at), q || _q.setFromEuler(_e.set(...r)), _s));
    const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (glow ? this.glow : this.solid).push(g);
    return this;
  }

  /** The solid parts as one mesh (or null). */
  mesh(shadow = true) { return fused(this.solid, VTOON, shadow); }
  /** The glowing parts as one mesh (or null). */
  glowMesh() { return fused(this.glow, WORLD_GLOW, false); }
  /** Both in a group. */
  group(shadow = true) { const g = new THREE.Group(); for (const m of [this.mesh(shadow), this.glowMesh()]) if (m) g.add(m); return g; }
}

function fused(list, mat, shadow) {
  if (!list.length) return null;
  const geo = mergeGeometries(list, false);
  for (const g of list) g.dispose();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  m.userData.own = true;
  return m;
}

/** Free the geometry a fused thing made (before it is built again). */
export function freeFused(root) { root?.traverse((o) => { if (o.userData.own) o.geometry.dispose(); }); }

/** A soft round light on the ground (not a real light): fades out from the middle. */
export function makeGlowDisc(color, r) {
  const g = new THREE.CircleGeometry(r, 24), n = g.attributes.position.count, col = new Float32Array(n * 4), c = new THREE.Color(color);
  for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b, i === 0 ? 0.75 : 0], i * 4); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.rotation.x = -Math.PI / 2;
  m.material.userData = { noCut: true };
  m.visible = false;
  return m;
}

/** A plump five-pointed star. */
export const starGeo = (r = 0.2) => sharedGeo(`wo-star${r}`, () => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, k = i % 2 ? r * 0.52 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.35, bevelEnabled: true, bevelSize: r * 0.12, bevelThickness: r * 0.18, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -r * 0.18);
  g.computeVertexNormals();
  return g;
});

// ---------- the ember pup and its warm stones ----------

/**
 * The ember pup: a round little fire dog with big ears, a cream tummy and a flame for a tail. grown: the flame is gold
 * and it wears a small star. Moving parts: head, front and back legs, tail (userData).
 */
export function makePup(grown = false) {
  const FUR = 0xff8c42, DARK = 0xc9502f, CREAM = 0xffdcb0, INK = 0x2b2340;
  const g = new THREE.Group(), body = new THREE.Group();
  body.position.y = 0.34;
  g.add(body);
  const b = new Fuse();
  b.add(sph(0.28, 14, 10), FUR, [0, 0, 0], { s: [0.9, 0.86, 1.2] });
  b.add(sph(0.2, 12, 8), CREAM, [0, -0.09, 0.08], { s: [0.86, 0.72, 1.2] });
  b.add(sph(0.12, 10, 8), CREAM, [0, 0.02, 0.27], { s: [1, 1.1, 0.7] });
  for (let i = 0; i < 3; i++) b.add(sph(0.05, 8, 6), DARK, [0, 0.215 - i * 0.012, 0.1 - i * 0.14], { s: [1.6, 0.5, 1] }); // ash stripes
  b.add(sharedGeo('wo-collar', () => new THREE.TorusGeometry(0.17, 0.034, 6, 16)), 0x3f7ae0, [0, 0.11, 0.2], { r: [1.15, 0, 0] });
  if (grown) b.add(starGeo(0.09), 0xffd23f, [0, 0.0, 0.37], { r: [-0.2, 0, 0] });
  else b.add(sph(0.045, 8, 6), 0xffd23f, [0, 0.0, 0.36]);
  body.add(b.mesh());

  const head = new THREE.Group();
  head.position.set(0, 0.24, 0.26);
  const h = new Fuse();
  h.add(sph(0.25, 16, 12), FUR, [0, 0.06, 0], { s: [1.05, 0.95, 0.95] });
  h.add(sph(0.12, 12, 8), CREAM, [0, -0.015, 0.19], { s: [1.15, 0.75, 1] });
  for (const k of [-1, 1]) h.add(sph(0.075, 8, 6), CREAM, [k * 0.18, -0.03, 0.08], { s: [1.1, 0.8, 0.9] });
  h.add(sph(0.045, 8, 6), INK, [0, 0.045, 0.31], { s: [1.2, 0.9, 0.8] });
  h.add(sph(0.045, 8, 6), 0xff7a8a, [0.02, -0.095, 0.26], { s: [0.9, 0.35, 1.3] }); // the tongue, a little to one side
  for (const k of [-1, 1]) {
    h.add(sph(0.056, 10, 8), INK, [k * 0.105, 0.1, 0.2], { s: [0.9, 1.15, 0.6] });
    h.add(sph(0.018, 6, 4), 0xffffff, [k * 0.105 + 0.018, 0.125, 0.238]);
    // big soft ears that flop out, dark at the tips
    h.add(sph(0.11, 10, 8), FUR, [k * 0.235, 0.2, -0.02], { r: [0, 0, -k * 0.75], s: [0.75, 1.25, 0.45] });
    h.add(sph(0.08, 10, 8), DARK, [k * 0.31, 0.275, -0.02], { r: [0, 0, -k * 0.75], s: [0.75, 1.0, 0.5] });
  }
  for (let i = 0; i < 3; i++) h.add(cone(0.05, 0.16, 6), 0xffc93c, [(i - 1) * 0.06, 0.32 - Math.abs(i - 1) * 0.03, -0.02], { r: [-0.25, 0, -(i - 1) * 0.35], glow: true }); // a little flame of hair
  head.add(...h.group().children);
  body.add(head);

  const pair = (z) => {
    const p = new THREE.Group(), f = new Fuse();
    p.position.set(0, -0.1, z);
    for (const k of [-1, 1]) { f.add(cyl(0.065, 0.06, 0.2, 8), FUR, [k * 0.13, -0.08, 0]); f.add(sph(0.08, 8, 6), DARK, [k * 0.13, -0.19, 0.025], { s: [1, 0.65, 1.25] }); }
    p.add(f.mesh());
    body.add(p);
    return p;
  };
  const front = pair(0.19), back = pair(-0.17);

  const tail = new THREE.Group();
  tail.position.set(0, 0.1, -0.3);
  tail.rotation.x = -0.65;
  const f = new Fuse(), k = grown ? 1.35 : 1;
  const [A, B] = grown ? [0xffd23f, 0xfff3b0] : [0xff9f2e, 0xffd760];
  f.add(sph(0.1, 8, 6), A, [0, 0.06, 0], { s: k, glow: true });
  f.add(cone(0.11, 0.34, 7), A, [0, 0.24 * k, 0], { s: k, glow: true });
  f.add(cone(0.07, 0.24, 6), B, [0.05 * k, 0.2 * k, 0.05], { r: [0.2, 0, -0.35], s: k, glow: true });
  f.add(cone(0.06, 0.2, 6), B, [-0.06 * k, 0.18 * k, 0.03], { r: [0.1, 0, 0.45], s: k, glow: true });
  tail.add(f.glowMesh());
  body.add(tail);
  g.userData = { body, head, front, back, tail };
  return g;
}

/** What the three big stones glow with. */
export const STONE_COLORS = { mint: 0x9cffb0, moon: 0xdfe8ff, amber: 0xffb050 };

/** Its bed: a ring of low, warm stones round a pillow of ash and moss. lit: the stones that glow; fire: a small hearth flame at the back. */
export function makeWarmStones(lit = [], fire = false) {
  const f = new Fuse();
  f.add(cyl(0.62, 0.66, 0.06, 18), 0x8a7f86, [0, 0.02, 0]);
  f.add(sph(0.5, 14, 6), 0xe8dcc8, [0, 0.03, 0.02], { s: [1, 0.2, 0.92] });
  const ids = Object.keys(STONE_COLORS);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2, big = i % 3 === 0;
    const id = big ? ids[i / 3] : null, on = id && lit.includes(id);
    const at = [Math.cos(a) * 0.74, 0.08, Math.sin(a) * 0.74];
    f.add(ico(0.17, 1), big ? 0x6a6478 : i % 2 ? 0x9a94b2 : 0x857f98, at, { r: [i, i * 2, 0], s: big ? [1.1, 0.95, 1.1] : [0.95, 0.72, 0.95] });
    if (big) f.add(ico(0.085, 0), on ? STONE_COLORS[id] : 0x4a4458, [at[0], 0.23, at[2]], { r: [0.4, i, 0], glow: on });
  }
  if (fire) {
    f.add(cyl(0.16, 0.2, 0.12, 8), 0x5a5468, [0, 0.08, -0.98]);
    f.add(cone(0.13, 0.42, 7), 0xffa030, [0, 0.32, -0.98], { glow: true });
    f.add(cone(0.08, 0.28, 6), 0xffe070, [0.05, 0.27, -0.94], { r: [0, 0, -0.2], glow: true });
  }
  return f.group();
}
