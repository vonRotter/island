// The travellers' camp, the third and the fourth: Coach Bo and Mumble (camp.test.mjs has the first two, loom.test.mjs and school.test.mjs the last).
// Run: npm test -- camp-more
import { open, close, island, test, assert, done } from './helper.mjs';
import { startCamp, settles } from './camplib.mjs';

const page = await open();
await startCamp(page, ['pip', 'hoot']);
await settles('coach');
await settles('mumble');

await test('four have settled: the ember pup is golden; the last two have written (loom.test.mjs, school.test.mjs)', async () => {
  const r = await island(page, (I) => ({ letters: I.town.camp.letters.join(), gone: I.npcs.filter((n) => n.gone).map((n) => n.id).join(), golden: I.town.camp.pup.golden, info: I.town.camp.info() }));
  assert(r.letters === 'ulla,asta' && r.gone === 'ulla,asta' && r.golden, JSON.stringify(r));
});

assert(!page.errors.length, page.errors.join('\n'));
await close(page);
done();
