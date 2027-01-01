// The school (src/island/school.js) and Asta the teacher: the days in the camp and the bell, one lesson a day held by the neighbour who
// knows about it (you work out who), the question at the end (a wrong answer costs only the star), and the class book.
// Run: npm test -- school
import { clearToday, startIsland, open, close, island, sim, shot, press, test, assert, done, setTime, at } from './helper.mjs';
import { tp, use, useText, talkTo, listen, solve, toWalk, rawKeys } from './isl.mjs';

const page = await open();
const DAY = at(2027, 4, 13, 10); // a Tuesday
const D = () => island(page, (I, S) => S.school);
const key = async (k, s = 0.1) => { await press(page, k); await sim(page, s); };
const line = () => island(page, (I) => I.dlg && I.dlg.lines[I.dlg.i].key);
const choices = () => island(page, (I) => I.dlg.lines[I.dlg.i].choices);
/** One button press further in the talk, choosing what has this key. */
async function pick(k) { const c = await choices(); assert(c.includes(k), `${k} in ${c}`); await island(page, (I, S, G, i) => { I.dlg.choice = i; }, c.indexOf(k)); await key('KeyE', 0.5); }
async function until(k) { for (let i = 0; i < 12 && (await line()) !== k; i++) await key('KeyE', 0.6); assert((await line()) === k, `${await line()}, not ${k}`); }
/** To the school's door: [B] there, or a chat with Asta beside it, comes to the same question. */
async function atDoor() {
  await toWalk(page); await tp(page, -1.5, 20.0, 0, -1); await sim(page, 0.3);
  assert(/school|Asta/i.test(await useText(page)), await useText(page));
  await use(page); await sim(page, 0.4);
  for (let i = 0; i < 12 && !/^school/.test(await line()); i++) await key('KeyE', 0.6);
}

await test('Asta stays in the camp for some days, and the school opens when its bell rings', async () => {
  await startIsland(page, { time: DAY, save: (S) => { for (const id of ['hazel', 'rosa', 'bram', 'grumbleton', 'pip', 'hoot', 'coach', 'mumble', 'ulla', 'asta']) S.npcs[id] = { pts: 4, talkAt: 0, giftAt: 0, ev: 0, q: 0, met: true }; delete S.town.settled.asta; } });
  await clearToday(page);
  await tp(page, -1.5, 20.0, 0, -1);
  await sim(page, 0.3);
  assert(/read/.test(await useText(page)), await useText(page));
  await shot(page, 'school-shut');
  assert(await island(page, (I) => I.town.camp.letters.join()) === 'asta', 'a letter');
  await island(page, (I) => I.town.camp.invite('asta'));
  for (let i = 0; i < 60 && (await island(page, (I) => !!I.town.camp.away)); i++) await sim(page, 1);
  await sim(page, 30, 1 / 15);
  await tp(page, 34, 15);
  await talkTo(page, 'asta');
  assert((await island(page, (I, S) => S.town.camp.step)) === 1, 'radishes');
  await shot(page, 'school-camp');
  await island(page, (I) => I.giveItems([['radish', 2]], true));
  await talkTo(page, 'asta');
  await island(page, (I, S) => { S.town.camp.stepDay -= 1; I.giveItems([['carrot', 2], ['wood', 12], ['wildBerry', 1]], true); });
  await talkTo(page, 'asta', [0, 1]);
  assert((await island(page, (I, S) => S.town.camp.step)) === 3, 'a home');
  await tp(page, -1.5, 20.0, 0, -1);
  await sim(page, 0.3);
  await use(page);
  await use(page);
  assert(await island(page, (I) => I.mode) === 'puzzle', `the bell is a puzzle: ${await useText(page)}`);
  await solve(page);
  await sim(page, 4);
  await shot(page, 'school-open');
  await listen(page);
  await sim(page, 4);
  assert(await island(page, (I, S) => I.town.lives('asta') && !!S.deco.slate), 'lives here');
});

