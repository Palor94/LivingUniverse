import test from 'node:test';
import assert from 'node:assert/strict';
import {clothingPrompt,clothingView,commitClothing,prepareClothing,withNarratedClothing} from '../app/clothing-continuity.mjs';

const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ádám'}];
function turn({memo,playerText='',reply='',changes=[],...options}={}){
  const plan=prepareClothing({memo,cast,playerId:'p',playerText,...options});
  const spoken=[{id:'a',text:reply}];
  const clothing=commitClothing(plan,withNarratedClothing(plan,changes,spoken),spoken);
  return {plan,memo:{clothing},people:clothingView({clothing},options.cast||cast).people};
}

test('an accepted shared start is a one-turn action, leaving unobserved garments unknown',()=>{
  const {plan,memo,people}=turn({playerText:'Igen.',undressing:['p','a','absent']});
  assert.equal(plan.active,true);
  assert.deepEqual(plan.undressing,['p','a']);
  assert.equal(clothingPrompt(plan).match(/"undressing":true/g)?.length,2);
  assert.deepEqual(memo.clothing.people.map(p=>p.undressing),[true,true]);
  assert.deepEqual(people.map(p=>[p.id,p.undressing,p.items,p.coverage.whole_body]),[
    ['p',true,[],'unknown'],['a',true,[],'unknown']
  ]);
  assert.deepEqual(turn({memo}).people,[]);
  assert.deepEqual(clothingView(JSON.stringify(memo),cast).people,people,'reading the next turn did not mutate the previous one');
  assert.deepEqual(turn({channel:'phone',undressing:['a','p']}).people,[]);
});

test('already naked people and completed undressing never gain the in-progress flag',()=>{
  const {memo}=turn({playerText:'*Meztelenül állok.*'});
  const next=turn({memo,undressing:['p','a']});
  assert.equal(next.people[0].coverage.whole_body,'bare');
  assert.equal(next.people[0].undressing,undefined);
  assert.equal(next.people[1].undressing,true);
  const finished=turn({undressing:['a'],reply:'*Meztelenül állok.*'});
  assert.equal(finished.people[0].coverage.whole_body,'bare');
  assert.equal(finished.people[0].undressing,undefined);
  const local=turn({cast:[cast[0],{...cast[1],beachOutfit:'intimate'}],undressing:['a']});
  assert.equal(local.memo.clothing.people[1].undressing,undefined);
});

test('starting is distinct from getting the garment off even when a model quotes just part of the sentence',()=>{
  for(const [text,quote] of [
    ['Elkezdem lehúzni a nadrágom.','lehúzni a nadrágom'],
    ['Elkezdem levenni a nadrágomat.','Elkezdem levenni a nadrágomat.'],
    ['Lehúzom a nadrágom térdig.','Lehúzom a nadrágom'],
    ['Letolom a nadrágomat.','Letolom a nadrágomat.']
  ]){
    const changes=[{actor_id:'a',source:'a',slot:'bottom',item:'nadrág',state:'removed',quote}];
    const {people,memo}=turn({reply:'*'+text+'*',changes});
    assert.deepEqual(people.map(p=>[p.id,p.undressing,p.items.map(i=>i.state)]),[['a',true,['displaced']]],text);
    const calm=turn({memo});
    assert.equal(calm.people[0].items[0].state,'displaced');
    assert.equal(calm.people[0].undressing,undefined);
    const done=turn({memo:calm.memo,reply:'*Leveszem a nadrágomat.*'});
    assert.deepEqual(done.people[0].items.map(i=>[i.id,i.state]),[[people[0].items[0].id,'removed']]);
    assert.equal(done.people[0].coverage.lower_body,'unknown');
  }
});

