import * as THREE from 'three';
import { toon, sharedGeo } from '../../core/palette.js';
import { mesh, box, cyl, sph, cone, WOOD, WOOD_DARK } from './island.js';

// What Ulla weaves (loom.js): hats, scarves, a jumper and a cape for a bean, in any of her colours and patterns, and her own
// things by the tower. A piece is { g (kind), c (colour), p (pattern) }.

/** Ulla's colours: [the cloth, the other colour in its pattern]. */
export const CLOTH = {
  white: [0xfff8ec, 0xb9a48c], red: [0xe8433a, 0xffe3c2], orange: [0xff9a3c, 0xfff3d6], yellow: [0xffd23f, 0xe8703a],
  green: [0x4fae5a, 0xd8f0a8], blue: [0x3f8fe0, 0xd6f0ff], purple: [0x8a5cc8, 0xf0c8ff], pink: [0xff8fc0, 0xffffff],
};
export const PATTERNS = ['plain', 'stripes', 'dots', 'zigzag'];

const mats = new Map();
const css = (c) => `#${c.toString(16).padStart(6, '0')}`;
/** The cloth as a material: a small drawn tile, repeated nx by ny. */
function cloth(c, p, nx = 6, ny = 1) {
  const [a, b] = CLOTH[c];
  if (p === 'plain') return toon(a);
  const key = `${c}|${p}|${nx}|${ny}`;
  if (mats.has(key)) return mats.get(key);
  const el = document.createElement('canvas'), x = el.getContext('2d');
  el.width = el.height = 64;
  x.fillStyle = css(a); x.fillRect(0, 0, 64, 64);
  x.fillStyle = x.strokeStyle = css(b);
  if (p === 'stripes') x.fillRect(0, 20, 64, 24);
  else if (p === 'dots') { x.beginPath(); x.arc(32, 32, 14, 0, 7); x.fill(); } else {
    x.lineWidth = 11; x.beginPath(); x.moveTo(-8, 56); x.lineTo(32, 16); x.lineTo(72, 56); x.stroke();
  }
  const map = new THREE.CanvasTexture(el);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(nx, ny);
  const m = new THREE.MeshToonMaterial({ map, gradientMap: toon(0xffffff).gradientMap, side: THREE.DoubleSide });
  m.userData.shared = true;
  mats.set(key, m);
  return m;
}

const R = 0.42; // a bean's body: a capsule this wide, its round ends' middles at 0.42 and 0.78
const torus = (r, k, seg = 22) => sharedGeo(`wtor${r}|${k}|${seg}`, () => new THREE.TorusGeometry(r, k, 8, seg));
/** A ring of thick wool round the body at height y. */
function ring(r, k, mat, y) { const m = mesh(torus(r, k), mat, 0, y, 0, false); m.rotation.x = Math.PI / 2; return m; }

/** A scarf round a neck: at height y, r wide (every villager has their own: NECK). */
export function makeScarf(c, p, { y = 0.57, r = R + 0.01 } = {}) {
  const g = new THREE.Group(), m = cloth(c, p, p === 'stripes' ? 1 : 12, p === 'stripes' ? 2 : 1), tail = cloth(c, p, 1, 3);
  g.add(ring(r, 0.08, m, y));
  for (const [dx, h, tilt] of [[0.13, 0.36, 0.12], [0.24, 0.27, 0.3]]) {
    const t = mesh(box(0.15, h, 0.045), tail, dx, y - h / 2 - 0.02, r * 0.93 + 0.03, false);
    t.rotation.set(-0.16, 0.25, tilt);
    g.add(t);
    for (let i = -1; i <= 1; i++) { const f = mesh(box(0.025, 0.07, 0.03), CLOTH[c][1], dx + i * 0.045 + Math.sin(tilt) * h * 0.5, y - h - 0.03, r * 0.93 + 0.07, false); g.add(f); }
  }
  return g;
}

