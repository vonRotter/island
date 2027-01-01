import * as THREE from 'three';
import { COLORS, toon } from '../../core/palette.js';
import { glyphMaterial } from '../../core/edu.js';
import { mesh, box, cyl, cone, tiledRoof, WOOD, WOOD_DARK } from './island.js';

/** The school house: a white clapboard house with a red roof, a bell tower and a chalkboard. Door at +z. */
export function makeSchool(M) {
  const g = new THREE.Group();
  const w = 6.0, d = 4.2, h = 2.7;
  g.add(mesh(box(w + 0.3, 0.35, d + 0.3), 0x9a94b2, 0, 0.17, 0));
  g.add(mesh(box(w, h, d), 0xfffaf0, 0, 0.35 + h / 2, 0));
  for (let i = 0; i < 5; i++) g.add(mesh(box(w + 0.04, 0.05, d + 0.04), 0xe8dcc8, 0, 0.7 + i * 0.5, 0, false)); // clapboards
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(box(0.22, h, 0.22), 0x4c8bd6, sx * (w / 2 - 0.05), 0.35 + h / 2, sz * (d / 2 - 0.05)));
  g.add(mesh(box(w + 0.1, 0.18, d + 0.1), 0x4c8bd6, 0, 0.35 + h, 0));
  g.add(...tiledRoof(w + 0.7, d + 0.9, 2.0, 0xd94a4a, 0.35 + h + 0.05));
  // the bell tower on the ridge
  const top = 0.35 + h + 2.0;
  g.add(mesh(box(1.1, 1.0, 1.1), 0xfffaf0, 0, top + 0.2, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(box(0.12, 0.8, 0.12), 0x4c8bd6, sx * 0.5, top + 1.05, sz * 0.5));
  g.add(mesh(cone(0.95, 1.1, 4), 0xd94a4a, 0, top + 2.0, 0).rotateY(Math.PI / 4));
  const bell = new THREE.Group();
  bell.add(mesh(cone(0.3, 0.42, 12), COLORS.gold, 0, 0, 0), mesh(cyl(0.06, 0.06, 0.1, 8), COLORS.gold, 0, -0.24, 0, false));
  bell.position.set(0, top + 1.05, 0);
  g.add(bell);
  g.userData.bell = bell;
  // the step and the windows (the door is Asta's: homes.js)
  const dz = d / 2 + 0.03;
  g.add(mesh(box(1.8, 0.14, 0.9), WOOD, 0, 0.07, dz + 0.5));
  for (const x of [-1.9, 1.9]) {
    const win = new THREE.Group();
    win.add(mesh(box(1.06, 0.96, 0.08), 0xffffff, 0, 0, 0, false), mesh(box(0.9, 0.8, 0.1), M.win, 0, 0, 0.02, false));
    win.add(mesh(box(0.06, 0.8, 0.12), 0xffffff, 0, 0, 0.04, false), mesh(box(0.9, 0.06, 0.12), 0xffffff, 0, 0, 0.04, false));
    win.position.set(x, 0.35 + h * 0.56, dz);
    g.add(win);
  }
  // a chalkboard easel by the door: A B C over 1 2 3
  const board = new THREE.Group();
  board.add(mesh(box(1.3, 1.0, 0.08), WOOD_DARK, 0, 0, 0), mesh(box(1.16, 0.86, 0.1), 0x2f5d50, 0, 0, 0.01, false));
  const letters = new THREE.Group();
  ['A', 'B', 'C', '1', '2', '3'].forEach((ch, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), glyphMaterial(ch, { fg: i < 3 ? '#ffffff' : '#ffe14a', stroke: '#2f5d50' }));
    m.position.set(-0.36 + (i % 3) * 0.36, i < 3 ? 0.19 : -0.19, 0.07);
    letters.add(m);
  });
  board.add(letters);
  Object.assign(g.userData, { board, letters }); // (school.js draws on it)
  for (const sx of [-0.5, 0.5]) board.add(mesh(box(0.07, 1.5, 0.07), WOOD, sx, -0.35, -0.04));
  board.add(mesh(box(0.07, 1.4, 0.07), WOOD, 0, -0.4, -0.35).rotateX(0.45));
  board.position.set(2.1, 1.1, dz + 0.9);
  board.rotation.x = -0.28;
  g.add(board);
  // a little apple on the step and a flag pole to the side
  g.add(mesh(cyl(0.05, 0.05, 3.6, 6), 0xffffff, w / 2 + 0.8, 1.8, dz - 0.3));
  const flag = mesh(box(0.8, 0.5, 0.03), 0x3ddc97, w / 2 + 1.22, 3.3, dz - 0.3);
  g.add(flag);
  g.userData.flag = flag;
  g.add(mesh(new THREE.SphereGeometry(0.16, 10, 8), toon(0xff4f6d), -0.6, 0.3, dz + 0.55));
  return g;
}

/** Asta the teacher, an old tortoise: a big shell of plates, a wrinkled throat, half-moon glasses on a cord, and a shawl. */
export function astaExtras(p) {
  const shell = new THREE.Group(), dome = (r, c, z) => mesh(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, 0, z);
  const top = dome(0.5, 0x8a6a3c, 0);
  top.scale.y = 0.85;
  shell.add(top, mesh(cyl(0.53, 0.5, 0.1, 20), 0xe2c88a, 0, 0, 0));
  const plate = (x, z, y, r) => { const q = mesh(cyl(r * 0.72, r, 0.07, 6), 0xb58c50, x, y, z, false); q.lookAt(x * 2.4, y * 2.2 + 0.1, z * 2.4); q.rotateX(Math.PI / 2); shell.add(q); };
  plate(0, 0.001, 0.43, 0.19);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; plate(Math.sin(a) * 0.35, Math.cos(a) * 0.35, 0.26, 0.15); }
  shell.position.set(0, 0.58, -0.26);
  shell.rotation.x = -Math.PI / 2 + 0.12;
  p.add(shell);
  for (let i = 0; i < 2; i++) { const w = mesh(new THREE.TorusGeometry(0.375, 0.022, 6, 20), 0x84995a, 0, 0.64 + i * 0.07, 0.03, false); w.rotation.x = Math.PI / 2; p.add(w); }
  // glasses low on the nose, and the cord round the neck
  for (const s of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.085, 0.014, 6, 14), COLORS.ink, s * 0.14, 0.77, 0.41, false); p.add(r); }
  p.add(mesh(box(0.1, 0.018, 0.018), COLORS.ink, 0, 0.78, 0.43, false));
  // the shawl: two ends crossed in front, held by a brooch
  for (const s of [-1, 1]) { const e = mesh(box(0.2, 0.5, 0.05), s < 0 ? 0xc0504d : 0xd0605a, s * 0.12, 0.4, 0.37, false); e.rotation.z = -s * 0.42; p.add(e); }
  p.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), COLORS.gold, 0, 0.5, 0.42, false));
}
