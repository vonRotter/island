import * as THREE from 'three';
import { t, cap } from '../core/i18n.js';
import { say as speak } from '../core/voice.js';
import { now, count, take } from './save.js';
import { isGift } from './items.js';
import { NPCS, npcState, heartsOf, scheduleNow, taste, canTalkBonus, canGift, PTS_PER_HEART, MAX_HEARTS, TALK_PTS, GIFT_PTS } from './npcs.js';
import { askList } from './asks.js';
import { PARTY, itemName } from './common.js';

// The villagers on the island (part of SoloIslandScene): where they are through the day, dialogs, and friendship.

const NPC_SPEED = 2.6;

export class Talk {
  // ---------- NPC life ----------

  scheduleNpc(n, at) {
    if (n.talking || n.intro || n.busy || n.doorAnim) return;
    if (n.gone) return; // (does not live here yet: town.js)
    const s = this.town?.schedule(n.id, at) || this.village?.schedule(n.id, at) || this.town?.gathering(n.id, at) || scheduleNow(n.id, at, this.save); // (a drama's big moment, a building site)
    n.sleep = s.sleep;
    n.wantIn = s.inside; // at home (homes.js): updateNpcs walks them in through the door
    n.wantSpot = s.spot;
    let tx = s.spot.x, tz = s.spot.z;
    // between the islands (Shelby's weekend visits): hop over instead of walking on the sea
    if (Math.abs(tz - n.z) > 100) {
      n.x = tx; n.z = tz; n.route = []; n.wanderAt = null; n.spotName = s.name;
      if (s.inside) this.homes.putInside(n);
      else this.puffs.burst(new THREE.Vector3(n.x, 0.8, n.z), 0xffffff, { count: 10, speed: 3, size: 0.35 });
      return;
    }
    if (n.inside) return; // they come out in updateNpcs when their day starts
    // at bedtime: straight to the doorstep (also after a scene or a test moved them)
    if (s.inside && (s.name !== n.spotName || (!n.route.length && Math.hypot(tx - n.x, tz - n.z) > 0.35))) {
      n.spotName = s.name;
      n.route = n.def.wander || n.def.isle ? [{ x: tx, z: tz }] : this.map.route(n.x, n.z, tx, tz);
      return;
    }
    if (n.def.wander && !s.inside && !s.still) {
      n.wanderT -= 1;
      if (n.wanderT <= 0 || !n.wanderAt) {
        n.wanderT = 3 + Math.random() * 4;
        const a = Math.random() * Math.PI * 2;
        n.wanderAt = { x: tx + Math.cos(a) * n.def.wander, z: tz + Math.sin(a) * n.def.wander * 0.7 };
        if (!n.route.length) n.route = [n.wanderAt];
      }
      return;
    }
    if (s.name !== n.spotName) {
      n.spotName = s.name;
      n.route = this.map.route(n.x, n.z, tx, tz);
    }
  }

  updateNpcs(dt) {
    for (const n of this.npcs) {
      let moving = false;
      const free = !n.busy && !n.talking && !n.intro && !n.away;
      // homes: walk in at bedtime, come out when the day starts (homes.js)
      if (n.doorAnim) moving = this.homes.animate(n, dt) && n.doorAnim?.t > 0.35;
      else if (n.inside) { if (!n.wantIn && free) this.homes.comeOut(n); }
      else if (n.wantIn && free && !n.route.length) {
        const sp = n.wantSpot;
        if (sp && Math.hypot(sp.x - n.x, sp.z - n.z) < 0.4) this.homes.goIn(n);
      }
      if (n.doorAnim || n.inside) {
        // (positioned by the door animation, or out of sight indoors)
      } else if (n.route.length && !n.talking) {
        const w = n.route[0];
        const dx = w.x - n.x, dz = w.z - n.z, d = Math.hypot(dx, dz);
        if (d < 0.15) n.route.shift();
        else {
          const sp = Math.min(d, NPC_SPEED * (n.def.pace || 1) * dt);
          n.x += (dx / d) * sp;
          n.z += (dz / d) * sp;
          n.model.face(dx, dz);
          moving = true;
        }
      } else if (!n.talking && !moving && !(this.dlg && this.talkCam.who === n)) { // (in a conversation: talkcam.js)
        // idle: face the player when close, else look toward the camera
        const P = this.player;
        if (P && Math.hypot(P.x - n.x, P.z - n.z) < 5) n.model.face(P.x - n.x, P.z - n.z);
      }
      if (n.playMove) moving = true; // running in a game (tag: play.js)
      n.moving = moving;
      n.hop = Math.max(0, n.hop - dt * 2.5);
      n.y = (n.doorAnim?.y ?? n.yOverride ?? this.map.floorAt(n.x, n.z, this.save.unlocks.bridge)) + Math.sin(n.hop * Math.PI) * 0.8;
      n.model.group.position.set(n.x, n.y, n.z);
      n.model.group.visible = !n.away && !this.homes.hidden(n);
      n.model.update(dt, { moving: moving ? 0.5 : 0, grounded: true, vy: 0 });
      if (n.sleep && !moving) {
        if (n.model.eyes) n.model.eyes.scale.y = 0.12;
        n.model.pivot.scale.y *= 0.94;
      }
    }
  }

