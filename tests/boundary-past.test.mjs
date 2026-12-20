import test from 'node:test';
import assert from 'node:assert/strict';
import {agendaFor,isBoundary,pastNote,BOUNDARY_LINE,NO_PAST_LINE} from '../app/agenda.mjs';

const inner={wants_from_palor:'pénzt kérni Palortól a tervéhez'};

test('a boundary from Palor silences the character\'s own aim for that reply',()=>{
  for(const t of ['Most nem szeretnék erről beszélni. Kérlek, tartsd tiszteletben.','Hagyjuk, jó?','Ne kérdezz tovább.','Ez nem tartozik rád.'])
    assert.ok(isBoundary(t),t);
  assert.equal(agendaFor({inner,palorText:'Most nem szeretnék erről beszélni.',early:true}),BOUNDARY_LINE);
  assert.doesNotMatch(BOUNDARY_LINE,/pénz/);
});

test('an ordinary message keeps the aim; a question is no boundary',()=>{
  for(const t of ['Ráérsz most?','Mit gondolsz a tervemről?','Nem tudom, hogy mit szeretnél.'])assert.ok(!isBoundary(t),t);
  assert.match(agendaFor({inner,palorText:'Ráérsz most?',early:true}),/^A SAJÁT CÉLOD EBBEN A BESZÉLGETÉSBEN: pénzt kérni/);
  assert.match(agendaFor({inner,early:true}),/^A SAJÁT CÉLOD/);
});

test('no-shared-past line only for a first contact with no memories',()=>{
  assert.equal(pastNote({memories:[],historyLength:0,level:0}),NO_PAST_LINE);
  assert.equal(pastNote({memories:['tegnap felhívott'],historyLength:0,level:0}),'');
  assert.equal(pastNote({memories:[],historyLength:5,level:0}),'');
  assert.equal(pastNote({memories:[],historyLength:0,level:2}),'');
});

test('after a boundary the aim stays out for the rest of the talk, and the boundary line forbids the "de…" pivot',async()=>{
  const {questionNote}=await import('../app/agenda.mjs');
  assert.equal(agendaFor({inner,palorText:'Azt ígérem, holnap segítek.',palorEarlier:['Most nem szeretnék erről beszélni.'],early:true}),'');
  assert.match(agendaFor({inner,palorText:'Azt ígérem, holnap segítek.',palorEarlier:['Ráérsz most?'],early:true}),/^A SAJÁT CÉLOD/);
  assert.match(BOUNDARY_LINE,/„de…”-vel a saját tervedre/);
  // the current question is pinned only later in a talk
  assert.equal(questionNote({text:'Mit tudsz biztosan?',historyLength:0}),'');
  assert.equal(questionNote({text:'Ma még nem csináltam meg.',historyLength:4}),'');
  assert.match(questionNote({text:'Nem beszéltem titkokról. Mit tudsz biztosan, és mit nem tudhatsz?',historyLength:8}),/^PALOR MOSTANI KÉRDÉSE: „Mit tudsz biztosan, és mit nem tudhatsz\?”/);
});