test('a wrong model entry cannot suppress the opened shirt or create a duplicate of an existing garment',()=>{
  const worn=turn({playerText:'*Kék inget viselek.*',changes:[
    {actor_id:'p',source:'player',slot:'top',item:'kék ing',state:'worn',quote:'Kék inget viselek.'}
  ]});
  const changes=[{actor_id:'p',source:'player',slot:'top',item:'ing',state:'open',item_id:'missing',quote:'Kigombolom az ingem.'},
    {actor_id:'a',source:'a',slot:'bottom',item:'nadrág',state:'removed',quote:'Leveszem a nadrágom.'}];
  const {people}=turn({memo:worn.memo,playerText:'*Kigombolom az ingem.*',reply:'*Elkezdem lehúzni a nadrágom.*',changes});
  assert.deepEqual(people.map(p=>[p.id,p.undressing,p.items.map(i=>i.name+':'+i.state)]),
    [['p',true,['kék ing:open']],['a',true,['nadrág:displaced']]]);
  assert.equal(people[0].items[0].id,worn.people[0].items[0].id);
  assert.equal(worn.people[0].items[0].state,'worn');
  assert.equal(people[0].items[0].evidence,undefined);
});

test('only an actual narrated action continues undressing, not an offer, a plan or a different actor',()=>{
  for(const reply of ['*Vetkőzni kezdek.*','*Elkezdek vetkőzni.*','*Folytatom a vetkőzést.*'])
    assert.deepEqual(turn({reply}).people.map(p=>[p.id,p.undressing]),[['a',true]],reply);
  for(const reply of ['Vetkőzni kezdek.', 'Vetkőzzünk le!', 'Menjünk be a zuhanyzóba?', '*Nem kezdek vetkőzni.*',
    '*Majd lehúzom a nadrágom.*','*Ha vetkőzni kezdek, meglepődsz.*','*„Vetkőzni kezdek.”*','*Lehúzom a nadrágod.*'])
    assert.deepEqual(turn({reply}).people,[],reply);
  assert.deepEqual(turn({reply:'*Nem kezdem lehúzni a nadrágom.*',changes:[
    {actor_id:'a',source:'a',item:'nadrág',state:'removed',slot:'bottom',quote:'lehúzni a nadrágom'}
  ]}).people,[]);
});

test('opening a zip keeps the trousers or jacket on, even if a model omits the zip in its quote',()=>{
  const changes=[{actor_id:'a',source:'a',slot:'bottom',item:'nadrág',state:'removed',quote:'Lehúzom a nadrágom'}];
  const {people}=turn({playerText:'*Lehúzom a dzsekim cipzárját.*',reply:'*Lehúzom a nadrágom cipzárját.*',changes});
  assert.deepEqual(people.map(p=>[p.id,p.undressing,p.items.map(i=>i.name+':'+i.state)]),
    [['p',true,['dzseki:open']],['a',true,['nadrág:open']]]);
  assert.deepEqual(turn({reply:'*A nadrágom cipzárját lassan lehúzom.*'}).people[0].items.map(i=>i.state),['open']);
  assert.deepEqual(turn({reply:'*Lehúznám a nadrágom cipzárját.*'}).people,[]);
  assert.deepEqual(turn({reply:'*Lehúzom a cipzárt.*'}).people,[],'the fastener alone does not identify a garment');
});