  // ---------- dialog ----------

  /** Show lines one by one: [{ who, key, vars, text, choices, onChoice(i), fx() }]. done() at the end. */
  say(lines, done) {
    this.dlg = { lines, i: 0, t: 0, done, choice: 0 };
    this.mode = 'dialog';
    this.showLine();
  }

  lineVoice(L) {
    if (L.who && NPCS[L.who]) return NPCS[L.who].voice;
    if (L.css) return { css: L.css }; // a guest (the merchant, the balloon visitor: surprise.js)
    return { css: '#8a5a32' };
  }

  showLine() {
    const d = this.dlg;
    const L = d.lines[d.i];
    const v = this.lineVoice(L);
    const text = L.text ?? t(L.key, { name: this.playerName, ...L.vars });
    d.t = 0;
    d.choice = 0;
    const st = L.who && NPCS[L.who] ? npcState(this.save, L.who) : null;
    this.renderLine(L, text, v, st);
    // villagers in their voice type (src/core/voices.js 'isl.<id>'), half asleep at the door; other lines: the narrator
    speak(text, L.speaker || (L.who && NPCS[L.who] && L.key !== 'isl.sleep' ? { speaker: `isl.${L.who}`, mood: L.key?.startsWith('isl.knock.') ? 'sleepy' : undefined } : 'narrator'));
    this.game.audio.play('select');
    L.fx?.();
  }

  renderLine(L, text, v, st) {
    this.hud.setDialog({ who: L.name ?? (L.who ? t(`isl.npc.${L.who}`) : ''), text, css: v.css, hearts: st && L.who !== 'mumble' ? heartsOf(st) : undefined, choices: L.choices?.map((k) => cap(k.text ?? t(k))), index: this.dlg.choice });
  }

  updateDialog(inp, dt) {
    const d = this.dlg;
    const L = d.lines[d.i];
    d.t += dt;
    if (L.choices) {
      const step = inp.stepX || -inp.stepY;
      if (step) {
        d.choice = (d.choice + step + L.choices.length) % L.choices.length;
        this.game.audio.play('select');
        this.renderLine(L, L.text ?? t(L.key, { name: this.playerName, ...L.vars }), this.lineVoice(L), L.who && NPCS[L.who] ? npcState(this.save, L.who) : null);
      }
    }
    // [C] on a question picks the last answer ("no") on a keyboard (Q). A gamepad's B never picks an
    // answer: on a question it does nothing, on a plain line it goes on like A and X.
    const pad = this.onPad;
    const back = !!L.choices && inp.cPressed && !pad;
    const next = inp.aPressed || inp.bPressed || back || (pad && !L.choices && inp.cPressed);
    if (d.t < 0.25 || !next) return;
    d.i++;
    if (L.choices) {
      const pick = back && !inp.aPressed && !inp.bPressed ? L.choices.length - 1 : d.choice;
      this.hud.setDialog(null);
      this.mode = 'walk';
      this.dlg = null;
      L.onChoice?.(pick);
      if (!this.dlg) d.done?.();
      return;
    }
    if (d.i < d.lines.length) { this.showLine(); return; }
    this.hud.setDialog(null);
    this.mode = 'walk';
    this.dlg = null;
    d.done?.();
  }

