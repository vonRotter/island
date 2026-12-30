import { t, addStrings } from '../core/i18n.js';
import { now } from './save.js';
import { npcState, canTalkBonus, TALK_PTS } from './npcs.js';

// Coach Bo, who fixes old game cabinets: he comes with the ferry as a newcomer, plugs the Game Hall back in and moves
// into its back room (town.js; npcs.js has the routine and the model, homes.js the door, map.js the spots). Once he
// lives here, talking to him gives a bit of coaching and one question: which cabinet to try (arcade.js picks one you
// have not played, with what it trains).

addStrings({
  en: {
    'isl.npc.coach': 'Coach Bo',
    'isl.coach.meet': 'Hey there, {name}! Coach Bo. I fix old game cabinets, and then I play them. A lot.',
    'isl.coach.chat1': 'Every game teaches you something. Block Drop teaches shapes, Crate Shove teaches thinking ahead.',
    'isl.coach.chat2': 'Losing a try is how you learn the level. Even the best players fall off a lot!',
    'isl.coach.chat3': 'Try one new thing at a time. When it feels easy, add the next one.',
    'isl.coach.chat4': 'Take a break when you get stuck. Your brain keeps practising while you rest. Really!',
    'isl.coach.chat5': 'I warm up on kite hill every morning. Jumping jacks for the thumbs!',
    'isl.coach.love': 'Wow, for me? This is my favorite! Thanks, champ!',
    'isl.coach.like': 'Nice one! Thanks, {name}.',
    'isl.coach.neutral': 'Oh, thank you! Every bit of energy helps.',
    'isl.coach.dislike': 'Hmm, not really my thing. But thanks for thinking of me!',
    'isl.knock.coach.1': 'Zzz... one more lap... zzz. (Coach Bo is asleep. Come back in the morning!)',
    'isl.knock.coach.2': 'Mmm... great job, team... zzz.',
    'isl.home.hall': 'the Game Hall',
    'coach.ask': 'So, {name}, what now?', 'coach.c.bye': 'Bye!', 'coach.bye': 'Have fun out there! Remember: one new thing at a time.',
  },
  no: {
    'isl.npc.coach': 'Trener Bo',
    'isl.coach.meet': 'Hei, {name}! Trener Bo. Jeg fikser gamle spillkabinetter, og så spiller jeg på dem. Mye.',
    'isl.coach.chat1': 'Hvert spill lærer deg noe. Klossregn lærer deg former, Kassedytt lærer deg å tenke framover.',
    'isl.coach.chat2': 'Å tape et forsøk er sånn du lærer brettet. Selv de beste faller av mange ganger!',
    'isl.coach.chat3': 'Prøv én ny ting om gangen. Når det føles lett, legger du til den neste.',
    'isl.coach.chat4': 'Ta en pause når du står fast. Hjernen øver videre mens du hviler. Helt sant!',
    'isl.coach.chat5': 'Jeg varmer opp på dragebakken hver morgen. Sprellemenn for tomlene!',
    'isl.coach.love': 'Oi, til meg? Dette er favoritten min! Takk, mester!',
    'isl.coach.like': 'Så fint! Takk, {name}.',
    'isl.coach.neutral': 'Å, takk! All energi hjelper.',
    'isl.coach.dislike': 'Hmm, ikke helt min greie. Men takk for at du tenkte på meg!',
    'isl.knock.coach.1': 'Zzz... én runde til... zzz. (Trener Bo sover. Kom tilbake i morgen tidlig!)',
    'isl.knock.coach.2': 'Mmm... bra jobba, laget... zzz.',
    'isl.home.hall': 'Spillhallen',
    'coach.ask': 'Nå, {name}, hva gjør vi?', 'coach.c.bye': 'Ha det!', 'coach.bye': 'Ha det gøy! Husk: én ny ting om gangen.',
  },
});

export class Coach {
  constructor(host) {
    this.host = host;
  }

  /** A talk with Coach (talk.js talkTo). */
  talk(n) {
    const host = this.host, st = npcState(host.save, 'coach'), at = now();
    const C = (key, vars) => ({ who: 'coach', key, vars });
    const lines = [];
    if (!st.met) { st.met = true; lines.push(C('isl.coach.meet')); }
    const bd = host.seasons.birthdayLine(n);
    if (bd) lines.push(bd);
    if (!lines.length) { n.chatI = ((n.chatI || 0) % 5) + 1; lines.push(C(`isl.coach.chat${n.chatI}`)); }
    if (canTalkBonus(st, at)) { st.talkAt = at; host.addPts('coach', TALK_PTS); }
    const done = () => { host.markDirty(); host.afterTalk(n); };
    lines.push({ ...C('coach.ask'), choices: ['coach.c.arcade', 'coach.c.bye'], onChoice: (i) => {
      const key = host.arcade.suggestion();
      host.say([i === 0 ? C('coach.arcSuggest', { game: t(`game.${key}`), line: t(`coach.arc.${key}`) }) : C('coach.bye')], done);
    } });
    host.say(lines, done);
  }
}
