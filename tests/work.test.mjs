// The notice board, the community house and the mine (src/island/board.js, house.js, mine.js).
// Run: npm test -- work
import { clearToday, startIsland, open, close, island, sim, shot, test, assert, done, setTime, at } from './helper.mjs';
import { tp, use, useText, talkTo, listen, solve, toWalk, rawKeys } from './isl.mjs';

const page = await open();
const T0 = at(2027, 4, 14, 11), DAY = 86400000;

await test('the jobs over a year: never two of a kind on a day, everybody in them lives here, and every kind turns up', async () => {
  const r = await page.evaluate(async ([T0, DAY]) => {
    const { jobsFor, FIND_SPOTS, CLEAR } = await import('/src/island/board.js');
    const { freshIsland } = await import('/src/island/save.js');
    const { dayIndex } = await import('/src/island/calendar.js');
    const S = freshIsland(), four = ['hazel', 'rosa', 'bram', 'grumbleton'], bad = [], kinds = {}, spots = new Set(), peace = new Set(), people = {};
    for (let d = 0; d < 365; d++) {
      const di = dayIndex(T0 + d * DAY), L = jobsFor(S, di, 3, four);
      if (L.length !== 3 || new Set(L.map((j) => j.k)).size !== 3) bad.push(di);
      for (const j of L) {
        kinds[j.k] = (kinds[j.k] || 0) + 1;
        for (const p of [j.a, j.b]) if (p) { people[p] = 1; if (!four.includes(p)) bad.push(j); }
        if (j.b && j.a === j.b) bad.push(j);
        if (['stone', 'egg', 'fish'].includes(j.v)) bad.push(j); // (no rod, no rock buster, no hens yet)
        if (j.k === 'find') spots.add(j.at);
        if (j.k === 'peace') peace.add(j.v);
      }
    }
    return { bad, kinds, spots: spots.size, of: FIND_SPOTS.length, peace: peace.size, people: Object.keys(people).length, clears: Object.keys(CLEAR).length };
  }, [T0, DAY]);
  assert(!r.bad.length && Object.keys(r.kinds).length === 5 && Math.min(...Object.values(r.kinds)) > 100 && r.spots === r.of && r.peace === 4 && r.people === 4, JSON.stringify(r));
});

await startIsland(page, { time: T0, save: (S) => { S.unlocks.bridge = S.unlocks.mine = S.unlocks.rockBuster = true; } });
await clearToday(page);

await test('every spot a job can send you to is open ground you can reach', async () => {
  const bad = await page.evaluate(async () => {
    const { FIND_SPOTS, CLEAR } = await import('/src/island/board.js');
    const I = window.game.current, out = [];
    for (const [x, z] of [...FIND_SPOTS, ...Object.values(CLEAR).flat()]) if (!I.map.walkable(x, z, 0.4, I.walkState)) out.push([x, z]);
    return out;
  });
  assert(!bad.length, JSON.stringify(bad));
});

const setJobs = (jobs) => island(page, (I, S, G, jobs) => { S.town.board.jobs = jobs; I.town.board.refresh(); }, jobs);
const jobs = () => island(page, (I, S) => S.town.board.jobs);