  get playerName() {
    return this.game.solo?.profile?.name || this.player?.p.name || '';
  }

  // ---------- friendship ----------

  addPts(id, n) {
    if (n <= 0) return;
    const st = npcState(this.save, id);
    const before = heartsOf(st);
    st.pts = Math.min(MAX_HEARTS * PTS_PER_HEART, st.pts + n);
    if (heartsOf(st) > before) {
      const npc = this.npc(id);
      this.game.ui.toast(t('isl.t.heart', { name: t(`isl.npc.${id}`) }), 2000);
      this.confetti.burst(new THREE.Vector3(npc.x, 2.2, npc.z), 0, { count: 24, speed: 4, up: 4, colors: [0xff5d73, 0xff9fd0, 0xffffff], life: 1.2, gravity: -5 });
      this.game.audio.play('rescue');
    }
    this.markDirty();
  }

  questReady(id, n) {
    const q = NPCS[id].quests[n];
    if (!q) return false;
    if (q.find) return count(this.save, q.find) > 0;
    return this.asks.need(id, n).every(([it, k]) => count(this.save, it) >= k);
  }

  /** A request's line (isl.<id>.q<n>.ask/wait/done): with a stand-in crop, the line's own "Sw" version naming it. */
  questLine(id, n, part, fx) {
    const k = `isl.${id}.q${n + 1}.${part}`;
    const sw = this.asks.swapped(id, n) || (part === 'ask' && JSON.stringify(this.asks.need(id, n)) !== JSON.stringify(NPCS[id].quests[n]?.need));
    return { who: id, key: sw && t(`${k}Sw`) !== `${k}Sw` ? `${k}Sw` : k, vars: { list: askList(this.asks.need(id, n)) }, fx };
  }

  /** Something new to say: an event, a quest to give or a quest to finish. */
  hasNews(id) {
    const S = this.save;
    const st = npcState(S, id);
    const def = NPCS[id];
    if (!st.met && S.intro) return true;
    if (this.odd?.hasNews(id)) return true; // a lesson or a happening of the odd-adventure round (odd.js)
    if (id === 'coach') return false;
    if (this.story?.hasNews(id)) return true;
    if (this.play?.hasNews(id)) return true; // today's little task
    if (this.village?.hasNews(id)) return true; // a drama's news (village.js)
    if (this.events?.hasNews(id)) return true; // Hoot's torn page (events.js)
    if (id === 'grumbleton' && S.intro && (!S.sea.rod || (S.sea.quest === 1 && S.sea.caught - (S.sea.questBase || 0) >= 3) || (count(S, 'seaChart') && !S.isle2?.chart) || this.tour?.newsToday(now()))) return true;
    const ev = def.events[st.ev];
    if (ev && heartsOf(st) >= ev.at) return true;
    // the request chain: only while it is their one ask (asks.js: no "!" for one that waits)
    const q = S.quests[id];
    if (q) return this.asks.mine(id, 'request') && this.questReady(id, q.n);
    return this.asks.requestDue(id) && this.asks.mine(id, 'request');
  }

