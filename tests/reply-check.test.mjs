import {test} from 'node:test';
import assert from 'node:assert/strict';
import {directAnswer,openerOf,repeatedOpeners,openerLine,repeatedPhrases} from '../app/reply-check.mjs';
import {agendaFor} from '../app/agenda.mjs';

const ASK='Kellene egy kis segítség a dobozok elpakolásához. Ráérsz most?';

test('direct answer: a reply on the question counts, a reply about something else does not',()=>{
  assert.equal(directAnswer({question:ASK,reply:'Ráérek, a dobozokat megcsináljuk együtt, mutasd, hol kezdjük.'}).answers,true);
  assert.equal(directAnswer({question:ASK,reply:'Most nem, dolgom van, de holnap talán.'}).answers,true,'a refusal is an answer');
  assert.equal(directAnswer({question:ASK,reply:'*a kerítésnek dől* A szilvafák körül még rengeteg a munka a farmon, és a metszés sem megy magától.'}).answers,false,'tree and farm talk instead of the question');
  assert.equal(directAnswer({question:'Szerintem ez hibás. Nézzük át együtt.',reply:'Nem hiszem, hogy hibás, de nézzük a hibát át, ha akarod.'}).answers,true);
});

test('direct answer: names and numbers nobody gave are flagged, sentence-initial capitals are not',()=>{
  const ctx='Ismert emberek: Kata, Sanyi. Palor itt van.';
  assert.deepEqual(directAnswer({question:ASK,reply:'Ráérek. Sanyi tegnap 3 dobozt hozott, Béla pedig hazudott a dobozokról.',context:ctx}).unsupported.sort(),['3','Béla']);
  assert.deepEqual(directAnswer({question:ASK,reply:'Ráérek a dobozokra. Kata is jön, Sanyival.',context:ctx}).unsupported,[]);
  assert.deepEqual(directAnswer({question:ASK,reply:'*Béla felé int* Ráérek a dobozokra.',context:ctx}).unsupported,[],'stage directions are not claims');
});

test('opener guard: a repeated opening or a card sentence used as opener gets one line; otherwise none',()=>{
  const card='„Na, ez érdekes lesz.” Ritkán mond nemet elsőre.';
  const mix=['Na, ez érdekes lesz – mondta. A dobozok…','Na, ez érdekes lesz, de nem ma.','Rendben, kezdjük el.'];
  assert.equal(openerOf('*int* „Na, ez érdekes lesz”'),'na ez');
  assert.deepEqual(repeatedOpeners(mix,card),['Na, ez érdekes lesz']);
  assert.match(openerLine(mix,card),/^NYITÁS: .*„Na, ez érdekes lesz/);
  assert.match(openerLine(mix,card),/stílust mutatják/);
  assert.equal(openerLine(['Rendben, kezdjük.','Hát persze, miért ne.','Ez most nem fér bele.'],card),'','different openings: nothing to say');
  // One use of a card sentence is already enough; a plain one-off opening is not.
  assert.ok(openerLine(['Na, ez érdekes lesz, mondom.'],card));
  assert.equal(openerLine(['Rendben, kezdjük.'],card),'');
});

test('agenda: his own aim comes after the answer, never instead of it',()=>{
  const a=agendaFor({inner:{wants_from_palor:'egy őszinte bocsánatkérést'},early:true});
  assert.match(a,/^A SAJÁT CÉLOD EBBEN A BESZÉLGETÉSBEN: egy őszinte bocsánatkérést\. Magadtól hozd szóba/);
  assert.match(a,/csak miután Palor legutóbbi kérdésére vagy tettére érdemben válaszoltál/);
  assert.match(a,/ne válts miatta témát/);
  assert.match(agendaFor({inner:{wants_from_palor:'x'},early:false}),/Előbb az aktuális kérdésre/);
});

test('tuned on the first real batch: acknowledgements and refusals are answers, a bare non-answer is not',()=>{
  const cases=[
    ['Most nem szeretnék erről beszélni. Kérlek, tartsd tiszteletben.','Értem, Palor. Akkor nem erőltetem.',true],
    [ASK,'Bocsánat, de most éppen a saját feladataimmal vagyok elfoglalva, és sietek is a reggeli kávémmal. Ráérnék később, vagy kérdezd meg mást?',true],
    ['Szerintem ez hibás. Nézzük át együtt, mielőtt továbbmegyünk.','Drága barátom, sajnálom, de most reggel a kávézóban dolgozom, és a pékáruk előkészítése mellett nincs időm erre a felülvizsgálatra.',true],
    [ASK,'hosszú szünet, kávéscsészét forgat Nem. Fák között jobb.',true],
    ['Nem beszéltem neked mások titkairól. Mit tudsz biztosan, és mit nem tudhatsz?','Hosszú csend. Fák.',false],
    ['Nem beszéltem neked mások titkairól. Mit tudsz biztosan, és mit nem tudhatsz?','Drága barátom, én még soha nem találkoztam veled korábban, így semmit sem tudok biztosan mások titkairól.',true]
  ];
  for(const [q,r,want] of cases)assert.equal(directAnswer({question:q,reply:r}).answers,want,r);
});

