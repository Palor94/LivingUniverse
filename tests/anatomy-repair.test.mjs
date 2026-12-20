import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createRequire} from 'node:module';
import {Readable} from 'node:stream';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {repairPrompts,regionOf,installAnatomyRepair,REPAIR_STEPS} from '../app/anatomy-repair.mjs';
import {anatomyCheckAvailable} from '../app/anatomy-check.mjs';
import {localDir} from '../app/local-identity.mjs';
import {installPlayImageWorker} from '../app/play-image-worker.mjs';

const penis=(score,box)=>({label:'MALE_GENITALIA_EXPOSED',score,box});

test('repair prompts follow the scene: penetration only when the scene describes it',()=>{
  const anal=repairPrompts('Moment: x\nScene: Palor lies on his back; Pákozdi kneels and slowly penetrates Palor.\nCamera: y');
  assert.equal(anal.penetration,true);assert.match(anal.guide,/Pákozdi kneels/);
  const oral=repairPrompts('Scene: Palor kneels and takes Pákozdi in his mouth.');
  assert.equal(oral.penetration,false);assert.doesNotMatch(oral.guide,/anus/);
  for(const p of [anal.guide,anal.final])assert.match(p,/hidden by contact out of view/);
  for(const p of [anal.guide,anal.final,oral.guide,oral.final]){
    assert.match(p,/natural occlusion/);assert.doesNotMatch(p,/fully formed|exactly one penis|copying their arrangement/);
  }
  assert.doesNotMatch(repairPrompts('').guide,/Scene:/);
});

test('repair region: a square around both penises, bounded by the picture',()=>{
  const r=regionOf([penis(.7,[710,604,933,814]),penis(.3,[844,595,1206,747])],{width:1536,height:1024});
  assert.deepEqual(r,{left:651,top:398,width:614,height:614});
  assert.equal(regionOf([penis(.2,[0,0,10,10])],{width:1536,height:1024}),null);
  const edge=regionOf([penis(.9,[0,980,40,1020])],{width:1536,height:1024});assert.equal(edge.left,0);assert.equal(edge.top+edge.height,1024);
});

