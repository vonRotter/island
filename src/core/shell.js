import * as THREE from 'three';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '../style.css';

import { Input, buttonLabel, setPadLayout } from './input.js';
import { Roster } from './roster.js';
import { AudioEngine } from './audio.js';
import { UI, esc } from './ui.js';
import { t, tFor, setLang, getLang, setButtonSource, stringKeys } from './i18n.js';
import { setVoice, voiceOn, hasVoice, say, setBabble, babbleMode, setVoiceAudio, voiceLog } from './voice.js';
import * as assist from './assist.js';
import { settingsFor, deviceSettings, screenSettings, assistVersion, TEXT_SIZES, setCalm } from './assist.js';
import { AssistMenu, OfferCard, schemeKeys } from './assistmenu.js';
import { refreshOutlines } from './outline.js';
import { TutorialCard, wantsTutorial } from './tutorial.js';
import { Gfx } from './gfx.js';
import * as passport from './passport.js';
import { tickPlayTime, flushPlayTime } from './passport.js';
import { getProfile, setProfileVoice, saveKey } from './profiles.js';
import { couch, couchUrl, homeUrl, hereUrl, gameUrl, setSessionLang, couchProgress } from './couch.js';
import { OUTSIDE } from './guestlink.js';
import { movedProgress, oldKey } from './moved.js';
import { SoloIslandScene } from '../island/island.js';
import { ArcadeScene } from '../arcade/scene.js';
import { ARCADE_KEYS } from '../arcade/defs.js';

// What stands round the island: drawing, input, sound, the pause menu, "Help me play", saving, and the ways to the other
// games. The scenes are the island (scenes/solo/island.js) and the Game Hall's nine games (scenes/arcade).

const SETTINGS_KEY = 'couch-games.device'; // this device's choices, the same in every game: { lang, muted }
// (chars is a setting that switches in place)
const PAUSE_ITEMS = ['resume', 'retry', 'assist', 'end', 'chars'];
const FREEZE_ITEMS = ['resume', 'assist', 'chars']; // a pause in a scene with its own menu (the island, the dive)

function readDevice() {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch { return {}; }
}

export class Game {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.localClippingEnabled = true;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    document.getElementById('app').appendChild(this.renderer.domElement);
    this.gfx = new Gfx(this); // the graphics looks: the island draws through this.gfx.render()

    this.device = readDevice();
    this.solo = null; // { profile }: whose island it is
    setLang(couch?.lang || this.device.lang || (navigator.language?.match(/^(no|nb|nn)/) ? 'no' : 'en'));

    this.input = new Input();
    this.roster = new Roster();
    setButtonSource((b, only) => {
      const devs = (only ? [this.input.get(only)] : this.roster.players.map((p) => this.input.get(p.deviceId))).filter(Boolean);
      return [...new Set(devs.map((d) => buttonLabel(d, b)))];
    });

    this.audio = new AudioEngine();
    this.audio.muted = this.device.muted === true;
    setVoiceAudio(this.audio);
    this.ui = new UI(document.getElementById('ui'));
    this.lastActivity = performance.now();
    this.input.onActivity = () => { this.audio.ensure(); this.lastActivity = performance.now(); };

    this.passport = passport; // (tests)
    this.assist = assist;
    this.voiceLog = voiceLog;
    this.stringKeys = stringKeys;
    this.current = null;
    this.switching = false;
    this.last = performance.now();

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pagehide', () => flushPlayTime());
    document.addEventListener('visibilitychange', () => { if (document.hidden) flushPlayTime(); });
    // the browser's Back button can bring this page back just as it was left, behind the wipe: start it afresh
    window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

