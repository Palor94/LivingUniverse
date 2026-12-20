import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {explicitScene,explicitGraph,missingNodeInputs,EXPLICIT_LORA} from '../app/gpu-explicit.mjs';
import {gpuSnapshots} from '../app/gpu-snapshots.mjs';

// Synthetic men only: ids p (Palor's slot) and k (the partner), with made-up triggers and adapter files.
const people=[{character_id:'p',trigger:'aaa man',lora_name:'set/a.safetensors',strength_model:1},{character_id:'k',trigger:'bbb man',lora_name:'set/b.safetensors',strength_model:1.3}];
const body=(posture,acts)=>({people:[{id:'p',posture:posture[0]},{id:'k',posture:posture[1]}],acts});

test('a tracked position becomes a finite English scene with the giver and receiver on the right sides',()=>{
  const missionary=explicitScene({body:body(['hanyatt fekszik','térdel'],[{by:'k',to:'p',act:'behatol',with:'pénisz'}]),people,location:'Pákozdi hálószobája',slot:'este'});
  assert.match(missionary.text,/aaa man lies on his back on the bed with his legs raised, bbb man kneels between his legs/);
  assert.match(missionary.text,/aaa man on the left side of the frame and bbb man on the right side/);
  assert.match(missionary.text,/warm evening lamplight/);
  assert.deepEqual(missionary.order,[0,1]);
  const doggy=explicitScene({body:body(['négykézláb','térdel'],[{by:'k',to:'p',act:'behatol',with:'pénisz'}]),people,location:'lakás'});
  assert.match(doggy.text,/on all fours on the couch/);
  assert.deepEqual(doggy.order,[1,0],'in doggy the giver is drawn on the left');
});

test('without a known position the contacts and postures are described; nothing free-form from the talk is sent',()=>{
  const scene=explicitScene({body:{people:[{id:'p',posture:'ül',where:'PRIVATE PLACE'}],acts:[{by:'p',to:'k',act:'maszturbál',target:'TITOK'},{by:'k',to:'p',act:'nyal',target:'mellbimbó'}],owner:{text:'PRIVATE NOTE'}},people,location:'Kossuth utca 3'});
  assert.match(scene.text,/aaa man strokes bbb man's erect penis with his hand, bbb man licks aaa man's nipple, aaa man is sitting/);
  assert.doesNotMatch(scene.text,/PRIVATE|TITOK|Kossuth/);
  assert.match(explicitScene({body:null,people,beat:'after'}).text,/relaxed after sex/);
});

test('the act carries both adapters lightly, then each face is redrawn with only its own',()=>{
  const scene=explicitScene({body:body(['négykézláb','térdel'],[{by:'k',to:'p',act:'behatol'}]),people}),g=explicitGraph(scene,people,77);
  assert.equal(g[4].inputs.text,scene.text);assert.equal(g[8].inputs.seed,77);assert.equal(g[10].class_type,'SaveImage');
  assert.equal(g[7].inputs.lora_name,EXPLICIT_LORA.lora_name);assert.deepEqual(g[8].inputs.model,['12',0]);
  assert.deepEqual([g[11].inputs.model,g[11].inputs.strength_model,g[12].inputs.model,g[12].inputs.strength_model],[['7',0],.6,['11',0],.78],'both adapters at 0.6 while the act is drawn');
  const loras=Object.values(g).filter(n=>n.class_type==='LoraLoaderModelOnly'&&n.inputs.model[0]==='1'&&n.inputs.lora_name!==EXPLICIT_LORA.lora_name);
  assert.deepEqual(loras.map(n=>[n.inputs.lora_name,n.inputs.model]),[['set/b.safetensors',['1',0]],['set/a.safetensors',['1',0]]],'left face (the giver, bbb) first, both on the bare base');
  assert.deepEqual([g[50].inputs.take_start,g[60].inputs.take_start],[0,1]);
  assert.match(g[52].inputs.text,/bbb man/);assert.match(g[62].inputs.text,/aaa man/);
  assert.deepEqual(g[10].inputs.images,['63',0]);
  for(const node of Object.values(g))for(const value of Object.values(node.inputs))if(Array.isArray(value))assert.ok(g[value[0]],'every link points at a node');
});