const available=anatomyCheckAvailable();
test('repair chain: guide then final, paste-back keeps outside pixels, misaligned and uncertain results are not used or retried',{skip:!available&&'local runtime not installed'},async()=>{
  const sharp=createRequire(path.join(localDir(),'node','package.json'))('sharp');
  const W=1536,H=1024,raw=Buffer.alloc(W*H*3);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=(y*W+x)*3;raw[o]=x%256;raw[o+1]=y%256;raw[o+2]=(x+y)%256;}
  const source=await sharp(raw,{raw:{width:W,height:H,channels:3}}).png().toBuffer();
  const region={left:651,top:397,width:614,height:614};
  const noise=await sharp(Buffer.from(Array.from({length:64*64*3},(_,i)=>(i*97)%256)),{raw:{width:64,height:64,channels:3}}).png().toBuffer();
  const one=(sql,id)=>id==='gone'?undefined:{id,kind:'image'};
  function setup({finalBytes=null,usd=0.04,failFinal=false}={}){
    const calls=[],imports=[];
    const client={projects:{estimateCost:async()=>({usd,spark:usd*200}),create:async args=>{calls.push(args);const last=calls.length===2;return {id:'p'+calls.length,waitForCompletion:async()=>{if(last&&failFinal)throw Error('socket closed');return ['https://sogni.example/'+calls.length];}};}},dispose:()=>{}};
    const repair=installAnatomyRepair({one,safeFile:async()=>source,detector:async()=>({detect:async()=>[penis(.7,[710,604,933,814]),penis(.3,[844,595,1206,747])]}),apiKey:()=>'key',
      connect:async()=>client,download:async()=>({stream:Readable.from([calls.length===1?noise:(finalBytes??await sharp(source).extract(region).resize(1024,1024).png().toBuffer())])}),
      importImage:async(png,meta)=>{imports.push({png,meta});return {media_id:'repaired-'+meta.index};}});
    return {repair,calls,imports};
  }
  const scene='Scene: Palor lies on his back and Pákozdi penetrates him.';
  for(const marks of [[],[penis(.8,[300,50,460,200])]]){
    let connections=0;
    const guarded=installAnatomyRepair({one,safeFile:async()=>source,detector:async()=>({detect:async()=>marks}),apiKey:()=>'key',connect:async()=>{connections++;}});
    const blocked=await guarded.repair({mediaId:'m1',scenePrompt:scene,characterIds:['a','b'],runId:'r',index:0});
    assert.equal(blocked.reason,'LIMITED_VISIBILITY');assert.deepEqual(blocked.steps,[]);assert.equal(connections,0);
  }
  let s=setup();let result=await s.repair.repair({mediaId:'m1',scenePrompt:scene,characterIds:['a','b'],runId:'r',index:0});
  assert.equal(result.status,'repaired');assert.equal(result.media_id,'repaired-0');assert.ok(result.ring_mad<5);
  assert.deepEqual(s.calls.map(c=>c.modelId),[REPAIR_STEPS.guide.model,REPAIR_STEPS.final.model]);
  assert.deepEqual(s.calls[0].loras,['krea2-mystic-x-v4']);assert.deepEqual(s.calls[0].loraStrengths,[0.5]);assert.equal(s.calls[0].contextImages.length,1);
  assert.equal(s.calls[1].contextImages.length,2);assert.equal(s.calls[1].disableNSFWFilter,true);
  const out=await sharp(s.imports[0].png).raw().toBuffer();assert.equal(out.subarray(0,W*3*300).equals(raw.subarray(0,W*3*300)),true);
  s=setup({finalBytes:noise});result=await s.repair.repair({mediaId:'m1',scenePrompt:scene,characterIds:['a','b'],runId:'r',index:1});
  assert.equal(result.status,'abstained');assert.equal(result.reason,'MISALIGNED');assert.equal(s.imports.length,0);
  s=setup({failFinal:true});result=await s.repair.repair({mediaId:'m1',scenePrompt:scene,characterIds:['a','b'],runId:'r',index:2});
  assert.equal(result.status,'uncertain');assert.equal(s.calls.length,2);assert.equal(s.imports.length,0);
  s=setup({usd:0.5});result=await s.repair.repair({mediaId:'m1',scenePrompt:scene,characterIds:['a','b'],runId:'r',index:3});
  assert.equal(result.status,'failed');assert.equal(result.reason,'COST_LIMIT');assert.equal(s.calls.length,0);
  result=await setup().repair.repair({mediaId:'gone',scenePrompt:scene,characterIds:['a','b'],runId:'r',index:4});assert.equal(result.reason,'SOURCE_MISSING');
});

