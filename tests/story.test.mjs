// The lighthouse story (src/island/story.js), all six chapters: who opens and closes each, its goals (talk, bring, a puzzle at
// a place, crumbs), the wait for somebody who has not moved in yet, the Lamp Festival, and the lamp dark until then.
// Run: npm test -- story
import { clearToday, startIsland, open, close, island, sim, shot, test, assert, done, at } from './helper.mjs';
import { tp, use, useText, talkTo, listen, solve, toWalk, rawKeys } from './isl.mjs';

const page = await open();
const T0 = at(2027, 4, 11, 11); // (a Tuesday: no festival)
await startIsland(page, { town: 'open', time: T0, save: (S) => { S.town.openDay += 10000; S.unlocks.bridge = true; S.npcs.bram = { pts: 0, talkAt: 0, giftAt: 0, ev: 9, q: 9, met: true }; } });
await clearToday(page);
const st = () => island(page, (I, S) => ({ ch: S.story.ch, ph: S.story.phase, stage: S.story.stage }));
const tasks = () => island(page, (I) => I.story.tasks().join(' | '));
const give = (items) => island(page, (I, S, G, items) => I.giveItems(items, true), items);
const settle = (ids) => island(page, (I, S, G, ids) => { for (const id of ids) S.town.settled[id] = S.town.last; I.town.refresh(); }, ids);
/** The puzzle a goal waits for, from the arrow on the map to the door. */
async function puzzle(result) {
  await toWalk(page);
  const m = await island(page, (I) => I.story.mapItems()[0]);
  await tp(page, m.x, m.z, 0, -1);
  await sim(page, 0.3);
  const on = await island(page, (I, S, G, m) => Math.hypot(I.player.x - m.x, I.player.z - m.z) < 1 && I.map.walkable(I.player.x, I.player.z, 0.3, I.walkState), m);
  assert(on, `you can stand at ${JSON.stringify(m)}`);
  const what = await useText(page);
  await use(page);
  assert(await island(page, (I) => I.mode) === 'puzzle', `a puzzle: ${what}`);
  await solve(page, result);
  await sim(page, 0.5);
}
/** A chapter's opening or closing with the villager it belongs to. */
async function scene(id, want) {
  await talkTo(page, id);
  await toWalk(page);
  const s = await st();
  assert(s.ch === want[0] && s.ph === want[1], `${id}: ${JSON.stringify(s)}, wanted ${want}`);
}

await test('it waits for two hearts with Bram; then the lamp goes dark and his letter comes', async () => {
  assert((await st()).ph === 'locked', 'not yet');
  await island(page, (I, S) => { S.npcs.bram.pts = 30; });
  await sim(page, 2);
  const r = await island(page, (I, S) => { I.forceHour = 22; I.applySky(); const lamp = I.story.lampMat.color.getHexString(); I.forceHour = null; I.applySky(); return { s: S.story.phase, mail: S.mail.map((m) => m.id), lamp }; });
  assert(r.s === 'ready' && r.mail.includes('story1') && r.lamp === '5d6478', JSON.stringify(r));
});

await test('chapter 1: what three neighbours saw that night', async () => {
  await scene('bram', [1, 'quest']);
  for (const id of ['hazel', 'rosa', 'grumbleton']) await talkTo(page, id);
  assert((await st()).ph === 'report', await tasks());
  await scene('bram', [2, 'ready']);
});

await test('chapter 2: the way through the cellar; left alone it waits, a helped one counts', async () => {
  await scene('bram', [2, 'quest']);
  await puzzle({});
  assert((await st()).ph === 'quest', 'still to do');
  await puzzle({ skipped: true });
  assert((await st()).ph === 'report', await tasks());
  await talkTo(page, 'bram');
  const r = await island(page, (I, S) => ({ s: S.story, crystal: S.inv.some((i) => i.id === 'lampCrystal') }));
  assert(r.s.ch === 3 && r.s.phase === 'wait' && r.crystal, JSON.stringify(r));
});

