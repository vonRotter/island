// The balloon (src/island/air.js): Pip's drawing, Ulla's cloth, sewn together on the meadow. Every height has a wind of its
// own; one trip a day to an islet, with a neighbour who tells you something there. In the sea or at home: no harm done.
// Run: npm test -- air
import { clearToday, startIsland, open, close, island, sim, shot, press, test, assert, done, setTime, at } from './helper.mjs';
import { tp, use, useText, talkTo, listen, solve, toWalk, hold, rawKeys } from './isl.mjs';

const page = await open();
const DAY = at(2027, 4, 13, 10), D1 = 24 * 3600e3;
const A = () => island(page, (I, S) => { const a = I.town.air, R = a.run; return { ...S.air, mode: I.mode, phase: R?.phase, y: R?.y, fuel: R?.fuel, who: R?.who?.id, n: I.player && { x: I.player.x, z: I.player.z }, up: a.balloon.userData.top.visible, out: a.balloon.visible }; });
const toBasket = async () => { await toWalk(page); await tp(page, 21.5, 22.4, 0, -1); await sim(page, 0.3); };
/** A pilot who thinks ahead: for every height, where would it take me, and could I come down on the islet from there? window.airStep(a, mind) -> the stick. */
const PILOT = () => {
  const go = (R, h, s) => { const y = s.y + 0.45 + s.vy * 0.9; return y < h - 2.5 ? 1 : y > h + 3.5 ? -1 : 0; };
  window.airStep = (a, M) => {
    const R = a.run;
    if (R.good) return { y: -1 };
    if (R.t >= (M.look || 0)) {
      M.look = R.t + 1;
      let best = null;
      for (let i = 0; i < 5; i++) {
        const s = { x: R.x, y: R.y, z: R.z, vx: R.vx, vy: R.vy, vz: R.vz };
        for (let t = 0; t < 16; t += 0.12) {
          const u = go(R, 10.5 + 11 * i, s);
          a.step(s, u > 0, u < 0, 0.12);
          const d = Math.hypot(R.at.x - s.x, R.at.z - s.z), v = (d < 7 ? t - 100 : d + t * 0.5) + (M.i === undefined || M.i === i ? 0 : 6); // (it costs gas to change your mind)
          if (!best || v < best.v) best = { v, i };
        }
      }
      M.i = best.i;
      M.to = 10.5 + 11 * best.i;
    }
    return { y: go(R, M.to, R) };
  };
};
/** Fly to the islet (in no time). */
const fly = async () => {
  await page.evaluate(PILOT);
  return page.evaluate(() => { const a = window.game.current.town.air, M = {}; let t = 0; while (a.run?.phase === 'fly' && t < 150) { a.updateAir(window.airStep(a, M), 0.05); t += 0.05; } return Math.round(t); });
};

await test('Pip has a drawing (when Ulla has lived here for three days), Ulla has the cloth, and you sew', async () => {
  await startIsland(page, { time: DAY, save: (S) => { for (const id of ['hazel', 'rosa', 'bram', 'grumbleton', 'pip', 'hoot', 'coach', 'mumble', 'ulla', 'asta']) S.npcs[id] = { pts: 4, talkAt: 0, giftAt: 0, ev: 0, q: 0, met: true }; } });
  await clearToday(page);
  await island(page, (I, S) => { S.town.settled.ulla = Math.max(...Object.values(S.town.settled)) + 99; I.town.refresh(); });
  assert(!(await island(page, (I) => I.town.air.hasNews('pip'))) && !(await A()).out, 'not yet');
  await island(page, (I, S) => { S.town.settled.ulla = S.town.last; I.town.refresh(); });
  await tp(page, 40, 13);
  assert((await talkTo(page, 'pip')).includes('air.pip.ask.3'), 'Pip asks');
  await toBasket();
  assert(/cloth/.test(await useText(page)) && (await A()).out && !(await A()).up, await useText(page));
  await tp(page, 40, 13);
  assert((await talkTo(page, 'ulla')).includes('air.ulla.ask.3') && (await A()).step === 2, 'Ulla has it');
  await island(page, (I) => I.giveItems([['wood', 10]], true));
  await toBasket();
  await shot(page, 'air-parts');
  await use(page);
  await use(page);
  assert(await island(page, (I) => I.mode) === 'puzzle', await useText(page));
  await solve(page);
  await sim(page, 5);
  assert((await A()).step === 3 && (await A()).up, JSON.stringify(await A()));
});

