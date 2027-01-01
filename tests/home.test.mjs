// The way in and the way out: Couch opens the island as one of its profiles; changing player and home are Couch's pages.
// Nothing else leads away from here, and what Couch and its other games keep is never touched. (Couch is not running
// here: its addresses answer with an empty page.)
import { open, close, startIsland, island, sim, test, assert, done, BASE } from './helper.mjs';
import { toWalk } from './isl.mjs';

const KID = { id: 'tess-1', name: 'Tess', colorIndex: 1, hat: 2, voice: false, babble: false };
const HOME = `${BASE}home.html#solo`;
/** A page opened from Couch as Tess (link: more for the address; storage: what is on the device). */
async function visit({ link = {}, storage = {} } = {}) {
  const page = await open();
  await page.route('https://vonrotter.github.io/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body>elsewhere</body>' }));
  await page.route('**/home.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body>the living room</body>' }));
  await page.evaluate(([kid, storage]) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('couch-party.profiles', JSON.stringify([kid])); for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, JSON.stringify(v)); }, [KID, storage]);
  await page.goto(`${BASE}?${new URLSearchParams({ profile: KID.id, name: KID.name, return: HOME, lang: 'no', ...link })}`);
  await page.waitForFunction(() => !!window.game?.current && !window.game.switching);
  return page;
}
/** Do something that leaves the page; where it went. */
async function leave(page, fn) {
  await Promise.all([page.waitForURL((u) => !u.pathname.endsWith('/') || u.host === 'vonrotter.github.io', { timeout: 20000 }), page.evaluate(fn)]);
  return new URL(page.url());
}

await test('opened from Couch: the child, their language, and a tidy address; a reload keeps them', async () => {
  const page = await visit();
  const look = () => page.evaluate(() => ({ who: window.game.solo.profile.name, hat: window.game.roster.players[0].hat, no: document.body.innerText.length >= 0 && window.game.current.constructor.name, q: location.search }));
  const a = await look();
  assert(a.who === 'Tess' && a.hat === 2 && a.no === 'SoloIslandScene' && a.q === '', JSON.stringify(a));
  await page.reload();
  await page.waitForFunction(() => !!window.game?.current);
  assert((await look()).who === 'Tess', 'after a reload');
  assert(!page.errors.length, page.errors.join('\n'));
  await close(page);
});

await test('nobody to play as: Couch is asked who plays', async () => {
  const page = await visit();
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.goto(BASE);
  await page.waitForURL('https://vonrotter.github.io/couch/', { timeout: 20000 });
  await close(page);
});

await test('home and another player; and nothing on the island opens any other game', async () => {
  const want = [
    ['home', () => window.game.goHome(), (u) => u.href === HOME],
    ['player', () => window.game.changePlayer(), (u) => u.href === 'https://vonrotter.github.io/couch/'],
  ];
  for (const [name, fn, ok] of want) {
    const page = await visit();
    const u = await leave(page, fn);
    assert(ok(u), `${name}: ${u.href}`);
    await close(page);
  }
  const page = await visit();
  const src = await page.evaluate(async () => { const r = await import('/src/core/couch.js'); return Object.values(r).filter((f) => typeof f === 'function').map(String).join('\n'); });
  const other = src.match(/lighthousecaves|aquarium|puddingisland|beanbrigade|crystalcaves|pillowkeep|starhop|foothold|soulspire/);
  assert(!other, `an address of another game: ${other}`);
  // every place with a door: going in stays here
  const ids = await island(page, (I) => I.map.places.filter((p) => p.cabinet === undefined).map((p) => p.id));
  for (const id of ids) {
    await island(page, (I, S, G, id) => { const p = I.map.places.find((q) => q.id === id); I.player.x = p.door.x; I.player.z = p.door.z; I.groundCheck(I.player, I.walkState); const b = I.interactions().b; if (b?.text) b.fn(); }, id);
    await sim(page, 0.4);
    assert(page.url().startsWith(BASE) && await page.evaluate(() => window.game.current.constructor.name) === 'SoloIslandScene', `${id}: ${page.url()}`);
    await toWalk(page);
  }
  assert(ids.length > 5, ids.join());
  await close(page);
});

await test('what Couch and the other games keep for this child is never touched, and brings nothing here', async () => {
  const keep = {
    'couch-party.solo.tess-1': { stars: 4, progress: { skyhop: 6 } },
    'p.tess-1.island.from.lighthousecaves': { v: 1, done: { crystal1: 5, beaten: 7 } },
    'p.tess-1.coop': { badges: { hockey: '2026-12-01' }, days: {}, pending: [{ day: '2026-12-01', games: ['hockey'], badges: ['hockey'], coins: 15, decos: [] }] },
  };
  const page = await visit({ storage: keep });
  await sim(page, 1);
  const r = await page.evaluate((keys) => { const G = window.game; G.current.dirty = true; G.current.flush(); G.roster.save(); return { kept: keys.map((k) => localStorage.getItem(k)), mail: G.current.save.mail.map((m) => m.id), coins: G.current.save.coins }; }, Object.keys(keep));
  assert(r.kept.join() === Object.values(keep).map((v) => JSON.stringify(v)).join(), r.kept.join());
  assert(!r.mail.some((m) => /^(lh|hop|breach|coop)/.test(m)), `letters: ${r.mail}`);
  await close(page);
});

await test('straight to a Game Hall game (the television in the living room): it saves the score, and leads home', async () => {
  const page = await visit({ link: { play: 'snake' } });
  assert(await page.evaluate(() => window.game.current.constructor.name === 'ArcadeScene' && window.game.current.key === 'snake'), 'the game');
  await sim(page, 1);
  assert((await leave(page, () => window.game.goHub('snake'))).href === HOME, 'home');
  await close(page);
});

done();