  talkTo(n) {
    const S = this.save;
    const id = n.id, def = n.def, st = npcState(S, id), at = now();
    const P = this.player;
    n.model.face(P.x - n.x, P.z - n.z);
    P.ch.face(n.x - P.x, n.z - P.z);
    if (n.sleep) {
      this.say([{ who: id, key: 'isl.sleep', vars: { name: t(`isl.npc.${id}`) } }]);
      return;
    }
    // today's little task (asking, or the thing you bring back: play.js)
    if (this.play.talk(n)) return;
    n.talking = true;
    // the odd-adventure round first: a lesson (Coach's Sporty mode, Mumble's Sneaky mode), a clue, a rumour (odd.js)
    if (this.odd.talk(n, () => { n.talking = false; this.markDirty(); })) { st.met = true; return; }
    // Coach Bo: while he builds his obstacle course, his first chat of the day asks for wood (village.js)
    if (id === 'coach' && st.met && this.village.talk(n, () => { n.talking = false; this.markDirty(); })) return;
    if (id === 'coach') { this.coach.talk(n); return; } // Coach Bo: a cabinet to try (coach.js)
    // the lighthouse story first (milestone B4)
    if (this.story.talk(n, () => { n.talking = false; this.markDirty(); })) {
      st.met = true;
      if (canTalkBonus(st, at)) { st.talkAt = at; this.addPts(id, TALK_PTS); }
      return;
    }
    // a drama's news or a project's ask (village.js), once each
    if (st.met && (this.village.talk(n, () => { n.talking = false; this.markDirty(); }) || this.events.talk(n, () => { n.talking = false; this.markDirty(); }))) {
      if (canTalkBonus(st, at)) { st.talkAt = at; this.addPts(id, TALK_PTS); }
      return;
    }
    const L = (k, vars, fx) => ({ who: id, key: `isl.${id}.${k}`, vars, fx });
    const lines = [];
    let after = null;
    const bday = this.seasons.birthdayLine(n);
    const sea = (id === 'grumbleton' ? this.seaTalk(n, L) : null) || this.seasons.festTalk(n);
    if (sea && bday) sea.lines.unshift(bday);
    if (sea) {
      if (!st.met) { st.met = true; sea.lines.unshift(L('meet')); }
      if (canTalkBonus(st, at)) { st.talkAt = at; this.addPts(id, TALK_PTS); }
      // (on festival days too: today's little task at the end)
      if (!sea.lines.some((l) => l.choices)) { const ask = this.play.askLine(n); if (ask) sea.lines.push(ask); }
      const fest = !sea.lines.some((l) => l.choices) && this.festGame.askLine(n); // the festival's game (festgame.js)
      if (fest) sea.lines.push(fest);
      this.say(sea.lines, () => { sea.after?.(); this.markDirty(); this.afterTalk(n); });
      return;
    }
    if (!st.met) { st.met = true; lines.push(L('meet')); }
    if (bday) lines.push(bday);
    const seen = this.village.reactLine(n) || this.town.loom.notice(n); // something you did that they saw (once, by one villager)
    if (seen) lines.push(seen);
    else if (st.met && !bday && lines.length === 0) { const heard = this.smalltalk.hear(n); if (heard) lines.push(heard); } // what they heard about you, or remember
    const ev = def.events[st.ev];
    const q = S.quests[id];
    if (ev && heartsOf(st) >= ev.at) {
      const k = st.ev + 1;
      for (let i = 1; i <= ev.lines; i++) lines.push(L(`ev${k}.${i}`, null, i === 1 ? () => { n.hop = 1; } : ev.fx === 'rocket' && i === 3 ? () => this.seasons.launchRocket() : i === ev.lines ? () => this.celebrate(n) : null));
      after = () => { st.ev++; this.grant(ev.reward); };
    } else if (q) {
      if (this.questReady(id, q.n)) {
        lines.push(this.questLine(id, q.n, 'done', () => this.celebrate(n)));
        after = () => this.completeQuest(id, q.n);
      } else lines.push(this.questLine(id, q.n, 'wait'));
    } else if (this.asks.requestDue(id) && this.asks.mine(id, 'request') && lines.length < 2) {
      // the next request: only when it is their one ask, and in a new island's first week one first request a day (asks.js)
      const qn = st.q;
      this.asks.give(id, qn); // (saved now with what grows this season; the line names it)
      lines.push(this.questLine(id, qn, 'ask'));
      after = () => { this.game.ui.toast(t('isl.t.quest')); this.game.audio.play('beep'); };
    } else if (!lines.length) {
      if (id === 'grumbleton' && S.sea.quest === 1) lines.push(L('fishWait', { n: S.sea.caught - (S.sea.questBase || 0) }));
      else lines.push(this.story.waitLine(n) || this.chatLine(n, st));
    }
    // a friendly chat sometimes mentions a favorite gift (it goes into the Friends book)
    // today's little task, or an invitation to play (hide-and-seek with Mumble, tag or snowballs with Pip: play.js)
    if (!after && lines.length <= 1) { const more = this.play.askLine(n) || this.play.offer(n) || this.smalltalk.offer(n); if (more) lines.push(more); }
    if (!after && lines.length <= 1 && !lines[0]?.choices) { const tell = this.friends.tellLine(n); if (tell) lines.push(tell); }
    if (canTalkBonus(st, at)) { st.talkAt = at; this.addPts(id, TALK_PTS); }
    this.say(lines, () => {
      after?.();
      this.markDirty();
      this.afterTalk(n);
    });
  }

