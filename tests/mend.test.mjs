// The workshop (src/island/mend.js): Bram asks, you clear it out, and every other day a neighbour's broken thing stands on the bench.
// Taken apart part by part, a new part made, put together in the right order (three slips and it comes apart), and taken
// back, for pay or for nothing.
// Run: npm test -- mend
import { clearToday, startIsland, open, close, island, sim, shot, press, test, assert, done, setTime, at } from './helper.mjs';
import { tp, use, useText, talkTo, listen, solve, toWalk, rawKeys } from './isl.mjs';

const page = await open();
const DAY = at(2027, 4, 13, 10);
const key = async (k, s = 0.4) => { await press(page, k); await sim(page, s); };
const M = () => island(page, (I, S) => ({ ...S.mend, phase: I.town.mend.run?.phase, on: I.town.mend.run?.on, mode: I.mode, tray: I.town.mend.tray.map((g) => g.userData.part), parts: I.town.mend.parts.map((g) => g.userData.part), pick: I.town.mend.run?.pick }));
async function toBench() { await toWalk(page); await tp(page, 46, 7.2, 0, -1); await sim(page, 0.3); await use(page); await sim(page, 0.4); }
/** Take it all apart, and make the new part. */
async function apart() {
  for (let i = 0; i < 12 && (await M()).phase === 'apart'; i++) await key('KeyE');
  await sim(page, 1.5);
  if ((await M()).phase === 'new') await key('KeyE', 0.8);
}
/** Put the part with this name on (or try to). */
async function put(part) {
  for (let i = 0; i < 9; i++) { const m = await M(); if (m.tray[m.pick] === part) break; await key('KeyD', 0.15); }
  await key('KeyE', 0.5);
}

await test('Bram asks when two newcomers live here; the workshop is cleared out, and the first thing stands there', async () => {
  await startIsland(page, { time: DAY, save: (S) => { for (const id of ['hazel', 'rosa', 'bram', 'grumbleton', 'pip', 'hoot', 'coach', 'mumble', 'ulla', 'asta']) S.npcs[id] = { pts: 4, talkAt: 0, giftAt: 0, ev: 0, q: 0, met: true }; for (const id of ['hoot', 'coach', 'mumble', 'ulla', 'asta']) delete S.town.settled[id]; } });
  await clearToday(page);
  assert(!(await island(page, (I) => I.town.mend.hasNews('bram'))), 'not with one newcomer');
  await tp(page, 46, 7.2, 0, -1);
  await sim(page, 0.3);
  await shot(page, 'mend-shut');
  await island(page, (I, S) => { S.town.settled.hoot = S.town.last; I.town.refresh(); });
  await tp(page, 40, 13);
  const said = await talkTo(page, 'bram');
  assert(said.includes('mend.bram.3') && (await M()).step === 1, JSON.stringify(said));
  await island(page, (I) => I.giveItems([['wood', 14]], true));
  await toBench();
  await use(page);
  assert(await island(page, (I) => I.mode) === 'puzzle', await useText(page));
  await solve(page);
  await sim(page, 5);
  const m = await M();
  assert(m.step === 2 && m.job.id === 'cuckoo' && m.parts.length === 6, JSON.stringify(m));
  await shot(page, 'mend-open');
});

