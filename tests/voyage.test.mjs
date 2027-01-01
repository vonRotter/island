// The Soggy Biscuit (src/island/voyage.js): Grumbleton admits that it does not sail; hull, sail and lantern; everybody on the pier;
// and then cargo for three harbours, back in the morning, with a neighbour along who tells you about it.
// Run: npm test -- voyage
import { clearToday, startIsland, open, close, island, sim, shot, press, test, assert, done, setTime, at } from './helper.mjs';
import { tp, use, useText, talkTo, listen, solve, toWalk, rawKeys } from './isl.mjs';

const page = await open();
const DAY = at(2027, 4, 13, 10), HOUR = 3600e3;
const key = async (k, s = 0.3) => { await press(page, k); await sim(page, s); };
const V = () => island(page, (I, S) => ({ ...S.sail, mode: I.mode, ship: I.map.ship.visible, coins: S.coins, z: I.map.ship.position.z, g: { x: I.npc('grumbleton').x, z: I.npc('grumbleton').z, busy: !!I.npc('grumbleton').busy, away: !!I.npc('grumbleton').away, over: I.npc('grumbleton').yOverride ?? null } }));
const toShip = async () => { await toWalk(page); await tp(page, 4.7, 50.4, 1, 0); await sim(page, 0.3); };
const give = (list) => island(page, (I, S, G, list) => I.giveItems(list, true), list);

await test('Grumbleton admits it: not before you are friends and the workshop is open', async () => {
  await startIsland(page, { time: DAY, save: (S) => { for (const id of ['hazel', 'rosa', 'bram', 'grumbleton', 'pip', 'hoot', 'coach', 'mumble', 'ulla', 'asta']) S.npcs[id] = { pts: 4, talkAt: 0, giftAt: 0, ev: 0, q: 0, met: true }; } });
  await clearToday(page);
  const asks = () => island(page, (I) => I.town.voyage.hasNews('grumbleton'));
  assert(!(await asks()), 'not yet');
  await island(page, (I, S) => { S.mend = { step: 2, job: null, done: {}, last: null }; S.npcs.grumbleton.pts = 60; I.town.refresh(); });
  assert(await asks(), 'now');
  await tp(page, 20, 18);
  const said = await talkTo(page, 'grumbleton');
  assert(said.includes('sail.g.ask.3') && (await V()).step === 1, JSON.stringify(said));
});

await test('hull, sail and lantern: three jobs, each with its own puzzle', async () => {
  for (const [what, list, step] of [['hull', [['wood', 20], ['stone', 6]], 2], ['sail', [['wood', 8], ['seaShell', 6]], 3], ['lantern', [['stone', 6], ['seaGlass', 3]], 4]]) {
    await toShip();
    assert(new RegExp(`the ${what} of`).test(await useText(page)), `${what}: ${await useText(page)}`);
    await give(list);
    for (let i = 0; i < 5 && !(await island(page, (I) => I.mode === 'puzzle')); i++) await use(page);
    assert(await island(page, (I) => I.mode) === 'puzzle', `${what}: ${await useText(page)}`);
    await solve(page);
    await sim(page, 5);
    await toWalk(page);
    assert((await V()).step === step, `${what}: ${JSON.stringify(await V())}`);
  }
  const look = await island(page, (I) => { const F = I.town.voyage.fix; return [F.hole.visible, F.planks.visible, F.rag.visible, F.lamp.visible, I.map.ship.userData.sailParts[0].visible]; });
  assert(look.join() === 'false,true,false,true,true', `the ship looks mended: ${look}`);
});

await test('the maiden voyage: everybody is on the pier, it sails out and comes home', async () => {
  await toShip();
  await use(page);
  await sim(page, 1.6);
  await sim(page, 1);
  const folk = await island(page, (I) => I.town.voyage.scene?.folk.length);
  assert(folk === 9, `${folk} neighbours on the pier`);
  await shot(page, 'sail-launch');
  const said = await listen(page, [1]);
  await sim(page, 4);
  const z = (await V()).z;
  assert(z > 60, `it sails: z ${z}`);
  await shot(page, 'sail-off');
  await sim(page, 2);
  said.push(...await listen(page));
  await sim(page, 2.5);
  said.push(...await listen(page));
  await sim(page, 0.5);
  const v = await V();
  assert(['sail.launch.4', 'sail.launch.6', 'sail.launch.8'].every((k) => said.includes(k)) && v.step === 5 && v.mode === 'walk' && Math.abs(v.z - 54) < 0.1 && !v.g.busy && v.g.over === null, JSON.stringify([said, v]));
});

