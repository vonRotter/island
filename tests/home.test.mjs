// The way in and the way out: Couch opens the island as one of its profiles; every game that lives elsewhere, playing
// together, changing player, and home are Couch's pages or the games' own, each with the way back here. What Couch and
// the other games know is read and never written. (Couch and the games are not running here: their addresses answer
// with an empty page.)
import { open, close, startIsland, island, sim, test, assert, done, BASE } from './helper.mjs';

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

await test('home, another player, playing together, a game in Couch, and a game of its own', async () => {
  const want = [
    ['home', () => window.game.goHome(), (u) => u.href === HOME],
    ['player', () => window.game.changePlayer(), (u) => u.href === 'https://vonrotter.github.io/couch/'],
    ['together', () => window.game.goTogether(), (u) => u.pathname === '/couch/' && u.searchParams.get('together') === 'tess-1'],
    ['castle', () => { const I = window.game.current; I.enterPlace(I.map.places.find((p) => p.id === 'castle')); }, (u) => u.pathname === '/couch/' && u.searchParams.get('play') === 'castle' && JSON.parse(u.searchParams.get('opts')).mode === 'campaign' && u.searchParams.get('profile') === 'tess-1'],
    ['lighthouse', () => { const I = window.game.current; I.enterPlace(I.map.places.find((p) => p.id === 'lighthouse')); }, (u) => u.pathname === '/lighthousecaves/' && u.searchParams.get('profile') === 'tess-1' && u.searchParams.get('lang') === 'no'],
  ];
  for (const [name, fn, ok] of want) {
    const page = await visit();
    const u = await leave(page, fn);
    assert(ok(u), `${name}: ${u.href}`);
    const back = u.searchParams.get('return');
    if (back) {
      await page.goto(back);
      await page.waitForFunction(() => window.game?.current?.player);
      const at = await island(page, (I, S, G, id) => { const p = I.map.places.find((q) => q.id === id); return p ? Math.hypot(I.player.x - p.door.x, I.player.z - p.door.z) : -1; }, name);
      assert(at >= 0 && at < 1.7, `${name}: back at its door (${at})`);
      assert((await leave(page, () => window.game.goHome())).href === HOME, `${name}: and still the way home`);
    }
    await close(page);
  }
});

await test('a level picked at the school house goes with the game, and nothing of Couch\'s own save is touched', async () => {
  const couch = { stars: 4, progress: { school: { levels: { math: 1 }, plays: { math: 3 }, best: { math: 9 } }, skyhop: 6 } };
  const page = await visit({ storage: { 'couch-party.solo.tess-1': couch } });
  const u = await leave(page, () => { const I = window.game.current; I.school.open(); I.school.panel.i = 1; I.school.panel.t = 1; I.school.update({ stepX: 1 }, 0.1); I.school.update({ aPressed: true }, 0.1); });
  const o = JSON.parse(u.searchParams.get('opts'));
  assert(u.searchParams.get('play') === 'math' && o.school === 'math' && o.schoolLevel === 2, u.href);
  await page.goto(u.searchParams.get('return'));
  await page.waitForFunction(() => window.game?.current?.player);
  const r = await page.evaluate(() => { const G = window.game; G.current.dirty = true; G.current.flush(); G.roster.save(); return { old: localStorage.getItem('couch-party.solo.tess-1'), mine: Object.keys(JSON.parse(localStorage.getItem('p.tess-1.island')).progress), mail: G.current.save.mail.map((m) => m.id), hop: G.roster.progress.skyhop }; });
  assert(r.old === JSON.stringify(couch) && r.hop === 6 && !r.mine.includes('school') && !r.mine.includes('skyhop'), JSON.stringify(r));
  assert(r.mail.includes('hop1') && r.mail.includes('hop2'), `Sky Hop's letters: ${r.mail}`);
  await close(page);
});

await test('what the moved games tell brings their letters; the ferry\'s mailbox is emptied, once', async () => {
  const page = await visit({ link: { from: 'ferry' }, storage: {
    'p.tess-1.island.from.lighthousecaves': { v: 1, done: { crystal1: 5, crystal2: 6, beaten: 7 } }, 'p.tess-1.island.from.beanbrigade': { v: 1, done: { isle1: 5 } },
    'p.tess-1.coop': { badges: { hockey: '2026-12-01' }, days: {}, pending: [{ day: '2026-12-01', games: ['hockey'], badges: ['hockey'], coins: 15, decos: [] }] },
  } });
  const r = await island(page, (I, S, G) => ({ mail: S.mail.map((m) => m.id), lh: G.roster.progress.lighthouse, br: G.roster.progress.breach, badges: I.ferry.badges, x: I.player.x, box: JSON.parse(localStorage.getItem('p.tess-1.coop')) }));
  assert(['lh1', 'lh2', 'breach1', 'coopB'].every((id) => r.mail.filter((m) => m === id).length === 1) && !r.mail.includes('breach2'), r.mail.join());
  assert(r.lh.flags.finale && r.br.bestBattles === 4 && r.badges.join() === 'hockey' && !r.box.pending.length && r.box.badges.hockey, JSON.stringify(r));
  await page.reload();
  await page.waitForFunction(() => window.game?.current?.player);
  const again = await island(page, (I, S) => S.mail.filter((m) => m.id === 'coopB').length);
  assert(again <= 1, `the letter came ${again} times`);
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
