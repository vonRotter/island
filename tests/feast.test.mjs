// The long table (src/island/feast.js): when everything is done Aunt Hazel's list is empty; chairs, ten invitations, and one dish;
// an evening with everybody, its name, and the page with what you have done together. Then the days go on.
// Run: npm test -- feast
import { clearToday, startIsland, open, close, island, sim, shot, press, test, assert, done, at } from './helper.mjs';
import { tp, use, useText, talkTo, listen, solve, toWalk, rawKeys } from './isl.mjs';

const page = await open();
const F = () => island(page, (I, S) => ({ ...S.feast, mode: I.mode, table: I.town.feast.table.visible, asks: I.town.hasNews('hazel'), left: I.town.feast.left.length }));
const toTable = async () => { await toWalk(page); await tp(page, 12.5, 34.3, 0, -1); await sim(page, 0.3); };

await test('not before everything is done: then Aunt Hazel has one thing left on her list', async () => {
  await startIsland(page, { time: at(2027, 4, 13, 10), save: (S) => {
    for (const id of ['hazel', 'rosa', 'bram', 'grumbleton', 'pip', 'hoot', 'coach', 'mumble', 'ulla', 'asta']) S.npcs[id] = { pts: 4, talkAt: 0, giftAt: 0, ev: 0, q: 0, met: true };
    S.town.rooms = { hall: 1, kitchen: 1, bells: 1 };
    S.town.market.step = 2;
    S.town.mem.you = 1;
    S.mend = { step: 2, job: null, done: { cuckoo: 1, kettle: 1, radio: 1 }, last: null };
    S.air = { step: 3, t: {}, flown: null, trips: 0, isles: {}, talks: {} };
    S.sail = { step: 4, out: null, n: { crow: 2, lemon: 1 }, crew: {}, tale: null };
  } });
  await clearToday(page);
  assert(!(await F()).asks, 'the ship has not sailed yet');
  await island(page, (I, S) => { S.sail.step = 5; I.town.refresh(); });
  await tp(page, 20, 18);
  const said = await talkTo(page, 'hazel');
  assert(said.includes('feast.ask.3') && (await F()).step === 1, JSON.stringify([said, await F()]));
});

await test('chairs and something sweet, and then the table stands there', async () => {
  await toTable();
  assert(/long table/.test(await useText(page)), await useText(page));
  await island(page, (I) => I.giveItems([['wood', 12], ['wildBerry', 4]], true));
  for (let i = 0; i < 4 && !(await island(page, (I) => I.mode === 'puzzle')); i++) await use(page);
  assert(await island(page, (I) => I.mode) === 'puzzle', await useText(page));
  await solve(page);
  await sim(page, 4);
  await toWalk(page);
  const f = await F();
  assert(f.step === 2 && f.table && f.left === 10, JSON.stringify(f));
  const walk = await island(page, (I) => [I.map.walkable(12.5, 32.8, 0.3, I.walkState), I.map.walkable(12.5, 34.3, 0.3, I.walkState)]);
  assert(!walk[0] && walk[1], `you walk round the table: ${walk}`);
  const through = await island(page, (I) => { // the neighbours' ways (map.js buildGraph) go past it
    const N = I.map.nodes, T = I.town.feast.table.position, out = [];
    N.forEach((a) => a.to.forEach((j) => { for (let k = 0; k <= 1; k += 0.05) { const x = a.x + (N[j].x - a.x) * k - T.x, z = a.z + (N[j].z - a.z) * k - T.z; if (Math.abs(x) < 4.4 && Math.abs(z) < 1) { out.push([a.x, a.z]); break; } } }));
    return out.length;
  });
  assert(!through, `${through} ways through the table`);
});

await test('ask all ten of them yourself, and bring one dish', async () => {
  for (const id of ['hazel', 'rosa', 'bram', 'grumbleton', 'pip', 'hoot', 'coach', 'mumble', 'ulla', 'asta']) {
    await tp(page, 20, 18);
    const said = await talkTo(page, id);
    assert(said.includes(`feast.yes.${id}`), `${id}: ${said}`);
  }
  assert((await F()).left === 0, JSON.stringify(await F()));
  await toTable();
  assert(/one dish/.test(await useText(page)), await useText(page));
  await use(page);
  assert(await page.evaluate(() => /cook one at the café/.test(document.body.innerText)), 'where to find one');
  await island(page, (I) => I.giveItems([['carrotSoup', 1]], true));
  await sim(page, 0.3);
  assert(/carrot soup/i.test(await useText(page)), await useText(page));
});

await test('an evening with everybody: every one of them says something, you give it a name, and a page with what you did', async () => {
  await use(page);
  await sim(page, 1.5);
  await page.waitForTimeout(300);
  await sim(page, 1.5);
  const r = await island(page, (I, S) => ({ busy: I.npcs.filter((n) => n.busy).length, soup: S.inv.some((x) => x.id === 'carrotSoup') }));
  assert(r.busy === 10 && !r.soup, JSON.stringify(r));
  await shot(page, 'feast-table');
  const said = await listen(page, [2]);
  assert(new Set(said.filter((k) => /^feast\.\d/.test(k))).size === 14 && said.includes('feast.2.hazel.1'), `${said.length}: ${said}`);
  await sim(page, 3.5);
  const f = await F();
  assert(f.step === 3 && f.name === 2 && f.mode === 'feast', JSON.stringify(f));
  const text = await page.evaluate(() => document.body.innerText);
  assert(/The Night Nobody Went Home/.test(text) && /10 neighbours around the table/.test(text) && /3 voyages/.test(text) && !(await rawKeys(page)).length, `${await rawKeys(page)} ${text.slice(0, 500)}`);
  await shot(page, 'feast-card');
  await press(page, 'KeyE');
  await sim(page, 2);
  await sim(page, 2);
  const e = await island(page, (I, S) => ({ mode: I.mode, busy: I.npcs.filter((n) => n.busy).length, deco: !!S.deco.feastTable, hour: I.forceHour, cam: I.camView, table: I.town.feast.table.visible, asks: I.npcs.some((n) => I.town.feast.hasNews(n.id)), tasks: I.town.feast.tasks().length }));
  assert(e.mode === 'walk' && !e.busy && e.deco && e.hour === null && !e.cam && !e.table && !e.asks && !e.tasks, JSON.stringify(e));
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.slice(0, 3).join('\n')); });
await close(page);
done();
