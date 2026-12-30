// The travellers' camp (src/island/camp.js): letters on the notice board, the ferry, and every newcomer's way from the camp
// to a home of their own: the errand, the evening by the fire, the home, the housewarming, and what opens then. Here Pip and
// Hoot; Coach Bo and Mumble in camp-more.test.mjs.
// Run: npm test -- camp
import { open, close, island, test, assert, done } from './helper.mjs';
import { listen } from './isl.mjs';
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

assert(!page.errors.length, page.errors.join('\n'));
await close(page);
done();