await test('the cuckoo clock: without a piece of wood it waits; with one it goes together, the last part off first', async () => {
  await island(page, (I, S) => { S.inv = S.inv.filter((i) => i.id !== 'wood'); });
  await toBench();
  await key('KeyE', 0.6);
  assert((await M()).phase === 'apart', JSON.stringify(await M()));
  await shot(page, 'mend-start');
  await apart();
  let m = await M();
  assert(!m.phase && m.mode === 'walk' && m.job.known === true && !m.job.ready, JSON.stringify(m));
  assert(/wood/.test(await island(page, (I) => I.town.mend.tasks().join())), 'the list says what it needs');
  await island(page, (I) => I.giveItems([['wood', 1]], true));
  await toBench();
  await key('KeyE', 0.6);
  await apart();
  m = await M();
  assert(m.phase === 'build' && m.tray.length === 5 && m.job.known === 'fixed', JSON.stringify(m));
  assert((await island(page, (I, S) => S.inv.filter((i) => i.id === 'wood').length)) === 0, 'the wood is used');
  await shot(page, 'mend-build');
  // three in the wrong place, and it comes apart (the new part is not lost)
  for (let i = 0; i < 3; i++) await put('door');
  m = await M();
  assert(m.phase === 'apart' && m.on === 6, JSON.stringify(m));
  await sim(page, 1);
  await apart();
  for (const p of ['cog', 'bird', 'dial', 'hands', 'door']) await put(p);
  await sim(page, 3.5);
  m = await M();
  assert(m.job.ready && m.job.fine === false && m.mode === 'walk', JSON.stringify(m));
  const before = await island(page, (I, S) => ({ c: S.coins, p: S.npcs.hazel.pts }));
  await tp(page, 40, 13);
  const said = await talkTo(page, 'hazel', [0]);
  await sim(page, 2);
  const after = await island(page, (I, S) => ({ c: S.coins, p: S.npcs.hazel.pts, done: S.mend.done, job: S.mend.job }));
  assert(said.includes('mend.cuckoo.back.2') && after.c === before.c + 45 && after.p >= before.p + 8 && after.done.cuckoo === 1 && !after.job, JSON.stringify({ said, before, after }));
});

await test('two days later Bram\'s lantern; no slips, and no pay: a better friend', async () => {
  await setTime(page, DAY + 864e5);
  await sim(page, 2);
  assert(!(await M()).job, 'not the day after');
  await setTime(page, DAY + 2 * 864e5);
  await sim(page, 30, 1 / 15);
  await clearToday(page);
  assert((await M()).job?.id === 'lantern', JSON.stringify(await M()));
  await island(page, (I) => I.giveItems([['seaGlass', 1]], true));
  await toBench();
  await key('KeyE', 0.6);
  await apart();
  await shot(page, 'mend-lantern');
  for (const p of ['tank', 'wick', 'glass', 'cap', 'ring']) await put(p);
  await sim(page, 3.5);
  const before = await island(page, (I, S) => ({ c: S.coins, p: S.npcs.bram.pts, fine: S.mend.job.fine }));
  await talkTo(page, 'bram', [1]);
  await sim(page, 1);
  const after = await island(page, (I, S) => ({ c: S.coins, p: S.npcs.bram.pts, done: S.mend.done }));
  assert(before.fine && after.c === before.c && after.p >= before.p + 18 && after.done.lantern === 2, JSON.stringify({ before, after }));
});

await test('ten things, each with an owner, its parts, its texts in both languages, and a broken part that is there', async () => {
  const bad = await island(page, async (I, S) => {
    const { THINGS } = await import('/src/island/mend.js'), { PARTS } = await import('/src/island/models/mend.js'), { t, setLang, getLang } = await import('/src/core/i18n.js'), was = getLang(), out = [];
    for (const [id, T] of Object.entries(THINGS)) {
      if (!PARTS[id].some(([p]) => p === T.part) || PARTS[id][0][0] === T.part) out.push(`${id}: ${T.part}`);
      for (const l of ['en', 'no']) { setLang(l); for (const k of [...['name', 'note', 'back.1', 'back.2'].map((x) => `mend.${id}.${x}`), ...PARTS[id].map(([p]) => `mend.p.${p}`), `isl.i.${T.need[0]}`]) if (t(k) === k) out.push(`${l}:${k}`); }
    }
    setLang(was);
    // all done: nothing more comes
    for (const id of Object.keys(THINGS)) S.mend.done[id] = 2;
    S.mend.last = null; S.mend.job = null;
    if (I.town.mend.next()) out.push('more');
    return out;
  });
  assert(!bad.length, bad.join());
});

const raw = await rawKeys(page);
assert(!raw.length, raw.join());
assert(!page.errors.length, page.errors.join('\n'));
await close(page);
done();
