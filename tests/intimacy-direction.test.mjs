import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chooseIntimacyDirection,rememberIntimacyDirection} from '../app/play/intimacy-direction.mjs';

const cast=[{id:'palor'},{id:'partner'}];
const choose=(phase,{directions,pace,people=cast,...context}={})=>chooseIntimacyDirection({
  seed:'scene-fixture',placeKind:'room',plan:{state:{phase,directions},cast:people,playerId:'palor',pace},...context
});

test('opening direction reacts only to eligible context',()=>{
  assert.equal(choose('opening').id,'invitation');
  assert.equal(choose('opening',{placeKind:'work'}).id,'discretion');
  assert.equal(choose('opening',{hasRecall:true}).id,'familiarity');
  assert.equal(choose('opening',{hasRecall:true,lastEncounter:['familiarity']}).id,'invitation');
  assert.equal(choose('opening',{late:true}).id,'late');
  assert.equal(choose('opening',{recentLines:['*idegesen elneveti magát*']}).id,'playfulness');
  assert.equal(choose('opening',{playerText:'Várj egy pillanatot.'}).id,'hesitation');
  assert.notEqual(choose('building',{people:[{id:'palor',preferences:['private']},{id:'partner'}],directions:['rhythm','initiative','feedback']}).id,'preference');
  assert.equal(choose('building',{people:[{id:'palor'},{id:'partner',preferences:['fixture']}],directions:['rhythm','initiative','feedback']}).id,'preference');
});

test('settling varies automatically, and a clear player addressee keeps the focus',()=>{
  let directions=[];
  for(let turn=0;turn<4;turn++){
    const choice=choose('settling',{directions});
    assert.ok(!directions.includes(choice.id));
    assert.equal(choose('settling',{directions}).id,choice.id);
    directions=rememberIntimacyDirection('settling',{directions},choice);
  }
  assert.deepEqual(new Set(directions),new Set(['breath','practical','words','quiet']));
  const people=[...cast,{id:'guest'}];
  assert.match(choose('building',{people}).prompt,/kevesebbet megszólaló/);
  assert.doesNotMatch(choose('building',{people,addressed:true}).prompt,/kevesebbet megszólaló/);
  for(const pace of ['slower','stop'])assert.equal(choose('settling',{pace}),null);
  assert.equal(choose('closed'),null);
  assert.deepEqual(rememberIntimacyDirection('closed',{directions},{id:'other'}),directions);
});
test('own wish belongs only to its speaker and partner, with room for an answer',()=>{
  const intention={kind:'lead',actorId:'partner',targetId:'palor'};
  const d=choose('building',{intention});
  assert.equal(d.id,'own_lead');
  assert.match(d.prompt,/várd meg/i);
  assert.notEqual(choose('building',{intention:{...intention,targetId:'other'}}).id,d.id);
  assert.notEqual(choose('building',{intention,people:[...cast,{id:'guest'}]}).id,d.id);
  assert.notEqual(choose('building',{intention,directions:[d.id]}).id,d.id);
  assert.equal(choose('building',{intention,pace:'slower'}),null);
  assert.notEqual(choose('building',{intention,playerText:'Mit mondtál?'}).id,d.id);
});
