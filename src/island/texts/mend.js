import { addStrings } from '../../core/i18n.js';

// Strings for the workshop (mend.js): what people leave there, and what it is to them.

/** thing -> [name, the note, what they say when they get it back (two lines)]. */
const EN = {
  cuckoo: ['the cuckoo clock', 'It stopped the spring my sister moved to the city. I said I would get it mended. That was eleven years ago. Hazel', 'Cuckoo! Oh, listen to it. It is just as rude as it always was.', 'My sister and I used to fight over who got to wind it. I am going to ring her tonight. She is going to hear it down the telephone.'],
  lantern: ['the hand lantern', 'My father\'s. It lit the way up the tower before there was electric light. I dropped it. I have not told anybody that. Bram', 'Hm. There it is. ...There it is.', 'He carried it every evening for forty years, and never dropped it once. He would have said: "It was about time, boy." And then he would have laughed.'],
  musicbox: ['the music box', 'It plays half a tune! I have gone about for years and not known how it ends! Rosa', 'Wait, wait, wait. Now comes the part that... OH! So THAT is how it ends!', 'I got it from a customer who could not pay. I thought it was a bad bargain. It is the best one I ever made.'],
  robot: ['the toy robot', 'He is called Beep. He will not wake up. I have tried saying good morning. Pip', 'BEEP! You are awake! You have been asleep for so long! So much has happened!', 'A radish, really? Then he is half vegetable. He is going to be so proud.'],
  compass: ['the ship\'s compass', 'It points at the cheese. ALWAYS at the cheese. I have sailed by it for thirty years. Hee! Grumbleton', 'It points... north? But then I have been sailing wrong all my life! Hee hee hee!', 'Well. I got here, did I not? It was the wrong way, and the best place. Do not tell anybody. ...You can tell them if you like.'],
  jackbox: ['the jack-in-the-box', 'Mrrm. Does not go BOO. Only goes ...bo. Mumble', 'BOO! Mrrm!! Scared Mumble! ... Again!', 'Mumble got it from Grandma. Grandma said: who dares to open the box, dares everything. Mumble opens it every day now.'],
  stopwatch: ['the stopwatch', 'It stopped in the middle of my best race! I have been running for NINE YEARS, according to that one! Coach Bo', 'It ticks! Then I can finally stop! Phew! Nine years, two months, and a bit!', 'I lost that race, you know. I have never told anybody. I always say the watch stopped. Both are true.'],
  microscope: ['the microscope', 'The lens has a crack, so everything I look at has a crack. I wrote an entire paper about cracks. Hoot', 'Hoo! No cracks! Oh dear. Then I have to write the paper again.', 'I got it when I was so small that I had to stand on a book to reach it. I still have the book. I have never read it.'],
  spinwheel: ['the spinning wheel', 'It has a flat bit. It says: whirr, whirr, CLONK. I have knitted that clonk into everything for a year. Ulla', 'Whirr, whirr, whirr... No clonk! It sounds like somebody asleep.', 'It came with me on the train, on my lap, all the way. People asked if it was heavy. It was not. It was all I had with me.'],
  hare: ['the wind-up hare', 'I won it in a race. It was second prize. There were two of us. Asta', 'Oh... Carrot ears. It looks... faster.', 'The hare who won had a prize too: a wind-up tortoise. We write to each other. I must tell her about the ears. She is going to laugh. In March, or thereabouts.'],
};
const NO = {
  cuckoo: ['gjøkuret', 'Det stoppet den våren søsteren min flyttet til byen. Jeg sa jeg skulle få det reparert. Det er elleve år siden. Hassel', 'Ko-ko! Å, hør på den. Den er akkurat like frekk som den alltid har vært.', 'Søsteren min og jeg pleide å krangle om hvem som skulle få trekke det opp. Jeg skal ringe henne i kveld. Hun skal få høre det i telefonen.'],
  lantern: ['håndlykta', 'Den var til far. Den lyste veien opp i tårnet før det fantes elektrisk lys. Jeg mistet den i gulvet. Det har jeg ikke fortalt noen. Bram', 'Hm. Der er den. ... Der er den.', 'Han bar den hver kveld i førti år, og mistet den ikke én gang. Han ville ha sagt: «Det var på tide, gutt.» Og så ville han ledd.'],
  musicbox: ['spilledåsen', 'Den spiller en halv melodi! Jeg har gått i årevis uten å vite hvordan den slutter! Rosa', 'Vent, vent, vent. Nå kommer den delen som ... Å! Så det er SÅNN den slutter!', 'Jeg fikk den av en kunde som ikke kunne betale. Jeg trodde det var en dårlig handel. Det er den beste jeg har gjort.'],
  robot: ['lekeroboten', 'Han heter Pipp. Han vil ikke våkne. Jeg har prøvd å si god morgen. Pip', 'PIPP! Du er våken! Du har sovet så lenge! Det har skjedd så mye!', 'En reddik, på ordentlig? Da er han halvt grønnsak. Han kommer til å bli så stolt.'],
  compass: ['skipskompasset', 'Det peker på osten. ALLTID på osten. Jeg har seilt etter det i tretti år. Hihi! Grumbleton', 'Det peker ... nordover? Men da har jeg jo seilt feil hele livet! Hihihi!', 'Vel. Jeg kom jo hit, gjorde jeg ikke? Det var feil vei, og det beste stedet. Ikke si det til noen. ... Du kan si det hvis du vil.'],
  jackbox: ['trollet i eska', 'Mrrm. Sier ikke BØ. Sier bare ...bø. Mumle', 'BØ! Mrrm!! Skremte Mumle! ... En gang til!', 'Mumle fikk den av bestemor. Bestemor sa: den som tør å åpne eska, tør alt. Mumle åpner den hver dag nå.'],
  stopwatch: ['stoppeklokka', 'Den stoppet midt i det beste løpet mitt! Jeg har løpt i NI ÅR, ifølge den der! Trener Bo', 'Den tikker! Da kan jeg endelig stoppe! Puh! Ni år, to måneder og litt til!', 'Jeg tapte det løpet, skjønner du. Det har jeg aldri fortalt noen. Jeg sier alltid at klokka stoppet. Begge deler er sant.'],
  microscope: ['mikroskopet', 'Linsa har en sprekk, så alt jeg ser på, har en sprekk. Jeg har skrevet en hel avhandling om sprekker. Hu', 'Hu! Ingen sprekker! Å nei. Da må jeg skrive avhandlingen på nytt.', 'Jeg fikk det da jeg var så liten at jeg måtte stå på ei bok for å nå opp. Jeg har fortsatt boka. Jeg har aldri lest den.'],
  spinwheel: ['rokken', 'Den har en flat bit. Den sier: surr, surr, KLONK. Jeg har strikket det klonket inn i alt i et år. Ulla', 'Surr, surr, surr ... Ikke noe klonk! Det høres ut som noen som sover.', 'Den var med på toget, på fanget mitt, hele veien. Folk spurte om den var tung. Det var den ikke. Det var alt jeg hadde med meg.'],
  hare: ['opptrekksharen', 'Jeg vant den i et løp. Det var andrepremien. Vi var to. Asta', 'Å ... Gulrotører. Den ser ... raskere ut.', 'Haren som vant, fikk også en premie: ei opptrekksskilpadde. Vi skriver til hverandre. Jeg må fortelle henne om ørene. Hun kommer til å le. I mars, eller deromkring.'],
};
const things = (list) => Object.fromEntries(Object.entries(list).flatMap(([id, [name, note, b1, b2]]) => [[`mend.${id}.name`, name], [`mend.${id}.note`, note], [`mend.${id}.back.1`, b1], [`mend.${id}.back.2`, b2]]));

