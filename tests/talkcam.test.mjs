// Close by while somebody talks with you (talkcam.js), and the quiet square before the welcome dinner (quiet.js).
import { open, close, startIsland, island, sim, at, test, assert, done, press, clearToday } from './helper.mjs';
import { toWalk, listen } from './isl.mjs';

const page = await open(), T = at(2027, 4, 14, 11);
await startIsland(page, { time: T });
await clearToday(page); await toWalk(page);

/** Where a villager and the player are in the picture (-1..1), and how tall the villager is in it. */
const seen = (id) => island(page, (I, S, G, id) => {
  const n = I.npc(id), P = I.player, at = (x, y, z) => { const v = I.camera.position.clone().set(x, y, z).project(I.camera); return [v.x, v.y]; };
  I.camera.updateMatrixWorld();
  const y = n.model.group.position.y, a = at(n.x, y, n.z), b = at(n.x, y + 1.5, n.z), p = at(P.x, P.y + 0.7, P.z);
  return { n: at(n.x, y + 0.7, n.z), p, tall: b[1] - a[1], k: I.talkCam.k };
}, id);
const talk = (id, a) => island(page, (I, S, G, [id, a]) => {
  const n = I.npc(id), P = I.player; n.sleep = n.inside = false; n.doorAnim = null; n.route = [];
  n.x = 12; n.z = 3.6; P.x = n.x - Math.cos(a) * 1.3; P.z = n.z + Math.sin(a) * 1.3; I.groundCheck(P, I.walkState); I.talkTo(n);
}, [id, a]);

await test('a talk brings the camera close: both are in the picture, over the speech box, and apart from each other, from every side', async () => {
  for (const a of [0, 1.57, 3.14, -1.57, 0.8]) {
    await talk('hoot', a); await sim(page, 1);
    const r = await seen('hoot');
    assert(r.k === 1 && r.tall > 0.35, `close: ${JSON.stringify(r)}`);
    for (const v of [r.n, r.p]) assert(Math.abs(v[0]) < 0.6 && v[1] > -0.35 && v[1] < 0.6, `in the picture (${a}): ${JSON.stringify(r)}`);
    assert(Math.abs(r.n[0] - r.p[0]) > 0.09, `apart (${a}): ${JSON.stringify(r)}`);
    await listen(page); await toWalk(page); await sim(page, 0.2);
  }
});

await test('...they look at the camera too, and when it is over the usual view is back', async () => {
  await talk('hoot', 0); await sim(page, 1);
  const f = await island(page, (I) => { const n = I.npc('hoot'), g = n.model.group, v = g.position.clone().set(0, 0, 1).applyQuaternion(g.quaternion); const w = I.camera.position.clone().sub(g.position).setY(0).normalize(); return v.setY(0).normalize().dot(w); });
  assert(f > 0.4, `half turned towards the camera: ${f}`);
  await listen(page); await toWalk(page); await sim(page, 1);
  const r = await island(page, (I) => [I.talkCam.k, I.camera.position.y - I.player.y]);
  assert(r[0] === 0 && r[1] > 12, r.join());
});

await test('a sign, a letter, or a thought leaves the view alone; so does somebody who is far off', async () => {
  for (const L of [{ key: 'place.hill.sign' }, { who: 'shelby', key: 'isl.hazel.q1.wait' }]) {
    await island(page, (I, S, G, L) => I.say([L]), L); await sim(page, 1);
    assert(await island(page, (I) => I.mode === 'dialog' && I.talkCam.k) === 0, JSON.stringify(L));
    await press(page, 'KeyE'); await toWalk(page);
  }
});

await test('before the welcome dinner the square is worn and the fountain dry; the list has only what makes this your home', async () => {
  await startIsland(page, { time: T, town: 'home' }); await clearToday(page); await toWalk(page); await sim(page, 0.5);
  const look = () => island(page, (I) => [I.map.cheer.visible, I.map.worn.visible, I.map.fountain.userData.spout.scale.y > 0.1, I.allTasks().filter((s) => /🦀|🍂/u.test(s)).length].join());
  assert(await look() === 'false,true,false,0', await look());
  await startIsland(page, { time: T, town: 'open' }); await clearToday(page); await toWalk(page); await sim(page, 0.5);
  const r = await look();
  assert(r.startsWith('true,false,true,') && !r.endsWith(',0'), r);
});

await test('no console errors', async () => assert(!page.errors.length, page.errors.join('\n')));
await close(page);
done();