/** A bow for fun, or anything for the head. Its origin is the bean's feet. */
function head(g, c, p) {
  const o = new THREE.Group(), [a, b] = CLOTH[c];
  const dome = (top, mat, tilt = -0.16) => { const m = mesh(sharedGeo(`wdome${top}`, () => new THREE.SphereGeometry(R + 0.035, 22, 10, 0, Math.PI * 2, 0, top)), mat, 0, 0, 0); const q = new THREE.Group(); q.position.set(0, 0.78, 0); q.rotation.x = tilt; q.add(m); o.add(q); return q; };
  if (g === 'beanie') {
    const q = dome(0.98, cloth(c, p, 9, 2)), e = mesh(torus(0.372, 0.07), a, 0, 0.265, 0, false);
    e.rotation.x = Math.PI / 2;
    q.add(e, mesh(sph(0.13, 12, 9), b, 0, 0.66, 0));
    q.children[0].scale.y = 1.28; q.children[1].position.y = 0.32;
  } else if (g === 'nightcap') {
    const q = dome(0.85, cloth(c, p, 8, 2)), e = mesh(torus(0.34, 0.06), b, 0, 0.3, 0, false);
    e.rotation.x = Math.PI / 2;
    const c1 = mesh(cone(0.3, 0.46, 16), cloth(c, p, 6, 2), -0.1, 0.55, 0), c2 = mesh(cone(0.15, 0.44, 12), cloth(c, p, 4, 2), -0.33, 0.66, 0);
    c1.rotation.z = 0.45; c2.rotation.z = 1.75;
    q.add(e, c1, c2, mesh(sph(0.1, 10, 8), b, -0.56, 0.6, 0));
  } else if (g === 'ears') {
    const q = new THREE.Group(); q.position.set(0, 0.78, 0);
    const band = mesh(sharedGeo('wband', () => new THREE.TorusGeometry(R + 0.02, 0.045, 8, 20, Math.PI)), cloth(c, p, 10, 1), 0, 0, 0, false);
    q.add(band);
    for (const s of [-1, 1]) {
      const e = mesh(cone(0.15, 0.3, 4), a, s * 0.25, 0.47, 0), i = mesh(cone(0.085, 0.19, 4), b, s * 0.25, 0.45, 0.05, false);
      for (const m of [e, i]) m.rotation.set(0, Math.PI / 4, 0);
      const w = new THREE.Group(); w.add(e, i); w.rotation.z = -s * 0.16; q.add(w);
    }
    o.add(q);
  } else { // bow
    const q = new THREE.Group(); q.position.set(0.2, 1.17, 0.06); q.rotation.z = -0.35;
    for (const s of [-1, 1]) { const w = mesh(cone(0.17, 0.27, 12), cloth(c, p, 5, 2), s * 0.15, 0, 0); w.rotation.z = s * Math.PI / 2; w.scale.z = 0.55; q.add(w); }
    q.add(mesh(sph(0.08, 10, 8), b, 0, 0, 0.02));
    o.add(q);
  }
  return o;
}

function jumper(c, p) {
  const g = new THREE.Group(), r = R + 0.022;
  const geo = sharedGeo('wjumper', () => {
    const pts = [];
    for (let i = 2; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r, R - Math.cos(a) * r)); }
    pts.push(new THREE.Vector2(r, 0.52));
    return new THREE.LatheGeometry(pts, 24);
  });
  g.add(mesh(geo, cloth(c, p, 9, 3), 0, 0, 0), ring(R, 0.05, CLOTH[c][1], 0.53));
  return g;
}

function cape(c, p) {
  const g = new THREE.Group(), [, b] = CLOTH[c];
  const shape = (r0, r1, h, from, len) => sharedGeo(`wcape${r1}`, () => new THREE.CylinderGeometry(r0, r1, h, 18, 1, true, from, len));
  g.add(mesh(shape(R + 0.03, R + 0.2, 0.56, Math.PI * 0.56, Math.PI * 0.88), p === 'plain' ? new THREE.MeshToonMaterial({ color: CLOTH[c][0], gradientMap: toon(0xffffff).gradientMap, side: THREE.DoubleSide }) : cloth(c, p, 5, 3), 0, 0.34, 0));
  g.add(ring(R + 0.01, 0.06, b, 0.6), mesh(sph(0.07, 10, 8), 0xffc93c, 0, 0.58, R + 0.05, false));
  return g;
}

/** One piece, for a bean (origin at the feet, in the bean's pivot). */
export function makeWear({ g, c, p }) { return g === 'scarf' ? makeScarf(c, p) : g === 'jumper' ? jumper(c, p) : g === 'cape' ? cape(c, p) : head(g, c, p); }

