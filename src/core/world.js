import * as THREE from 'three';
import { COLORS, toon, sharedGeo, faceted } from './palette.js';

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function addLights(scene, { size = 30, target = new THREE.Vector3(), dir = new THREE.Vector3(-0.5, 1, 0.6) } = {}) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x9ad48a, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dd, 1.9);
  sun.position.copy(target).add(dir.clone().normalize().multiplyScalar(40));
  sun.target.position.copy(target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const c = sun.shadow.camera;
  c.left = -size; c.right = size; c.top = size; c.bottom = -size;
  c.near = 1; c.far = 120;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  return { hemi, sun };
}

/** Screen-space vertical gradient used as scene.background. */

const ico = (r, d = 0) => sharedGeo(`ico${r}|${d}`, () => faceted(new THREE.IcosahedronGeometry(r, d)));
const sph = (r) => sharedGeo(`wsph${r}`, () => new THREE.SphereGeometry(r, 16, 12));

export function makeTree(rand = Math.random, scale = 1, leafColors = null) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(sharedGeo('trunk', () => new THREE.CylinderGeometry(0.22, 0.32, 1.6, 8)), toon(COLORS.trunk));
  trunk.position.y = 0.8;
  trunk.castShadow = true;
  g.add(trunk);
  const leafs = leafColors || [COLORS.leaf, COLORS.leafLight];
  const leaf = leafs[Math.floor(rand() * leafs.length)];
  const blobs = [[0, 2.1, 0, 1.1], [0.55, 1.75, 0.2, 0.75], [-0.5, 1.8, -0.15, 0.8], [0.05, 2.75, 0.05, 0.7]];
  for (const [x, y, z, r] of blobs) {
    const b = new THREE.Mesh(ico(1, 1), toon(leaf, { flat: true }));
    b.position.set(x, y, z);
    b.scale.setScalar(r);
    b.castShadow = true;
    g.add(b);
  }
  g.scale.setScalar(scale);
  g.rotation.y = rand() * Math.PI * 2;
  return g;
}

export function makeRock(rand = Math.random, scale = 1) {
  const m = new THREE.Mesh(ico(1, 0), toon(rand() < 0.5 ? COLORS.rock : COLORS.rockDark, { flat: true }));
  m.scale.set(scale * (0.9 + rand() * 0.4), scale * (0.6 + rand() * 0.3), scale * (0.9 + rand() * 0.4));
  m.rotation.set(rand(), rand() * 6, rand());
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function makeBush(rand = Math.random, scale = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(ico(0.5, 1), toon(COLORS.leaf, { flat: true }));
    b.position.set((i - 1) * 0.45, 0.3 + (i === 1 ? 0.15 : 0), (rand() - 0.5) * 0.3);
    b.scale.setScalar(0.8 + rand() * 0.4);
    b.castShadow = true;
    g.add(b);
  }
  g.scale.setScalar(scale);
  return g;
}

export function makeMushroom(capColor = 0xff5d73) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(sharedGeo('mushStem', () => new THREE.CylinderGeometry(0.35, 0.45, 0.7, 12)), toon(COLORS.icing));
  stem.position.y = 0.35;
  const cap = new THREE.Mesh(sharedGeo('mushCap', () => new THREE.SphereGeometry(0.9, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), toon(capColor));
  cap.position.y = 0.6;
  cap.scale.y = 0.75;
  g.add(stem, cap);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const dot = new THREE.Mesh(sph(0.13), toon(COLORS.white));
    dot.position.set(Math.cos(a) * 0.55, 1.1, Math.sin(a) * 0.55);
    dot.scale.y = 0.4;
    g.add(dot);
  }
  stem.castShadow = cap.castShadow = true;
  g.userData.cap = cap;
  return g;
}

let soccerTex = null;
/** White ball with dark patches, drawn once. */
export function soccerBallTexture() {
  if (soccerTex) return soccerTex;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#2b2340';
  const spots = [[64, 128], [192, 60], [192, 196], [320, 128], [448, 60], [448, 196], [0, 40], [512, 40], [320, 10], [320, 246]];
  for (const [x, y] of spots) {
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 26);
    }
    g.closePath();
    g.fill();
  }
  soccerTex = new THREE.CanvasTexture(c);
  soccerTex.colorSpace = THREE.SRGBColorSpace;
  soccerTex.userData.shared = true;
  return soccerTex;
}