const P_EN = { house: 'the case', cog: 'the cog', bird: 'the cuckoo', dial: 'the dial', hands: 'the hands', door: 'the little door', foot: 'the foot', tank: 'the oil tank', wick: 'the wick', glass: 'the glass', cap: 'the cap', ring: 'the ring', box: 'the box', drum: 'the drum', comb: 'the comb', plate: 'the plate', dancer: 'the dancer', key: 'the key', legs: 'the legs', battery: 'the battery', body: 'the body', arms: 'the arms', head: 'the head', aerial: 'the aerial', bowl: 'the bowl', rose: 'the compass rose', pin: 'the pin', needle: 'the needle', rim: 'the rim', crank: 'the crank', spring: 'the spring', hat: 'the hat', lid: 'the lid', case: 'the case', button: 'the button', stand: 'the stand', mirror: 'the mirror', table: 'the table', slide: 'the glass slide', tube: 'the tube', lens: 'the lens', eyepiece: 'the eyepiece', bench: 'the bench', posts: 'the posts', wheel: 'the wheel', axle: 'the axle', spindle: 'the spindle', thread: 'the thread', cart: 'the cart', ears: 'the ears' };
const P_NO = { house: 'kassa', cog: 'tannhjulet', bird: 'gjøken', dial: 'urskiva', hands: 'viserne', door: 'den lille døra', foot: 'foten', tank: 'oljetanken', wick: 'veken', glass: 'glasset', cap: 'hetta', ring: 'ringen', box: 'eska', drum: 'valsen', comb: 'kammen', plate: 'plata', dancer: 'danserinna', key: 'nøkkelen', legs: 'beina', battery: 'batteriet', body: 'kroppen', arms: 'armene', head: 'hodet', aerial: 'antenna', bowl: 'skåla', rose: 'kompassrosa', pin: 'stiften', needle: 'nåla', rim: 'kanten', crank: 'sveiva', spring: 'fjæra', hat: 'hatten', lid: 'lokket', case: 'kassa', button: 'knappen', stand: 'stativet', mirror: 'speilet', table: 'bordet', slide: 'glassplata', tube: 'røret', lens: 'linsa', eyepiece: 'okularet', bench: 'benken', posts: 'stolpene', wheel: 'hjulet', axle: 'akslingen', spindle: 'spindelen', thread: 'tråden', cart: 'vogna', ears: 'ørene' };
const parts = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`mend.p.${k}`, v]));