    // whose island? The child Couch sent, or who played last; without either there is no island: Couch asks who plays
    const prof = couch && (getProfile(couch.profile) || { id: couch.profile, name: couch.name, colorIndex: 0, hat: 1, voice: false, babble: false });
    if (!prof) { location.replace(couchUrl()); return; }
    this.playAs(prof, { from: couch.from, play: couch.play });
    this.ui.open();
    this.loop();
  }

  /** Play as a child: their island, or (play) one of the Game Hall's games. from: where to come ashore ('ferry'). */
  playAs(profile, { from = null, play = null } = {}) {
    this.current?.dispose(); // (it saves: into the save it was opened with)
    this.current = null;
    this.solo = { profile };
    this.visit = ARCADE_KEYS.includes(play) ? play : null;
    this.anyDevice = !!this.visit;
    this.roster.useSave(saveKey(profile.id));
    this.roster.lend({ ...couchProgress(profile.id), ...movedProgress(profile.id) });
    const device = this.roster.players[0]?.deviceId || 'kb0';
    this.roster.players = [];
    this.roster.join(this.input.get(device), profile);
    setVoice(profile.voice === true);
    setBabble(profile.babble === true);
    this.setScene(() => (this.visit ? new ArcadeScene(this, { key: this.visit }) : new SoloIslandScene(this, { fromGame: from })));
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.gfx.resize(w, h);
    this.current?.resize(w, h);
  }

  setScene(make) {
    flushPlayTime();
    if (this.current) this.current.dispose();
    this.ui.clear();
    this.tutorialCard = null; // (a card for the old scene went with it)
    this.input.clearLatches();
    this.sceneAt = performance.now();
    this.current = make();
    this.current.resize(window.innerWidth, window.innerHeight);
    this.applyScreenSettings();
  }

  /** Switch scenes behind the circle wipe. */
  transition(make) {
    if (this.switching) return;
    this.switching = true;
    this.audio.play('whoosh');
    this.ui.wipe(() => this.setScene(make)).then(() => { this.switching = false; });
  }

  // ---------- to other games, and home ----------

  /** A Game Hall game is over: back to its cabinet, or to the television it was started from. */
  goHub(fromGame = null) {
    if (this.visit) { this.goHome(); return; }
    this.transition(() => new SoloIslandScene(this, { fromGame }));
  }

  /** Leave the page, behind the wipe. */
  leaveTo(url) {
    if (this.switching) return;
    this.switching = true;
    this.roster.save();
    flushPlayTime();
    this.audio.play('whoosh');
    this.ui.wipe(() => { location.href = url; });
  }

  /** Home to the living room; to who plays; to play together (the ferry). */
  goHome() { this.leaveTo(homeUrl()); }
  changePlayer() { this.leaveTo(couchUrl()); }
  goTogether() { this.leaveTo(couchUrl({ together: this.solo.profile.id })); }

  /** Start a game: one of the Game Hall's here, the others where they live, in Couch. */
  startGame(key, opts = {}) {
    if (ARCADE_KEYS.includes(key)) { this.transition(() => new ArcadeScene(this, { ...opts, key })); return; }
    const p = this.solo.profile;
    this.leaveTo(couchUrl({ play: key, opts: JSON.stringify(opts), profile: p.id, return: hereUrl(p, getLang()) }));
  }

  /** A game with an address of its own; another maker's opens inside Couch's page for those, and is told nothing. */
  launchGuest(name) {
    passport.report(this, 'launch', { key: oldKey(name) }, { quiet: true }); // (the launch is all the passport sees)
    const p = this.solo.profile, lang = getLang();
    this.leaveTo(OUTSIDE[name] ? `${couchUrl()}visit.html?${new URLSearchParams({ game: name, lang, return: hereUrl(p, lang) })}` : gameUrl(name, p, lang));
  }

  /** Straight to one game (from the television): whichever controller is pressed first plays it. */
  takeOver() {
    const p = this.roster.players[0];
    const d = [...this.input.devices.values()].find((d) => d.aPressed || d.bPressed || d.cPressed || d.stepX || d.stepY);
    if (!p || !d) return;
    p.deviceId = d.id;
    this.anyDevice = false;
  }

  // ---------- "Help me play" (assist.js) ----------

  /** Give the player's device their settings: remapped buttons, hold to toggle, and the scene's hold buttons. */
  applyDeviceSettings(force = false) {
    const sig = `${assistVersion()}|${this.roster.players.map((p) => `${p.deviceId}:${p.profileId || ''}`).join(',')}`;
    if (force || sig !== this.deviceSig) {
      this.deviceSig = sig;
      const extra = new Set();
      for (const d of this.input.devices.values()) {
        const p = this.roster.players.find((q) => q.deviceId === d.id);
        const s = p ? settingsFor(p) : this.solo ? settingsFor({ profileId: this.solo.profile.id }) : deviceSettings();
        d.toggle = !!s.toggle;
        if (!p) { d.latch = {}; d.tapLatch = {}; }
        if (d.type === 'keyboard') {
          const k = schemeKeys(s, d.scheme);
          d.keys = ['a', 'b', 'c'].every((b) => k[b][0] === d.scheme[b][0]) ? null : k;
          if (d.keys) for (const b of ['a', 'b', 'c']) extra.add(d.keys[b][0]);
        } else d.padMap = s.pad || null;
      }
      this.input.extraCodes = extra;
      this.applyScreenSettings();
    }
    for (const d of this.input.devices.values()) { d.holdKeys = this.current?.holdButtons || []; d.tapHoldKeys = this.current?.tapHoldButtons || []; }
  }

  /** Hold to toggle: a small chip per held button, so a latched hold is never a surprise. */
  updateHoldChips() {
    if (!this.holdEl) {
      this.holdEl = document.createElement('div');
      this.holdEl.className = 'ui-holds';
      this.ui.root.appendChild(this.holdEl);
    }
    let html = '';
    if (!this.pause && (this.current?.holdButtons || this.current?.tapHoldButtons)) {
      const fresh = this.current.tapHoldHint !== false && performance.now() - (this.sceneAt || 0) < 9000;
      for (const p of this.roster.players) {
        const d = this.input.get(p.deviceId);
        if (!d?.toggle) continue;
        const chip = (key, k) => `<div class="hold-chip" style="--c:${p.css}">${esc(tFor(p, key, { name: p.name, b: `[${k.toUpperCase()}]` }))}</div>`;
        for (const k of d.holdKeys) if (d.latch[k]) html += chip('assist.held', k);
        for (const k of d.tapHoldKeys) if (d.tapLatch[k]) html += chip('assist.held', k); else if (fresh) html += chip('assist.tapHold', k);
      }
    }
    if (html !== this.holdHtml) { this.holdHtml = html; this.holdEl.innerHTML = html; }
  }

  /** Text size, outlines, and less flashing for the whole screen. */
  applyScreenSettings() {
    const s = screenSettings(this);
    const root = document.documentElement;
    root.style.setProperty('--ts', String(TEXT_SIZES[s.text] || 1));
    root.classList.toggle('a11y-text', s.text > 0);
    root.classList.toggle('a11y-contrast', !!s.contrast);
    root.classList.toggle('a11y-calm', !!s.calm);
    setCalm(s.calm);
    this.ui.textScale = TEXT_SIZES[s.text] || 1;
    if (this.contrastOn !== !!s.contrast || this.outlinedScene !== this.current) {
      this.contrastOn = !!s.contrast;
      this.outlinedScene = this.current;
      refreshOutlines(this.current?.scene, this.contrastOn);
      this.current?.onContrast?.(this.contrastOn);
    }
  }

  openAssist(onClose = null) {
    if (this.assistMenu) return;
    const p = this.solo.profile;
    this.audio.play('select');
    this.assistMenu = new AssistMenu(this, {
      targets: [{ id: p.id, name: p.name }],
      onClose: () => { this.assistMenu = null; this.applyDeviceSettings(true); onClose?.(); },
    });
  }

  /** The graphics stepped down by themselves (gfx.js: the first seconds ran slowly): say so. */
  onGfxStepDown() { this.ui.toast(t('gfx.stepped'), 6000); }

  /** A help offer was taken (assistmenu.js): the parents' page in Couch lists them. */
  passportAssist(profileId, kind) { passport.logAssist(profileId, kind, this.playKey); }

  /** The game noticed repeated tries (assist.js struggle()): offer the matching help, unless a menu is up. */
  offerAssist({ kind, player, skip = null }) {
    if (this.offer || this.assistMenu || this.pause || this.switching) return false;
    this.offer = new OfferCard(this, { kind, player, skip, onClose: () => { this.offer = null; } });
    return true;
  }

  /**
   * The first card of a tutorial (tutorial.js): "Show me how" or "I know how to play", the first time. Resolves
   * 'show', 'skip' (remembered) or 'seen' (not needed here). The game waits behind the card.
   */
  askTutorial({ id, title, players = this.roster.players }) {
    if (!wantsTutorial(this, players, id)) return Promise.resolve('seen');
    if (this.tutShow?.has(id)) return Promise.resolve('show');
    return new Promise((resolve) => {
      const card = new TutorialCard(this, {
        id, title, players,
        onAnswer: (k) => {
          if (this.tutorialCard === card) this.tutorialCard = null;
          if (k === 'show') (this.tutShow ||= new Set()).add(id);
          resolve(k);
        },
      });
      this.tutorialCard = card;
    });
  }

  // ---------- this device's choices ----------

  setDevice(patch) {
    Object.assign(this.device, patch);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.device)); } catch { /* storage unavailable */ }
  }

  toggleSound() {
    this.setDevice({ muted: this.audio.toggleMute() });
    this.ui.toast(t(this.audio.muted ? 'sound.off' : 'sound.on'));
  }

  toggleLanguage() {
    setLang(getLang() === 'en' ? 'no' : 'en');
    this.setDevice({ lang: getLang() });
    setSessionLang(getLang());
    this.ui.toast(t('lang.switched'));
    this.current?.onLanguage?.();
  }

  setReading(voice, babble) {
    setVoice(voice);
    setBabble(babble);
    Object.assign(this.solo.profile, { voice, babble });
    setProfileVoice(this.solo.profile.id, voice, babble);
  }

  /** Read aloud, on or off. */
  toggleVoice() {
    const on = !voiceOn();
    this.setReading(on, babbleMode());
    this.ui.toast(on && !hasVoice() ? `${t('voice.on')} · ${t('voice.none')}` : t(on ? 'voice.on' : 'voice.off'), on && !hasVoice() ? 4500 : undefined);
    if (on) say(t('voice.on'), 'narrator');
  }

  /** Characters babble (syllables), or speak with their voices; the narrator always reads. */
  toggleBabble() {
    const on = !babbleMode(), name = t(on ? 'voice.babbleOn' : 'voice.babbleOff');
    this.setReading(voiceOn(), on);
    this.audio.play('select');
    this.ui.toast(voiceOn() ? name : `${name} · ${t('voice.babbleNeedsVoice')}`, 2600);
    if (voiceOn()) say([[name, 'narrator'], [t('voice.sample'), 'isl.pip']]); // (what changed, then how it sounds now)
  }

  // ---------- the pause menu ----------

  openPause() {
    this.pause = { index: 0, el: null };
    this.audio.play('select');
    this.renderPause();
  }

  /** The pause menu's items now ("Skip the tutorial" only while one runs). */
  pauseItems() {
    if (this.current?.ownMenu) return FREEZE_ITEMS; // the island's or the dive's activities: no retry or end here
    if (!this.current?.tutorialActive?.()) return PAUSE_ITEMS;
    const items = [...PAUSE_ITEMS];
    items.splice(items.indexOf('end'), 0, 'skiptut');
    return items;
  }

  renderPause() {
    const items = this.pauseItems();
    const label = (k) => (k === 'chars' ? `${t('pause.chars')}: ${t(babbleMode() ? 'pause.charsBabble' : 'pause.charsVoices')}` : k === 'assist' ? t('assist.title') : t(`pause.${k}`));
    const html = `<div class="results-title">${t('pause.title')}</div>
      <div class="pause-list">${items.map((k, i) => `<div class="pause-item ${i === this.pause.index ? 'on' : ''}">${label(k)}</div>`).join('')}</div>
      <div class="results-footer">${t('pause.hint')}</div>`;
    if (!this.pause.el) {
      this.pause.el = this.ui.panel(html, 'panel pause');
      // another card already up (a game's result card, a level card) would stand beside the pause menu with buttons
      // of its own: hidden while paused, back as it was after (play-test: Echo Bells' "Play again" over "Resume")
      this.pause.hid = [...this.ui.center.children].filter((e) => e !== this.pause.el && e.style.display !== 'none').map((e) => [e, e.style.display]);
      for (const [e] of this.pause.hid) e.style.display = 'none';
      this.ui.root.classList.add('is-paused'); // (a tutorial's step box hides too: style.css)
    } else this.pause.el.innerHTML = html;
  }

  closePause() {
    this.pause?.el?.remove();
    for (const [e, d] of this.pause?.hid || []) e.style.display = d;
    this.ui.root.classList.remove('is-paused');
    this.pause = null;
  }

  updatePause() {
    const P = this.pause;
    const items = this.pauseItems();
    for (const p of this.roster.players) {
      const d = this.input.get(p.deviceId);
      if (!d) continue;
      const dir = -d.stepY;
      const n = items.length;
      if (dir) {
        P.index = (P.index + dir + n) % n;
        this.audio.play('select');
        this.renderPause();
      }
      // a gamepad's B goes back (resumes); it never picks (keyboards pick with Space or E, Esc resumes)
      if (d.backPressed) { this.closePause(); this.audio.play('select'); return; }
      const k = items[P.index];
      // the last item is a setting: pick or left/right switches it, the menu stays open
      if (k === 'chars' && (d.okPressed || d.stepX)) { this.toggleBabble(); this.renderPause(); continue; }
      // Help me play: its page, then back to this menu
      if (k === 'assist' && d.okPressed) {
        this.closePause();
        this.openAssist(() => { this.openPause(); this.pause.index = this.pauseItems().indexOf('assist'); this.renderPause(); });
        return;
      }
      if (k === 'skiptut' && d.okPressed) {
        this.closePause();
        this.current.skipTutorial?.();
        this.ui.toast(t('tut.skipped'), 2600);
        return;
      }
      if (d.okPressed) {
        const choice = ['resume', 'retry', 'end'].indexOf(k);
        this.closePause();
        if (choice === 1) {
          const opts = { ...this.current.retryOptions(), retry: true }; // (a quick intro)
          this.transition(() => new ArcadeScene(this, opts));
        } else if (choice === 2) {
          this.goHub(this.current.key);
        }
        return;
      }
    }
  }

  // ---------- every frame ----------

  loop() {
    requestAnimationFrame(() => this.loop());
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 1 / 30);
    this.last = now;
    this.tick(dt);
    this.ui.fitPanels();
    if (!this.current) return;
    if (this.current.render) this.current.render(this.renderer);
    else this.renderer.render(this.current.scene, this.current.camera);
  }

  /** What is played now, for the play-time log. */
  get playKey() { return this.current?.key || (this.current ? 'island' : null); }

  tick(dt) {
    tickPlayTime(this, dt, { key: this.playKey, idle: (performance.now() - this.lastActivity) / 1000 }); // (real seconds, not while idle)
    setPadLayout(this.current?.padLayout || 'default');
    this.applyDeviceSettings();
    this.input.update();
    if (this.anyDevice) this.takeOver();
    this.updateHoldChips();
    if (this.contrastOn && (this.outlineT = (this.outlineT || 0) + dt) > 0.5) { this.outlineT = 0; refreshOutlines(this.current?.scene, true); }
    this.step(dt);
    this.input.endFrame();
  }

  /** What is in front gets the time: help, a tutorial's first card, the pause menu, then the scene. */
  step(dt) {
    const cur = this.current, keys = this.input.pressed;
    const front = this.assistMenu || this.offer || (!this.switching && this.tutorialCard);
    if (front) { front.update(dt); return; }
    if (this.input.mutePressed && !cur?.mapKey) this.toggleSound(); // (out on the island M is the map: its menu has Sound)
    if (keys.has('KeyN')) this.toggleLanguage();
    if (keys.has('KeyV')) this.toggleVoice();
    if (keys.has('KeyB')) this.toggleBabble();
    // Start (Esc) pauses, any time: a scene with its own menu (the island, the dive) says when it wants this pause
    // instead (freezePause(): a timed activity, a puzzle, a hop trail). A pad's View is the map there, never the pause.
    const viewMap = this.input.menuByView && !!cur?.mapKey;
    if (this.input.menuPressed && !viewMap && !this.switching && cur && (this.pause || !cur.ownMenu || cur.freezePause?.())) {
      if (this.pause) this.closePause(); else this.openPause();
      return;
    }
    if (this.pause) { this.updatePause(); return; }
    if (!cur) return;
    const gdt = dt * (cur.speedable ? screenSettings(this).speed : 1); // game speed ("Help me play")
    cur.baseUpdate(gdt);
    if (!this.switching) cur.update(gdt);
    else cur.idle?.(gdt);
  }

  /** Test hook: advance the game by fixed steps without rendering. */
  simulate(seconds, dt = 1 / 60) {
    for (let s = 0; s < seconds; s += dt) this.tick(dt);
  }
}