  chatLine(n, st) {
    const id = n.id;
    const p = this.game.roster.progress;
    const gk = n.def.game?.(p);
    const L = (k, vars) => ({ who: id, key: `isl.${id}.${k}`, vars });
    n.chatI = (n.chatI || 0) + 1;
    if (gk && n.chatI % 2 === 1) return L(gk);
    if (id === 'shelby' && n.chatI % 2 === 1) return this.crabs.shelbyLine(); // Shelby looks after Crab Cove
    if (n.chatI % 3 === 2) { const hint = this.hops.hintLine(n); if (hint) return hint; } // a hidden spot you have not found
    const pool = heartsOf(st) >= 2 ? [1, 2, 3, 4, 5] : [1, 2, 3];
    return L(`chat${pool[(n.chatI + st.pts) % pool.length]}`);
  }

  /** After talking: offer the held gift, then (Rosa) open the shop. */
  afterTalk(n) {
    const S = this.save;
    if (this.mode !== 'walk') { n.talking = false; return; } // (a game started from the chat: games.js)
    const held = this.held;
    const st = npcState(S, n.id);
    const shop = () => { n.talking = false; if (n.id === 'rosa') { if (this.town.upkeep.is('roof')) this.game.ui.toast(t('up.roof.closed'), 3600); else this.openShop(); } if (n.id === 'ulla' && !n.sleep && this.town.lives('ulla')) { this.town.loom.ask(); return; } if (n.id === 'asta' && !n.sleep && this.town.lives('asta')) { this.town.school.ask(); return; } if (n.id === 'hoot' && !n.sleep && this.town.lives('hoot')) this.museum.open(); };
    if (held && isGift(held.id)) {
      this.say([{ who: n.id, key: 'isl.giftAsk', vars: { name: t(`isl.npc.${n.id}`), item: itemName(held.id) }, choices: ['isl.yes', 'isl.no'], onChoice: (i) => {
        if (i !== 0) { shop(); return; }
        if (!canGift(st, now())) { this.say([{ who: n.id, key: 'isl.giftLater' }], shop); return; }
        take(S, held.id, 1);
        st.giftAt = now();
        const ts = taste(n.id, held.id);
        if (this.friends.learn(n.id, held.id, ts)) this.later(0.6, () => this.game.ui.toast(t('isl.fb.learned', { name: t(`isl.npc.${n.id}`) }), 1800));
        const bd = this.seasons.isBirthday(n.id);
        this.addPts(n.id, GIFT_PTS[ts] * (bd ? 2 : 1) + (bd ? 4 : 0));
        if (ts === 'love' || ts === 'like') n.hop = 1;
        this.game.audio.play(ts === 'dislike' ? 'bump' : 'star');
        this.say([{ who: n.id, key: bd && ts !== 'dislike' ? 'isl.bday.thanks' : `isl.${n.id}.${ts}` }], shop);
      } }]);
      return;
    }
    shop();
  }

  celebrate(n) {
    n.hop = 1;
    this.confetti.burst(new THREE.Vector3(n.x, 2, n.z), 0, { colors: PARTY, count: 40, speed: 6, up: 4, life: 1.4, gravity: -6 });
    this.game.audio.play('fanfare');
  }

  completeQuest(id, qn) {
    const S = this.save;
    const q = NPCS[id].quests[qn];
    if (q.find) take(S, q.find, 1);
    else for (const [it, k] of this.asks.need(id, qn)) take(S, it, k);
    delete S.quests[id];
    const st = npcState(S, id);
    st.q = qn + 1;
    this.addPts(id, 10);
    this.game.ui.toast(t('isl.t.questDone'));
    this.grant(q.reward);
    if (id === 'hazel' && qn === 0) this.setTut(7);
  }
}