await test('take a job on the board; carry a parcel, find a thing, clear a place, bring what they need', async () => {
  await setJobs([{ k: 'deliver', id: 'a', st: 0, a: 'hazel', b: 'bram', v: 0 }, { k: 'find', id: 'b', st: 0, a: 'rosa', v: 'cat', at: 1 }, { k: 'clear', id: 'c', st: 0, v: 'beach', left: [0, 1, 2] }]);
  const b = await island(page, (I) => I.town.board.at);
  await tp(page, b.x, b.z + 1.2, 0, -1);
  await sim(page, 0.2);
  await use(page);
  await sim(page, 0.4);
  assert(await island(page, (I) => I.mode) === 'jobs', 'the board is open');
  for (let i = 0; i < 3; i++) { await island(page, (I, S, G, i) => { I.town.board.i = i; }, i); await use(page); }
  await shot(page, 'work-board');
  assert((await jobs()).every((j) => j.st === 1), JSON.stringify(await jobs()));
  assert((await rawKeys(page)).length === 0, `raw keys ${await rawKeys(page)}`);
  await toWalk(page);
  await talkTo(page, 'hazel');
  await talkTo(page, 'bram');
  assert((await jobs())[0].st === 2, `the parcel: ${JSON.stringify((await jobs())[0])}`);
  await tp(page, 16.4, -21.6, 0, -1);
  await sim(page, 0.3);
  await shot(page, 'work-find');
  await use(page);
  await talkTo(page, 'rosa');
  assert((await jobs())[1].st === 2, `the cat: ${JSON.stringify((await jobs())[1])}`);
  for (const [x, z] of [[13.6, 39.8], [18.8, 41.0], [25.0, 40.4]]) { await tp(page, x, z - 1, 0, 1); await sim(page, 0.3); if (x === 13.6) await shot(page, 'work-clear'); await use(page, 0.6); }
  assert((await jobs())[2].st === 2, `the beach: ${JSON.stringify((await jobs())[2])}`);
  await setJobs([{ k: 'bring', id: 'd', st: 1, a: 'grumbleton', v: 'fish', n: 1 }]);
  await island(page, (I) => I.giveItems([['minnow', 1]], true));
  await talkTo(page, 'grumbleton', [0]);
  assert((await jobs())[0].st === 2, `the fish: ${JSON.stringify((await jobs())[0])}`);
});

await test('peace: hear both sides, a wrong word changes nothing, the right one makes them friends again', async () => {
  for (let v = 0; v < 4; v++) {
    await setJobs([{ k: 'peace', id: `p${v}`, st: 1, a: 'rosa', b: 'bram', v }]);
    await talkTo(page, 'rosa');
    await talkTo(page, 'bram');
    const right = await page.evaluate((v) => import('/src/island/board.js').then((m) => m.PEACE_RIGHT[v]), v);
    await talkTo(page, 'rosa', [(right + 1) % 3]);
    assert((await jobs())[0].st === 1, 'not that one');
    await talkTo(page, 'bram', [right]);
    assert((await jobs())[0].st === 2, `peace ${v}: ${JSON.stringify(await jobs())}`);
  }
  await toWalk(page);
});

await test('the big job of the week: hand in a bit at a time, a coin for everybody, and the next one the week after', async () => {
  const w = await island(page, (I, S) => { S.town.board.week = { w: S.town.board.week.w, cat: 'wood', need: 14, got: 0, done: false }; S.inv = S.inv.filter((i) => i.id !== 'wood'); I.giveItems([['wood', 9]], true); return S.town.board.week.w; });
  const give = async () => { await island(page, (I) => { I.town.board.open(); }); await sim(page, 0.4); await island(page, (I) => { I.town.board.i = I.town.board.rows().length - 1; }); await use(page); await toWalk(page); };
  await give();
  assert(await island(page, (I, S) => S.town.board.week.got) === 9, 'nine so far');
  await island(page, (I) => I.giveItems([['wood', 9]], true));
  await give();
  const r = await island(page, (I, S) => ({ W: S.town.board.week, wood: S.inv.find((i) => i.id === 'wood')?.n, weeks: S.town.board.weeks }));
  assert(r.W.done && r.wood === 4 && r.weeks === 1, JSON.stringify(r));
  await setTime(page, T0 + 7 * DAY);
  await sim(page, 1.5);
  await clearToday(page);
  const n = await island(page, (I, S) => S.town.board.week);
  assert(n.w === w + 1 && !n.done && n.cat !== 'wood', JSON.stringify(n));
});