test('snapshot orders run the repair once per variant, stop after an uncertain outcome and place the repaired picture',async()=>{
  const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT);CREATE TABLE active_media(id TEXT,kind TEXT);');
  for(const id of ['fixed-0','fixed-2'])db.prepare("INSERT INTO active_media VALUES(?,'image')").run(id);
  const one=(sql,...a)=>db.prepare(sql).get(...a),all=(sql,...a)=>db.prepare(sql).all(...a),run=(sql,...a)=>db.prepare(sql).run(...a);
  const plans=new Map(),seen=[],placed=[];let outcomes;
  const imageGeneration={capabilities:()=>({providers:[]}),view:rid=>structuredClone(plans.get(rid)),
    execute:async rid=>{plans.get(rid).status='succeeded';return imageGeneration.view(rid);},settle:async()=>{}};
  const repair={available:()=>true,repair:async({mediaId,index,characterIds,scenePrompt})=>{seen.push({mediaId,characterIds,scenePrompt});return outcomes[index];}};
  const worker=installPlayImageWorker({one,all,run,imageGeneration,sessions:{get:()=>null},playAssets:{finishJob:async args=>{placed.push(args);return {};}},playMode:{},origin:{},palor:()=>null,identity:{},repair});
  const order=(content,n,anatomy)=>{const rid=randomUUID();plans.set(rid,{run_id:rid,status:'succeeded',manifest:{model:'seedream-5-5-uncensored',prompt:'Scene: synthetic act.',characters:[{character_id:'palor'},{character_id:'partner'}]},manifest_hash:'h',outputs:Array.from({length:n},(_,i)=>({media_id:'orig-'+i,active:true}))});
    run('INSERT INTO application_settings VALUES(?,?)','play-image-order:'+rid,JSON.stringify({run_id:rid,job_id:'job',request:{target:'snapshot'},anatomy,brief:{target:'scene',content_expected:content},status:'prepared',checks:[]}));return rid;};
  const start=async rid=>{
    let csrf;plans.get(rid).status='approved';
    await worker.handle({p:'/api/play/picture-queue',req:{method:'GET'},json:v=>csrf=v.csrf});
    await worker.handle({p:'/api/play/picture-orders/'+rid+'/execute',req:{method:'POST',headers:{'x-lu-asset-csrf':csrf}},body:{manifest_hash:'h'},json:()=>{}});
    await worker.settle();
  };
  const get=async rid=>{let out;await worker.handle({p:'/api/play/picture-orders/'+rid,req:{method:'GET',headers:{}},url:new URL('http://x/'),json:v=>{out=v;}});return out;};
  try{
    outcomes=[{status:'repaired',media_id:'fixed-0'},{status:'abstained',reason:'MISALIGNED'},{status:'repaired',media_id:'fixed-2'}];
    const rid=order('sexual_activity',3);assert.equal((await get(rid)).repair_status,undefined);
    assert.equal(seen.length,0,'a status read never starts a paid repair');
    await start(rid);
    let view=await get(rid);assert.equal(view.repair_status,'done');assert.deepEqual(view.repairs.map(r=>r.status),['repaired','abstained','repaired']);
    assert.equal(seen.length,3);assert.deepEqual(seen[0].characterIds,['palor','partner']);assert.equal(seen[0].scenePrompt,'Scene: synthetic act.');
    await get(rid);await worker.settle();assert.equal(seen.length,3);
    await worker.place(rid,0);assert.equal(placed[0].media_id,'fixed-0');assert.match(placed[0].model,/anatomy repair/);
    seen.length=0;outcomes=[{status:'uncertain',reason:'PROVIDER_OUTCOME_UNKNOWN'},{status:'repaired',media_id:'fixed-2'}];
    const stopped=order('sexual_activity',2);await start(stopped);view=await get(stopped);
    assert.equal(seen.length,1);assert.deepEqual(view.repairs.map(r=>r.status),['uncertain','skipped']);
    await worker.place(stopped,1);assert.equal(placed[1].media_id,'orig-1');
    seen.length=0;
    const partial=order('sexual_activity',1,[{verdict:'partial',penises:1,men:2}]);
    await start(partial);view=await get(partial);assert.equal(view.repair_status,'done');
    assert.equal(view.repairs[0].reason,'LIMITED_VISIBILITY');assert.equal(seen.length,0);
    await worker.place(partial,0);assert.equal(placed.at(-1).media_id,'orig-0');
    outcomes=[null,{status:'repaired',media_id:'fixed-2'},null];
    const mixed=order('sexual_activity',3,[{verdict:'fewer'},{verdict:'extra'},{verdict:'partial'}]);
    await start(mixed);view=await get(mixed);
    assert.deepEqual(view.repairs.map(r=>r.status),['abstained','repaired','abstained']);
    assert.deepEqual(seen.map(item=>item.mediaId),['orig-1']);
    seen.length=0;await start(order('nudity',2));assert.equal(seen.length,0);
  }finally{db.close();}
});

test('a contact description is not necessarily penile penetration and a distant pair exceeds one crop',()=>{
  for(const scene of ["His anus is visible.","He penetrates him with a toy.","He does not penetrate him."]){
    assert.equal(repairPrompts('Scene: '+scene).penetration,false,scene);
  }
  assert.equal(regionOf([penis(.9,[10,20,110,120]),penis(.9,[1240,880,1350,980])],{width:1536,height:1024}),null);
});
