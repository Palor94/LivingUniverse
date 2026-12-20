import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advanceScene,readScene} from '../app/play/scene-state.mjs';
import {updateActions} from '../app/play/scene-actions.mjs';
import {DatabaseSync} from 'node:sqlite';
import {playProfileReader} from '../app/play/intimacy-profile.mjs';
import {planPresence} from '../app/play/intimate-presence.mjs';

const cast=[{id:'p',name:'Dénes'},{id:'a',name:'Ábel'}];
const roles={active_id:'a',passive_id:'p'};
function turn(previous,text,id='a',turnId='one',extra={}){
  return advanceScene(previous||readScene(null,cast),{cast,roles,playerId:'p',lines:[{id,text}],turnId,...extra}).state;
}
const contacts=state=>state.actions.map(a=>[a.by,a.to,a.act,a.with]);
const active=[['a','p','behatol','pénisz']];

test('a definite push with an owned or reflexive object reaches the next slow motion focus',t=>{
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  const sexuality='Farka 21 cm, hosszú.';
  db.exec('CREATE TABLE mcp_changes(operation,status,applied_at,payload_json,result_json)');
  db.prepare('INSERT INTO mcp_changes VALUES(?,?,?,?,?)').run('character_update','applied','2026-12-19T10:00:00Z',
    JSON.stringify({character_id:'a',before:{sexuality:''},after:{sexuality}}),JSON.stringify({authorization:'trusted_local_configuration'}));
  const profile=playProfileReader(db,{get:()=>({legacy:{sexuality},values:{}})})('a');
  for(const text of [
    '*A farkam nyomását szabályozom, csípőm lassú mozgásával tolom beléd, míg meg nem érzem a változást.*',
    '*A farkam nyomását adagolom, csípőm finom gördítésével tolom beléd, amíg meg nem érzem a jelzést.*',
    '*A nyílásodnál megállok egy pillanatra. Aztán lassan tolom magam beléd.*',
    '*A farkam a nyílásodnak feszül, és csak az első harmadát tolom beléd, a többi kívül marad.*',
    '*A farkam hegyét a fenekedhez érintem, és lassan, óvatosan tolom beléd az első harmadot.*',
    '*Lassan tolom be a vastag faszom a melegedbe.*'
  ]){
    const first=turn(null,text);
    assert.deepEqual(contacts(first),active,text);
    const scene=turn(first,'Lassabban, kérlek.','p','preview',{pace:'slower'});
    assert.deepEqual(contacts(scene),active,text);
    const plan=planPresence({people:[{...cast[1],profile}],playerId:'p',locationId:'r',turn:2,active:true,scene,
      read:()=>({env:{lines:[]},memory:{lines:[]}})});
    assert.ok(plan.motionFocus,text);
  }
});

test('a push still requires a direction and a definite object without a competing tool',()=>{
  for(const text of ['A farkam a nyílásodnak feszül','Lassan tolom beléd','Az első harmadát tolom beléd',
    'A játékszer hegyét a nyílásodhoz teszem, és az első harmadát tolom beléd',
    'A farkam a nyílásodnál, de az ujjam első harmadát tolom beléd',
    'A farkam az ágy szélén van, a csípőmet tolom beléd',
    'Lassan tolom be a vastag takarót a szekrénybe','Csak a melegedbe bújok',
    'Nem tolom magam beléd, míg meg nem érzem a jelzést','Talán beléd tolom majd','Mindjárt tolom magam beléd',
    'Ha tolom magam beléd, jó lesz','Képzeld el, ahogy tolom magam beléd']){
    assert.deepEqual(contacts(turn(null,'*'+text+'.*')),[],text);
  }
});

test('a slower preview carries the observed motion without inventing a second event',()=>{
  for(const text of ['*Centiről centire nyomulok beléd.*','*Lassan mélyedek beléd.*',
    '*Beléd nyomulok.*','*A farkam lassan beléd csúszik.*','*A farkam egyre mélyebbre csúszik beléd.*']){
    const first=turn(null,text);
    assert.deepEqual(contacts(first),active,text);
    const slow=turn(first,'Lassabban, kérlek.','p','preview',{pace:'slower'});
    assert.deepEqual(slow.actions,first.actions,text);
    assert.deepEqual(slow.history,first.history,text);
    assert.equal(turn(slow,'*Lassítok.*','a','two').motion[0].stage,'slow',text);
  }
});

test('a partner can report the same direction but cannot silently reverse roles',()=>{
  for(const text of ['*Lassan nyomulsz belém.*','*Mélyedsz belém.*','*A farkad lassan belém csúszik.*']){
    assert.deepEqual(contacts(turn(null,text,'p')),active,text);
    assert.deepEqual(contacts(turn(null,text,'a')),[],text);
  }
  assert.deepEqual(contacts(turn(null,'*Nyomulok beléd.*','a','one',{cast:[...cast,{id:'b',name:'Bence'}]})),[]);
});

test('preparation, intended or hypothetical movement is not contact, even with an over-eager tracker',()=>{
  assert.deepEqual(contacts(turn(null,'*Foglak.*')),[['a','p','markol','kéz']]);
  assert.deepEqual(contacts(turn(null,'*Átölellek, és mindjárt nyomulok beléd.*')),[['a','p','ölel','test']]);
  for(const text of ['A farkam a nyílásodhoz simul','A farkamat a bejáratodhoz igazítom',
    'Mindjárt nyomulok beléd','Hamarosan mélyedek beléd','Majd beléd nyomulok','Beléd fogok nyomulni',
    'A farkam beléd fog csúszni','Ha mélyedek beléd','Nem nyomulok beléd','Szeretném, ha beléd csúszna',
    'A farkam lassan beléd csúszik?']){
    const by='a',to='p',act='behatol',part='pénisz';
    const state=updateActions(null,{cast,roles,lines:[{id:by,text}],body:{acts:[{by,to,act,with:part}]},
      proposal:{acts:[{by:'Ábel',to:'Dénes',act,with:part,quote:text}]}});
    assert.deepEqual(state,{actions:[],history:[]},text);
  }
});

test('withdrawal and interruption clear current contact but retain the observed event',()=>{
  const first=turn(null,'*Nyomulok beléd.*');
  assert.deepEqual(contacts(first),active);
  assert.deepEqual(contacts(turn(first,'*Mindjárt kihúzódom belőled.*','a','two')),active);
  assert.deepEqual(contacts(turn(first,'*A farkad kicsúszik belőlem.*','p','two')),[]);
  for(const text of ['*A farkam kicsúszik belőled.*','*Kihúzódom belőled.*','*Megszakítom a mozdulatot.*']){
    const ended=turn(first,text,'a','two');
    assert.deepEqual(contacts(ended),[],text);
    assert.deepEqual(ended.history,first.history,text);
    assert.deepEqual(contacts(turn(ended,'Lassabban.','p','preview',{pace:'slower'})),[],text);
  }
});
