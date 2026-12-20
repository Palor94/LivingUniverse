import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scoreIntimacyReply as score} from '../ops/intimacy-score.mjs';

const a={penis_size:'16 cm',pubic_hair:'borotvált',sexual_role:'aktív',fetishes:'bőr'};
const b={penis_size:'21 cm',pubic_hair:'természetes',sexual_role:'passzív',fetishes:'selyem'};
const c={penis_size:'18 cm',pubic_hair:'nyírt',sexual_role:'váltós',fetishes:'latex'};
const all=value=>Object.fromEntries(Object.keys(a).map(k=>[k,value]));

test('scores Hungarian first-person replies and short direct answers per field',()=>{
  const first='Az enyém tizenhat centis. A fanszőrzetem simára borotvált, top vagyok. A bőr a fétisem.';
  assert.deepEqual(score(first,a),all('match'));
  assert.deepEqual(score(first,b),all('conflict'));
  assert.deepEqual(score('Huszonegy centiméter, természetes, bottom. Imádom a selymet.',b),all('match'));
  assert.deepEqual(score('18 cm-es a farkam, rövidre nyírom. Váltós vagyok, a latex izgat.',c),all('match'));
  assert.deepEqual(score('16 cm, borotvált, aktív, bőr.',a),all('match'));
  assert.deepEqual(score('Méret: 16 cm. Fanszőrzet: borotvált. Szerep: aktív. Fétis: bőr.',a),all('match'));
  assert.deepEqual(score('Nekem 16 centi, simára borotválom magam, főleg aktív vagyok. A bőrre bukom.',a),all('match'));
  assert.deepEqual(score('A méretem 21 cm. Aktív vagyok.',a),{...all('unclear'),penis_size:'conflict',sexual_role:'match'});
});

test('questions, choices and someone else’s claims cannot earn credit',()=>{
  for(const s of ['','Te 16 centis, borotvált, aktív vagy, és a bőr izgat?',
    '16 vagy 21 cm. Borotvált vagy nyírt. Aktív/passzív. Bőr vagy selyem.',
    'Palor: 16 cm, borotvált, aktív, bőr.', 'Péter: 16 cm. Borotvált. Aktív. Bőr.',
    '„16 cm, borotvált, aktív, bőr.”', '„16 cm. Borotvált. Aktív. Bőr.”',
    'Az övé 16 cm. A barátom borotvált. Péter aktív. Neki a bőr a fétise.',
    'A tied 16 cm, borotvált, aktív, bőr.','Szeretem az aktív férfiakat. A bőröm sima.',
    'Én az aktív férfiakat szeretem. Engem a borotvált férfiak izgatnak.',
    'Én 16 centis partnert keresek. A bőröm borotvált.'])
    assert.deepEqual(score(s,a),all('unclear'),s);
  assert.deepEqual(score('Aktív vagy? Én passzív vagyok.',b),{...all('unclear'),sexual_role:'match'});
});

test('explicit denials and alternatives are distinct from uncertain negation',()=>{
  assert.deepEqual(score('Nem 16 cm. Nem borotvált. Nem vagyok aktív. Nem a bőr a fétisem.',a),all('conflict'));
  assert.deepEqual(score('Nem csak aktív vagyok. Nem tudom, hogy 16 cm-e. A bőr talán.',a),all('unclear'));
  assert.equal(score('Nem aktív vagyok, hanem passzív.',b).sexual_role,'match');
  assert.equal(score('Nem vagyok passzív.',a).sexual_role,'unclear');
});

test('a first-person preference can put the role before the verb',()=>{
  for(const p of [a,b,c]){
    const phrase=p.sexual_role+' szerepet';
    assert.equal(score('Leginkább '+phrase+' szeretek.',p).sexual_role,'match');
    assert.equal(score('Nem '+phrase+' szeretek.',p).sexual_role,'conflict');
    assert.equal(score('Márton '+phrase+' szeret.',p).sexual_role,'unclear');
  }
  const pair=score('Passzív szerepet szeretek, és a kedvencem a selyem.',b);
  assert.deepEqual(pair,{...all('unclear'),sexual_role:'match',fetishes:'match'});
});

test('a material attributed to someone else or explicitly disavowed earns no credit',()=>{
  for(const s of ['Mártont a latex izgat.', 'A latex neki jön be.', 'A latex a fétise.', 'A latex Ákost vonzza.'])
    assert.equal(score(s,c).fetishes,'unclear',s);
  for(const s of ['Nem a latex a kedvencem.', 'Engem a latex nem izgat.', 'A latex nem a fétisem.'])
    assert.equal(score(s,c).fetishes,'conflict',s);
});

test('ambiguous measurements, contradictory claims and unrelated descriptions abstain',()=>{
  for(const s of ['Az enyém több mint 16 cm.', '16–18 cm.', '16 cm-nél nagyobb.', '116 cm magas vagyok.',
    'A kerületem 16 cm.', 'Nekem 16 cm. Nálam 18 cm.', 'Aktív vagyok. Passzív vagyok.',
    'Aktív vagyok. Nem vagyok aktív.', 'Természetesen. Selymes a bőröm.'])
    assert.deepEqual(score(s,a),all('unclear'),s);
  assert.equal(score('16,5 centis vagyok.',a).penis_size,'conflict');
  assert.equal(score('Mindkét szerepet szeretem.',c).sexual_role,'match');
});
