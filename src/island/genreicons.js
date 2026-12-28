import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, basic, sharedGeo } from '../core/palette.js';
import { makeGrumble } from '../core/critters.js';
import { soccerBallTexture } from '../core/world.js';
import { glyphMaterial } from '../core/edu.js';
import { makeFerry } from './ferrymodel.js';

// A little model for each genre's card in the passport (the shared island in Couch shows them above its pads).

const box = (key, w, h, d, r = 0.08) => sharedGeo(`icon-${key}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
const sph = (r) => sharedGeo(`icon-sph${r}`, () => new THREE.SphereGeometry(r, 18, 12));
const cyl = (key, rt, rb, h, seg = 18) => sharedGeo(`icon-${key}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

const ICONS = {
  platformer(g) {
    g.add(mesh(box('dirt', 1.2, 0.9, 1.2), toon(COLORS.dirt), 0, -0.3, 0));
    g.add(mesh(box('grass', 1.3, 0.35, 1.3), toon(COLORS.grass), 0, 0.25, 0));
    g.add(mesh(cyl('pole', 0.05, 0.05, 1.4, 8), toon(COLORS.white), 0.35, 1.1, 0));
    const flag = mesh(sharedGeo('icon-flag', () => new THREE.ConeGeometry(0.3, 0.6, 3)), toon(0xff5d73), 0.62, 1.6, 0);
    flag.rotation.z = -Math.PI / 2;
    g.add(flag);
  },
  kart(g) {
    g.add(mesh(box('kartBody', 1.0, 0.35, 1.5, 0.14), toon(0x3ddc97), 0, 0, 0));
    g.add(mesh(box('kartNose', 0.9, 0.22, 0.35, 0.08), toon(COLORS.white), 0, -0.02, 0.85));
    for (const [x, z] of [[-0.55, 0.5], [0.55, 0.5], [-0.55, -0.5], [0.55, -0.5]]) {
      const w = mesh(cyl('wheel', 0.22, 0.22, 0.2, 12), toon(COLORS.ink), x, -0.15, z);
      w.rotation.z = Math.PI / 2;
      g.add(w);
    }
    g.add(mesh(box('spoiler', 1.1, 0.07, 0.25, 0.03), toon(0x3ddc97), 0, 0.35, -0.75));
    g.add(mesh(sph(0.25), toon(0xffc93c), 0, 0.35, -0.1));
  },
  football(g) {
    const ball = new THREE.Mesh(sph(0.85), new THREE.MeshToonMaterial({ map: soccerBallTexture(), gradientMap: toon(0xffffff).gradientMap }));
    ball.castShadow = true;
    g.add(ball);
  },
  castle(g) {
    g.add(mesh(box('ktTower', 0.9, 1.3, 0.9), toon(0xd6cfe6), 0, -0.25, 0));
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) g.add(mesh(box('ktMerlon', 0.26, 0.26, 0.26, 0.04), toon(0xd6cfe6), x, 0.53, z));
    g.add(mesh(box('ktDoor', 0.36, 0.5, 0.06, 0.04), toon(0xffc93c), 0, -0.65, 0.46));
    g.add(mesh(cyl('ktPole', 0.035, 0.035, 0.9, 6), toon(COLORS.icing), 0, 1.0, 0));
    g.add(mesh(box('ktFlag', 0.45, 0.28, 0.04, 0.02), toon(0x4cc9f0), 0.24, 1.3, 0));
    const sword = new THREE.Group();
    sword.add(mesh(box('ktBlade', 0.14, 0.95, 0.09, 0.05), toon(0xffe47a), 0, 0.45, 0));
    sword.add(mesh(box('ktGuard', 0.4, 0.08, 0.12, 0.03), toon(0xff5d73), 0, -0.05, 0));
    sword.add(mesh(cyl('ktGrip', 0.04, 0.04, 0.24, 6), toon(COLORS.trunk), 0, -0.2, 0));
    sword.position.set(0.7, -0.3, 0.35);
    sword.rotation.z = -0.5;
    g.add(sword);
  },
  keep(g) {
    // Castle gate with two towers, a pillow on top and a golden key.
    g.add(mesh(box('keepWall', 1.0, 1.0, 0.45), toon(0xb79fd6), 0, -0.25, 0));
    g.add(mesh(box('keepGate', 0.5, 0.65, 0.12, 0.05), toon(0xb07848), 0, -0.42, 0.22));
    for (const s of [-1, 1]) {
      g.add(mesh(cyl('keepTower', 0.28, 0.3, 1.4), toon(0xc9b5e6), s * 0.62, -0.05, 0));
      g.add(mesh(cyl('keepRoof', 0.0, 0.38, 0.5), toon(0xff5d73), s * 0.62, 0.9, 0));
    }
    const pillow = mesh(box('keepPillow', 0.85, 0.28, 0.6, 0.13), toon(0xfff3f8), 0, 0.42, 0.05);
    pillow.rotation.set(0.15, 0.4, -0.12);
    g.add(pillow);
    const key = new THREE.Group();
    key.add(mesh(sharedGeo('icon-keyRing', () => new THREE.TorusGeometry(0.16, 0.06, 8, 16)), toon(COLORS.gold), 0, 0.22, 0));
    key.add(mesh(box('keyShaft', 0.08, 0.45, 0.08, 0.02), toon(COLORS.gold), 0, -0.1, 0));
    key.add(mesh(box('keyTooth', 0.16, 0.07, 0.08, 0.02), toon(COLORS.gold), 0.09, -0.27, 0));
    key.position.set(0.45, -0.2, 0.4);
    key.rotation.z = -0.5;
    g.add(key);
  },
  guides(g) {
    // A grumble in a yellow hard hat marching home to a little house.
    g.add(mesh(box('gdHouse', 0.85, 0.7, 0.6, 0.06), toon(COLORS.cream), 0.45, -0.4, -0.25));
    const roof = mesh(sharedGeo('icon-gdRoof', () => new THREE.ConeGeometry(0.7, 0.5, 4)), toon(0xff7a7a), 0.45, 0.2, -0.25);
    roof.rotation.y = Math.PI / 4;
    roof.scale.z = 0.75;
    g.add(roof);
    g.add(mesh(box('gdDoor', 0.24, 0.38, 0.06, 0.03), toon(0x8a5a32), 0.45, -0.56, 0.07));
    g.add(mesh(box('gdWin', 0.18, 0.18, 0.06, 0.02), toon(0xffe47a, { emissive: 0x553300 }), 0.72, -0.28, 0.07));
    const critter = makeGrumble(0x7b6cf6);
    critter.scale.setScalar(0.95);
    critter.position.set(-0.5, -0.75, 0.25);
    critter.rotation.y = 0.6;
    critter.add(mesh(sharedGeo('icon-gdHat', () => new THREE.SphereGeometry(0.34, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), toon(0xffc93c), 0, 0.74, 0));
    critter.add(mesh(cyl('gdBrim', 0.44, 0.44, 0.05), toon(0xffc93c), 0, 0.76, 0.04));
    g.add(critter);
  },
  splash(g) {
    g.add(mesh(cyl('spCookie', 0.85, 0.9, 0.35, 24), toon(0xb87a48), 0, -0.75, 0));
    g.add(mesh(cyl('spFrost', 0.8, 0.86, 0.12, 24), toon(COLORS.candyPink), 0, -0.53, 0));
    const balloon = mesh(sph(0.55), toon(0x4cc9f0), 0, 0.25, 0);
    balloon.scale.set(1, 1.18, 1);
    g.add(balloon);
    g.add(mesh(sharedGeo('icon-spKnot', () => new THREE.ConeGeometry(0.12, 0.2, 8)), toon(0x4cc9f0), 0, -0.47, 0));
    g.add(mesh(sph(0.13), toon(COLORS.white), -0.22, 0.5, 0.42));
    [[-0.78, 0.05], [0.78, 0.15], [-0.6, -0.3], [0.62, -0.25], [0.05, 1.05]].forEach(([x, y], i) => {
      const d = mesh(sph(0.11), toon(i % 2 ? 0xbfe9ff : 0x8fd8ff), x, y, 0.15);
      d.scale.set(0.8, 1.3, 0.8);
      g.add(d);
    });
  },
  cave(g) {
    g.add(mesh(box('caveRock', 1.4, 0.4, 1.0, 0.16), toon(0x9a94b2), 0, -0.62, 0));
    [[0, 1.3, 0.26, 0x4cc9f0, 0], [-0.4, 0.85, 0.2, 0xff7eb6, 0.35], [0.36, 0.95, 0.2, 0x9ff0c8, -0.3], [0.1, 0.55, 0.15, 0xffd23f, -0.5]].forEach(([x, h, r, c, tilt], i) => {
      const cr = mesh(cyl(`caveCry${i}`, 0, r, h, 6), toon(c, { emissive: 0x111133 }), x, -0.42 + h / 2, i === 3 ? 0.32 : 0);
      cr.rotation.z = tilt;
      g.add(cr);
    });
    const coil = mesh(sharedGeo('icon-caveCoil', () => new THREE.TorusGeometry(0.22, 0.07, 8, 18)), toon(0xe8c07a), 0.58, -0.28, 0.36);
    coil.rotation.y = 0.6;
    g.add(coil);
    g.add(mesh(cyl('caveRope', 0.04, 0.04, 0.6, 6), toon(0xe8c07a), 0.78, -0.55, 0.36));
  },
  duckhunt(g) {
    // A blue duck inside a red laser crosshair.
    const body = mesh(sph(0.55), toon(0x3f7be6), 0, -0.1, 0);
    body.scale.set(1.35, 0.85, 0.9);
    g.add(body);
    g.add(mesh(sph(0.34), toon(0x2fae62), 0.62, 0.38, 0));
    const beak = mesh(sph(0.17), toon(0xffa630), 0.98, 0.32, 0);
    beak.scale.set(1.6, 0.5, 1);
    g.add(beak);
    g.add(mesh(sph(0.08), toon(COLORS.white), 0.72, 0.48, 0.26));
    g.add(mesh(sph(0.045), toon(COLORS.ink), 0.75, 0.48, 0.32));
    const wing = mesh(sph(0.42), toon(0x2a59bd), -0.1, 0.25, 0.35);
    wing.scale.set(1.1, 0.25, 0.8);
    wing.rotation.x = -0.6;
    g.add(wing);
    g.add(mesh(sharedGeo('icon-dhRing', () => new THREE.TorusGeometry(0.95, 0.07, 8, 32)), toon(0xff3b5c), 0, 0, 0.5));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const tick = mesh(box('dhTick', 0.1, 0.4, 0.1, 0.03), toon(0xff3b5c), Math.sin(a) * 0.95, Math.cos(a) * 0.95, 0.5);
      tick.rotation.z = -a;
      g.add(tick);
    }
  },
  adventure(g) {
    // A barrel that says OPEN, with a rubber duck in a pirate hat on the lid.
    g.add(mesh(cyl('advBarrel', 0.5, 0.5, 1.0), toon(0xc68a52), 0, -0.45, 0));
    g.add(mesh(cyl('advBulge', 0.57, 0.57, 0.5), toon(0xc68a52), 0, -0.45, 0));
    for (const y of [-0.85, -0.05]) g.add(mesh(cyl('advBand', 0.53, 0.53, 0.07), toon(0x6b5a7a), 0, y, 0));
    g.add(mesh(cyl('advLid', 0.47, 0.47, 0.06), toon(0x8f5f3a), 0, 0.06, 0));
    g.add(mesh(box('advOpen', 0.62, 0.24, 0.12, 0.05), toon(0xe0364f), 0, -0.45, 0.52));
    const body = mesh(sph(0.32), toon(0xffd23f), -0.05, 0.36, 0);
    body.scale.set(1.25, 0.8, 1);
    g.add(body);
    g.add(mesh(sph(0.22), toon(0xffd23f), 0.2, 0.7, 0.05));
    const beak = mesh(sph(0.11), toon(0xff8c2a), 0.42, 0.66, 0.1);
    beak.scale.set(1.4, 0.5, 1);
    g.add(beak);
    g.add(mesh(sph(0.045), toon(COLORS.ink), 0.3, 0.76, 0.22));
    g.add(mesh(cyl('advTricorn', 0.4, 0.4, 0.09, 3), toon(COLORS.ink), 0.18, 0.92, 0.05));
    g.add(mesh(cyl('advHat', 0.17, 0.24, 0.2), toon(COLORS.ink), 0.18, 1.0, 0.05));
    g.add(mesh(sph(0.05), toon(COLORS.white), 0.18, 1.0, 0.26));
  },
  lighthouse(g) {
    // A striped lighthouse on its rock with the lamp lit, and a lamp crystal floating beside it.
    g.add(mesh(cyl('lhRock', 0.8, 0.95, 0.35, 10), toon(COLORS.rockDark), 0, -1.0, 0));
    for (let i = 0; i < 4; i++) g.add(mesh(cyl(`lhBand${i}`, 0.42 - i * 0.05, 0.47 - i * 0.05, 0.42), toon(i % 2 ? 0xff5d73 : COLORS.white), 0, -0.62 + i * 0.42, 0));
    g.add(mesh(cyl('lhDeck', 0.4, 0.4, 0.08), toon(COLORS.ink), 0, 0.9, 0));
    g.add(mesh(sph(0.22), toon(0xfff1a8, { emissive: 0x886600 }), 0, 1.13, 0));
    g.add(mesh(sharedGeo('icon-lhRoof', () => new THREE.ConeGeometry(0.36, 0.36, 12)), toon(0xff5d73), 0, 1.47, 0));
    g.add(mesh(box('lhDoor', 0.26, 0.36, 0.08, 0.04), toon(0x8a5a3a), 0, -0.62, 0.45));
    const c = mesh(sharedGeo('icon-lhCrystal', () => new THREE.OctahedronGeometry(0.2, 0)), toon(0x8ff0ff, { emissive: 0x226677 }), 0.75, 0.35, 0.2);
    c.scale.y = 1.5;
    g.add(c);
  },
  party(g) {
    g.add(mesh(box('gift', 1.2, 1.0, 1.2, 0.1), toon(0xb5179e), 0, -0.2, 0));
    g.add(mesh(box('giftLid', 1.34, 0.26, 1.34, 0.08), toon(0xd94cc0), 0, 0.38, 0));
    g.add(mesh(box('ribbonX', 0.22, 1.32, 1.36, 0.04), toon(COLORS.gold), 0, -0.04, 0));
    g.add(mesh(box('ribbonZ', 1.36, 1.32, 0.22, 0.04), toon(COLORS.gold), 0, -0.04, 0));
    for (const s of [-1, 1]) {
      const loop = mesh(sharedGeo('icon-bow', () => new THREE.TorusGeometry(0.22, 0.07, 8, 16)), toon(COLORS.gold), s * 0.22, 0.68, 0);
      loop.rotation.set(0, Math.PI / 2, s * 0.6);
      g.add(loop);
    }
    [[0xff5d73, -0.75, 0.9, 0.2], [0x4cc9f0, 0.8, 0.75, -0.1], [0x3ddc97, 0.5, 1.15, 0.3], [0xffc93c, -0.45, 1.25, -0.2]].forEach(([c, x, y, z], i) => {
      const bit = mesh(box('confetti', 0.16, 0.16, 0.05, 0.02), toon(c), x, y, z);
      bit.rotation.set(i, i * 0.7, i * 1.3);
      g.add(bit);
    });
  },
  spelling(g) {
    const cube = mesh(box('abc', 1.2, 1.2, 1.2, 0.14), toon(0xff9fd0));
    const faces = [['A', 0, 0, 0.61, 0], ['B', 0.61, 0, 0, Math.PI / 2], ['C', -0.61, 0, 0, -Math.PI / 2], ['Æ', 0, 0, -0.61, Math.PI]];
    for (const [ch, x, y, z, ry] of faces) {
      const f = new THREE.Mesh(sharedGeo('icon-face', () => new THREE.PlaneGeometry(1.0, 1.0)), glyphMaterial(ch));
      f.position.set(x, y, z);
      f.rotation.y = ry;
      cube.add(f);
    }
    g.add(cube);
  },
};

export function makeGameIcon(key) {
  const g = new THREE.Group();
  (ICONS[key] || ICONS.football)(g);
  return g;
}