await test('a lesson: Asta names what it is about, and the one who knows comes and tells', async () => {
  await atDoor();
  assert((await line()) === 'school.ask', await line());
  const k = (await D()).t.key, who = await island(page, async (I, S, G, k) => (await import('/src/island/school.js')).LESSONS[k][0], k);
  const ids = (await choices()).filter((c) => c.startsWith('isl.npc.'));
  assert(ids.length === 3 && ids.includes(`isl.npc.${who}`), ids.join());
  await shot(page, 'school-ask');
  // one who does not know: nothing is lost, and there are two left
  await pick(ids.find((c) => c !== `isl.npc.${who}`));
  await until('school.try');
  assert((await choices()).filter((c) => c.startsWith('isl.npc.')).length === 2, 'two left');
  await pick(`isl.npc.${who}`);
  await sim(page, 2.5);
  const sc = await island(page, (I) => { const A = I.town.school.scene; return { n: A.cast.length, free: A.cast.every((n) => I.map.walkable(n.x, n.z, 0.3, I.walkState)), you: I.map.walkable(I.player.x, I.player.z, 0.3, I.walkState), slate: I.town.school.slate.visible }; });
  assert(sc.n === 6 && sc.free && sc.you && sc.slate, JSON.stringify(sc));
  await shot(page, 'school-lesson');
  await until(`les.${k}.q`);
  await shot(page, 'school-question');
  await pick(`les.${k}.a1`);
  assert((await line()) === 'school.no', await line());
  await until(`les.${k}.q`);
  assert((await choices()).length === 2 && !(await choices()).includes(`les.${k}.a1`), 'think again');
  await pick(`les.${k}.a0`);
  await listen(page);
  await sim(page, 1);
  const d = await D();
  assert(d.seen[k] === 1 && (await island(page, (I) => I.mode === 'walk' && !I.camView && I.npcs.every((n) => !n.busy))), JSON.stringify(d));
  // one a day
  await atDoor();
  assert((await line()) === 'school.done' && (await choices()).length === 2, await line());
  await pick('school.c.book');
  assert(await island(page, (I) => I.mode) === 'school', 'the class book');
  await shot(page, 'school-book');
  await sim(page, 0.3);
  await key('KeyQ', 0.3);
  assert(await island(page, (I) => I.mode) === 'walk', 'closed');
});

await test('right at once: a star; something new every day until all are held, then those without a star', async () => {
  const kinds = new Set(Object.keys((await D()).seen));
  await setTime(page, DAY + 864e5 + 36e5);
  await sim(page, 30, 1 / 15);
  await clearToday(page);
  const k = await island(page, (I) => I.town.school.today());
  assert(!kinds.has(k), `${k} again`);
  const before = await island(page, async (I, S, G, k) => S.npcs[(await import('/src/island/school.js')).LESSONS[k][0]].pts, k);
  await island(page, (I, S, G, k) => I.town.school.hold(k), k);
  await sim(page, 2.5);
  await until(`les.${k}.q`);
  await pick(`les.${k}.a0`);
  await listen(page);
  const r = await island(page, async (I, S, G, k) => ({ seen: S.school.seen[k], pts: S.npcs[(await import('/src/island/school.js')).LESSONS[k][0]].pts }), k);
  assert(r.seen === 2 && r.pts === before + 10, JSON.stringify({ before, r }));
  const order = await island(page, async (I, S) => {
    const s = I.town.school, L = (await import('/src/island/school.js')).LESSONS, all = Object.keys(L);
    S.school.seen = Object.fromEntries(all.map((k) => [k, k === 'moon' ? 1 : 2])); S.school.t = null; const a = s.today();
    S.school.seen.moon = 2; S.school.t = null; const b = s.today();
    delete S.town.settled.pip; S.school.seen = {}; const c = []; for (let i = 0; i < 1; i++) { S.school.t = null; c.push(L[s.today()][0]); }
    S.town.settled.pip = 1;
    return { a, b, c, n: all.length };
  });
  assert(order.a === 'moon' && order.b && !order.c.includes('pip') && order.n === 18, JSON.stringify(order));
});

await test('every lesson has its texts in both languages, a neighbour who tells it, and one question with three answers', async () => {
  const bad = await island(page, async () => {
    const { LESSONS } = await import('/src/island/school.js'), { t, setLang, getLang } = await import('/src/core/i18n.js'), was = getLang(), out = [];
    for (const l of ['en', 'no']) { setLang(l); for (const [k] of Object.entries(LESSONS)) for (const p of ['topic', 't1', 't2', 'q', 'a0', 'a1', 'a2', 'yes', 'book']) if (t(`les.${k}.${p}`) === `les.${k}.${p}`) out.push(`${l}:${k}.${p}`); }
    setLang(was);
    return out;
  });
  assert(!bad.length, bad.join());
});

const raw = await rawKeys(page);
assert(!raw.length, raw.join());
assert(!page.errors.length, page.errors.join('\n'));
await close(page);
done();
