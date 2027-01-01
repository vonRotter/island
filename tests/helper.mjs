// Shared helper for the tests: headless Chromium against the dev server (tests/run.mjs starts one; or GAME_URL=http://...).
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }

export const BASE = process.env.GAME_URL || 'http://localhost:5173/';
export const SHOTS = process.env.SHOTS_DIR || '';
export const DAY = 24 * 3600 * 1000;

/** A local date (y, m 1-12, d, hour) in ms. */
export const at = (y, m, d, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();

/** Open the site in a fresh browser page. Console errors are collected in page.errors. */
export async function open({ width = 1280, height = 720, query = '' } = {}) {
  const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width, height } });
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push(String(e && e.stack || e)));
  // The look is pinned by the address: the owner's default look (core/gfx.js DEFAULT_LOOK: glow, living world, softer
  // light), so every test sees what a child sees, and the automatic step-down (which depends on how fast this machine
  // draws) never changes a test halfway. GFX=none runs a test with simple graphics; a test's own ?gfx= wins.
  const look = process.env.GFX ?? 'glow,life,light';
  if (look && !/[?&]gfx=/.test(query)) query += (query.includes('?') ? '&' : '?') + 'gfx=' + look;
  await page.addInitScript(() => {
    /** A new Couch profile on this device. */
    window.newProfile = (name, colorIndex = 1) => {
      const KEY = 'couch-party.profiles', list = JSON.parse(localStorage.getItem(KEY) || '[]');
      const prof = { id: `${name.toLowerCase().replace(/[^a-zæøå0-9]+/g, '') || 'p'}-${Date.now().toString(36)}`, name, colorIndex, hat: 1, voice: true, babble: false };
      localStorage.setItem(KEY, JSON.stringify([...list, prof]));
      return prof;
    };
  });
  // (opened from Couch by a child who is not on this device's list: startIsland makes the one who plays)
  if (!/[?&]profile=/.test(query)) query += `${query.includes('?') ? '&' : '?'}profile=nobody&name=Nobody&lang=en`;
  await page.goto(BASE + query);
  await page.waitForFunction(() => !!window.game && !!window.game.current, null, { timeout: 30000 });
  page.browser = browser;
  return page;
}

export async function close(page) { await page.browser.close(); }

/** Move the island clock to a local date-time (ms). */
export async function setTime(page, ms) {
  await page.evaluate((ms) => { window.__islandTimeOffset = ms - Date.now(); }, ms);
}

/**
 * Start the solo island with a new profile at a date (ms). opts.intro: skip the welcome (default true).
 * opts.save: a function (as a string) run as (S) => {...} on the island save before the island opens.
 * opts.raw: an island save object to start from (one with fields missing, say). Without a town of its own it gets one as
 * opts.town says; with `town: null` in it, it is an island from before the town.
 * opts.town: how far the little town has come (src/island/residents.js): 'settled' (default: you are a neighbour, all four
 * newcomers live here, and nothing breaks), 'open' (just after the welcome dinner: nobody has come yet) or 'home'
 * (you have only just got the cottage). With intro: false you stand on the ferry.
 */
export async function startIsland(page, { time, name = 'Tess', intro = true, save = null, raw = null, settle = 2, town = 'settled' } = {}) {
  if (time) await setTime(page, time);
  await page.evaluate(async ({ name, intro, save, raw, town }) => {
    const P = await import('/src/core/profiles.js');
    const prof = window.newProfile(name);
    // prepare the save before the island scene loads it
    const key = P.saveKey(prof.id);
    const progress = {};
    const { freshIsland } = await import('/src/island/save.js');
    if (raw?.town === null) progress.island = raw;
    else if (raw || intro || save) {
      const S = raw ? { ...raw, town: raw.town || freshIsland().town } : freshIsland();
      if (intro && !raw) { S.intro = true; S.tut = 8; S.inv = [{ id: 'zipzap', n: 1, slot: 0 }]; }
      if (intro && !raw?.town) {
        const { settleTown, GOALS } = await import('/src/island/residents.js');
        const { dayIndex } = await import('/src/island/calendar.js');
        const T = S.town;
        T.arrived = true;
        if (town === 'settled') { settleTown(S); T.openDay = dayIndex() + 10000; } // (nothing breaks before two days after that: upkeep.js)
        if (town === 'open') { T.phase = 1; T.openDay = dayIndex(); T.last = T.openDay - 1; for (const g of GOALS) T.goals[g] = true; }
      }
      if (save) (0, eval)(`(${save})`)(S);
      progress.island = S;
    }
    localStorage.setItem(key, JSON.stringify({ v: 1, progress }));
    window.__testProfile = prof;
    window.game.audio.ensure();
    window.game.playAs(prof);
  }, { name, intro, save: save ? String(save) : null, raw, town });
  await page.waitForFunction(() => window.game.current?.constructor?.name === 'SoloIslandScene' && !window.game.switching && window.game.current.player, null, { timeout: 30000 });
  if (settle) await sim(page, settle);
}

/** Run the game for s seconds of game time (no rendering), dt per step. */
export async function sim(page, s, dt = 1 / 30) {
  await page.evaluate(([s, dt]) => window.game.simulate(s, dt), [s, dt]);
}

/** Evaluate a function body with I = the island scene, S = its save, G = window.game. */
export async function island(page, fn, arg) {
  return page.evaluate(([src, arg]) => {
    const I = window.game.current, S = I.save, G = window.game;
    return (0, eval)(`(${src})`)(I, S, G, arg);
  }, [String(fn), arg]);
}

/** Close whatever panel or dialog is up (the Today board, a letter, a line). */
export async function dismiss(page, n = 6) {
  for (let i = 0; i < n; i++) {
    const mode = await island(page, (I) => I.mode);
    if (mode === 'walk') return;
    await press(page, 'KeyE');
    await sim(page, 0.4);
  }
}

/** A new day's Today board opens a moment after you walk about: let it come, and close it, so it is not in the way later. */
export async function clearToday(page) {
  await dismiss(page);
  for (let i = 0; i < 12 && await island(page, (I) => I.mode === 'walk' && !!I.todayBoard?.pending); i++) await sim(page, 0.25);
  await dismiss(page);
}

/** Press a key for one frame. */
export async function press(page, code) {
  await page.evaluate((code) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
  }, code);
  await sim(page, 1 / 30);
  await page.evaluate((code) => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true }));
  }, code);
  await sim(page, 1 / 30);
}

export async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

// ---------- a tiny test runner ----------
const results = [];
export async function test(name, fn) {
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true }); console.log(`PASS ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`); }
  catch (e) { results.push({ name, ok: false, err: e }); console.log(`FAIL ${name}: ${e && e.stack || e}`); }
}
export function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
export function done() {
  const bad = results.filter((r) => !r.ok);
  console.log(`\n${results.length - bad.length}/${results.length} passed`);
  process.exit(bad.length ? 1 : 0);
}