test('a missing node, input or file on the server is reported before submitting',()=>{
  const g=explicitGraph(explicitScene({body:null,people}),people,1);
  const info=Object.fromEntries(Object.values(g).map(n=>[n.class_type,{input:{required:Object.fromEntries(Object.keys(n.inputs).map(k=>[k,['STRING']]))}}]));
  assert.deepEqual(missingNodeInputs(g,info),[]);
  info.LoraLoaderModelOnly.input.required.lora_name=[['set/a.safetensors',EXPLICIT_LORA.lora_name]];
  info.DetailerForEach.input.required.new_option=['INT'];
  info.UNETLoader.input.required.unet_name=['COMBO',{options:['krea2_raw_bf16.safetensors']}];
  delete info.ImpactSEGSOrderedFilter;
  const problems=missingNodeInputs(g,info);
  assert.ok(problems.includes('LoraLoaderModelOnly.lora_name: set/b.safetensors'));
  assert.ok(problems.some(p=>p.startsWith('DetailerForEach.new_option')));
  assert.ok(problems.includes('ImpactSEGSOrderedFilter'));
  assert.ok(!problems.some(p=>p.startsWith('UNETLoader')));
});

// The whole explicit order through the GPU service, with a fake server (no rental, no network).
function service(t,{objectInfo}){
  const root=mkdtempSync(path.join(tmpdir(),'lu-gpu-explicit-')),calls=[];
  const memo=JSON.stringify({body:body(['hanyatt fekszik','térdel'],[{by:'k',to:'p',act:'behatol',with:'pénisz',quote:'PRIVATE LINE'}])});
  const s=gpuSnapshots({root,one:sql=>sql.includes('memo_json')?{memo_json:memo}:sql.includes('beat')?{beat:'sex'}:{name:'hálószoba',text:'PRIVATE LINE',speaker:'palor',slot:'este',words:'PRIVATE'},
    models:()=>new Map(people.map(p=>[p.character_id,{...p,revision:'r'}])),
    lookup:async()=>({id:1,actual_status:'running',intended_status:'running',dph_total:2,inet_up_cost:0,inet_down_cost:0}),
    change:async()=>{},isIdle:async()=>true,gpu:{connect:async()=>({url:'http://fixture'})},wait:async()=>{},
    request:async(url,body)=>{calls.push(url);
      if(url.endsWith('/queue'))return {queue_running:[],queue_pending:[]};
      if(url.endsWith('/object_info'))return objectInfo(body);
      if(url.endsWith('/prompt'))return {prompt_id:'00000000-0000-0000-0000-000000000001'};
      if(url.includes('/history/'))return {'00000000-0000-0000-0000-000000000001':{status:{status_str:'success'},outputs:{10:{images:[{filename:'x.png',subfolder:'LivingUniverse',type:'output'}]}}}};
      if(url.includes('/view?'))return Buffer.from('png');
      throw Error('unexpected '+url);}});
  t.after(()=>{s.close();rmSync(root,{recursive:true,force:true});});
  const brief={target:'scene',character_ids:['p','k'],character_id:'k',line_id:'line',conversation_id:'conv',location_id:'loc',content_expected:'sexual_activity'};
  const bindings=people.map(p=>({character_id:p.character_id,revision_id:'r'}));
  return {s,calls,brief,bindings};
}
const serverWith=graph=>Object.fromEntries(Object.values(graph).map(n=>[n.class_type,{input:{required:Object.fromEntries(Object.keys(n.inputs).map(k=>[k,['STRING']]))}}]));

test('an explicit order is quoted for a quarter hour, sends only the finite scene, and checks the server before submitting',async t=>{
  let full=null;const f=service(t,{objectInfo:()=>full});
  const quote=await f.s.quote(f.brief,f.bindings);
  assert.equal(quote.kind,'explicit');assert.equal(quote.minutes,15);assert.equal(quote.estimated_cost_usd,.5);
  assert.match(quote.description,/aaa man lies on his back on the bed/);
  const manifest={...await f.s.prepare(f.brief,f.bindings,quote.hash),characters:f.bindings};
  assert.equal(manifest.task,'explicit_scene');assert.equal(manifest.play_target.content,'sexual_activity');
  assert.doesNotMatch(JSON.stringify(manifest),/PRIVATE/);
  assert.equal(manifest.gpu.graph[7].inputs.lora_name,EXPLICIT_LORA.lora_name);
  // A server without the face nodes: refused before /prompt, as a plain refusal (nothing billed for a picture).
  full=serverWith(manifest.gpu.graph);delete full.DetailerForEach;delete full.UltralyticsDetectorProvider;
  await assert.rejects(f.s.generate({manifest,onProviderJob:()=>{}}),e=>e.code==='PROVIDER_REJECTED'&&/DetailerForEach|Ultralytics/.test(e.message));
  assert.equal(f.calls.filter(u=>u.endsWith('/prompt')).length,0);
  full=serverWith(manifest.gpu.graph);
  const result=await f.s.generate({manifest,onProviderJob:()=>{}});
  assert.equal(result.bytes.toString(),'png');
  assert.equal(f.calls.filter(u=>u.endsWith('/prompt')).length,1);
});
