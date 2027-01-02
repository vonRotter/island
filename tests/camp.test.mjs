// The travellers' camp (src/island/camp.js): letters on the notice board, the ferry, and every newcomer's way from the camp
// to a home of their own: the errand, the evening by the fire, the home, the housewarming, and what opens then. Here Pip and
// Hoot; Coach Bo and Mumble in camp-more.test.mjs.
// Run: npm test -- camp
import { open, close, startIsland, clearToday, press, sim, at, island, test, assert, done } from './helper.mjs';
import { listen, toWalk } from './isl.mjs';
import { startCamp, settles, nextDay } from './camplib.mjs';

const page = await open();
await startCamp(page);
await settles('pip');
await settles('hoot');

await test('a few days later they come back to what you told them by the fire (once)', async () => {
  for (let i = 0; i < 3; i++) await nextDay();
  const pts = await island(page, (I, S) => S.npcs.pip.pts);
  await island(page, (I) => { const n = I.npc('pip'); n.sleep = n.inside = false; n.x = I.player.x + 1; n.z = I.player.z; I.talkTo(n); });
  const said = await listen(page);
  assert(said.includes('camp.pip.later.a'), said.join());
  assert(await island(page, (I, S) => S.npcs.pip.pts) > pts && await island(page, (I, S) => S.town.mem.pip) === 'told', 'only once');
});

await test('the talk by the fire: dusk falls and the two sit down; afterwards it is day, and the view is the usual one. Left in the middle, nothing stays behind', async () => {
  const start = async () => {
    await startIsland(page, { time: at(2027, 4, 14, 11), town: 'open', save: (S) => { S.inv.push({ id: 'carrot', n: 2, slot: 2 }); S.town.camp = { id: 'hoot', day: 1, step: 2, stepDay: 1 }; S.town.last = 1; } });
    await clearToday(page); await toWalk(page);
    await island(page, (I) => { const n = I.npc('hoot'), P = I.player; P.x = n.x; P.z = n.z + 1.3; I.groundCheck(P, I.walkState); I.talkTo(n); });
    await sim(page, 0.4); await press(page, 'KeyE'); await sim(page, 3);
  };
  const look = () => island(page, (I, S) => [I.forceHour !== null && I.forceHour !== undefined, !!I.camView, !!I.town.camp.glow, I.hud.cinemaOn, I.npc('hoot').busy, S.town.camp.step].map(Number).join(''));
  await start();
  assert(await look() === '111112', `by the fire: ${await look()}`);
  assert(await island(page, (I) => I.dlg?.lines[0].key) === 'camp.hoot.tale.1', 'the tale');
  const said = await listen(page, [1]);
  assert(said.includes('camp.hoot.said.b') && await look() === '000003', `day again: ${said} ${await look()}`);
  await start();
  await startIsland(page, { time: at(2027, 4, 14, 11), town: 'open' }); await clearToday(page); await sim(page, 1);
  assert(await island(page, (I) => !I.camView && !I.forceHour && !I.hud.cinemaOn), 'nothing left of it on the next island');
});

assert(!page.errors.length, page.errors.join('\n'));
await close(page);
done();