await test('cargo for a harbour: what they ask for pays best; at night the ship is out, in the morning the money is here', async () => {
  const w = await island(page, async (I) => { const M = await import('/src/island/voyage.js'); return { crow: M.wish('crow'), pays: ['tomato', 'carrot', 'corn', 'sardine', 'stone'].map((id) => [id, M.pays('crow', id)]) }; });
  const P = Object.fromEntries(w.pays);
  assert(P.sardine === 0 && P.stone === 0 && P.tomato > 0 && P.carrot > 0, JSON.stringify(w));
  await give([['tomato', 9], ['carrot', 8], ['sardine', 3]]);
  await island(page, (I, S) => { S.air = { step: 3, t: {}, flown: null, trips: 3, isles: {}, talks: { rosa: 1 } }; });
  await toShip();
  await use(page);
  assert(!(await rawKeys(page)).length, `raw keys: ${await rawKeys(page)}`);
  await listen(page, [0, 0]); // to Crow Harbour, and Rosa may come
  let p = await island(page, (I) => I.town.voyage.pick && { list: I.town.voyage.pick.list, crew: I.town.voyage.pick.crew });
  assert(p && p.crew === 'rosa' && !p.list.includes('sardine'), JSON.stringify(p));
  await sim(page, 0.3);
  await key('KeyE');
  await key('KeyS');
  await key('KeyE'); // (only as much as there is room for)
  await key('KeyA');
  const n = await island(page, (I) => [I.town.voyage.loaded, I.town.voyage.value]);
  assert(n[0] === 11 && n[1] > 0, `${n}`);
  await shot(page, 'sail-hold');
  assert(!(await rawKeys(page)).length, `raw keys: ${await rawKeys(page)}`);
  await key('KeyW');
  await key('KeyW');
  await key('KeyE');
  let v = await V();
  assert(v.mode === 'walk' && v.out?.pay === n[1] && v.ship && /tonight/.test(await useText(page)), JSON.stringify(v));
  const left = await island(page, (I, S) => S.inv.filter((i) => ['tomato', 'carrot'].includes(i.id)).reduce((a, i) => a + i.n, 0));
  assert(left === 6, `${left} left in the bag`);
  await setTime(page, DAY + 13.5 * HOUR);
  await sim(page, 1.5);
  v = await V();
  assert(!v.ship && v.g.away && /out at sea/.test(await useText(page)), `half past eleven at night: ${JSON.stringify(v)}`);
  await setTime(page, DAY + 22 * HOUR);
  await sim(page, 1.5);
  await clearToday(page);
  v = await V();
  assert(v.ship && !v.g.away && v.out, `eight in the morning: ${JSON.stringify(v)}`);
  await toShip();
  await use(page);
  const said = await listen(page), after = await V();
  assert(said.includes('sail.in.crow') && said.includes('sail.crewback') && after.coins === v.coins + n[1] && after.n.crow === 1 && !after.out, JSON.stringify([said, after]));
});

await test('Rosa tells you about the street with the mittens; the second cargo brings a weathercrow', async () => {
  await tp(page, 20, 18);
  const pts = await island(page, (I, S) => S.npcs.rosa.pts);
  const said = await talkTo(page, 'rosa');
  const r = await island(page, (I, S) => ({ pts: S.npcs.rosa.pts, crew: S.sail.crew.rosa, tale: S.sail.tale }));
  assert(['sail.rosa.1', 'sail.rosa.3'].every((k) => said.includes(k)) && r.pts >= pts + 30 && r.crew === 1 && !r.tale, JSON.stringify([said, r]));
  await toShip();
  await use(page);
  const asked = await listen(page, [0]);
  assert(!asked.some((k) => /\.ask$/.test(k)), `nobody else longs for it: ${asked}`);
  await sim(page, 0.3);
  await key('KeyE');
  await key('KeyW');
  await key('KeyE');
  await setTime(page, DAY + 70 * HOUR); // (two days later: it waits for you)
  await sim(page, 1.5);
  await clearToday(page);
  await toShip();
  await use(page);
  await listen(page);
  const d = await island(page, (I, S) => ({ deco: S.deco.crowVane, n: S.sail.n.crow, out: S.sail.out }));
  assert(d.deco && d.n === 2 && !d.out, JSON.stringify(d));
});