await test('a trip with Aunt Hazel: the burner lifts, the winds carry, and on the islet she tells you about the ticket', async () => {
  await island(page, (I, S) => { S.npcs.hazel.pts = 60; for (const id of ['hazel', 'pip']) { const n = I.npc(id); n.sleep = false; } });
  await toBasket();
  await use(page);
  await shot(page, 'air-who');
  const first = await island(page, (I) => I.dlg.lines[0].choices[0]);
  assert(first === 'isl.npc.hazel', `those who like you best, first: ${first}`);
  await listen(page, [0]);
  let a = await A();
  assert(a.mode === 'air' && a.who === 'hazel', JSON.stringify(a));
  await sim(page, 1);
  assert((await A()).y < 0.5, 'without the burner it stays down');
  await hold(page, 'KeyW', 3);
  a = await A();
  assert(a.y > 6 && a.fuel < 34, `W heats: ${a.y} m`);
  await hold(page, 'KeyE', 2);
  const up = (await A()).y;
  assert(up > a.y + 4, `so does E: ${up}`);
  await hold(page, 'KeyS', 2.5);
  assert((await A()).y < up, 'S lets the air out');
  assert(!(await rawKeys(page)).length, `raw keys: ${await rawKeys(page)}`);
  await shot(page, 'air-up');
  const t = await fly();
  a = await A();
  assert(a.phase === 'isle' && a.trips === 1 && a.isles.birds === 1, `${t} s: ${JSON.stringify(a)}`);
  await sim(page, 1.6);
  await shot(page, 'air-isle');
  const said = await listen(page, [1]);
  assert(['air.see.birds', 'air.hazel.1', 'air.hazel.3', 'air.hazel.said.b'].every((k) => said.includes(k)), JSON.stringify(said));
  await sim(page, 6);
  a = await A();
  const r = await island(page, (I, S) => ({ glass: S.inv.find((i) => i.id === 'seaGlass')?.n, pts: S.npcs.hazel.pts, busy: I.npc('hazel').busy, over: I.npc('hazel').yOverride, cam: !!I.camView }));
  assert(a.mode === 'walk' && !a.phase && a.talks.hazel === 1 && r.glass === 4 && r.pts >= 85 && !r.busy && r.over === null && !r.cam, JSON.stringify([a, r]));
});

await test('one trip a day; the next day to another islet, alone; in the sea the trip is still yours', async () => {
  await toBasket();
  assert(/tomorrow/.test(await useText(page)), await useText(page));
  await setTime(page, DAY + D1);
  await sim(page, 1);
  await clearToday(page);
  await toBasket();
  await use(page);
  const c = await island(page, (I) => I.dlg.lines[0].choices);
  await listen(page, [c.indexOf('air.alone')]);
  assert((await A()).mode === 'air' && !(await A()).who, JSON.stringify(await A()));
  await island(page, (I) => { Object.assign(I.town.air.run, { x: 75, z: -40, y: 9, high: 20 }); });
  await hold(page, 'KeyS', 2.4);
  await sim(page, 3);
  await toBasket();
  let a = await A();
  assert(a.mode === 'walk' && a.trips === 1 && a.flown !== undefined && /climb/.test(await useText(page)), `${JSON.stringify(a)} ${await useText(page)}`);
  await use(page);
  await listen(page, [c.indexOf('air.alone')]);
  await sim(page, 0.7);
  await press(page, 'KeyQ');
  await sim(page, 3);
  await toBasket();
  assert((await A()).mode === 'walk' && (await A()).trips === 1, 'giving up costs nothing either');
  await use(page);
  await listen(page, [c.indexOf('air.alone')]);
  await fly();
  await sim(page, 1.6);
  const said = await listen(page);
  await sim(page, 6);
  a = await A();
  assert(said.join() === 'air.see.sun' && a.trips === 2 && a.mode === 'walk' && Math.hypot(a.n.x - 21.5, a.n.z - 22.4) < 1, JSON.stringify([said, a]));
});

