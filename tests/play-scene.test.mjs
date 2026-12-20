import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decodedImage,memoizedRead,sceneSpriteOutfit,conversationSceneLine,visibleOutfit as outfitAtVisit} from '../app/public/play-scene.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('scheduled swim shorts apply only to that visitor and room until the conversation changes clothes',()=>{
  const room={location_id:'pier'}, actor={id:'a',scheduled_sprite:{character_id:'a',location_id:'pier',outfit:'swimwear'}};
  assert.equal(outfitAtVisit(actor,room,null),'swimwear');
  assert.equal(outfitAtVisit(actor,{location_id:'hall'},null),'dressed');
  assert.equal(outfitAtVisit({...actor,id:'b'},room,null),'dressed');
  const talk={channel:'in_person',status:'open',clothing:{people:[{id:'a',coverage:{upper_body:'covered'},items:[{slot:'top',state:'worn'}]}]}};
  assert.equal(outfitAtVisit(actor,room,talk),'dressed');
});

test('venue attire supplies a missing baseline while each participant keeps his stated clothes',()=>{
  const room={shirtlessVenue:true};
  const talk={status:'open',channel:'in_person',clothing:{people:[
    {id:'a',items:[{slot:'top',state:'worn'}],coverage:{}},
    {id:'b',items:[],coverage:{whole_body:'bare',upper_body:'bare'}}
  ]}};
  assert.equal(sceneSpriteOutfit(null,'visitor',room),'shirtless');
  assert.equal(sceneSpriteOutfit(talk,'visitor',room),'shirtless');
  assert.equal(sceneSpriteOutfit(talk,'a',room),'dressed');
  assert.equal(sceneSpriteOutfit(talk,'b',room),'intimate');
  assert.equal(sceneSpriteOutfit(null,'visitor'),'dressed');
});

test('B9 layout/preload reads coalesce, expire, evict and invalidate without caching failures',async()=>{
  let now=0,calls=0,fail=false;
  const read=memoizedRead(async key=>{calls++;if(fail)throw Error('synthetic offline');return key;},{now:()=>now,ttl:10,max:2});
  const first=read('a');assert.equal(read('a'),first);assert.equal(await first,'a');assert.equal(calls,1);
  now=11;await read('a');assert.equal(calls,2);read.invalidate('a');await read('a');assert.equal(calls,3);
  await read('b');await read('c');await read('a');assert.equal(calls,6);
  fail=true;await assert.rejects(read('failed'));fail=false;await read('failed');assert.equal(calls,8);
});

test('A6 image readiness waits for decoding, handles failure and bounds a stalled request',async()=>{
  let finish,settled=false;
  const pending=decodedImage({decode:()=>new Promise(resolve=>{finish=resolve;})},1000).then(value=>{settled=true;return value;});
  await Promise.resolve();assert.equal(settled,false);finish();assert.equal(await pending,true);
  assert.equal(await decodedImage({decode:()=>Promise.reject(Error('synthetic invalid image'))}),false);
  assert.equal(await decodedImage({decode:()=>new Promise(()=>{})},5),false);
});

test('conversation scene defers to sprites unless a recent visual matches the moment',()=>{
  const fallback={created_at:'2026-11-26T09:00:00Z',beat:'talk',scene:{level:'non_intimate'}};
  const current={created_at:'2026-11-26T09:01:00Z',beat:'talk',scene:{level:'non_intimate',scene_match:true}};
  const later={created_at:'2026-11-26T09:02:00Z',beat:'talk'};
  assert.equal(conversationSceneLine([fallback]),null);
  assert.equal(conversationSceneLine([fallback,current,later]),current);
  assert.equal(conversationSceneLine([fallback,current,later,{...later}]),null);
  assert.equal(conversationSceneLine([fallback,current,later],{movedAt:later.created_at}),null);
  const intimate={...current,beat:'undress',scene:{level:'nudity',scene_match:true}};
  assert.equal(conversationSceneLine([fallback,intimate,later]),null,'the ordinary beat removes the nude scene promptly');
  const matched={...current,scene:{...current.scene,moment_level:'non_intimate'}};
  assert.equal(conversationSceneLine([matched]),matched);
  assert.equal(conversationSceneLine([matched,later]),null,'a new exchange cannot inherit a photo of a different action');
  const visible={...current,scene:{level:'shirtless',moment_level:'shirtless',scene_match:true}};
  assert.equal(conversationSceneLine([visible]),visible,'the current clothing can be known even in an ordinary conversation');
});

test('sprite rows follow each actor’s clothing independently of the scene label',()=>{
  const talk={status:'open',channel:'in_person',mode:'intimate',scene_label:'Csók',clothing:{people:[
    {id:'a',items:[{slot:'top',state:'removed'}],coverage:{}},
    {id:'b',items:[{slot:'top',state:'worn'}],coverage:{}}
  ]}};
  assert.equal(sceneSpriteOutfit(talk,'a'),'shirtless');
  assert.equal(sceneSpriteOutfit(talk,'b'),'dressed');
  assert.equal(sceneSpriteOutfit(talk,'c'),'dressed');
  talk.clothing.people[0].coverage={upper_body:'bare',lower_body:'bare'};
  assert.equal(sceneSpriteOutfit(talk,'a'),'intimate');
  talk.clothing.people[0].coverage={upper_body:'covered',lower_body:'bare'};
  assert.equal(sceneSpriteOutfit(talk,'a'),'dressed');
  talk.clothing.people[0].coverage={upper_body:'bare'};
  assert.equal(sceneSpriteOutfit({...talk,channel:'phone'},'a'),'dressed');
  assert.equal(sceneSpriteOutfit({...talk,status:'closed'},'a'),'dressed');
});

test('underwear and swimwear use separate rows only when visible',()=>{
  const person={id:'a',items:[{slot:'top',state:'removed'},{slot:'bottom',state:'removed'},{slot:'under_bottom',state:'worn',name:'kék fecske'}],coverage:{}};
  const talk={status:'open',channel:'in_person',clothing:{people:[person]}};
  assert.equal(sceneSpriteOutfit(talk,'a'),'underwear');
  person.items[1].state='worn';assert.equal(sceneSpriteOutfit(talk,'a'),'shirtless');
  person.items=[{slot:'top',state:'removed'},{slot:'bottom',state:'worn',name:'úszónadrág'}];
  assert.equal(sceneSpriteOutfit(talk,'a'),'swimwear');
  person.coverage={whole_body:'bare'};assert.equal(sceneSpriteOutfit(talk,'a'),'intimate');
});

test('beach prefers the swimwear row unless the current scene establishes a covered top',()=>{
  assert.equal(sceneSpriteOutfit(null,'a',{beach:true}),'swimwear');
  const talk={status:'open',channel:'in_person',clothing:{people:[{id:'a',items:[],coverage:{}}]}};
  assert.equal(sceneSpriteOutfit(talk,'a',{beach:true}),'swimwear');
  talk.clothing.people[0].items=[{slot:'top',state:'worn'}];
  assert.equal(sceneSpriteOutfit(talk,'a',{beach:true}),'dressed');
  assert.equal(sceneSpriteOutfit(null,'a'),'dressed');
});