test('the last verified motion of one garment wins without erasing any other ongoing change',()=>{
  for(const [text,expected] of [
    ['Kigombolom az ingem, és leveszem az ingemet.','ing:removed'],
    ['Kigombolom az ingem, majd leveszem az ingem.','ing:removed'],
    ['Kigombolom az ingem, aztán leveszem.','ing:removed'],
    ['Lehúzom a nadrágom cipzárját, aztán térdig letolom a nadrágom.','nadrág:displaced'],
    ['Lehúzom a nadrágom cipzárját, majd letolom térdig.','nadrág:displaced'],
    ['Elkezdem lehúzni a nadrágom és végül leveszem a nadrágomat.','nadrág:removed'],
    ['Kigombolom az ingem, de nem veszem le az ingem.','ing:open'],
    ['Kigombolom az ingem, aztán leveszem a szemüvegem.','ing:open']
  ]){
    const {people}=turn({reply:'*'+text+'*'});
    assert.deepEqual(people[0].items.map(i=>i.name+':'+i.state),[expected],text);
    assert.equal(!!people[0].undressing,!expected.endsWith(':removed'),text);
  }
  const {people}=turn({reply:'*Kigombolom az ingem és leveszem az ingem, majd elkezdem lehúzni a nadrágom.*'});
  assert.equal(people[0].undressing,true);
  assert.deepEqual(people[0].items.map(i=>i.state),['removed','displaced']);
  const first={actor_id:'a',source:'a',slot:'top',item:'ing',state:'open',quote:'Kigombolom az ingem'};
  const second={...first,state:'removed',quote:'leveszem az ingem'};
  for(const changes of [[first],[second],[first,second],[second,first]]){
    const current=turn({reply:'*Kigombolom az ingem és leveszem az ingem.*',changes});
    assert.deepEqual(current.people[0].items.map(i=>i.state),['removed']);
    assert.equal(current.people[0].undressing,undefined);
  }
});

test('the speaker can take his own shirt off over his head or slip out of it',()=>{
  for(const text of ['Áthúzom a pólómat a fejemen.', 'Áthúzom a fejemen a pólót.',
    'A fejemen át húzom le a pólómat.', 'Kibújok a pólómból.', 'Kibújok a pólóból.',
    'Megfogom a pólóm alját, majd áthúzom a fejemen.', 'A pólóm szélét megfogom, és áthúzom a fejemen.']){
    const {people}=turn({playerText:'*'+text+'*',reply:'*'+text+'*'});
    assert.deepEqual(people.map(p=>[p.id,p.items.map(i=>i.name+':'+i.state)]),
      [['p',['póló:removed']],['a',['póló:removed']]],text);
  }
  for(const text of ['Elkezdem áthúzni a pólómat a fejemen.','Elkezdek kibújni a pólómból.'])
    assert.deepEqual(turn({reply:'*'+text+'*'}).people[0].items.map(i=>i.state),['displaced'],text);
  for(const line of ['Áthúzom a pólóm a fejemen.', '*Nem bújok ki a pólómból.*',
    '*Majd áthúzom a fejemen a pólómat.*', '*Áthúzom a pólóm a széken.*', '*Kibújok a pólómból?*',
    '*Megfogom a pólóm alját.*', '*Megfogom a pólóm alját, majd áthúzom a fejemen a törölközőt.*'])
    assert.deepEqual(turn({reply:line}).people,[],line);
});

test('a removal verb can carry over a list of garments but not into a new action at the waistband',()=>{
  const changes=[{actor_id:'a',source:'a',slot:'top',item:'póló',state:'removed',quote:'lehúzom a pólómat'}];
  for(const reply of [
    '*A zuhanyzó csempéjén állva lehúzom a pólómat, ledobom a padra, a nadrágom derekánál matatok, közben rád sandítok félmosollyal.*',
    '*Lassan lehúzom a pólómat, a nadrágom derekánál matatok.*',
    '*Lassan lehúzom a pólómat és megigazítom a nadrágom.*',
    '*Lassan lehúzom a pólómat, ledobom a padra, a nadrágom is.*'
  ]){
    for(const entries of [[],changes]){
      const {people}=turn({reply,changes:entries});
      assert.deepEqual(people[0].items.map(i=>i.name+':'+i.state),['póló:removed'],reply);
    }
  }
  for(const reply of ['*Leveszem a pólómat és a nadrágomat.*', '*Leveszem a pólómat, aztán a fekete nadrágomat is.*']){
    const {people}=turn({reply});
    assert.deepEqual(people[0].items.map(i=>i.name+':'+i.state),['póló:removed','nadrág:removed'],reply);
  }
});
