import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hasBodyDetail,movementCue,playProfileReader} from '../app/play/intimacy-profile.mjs';

// Mimic a current trusted entry, without a catalogue, saved scene or provider.
function synthetic(text){
  const row={cid:'a',text,applied_at:'2026-12-19T10:00:00Z'};
  const db={prepare:()=>({get:()=>({}),all:()=>[row]})};
  return playProfileReader(db,{get:()=>({legacy:{sexuality:text}})})('a');
}
const cue=(text,...options)=>movementCue(synthetic(text),...options);

test('one length range changes the movement, without quoting the measurements or grading pleasure',()=>{
  const prompt=value=>cue('Farka keményen kb. '+value+' cm.');
  const lengths=['14–15','16,5–17','18-19','20–22'].map(prompt);
  assert.match(lengths[0],/röviden billentesz/);
  assert.match(lengths[1],/közelről.*gördítésével.*mélységet/);
  assert.match(lengths[2],/hosszabb siklás/);
  assert.match(lengths[3],/kint tartalékban/);
  assert.equal(prompt('18–20'),lengths[2]);
  assert.doesNotMatch(lengths.join(' '),/\d|centi|\bcm\b|vastagság|íved|élvezet/iu);
});

test('length, profile-specific movement, girth and curve all survive together on the same actor',()=>{
  const own='Farka keményen 18–19 cm, vastag (kb. 14–15 cm körfogat), enyhén felfelé ívelő.';
  const style=' A ritmust a partner reakciójához igazítja.';
  const prompt=cue(own+style);
  assert.match(prompt,/felfelé ívelő.*jelzésére.*hosszabb siklás.*vastagságod/);
  assert.doesNotMatch(prompt,/\d/);
  assert.match(cue(own+style,true),/szöget.*jelzésére.*rövid billenés.*nyomásnak/);
  assert.match(cue('Pénisze mereven 18 cm. Péniszének kerülete 14 cm.'),/hosszabb siklás.*vastagságod/);
  assert.match(cue('Pénisze mereven 18 cm, kerülete 12 cm.'),/hosszabb siklás.*szélességed/);
  assert.match(cue('Farka ernyedten 9 cm, mereven 18 cm.'),/hosszabb siklás/);
});

test('the same length allows different habits and keeps a requested pace independent from depth',()=>{
  const body='Farka keményen kb. 16–17 cm, vastag. ';
  const weight=body+'A súlyával és a csípőjével erősen dolgozik. Ő irányít.';
  const control=body+'Szereti, ha ő diktálja a tempót.';
  assert.match(cue(weight),/saját súlyodat.*közelről/);
  assert.match(cue(control),/Te időzítsd.*közelről/);
  assert.match(cue(control,false,{faster:true}),/ütemet sűrítsd.*mélységet ne növeld/);
  assert.doesNotMatch(cue(control,false,{faster:true}),/növekvő nyomás/);
  assert.match(cue(control,false,{ongoing:true}),/már elért mélység/);
  assert.match(cue(weight,true,{faster:true}),/Vedd vissza a testsúlyodat.*lassabb ringásra/);
  assert.doesNotMatch(cue(weight,true,{faster:true}),/sűrítsd|mélyre/);
  for(const s of ['Nem ő diktálja a tempót.','A partnere szereti, ha ő diktálja a tempót.','Ha ő irányít, boldog.'])
    assert.equal(cue(body+s),cue(body));
});

test('unverified, uncertain, foreign, conflicting or resting dimensions never decide this movement',()=>{
  assert.equal(movementCue({legacy:{sexuality:'Farka 20 cm.'}}),'');
  for(const s of ['Farka ernyedten 22 cm.','A partnere farka 20 cm.','Farka talán 18 cm.',
    'Palor pénisze 20 cm.','Farka 21 cm. Farka 16 cm.','Farka 19–16 cm.','Farka kerülete 15 cm.',
    'A műfarok mérete 21 cm.','Pénisze 215 cm.','Farka nyugalmi állapotban 13 cm.']){
    const p=synthetic(s);
    assert.equal(hasBodyDetail(p),false,s);
    assert.equal(movementCue(p),'',s);
  }
  assert.equal(cue('Farka 16 cm. A partner farka 22 cm, vastag.'),cue('Farka 16 cm.'));
});