await test('every day for a year: the islet lies in open sea, no wind goes straight there, and a good pilot gets there', async () => {
  await page.evaluate(PILOT);
  const flown = await page.evaluate(async () => {
    const { winds } = await import('/src/island/air.js'), a = window.game.current.town.air, out = { miss: [], t: [], fuel: 99 };
    a.start(null);
    const was = { ...a.run };
    for (let d = 20000; d < 20365; d += 3) {
      const W = winds(d), M = {}, R = a.run = { ...was, ...W, t: 0, good: false, high: 0, at: { x: 21.5 + Math.cos(W.goal) * 80, z: 20.5 + Math.sin(W.goal) * 80 } };
      for (; R.t < 150; R.t += 0.05) {
        const u = window.airStep(a, M).y;
        if (u > 0 && R.fuel > 0) R.fuel -= 0.05;
        a.step(R, u > 0 && R.fuel > 0, u < 0, 0.05);
        R.y = Math.max(R.y, a.floor(R));
        R.high = Math.max(R.high, R.y);
        R.good = R.high > 3 && a.onIsle(a.comesDown());
        if (R.high > 3 && R.y <= a.floor(R)) break;
      }
      if (!a.onIsle(R)) out.miss.push(d);
      out.t.push(Math.round(R.t));
      out.fuel = Math.min(out.fuel, Math.floor(R.fuel));
    }
    a.run = was;
    a.reset();
    out.t.sort((x, y) => x - y);
    return { miss: out.miss, t: [out.t[0], out.t[out.t.length >> 1], out.t.at(-1)], fuel: out.fuel };
  });
  console.log(`   ${JSON.stringify(flown)}`);
  assert(!flown.miss.length && flown.fuel > 1, JSON.stringify(flown));
  const bad = await page.evaluate(async () => {
    const { winds, FLYERS, ISLES } = await import('/src/island/air.js'), { heightAt } = await import('/src/island/map.js'), I18 = await import('/src/core/i18n.js');
    const out = [], off = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
    for (let d = 20000; d < 20365; d++) {
      const W = winds(d), x = 21.5 + Math.cos(W.goal) * 80, z = 20.5 + Math.sin(W.goal) * 80, w = W.layers.map((l) => off(l.a, W.goal));
      for (let k = 0; k < 12; k++) if (heightAt(x + Math.cos(k / 2) * 9, z + Math.sin(k / 2) * 9) > -0.5) { out.push(`${d}: land`); break; }
      if (w.some((a) => Math.abs(a) < 0.35) || !w.some((a) => a > 0 && a < 0.9) || !w.some((a) => a < 0 && a > -0.9)) out.push(`${d}: ${w}`);
    }
    const was = I18.getLang(), need = [...FLYERS.flatMap((f) => ['up', 'sea', '1', '2', '3', 'a', 'b', 'said.a', 'said.b', 'again'].map((k) => `air.${f}.${k}`)), ...Object.keys(ISLES).flatMap((i) => [`air.isle.${i}`, `air.see.${i}`])];
    const text = {};
    for (const lang of ['en', 'no']) { I18.setLang(lang); text[lang] = need.map((k) => I18.t(k)); need.forEach((k, i) => { if (text[lang][i] === k || !text[lang][i]) out.push(`${lang} ${k}`); }); }
    need.forEach((k, i) => { if (text.en[i] === text.no[i]) out.push(`the same: ${k}`); });
    I18.setLang(was);
    return out;
  });
  assert(!bad.length, bad.slice(0, 6).join(' | '));
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 3).join('\n')); });
await close(page);
done();
