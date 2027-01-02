// Helpers for the solo island core tests built on the island helper (helper.mjs).
import { startIsland, sim, island, press } from './helper.mjs';

/** Hold a key for s seconds of game time. */
export async function hold(page, code, s) {
  await page.evaluate((code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true })), code);
  await sim(page, s);
  await page.evaluate((code) => window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })), code);
  await sim(page, 1 / 30);
}

/** Put the bean at (x, z) on the ground there, facing (fx, fz), out walking. */
export async function tp(page, x, z, fx = 0, fz = 1) {
  await island(page, (I, S, G, [x, z, fx, fz]) => {
    const P = I.player;
    P.x = x; P.z = z; P.lx = undefined; P.fx = fx; P.fz = fz; P.air = false; P.on = null;
    I.groundCheck(P, I.walkState);
    P.ch.face(fx, fz);
  }, [x, z, fx, fz]);
}

/** Close any panel, dialog or line and stand out walking. */
export async function toWalk(page) {
  for (let i = 0; i < 12; i++) {
    const m = await island(page, (I) => I.mode);
    if (m === 'walk' && !(await island(page, (I) => !!I.dlg))) return;
    if (m === 'dialog') await press(page, 'KeyE');
    else if (m === 'today') await island(page, (I) => { I.hud.setPanel(null); I.mode = 'walk'; });
    else await press(page, 'KeyQ');
    await sim(page, 0.35);
  }
}

/** The text of what [E] would do right now ('' when nothing). */
export async function useText(page) {
  return island(page, (I) => { const ia = I.interactions(); return I.useAction(ia)?.text || ''; });
}

/** Press [E] (use) for one frame and let it settle. */
export async function use(page, s = 0.3) {
  await press(page, 'KeyE');
  await sim(page, s);
}

/** Any raw string keys of the island or the arcade left in the visible text ("isl.x.y", "arc.x"). */
export async function rawKeys(page) {
  return page.evaluate(() => {
    const txt = document.body.innerText;
    return [...new Set(txt.match(/\b(isl|market|loom|school|les|mend|air|sail|feast|arc|zz|zb|td|ev|lk|gh|spr|hop|cafe|pz|ks|kp|tut|pause|assist|pg|map|jn|fx|sea|dive|coach|town|camp|board|house|mine|up|page|story|place|pup)\.[a-zA-Z0-9_.]+[a-zA-Z0-9_]/g) || [])];
  });
}

/** Talk to a villager right here (they stand beside you, awake), and go through what they say: picks are the choices, in order. */
export async function talkTo(page, id, picks = []) {
  await toWalk(page);
  await island(page, (I, S, G, id) => {
    const n = I.npc(id), P = I.player;
    n.sleep = n.inside = false; n.doorAnim = null; n.x = P.x + 1; n.z = P.z; n.route = [];
    I.talkTo(n);
  }, id);
  return listen(page, picks);
}

/** Go through a dialog to its end: picks are the choices, in order (then the first one). Returns the text keys said. */
export async function listen(page, picks = []) {
  const said = [], left = [...picks];
  const at = () => island(page, (I) => (I.dlg ? `${I.dlg.lines[I.dlg.i].key}|${I.dlg.i}` : ''));
  await sim(page, 0.3);
  for (let i = 0; i < 60; i++) {
    const d = await island(page, (I, S, G, pick) => {
      const d = I.dlg;
      if (!d) return null;
      const L = d.lines[d.i];
      if (L.choices && pick !== undefined) d.choice = pick;
      return { key: L.key || L.text, choice: !!L.choices };
    }, left[0]);
    if (!d && await island(page, (I) => I.mode === 'festival' && !!I.town.camp.sitting)) { await sim(page, 0.5); continue; } // (dusk falls by the fire, or it is day again)
    if (!d) break;
    if (said[said.length - 1] !== d.key) said.push(d.key);
    const was = await at();
    await press(page, 'KeyE');
    await sim(page, 0.4);
    if (d.choice && await at() !== was) left.shift();
  }
  return said;
}

/** The puzzle that is open now: solved (or 'skipped', or left with {}). */
export async function solve(page, result = { solved: true }) {
  await sim(page, 0.3);
  await page.evaluate(() => window.game.tutorialCard?.answer('skip'));
  await sim(page, 0.3);
  await island(page, (I, S, G, r) => I.puzzles.runner.onExit(r), result);
  await sim(page, 0.3);
}

/** A new arrival, from the walk up to the cottage until Aunt Hazel has given it to them. pick: 0 "show me how", 1 "I know". */
export async function arrive(page, opts = {}, pick = 0) {
  await startIsland(page, { ...opts, intro: false, save: (S) => { S.town.arrived = true; } });
  await tp(page, -11, -9.5, 0, -1);
  await sim(page, 1);
  const said = await listen(page, [pick]);
  await toWalk(page);
  return said;
}