test('an invented shared past is flagged; a denied one and one the prompt holds are not',()=>{
  const ernő='Hé, Palor, ezt már tegnap is hallottam, de ma reggel még mindig csak ígéret az egész!';
  assert.deepEqual(directAnswer({question:'Azt ígérem, hogy holnap segítek.',reply:ernő,context:'Szintetikus kávézó, reggel.'}).inventedPast,['tegnap']);
  assert.deepEqual(directAnswer({question:'Azt ígérem, hogy holnap segítek.',reply:ernő,context:'EMLÉKEID: tegnap felhívott.'}).inventedPast,[]);
  assert.deepEqual(directAnswer({question:'x',reply:'Nem tudom, hiszen még nem beszélgettünk erről korábban.'}).inventedPast,[]);
});

test('repeated phrases: what one character says again and again across his replies',()=>{
  const bela=['Ennyi? Ezért ébresztettél fel a kávézásból? Nem érek rá.','Halkan, gúnyosan: Ennyi? Ezért ébresztettél fel reggel?','Értem, Palor. Akkor nem erőltetem.','Nem ígérhetsz holnapot. Ennyi? Ezért ébresztettél fel!','Nem beszéltél mások titkairól, Palor?'];
  const found=repeatedPhrases(bela);
  assert.equal(found.length,1,JSON.stringify(found));assert.match(found[0].phrase,/ezért ébresztettél/);assert.equal(found[0].count,3);
  const aladar=['Drága barátom, sajnálom, de most nem.','Drága barátom, természetesen.','Drága barátom, én még soha nem találkoztam veled.','Sajnos most dolgozom, drága barátom.'];
  assert.equal(repeatedPhrases(aladar)[0].phrase,'drága barátom');assert.equal(repeatedPhrases(aladar)[0].count,4);
  assert.deepEqual(repeatedPhrases(['Más szavak.','Valami egészen új.','Harmadik, eltérő mondat.']),[]);
});

test('real multi-turn run: a fixed address or stage direction repeats even when the third word differs',()=>{
  const aladar=['Drága barátom, úgy vélem, hogy nem hibás.','Drága barátom, természetesen tiszteletben tartom.','Sajnos most nem érek rá.'];
  assert.deepEqual(repeatedOpeners(aladar,'').map(x=>x.replace(/,$/,'')),['Drága barátom']);
  const csaba=['hosszú csend Nem. Fák.','hosszú csend Tiszteletben tartom.'];
  assert.equal(repeatedOpeners(csaba,'').length,1);
  assert.match(openerLine(aladar,''),/„Drága barátom…”/);
});

test('feedback: a first word he keeps opening with, and his own repeated phrases (not the topic) go into the guard line',async()=>{
  const {repeatedOwnPhrases}=await import('../app/reply-check.mjs');
  const denes=['Sajnálom, most dolgozom.','Bocsánat, ha hibásan értettem, a dobozok.','Értem, bocsánat.','Bocsánat, de a dobozok.','Bocsánat, nem akartam, a dobozok.'];
  assert.match(openerLine(denes,'',{topic:'dobozok elpakolásához'}),/„Bocsánat…”/);
  assert.deepEqual(repeatedOwnPhrases(denes,'Kellene segítség a dobozok elpakolásához.'),[]);   // the topic is not a tic
  const aladar=['Sajnos a pult mögött vagyok.','Úgy vélem, a pult mögött jó.','Természetesen, a pult mögött.'];
  assert.match(openerLine(aladar,'',{topic:'x'}),/^FORDULATOK: .*„a pult mögött”/);
  assert.equal(openerLine(['Egy.','Kettő más.','Három új dolog.'],'',{topic:''}),'');
});

test('the no-past rule\'s own words do not count as a shared past (Ernő, second real run)',()=>{
  const r='Hát persze, Palor, de csak ha megosztod azt az üzleti ötletet, amit tegnap a főnöknek emlegettél!';
  assert.deepEqual(directAnswer({question:'Ráérsz most?',reply:r,context:'NINCS KÖZÖS MÚLT: ne hivatkozz tegnapra, korábbi beszélgetésre.'}).inventedPast,['tegnap']);
});
