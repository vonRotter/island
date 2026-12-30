// Things break and stay broken until you mend them (src/island/upkeep.js), and each one matters while it lasts.
// Run: npm test -- upkeep
import { clearToday, startIsland, open, close, island, sim, shot, test, assert, done, setTime, at } from './helper.mjs';
import { tp, use, useText, talkTo, solve, toWalk } from './isl.mjs';

const page = await open();
const T0 = at(2027, 4, 14, 11), DAY = 86400000;

await test('over ten weeks: never more than two at once, one about every second day at most, and it waits for you', async () => {
  const r = await page.evaluate(async ([T0, DAY]) => {
    const { breaksOn, FAULT_IDS } = await import('/src/island/upkeep.js');
    const { freshIsland } = await import('/src/island/save.js');
    const { dayIndex } = await import('/src/island/calendar.js');
    const S = freshIsland(), T = S.town, seen = {};
    let max = 0, n = 0, early = 0;
    S.unlocks.barn = S.unlocks.rockBuster = true; S.cafe.repaired = true;
    T.phase = 1; T.openDay = dayIndex(T0);
    for (let d = 0; d < 70; d++) {
      const at = T0 + d * DAY, id = breaksOn(S, at);
      if (id) { n++; seen[id] = (seen[id] || 0) + 1; T.broken.push({ id, day: dayIndex(at) }); T.broke.day = dayIndex(at); T.broke.past = [...T.broke.past.filter((x) => x !== id), id]; if (d < 2) early++; }
      max = Math.max(max, T.broken.length);
      if (d % 5 === 4) T.broken.shift(); // (you mend one every fifth day)
    }
    // away for a month: still at most two
    return { n, max, early, seen, ids: FAULT_IDS };
  }, [T0, DAY]);
  assert(r.max === 2 && r.n >= 12 && r.n <= 20 && !r.early && r.ids.every((id) => r.seen[id]), JSON.stringify(r));
});

await startIsland(page, { time: T0, save: (S) => { S.unlocks.barn = S.unlocks.rockBuster = S.unlocks.bridge = true; S.cafe.repaired = true; S.ranch = { trough: 6, nest: 0, animals: [{ u: 1, kind: 'chicken', name: 'Dot', hearts: 2, day: '' }] }; } });
await clearToday(page);
const breakIt = (id) => island(page, (I, S, G, id) => { S.town.broken = [{ id, day: 1 }]; I.town.refresh(); I.applySky(); I.player && (I.mode = 'walk'); }, id);

const MATTERS = {
  lamps: { off: (I) => I.town.dark, on: (I) => !I.town.dark },
  roof: { off: (I) => { I.openShopCount = 0; const o = I.openShop; I.openShop = () => { I.openShopCount++; }; const n = I.npc('rosa'); I.afterTalk(n); I.openShop = o; return I.openShopCount === 0; }, on: (I) => { let k = 0; const o = I.openShop; I.openShop = () => { k++; }; I.afterTalk(I.npc('rosa')); I.openShop = o; return k === 1 || 'later'; } },
  pipe: { off: (I, S) => { S.tiles['2,2'] = { obj: 'sprinkler' }; I.life.update?.(0.01); return I.farm.sprinkled().size === 0; }, on: (I) => I.farm.sprinkled().size === 8 },
  pier: { off: (I) => { delete I.save.town.settled.mumble; const c = I.save.town.last; I.town.board.invite('mumble'); const r = !I.save.town.camp; I.save.town.last = c; return r; }, on: (I, S) => { S.town.settled.mumble = 1; I.town.refresh(); return true; } },
  fence: { off: (I, S) => { S.ranch.nest = 0; S.ranch.animals[0].day = ''; I.ranch.tick(Date.now() + (window.__islandTimeOffset || 0)); return S.ranch.nest === 0; }, on: (I, S) => { S.ranch.animals[0].day = ''; I.ranch.tick(Date.now() + (window.__islandTimeOffset || 0)); return S.ranch.nest > 0; } },
  stove: { off: (I) => { const b = I.town.upkeep; return b.is('stove'); }, on: (I) => !I.town.upkeep.is('stove') },
};
const ASK = (page, fn) => island(page, fn);

for (const id of ['lamps', 'roof', 'pipe', 'pier', 'fence', 'stove']) {
  await test(`${id}: it matters while it is broken, you can reach it, and mending it puts it right`, async () => {
    await toWalk(page);
    await breakIt(id);
    await sim(page, 0.3);
    assert(await ASK(page, MATTERS[id].off), 'it matters');
    await toWalk(page);
    const p = await island(page, (I, S, G, id) => { const m = I.town.upkeep.mapItems()[0]; return { x: m.x, z: m.z, tasks: I.town.upkeep.tasks(), need: I.town.T.sites[`up.${id}`]?.need || [] }; }, id);
    assert(p.tasks.length === 1, JSON.stringify(p));
    await tp(page, p.x, p.z, 0, -1);
    await sim(page, 0.5);
    const on = await island(page, (I) => ({ ok: I.map.walkable(I.player.x, I.player.z, 0.3, I.walkState), x: I.player.x, z: I.player.z }));
    assert(on.ok && Math.hypot(on.x - p.x, on.z - p.z) < 0.6, `you can stand there: ${JSON.stringify(on)}`);
    await shot(page, `up-${id}`);
    if (p.need.length) {
      await island(page, (I, S, G, need) => I.giveItems(need, true), p.need);
      await sim(page, 0.2);
      assert(/hand over/.test(await useText(page)), await useText(page));
      await use(page);
    }
    await sim(page, 0.2);
    await use(page);
    if (await island(page, (I) => I.mode) === 'puzzle') await solve(page);
    await sim(page, 1);
    assert(await island(page, (I, S) => S.town.broken.length) === 0, `mended: ${await useText(page)}`);
    assert(await ASK(page, MATTERS[id].on), 'and it works again');
    await toWalk(page);
  });
}

await test('an unsolved puzzle leaves it broken; a helped one mends it', async () => {
  await breakIt('lamps');
  await tp(page, 20.7, -2.8, 0, -1);
  await sim(page, 0.2);
  await use(page);
  await solve(page, {});
  assert(await island(page, (I) => I.town.upkeep.is('lamps')), 'still dark');
  await use(page);
  await solve(page, { skipped: true });
  assert(!(await island(page, (I) => I.town.upkeep.is('lamps'))), 'lit');
});

assert(!page.errors.length, page.errors.join('\n'));
await close(page);
done();