/** Ulla: a dark-faced sheep in her own wool, with two needles in her hair. Returns what goes on the bean. */
export function ullaExtras(p) {
  const wool = 0xfff6e6, W = (r, x, y, z) => mesh(sph(r, 10, 8), wool, x, y, z);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; p.add(W(0.2, Math.sin(a) * 0.36, 0.3, Math.cos(a) * 0.34)); if (Math.cos(a) < 0.5) p.add(W(0.19, Math.sin(a + 0.35) * 0.36, 0.56, Math.cos(a + 0.35) * 0.34)); }
  for (const [x, y, z, r] of [[0, 1.2, 0.05, 0.2], [-0.18, 1.14, 0.03, 0.16], [0.18, 1.14, 0.03, 0.16], [0, 1.12, -0.17, 0.2], [-0.2, 1.0, -0.22, 0.17], [0.2, 1.0, -0.22, 0.17], [0, 0.84, -0.32, 0.2]]) p.add(W(r, x, y, z));
  for (const s of [-1, 1]) { const e = mesh(sph(0.11, 10, 8), 0x5b4a63, s * 0.48, 0.92, 0); e.scale.set(1.6, 0.7, 0.6); e.rotation.z = -s * 0.45; p.add(e); }
  for (const s of [-1, 1]) { const n = mesh(cyl(0.018, 0.018, 0.6, 6), 0xd9a066, s * 0.1, 1.36, -0.04, false); n.rotation.z = s * 0.7; p.add(n, mesh(sph(0.045, 8, 6), 0xff5d73, -s * 0.09, 1.59, -0.04, false)); }
}

/** A ball of yarn, a loose end beside it. */
export function makeYarn(r = 0.24, color = 0xff5d73) {
  const g = new THREE.Group();
  g.add(mesh(sph(r, 14, 10), color, 0, r, 0));
  for (let i = 0; i < 4; i++) { const t = mesh(torus(r * 1.0, r * 0.07, 20), toon(color, { emissive: 0x301010 }), 0, r, 0, false); t.rotation.set(0.5 + i * 0.8, i * 0.9, 0); g.add(t); }
  return g;
}

/** The thread that rolled out behind it: along the ground through these points. */
export function makeThread(pts, color = 0xff5d73) {
  const line = [];
  pts.forEach(([x, z], i) => { line.push(new THREE.Vector3(x, 0.05, z)); const n = pts[i + 1]; if (n) line.push(new THREE.Vector3((x + n[0]) / 2 + (i % 2 ? 0.9 : -0.9), 0.05, (z + n[1]) / 2 + (i % 2 ? -0.6 : 0.6))); });
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), pts.length * 16, 0.045, 5), toon(color));
  m.receiveShadow = true;
  return m;
}

/** The loom outside the tower: a frame with a cloth on it in stripes, and a basket of yarn (faces +z; about 2 wide). */
export function makeLoom() {
  const g = new THREE.Group(), cols = [0xe8433a, 0xffd23f, 0x4fae5a, 0x3f8fe0, 0x8a5cc8, 0xff8fc0];
  for (const s of [-1, 1]) g.add(mesh(box(0.14, 2.1, 0.14), WOOD_DARK, s * 0.85, 1.05, 0), mesh(box(0.16, 0.12, 0.84), WOOD_DARK, s * 0.85, 0.06, 0), mesh(box(0.1, 0.55, 0.76), WOOD, s * 0.85, 0.38, 0));
  for (const y of [0.35, 2.0]) g.add(mesh(cyl(0.08, 0.08, 1.9, 10), WOOD, 0, y, 0).rotateZ(Math.PI / 2));
  for (let i = 0; i < 13; i++) g.add(mesh(box(0.02, 1.6, 0.02), 0xfff3dc, -0.66 + i * 0.11, 1.18, 0, false));
  cols.forEach((c, i) => g.add(mesh(box(1.4, 0.15, 0.05), c, 0, 0.48 + i * 0.15, 0.02, false)));
  g.add(mesh(box(1.66, 0.09, 0.14), WOOD, 0, 1.5, 0.06));
  const basket = mesh(cyl(0.34, 0.26, 0.3, 14), 0xb98a5a, 1.35, 0.15, 0.25);
  g.add(basket);
  [0xff8fc0, 0xffd23f, 0x3f8fe0].forEach((c, i) => { const y = makeYarn(0.16, c); y.position.set(1.35 + Math.cos(i * 2.1) * 0.15, 0.24, 0.25 + Math.sin(i * 2.1) * 0.15); g.add(y); });
  return g;
}
