import test from 'node:test';
import assert from 'node:assert/strict';
import {clothingPrompt,clothingView,commitClothing,prepareClothing} from '../app/clothing-continuity.mjs';
import {currentPicture} from '../app/play/current-picture.mjs';

const player={id:'p',name:'Palor'},actor={id:'a',name:'Teszt Ádám'};
const sleeper={...actor,routineOutfit:'sleep'};
const bare={upper_body:'bare',lower_body:'bare',whole_body:'bare'};
const unknown={upper_body:'unknown',lower_body:'unknown',whole_body:'unknown'};
const plan=(memo={},cast=[player,sleeper],channel='in_person')=>prepareClothing({memo,cast,playerId:player.id,channel});
function promptPeople(prepared){
  const firstLine=clothingPrompt(prepared).split('\n')[0];
  return JSON.parse(firstLine.slice(firstLine.indexOf('[')));
}

test('sleep coverage is projected for the visit and disappears from a saved neutral turn on waking',()=>{
  const prepared=plan();
  assert.equal(prepared.active,true);
  const [night]=clothingView({},[player,sleeper]).people;
  assert.equal(night.id,actor.id);
  assert.equal(night.sleeping,true);
  assert.deepEqual(night.coverage,bare);
  assert.deepEqual(night.items,[]);
  assert.deepEqual(promptPeople(prepared)[1].coverage,bare);
  const saved=commitClothing(prepared,[]);
  assert.equal(saved.applied,0);
  assert.deepEqual(saved.people[1].coverage,unknown);
  assert.ok(!('sleeping' in saved.people[1]));
  const memo=JSON.stringify({clothing:saved});
  assert.deepEqual(clothingView(memo,[player,sleeper]).people,[night]);
  assert.deepEqual(clothingView(memo,[player,actor]).people,[]);
  assert.equal(plan(memo,[player,actor]).active,false);
});

test('the prompt distinguishes sleepers by stable ID from namesakes, guests and Palor',()=>{
  const cast=[player,sleeper,{...actor,id:'b',routineOutfit:'shirtless'},{id:'guest:1',name:'Teszt Vendég'}];
  const rows=promptPeople(plan({},cast));
  assert.deepEqual(rows.filter(p=>p.sleep).map(p=>p.id),['a']);
  assert.match(rows[1].sleep,/ruha nélkül alszik/i);
  assert.match(rows[1].sleep,/takaró legfeljebb a derekáig/i);
  assert.deepEqual(rows[1].items,[]);
  assert.deepEqual(rows[0].coverage,unknown);
  assert.deepEqual(rows[2].coverage,{upper_body:'bare',lower_body:'covered',whole_body:'unknown'});
  assert.deepEqual(rows[3].coverage,unknown);
  const phone=plan({},cast,'phone');
  assert.equal(phone.active,false);
  assert.equal(clothingPrompt(phone),'');
});

test('putting on a shirt overrides the sleep projection and persists as an observed change',()=>{
  const quote='Felveszem a kék ingemet.';
  const change={actor_id:actor.id,source:actor.id,item:'kék ing',slot:'top',state:'worn',quote};
  const clothing=commitClothing(plan(),[change],[{id:actor.id,text:'*'+quote+'*'}]);
  assert.equal(clothing.applied,1);
  const memo={clothing};
  const during=clothingView(memo,[player,sleeper]).people;
  assert.deepEqual(during,clothingView(memo,[player,actor]).people);
  assert.equal(during[0].items[0].name,'kék ing');
  assert.equal(during[0].coverage.upper_body,'covered');
  assert.equal(during[0].coverage.lower_body,'unknown');
  assert.ok(!during[0].sleeping);
  assert.ok(!promptPeople(plan(memo))[1].sleep);
});

test('existing coverage wins even without a garment, and a removed garment stays removed',()=>{
  const person={...actor,coverage:{...unknown,lower_body:'covered'},items:[]};
  const memo={clothing:{schema:1,people:[person]}};
  assert.deepEqual(clothingView(memo,[sleeper]).people,[person]);
  person.coverage={...unknown};
  person.items=[{id:'item-1',name:'ing',slot:'top',state:'removed',where:'széken'}];
  const [night]=clothingView(memo,[sleeper]).people;
  assert.equal(night.sleeping,true);
  assert.deepEqual(night.items,person.items);
  assert.deepEqual(clothingView(memo,[actor]).people,[person]);
});

test('a watch is independent of sleep and waking does not imply getting dressed',()=>{
  const watch={id:'clock',name:'óra',slot:'accessory',state:'worn',where:'csuklón'};
  const memo={clothing:{schema:1,people:[{...actor,coverage:unknown,items:[watch]}]}};
  const [night]=clothingView(memo,[sleeper]).people;
  assert.equal(night.sleeping,true);
  assert.deepEqual(night.items,[watch]);
  const [awake]=clothingView(memo,[{...actor,routineOutfit:'just_woke'}]).people;
  assert.deepEqual(awake.coverage,bare);
  assert.ok(!awake.sleeping);
  assert.deepEqual(awake.items,[watch]);
});

test('sleep overrides a venue default only for the sleeper and the visible description respects bedding',()=>{
  const visitor={...actor,beachOutfit:'swimwear'};
  const cast=[{...visitor,routineOutfit:'sleep'}];
  const clothing=clothingView({},cast);
  assert.deepEqual(clothing.people[0].items,[]);
  assert.deepEqual(clothing.people[0].coverage,bare);
  const description=currentPicture({place:'Szoba',cast,clothing});
  assert.match(description,/derekáig érő takaró alatt alszik/i);
  assert.doesNotMatch(description,/meztelen|fedetlen|fürdőnadrág/i);
  const saved={clothing:commitClothing(plan({},cast),[])};
  const [awake]=clothingView(saved,[visitor]).people;
  assert.equal(awake.coverage.lower_body,'covered');
  assert.equal(awake.items[0].slot,'bottom');
});
