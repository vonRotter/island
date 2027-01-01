// The town's first phase (src/island/town.js): the ferry, the empty cottage, the five things that make it yours, and the
// welcome dinner; and that an island from before the town starts over (save.js).
// Run: npm test -- town
import { clearToday, startIsland, open, close, island, sim, shot, test, assert, done, setTime, at } from './helper.mjs';
import { tp, use, useText, listen, talkTo, solve, toWalk, rawKeys } from './isl.mjs';

const page = await open();
const DAY1 = at(2027, 4, 14, 10); // (a Wednesday in spring, no festival)
const tasks = () => island(page, (I) => I.allTasks());

await test('you come ashore from the ferry: Bram meets you, the arrow leads to the cottage, and Hazel gives it to you', async () => {
  await startIsland(page, { intro: false, time: DAY1, name: 'Ada' });
  const a = await island(page, (I, S) => ({ x: I.player.x, z: I.player.z, mode: I.mode, who: I.dlg?.lines[0].who, here: I.npcs.filter((n) => !n.gone).map((n) => n.id).sort() }));
  assert(a.z > 45 && a.mode === 'dialog' && a.who === 'bram', JSON.stringify(a));
  assert(a.here.join() === 'bram,grumbleton,hazel,rosa,shelby', `four stayed (and Shelby on her isle): ${a.here}`);
  await shot(page, 'town-ferry');
  await listen(page);
  assert(await island(page, (I, S) => S.mapTarget || I.atlas.S.mapTarget) === 'home', 'an arrow to the cottage');
  assert((await tasks()).length === 1, `one thing to do: ${await tasks()}`);
  await tp(page, -11, -9.5, 0, -1);
  await sim(page, 1);
  const said = await listen(page, [1]); // (I know how to play)
  assert(said.includes('town.hz.4'), `Hazel by the cottage: ${said}`);
  const b = await island(page, (I, S) => ({ intro: S.intro, tut: S.tut, zap: S.inv.some((i) => i.id === 'zipzap'), seeds: S.inv.some((i) => i.id === 'radishSeed') }));
  assert(b.intro && b.tut === 8 && b.zap && b.seeds, JSON.stringify(b));
  await toWalk(page);
  await sim(page, 12);
  assert(!(await island(page, (I) => I.map.ferry.visible)), 'the ferry has sailed');
  assert((await rawKeys(page)).length === 0, `raw keys ${await rawKeys(page)}`);
});

await test('no newcomers, jobs, broken things, puzzles, surprises or letters before the welcome dinner, however long it takes', async () => {
  for (let d = 1; d <= 12; d++) {
    await setTime(page, DAY1 + d * 86400000);
    await sim(page, 2);
    await toWalk(page);
  }
  const r = await island(page, (I, S) => ({ broken: S.town.broken, jobs: S.town.board.jobs, letters: I.town.camp.letters, cur: S.puzzles?.cur, odd: S.odd?.got, drama: S.village?.drama, proj: S.village?.proj, mail: S.mail.map((m) => m.id), story: S.story.phase }));
  assert(!r.broken.length && !r.jobs.length && !r.letters.length && !r.cur && !Object.keys(r.odd || {}).length && !r.drama && !r.proj && !r.mail.length && r.story === 'locked', JSON.stringify(r));
});

await test('the roof: hand in wood a bit at a time at the ladder, then mend it', async () => {
  const L = await island(page, (I) => ({ x: I.town.ladder.position.x, z: I.town.ladder.position.z, hole: I.town.hole.visible }));
  assert(L.hole, 'a hole in the roof');
  await tp(page, L.x, L.z + 0.8, 0, -1);
  await sim(page, 0.2);
  assert(/8 wood/.test(await useText(page)), await useText(page));
  await island(page, (I) => I.giveItems([['wood', 5]], true));
  await use(page);
  assert(/3 wood/.test((await tasks()).join('|')) || (await island(page, (I, S) => S.town.sites.roof.got.wood)) === 5, 'five of eight');
  await island(page, (I) => I.giveItems([['wood', 9]], true));
  await use(page);
  assert(await island(page, (I, S) => S.inv.find((i) => i.id === 'wood')?.n) === 6, 'it takes no more than it needs');
  await use(page);
  await sim(page, 3);
  const r = await island(page, (I, S) => ({ g: S.town.goals.roof, hole: I.town.hole.visible, patch: I.town.patch.visible, flag: !!S.deco.flag }));
  assert(r.g && !r.hole && r.patch && r.flag, JSON.stringify(r));
});

