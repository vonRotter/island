// The market on the lawn (src/island/market.js): Rosa asks, the stall is mended, market days, your goods, and the customers:
// what they want, what is in their purse, and what comes of each answer.
// Run: npm test -- market
import { clearToday, startIsland, open, close, island, sim, shot, press, test, assert, done, setTime, at } from './helper.mjs';
import { tp, use, useText, talkTo, listen, solve, toWalk, rawKeys } from './isl.mjs';

const page = await open();
const TUE = at(2027, 4, 13, 11), WED = TUE + 864e5;
const M = () => island(page, (I, S) => S.town.market);
const tasks = () => island(page, (I) => I.allTasks().join(' | '));
const stand = async () => { await toWalk(page); await tp(page, 20.6, 8.9, 0, -1); await sim(page, 0.2); };
const line = () => island(page, (I) => { const L = I.dlg?.lines[I.dlg.i]; return L ? { key: L.key, text: L.text, n: L.choices?.length } : null; });

await test('the rules: every customer can be served from what lies there, but not by all of it; one wants something else', async () => {
  const r = await page.evaluate(async () => {
    const K = await import('/src/island/market.js'), goods = ['carrot', 'sardine', 'strawberry', 'egg'], out = { bad: [], wants: new Set(), like: 0, none: 0 };
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let last = null;
    for (let i = 0; i < 400; i++) {
      const none = i % 5 === 4, c = K.customer(goods, ['hazel', 'rosa', 'grumbleton', 'pip'], last, none, rnd), n = goods.filter((id) => K.suits(c, id)).length;
      if (none ? n !== 0 : n < 1 || n > 3) out.bad.push([c, n]);
      if (c.want === last && c.want !== 'like') out.bad.push(['twice', c.want]);
      last = c.want; out.wants.add(c.want); if (c.want === 'like') out.like++;
    }
    const one = K.customer(['carrot', 'radish'], [], null, false, rnd);
    return { bad: out.bad.slice(0, 3), wants: out.wants.size, like: out.like, one: K.suits(one, 'carrot') || K.suits(one, 'radish'), sell: ['zipzap', 'radishSeed', 'bouquet', 'trout', 'wood'].map(K.canSell).join(), river: K.WANTS.sea('trout'), sea: K.WANTS.sea('sardine') };
  });
  assert(!r.bad.length && r.wants >= 9 && r.like > 10 && r.one && r.sell === 'false,false,true,true,true' && !r.river && r.sea, JSON.stringify(r));
});

await test('Rosa asks once somebody has moved in; the stall takes wood and a puzzle', async () => {
  await startIsland(page, { town: 'open', time: TUE, save: (S) => { S.town.openDay += 10000; for (const id of ['hazel', 'rosa', 'bram', 'grumbleton']) S.npcs[id] = { pts: 4, talkAt: 0, giftAt: 0, ev: 9, q: 9, met: true }; } });
  await clearToday(page);
  assert(!(await island(page, (I) => I.town.market.hasNews('rosa') || I.town.market.stall.visible)), 'nothing yet');
  await island(page, (I, S) => { S.town.settled.pip = S.town.last; I.town.refresh(); });
  assert(await island(page, (I) => I.hasNews('rosa')), 'now she has something to say');
  await tp(page, 12, 0);
  await talkTo(page, 'rosa');
  assert((await M()).step === 1 && /market stall/.test(await tasks()), await tasks());
  await stand();
  await shot(page, 'market-0');
  assert(/the old market stall/.test(await useText(page)), await useText(page));
  await island(page, (I) => I.giveItems([['wood', 12]], true));
  await sim(page, 0.1);
  await use(page);
  await use(page);
  assert(await island(page, (I) => I.mode) === 'puzzle', 'the work is a puzzle');
  await solve(page);
  await sim(page, 1);
  assert((await M()).step === 2, 'it stands');
  await stand();
  assert(/next market is on Wednesday/.test(await useText(page)), await useText(page));
});

await test('market day: Rosa at her cakes, neighbours come by; two kinds of goods at least, four at most', async () => {
  await setTime(page, WED);
  await sim(page, 30, 1 / 15);
  await clearToday(page);
  await toWalk(page);
  const r = await island(page, (I) => ({ rosa: Math.hypot(I.npc('rosa').x - 15.9, I.npc('rosa').z - 8.75), near: I.npcs.filter((n) => !n.gone && Math.hypot(n.x - 18.5, n.z - 7.4) < 7).map((n) => n.id), ok: I.npcs.filter((n) => !n.gone && !n.inside).every((n) => I.map.walkable(n.x, n.z, 0.3, I.walkState)) }));
  assert(r.rosa < 1 && r.near.length >= 3 && r.ok, JSON.stringify(r));
  assert(/Market day/.test(await tasks()), await tasks());
  await stand();
  await shot(page, 'market-1');
  assert(/open your stall/.test(await useText(page)), await useText(page));
  await island(page, (I, S) => { S.inv = S.inv.filter((i) => i.id === 'zipzap'); I.giveItems([['carrot', 9]], true); });
  await use(page);
  assert(await island(page, (I) => I.mode) === 'walk', 'one kind is too few');
  await island(page, (I) => I.giveItems([['sardine', 9], ['strawberry', 9], ['egg', 9], ['wood', 9]], true));
  await use(page);
  await sim(page, 0.4);
  assert(await island(page, (I) => I.mode) === 'market', 'the goods');
  for (let i = 0; i < 5; i++) { await press(page, 'KeyE'); await sim(page, 0.1); await press(page, 'KeyS'); await sim(page, 0.1); }
  await shot(page, 'market-pick');
  assert((await rawKeys(page)).length === 0, `raw keys ${await rawKeys(page)}`);
  assert(await island(page, (I) => I.town.market.pick.on.length) === 4, 'four kinds are all there is room for');
  await press(page, 'KeyE');
  await sim(page, 0.3);
  assert(await island(page, (I) => I.town.market.run?.goods.length) === 4, 'open');
});

