// Ulla the weaver (src/island/loom.js, and the days in the camp: camp.js): the red thread, the tower over the river, weaving for
// yourself and for a neighbour (each has a colour of their own), what they say, and changing clothes.
// Run: npm test -- loom
import { clearToday, startIsland, open, close, island, sim, shot, press, test, assert, done, setTime, at } from './helper.mjs';
import { tp, use, useText, talkTo, listen, solve, toWalk, rawKeys } from './isl.mjs';

const page = await open();
const DAY = at(2027, 4, 13, 10);
const W = () => island(page, (I, S) => S.wear);
const key = async (k, s = 0.1) => { await press(page, k); await sim(page, s); };
/** Set a row of the weaving panel to a value by pressing right. */
async function choose(row, val) {
  for (let i = 0; i < 9 && !(await island(page, (I, S, G, r) => I.town.loom.rows[I.town.loom.panel.i] === r, row)); i++) await key('KeyS');
  for (let i = 0; i < 12 && !(await island(page, (I, S, G, [r, v]) => I.town.loom.panel[r] === v, [row, val])); i++) await key('KeyD');
  assert(await island(page, (I, S, G, [r, v]) => I.town.loom.panel[r] === v, [row, val]), `${row} is ${val}`);
}

await test('Ulla writes once the bridge is mended, and follows the days in the camp to the tower over the river', async () => {
  await startIsland(page, { time: DAY, save: (S) => { for (const id of ['hazel', 'rosa', 'bram', 'grumbleton', 'pip', 'hoot', 'coach', 'mumble', 'ulla']) S.npcs[id] = { pts: 4, talkAt: 0, giftAt: 0, ev: 9, q: 9, met: true }; delete S.town.settled.ulla; S.town.last = null; S.unlocks.bridge = false; } });
  await clearToday(page);
  assert(!(await island(page, (I) => I.town.camp.letters.includes('ulla'))), 'no letter while the bridge is broken');
  assert(!(await island(page, (I) => I.town.loom.view.visible)) && (await island(page, (I) => I.npc('ulla').gone)), 'nobody in the tower');
  await island(page, (I, S) => { S.unlocks.bridge = true; I.applyUnlocks?.(); I.town.camp.invite('ulla'); });
  for (let i = 0; i < 60 && (await island(page, (I) => !!I.town.camp.away)); i++) await sim(page, 1);
  await sim(page, 30, 1 / 15);
  await tp(page, 34, 15);
  await talkTo(page, 'ulla');
  assert((await island(page, (I, S) => S.town.camp.step)) === 1, 'the yarn');
  await sim(page, 0.5);
  await shot(page, 'loom-thread');
  const th = await island(page, (I) => ({ on: !!I.town.camp.thread, x: I.town.camp.thing.position.x, z: I.town.camp.thing.position.z }));
  assert(th.on && await island(page, (I, S, G, p) => I.map.walkable(p.x + 0.7, p.z, 0.35, I.walkState), th), JSON.stringify(th));
  await tp(page, th.x + 0.9, th.z, -1, 0);
  await sim(page, 0.2);
  assert(/ball of yarn/.test(await useText(page)), await useText(page));
  await use(page);
  await toWalk(page);
  assert(!(await island(page, (I) => I.town.camp.thread || I.town.camp.thing)), 'the thread is rolled up');
  await talkTo(page, 'ulla');
  await island(page, (I, S) => { S.town.camp.stepDay -= 1; I.giveItems([['carrot', 1], ['wood', 10], ['wildBerry', 4]], true); });
  await talkTo(page, 'ulla', [0, 1]);
  assert((await island(page, (I, S) => S.town.camp.step)) === 3 && (await island(page, (I, S) => S.town.mem.ulla)) === 1, 'stays');
  await tp(page, -45, 11.6, 0, -1);
  await sim(page, 0.3);
  await use(page);
  await use(page);
  assert(await island(page, (I) => I.mode) === 'puzzle', `the loom is a puzzle: ${await useText(page)}`);
  await solve(page);
  await sim(page, 4);
  await shot(page, 'loom-home');
  await listen(page);
  await sim(page, 4);
  assert(await island(page, (I, S) => I.town.lives('ulla') && I.town.loom.view.visible && !!S.deco.tinyBlanket), 'lives here');
});