await test('the community house: room by room, each is seen from outside; the kitchen has a dish a day', async () => {
  const door = await island(page, (I) => I.map.places.find((p) => p.id === 'castle').door);
  await tp(page, door.x, door.z + 0.8, 0, -1);
  await sim(page, 0.3);
  await shot(page, 'house-0');
  for (const [i, room] of ['hall', 'kitchen', 'bells'].entries()) {
    await toWalk(page);
    await tp(page, door.x, door.z + 0.8, 0, -1);
    const need = await island(page, (I) => I.town.site(`house.${I.town.house.next.id}`, I.town.house.next.need).need);
    await sim(page, 0.2);
    const what = await useText(page);
    await island(page, (I, S, G, need) => I.giveItems(need, true), need);
    if (room === 'bells') { assert(/from the kitchen/.test(what), what); await use(page); await sim(page, 0.5); } // (today's dish first)
    await use(page);
    await sim(page, 0.3);
    await use(page);
    assert(await island(page, (I) => I.mode) === 'puzzle', `${room}: ${what}; now ${await useText(page)}`);
    await solve(page);
    await sim(page, 4);
    const there = await island(page, (I) => I.npcs.filter((n) => n.busy).map((n) => [n.id, Math.round(Math.hypot(n.x - I.player.x, n.z - I.player.z) * 10) / 10, !!I.map.walkable(n.x, n.z, 0.3, I.walkState)]));
    assert(there.length >= 4 && there.every(([, d, ok]) => d < 5 && ok), `the neighbours come to see: ${JSON.stringify(there)}`);
    await shot(page, `house-${i + 1}-guests`);
    const said = await listen(page);
    assert(said.join() === `house.${room}.done,house.${room}.and`, said.join());
    await sim(page, 1);
    await toWalk(page);
    assert(await island(page, (I, S, G, r) => S.town.rooms[r] !== undefined && !I.npcs.some((n) => n.busy), room), room);
    await tp(page, door.x, door.z + 2.4, 0, -1);
    await sim(page, 4);
    await shot(page, `house-${i + 1}`);
  }
  const r = await island(page, (I, S) => ({ fort: !!S.deco.pillowFort, next: I.town.house.next, views: Object.values(I.town.house.views).every((v) => v.visible), info: I.town.house.info() }));
  assert(r.fort && r.next === null && r.views, JSON.stringify(r));
});

await test('the mine: two levels a day behind a door each, a helped door gives nothing, a cup at the bottom', async () => {
  const door = await island(page, (I) => I.map.places.find((p) => p.id === 'mine').door);
  const go = async (res) => { await toWalk(page); await tp(page, door.x, door.z + 0.7, 0, -1); await sim(page, 0.2); await use(page); if (await island(page, (I) => I.mode) !== 'puzzle') return false; await solve(page, res); await sim(page, 0.5); return true; };
  const stone = () => island(page, (I, S) => S.inv.find((i) => i.id === 'stone')?.n || 0);
  const s0 = await stone();
  assert(await go({ solved: true }), 'the first door');
  const s1 = await stone();
  assert(s1 > s0, 'stone from the seam');
  assert(await go({ skipped: true }), 'the second');
  assert(await stone() === s1, 'a helped door: no loot');
  assert(!(await go({ solved: true })), 'no more today');
  await toWalk(page);
  await island(page, (I, S) => { S.town.mine.lv = 11; S.town.mine.day = ''; });
  assert(await go({ solved: true }), 'the last door');
  await sim(page, 2.5);
  await listen(page);
  await sim(page, 1);
  const r = await island(page, (I, S) => ({ lv: S.town.mine.lv, cup: !!S.deco.mineCup }));
  assert(r.lv === 12 && r.cup, JSON.stringify(r));
  const doors = await page.evaluate(async () => { const { levelDoor } = await import('/src/island/mine.js'), { puzzleSpec } = await import('/src/island/work.js'); return Array.from({ length: 12 }, (_, i) => { const d = levelDoor(i); return [d.lv, !!puzzleSpec('mine', d.game, d.lv, `mine:${i}`).game]; }); });
  assert(doors[0][0] === 0 && doors[11][0] === 5 && doors.every(([lv, ok], i) => ok && (!i || lv >= doors[i - 1][0])), JSON.stringify(doors));
});

assert(!page.errors.length, page.errors.join('\n'));
await close(page);
done();