await test('the lamps are dark until you light them at the lamp box', async () => {
  await setTime(page, at(2027, 4, 27, 23));
  await sim(page, 1);
  await clearToday(page);
  const lamp = () => island(page, (I) => I.M.street.color.getHexString());
  const dark = await lamp();
  await tp(page, 14, -3, 0, -1); await sim(page, 0.5); await shot(page, 'town-dark');
  await tp(page, 20.7, -2.8, 0, -1);
  await sim(page, 0.2);
  assert(/light the lamps/.test(await useText(page)), await useText(page));
  await use(page);
  assert(await island(page, (I) => I.mode) === 'puzzle', `a puzzle, not ${await island(page, (I) => I.mode + (I.dlg?.lines[0].key || ''))}`);
  await solve(page);
  await sim(page, 2);
  await tp(page, 14, -3, 0, -1); await sim(page, 0.5); await shot(page, 'town-lit');
  assert(dark === '1a1e30' && await lamp() !== dark, `${dark} -> ${await lamp()}`);
  await toWalk(page);
});

await test('meet the four, fish with Grumbleton, ship a crop: then a table stands on the lawn', async () => {
  await setTime(page, at(2027, 4, 28, 11));
  await sim(page, 1);
  await clearToday(page);
  for (const id of ['rosa', 'grumbleton']) { await talkTo(page, id); await toWalk(page); }
  assert(await island(page, (I, S) => S.town.goals.meet || (I.town.checkGoals(), S.town.goals.meet)), 'met');
  await island(page, (I, S) => { S.sea.quest = 2; S.sea.rod = true; S.stats.harvested = 1; S.stats.shipped = 1; I.town.checkGoals(); });
  await sim(page, 5);
  await toWalk(page);
  const r = await island(page, (I, S) => ({ left: I.town.goalsLeft, ready: I.town.dinnerReady, table: I.town.table.visible }));
  assert(!r.left.length && r.ready && r.table, JSON.stringify(r));
  assert(/long table/.test((await tasks()).join('|')), (await tasks()).join('|'));
});

await test('the welcome dinner: everybody sits down, you say what the island should be, and then you are a neighbour', async () => {
  await tp(page, 20.6, 10.6, 0, -1);
  await sim(page, 0.2);
  assert(/sit down/.test(await useText(page)), await useText(page));
  await use(page);
  await sim(page, 5);
  await shot(page, 'town-dinner');
  const said = await listen(page, [1]);
  assert(said.includes('town.dinner.6b'), said.join());
  await sim(page, 8);
  await toWalk(page);
  const r = await island(page, (I, S) => ({ phase: S.town.phase, you: S.town.mem.you, jobs: S.town.board.jobs.length, letters: I.town.camp.letters, banner: !!S.deco.banner, table: I.town.table.visible, mode: I.mode, busy: I.npcs.filter((n) => n.busy).length, hour: I.forceHour }));
  assert(r.phase === 1 && r.you === 1 && r.jobs === 3 && r.letters.join() === 'pip,hoot' && r.banner && !r.table && r.mode === 'walk' && !r.busy && r.hour === null, JSON.stringify(r));
  assert((await rawKeys(page)).length === 0, `raw keys ${await rawKeys(page)}`);
});

await test('leaving in the middle of the arrival: the next visit starts where you were', async () => {
  await startIsland(page, { intro: false, time: DAY1, name: 'Bo', save: (S) => { S.town.arrived = true; } });
  const r = await island(page, (I) => ({ z: I.player.z, ferry: I.map.ferry.visible, tasks: I.allTasks(), hazel: I.npc('hazel').intro }));
  assert(r.z < 0 && !r.ferry && r.tasks.length === 1 && r.hazel, JSON.stringify(r));
});

await test('an island from before the town starts over: a new arrival, and nothing of the old save is left behind', async () => {
  await startIsland(page, { time: DAY1, name: 'Old', raw: { v: 3, town: null, intro: true, tut: 8, coins: 900, inv: [{ id: 'wood', n: 50, slot: 0 }], unlocks: { bridge: true, mine: true }, npcs: { bram: { pts: 90, met: true } }, deco: { gnome: 1 } } });
  const r = await island(page, (I, S) => ({ intro: S.intro, coins: S.coins, v: S.town.v, bridge: !!S.unlocks.bridge, bram: S.npcs.bram?.pts || 0, mode: I.mode, z: I.player.z }));
  assert(!r.intro && r.coins < 100 && r.v === 1 && !r.bridge && r.bram < 5 && r.z > 45, JSON.stringify(r));
});

assert(!page.errors.length, page.errors.join('\n'));
await close(page);
done();