await test('what is missing can be found: a site says where, and the sea leaves shells every day, and sea glass after rain', async () => {
  await startIsland(page, { time: at(2027, 4, 12, 10), save: (S) => { S.sail = { step: 2, out: null, n: {}, crew: {}, tale: null }; } });
  await clearToday(page);
  await toShip();
  const toasts = async () => { await use(page); return page.evaluate(() => document.body.innerText); };
  assert(/brought some of it/.test(await toasts()), 'the neighbours helped');
  const said = await toasts();
  assert(/Wood: branches/.test(said) && /Seashells: the sea/.test(said), said.slice(0, 400));
  const r = await island(page, async (I, S) => {
    const M = await import('/src/island/seasons.js'), C = await import('/src/island/calendar.js'), bad = []; let rain = 0;
    for (let d = 0; d < 200; d++) {
      const ms = C.dayMs(C.dayIndex() + d), w = Object.values(M.washed(ms)), shells = w.filter((x) => x === 'seaShell').length, glass = w.length - shells;
      if (C.festivalOn(ms) === 'beach') { if (shells !== 6) bad.push(`${d} beach ${w}`); continue; }
      const wet = C.rainyOn(ms - 86400000); rain += wet;
      if (shells !== 3 || (wet ? glass < 1 || glass > 2 : glass)) bad.push(`${d} ${wet} ${w}`);
    }
    const out = I.seasons.shells.filter((s) => s.g.visible), free = out.every((s) => I.map.walkable(s.x, s.z + 0.8, 0.3, I.walkState));
    return { bad, rain, n: out.length, free, at: out.map((s) => [s.x, s.z]) };
  });
  assert(!r.bad.length && r.rain > 10 && r.n >= 3 && r.free, JSON.stringify(r));
  for (const [x, z] of r.at) { await tp(page, x, z + 0.8, 0, -1); await sim(page, 0.2); assert(/pick up/.test(await useText(page)), await useText(page)); await use(page); }
  await shot(page, 'beach-shells');
  const left = await island(page, (I, S) => [I.seasons.shells.filter((s) => s.g.visible).length, S.inv.find((x) => x.id === 'seaShell')?.n]);
  assert(left[0] === 0 && left[1] === 3, `${left}`);
  await setTime(page, at(2027, 4, 13, 10));
  await sim(page, 1.5);
  assert(await island(page, (I) => I.seasons.shells.filter((s) => s.g.visible).length) >= 3, 'new ones the next day');
});

await test('everybody longs for a harbour that is there, and has something to tell in both languages', async () => {
  const bad = await page.evaluate(async () => {
    const { LONGS, PORTS, wish } = await import('/src/island/voyage.js'), { FLYERS } = await import('/src/island/air.js'), { WANTS } = await import('/src/island/market.js'), I18 = await import('/src/core/i18n.js');
    const out = [], was = I18.getLang(), keys = Object.keys(LONGS).flatMap((id) => ['ask', '1', '2', '3'].map((k) => `sail.${id}.${k}`)), text = {};
    for (const [id, p] of Object.entries(LONGS)) if (!PORTS[p] || !FLYERS.includes(id)) out.push(id);
    for (const id of FLYERS) if (id !== 'grumbleton' && !LONGS[id]) out.push(`${id} longs for nothing`);
    for (const [p, { wants }] of Object.entries(PORTS)) { for (const w of wants) if (!WANTS[w]) out.push(w); const seen = new Set(); for (let d = 20000; d < 20040; d++) seen.add(wish(p, d)); if (seen.size !== 3) out.push(`${p}: ${[...seen]}`); keys.push(`sail.port.${p}`, `sail.in.${p}`, ...wants.map((w) => `sail.w.${w}`)); }
    for (const lang of ['en', 'no']) { I18.setLang(lang); text[lang] = keys.map((k) => I18.t(k)); keys.forEach((k, i) => { if (!text[lang][i] || text[lang][i] === k) out.push(`${lang} ${k}`); }); }
    keys.forEach((k, i) => { if (text.en[i] === text.no[i]) out.push(`the same: ${k}`); });
    I18.setLang(was);
    return out;
  });
  assert(!bad.length, bad.join(' | '));
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 3).join('\n')); });
await close(page);
done();
