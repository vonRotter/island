// The travellers' camp, for camp.test.mjs and camp-more.test.mjs: a newcomer's whole way from the letter to the housewarming.
import { clearToday, startIsland, island, sim, shot, test, assert, setTime, at } from './helper.mjs';
import { tp, use, useText, talkTo, listen, solve, toWalk, rawKeys } from './isl.mjs';

const T0 = at(2027, 4, 14, 11), DAY = 86400000;
let day = 0, page;
export const nextDay = async () => { day++; await setTime(page, T0 + day * DAY); await sim(page, 1.5); await clearToday(page); await toWalk(page); };
const camp = () => island(page, (I, S) => S.town.camp);
const tasks = () => island(page, (I) => I.allTasks().join(' | '));

/** An island just after the welcome dinner; those in `here` have moved in already. */
export async function startCamp(p, here = []) {
  page = p;
  await startIsland(page, { town: 'open', time: T0, save: `(S) => { S.town.openDay += 10000; S.unlocks.bridge = true; for (const id of ${JSON.stringify(here)}) S.town.settled[id] = S.town.last; }` }); // (nothing breaks: upkeep.test.mjs)
  await clearToday(page);
}

/** Say yes to a letter on the notice board. */
async function invite(id) {
  await island(page, (I) => { const b = I.town.board.at; I.player.x = b.x; I.player.z = b.z + 1.2; });
  await sim(page, 0.2);
  assert(/letter/i.test(await useText(page)), `letters on the board: ${await useText(page)}`);
  await use(page);
  await sim(page, 0.4);
  const rows = await island(page, (I) => I.town.board.rows().map((r) => r.text));
  await island(page, (I, S, G, id) => { I.town.board.i = I.town.camp.letters.indexOf(id); I.town.board.render(); }, id);
  if (id === 'pip') { await shot(page, 'camp-board'); assert((await rawKeys(page)).length === 0, `raw keys ${await rawKeys(page)}`); }
  await use(page);
  assert((await camp())?.id === id, `${id} is on the way: ${rows}`);
  await tp(page, 6, 41, 0, 1);
  await sim(page, 5);
  if (id === 'pip') await shot(page, 'camp-ferry');
  await sim(page, 6);
  assert(await island(page, (I, S, G, id) => !I.npc(id).gone && !I.town.camp.away, id), `${id} is ashore`);
}

const ERRAND = {
  pip: async () => {
    const p = await island(page, (I) => ({ x: I.town.camp.thing.position.x, z: I.town.camp.thing.position.z }));
    await tp(page, p.x, p.z + 1, 0, -1);
    await sim(page, 0.3);
    await shot(page, 'camp-rocket');
    assert(/pick up/.test(await useText(page)), await useText(page));
    await use(page);
  },
  hoot: () => island(page, (I) => I.giveItems([['wood', 3]], true)),
  coach: async () => { // run round the flags
    for (let i = 0; i < 7; i++) {
      const to = await island(page, (I) => { const R = I.town.camp.run, f = I.town.camp.flags[R?.i], n = I.npc('coach'); return R ? { x: f?.position.x ?? n.x, z: f?.position.z ?? n.z, back: !f } : null; });
      if (!to) break;
      if (i === 1) await shot(page, 'camp-run');
      await tp(page, to.x + (to.back ? 1 : 0), to.z, 0, 1);
      await sim(page, 0.3);
    }
  },
  mumble: () => island(page, (I) => I.giveItems([['wildBerry', 2]], true)),
};
const OPENS = {
  pip: (I) => I.zipzap.bench.visible && I.map.pad.userData.rocket.visible && !I.town.camp.crates.visible,
  hoot: (I) => !I.town.camp.boards.hoot.visible,
  coach: (I) => I.arcade.on && !I.town.camp.boards.coach.visible,
  mumble: (I, S) => S.unlocks.burrow && I.homes.den.visible,
};
const DECO = { pip: 'kite', hoot: 'bugPlush', coach: 'coachCup', mumble: 'statue' };

/** One newcomer, from the letter to a home. */
export async function settles(id) {
  const pick = { pip: 0, hoot: 1, coach: 0, mumble: 1 }[id];
  await test(`${id}: a letter, the camp, an errand, the fire, a home, and then they live here`, async () => {
    await invite(id);
    await setTime(page, T0 + day * DAY); // (still late morning)
    await sim(page, 12);
    const seat = await island(page, (I, S, G, id) => { const n = I.npc(id); return { x: n.x, z: n.z, inside: n.inside }; }, id);
    assert(Math.hypot(seat.x - 33.6, seat.z - 12.2) < 40, JSON.stringify(seat));
    assert(/hello/.test(await tasks()), await tasks());
    await talkTo(page, id, [0]); // (Coach Bo: yes, ready)
    assert((await camp()).step === 1, `an errand: ${JSON.stringify(await camp())}`);
    await toWalk(page);
    await ERRAND[id]();
    if (id !== 'coach') await talkTo(page, id); else { await sim(page, 0.5); await listen(page); }
    assert((await camp()).step === 2, `the errand is done: ${JSON.stringify(await camp())}`);
    await nextDay();
    await talkTo(page, id);
    assert((await camp()).step === 2, 'nothing to eat, no story');
    await island(page, (I) => I.giveItems([['carrot', 1]], true));
    await talkTo(page, id, [0, pick]);
    let c = await camp();
    assert(c.step === 3 && (await island(page, (I, S, G, id) => S.town.mem[id], id)) === pick, JSON.stringify(c));
    await toWalk(page);
    const H = await island(page, (I, S, G, id) => { const m = I.town.camp.mapItems().find((x) => x.key === 'camp:home'); return { x: m.x, z: m.z, need: I.town.site(`home.${id}`).need }; }, id);
    await tp(page, H.x, H.z + (id === 'coach' ? 0 : 0.6), id === 'coach' ? 1 : 0, id === 'coach' ? 0 : -1);
    await sim(page, 0.2);
    assert(await island(page, (I) => I.map.walkable(I.player.x, I.player.z, 0.3, I.walkState)), 'you can stand there');
    await island(page, (I, S, G, need) => I.giveItems(need, true), H.need);
    await sim(page, 0.2);
    assert(/hand over/.test(await useText(page)), await useText(page));
    await use(page);
    await sim(page, 0.2);
    await use(page);
    assert(await island(page, (I) => I.mode) === 'puzzle', `the work is a puzzle: ${await island(page, (I) => I.mode)}`);
    await solve(page);
    await sim(page, 4);
    await shot(page, `camp-home-${id}`);
    assert((await rawKeys(page)).length === 0, `raw keys ${await rawKeys(page)}`);
    await listen(page);
    await sim(page, 5);
    await toWalk(page);
    const r = await island(page, (I, S, G, [id, deco, fn]) => ({ settled: S.town.settled[id], camp: S.town.camp, deco: !!S.deco[deco], open: (0, eval)(`(${fn})`)(I, S), door: !!I.homes.list[id], busy: I.npcs.filter((n) => n.busy).length }), [id, DECO[id], String(OPENS[id])]);
    assert(r.settled !== undefined && r.camp === null && r.deco && r.open && r.door && !r.busy, JSON.stringify(r));
    assert(!(await island(page, (I) => I.town.camp.letters.length)), 'the next letter comes tomorrow at the earliest');
    await nextDay();
  });
}
