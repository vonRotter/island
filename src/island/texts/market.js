import { addStrings } from '../../core/i18n.js';

// Strings for the market on the lawn (market.js). Each customer says what they want (two ways to say it), then what is in
// their purse (0 thin, 1 ordinary, 2 fat; two ways).

/** { key: [[en, en], [no, no]] } -> market.<group>.<key>.<1|2> in both languages. */
function pairs(group, list) {
  const en = {}, no = {};
  for (const [k, [a, b]] of Object.entries(list)) [[en, a], [no, b]].forEach(([o, l]) => l.forEach((s, i) => { o[`market.${group}.${k}.${i + 1}`] = s; }));
  return [en, no];
}

const WANT = pairs('want', {
  soup: [['I am making soup. It needs a vegetable.', 'There is a pot of water boiling at home, and nothing in it. Have you got a vegetable?'], ['Jeg skal koke suppe. Den trenger en grønnsak.', 'Det står en gryte og koker hjemme, uten noe i. Har du en grønnsak?']],
  ground: [['I want something that grew down in the ground. In the dark!', 'Have you got something you have to pull up by its hair?'], ['Jeg vil ha noe som har vokst nede i jorda. I mørket!', 'Har du noe du må dra opp etter håret?']],
  sweet: [['I would like something sweet. I have been good all week.', 'It is for my grandchild. Something sweet, please.'], ['Jeg vil gjerne ha noe søtt. Jeg har vært snill i hele uka.', 'Det er til barnebarnet mitt. Noe søtt, takk.']],
  red: [['My bull only eats red things. Do not ask.', 'It has to be red. It is for a hat.'], ['Oksen min spiser bare røde ting. Ikke spør.', 'Det må være rødt. Det skal på en hatt.']],
  berries: [['Jam day tomorrow! I need berries.', 'I was going to pick berries, but there was a bear. Have you got any?'], ['Syltetøydag i morgen! Jeg trenger bær.', 'Jeg skulle plukke bær, men der var det en bjørn. Har du noen?']],
  fish: [['I have told everybody at home that I went fishing. I need a fish.', 'Something with fins, please. My cat is waiting.'], ['Jeg har sagt til alle hjemme at jeg er på fisketur. Jeg trenger en fisk.', 'Noe med finner, takk. Katta mi venter.']],
  ready: [['I cannot cook. Have you got something that is ready to eat?', 'I burn water. Is anything here already made?'], ['Jeg kan ikke lage mat. Har du noe som er ferdig?', 'Jeg svir vann. Er noe av dette ferdig laget?']],
  barn: [['I want breakfast. Something from the barn.', 'Have you got something a hen or a cow has helped with?'], ['Jeg vil ha frokost. Noe fra låven.', 'Har du noe ei høne eller ei ku har hjulpet til med?']],
  sea: [['I live far inland. I want something from the sea, to believe in it.', 'Something that has been in salt water, please.'], ['Jeg bor langt inne i landet. Jeg vil ha noe fra havet, så jeg tror på det.', 'Noe som har vært i saltvann, takk.']],
  shiny: [['It is for a magpie I know. It should be shiny.', 'I am looking for a treasure. A small one will do.'], ['Det er til ei skjære jeg kjenner. Det bør skinne.', 'Jeg ser etter en skatt. En liten en holder.']],
  flowers: [['I have forgotten a birthday. Flowers! Quickly!', 'Something with petals, for somebody I like.'], ['Jeg har glemt en bursdag. Blomster! Fort!', 'Noe med kronblader, til en jeg liker.']],
  build: [['I am building a wall around my bed. I need something to build with.', 'My boat has a hole. Do you have anything I could mend it with?'], ['Jeg bygger en mur rundt senga mi. Jeg trenger noe å bygge med.', 'Båten min har et hull. Har du noe å tette det med?']],
  odd: [['I want something nobody else at home has. The odder, the better.', 'Surprise me. But it must be strange.'], ['Jeg vil ha noe ingen andre hjemme har. Jo rarere, jo bedre.', 'Overrask meg. Men det må være rart.']],
});
const PURSE = pairs('purse', {
  0: [['I only have a few coins.', 'There is mostly fluff in my purse.'], ['Jeg har bare noen få mynter.', 'Det er mest lo i pungen min.']],
  1: [['I can pay what it is worth, and a little more.', 'I have an ordinary sort of purse with me.'], ['Jeg kan betale det det er verdt, og litt til.', 'Jeg har med en helt vanlig pung.']],
  2: [['I have saved up all year!', 'My purse is so heavy that I walk crooked.'], ['Jeg har spart i hele år!', 'Pungen min er så tung at jeg går skjevt.']],
});
const REPLY = pairs('r', {
  sold: [['Just what I was after. Thank you!', 'Perfect! I will be back.'], ['Akkurat det jeg var ute etter. Takk!', 'Perfekt! Jeg kommer igjen.']],
  kind: [['That little? You are kind. I will not forget that.', 'I can pay for that! And have a coin left. Thank you!'], ['Så lite? Du er snill. Det skal jeg huske.', 'Det har jeg råd til! Og en mynt til overs. Takk!']],
  dear: [['Oh. That is more than I have. Another time, then.', 'For that I would have to sell my shoes. No, thank you.'], ['Å. Det er mer enn jeg har. En annen gang, da.', 'Da måtte jeg ha solgt skoene mine. Nei takk.']],
  wrong: [['Hm. That is nice, but it is not what I asked for.', 'I do not think you were listening. Goodbye!'], ['Hm. Det er fint, men det var ikke det jeg spurte om.', 'Jeg tror ikke du hørte etter. Ha det!']],
  honest: [['No? Thank you for saying so. Then I will look elsewhere.', 'An honest stall! That is rare. I will come back.'], ['Ikke det? Takk for at du sier det. Da leter jeg videre.', 'En ærlig bod! Det er sjeldent. Jeg kommer tilbake.']],
  missed: [['No? But it is lying right there... Oh, well.', 'Strange. I thought I saw it on your table.'], ['Ikke det? Men det ligger jo der ... Ja, ja.', 'Rart. Jeg syntes jeg så det på bordet ditt.']],
});

