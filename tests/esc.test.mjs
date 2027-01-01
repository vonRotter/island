// Esc is what people expect of it: out walking it opens the menu (and closes it again), in a panel you opened it is one
// step back, in anything that runs on its own it pauses. The same on the shared island. Q still does the first two.
import { open, close, startIsland, island, sim, at, test, assert, done, press, shot } from './helper.mjs';
import { toWalk } from './isl.mjs';

const page = await open();
const mode = () => island(page, (I) => I.mode);
const paused = () => page.evaluate(() => !!window.game.pause);
const esc = async () => { await press(page, 'Escape'); await sim(page, 0.4); };

await test('out walking: Esc opens the menu, Esc closes it, and the keys on screen say so', async () => {
  await startIsland(page, { time: at(2026, 11, 18, 11), name: 'Esc' });
  await toWalk(page);
  await sim(page, 0.3);
  const keys = await page.evaluate(() => document.querySelector('.isl-keys').innerText);
  assert(/Esc: menu/.test(keys) && !/Q: menu|Esc help/.test(keys), keys);
  await esc();
  assert((await mode()) === 'menu' && !(await paused()), 'the menu');
  await shot(page, 'esc-menu');
  await esc();
  assert((await mode()) === 'walk' && !(await paused()), 'closed');
  await press(page, 'KeyQ'); await sim(page, 0.4);
  assert((await mode()) === 'menu', 'Q too');
  await press(page, 'KeyQ'); await sim(page, 0.4);
  assert((await mode()) === 'walk', 'and Q closes it');
});

await test('the arrow keys move the menu and walk from the first push, and the letters take over again', async () => {
  const who = () => page.evaluate(() => window.game.roster.players[0].deviceId), row = () => island(page, (I) => I.modeIndex);
  await esc();
  await press(page, 'ArrowDown');
  assert(await row() === 1 && await who() === 'kb1', `${await row()} ${await who()}`);
  await press(page, 'KeyS');
  assert(await row() === 2 && await who() === 'kb0', `${await row()} ${await who()}`);
  await press(page, 'ArrowUp');
  await press(page, 'KeyI');
  assert(await row() === 1 && await who() === 'kb1', `${await row()} ${await who()}`);
  await press(page, 'KeyW');
  await esc();
});

await test('Help in the menu: a card, and Esc puts it away (no menu behind it)', async () => {
  await esc();
  await press(page, 'KeyW'); await sim(page, 0.2); // the last one: Help
  await press(page, 'KeyE'); await sim(page, 0.3);
  assert(await island(page, (I) => !!I.helpEl), 'the card');
  await esc();
  assert(!(await island(page, (I) => !!I.helpEl)) && (await mode()) === 'walk', 'gone');
});

await test('while somebody talks: Esc pauses, and the way home to the living room is there too', async () => {
  await toWalk(page);
  await island(page, (I) => I.talkTo(I.npc('hazel')));
  await sim(page, 0.5);
  await esc();
  const items = await page.evaluate(() => [...document.querySelectorAll('.pause-item')].map((e) => e.textContent));
  assert(await paused() && items[items.length - 1] === 'Back to the living room', items.join(' | '));
  const went = await page.evaluate(() => { const G = window.game; let n = 0; G.goHome = () => { n++; }; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true })); G.simulate(0.1); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true })); G.simulate(0.1); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true })); G.simulate(0.1); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', key: 'e', bubbles: true })); delete G.goHome; return n; });
  assert(went === 1, `home: ${went}`);
  await esc();
  await toWalk(page);
});

const PANELS = {
  bag: (I) => I.openBag(), journal: (I) => I.journal.open(), map: (I) => I.journal.open('map'), shop: (I) => I.openShop(),
  cook: (I) => I.cafe.openCook(), bench: (I) => I.builder.openBench(), decorating: (I) => I.builder.startDecorate(),
};
for (const [name, fn] of Object.entries(PANELS)) {
  await test(`Esc closes: ${name}`, async () => {
    await toWalk(page);
    await island(page, fn);
    await sim(page, 0.6);
    const m = await mode();
    assert(m !== 'walk', 'it opened');
    await esc();
    assert((await mode()) === 'walk' && !(await paused()), `${m} -> ${await mode()}, paused ${await paused()}`);
  });
}

await test('fishing runs on its own: Esc pauses it, and Esc goes on', async () => {
  await toWalk(page);
  await island(page, (I) => { I.mode = 'fish'; I.fishing.start('river'); });
  await sim(page, 0.4);
  await press(page, 'Escape');
  assert(await paused(), 'paused');
  await press(page, 'Escape');
  assert(!(await paused()) && (await mode()) === 'fish', 'still fishing');
});

await test('no console errors', async () => { assert(!page.errors.length, page.errors.join('\n')); });
await close(page);
done();