await test('chapter 3 waits until Curator Hoot lives here; then two coconuts for Shelby\'s lens', async () => {
  const w = await tasks();
  assert(w.length > 10 && !/story\./.test(w), w);
  await sim(page, 3);
  assert((await st()).ph === 'wait', 'nobody to ask yet');
  await settle(['hoot']);
  await sim(page, 2);
  assert((await st()).ph === 'ready', 'now it goes on');
  await scene('hoot', [3, 'quest']);
  assert(await island(page, (I, S) => !!S.isle2?.chart), 'the way to Shell Isle');
  await give([['coconut', 2]]);
  await talkTo(page, 'shelby');
  await scene('bram', [4, 'ready']);
});

await test('chapter 4: the gear behind the crates in the hold of the ship', async () => {
  await scene('grumbleton', [4, 'quest']);
  await puzzle({ solved: true });
  await scene('grumbleton', [5, 'wait']);
});

await test('chapter 5 waits for Pip and Mumble; then blink back from the hill, and follow the crumbs', async () => {
  await settle(['pip']);
  await sim(page, 2);
  assert((await st()).ph === 'wait', 'Mumble too');
  await settle(['mumble']);
  await sim(page, 2);
  await scene('pip', [5, 'quest']);
  await puzzle({ solved: true });
  assert((await st()).stage === 1, 'the crumbs');
  const crumbs = await island(page, (I) => I.story.crumbs.map((c) => ({ x: c.x, z: c.z, on: c.g.visible })));
  assert(crumbs.every((c) => c.on), 'glowing');
  await toWalk(page);
  for (const c of crumbs) { await tp(page, c.x, c.z + 0.8, 0, -1); await sim(page, 0.2); await use(page); }
  assert((await st()).ph === 'report', await tasks());
  await scene('mumble', [6, 'ready']);
});

await test('chapter 6: mend the stairs, invite four friends, and the Lamp Festival lights the lamp for good', async () => {
  await scene('bram', [6, 'quest']);
  await give([['wood', 5], ['stone', 3]]);
  await talkTo(page, 'bram');
  assert((await st()).stage === 1 && await island(page, (I, S) => S.story.stairs), await tasks());
  for (const id of ['pip', 'grumbleton', 'hoot', 'mumble']) await talkTo(page, id);
  await talkTo(page, 'bram');
  await sim(page, 4);
  await shot(page, 'story-festival');
  assert(await island(page, (I) => { const was = I.seasons.rainy; I.seasons.rainy = true; I.seasons.update(0.01); const wet = I.seasons.rain.visible; I.seasons.rainy = was; return !wet; }), 'a dry evening, whatever the weather');
  assert((await rawKeys(page)).length === 0, `raw keys ${await rawKeys(page)}`);
  const said = await listen(page);
  assert(said.length >= 9 && !said.includes('story.fest.coach'), `Coach Bo is not here yet: ${said}`);
  await sim(page, 4);
  const r = await island(page, (I, S) => { I.forceHour = 22; I.applySky(); const lamp = I.story.lampMat.color.getHexString(); I.forceHour = null; I.applySky(); return { ph: S.story.phase, mode: I.mode, deco: !!S.deco.miniLighthouse, lamp, busy: I.npcs.filter((n) => n.busy).length }; });
  assert(r.ph === 'done' && r.mode === 'walk' && r.deco && r.lamp === 'ffe08a' && !r.busy, JSON.stringify(r));
});

await test('the top of the lighthouse is open now', async () => {
  await toWalk(page);
  const S = await page.evaluate(() => import('/src/island/story.js').then((m) => ({ ...m.STAIRS })));
  await tp(page, S.x, S.z, 0, -1);
  await sim(page, 0.2);
  await use(page, 2);
  assert(await island(page, (I) => I.mode) !== 'walk', 'up the stairs');
  await shot(page, 'story-top');
  assert((await rawKeys(page)).length === 0, `raw keys ${await rawKeys(page)}`);
});

assert(!page.errors.length, page.errors.join('\n'));
await close(page);
done();
