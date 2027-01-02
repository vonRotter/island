import * as THREE from 'three';
import { heightAt } from './map.js';

// The talk camera: while somebody here talks with you, the view comes down and close, so you see who they are. It keeps
// to the south side (so nothing turns round on you) but steps a little to the left or right until both are seen, and
// nothing big stands between. Lines without a speaker nearby (signs, letters, thoughts) leave the view alone, and so do
// scenes with a view of their own (camView).

const UP = 2.75, BACK = 6.3; // from the middle between the two
const LOOK = 0.62; // what it looks at, over the ground (low: the speech box covers the bottom of the picture)
const NEAR = 6; // a speaker farther off than this is not who you are standing with
const SIDES = [0, 0.35, -0.35, 0.7, -0.7];
const TURN = 0.85; // how far the two turn from each other towards the camera (radians, at most)

const ease = (k) => k * k * (3 - 2 * k);

const ray = new THREE.Raycaster(), dir = new THREE.Vector3();
/** The first of these views from which all the spots are seen, or else the one that sees the most of them. own: what may stand in front. */
export function clearView(scene, views, spots, own = []) {
  const things = scene.children.filter((o) => o.visible && !own.includes(o));
  let best = views[0], most = -1;
  for (const from of views) {
    if (from.y < heightAt(from.x, from.z) + 0.8) continue;
    let n = 0;
    for (const s of spots) {
      const len = dir.copy(s).sub(from).length();
      ray.set(from, dir.normalize());
      ray.far = len - 1.1;
      if (!ray.intersectObjects(things, true).some((h) => h.object.isMesh && h.object.visible && !h.object.material?.transparent)) n++;
    }
    if (n > most) { most = n; best = from; }
    if (n === spots.length) break;
  }
  return best;
}

export class TalkCam {
  constructor(host) {
    this.host = host;
    this.k = 0;
    this.who = null; // the villager you are talking with
    this.dlg = null;
    this.pos = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.mid = new THREE.Vector3();
    this.low = 0;
  }

  /** Who you are standing with in this conversation, or null. */
  partner(d, P) {
    for (const L of d.lines) {
      const n = L.who && this.host.npc(L.who);
      if (n && !n.gone && !n.inside && n.model.group.visible && Math.hypot(n.x - P.x, n.z - P.z) < NEAR) return n;
    }
    return null;
  }

  start(n, P) {
    this.who = n;
    const y = Math.max(P.y || 0, heightAt(n.x, n.z)), dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz) || 1;
    this.mid.set((n.x + P.x) / 2, y, (n.z + P.z) / 2);
    this.look.copy(this.mid).setY(y + LOOK);
    const back = BACK + Math.max(0, d - 1.5) * 0.7, seen = (a) => Math.abs((dx * Math.cos(a) - dz * Math.sin(a)) / d); // how far apart they are across the picture
    const at = (a) => new THREE.Vector3(this.mid.x + Math.sin(a) * back, y + UP, this.mid.z + Math.cos(a) * back);
    const order = SIDES.slice().sort((a, b) => Math.min(0.62, seen(b)) - Math.min(0.62, seen(a)) || Math.abs(a) - Math.abs(b));
    const views = order.map(at), pos = clearView(this.host.scene, views, [this.mid.clone().setY(y + 0.5)], [n.model.group, P.ch.group]), a = order[views.indexOf(pos)];
    this.pos.copy(pos);
    // half turned towards the camera, each of them
    const turn = (model, x, z) => {
      const from = Math.atan2(x, z); let to = a - from; to = Math.atan2(Math.sin(to), Math.cos(to));
      const r = from + THREE.MathUtils.clamp(to, -TURN, TURN);
      model.face(Math.sin(r), Math.cos(r));
    };
    this.turn = () => { turn(n.model, -dx, -dz); turn(P.ch, dx, dz); };
  }

  update(dt) {
    const { host } = this, P = host.player, d = host.mode === 'dialog' && !host.camView ? host.dlg : null;
    if (d && d !== this.dlg && P) {
      const n = this.partner(d, P);
      if (n && (n !== this.who || this.k === 0)) this.start(n, P);
      this.on = !!n;
    }
    this.dlg = d;
    const on = !!d && this.on;
    if (on) { this.turn(); this.nod(d); }
    this.k = dt ? THREE.MathUtils.clamp(this.k + (on ? dt / 0.55 : -dt / 0.45), 0, 1) : 0;
    if (!this.k && !on) this.who = null;
    return ease(this.k);
  }

  /** How far off the nearer of the two is. */
  nearest(camera) {
    const P = this.host.player, n = this.who;
    return Math.min(...[P, n].filter(Boolean).map((o) => camera.position.distanceTo(_v.set(o.x, this.mid.y + 0.7, o.z))));
  }

  /** Whoever speaks nods along at the start of a line. */
  nod(d) {
    const n = this.host.npc(d.lines[d.i].who), k = Math.max(0, 1 - d.t / 1.3);
    if (n?.model.pivot && !n.sleep) n.model.pivot.rotation.x = Math.sin(d.t * 15) * 0.085 * k;
  }

  /** Bring the camera in: called when the usual view has been worked out. */
  apply(camera, target) {
    const k = ease(this.k);
    if (!k) { camera.lookAt(target); return; }
    camera.position.lerp(this.pos, k);
    const many = (this.dlg?.lines[this.dlg.i].choices?.length || 0) > 3 ? 1 : 0; // (a long list of answers needs room: the two move up in the picture)
    this.low += (many - this.low) * 0.12;
    camera.lookAt(_v.copy(target).lerp(this.look, k).add(_w.set(0, -1.5 * this.low * k, 0)));
  }
}
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