await test('Ulla walks over the bridge, not through the river, and gets home at night', async () => {
  await setTime(page, DAY + 864e5 + 2 * 36e5 + 6e4);
  await toWalk(page);
  const bad = await island(page, (I) => { const n = I.npc('ulla'), out = []; n.busy = n.talking = false; n.x = -48.2; n.z = 12.6; n.spotName = null; I.secondTick(); for (let i = 0; i < 700; i++) { I.game.simulate(0.1, 0.1); if (!n.route.length) break; if (!I.map.walkable(n.x, n.z, 0.1, I.walkState)) out.push([n.x.toFixed(1), n.z.toFixed(1)].join()); } return { out: out.slice(0, 4), n: out.length, at: [n.x, n.z] }; });
  assert(bad.n < 12 && Math.hypot(bad.at[0] - 25, bad.at[1] - 8.6) < 1, JSON.stringify(bad));
  await setTime(page, DAY + 864e5 + 12 * 36e5);
  await sim(page, 90, 1 / 15);
  assert(await island(page, (I) => I.npc('ulla').inside), 'home');
  await tp(page, -45, 11.6, 0, -1);
  await sim(page, 0.3);
  assert(/Ulla/.test(await useText(page)), await useText(page));
});

await test('weaving: a colour takes three of something; one piece a day; you wear it at once', async () => {
  await setTime(page, DAY + 2 * 864e5);
  await sim(page, 40, 1 / 15);
  await clearToday(page);
  await toWalk(page);
  await island(page, (I, S) => { S.npcs.ulla.pts = 0; S.inv = S.inv.filter((i) => i.id === 'zipzap'); I.giveItems([['tomato', 2], ['carrot', 4]], true); });
  await tp(page, -45, 12, 0, -1);
  await sim(page, 0.3);
  assert(/Ulla's loom/.test(await useText(page)), await useText(page));
  await use(page);
  await listen(page, [0]);
  await sim(page, 0.4);
  assert(await island(page, (I) => I.mode) === 'loom', await island(page, (I) => I.mode));
  assert((await island(page, (I) => I.town.loom.kinds.join())) === 'scarf,beanie,jumper', 'three kinds to begin with');
  await choose('g', 'beanie');
  assert(!(await island(page, (I) => I.town.loom.rows.includes('to'))), 'only a scarf can be for a neighbour');
  await choose('c', 'red');
  for (let i = 0; i < 4; i++) await key('KeyS');
  await island(page, (I) => { I.town.loom.panel.i = I.town.loom.rows.indexOf('go'); });
  await key('KeyE', 0.3);
  assert(await island(page, (I) => I.mode) === 'loom' && (await W()).day === '', 'two tomatoes are not enough');
  await choose('c', 'orange');
  await choose('p', 'dots');
  await shot(page, 'loom-panel');
  assert((await rawKeys(page)).length === 0, `raw keys ${await rawKeys(page)}`);
  await island(page, (I) => { I.town.loom.panel.i = I.town.loom.rows.indexOf('go'); });
  await key('KeyE', 2);
  const said = await listen(page);
  const w = await W();
  assert(said.includes('loom.done') && w.on.head?.g === 'beanie' && w.have.length === 1, JSON.stringify({ said, w }));
  const look = await island(page, (I, S) => ({ hat: I.player.ch.hatSlot.visible, n: I.player.ch.wear.children.length, carrots: S.inv.find((i) => i.id === 'carrot')?.n }));
  assert(!look.hat && look.n === 1 && look.carrots === 1, JSON.stringify(look));
  await sim(page, 0.5);
  await shot(page, 'loom-worn');
  assert(!(await island(page, (I) => I.town.loom.wool)), 'no more wool today');
  const q = await talkTo(page, 'hazel');
  assert(q.some((k) => /loom\.see\./.test(k)), `Hazel sees it: ${q}`);
});

await test('a scarf for a neighbour: you take it to them, they wear it; their own colour makes them very happy', async () => {
  const give = async (to, c, day) => {
    await setTime(page, DAY + day * 864e5);
    await sim(page, 30, 1 / 15);
    await clearToday(page);
    await toWalk(page);
    await island(page, (I) => { I.giveItems([['tomato', 3], ['corn', 3]], true); I.town.loom.openPanel('make'); });
    await sim(page, 0.3);
    await choose('g', 'scarf');
    await choose('to', to);
    await choose('c', c);
    if (c === 'red') await shot(page, 'loom-for');
    await island(page, (I) => { I.town.loom.panel.i = I.town.loom.rows.indexOf('go'); });
    await key('KeyE', 2);
    await listen(page);
    const tasks = await island(page, (I) => I.allTasks().join(' | '));
    assert(/Take the scarf to/.test(tasks) && (await island(page, (I, S, G, id) => I.hasNews(id), to)), tasks);
    const before = await island(page, (I, S, G, id) => S.npcs[id].pts, to);
    const said = await talkTo(page, to);
    return { said, pts: (await island(page, (I, S, G, id) => S.npcs[id].pts, to)) - before, on: await island(page, (I, S, G, id) => I.npc(id).model.scarfKey, to) };
  };
  const a = await give('hazel', 'red', 3);
  assert(a.said.includes('loom.right.hazel') && a.pts >= 16 && a.on === 'red.plain', JSON.stringify(a));
  await sim(page, 0.3);
  await shot(page, 'loom-hazel');
  const b = await give('rosa', 'yellow', 5);
  assert(b.said.some((k) => /loom\.warm/.test(k)) && b.pts >= 7 && b.pts < 16 && b.on === 'yellow.plain', JSON.stringify(b));
  assert(await island(page, (I) => { const m = I.town.loom.npcModel('rosa'); return !!m.scarf; }), 'her stand-in at the market has it on too');
});

await test('changing clothes; more kinds for a friend; it is all there after a reload', async () => {
  await toWalk(page);
  await island(page, (I, S) => { S.npcs.ulla.pts = 90; I.town.loom.openPanel('wear'); });
  await sim(page, 0.4);
  await shot(page, 'loom-clothes');
  await key('KeyE', 0.2);
  let r = await island(page, (I, S) => ({ on: S.wear.on.head, hat: I.player.ch.hatSlot.visible }));
  assert(!r.on && r.hat, `taken off: ${JSON.stringify(r)}`);
  await key('KeyE', 0.2);
  assert((await W()).on.head?.c === 'orange', 'and on again');
  await key('KeyQ', 0.3);
  assert(await island(page, (I) => I.mode) === 'walk', 'closed');
  assert((await island(page, (I) => I.town.loom.kinds.length)) === 7, 'all seven kinds');
  r = await page.evaluate(async () => {
    const K = await import('/src/island/loom.js'), i = await import('/src/core/i18n.js'), out = [], was = i.getLang();
    for (const [c, l] of Object.entries(K.DYES)) for (const id of l) if (i.t(`isl.i.${id}`) === `isl.i.${id}`) out.push(`${c}: ${id}`);
    for (const lang of ['en', 'no']) { i.setLang(lang); for (const id of Object.keys(K.LIKES)) for (const k of [`loom.hint.${id}`, `loom.right.${id}`]) if (i.t(k) === k) out.push(k); }
    i.setLang(was);
    return { out, each: new Set(Object.values(K.LIKES)).size };
  });
  assert(!r.out.length && r.each === 8, JSON.stringify(r));
  assert(!page.errors.length, page.errors.join('\n'));
});

await close(page);
done();
