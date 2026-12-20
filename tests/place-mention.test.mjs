// "@place" in what Palor says (2026-11-23): which place a typed name means. Pure, no DOM.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveMention,placesFor} from '../app/public/place-mention.js';

const places=[{id:'hide',label:'Rejtekhely',near:true},{id:'pub',label:'Kocsma',near:true},{id:'pub2',label:'Kocsma',near:false},
  {id:'sanyi',label:'Sanyi háza',near:true},{id:'sanyiauto',label:'Sanyi autója',near:true},{id:'rest',label:'Pihenőhely',near:false}];

test('a typed @name with a Hungarian ending finds the place, and the line loses the @',()=>{
  assert.deepEqual(resolveMention('Menjünk a @rejtekhelyre!',places),{id:'hide',text:'Menjünk a rejtekhelyre!'});
  assert.deepEqual(resolveMention('Gyere a @Pihenőhelyhez',places),{id:'rest',text:'Gyere a Pihenőhelyhez'});
  assert.deepEqual(resolveMention('Irány a @rejtek',places),{id:'hide',text:'Irány a rejtek'});
  // Same name in two towns: the one in Palor's town.
  assert.equal(resolveMention('Menjünk a @kocsmába',places).id,'pub');
});
test('no @, an unknown or an ambiguous name',()=>{
  assert.equal(resolveMention('Szia, mi újság?',places),null);
  assert.equal(resolveMention('Írj a palor@mail címre',places),null,'an @ inside a word is not a place');
  assert.deepEqual(resolveMention('Menjünk a @búvóhelyre',places),{error:'unknown',token:'búvóhelyre'});
  assert.equal(resolveMention('Menjünk @Sanyi',places).error,'ambiguous');
  assert.equal(placesFor('sanyiházába',places)[0].id,'sanyi');
});
test('a name picked from the list wins, even with several words',()=>{
  const picked=new Map([['Sanyi autója','sanyiauto']]);
  assert.deepEqual(resolveMention('Üljünk be a @Sanyi autójába',places,picked),{id:'sanyiauto',text:'Üljünk be a Sanyi autójába'});
});