addStrings({
  en: {
    ...things(EN), ...parts(P_EN),
    'mend.bram.1': 'You mend things. I have seen it. Lamps, pipes, roofs. Hm. There used to be a workshop here, on the east hill.',
    'mend.bram.2': 'Old Torbert mended everything for everybody. When he moved away, people put their broken things in a drawer. They are still there. I know. I have one of those drawers.',
    'mend.bram.3': 'Clear the place out, and hang up the sign again. Then you will see what comes out of the drawers.',
    'mend.h.clear': '[B] clear out the workshop', 'mend.h.look': '[B] look at the bench', 'mend.h.ready': '{thing} is mended. {who} is waiting for it', 'mend.h.none': 'The bench is empty today', 'mend.h.all': 'Everything on the island works. For now',
    'mend.map.none': 'nothing on the bench', 'mend.map.all': 'everything works, for now',
    'mend.t.open': 'The workshop is open! What people leave here stands on the bench, with a note.', 'mend.t.done': '{Thing}: mended! Take it back to {who}.', 'mend.t.fine': 'Every part in its place at the first try! Take {thing} back to {who}.',
    'mend.from': 'A note from {who}', 'mend.c.go': 'Open it up', 'mend.c.later': 'Later',
    'mend.s.apart': 'Take it apart, one part at a time. Look closely: what comes off last goes back on first. [OK]: take off a part · [BACK]: leave',
    'mend.s.off': '{Part}. Nothing wrong with that. [OK]: next part', 'mend.s.broken': '{Part}! THERE is what is wrong. [OK]: go on',
    'mend.s.need': 'You can make a new one of this out of {item} ({n}): {part}. [OK]: make it', 'mend.s.lacks': '{Part} can be made out of {item} ({n}), but you do not have that now. The thing waits here on the bench. [OK]: leave',
    'mend.s.build': '{Part}, good as new! Now put it together again. Stick or arrows: choose a part · [OK]: put it on', 'mend.s.pick': '{Part}?',
    'mend.s.no.1': '{Part} will not fit yet. Something else has to go on first.', 'mend.s.no.2': '{Part}? No... It is starting to wobble. What came off last?', 'mend.s.over': 'Clatter! It all came apart. From the top, then: take it apart and watch the order. [OK]: take off a part',
    'mend.pay': 'What do I owe you?', 'mend.pay.fine': 'And everything is exactly where it was! You cannot even tell. What do I owe you?', 'mend.pay.yes': 'A little for the work', 'mend.pay.no': 'Nothing. We are neighbours', 'mend.paid.yes': 'Of course. Good work costs something, and this was good.', 'mend.paid.no': 'Then I owe you one. And I am going to remember it.',
    'mend.last': 'Do you know what? I think that was the last drawer. Everything on the island works now. For the time being.',
    'mend.task.clear': 'Clear out the old workshop on the east hill ({list})', 'mend.task.clearGo': 'You have what it takes: clear out the old workshop', 'mend.task.bench': 'On your workbench: {thing} ({who})', 'mend.task.need': 'To mend {thing}: {n} {item}', 'mend.task.back': 'Take {thing} back to {who}',
    'mend.td.1': '{who} was on the way to the workshop early this morning, with something under a cloth.', 'mend.td.2': 'There is something new on the workbench, and a note in {who}\'s handwriting.', 'mend.td.3': '{who} has tidied a drawer. Something in it went "clonk".',
    'page.mend': 'Mended at the workshop: {n} of {m}',
  },
  no: {
    ...things(NO), ...parts(P_NO),
    'mend.bram.1': 'Du reparerer ting. Jeg har sett det. Lamper, rør, tak. Hm. Det var et verksted her en gang, på østbakken.',
    'mend.bram.2': 'Gamle Torbjørn fikset alt for alle. Da han flyttet, la folk de ødelagte tingene sine i en skuff. Der ligger de ennå. Jeg vet det. Jeg har en sånn skuff selv.',
    'mend.bram.3': 'Rydd ut der, og heng opp skiltet igjen. Så får du se hva som kommer ut av skuffene.',
    'mend.h.clear': '[B] rydd ut i verkstedet', 'mend.h.look': '[B] se på arbeidsbenken', 'mend.h.ready': '{thing} er i orden. {who} venter', 'mend.h.none': 'Benken er tom i dag', 'mend.h.all': 'Alt på øya virker. Foreløpig',
    'mend.map.none': 'ingenting på benken', 'mend.map.all': 'alt virker, foreløpig',
    'mend.t.open': 'Verkstedet er åpent! Det folk leverer her, står på benken med en lapp.', 'mend.t.done': '{Thing}: reparert! Lever til {who}.', 'mend.t.fine': 'Hver del på plass på første forsøk! Lever {thing} til {who}.',
    'mend.from': 'En lapp fra {who}', 'mend.c.go': 'Åpne', 'mend.c.later': 'Senere',
    'mend.s.apart': 'Ta det fra hverandre, én del om gangen. Se godt etter: det som kommer av sist, skal på først. [OK]: ta av en del · [BACK]: gå',
    'mend.s.off': '{Part}. Ingenting i veien der. [OK]: neste del', 'mend.s.broken': '{Part}! DER er feilen. [OK]: fortsett',
    'mend.s.need': 'Av {item} ({n}) kan du lage ny: {part}. [OK]: lag', 'mend.s.lacks': '{Part} kan lages av {item} ({n}), men det har du ikke nå. Tingen venter her på benken. [OK]: gå',
    'mend.s.build': '{Part}, så god som ny! Nå skal alt sammen igjen. Pinne eller piler: velg en del · [OK]: sett på', 'mend.s.pick': '{Part}?',
    'mend.s.no.1': '{Part} passer ikke ennå. Noe annet må på først.', 'mend.s.no.2': '{Part}? Nei ... Det begynner å vakle. Hva kom av sist?', 'mend.s.over': 'Klirr! Alt falt fra hverandre. Fra begynnelsen, da: ta det fra hverandre, og følg med på rekkefølgen. [OK]: ta av en del',
    'mend.pay': 'Hva skylder jeg deg?', 'mend.pay.fine': 'Og alt er akkurat der det var! Det synes ikke engang. Hva skylder jeg deg?', 'mend.pay.yes': 'Litt for jobben', 'mend.pay.no': 'Ingenting. Vi er naboer', 'mend.paid.yes': 'Selvfølgelig. Godt arbeid koster, og dette var godt.', 'mend.paid.no': 'Da skylder jeg deg en tjeneste. Og det kommer jeg til å huske.',
    'mend.last': 'Vet du hva? Jeg tror det var den siste skuffen. Alt på øya virker nå. Foreløpig.',
    'mend.task.clear': 'Rydd ut i det gamle verkstedet på østbakken ({list})', 'mend.task.clearGo': 'Du har det som trengs: rydd ut i det gamle verkstedet', 'mend.task.bench': 'På arbeidsbenken din: {thing} ({who})', 'mend.task.need': 'For å reparere {thing}: {n} {item}', 'mend.task.back': 'Lever {thing} til {who}',
    'mend.td.1': '{who} var på vei til verkstedet tidlig i dag, med noe under et klede.', 'mend.td.2': 'Det står noe nytt på arbeidsbenken, og en lapp fra {who}.', 'mend.td.3': '{who} har ryddet i en skuff. Noe i den sa «klonk».',
    'page.mend': 'Reparert på verkstedet: {n} av {m}',
  },
});