/** Answer the customer who stands there: how = right | wrong | none | dear | cheap. What they said, and what came of it. */
async function serve(how) {
  for (let i = 0; i < 40 && !(await line()); i++) await sim(page, 0.25);
  const ask = await line();
  const c = await island(page, (I) => { const R = I.town.market.run, { who, trav, want, purse } = R.c; return { who, trav, want, purse, goods: R.goods }; });
  const fit = await page.evaluate(async (c) => { const K = await import('/src/island/market.js'); return c.goods.map((id) => K.suits(c, id)); }, c);
  const pick = how === 'none' || !fit.includes(true) ? c.goods.length : how === 'wrong' ? fit.indexOf(false) : fit.indexOf(true);
  const k = how === 'dear' ? Math.min(2, c.purse + 1) : how === 'cheap' ? 0 : c.purse;
  const before = await island(page, (I, S) => S.coins);
  const pts = c.who ? await island(page, (I, S, G, id) => S.npcs[id]?.pts || 0, c.who) : 0;
  const said = await listen(page, [pick, k]);
  const r = await island(page, (I, S, G, id) => ({ coins: S.coins, pts: id ? S.npcs[id]?.pts || 0 : 0 }), c.who);
  return { c, ask, said, got: r.coins - before, pts: r.pts - pts, any: fit.includes(true) };
}

await test('the customers: the right thing at a price they can pay is a sale; wrong, too dear, or not there is none', async () => {
  const a = await serve('wrong');
  assert(a.ask.n === 5 && a.got === 0 && a.said.some((k) => /market\.r\.wrong/.test(k)), JSON.stringify(a));
  const b = await serve('right');
  assert(b.got > 0 && b.said.some((k) => /market\.r\.(sold|kind)/.test(k)) && (!b.c.who || b.pts >= 4), JSON.stringify(b));
  const c = await serve('right');
  assert(!c.any && c.got === 0 && c.said.some((k) => /market\.r\.honest/.test(k)), `the third wants something you do not have: ${JSON.stringify(c)}`);
  const end = await (async () => { for (let i = 0; i < 40 && !(await line()); i++) await sim(page, 0.25); const l = await line(); await shot(page, 'market-end'); await listen(page); return l; })();
  assert(end.key === 'market.end', JSON.stringify(end));
  const m = await M();
  assert(m.happy === 1 && m.best === b.got, JSON.stringify(m));
  assert(await island(page, (I) => I.mode === 'walk' && !I.npcs.some((n) => n.away && !n.gone)), 'everybody is back in their own place');
  await stand();
  assert(/next market is on Wednesday/.test(await useText(page)), await useText(page)); // (that Sunday is a festival)
});

await test('the more happy customers, the more come; a thin purse and a low price is remembered; too dear and they go', async () => {
  const seen = { kind: 0, dear: 0, like: 0 };
  for (let w = 0; w < 3; w++) {
    await setTime(page, at(2027, 4, 28, 11) + w * 14 * 864e5);
    await sim(page, 3);
    await clearToday(page);
    await island(page, (I, S) => { S.town.broken = []; S.town.market.happy = 30; S.town.market.day = null; S.inv = S.inv.filter((i) => i.id === 'zipzap'); I.giveItems([['carrot', 30], ['sardine', 30], ['strawberry', 30], ['starfruit', 30]], true); });
    if (!(await island(page, (I) => I.town.market.openNow))) continue;
    await island(page, (I) => I.town.market.start(['carrot', 'sardine', 'strawberry', 'starfruit']));
    assert(await island(page, (I) => I.town.market.run.n) === 7, 'seven at most');
    for (let i = 0; i < 7; i++) {
      const dear = i === 1, r = await serve(dear ? 'dear' : 'cheap');
      if (i === 2 && w === 0) await shot(page, 'market-customer');
      if (r.c.want === 'like') seen.like++;
      if (!r.any) continue;
      if (dear && r.c.purse < 2) { seen.dear++; assert(r.got === 0 && r.said.some((k) => /r\.dear/.test(k)), JSON.stringify(r)); }
      if (!dear && r.c.purse === 0) { seen.kind++; assert(r.said.some((k) => /r\.kind/.test(k)) && (!r.c.who || r.pts >= 6), JSON.stringify(r)); }
    }
    await listen(page);
    for (let i = 0; i < 20 && !(await line()); i++) await sim(page, 0.25);
    await listen(page);
  }
  console.log(`   ${JSON.stringify(seen)}`);
  assert(seen.kind > 0 && seen.dear > 0, JSON.stringify(seen));
});

await test('everything they say, in Norwegian too, has its words', async () => {
  const bad = await page.evaluate(async () => {
    const i = await import('/src/core/i18n.js'), K = await import('/src/island/market.js'), was = i.getLang(), out = [];
    for (const lang of ['en', 'no']) { i.setLang(lang); for (const w of Object.keys(K.WANTS)) for (const v of [1, 2]) { const k = `market.want.${w}.${v}`; if (i.t(k) === k) out.push(k); } }
    i.setLang(was); return out;
  });
  assert(!bad.length, bad.join());
  assert(!page.errors.length, page.errors.join('\n'));
});

await close(page);
done();
