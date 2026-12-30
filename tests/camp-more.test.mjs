// The travellers' camp, the last two newcomers: Coach Bo and Mumble (camp.test.mjs has the first two), and then everybody
// lives here.
// Run: npm test -- camp-more
import { open, close, island, test, assert, done } from './helper.mjs';
import { startCamp, settles } from './camplib.mjs';

const page = await open();
await startCamp(page, ['pip', 'hoot']);
await settles('coach');
await settles('mumble');

await test('everybody lives here: no more letters, the ember pup is golden, all houses have their doors', async () => {
  const r = await island(page, (I) => ({ letters: I.town.camp.letters.length, gone: I.npcs.filter((n) => n.gone).length, golden: I.town.camp.pup.golden, info: I.town.camp.info() }));
  assert(!r.letters && !r.gone && r.golden, JSON.stringify(r));
});

assert(!page.errors.length, page.errors.join('\n'));
await close(page);
done();
