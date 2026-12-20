import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {gpuSnapshots} from '../app/gpu-snapshots.mjs';

function fixture(t,manual=false){
  const root=mkdtempSync(path.join(tmpdir(),'lu-gpu-')),power=[],calls=[];
  const state={running:manual,idle:true,rate:1.77},brief={target:'scene',character_ids:['a','b'],line_id:'line',content_expected:'non_intimate'};
  const bindings=brief.character_ids.map(character_id=>({character_id,revision_id:'r'}));
  const options={root,one:()=>({name:'iroda',text:'PRIVATE',speaker:'palor',slot:'este'}),
    models:()=>new Map(bindings.map(b=>[b.character_id,{revision:'r',trigger:'test man',lora_name:b.character_id,strength_model:1}])),
    lookup:async()=>({id:1,actual_status:state.running?'running':'exited',intended_status:state.running?'running':'stopped',dph_total:state.rate,inet_up_cost:.01,inet_down_cost:.01}),
    change:async(id,s)=>{power.push(s);state.running=s==='running'},isIdle:async()=>state.idle,
    gpu:{connect:async()=>({url:'http://fixture'})},wait:async()=>{},
    request:async url=>{calls.push(url);if(url.endsWith('/queue'))return {queue_running:[],queue_pending:[]};throw Error('uncertain')}};
  const service=gpuSnapshots(options);
  t.after(()=>{service.close();rmSync(root,{recursive:true,force:true})});
  const plan=async()=>({...await service.prepare(brief,bindings,(await service.quote(brief,bindings)).hash),characters:bindings});
  return {service,options,state,power,calls,plan};
}
test('manual GPU stays running and an uncertain submission is never repeated',async t=>{
  const f=fixture(t,true),manifest=await f.plan();
  assert.doesNotMatch(JSON.stringify(manifest),/PRIVATE/);
  await assert.rejects(f.service.generate({manifest}),/uncertain/);
  await f.service.cleanup();assert.deepEqual(f.power,[]);
  assert.equal(f.calls.filter(s=>s.endsWith('/prompt')).length,1);
});
test('a restored desktop stops only its own idle instance after the queue clears',async t=>{
  const f=fixture(t);f.state.idle=false;
  await assert.rejects(f.service.generate({manifest:await f.plan()}),/uncertain/);
  f.service.close();assert.deepEqual(f.power,['running']);
  const restored=gpuSnapshots(f.options);
  try{
    await restored.cleanup();assert.deepEqual(f.power,['running']);
    f.state.idle=true;await restored.cleanup();await restored.cleanup();
    assert.deepEqual(f.power,['running','stopped']);
  }finally{restored.close()}
});
test('changed prices and modified workflows fail before power or submission',async t=>{
  const f=fixture(t),manifest=await f.plan();f.state.rate=2;
  await assert.rejects(f.service.generate({manifest}));
  f.state.rate=1.77;manifest.gpu.graph[4].inputs.text='modified';
  await assert.rejects(f.service.generate({manifest}));
  assert.deepEqual(f.calls,[]);assert.deepEqual(f.power,[]);
});
