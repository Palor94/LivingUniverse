import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPlayScenes} from '../app/play/scenes.mjs';

test('a scene uses the current moment even at a first meeting or in a new group',async()=>{
  const asked=[];const stages={a:'intimate',b:'intimate',c:'flirt'};
  const director={pick:async q=>{asked.push(q);return {items:[]};}};
  const scenes=createPlayScenes({one:()=>null,all:()=>[],fail:e=>new Error(e),w:{palor:()=>({id:'p'})},director,intimacyStage:id=>stages[id],clock:()=>({slot_index:0}),tree:async()=>[],currentNode:()=>null});
  await scenes.sceneFor({cid:'a',conv:null,beat:'sex',context:'',here:null,company:['a','b']});
  assert.equal(asked.at(-1).allow,'sexual_activity');assert.deepEqual(asked.at(-1).characters,['a','b','p']);
  await scenes.sceneFor({cid:'a',conv:null,beat:'sex',context:'',here:null,company:['a','b','c']});
  assert.equal(asked.at(-1).allow,'sexual_activity','relationship levels never restrict the scene library');
  await scenes.sceneFor({cid:'c',conv:null,beat:'sex',context:'',here:null,body:{acts:[{by:'p',act:'szop',to:'c'}]}});
  assert.equal(asked.at(-1).allow,'sexual_activity');
  assert.equal(asked.at(-1).requireSceneMatch,true);
  assert.deepEqual(asked.at(-1).acts,[{by:'p',act:'szop',to:'c'}]);
  await scenes.sceneFor({cid:'a',conv:null,beat:'talk',context:'',here:null,company:['a','b']});
  assert.equal(asked.at(-1).allow,'non_intimate','the beat is the ceiling');
});
