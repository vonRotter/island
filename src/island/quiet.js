import * as THREE from 'three';
import { toon } from '../core/palette.js';
import { mesh, cyl, cone } from './models/island.js';
import { PLAZA } from './map.js';

// How quiet the island looks. When you come ashore only four people are left: the fountain is dry, there is grass between
// the cobbles, the flower beds on the square are bare, and no flags hang anywhere. While you sit at the welcome dinner the
// neighbours' work of the week shows: the square is swept, the fountain runs, and the flags are up (town.js dinnerEnd).
// map.cheer: what shows then; map.worn: what shows before.

/** Grass between the cobbles, a dry fountain full of leaves, and weeds in the beds. rand: () => 0..1; beds: [[x, z]]. */
export function makeWorn(rand, beds) {
  const g = new THREE.Group(), greens = [0x7fa83c, 0x93b84a, 0x6b9338].map((c) => toon(c)), leaves = [0xd98a3a, 0xb8652e, 0xe0b04a].map((c) => toon(c));
  const tuft = (x, z, y, s) => {
    for (let i = 0; i < 4; i++) {
      const b = mesh(cone(0.055 * s, (0.34 + rand() * 0.3) * s, 4), greens[i % 3], x + (rand() - 0.5) * 0.22 * s, y + 0.15 * s, z + (rand() - 0.5) * 0.22 * s, false);
      b.rotation.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
      g.add(b);
    }
  };
  for (let i = 0; i < 26; i++) { const a = rand() * 6.283, r = 2.7 + rand() * (PLAZA.r - 3.1); tuft(PLAZA.x + Math.cos(a) * r, PLAZA.z + Math.sin(a) * r, 0.1, 0.9 + rand() * 0.7); }
  for (const [x, z] of beds) for (let i = 0; i < 7; i++) { const a = rand() * 6.283, r = rand() * 0.75; tuft(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.36, 0.8 + rand() * 0.6); }
  // the fountain: dry, with last year's leaves in it
  g.add(mesh(cyl(1.76, 1.76, 0.05, 20), 0x8b8578, PLAZA.x, 0.625, PLAZA.z, false), mesh(cyl(0.61, 0.61, 0.05, 14), 0x8b8578, PLAZA.x, 1.935, PLAZA.z, false));
  for (let i = 0; i < 16; i++) {
    const a = rand() * 6.283, r = 0.45 + rand() * 1.1, l = mesh(cyl(0.13, 0.16, 0.03, 5), leaves[i % 3], PLAZA.x + Math.cos(a) * r, 0.67 + rand() * 0.05, PLAZA.z + Math.sin(a) * r, false);
    l.rotation.set((rand() - 0.5) * 0.6, rand() * 3, (rand() - 0.5) * 0.6);
    g.add(l);
  }
  return g;
}