addStrings({
  en: {
    ...WANT[0], ...PURSE[0], ...REPLY[0],
    'market.want.like': 'You know me. You know what I like.',
    'market.rosa.1': 'Do you know what I miss? The market! Every Wednesday and every Sunday, on the lawn, with people from all the islands.',
    'market.rosa.2': 'I have my cakes. But a market with one stall is only a shop that got lost.',
    'market.rosa.3': 'The other stall is still there, under the leaves. Mend it, and it is yours. Then I will write to everybody I know!',
    'market.stall': 'the old market stall', 'market.h.mend': '[B] put the stall together', 'market.h.open': '[B] open your stall', 'market.map': 'Your stall',
    'market.t.built': 'Your own market stall! Rosa writes to everybody. Market days are Wednesday and Sunday, from 9 to 18.',
    'market.t.few': 'You need at least {n} kinds of goods in your bag to open the stall.',
    'market.soon': 'The market opens at {h}', 'market.next': 'The next market is on {day}',
    'market.day.0': 'Sunday', 'market.day.1': 'Monday', 'market.day.2': 'Tuesday', 'market.day.3': 'Wednesday', 'market.day.4': 'Thursday', 'market.day.5': 'Friday', 'market.day.6': 'Saturday',
    'market.title': 'What goes on your stall?', 'market.go': 'Open the stall ({n} kinds)', 'market.hint': 'Stick up/down: choose · [OK]: put out or take back ({a} to {b} kinds) · [BACK]: later',
    'market.none': 'I do not have that today', 'market.price': '{item}! That will do. What does it cost?', 'market.coins': '{n} coins',
    'market.who.0': 'A sailor', 'market.who.1': 'A man in a tall hat', 'market.who.2': 'A gardener', 'market.who.3': 'A pilot', 'market.who.4': 'Somebody on holiday', 'market.who.5': 'A tall lady with long ears', 'market.who.6': 'A painter', 'market.who.7': 'A magician',
    'market.end': 'The market closes. {n} of {m} went home happy, and you have earned {c} coins.', 'market.end.all': 'The market closes. All {m} went home happy! You have earned {c} coins.', 'market.end.none': 'The market closes. Nobody bought anything today.',
    'market.end.best': 'Your best market day so far!',
    'market.td.1': 'Market day! Rosa is setting out her cakes on the lawn.', 'market.td.2': 'Market day! There are people on the ferry with empty baskets.', 'market.td.3': 'Market day! Somebody has already asked when you open.',
    'page.market': 'Happy customers at the market: {n} (best day: {c} coins)', 'market.cal': 'market day',
    'market.task.mend': 'Mend the market stall on the lawn ({list})', 'market.task.open': 'Market day: open your stall on the lawn',
  },
  no: {
    ...WANT[1], ...PURSE[1], ...REPLY[1],
    'market.want.like': 'Du kjenner meg. Du vet hva jeg liker.',
    'market.rosa.1': 'Vet du hva jeg savner? Markedet! Hver onsdag og hver søndag, på plenen, med folk fra alle øyene.',
    'market.rosa.2': 'Jeg har kakene mine. Men et marked med én bod er bare en butikk som har gått seg vill.',
    'market.rosa.3': 'Den andre boden står der ennå, under løvet. Sett den i stand, så er den din. Så skriver jeg til alle jeg kjenner!',
    'market.stall': 'den gamle markedsboden', 'market.h.mend': '[B] sett sammen boden', 'market.h.open': '[B] åpne boden din', 'market.map': 'Boden din',
    'market.t.built': 'Din egen markedsbod! Rosa skriver til alle. Det er marked onsdag og søndag, fra 9 til 18.',
    'market.t.few': 'Du må ha minst {n} slags varer i sekken for å åpne boden.',
    'market.soon': 'Markedet åpner klokka {h}', 'market.next': 'Neste marked er på {day}',
    'market.day.0': 'søndag', 'market.day.1': 'mandag', 'market.day.2': 'tirsdag', 'market.day.3': 'onsdag', 'market.day.4': 'torsdag', 'market.day.5': 'fredag', 'market.day.6': 'lørdag',
    'market.title': 'Hva skal ligge på boden?', 'market.go': 'Åpne boden ({n} slag)', 'market.hint': 'Pinne opp/ned: velg · [OK]: legg fram eller ta tilbake ({a} til {b} slag) · [BACK]: senere',
    'market.none': 'Det har jeg ikke i dag', 'market.price': '{item}! Det er bra. Hva koster det?', 'market.coins': '{n} mynter',
    'market.who.0': 'En sjømann', 'market.who.1': 'En mann med høy hatt', 'market.who.2': 'En gartner', 'market.who.3': 'En pilot', 'market.who.4': 'En på ferie', 'market.who.5': 'En høy dame med lange ører', 'market.who.6': 'En maler', 'market.who.7': 'En tryllekunstner',
    'market.end': 'Markedet stenger. {n} av {m} gikk glade hjem, og du har tjent {c} mynter.', 'market.end.all': 'Markedet stenger. Alle {m} gikk glade hjem! Du har tjent {c} mynter.', 'market.end.none': 'Markedet stenger. Ingen kjøpte noe i dag.',
    'market.end.best': 'Din beste markedsdag til nå!',
    'market.td.1': 'Markedsdag! Rosa setter fram kakene på plenen.', 'market.td.2': 'Markedsdag! Det er folk på ferja med tomme kurver.', 'market.td.3': 'Markedsdag! Noen har alt spurt når du åpner.',
    'page.market': 'Fornøyde kunder på markedet: {n} (beste dag: {c} mynter)', 'market.cal': 'markedsdag',
    'market.task.mend': 'Sett i stand markedsboden på plenen ({list})', 'market.task.open': 'Markedsdag: åpne boden din på plenen',
  },
});
