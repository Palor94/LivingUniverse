import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {observedPair} from '../app/public/play-arrival.js';

const js=readFileSync(new URL('../app/public/play.js',import.meta.url),'utf8');
const handlers=js.slice(js.indexOf('  function atArrival('),js.indexOf('  function renderSceneDialog('));
function setup(group=false){
  const place={node:{id:'x'},people:[{id:'a'},{id:'b'}],initiative:{
    id:'event',revision:4,actor_id:'a',...(group?{kind:'signal_partner',target_id:'b',actions:[]}:
      {kind:'intimacy',actions:[{action:'talk'}]})}};
  const fresh=structuredClone(place);
  fresh.people[0].name='Ábel';
  const calls=[],notices=[],ui={synced:true,studio:false,doorsEditing:false,talkCharacter:null,busy:false,travelling:false,
    soloActivityPending:false,mode:'place',current:place,data:{node_id:'x'},arrival:{of:place},observedPair,
    api:async(route,body)=>{assert.equal(body,undefined);return fresh;},
    startTalk:(p,ch)=>calls.push([p.name,ch]),startGroup:people=>calls.push(people.map(p=>p.id)),
    refreshStage(){},renderTalk(){},toast(message){notices.push(message);},
    pendingGestures:new Set(),document:{activeElement:null},$$:()=>[]};
  vm.runInNewContext(handlers,ui);
  return {place,fresh,ui,calls,notices,open:(both=group)=>ui.openArrivalTalk(place,place.initiative,both)};
}

test('a current arrival starts with refreshed actor data and only the witnessed pair',async()=>{
  const direct=setup(),one=setup(true),both=setup(true);
  await direct.open();await one.open(false);await both.open();
  assert.deepEqual(direct.calls,[['Ábel','in_person']]);
  assert.deepEqual(one.calls,[['Ábel','in_person']]);
  assert.deepEqual(both.calls,[['a','b']]);
});

test('a stopped invitation or changed gesture never opens a new model turn',async()=>{
  for(const group of [false,true])for(const changed of [null,{id:'next'},{revision:5},{actor_id:'b'},{target_id:'elsewhere'}]){
    const {open,fresh,calls}=setup(group);
    fresh.initiative=changed?{...fresh.initiative,...changed}:null;
    await open();
    assert.deepEqual(calls,[]);
  }
  for(const group of [true,false]){
    const {open,fresh,calls}=setup(group);
    fresh.people.splice(group?1:0,1);
    await open();
    assert.deepEqual(calls,[]);
  }
});

test('a place change during the read cannot open a scene over the new place',async()=>{
  const {ui,open,calls}=setup(true);
  const pending=open();
  ui.current={node:{id:'new'}};
  await pending;
  assert.deepEqual(calls,[]);
  assert.equal(ui.current.node.id,'new');
});

test('a revised invitation after a stale click shows the stop control without a toast covering it',async()=>{
  for(const click of ['talk','decline']){
    const {open,fresh,place,ui,notices}=setup();
    fresh.initiative.revision++;
    fresh.initiative.actions.push({action:'stop'});
    if(click==='talk')await open();
    else{
      ui.answerGesture=async()=>{throw Object.assign(Error('Changed'),{status:409});};
      await ui.respondAtArrival(place,{isConnected:true,dataset:{arrivalAction:'decline'}});
    }
    assert.equal(ui.current.initiative.revision,5);
    assert.deepEqual(notices,[]);
  }
  const {open,fresh,notices}=setup();
  fresh.initiative=null;
  await open();
  assert.equal(notices.length,1);
});
