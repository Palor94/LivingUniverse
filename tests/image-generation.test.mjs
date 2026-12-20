import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createApp} from '../app/server.mjs';
import {databaseIdentity} from '../app/character-edit.mjs';
import {createWriteClient} from '../mcp/writes.mjs';
import {createCatalogue} from '../mcp/catalogue.mjs';
import {createDispatcher} from '../mcp/http-gateway.mjs';
import {generateProviderImage,GenerationError} from '../app/image-providers.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {thumbnail} from '../mcp/images.mjs';

const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=','base64');
const sha=b=>createHash('sha256').update(b).digest('hex');
async function snapshotFixture(worldProvider,options={}){
  const f=await fixture({worldProvider,...options}),[p,c]=f.bindings,lid=randomUUID(),conversation=randomUUID();f.app.db.prepare('UPDATE characters SET name=? WHERE id=?').run('Palor',p.character_id);f.app.db.prepare("INSERT INTO locations(id,name,name_key,tag_id,created_at) VALUES(?,?,'synthetic-cafe',NULL,'2026-11-17')").run(lid,'Szintetikus kávézó');f.app.db.prepare("INSERT INTO play_conversations(id,character_id,location_id,channel,world_day,slot,status,created_at,mode) VALUES(?,?,?,'in_person','2026-11-17','nap','open',?,'normal')").run(conversation,c.character_id,lid,new Date().toISOString());f.app.db.prepare('INSERT INTO play_lines VALUES(?,?,?,?,?)').run(randomUUID(),conversation,'palor','Beszélgessünk a könyvről.',new Date().toISOString());
  return {f,conversation,target:{target:'snapshot',character_id:c.character_id,location_id:lid,conversation_id:conversation}};
}
test('Seedance quotes without media, binds the chosen still and places a video for both participants',async()=>{
  function box(type,...data){const payload=Buffer.concat(data),head=Buffer.alloc(8);head.writeUInt32BE(payload.length+8);head.write(type,4,'ascii');return Buffer.concat([head,payload]);}
  const clip=Buffer.concat([box('ftyp',Buffer.from('isom0000isom')),box('moov',box('trak',box('mdia',box('hdlr',Buffer.alloc(8),Buffer.from('vide'))))),box('mdat',Buffer.from('fixture video payload'))]);
  const calls=[];
  const {f,target}=await snapshotFixture(createMockProvider(()=>({scene:'Two friends talking.',refused:false})),{generationOptions:{saveRetryMs:[],resumeDelayMs:null,video:async args=>{calls.push(args);return args.manifest?{bytes:clip,request_id:'video-fixture'}:{spark:300,usd:1.5}}}});
  try{
    const w=f.app.playImageWorker,g=f.app.imageGeneration;
    assert.equal((await w.context(target)).video.frames.length,0);
    const still=await w.prepare({...target,request_key:'still_for_video_1',max_estimated_capacity_units:3});
    await f.approve(still.plan);await g.execute(still.run_id);await g.settle();await w.place(still.run_id,0);
    const ctx=await w.context(target);assert.equal(ctx.video.frames.length,1);
    await assert.rejects(w.prepare({...target,request_key:'video_wrong_frame',video_frame:randomUUID()}));
    const order=await w.prepare({...target,request_key:'video_fixture_001',video_frame:still.run_id});
    assert.equal(calls.length,1);assert.equal(calls[0].bytes,undefined);assert.equal(order.plan.manifest.video_quote.usd,1.5);
    await assert.rejects(g.execute(order.run_id),{code:'APPROVAL_REQUIRED'});
    await g.decide(order.run_id,{decision:'approve',manifest_hash:order.plan.manifest_hash,acknowledge_external_upload_and_cost:true},'owner');
    await g.execute(order.run_id);await g.settle();
    const result=g.view(order.run_id);assert.equal(result.status,'succeeded',result.error_detail);assert.deepEqual(calls[1].bytes,png);
    const placed=await w.place(order.run_id,0);assert.equal(placed.selected.kind,'video');
    const line=f.app.db.prepare('SELECT kind,media_id FROM play_line_scene WHERE line_id=?').get(ctx.brief.line_id);
    assert.equal(line.kind,'video');assert.equal(line.media_id,placed.selected.media_id);
    assert.equal(f.app.db.prepare('SELECT count(*) n FROM depictions WHERE media_id=?').get(line.media_id).n,2);
    assert.equal((await w.context(target)).video.frames.length,1);
  }finally{await f.close()}
});
test('desktop GPU snapshot uses separate models, starts once, places on the frozen line and stops its own idle instance',async()=>{
  const {gpuSnapshots}=await import('../app/gpu-snapshots.mjs');
  const proxy={}, {f,target}=await snapshotFixture(null,{generationOptions:{snapshots:proxy,saveRetryMs:[],resumeDelayMs:null}});
  const db=f.app.db,one=(s,...a)=>db.prepare(s).get(...a),changes=[],sent=[],ticket=randomUUID();
  let running=false;
  const service=gpuSnapshots({root:f.dataDir,one,models:()=>new Map(f.bindings.map((b,i)=>[b.character_id,{revision:b.revision_id,trigger:'fixture'+i+' man',lora_name:'test/'+i+'.safetensors',strength_model:1}])),
    lookup:async()=>({id:5,actual_status:running?'running':'exited',intended_status:running?'running':'stopped',dph_total:1.77,inet_up_cost:.01,inet_down_cost:.01}),
    gpu:{connect:async()=>({url:'http://fixture'})},change:async(id,state)=>{changes.push(state);running=state==='running'},isIdle:async()=>true,wait:async()=>{},
    request:async(url,body)=>{
      if(url.endsWith('/queue'))return {queue_running:[],queue_pending:[]};
      if(url.endsWith('/prompt')){sent.push(body.prompt);return {prompt_id:ticket}}
      if(url.includes('/history/'))return {[ticket]:{status:{status_str:'success'},outputs:{10:{images:[{filename:'test.png',subfolder:'',type:'output'}]}}}};
      if(url.includes('/view?'))return png;throw Error(url);
    }});
  Object.assign(proxy,service);
  try{
    const worker=f.app.playImageWorker,ctx=await worker.context(target);assert.ok(ctx.gpu.hash,ctx.gpu.reason);
    assert.deepEqual(changes,[]);assert.equal(ctx.gpu.scene.place,'cafe');
    // Owner 2026-12-03: explicit scenes get their own graph (gpu-explicit.mjs); a transparent cut-out still does not.
    assert.equal(ctx.gpu.kind,'clothed');
    const explicit=await service.quote({...ctx.brief,content_expected:'sexual_activity'},ctx.characters);
    assert.equal(explicit.kind,'explicit');assert.doesNotMatch(explicit.description,/Beszélgessünk/);
    await assert.rejects(service.quote({...ctx.brief,composition:'cutout'},ctx.characters));
    await assert.rejects(worker.prepare({...target,request_key:'gpu_stale_01',gpu_quote:'0'.repeat(64),output_count:1}));
    const order=await worker.prepare({...target,request_key:'gpu_fixture_01',gpu_quote:ctx.gpu.hash,output_count:1});
    assert.equal(order.plan.manifest.characters[0].references.length,0);
    await assert.rejects(f.app.imageGeneration.execute(order.run_id),{code:'APPROVAL_REQUIRED'});
    await f.app.imageGeneration.decide(order.run_id,{decision:'approve',manifest_hash:order.plan.manifest_hash,acknowledge_external_upload_and_cost:true},'local-creator');
    let answer;
    await worker.handle({p:'/api/play/picture-orders/'+order.run_id+'/execute',req:{method:'POST',headers:{'x-lu-asset-csrf':ctx.csrf}},body:{manifest_hash:order.plan.manifest_hash},json:x=>{answer=x}});
    assert.equal(answer.plan?.status,'running',answer.error);
    // The local review and placement can outlive the generation job.
    await worker.settle();
    assert.equal(worker.isBusy(),false);
    const done=worker.view(order.run_id);assert.equal(done.status,'placed',done.plan.error_detail||done.status);
    assert.equal(one('SELECT media_id FROM play_line_scene WHERE line_id=?',ctx.brief.line_id).media_id,done.selected.placed.placed_media_id);
    assert.equal(sent.length,1);assert.equal(f.calls(),0);assert.doesNotMatch(JSON.stringify(sent),/Beszélgessünk|PRIVATE ADMIN/);
    assert.deepEqual(sent[0][20].inputs.model,sent[0][30].inputs.model);
    assert.notEqual(sent[0][20].inputs.lora_name,sent[0][30].inputs.lora_name);
    assert.deepEqual(changes,['running','stopped']);
  }finally{service.close();await f.close()}
});
test('snapshot orders freeze the current participant-only scene, bind both approved identities and place only after explicit selection',async()=>{
  const asked=[],grok=createMockProvider(request=>{asked.push(request);return {scene:'Palor and the synthetic friend sit at a cafe table, a book open between them.',refused:false};});
  const {f,conversation,target}=await snapshotFixture(grok);try{
    const context=await f.app.playImageWorker.context(target);assert.equal(context.characters.length,2);assert.equal(JSON.stringify(context).includes('PRIVATE ADMIN SECRET'),false);assert.match(context.brief.prompt,/Beszélgessünk a könyvről/);assert.equal(asked.length,0);
    // Owner 2026-11-30: the Sogni order carries Grok's scene description, never the raw lines.
    const before=f.app.db.prepare('SELECT * FROM canon').all(),order=await f.app.playImageWorker.prepare({...target,request_key:'snapshot_fixture_001',max_estimated_capacity_units:3});assert.equal(order.plan.manifest.play_target.conversation_id,conversation);assert.equal(f.calls(),0);
    assert.equal(asked.length,1);assert.match(asked[0].user,/Beszélgessünk a könyvről/);assert.match(order.plan.manifest.prompt,/Scene: Palor and the synthetic friend sit at a cafe table/);assert.doesNotMatch(order.plan.manifest.prompt,/Beszélgessünk a könyvről|latest lines/);await f.approve(order.plan);await f.app.imageGeneration.execute(order.run_id);await f.app.imageGeneration.settle();assert.equal(f.app.playImageWorker.view(order.run_id).status,'prepared');
    const result=await f.app.playImageWorker.place(order.run_id,0);assert.equal(result.status,'placed');assert.equal(result.selected.status,'done');
    assert.equal(f.app.db.prepare('SELECT location_id FROM media_locations WHERE media_id=?').get(result.selected.placed.placed_media_id).location_id,target.location_id);
    assert.equal(f.calls(),1);assert.equal(f.app.db.prepare("SELECT COUNT(*) n FROM play_inserts WHERE kind='scene'").get().n,1);await f.app.playImageWorker.place(order.run_id,0);assert.equal(f.app.db.prepare("SELECT COUNT(*) n FROM play_inserts WHERE kind='scene'").get().n,1);assert.deepEqual(f.app.db.prepare('SELECT * FROM canon').all(),before);
  }finally{await f.close();}
});
test('Sogni freezes only bounded visual facts and recommends the exact previously reviewed reference by choice',async()=>{
  const asked=[],{f,target}=await snapshotFixture(createMockProvider(r=>{asked.push(r);return {scene:'Two adults sitting.',refused:false};}));
  try{
    const {db,playImageWorker:w,imageGeneration:g}=f.app,{character_id:cid,revision_id,reference_ids:[mid]}=f.bindings[0];
    const other=randomUUID(),ref={media_id:mid,role:'face',sha256:sha(png)};
    db.prepare('UPDATE canon SET references_json=?,appearance=? WHERE id=?').run(JSON.stringify([ref,{...ref,reference_id:other}]),'Magasság 182 cm. Barna szem.',revision_id);
    db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+cid,JSON.stringify({values:{
      appearance_detail:{kind:'fact',visibility:'creator',value:'Szemszíne kék. Magasság 1,87 m. Titkos szöveg. [Javaslat] Zöld szem.'},
      appearance_summary:{kind:'fact',visibility:'public',value:'Fekete haj. Magasság 178 cm.'},
      goals:{kind:'fact',visibility:'creator',value:'Szürke haj. Titkos cél.'}
    }}));
    const before=db.prepare('SELECT * FROM canon').all(),preview=await w.context(target);
    const {visual_profile}=preview.visual_inputs[0];
    assert.deepEqual(visual_profile.facts,{eyes:{value:'blue',source:'creator'},height:{value:187,source:'creator'},hair:{value:'black',source:'profile'}});
    assert.deepEqual(visual_profile.conflicts.sort(),['eyes','height']);
    assert.doesNotMatch(JSON.stringify(preview),/Titkos/);
    const generic=await f.prepare('sogni_generic_visual_test',{provider:'sogni',characters:[{...f.bindings[0],reference_ids:[other]},f.bindings[1]]});
    assert.equal(generic.manifest.characters[0].visual_profile,undefined);
    assert.doesNotMatch(generic.manifest.provider_prompt,/Titkos|187 cm/);
    await f.approve(generic);await g.execute(generic.run_id);await g.settle();
    const feedback={run_id:generic.run_id,media_id:g.view(generic.run_id).outputs[0].media_id,decision:'approved',face_verdict:'matches',body_verdict:'matches'};
    await f.call('submit_generation_feedback',{...feedback,request_key:'visual_test_votes_1',character_id:cid});
    await f.call('submit_generation_feedback',{...feedback,request_key:'visual_test_votes_2',character_id:target.character_id,body_verdict:'mismatch',notes:'Túl nagy a hasa. Titkos értékelés.'});
    const next=await w.context(target),[p,c]=next.visual_inputs;
    assert.deepEqual(next.characters[0].reference_ids,[mid]);
    assert.equal(p.alternative?.both,1);assert.deepEqual(p.alternative.ids,[other]);
    assert.equal(c.track.face,1);assert.equal(c.track.body_errors,1);assert.deepEqual(c.track.issues,['belly']);
    assert.doesNotMatch(JSON.stringify(next),/Titkos/);
    const choice={character_id:cid,revision_id,ids:[other]};
    const make=choice=>w.prepare({...target,request_key:randomUUID(),max_estimated_capacity_units:3,reference_choices:[choice]});
    await assert.rejects(make({...choice,revision_id:randomUUID()}),{code:'STALE_REFERENCE'});
    assert.equal(asked.length,0);
    const {plan:{manifest}}=await make(choice);
    assert.deepEqual(manifest.characters[0].visual_profile,visual_profile);
    assert.equal(manifest.characters[0].references[0].reference_id,other);
    assert.match(manifest.provider_prompt,/height 187 cm/);assert.match(manifest.provider_prompt,/eyes blue/);
    assert.doesNotMatch(JSON.stringify(asked),/Titkos|187 cm|1,87 m|eyes blue/);
    assert.doesNotMatch(JSON.stringify(manifest),/Titkos/);
    assert.deepEqual(db.prepare('SELECT * FROM canon').all(),before);
  }finally{await f.close();}
});
test('Sogni files every variant at the original conversation location before selection',async()=>{
  const second=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const {f,target,conversation}=await snapshotFixture(null,{generate:async()=>({outputs:[{bytes:png},{bytes:second}],request_id:'fixture_batch'})});
  try{
    const db=f.app.db,other=randomUUID();
    db.prepare("INSERT INTO locations(id,name,name_key,created_at) VALUES(?,'Other','other',?)").run(other,new Date().toISOString());
    const plan=await f.prepare('scene_catalogue_fixture',{provider:'sogni',output_count:2,play_target:target});
    await f.approve(plan);
    db.prepare('UPDATE play_conversations SET location_id=? WHERE id=?').run(other,conversation);
    await f.app.imageGeneration.execute(plan.run_id);
    await f.app.imageGeneration.settle();
    const result=f.app.imageGeneration.view(plan.run_id);
    assert.equal(result.status,'succeeded');
    assert.equal(result.outputs.length,2);
    for(const {media_id} of result.outputs){
      assert.equal(db.prepare('SELECT location_id FROM media_locations WHERE media_id=?').get(media_id).location_id,target.location_id);
      assert.equal(db.prepare('SELECT complete FROM media_categorization WHERE media_id=?').get(media_id).complete,1);
      for(const c of plan.manifest.characters)assert.ok(db.prepare('SELECT 1 FROM depictions WHERE media_id=? AND character_id=?').get(media_id,c.character_id));
    }
    const again=await f.prepare('scene_catalogue_repeat',{provider:'sogni',output_count:2,play_target:{...target,location_id:other}});
    await f.approve(again);
    await f.app.imageGeneration.execute(again.run_id);
    await f.app.imageGeneration.settle();
    assert.equal(f.app.imageGeneration.view(again.run_id).status,'succeeded');
    for(const {media_id} of result.outputs){
      assert.equal(db.prepare('SELECT location_id FROM media_locations WHERE media_id=?').get(media_id).location_id,target.location_id);
      assert.equal(db.prepare('SELECT location_id FROM media_location_links WHERE media_id=?').get(media_id).location_id,other);
    }
  }finally{await f.close();}
});

test('observation pictures bind only the witnessed adults and require a new quote and explicit approval',async t=>{
  const estimates=[],submitted=[];
  const f=await fixture({
    worldClock:()=>new Date('2026-12-13T10:00:00'),
    worldProvider:createMockProvider(()=>assert.fail('observations must not request dialogue')),
    estimate:async({manifest})=>{estimates.push(manifest);return {source:'sogni',capacity_units:1,usd:0.1};},
    generate:async({manifest})=>{submitted.push(manifest);return {bytes:png,request_id:'observed_fixture'};}
  });
  t.after(()=>f.close());
  const {db,playMode,playImageWorker:worker}=f.app,player=randomUUID(),place=randomUUID();
  db.prepare("INSERT INTO characters(id,name,notes,created_at) VALUES(?,'Palor','','2026-12-13')").run(player);
  db.prepare("INSERT INTO locations(id,name,name_key,created_at) VALUES(?,'Café','cafe','2026-12-13')").run(place);
  const canon=db.prepare('SELECT * FROM canon').all(),ids=f.bindings.map(b=>b.character_id);
  for(const id of ids)db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+id,
    JSON.stringify({version:1,values:{goals:{value:'Olvasni.',visibility:'creator',source:'fixture'}},history:[],proposals:[]}));
  const event=randomUUID(),payload=people=>JSON.stringify({slot:'reggel',character_ids:people,location_id:place});
  db.prepare("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES(?,'2026-12-13','everyday','applied','Olvasás','Ketten olvasnak.',?,'fixture','2026-12-13')").run(event,payload(ids));
  const targetForMoment=async()=>{
    const current=await (await fetch(f.base+'/api/play/observe/'+ids[0])).json();
    assert.equal(current.picture,true,JSON.stringify(current));
    return {target:'observation',character_id:ids[0],observation_id:current.observation_id};
  };
  const target=await targetForMoment();
  const base=f.base+'/api/play/picture-orders';
  const preview=await (await fetch(base+'?'+new URLSearchParams(target))).json();
  assert.deepEqual(preview.characters.map(c=>c.character_id),ids);
  assert.equal(preview.video,undefined);assert.equal(preview.gpu,undefined);
  const post=async(path,body,expected=200,csrf=preview.csrf)=>{
    const r=await fetch(base+path,{method:'POST',headers:{Origin:f.base,'Content-Type':'application/json','X-LU-Asset-CSRF':csrf},body:JSON.stringify(body)});
    const data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return data;
  };
  const args={...target,request_key:randomUUID(),output_count:1,max_estimated_capacity_units:3};
  await post('',args,403,'');
  for(const extra of [{prompt:'different moment'},{location_id:place},{outfit:'nude'},{conversation_id:randomUUID()},{video_frame:randomUUID()}])
    await post('',{...args,...extra},400);
  const changeSummary=db.prepare('UPDATE world_events SET summary=? WHERE id=?');
  changeSummary.run('Elindultak.',event);await post('',args,409);changeSummary.run('Ketten olvasnak.',event);
  const brief=playMode.observationBrief,pair=await brief(target);
  for(const change of [{character_ids:[ids[0],player]},{character_ids:[ids[0],ids[0]]},{content_expected:'nudity'}]){
    playMode.observationBrief=async()=>({...pair,...change});await post('',args,409);
  }
  playMode.observationBrief=brief;
  const order=await post('',args),prefix='/'+order.run_id;
  assert.equal(order.job_id,null);assert.equal((await post('',args)).run_id,order.run_id);
  assert.equal(order.plan.manifest.play_target.observation_id,target.observation_id);
  assert.match(order.plan.manifest.provider_prompt,/Ketten olvasnak/);
  await assert.rejects(f.app.imageGeneration.prepare({request_key:randomUUID(),provider:'sogni',characters:f.bindings,
    prompt:'A different scene.',play_target:order.plan.manifest.play_target}),{code:'INVALID_ARGUMENT'});
  assert.deepEqual(order.plan.manifest.characters.map(b=>b.character_id),ids);
  assert.doesNotMatch(JSON.stringify(order.plan.manifest),/Palor|PRIVATE ADMIN/);
  const old={manifest_hash:order.plan.manifest_hash};
  assert.equal((await post(prefix+'/approve',{...old,acknowledge_external_upload_and_cost:true},409)).code,'ESTIMATE_REQUIRED');
  await post(prefix+'/estimate',old,403);
  assert.equal(estimates.length,0);assert.equal(submitted.length,0);
  const quoted=await post(prefix+'/estimate',{...old,acknowledge_external_upload:true});
  const frozen={manifest_hash:quoted.plan.manifest_hash};
  await post(prefix+'/approve',{...old,acknowledge_external_upload_and_cost:true},409);
  await post(prefix+'/approve',frozen,403);await post(prefix+'/execute',frozen,403);
  await post(prefix+'/approve',{...frozen,acknowledge_external_upload_and_cost:true});
  await post(prefix+'/execute',frozen);await f.app.imageGeneration.settle();
  const selected=await post(prefix+'/select',{...frozen,index:0}),mid=selected.selected.media_id;
  assert.equal(selected.status,'placed');assert.equal(estimates.length,1);assert.equal(submitted.length,1);
  assert.deepEqual(db.prepare('SELECT character_id FROM depictions WHERE media_id=?').all(mid).map(r=>r.character_id).sort(),[...ids].sort());
  assert.equal(db.prepare('SELECT location_id FROM media_locations WHERE media_id=?').get(mid).location_id,place);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM play_line_scene').get().n,0);
  assert.deepEqual(db.prepare('SELECT * FROM canon').all(),canon);
  assert.deepEqual((await worker.context(target)).runs.map(r=>r.run_id),[order.run_id]);
  db.prepare("UPDATE world_events SET summary='Zuhanyozik.',payload_json=? WHERE id=?").run(payload([ids[0]]),event);
  const solo=await targetForMoment();
  assert.deepEqual((await worker.context(solo)).runs,[]);
  const one=await post('',{...args,...solo,request_key:randomUUID()});
  assert.deepEqual(one.plan.manifest.characters.map(c=>c.character_id),[ids[0]]);
  assert.match(one.plan.manifest.prompt,/Faces only/);
  assert.doesNotMatch(one.plan.manifest.prompt,/Zuhanyozik/);
  db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,width,height,updated_at,missing,outfit) VALUES(?,?,'alap','adult_0.png',?,?,1,1,'2026-12-13',0,'nude')").run(randomUUID(),ids[0],sha(png),png.length);
  db.prepare("INSERT INTO play_content VALUES(?,'nudity','2026-12-13')").run(f.bindings[0].reference_ids[0]);
  await assert.rejects(worker.context(solo),{code:'REFERENCE_NOT_APPROVED'});
  db.prepare("UPDATE play_content SET level='non_intimate' WHERE media_id=?").run(f.bindings[0].reference_ids[0]);
  db.prepare('INSERT INTO depictions VALUES(?,?)').run(f.bindings[0].reference_ids[0],player);
  await assert.rejects(worker.context(solo),{code:'REFERENCE_NOT_APPROVED'});
  assert.equal(estimates.length,1);assert.equal(submitted.length,1);
});

test('a snapshot order stops without a Sogni plan when Grok gives no scene description; the dialogue is never sent instead',async()=>{
  for(const grok of [null,createMockProvider(()=>({note:'no scene'}))]){
    const {f,target}=await snapshotFixture(grok);try{
      await assert.rejects(f.app.playImageWorker.prepare({...target,request_key:'snapshot_fixture_002',max_estimated_capacity_units:3}),error=>error.status>=400&&/jelenetleírás nem készült el/.test(error.message));
      assert.equal(f.app.db.prepare('SELECT COUNT(*) n FROM image_generation_runs').get().n,0);assert.equal(f.calls(),0);
    }finally{await f.close();}
  }
});
test('a refusal in the talk stops a flirt or intimate snapshot before any Sogni plan',async()=>{
  const {f,target}=await snapshotFixture(createMockProvider(()=>({scene:'Synthetic scene.',refused:true})));try{
    await assert.rejects(f.app.playImageWorker.prepare({...target,request_key:'snapshot_fixture_003',max_estimated_capacity_units:3}),error=>error.status===409&&/elutasítás vagy ellenállás/.test(error.message));
    assert.equal(f.app.db.prepare('SELECT COUNT(*) n FROM image_generation_runs').get().n,0);assert.equal(f.calls(),0);
  }finally{await f.close();}
});
test('desktop scoped session binds verified provider estimates, authenticates approval and reserves before dispatch',async()=>{
  const f=await fixture({estimate:async()=>({source:'sogni',capacity_units:2,usd:0.01,spark:null})});try{
    const plan=await f.prepare('scoped_generation_fixture',{provider:'sogni',max_estimated_capacity_units:3});const quoted=await f.app.imageGeneration.estimateRun(plan.run_id,{manifest_hash:plan.manifest_hash,acknowledge_external_upload:true},'fixture-owner');
    const context=await(await fetch(f.base+'/api/generation-sessions')).json(),post=async(path,body,csrf=context.csrf)=>{const response=await fetch(f.base+'/api/generation-sessions'+path,{method:'POST',headers:{Origin:f.base,'Content-Type':'application/json','X-LU-Generation-CSRF':csrf},body:JSON.stringify(body)});return {status:response.status,value:await response.json()};};
    const scope={run_ids:[plan.run_id],expires_at:new Date(Date.now()+1800000).toISOString(),max_images:1,max_capacity_units:3,max_usd:0.02};assert.equal((await post('',scope,'wrong')).status,403);const session=(await post('',scope)).value;assert.equal(f.calls(),0);
    assert.equal((await post('/'+session.id+'/execute',{run_id:plan.run_id})).value.code,'SESSION_EXPIRED');assert.equal(f.calls(),0);await post('/'+session.id+'/approve',{scope_hash:session.scope_hash,acknowledge_external_upload_and_cost:true});assert.equal(f.calls(),0);
    assert.equal((await post('/'+session.id+'/execute',{run_id:plan.run_id})).status,200);await f.app.imageGeneration.settle();assert.equal(f.calls(),1);assert.equal(f.app.imageGeneration.view(plan.run_id).status,'succeeded');assert.equal(f.app.generationSessions.get(session.id).reservations[0].manifest_hash,quoted.manifest_hash);await post('/'+session.id+'/revoke',{});assert.equal(f.app.generationSessions.get(session.id).reservations.length,1);
  }finally{await f.close();}
});
test('two outputs recover partial registration locally, preserve variant feedback, protect any promoted variant and restore receipts',async()=>{
  const second=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'),f=await fixture({generate:async()=>({outputs:[{bytes:png},{bytes:second}],request_id:'fixture_batch'})});
  try{const before=f.app.db.prepare('SELECT * FROM canon').all(),plan=await f.prepare('batch_reference_fixture',{provider:'sogni',output_count:2});assert.equal(plan.manifest.n,2);await f.approve(plan);
    f.app.db.exec("CREATE TRIGGER fail_second BEFORE INSERT ON image_generation_output_items WHEN NEW.item_index=1 BEGIN SELECT RAISE(ABORT,'fixture'); END;");await f.call('execute_image_generation',{run_id:plan.run_id});await f.app.imageGeneration.settle();assert.equal(f.app.imageGeneration.view(plan.run_id).status,'generated');assert.equal(f.app.imageGeneration.view(plan.run_id).outputs.length,1);f.app.db.exec('DROP TRIGGER fail_second');
    await f.call('execute_image_generation',{run_id:plan.run_id});await f.app.imageGeneration.settle();const result=f.app.imageGeneration.view(plan.run_id);assert.equal(result.status,'succeeded',JSON.stringify(result.events));assert.equal(result.outputs.length,2);assert.equal(f.calls(),1);assert.notEqual(result.outputs[0].media_id,result.outputs[1].media_id);assert.deepEqual(f.app.db.prepare('SELECT * FROM canon').all(),before);
    await f.call('submit_generation_feedback',{request_key:'variant_feedback_fixture',run_id:plan.run_id,media_id:result.outputs[1].media_id,character_id:f.bindings[0].character_id,decision:'unreviewed',face_verdict:'uncertain',body_verdict:'unknown'});
    const snapshot=await(await fetch(f.base+'/api/export')).json();assert.equal(snapshot.image_generation_output_items.length,2);
    const c=f.bindings[0];f.app.db.prepare('INSERT INTO canon VALUES(?,?,?,?,?,?,?)').run(randomUUID(),c.character_id,c.revision_id,'Approved output',JSON.stringify([{media_id:result.outputs[1].media_id,role:'face',sha256:sha(second)}]),'Explicit fixture approval',new Date().toISOString());assert.equal((await f.privateCall(plan.run_id,'withdraw',{manifest_hash:plan.manifest_hash})).value.code,'CANON_REFERENCE_PROTECTED');assert.ok(f.app.imageGeneration.view(plan.run_id).outputs.every(output=>output.active));
  }finally{await f.close();}
});
async function fixture({generate,clock,estimate,worldProvider,worldClock,importTestOptions,generationOptions={saveRetryMs:[],resumeDelayMs:null}}={}){
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'lu-generation-')),root=path.join(temp,'media'),dataDir=path.join(temp,'data');await fs.mkdir(root);await fs.mkdir(dataDir);
  const database=path.join(dataDir,'universe.sqlite'),config={enabled:true,token:randomBytes(32).toString('hex'),origin:'https://laptop.example.ts.net',login:'creator@example.test',approval_mode:'trusted',database_id:databaseIdentity(database)};
  let calls=0;const options={root,dataDir,mcpWrites:config,privateAccess:{enabled:true,origin:config.origin,login:config.login},imageGeneration:{providers:{xai:{enabled:true,model:'grok-imagine-image-2.0',estimated_cost_usd:0.1},openai:{enabled:true,model:'gpt-image-2.5-sunburst'},sogni:{enabled:true,model:'krea-identity-edit'}}},generationTestOptions:{env:{XAI_API_KEY:'fixture-key',OPENAI_API_KEY:'fixture-openai',SOGNI_API_KEY:'fixture-sogni'},availability:async()=> 'local',...(clock?{clock}:{}),generate:async args=>{calls++;return generate?generate(args):{bytes:png,request_id:'fixture_request',usage:{total_tokens:10},revised_prompt:null};}}};
  if(estimate)options.generationTestOptions.estimate=estimate;
  if(importTestOptions)options.importTestOptions=importTestOptions;
  Object.assign(options.generationTestOptions,generationOptions);
  if(worldProvider!==undefined)options.worldProvider=worldProvider;
  if(worldClock)options.worldClock=worldClock;
  const app=await createApp(options);await new Promise(r=>app.server.listen(0,'127.0.0.1',r));await new Promise(r=>app.privateServer.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+app.server.address().port,remote='http://127.0.0.1:'+app.privateServer.address().port,writeConfig=path.join(dataDir,'mcp-writes.json');await fs.writeFile(writeConfig,JSON.stringify({...config,app_url:base}));const writer=await createWriteClient({database,writeConfig});
  const call=async(name,args)=>(await writer.call(name,args)).data;
  const bindings=[];
  for(let i=0;i<2;i++){const cid=randomUUID(),mid=randomUUID(),revision=randomUUID(),name='adult_'+i+'.png';await fs.writeFile(path.join(root,name),png);app.db.prepare('INSERT INTO characters(id,name,notes,created_at) VALUES(?,?,?,?)').run(cid,'Adult '+i,'PRIVATE ADMIN SECRET',new Date().toISOString());app.db.prepare('INSERT INTO media VALUES(?,?,?,?,?,?,?)').run(mid,name,'','image',png.length,new Date().toISOString(),new Date().toISOString());app.db.prepare('INSERT INTO depictions VALUES(?,?)').run(mid,cid);app.db.prepare('INSERT INTO canon VALUES(?,?,?,?,?,?,?)').run(revision,cid,null,'Approved adult appearance '+i,JSON.stringify([{media_id:mid,role:i?'body':'face',sha256:sha(png)}]),'Human fixture approval',new Date().toISOString());bindings.push({character_id:cid,revision_id:revision,reference_ids:[mid]});}
  const identity={'Tailscale-User-Login':config.login},session=await (await fetch(remote+'/api/session',{headers:identity})).json();
  const privateCall=async(rid,suffix,body,overrides={})=>{const response=await fetch(remote+'/api/image-generation/'+rid+(suffix?'/'+suffix:''),body===undefined?{headers:identity}:{method:'PUT',headers:{...identity,Origin:config.origin,'X-LU-CSRF':session.csrf,'Content-Type':'application/json',...overrides},body:JSON.stringify(body)});return {status:response.status,value:await response.json()};};
  const prepare=(request_key='generation_fixture_0001',extra={})=>call('prepare_image_generation',{request_key,provider:'xai',prompt:'Both adults reading in the morning.',characters:bindings,...extra});
  const approve=p=>privateCall(p.run_id,'decision',{decision:'approve',manifest_hash:p.manifest_hash,acknowledge_external_upload_and_cost:true});
  return {app,root,dataDir,options,base,remote,config,database,writer,call,bindings,prepare,approve,privateCall,calls:()=>calls,close:async()=>{if(app.db.isOpen)await app.close();await fs.rm(temp,{recursive:true,force:true});}};
}

test('reference-conditioned run: private approval, exact multi-character manifest, async receipt, both MCP transports, rollback and restore',async()=>{
  let release;const gate=new Promise(r=>release=r);const f=await fixture({generate:async()=>{await gate;return {bytes:png,request_id:'fixture_request',usage:{total_tokens:10},revised_prompt:null};}});let reader;
  try{
    const canon=f.app.db.prepare('SELECT * FROM canon').all(),cap=await f.call('get_image_generation_capabilities',{});assert.equal(cap.providers[0].available,true);assert.equal(cap.host_attachment_byte_handoff,'unverified');
    const plan=await f.prepare();assert.equal(plan.status,'pending');assert.equal((await f.prepare()).run_id,plan.run_id);assert.equal(plan.manifest.characters[1].references[0].input_index,2);assert.equal(JSON.stringify(plan).includes('PRIVATE ADMIN SECRET'),false);assert.equal(f.calls(),0);
    await assert.rejects(f.prepare('generation_fixture_0001',{prompt:'Changed request'}),{code:'IDEMPOTENCY_CONFLICT'});
    await assert.rejects(f.call('execute_image_generation',{run_id:plan.run_id}),{code:'APPROVAL_REQUIRED'});
    assert.equal((await f.privateCall(plan.run_id,'decision',{decision:'approve',manifest_hash:plan.manifest_hash,acknowledge_external_upload_and_cost:true},{'X-LU-CSRF':'wrong'})).status,403);
    assert.equal((await f.privateCall(plan.run_id,'decision',{decision:'approve',manifest_hash:plan.manifest_hash,acknowledge_external_upload_and_cost:true},{Origin:'https://evil.example'})).status,403);
    assert.equal((await f.privateCall(plan.run_id,'decision',{decision:'approve',manifest_hash:plan.manifest_hash,acknowledge_external_upload_and_cost:true},{'Tailscale-User-Login':'other@example.test'})).status,403);
    assert.equal((await f.privateCall(plan.run_id,'decision',{decision:'approve',manifest_hash:plan.manifest_hash})).value.code,'APPROVAL_REQUIRED');
    assert.equal((await fetch(f.remote+'/image-generation/'+plan.run_id)).status,403);
    assert.equal((await f.approve(plan)).value.status,'approved');
    assert.equal((await f.call('execute_image_generation',{run_id:plan.run_id})).status,'running');assert.equal((await f.call('execute_image_generation',{run_id:plan.run_id})).status,'running');assert.equal(f.calls(),1);
    const refreshed=await createWriteClient({database:f.database,writeConfig:path.join(f.dataDir,'mcp-writes.json')});assert.equal(refreshed.generationAvailable,true);assert.equal((await refreshed.call('get_image_generation',{run_id:plan.run_id})).data.status,'running');
    release();await f.app.imageGeneration.settle();const finished=await f.call('get_image_generation',{run_id:plan.run_id});assert.equal(finished.status,'succeeded');assert.equal(finished.output.sha256,sha(png));assert.equal(finished.output.size,png.length);assert.equal(finished.canon_approved,false);assert.equal(f.app.db.prepare('SELECT COUNT(*) n FROM depictions WHERE media_id=?').get(finished.output.media_id).n,2);
    await f.call('execute_image_generation',{run_id:plan.run_id});assert.equal(f.calls(),1);assert.deepEqual(f.app.db.prepare('SELECT * FROM canon').all(),canon);
    reader=await createCatalogue({database:f.database,mediaRoot:f.root});const dispatch=createDispatcher({catalogue:reader,refreshWriter:async()=>f.writer});const listed=await dispatch({jsonrpc:'2.0',id:1,method:'tools/list'});assert.ok(listed.result.tools.some(t=>t.name==='prepare_image_generation'));assert.ok(listed.result.tools.some(t=>t.name==='list_characters'));const checked=await dispatch({jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'get_image_generation',arguments:{run_id:plan.run_id}}});assert.equal(checked.result.structuredContent.output.media_id,finished.output.media_id);
    const withdrawn=await f.privateCall(plan.run_id,'withdraw',{manifest_hash:plan.manifest_hash});assert.equal(withdrawn.status,200);assert.equal(withdrawn.value.output.active,false);assert.equal(withdrawn.value.status,'withdrawn');assert.equal(f.app.db.prepare('SELECT COUNT(*) n FROM image_generation_outputs').get().n,1);assert.deepEqual(f.app.db.prepare('SELECT * FROM canon').all(),canon);
    const snapshot=await (await fetch(f.base+'/api/export')).json(),restored=await createApp({root:f.root,dataDir:path.join(f.dataDir,'restore')});try{await new Promise(r=>restored.server.listen(0,'127.0.0.1',r));const response=await fetch('http://127.0.0.1:'+restored.server.address().port+'/api/restore',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot)});assert.equal(response.status,200,await response.clone().text());for(const table of ['image_generation_runs','image_generation_outputs','image_generation_events'])assert.deepEqual(restored.db.prepare('SELECT * FROM '+table).all(),f.app.db.prepare('SELECT * FROM '+table).all());}finally{await restored.close();}
  }finally{release();reader?.close();await f.close();}
});

test('Seedream generation records payload-free timing boundaries and survives unavailable metrics',async()=>{
  let submits=0;
  const client={dispose(){},projects:{
    estimateCost:async()=>({spark:2,usd:0.01}),
    create:async()=>({id:'project_'+(++submits),waitForCompletion:async()=>['fixture-result']})
  }};
  const f=await fixture({
    estimate:async()=>({source:'sogni',capacity_units:2,usd:0.01,spark:2}),
    generate:args=>generateProviderImage({...args,sogniOptions:{connect:async()=>client,download:async()=>({stream:[png]})}})
  });
  try{
    f.options.imageGeneration.providers.sogni.model='seedream-5-5-uncensored';
    const generation=f.app.imageGeneration;
    async function run(key){
      const plan=await f.prepare(key,{provider:'sogni',max_estimated_capacity_units:3});
      const quoted=await generation.estimateRun(plan.run_id,{manifest_hash:plan.manifest_hash,acknowledge_external_upload:true},'test');
      await f.approve(quoted);
      await generation.execute(plan.run_id);
      await generation.settle();
      const saved=generation.view(plan.run_id);
      assert.equal(saved.status,'succeeded',saved.error_detail);
      return saved.events.slice(saved.events.findIndex(e=>e.event==='submitted'));
    }
    const events=await run('seedream_timing_ok');
    assert.deepEqual(events.map(e=>e.event),['submitted','provider_submitting','provider_job_created','provider_ready','provider_result_staged','registered']);
    for(const i of [1,3]){
      assert.equal(events[i].detail,null);
      assert.equal(events[i].actor,'service');
      assert.ok(Number.isFinite(Date.parse(events[i].created_at)));
    }
    f.app.db.exec(`CREATE TEMP TRIGGER reject_metrics BEFORE INSERT ON image_generation_events
      WHEN NEW.event IN ('provider_submitting','provider_ready') BEGIN SELECT RAISE(FAIL,'metrics unavailable'); END;`);
    const partial=await run('seedream_timing_missing');
    assert.deepEqual(partial.map(e=>e.event),['submitted','provider_job_created','provider_result_staged','registered']);
    assert.equal(submits,2);
    assert.equal(f.calls(),2);
  }finally{await f.close();}
});

test('Sogni shares private approval, durable job history, stable character links and canon protection',async()=>{
  const f=await fixture({generate:async args=>{assert.equal(args.manifest.provider,'sogni');assert.ok(args.requestKey.startsWith('lu_'));args.onProviderJob('wf_sogni_fixture');return {bytes:png,request_id:'wf_sogni_fixture',usage:null,revised_prompt:null};}});
  try{
    const before=f.app.db.prepare('SELECT * FROM canon').all(),plan=await f.prepare('sogni_generation_001',{provider:'sogni'});
    assert.equal(f.calls(),0);await assert.rejects(f.call('execute_image_generation',{run_id:plan.run_id}),{code:'APPROVAL_REQUIRED'});
    await f.approve(plan);await f.call('execute_image_generation',{run_id:plan.run_id});await f.app.imageGeneration.settle();
    const saved=await f.call('get_image_generation',{run_id:plan.run_id});assert.equal(saved.status,'succeeded');assert.equal(saved.output.receipt.provider_request_id,'wf_sogni_fixture');assert.ok(saved.events.some(e=>e.event==='provider_job_created'&&e.detail==='wf_sogni_fixture'));
    assert.equal(f.app.db.prepare('SELECT COUNT(*) n FROM depictions WHERE media_id=?').get(saved.output.media_id).n,2);assert.deepEqual(f.app.db.prepare('SELECT * FROM canon').all(),before);assert.equal(saved.canon_approved,false);
    await f.call('execute_image_generation',{run_id:plan.run_id});assert.equal(f.calls(),1);
  }finally{await f.close();}
});

test('desktop Sogni panel scopes history, requires same-origin CSRF and exact private approval, and registers once',async()=>{
  const f=await fixture();
  try{
    const cid=f.bindings[0].character_id,endpoint=f.base+'/api/characters/'+cid+'/generation',context=await (await fetch(endpoint)).json();
    assert.equal(context.providers.find(p=>p.provider==='sogni').available,true);assert.equal(context.canon.revision_id,f.bindings[0].revision_id);assert.equal(context.canon.references.length,1);assert.equal(context.canon.references[0].available,true);assert.deepEqual(context.runs,[]);assert.equal(JSON.stringify(context).includes('fixture-sogni'),false);assert.equal(JSON.stringify(context).includes('PRIVATE ADMIN SECRET'),false);
    const payload={request_key:'desktop_sogni_fixture',prompt:'The fictional adult reads in a cafe.',revision_id:context.canon.revision_id,reference_ids:f.bindings[0].reference_ids,size:'1024x1024'};
    const post=async(suffix,body,headers={})=>{const response=await fetch(endpoint+suffix,{method:'POST',headers:{'Content-Type':'application/json',Origin:f.base,'X-LU-Generation-CSRF':context.csrf,...headers},body:JSON.stringify(body)});return {status:response.status,value:await response.json()};};
    assert.equal((await post('',payload,{'X-LU-Generation-CSRF':''})).status,403);assert.equal((await post('',payload,{Origin:'https://evil.example'})).status,403);assert.equal((await post('',payload,{'X-LU-Generation-CSRF':'é'.repeat(64)})).status,403);
    assert.equal((await post('',{...payload,provider:'xai'})).status,400);
    const prepared=await post('',payload);assert.equal(prepared.status,200);const plan=prepared.value;assert.equal(plan.manifest.provider,'sogni');assert.equal(f.calls(),0);
    assert.equal((await post('',payload)).value.run_id,plan.run_id);
    const other=f.bindings[1].character_id;assert.equal((await fetch(f.base+'/api/characters/'+other+'/generation/'+plan.run_id)).status,404);
    assert.equal((await post('/'+plan.run_id+'/execute',{manifest_hash:plan.manifest_hash})).value.code,'APPROVAL_REQUIRED');
    assert.equal((await post('/'+plan.run_id+'/decision',{decision:'approve',manifest_hash:plan.manifest_hash})).value.code,'APPROVAL_REQUIRED');
    assert.equal((await post('/'+plan.run_id+'/decision',{decision:'approve',manifest_hash:plan.manifest_hash,acknowledge_external_upload_and_cost:true})).value.approved_by,'local-creator');assert.equal(f.calls(),0);
    assert.equal((await post('/'+plan.run_id+'/execute',{manifest_hash:'wrong'})).value.code,'STALE_PLAN');assert.equal(f.calls(),0);
    const canon=f.app.db.prepare('SELECT * FROM canon').all();await post('/'+plan.run_id+'/execute',{manifest_hash:plan.manifest_hash});await f.app.imageGeneration.settle();
    const result=await (await fetch(endpoint+'/'+plan.run_id)).json();assert.equal(result.status,'succeeded');assert.equal(result.canon_approved,false);assert.deepEqual(f.app.db.prepare('SELECT * FROM canon').all(),canon);assert.equal((await (await fetch(endpoint)).json()).runs[0].output.media_id,result.output.media_id);
    await post('/'+plan.run_id+'/execute',{manifest_hash:plan.manifest_hash});assert.equal(f.calls(),1);
    const gallery=await(await fetch(f.base+'/api/media?kind=image&character='+cid)).json();assert.equal(gallery.items[0].id,result.output.media_id);
    const queue=await(await fetch(f.base+'/api/media?kind=image&character='+cid+'&ids_only=1')).json();assert.equal(queue.ids[0],result.output.media_id);
    assert.equal((await fetch(f.remote+'/api/characters/'+cid+'/generation',{headers:{'Tailscale-User-Login':f.config.login}})).status,404);
    const mid=f.bindings[0].reference_ids[0],original=f.app.db.prepare('SELECT relative_path FROM media WHERE id=?').get(mid).relative_path;f.app.db.prepare('UPDATE media SET relative_path=? WHERE id=?').run('unsupported.webp',mid);
    const unsupported=(await (await fetch(endpoint)).json()).canon.references[0];assert.equal(unsupported.available,false);assert.match(unsupported.unavailable_reason,/PNG/);f.app.db.prepare('UPDATE media SET relative_path=? WHERE id=?').run(original,mid);
  }finally{await f.close();}
});

test('LoRA changes require a fresh approved immutable plan and preserve the configured strength exactly',async()=>{
  const f=await fixture();try{
    const old=await f.prepare('old_sogni_loras_fixture',{provider:'sogni'});await f.approve(old);
    Object.assign(f.options.imageGeneration.providers.sogni,{loras:['krea2-mystic-x','krea2-realism-engine'],lora_strengths:[1,0.8]});
    await assert.rejects(f.call('execute_image_generation',{run_id:old.run_id}),{code:'PROVIDER_CHANGED'});assert.equal(f.calls(),0);
    const fresh=await f.prepare('new_sogni_loras_fixture',{provider:'sogni'});assert.deepEqual(fresh.manifest.loras,['krea2-mystic-x','krea2-realism-engine']);assert.deepEqual(fresh.manifest.lora_strengths,[1,0.8]);assert.equal(fresh.manifest.model_label,'Krea 2 Identity Edit v1.2');
    assert.deepEqual(f.app.imageGeneration.view(old.run_id).manifest.loras,[]);assert.equal(fresh.status,'pending');await f.approve(fresh);await f.call('execute_image_generation',{run_id:fresh.run_id});await f.app.imageGeneration.settle();assert.equal(f.app.imageGeneration.view(fresh.run_id).status,'succeeded');assert.equal(f.calls(),1);
  }finally{await f.close();}
});

test('B17/B20 estimates require explicit upload permission, bind a new manifest hash, enforce cap/expiry and allow safe play during generation',async()=>{
 let now=Date.now(),estimates=0,release;const gate=new Promise(resolve=>{release=resolve;});
 const f=await fixture({clock:()=>now,estimate:async({references})=>{estimates++;assert.deepEqual(references[0].bytes,png);return {source:'sogni',capacity_units:8,usd:null,spark:null,estimated_at:new Date(now).toISOString()};},generate:async()=>{await gate;return {bytes:png,request_id:'budget-test'};}});
 try{
   const canon=f.app.db.prepare('SELECT * FROM canon').all(),binding=f.bindings[0],endpoint=f.base+'/api/characters/'+binding.character_id+'/generation',context=await (await fetch(endpoint)).json();
   const post=async(suffix,body,headers={})=>{const r=await fetch(endpoint+suffix,{method:'POST',headers:{Origin:f.base,'Content-Type':'application/json','X-LU-Generation-CSRF':context.csrf,...headers},body:JSON.stringify(body)});return {status:r.status,value:await r.json()};};
   const prepare=async(key,cap)=>(await post('',{request_key:key,prompt:'Synthetic adult reading.',revision_id:binding.revision_id,reference_ids:binding.reference_ids,max_estimated_capacity_units:cap})).value;
   let plan=await prepare('estimate_low_cap',5);
   assert.equal((await post('/'+plan.run_id+'/estimate',{manifest_hash:plan.manifest_hash,acknowledge_external_upload:true},{'X-LU-Generation-CSRF':'wrong'})).status,403);
   assert.equal((await post('/'+plan.run_id+'/estimate',{manifest_hash:plan.manifest_hash})).value.code,'APPROVAL_REQUIRED');assert.equal(estimates,0);
   const oldHash=plan.manifest_hash;plan=(await post('/'+plan.run_id+'/estimate',{manifest_hash:oldHash,acknowledge_external_upload:true})).value;assert.notEqual(plan.manifest_hash,oldHash);
   assert.equal((await f.privateCall(plan.run_id,'decision',{decision:'approve',manifest_hash:oldHash,acknowledge_external_upload_and_cost:true})).value.code,'STALE_PLAN');
   assert.equal((await f.approve(plan)).value.code,'COST_LIMIT');assert.equal(f.calls(),0);
   plan=await prepare('estimate_adequate_cap',10);plan=(await post('/'+plan.run_id+'/estimate',{manifest_hash:plan.manifest_hash,acknowledge_external_upload:true})).value;
   assert.equal((await f.approve(plan)).status,200);await f.app.imageGeneration.execute(plan.run_id);
   const queue=await (await fetch(f.base+'/api/generation-jobs')).json();assert.equal(queue.jobs.find(job=>job.run_id===plan.run_id).status,'running');
   const settings=await fetch(f.base+'/api/play/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text_speed:'fast'})});assert.equal(settings.status,200,'ordinary play remains available');
   const profile=await fetch(f.base+'/api/characters/'+binding.character_id+'/profile-field',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({field:'biography',expected:'',value:'Synthetic local note'})});assert.equal(profile.status,200);
   release();await f.app.imageGeneration.settle();assert.equal(f.app.imageGeneration.view(plan.run_id).status,'succeeded');assert.equal(f.calls(),1);assert.deepEqual(f.app.db.prepare('SELECT * FROM canon').all(),canon);
   plan=await prepare('estimate_expiry_case',10);plan=(await post('/'+plan.run_id+'/estimate',{manifest_hash:plan.manifest_hash,acknowledge_external_upload:true})).value;now+=300001;
   assert.equal((await f.approve(plan)).value.code,'ESTIMATE_EXPIRED');assert.equal(f.calls(),1);
 }finally{release();await f.close();}
});

test('changed bytes, stale canon, provider changes and unapproved media block submission without paid calls',async()=>{
  const f=await fixture();try{
    const plan=await f.prepare();await fs.writeFile(path.join(f.root,'adult_0.png'),Buffer.from('changed'));assert.equal((await f.approve(plan)).value.code,'REFERENCE_CHANGED');assert.equal(f.calls(),0);await fs.writeFile(path.join(f.root,'adult_0.png'),png);
    const random=randomUUID();await assert.rejects(f.prepare('unapproved_reference_01',{characters:[{...f.bindings[0],reference_ids:[random]}]}),{code:'REFERENCE_NOT_APPROVED'});
    await f.approve(plan);f.app.db.prepare('INSERT INTO canon VALUES(?,?,?,?,?,?,?)').run(randomUUID(),f.bindings[0].character_id,f.bindings[0].revision_id,'Changed approved appearance','[]','New human revision',new Date().toISOString());await assert.rejects(f.call('execute_image_generation',{run_id:plan.run_id}),{code:'STALE_CANON'});assert.equal(f.calls(),0);
    await assert.rejects(f.prepare('unsupported_fields_01',{api_key:'not-allowed'}),{code:'INVALID_ARGUMENT'});
  }finally{await f.close();}
});

test('registration failure is recoverable without a second provider call; promoted outputs cannot be withdrawn',async()=>{
  const f=await fixture();try{
    const plan=await f.prepare();await f.approve(plan);f.app.db.exec("CREATE TRIGGER fail_generated BEFORE INSERT ON image_generation_outputs BEGIN SELECT RAISE(ABORT,'fixture'); END;");await f.call('execute_image_generation',{run_id:plan.run_id});await f.app.imageGeneration.settle();assert.equal(f.app.imageGeneration.view(plan.run_id).status,'generated');assert.equal(f.calls(),1);f.app.db.exec('DROP TRIGGER fail_generated');await f.call('execute_image_generation',{run_id:plan.run_id});await f.app.imageGeneration.settle();const result=f.app.imageGeneration.view(plan.run_id);assert.equal(result.status,'succeeded');assert.equal(f.calls(),1);assert.equal(f.app.db.prepare('SELECT COUNT(*) n FROM imported_media_blobs').get().n,1);
    assert.equal(result.output.receipt.owned_media,true);
    const c=f.bindings[0];f.app.db.prepare('INSERT INTO canon VALUES(?,?,?,?,?,?,?)').run(randomUUID(),c.character_id,c.revision_id,'Approved output',JSON.stringify([{media_id:result.output.media_id,role:'face',sha256:sha(png)}]),'Explicit human promotion',new Date().toISOString());assert.equal((await f.privateCall(plan.run_id,'withdraw',{manifest_hash:plan.manifest_hash})).value.code,'CANON_REFERENCE_PROTECTED');
  }finally{await f.close();}
});
test('the local save retries on its own, and an unsaved result is saved at start, without a second provider call',async()=>{
  // Owner 2026-11-30: the local save always happens automatically.
  const failing="CREATE TRIGGER fail_generated BEFORE INSERT ON image_generation_outputs BEGIN SELECT RAISE(ABORT,'fixture'); END;";
  let waits=[],healOnSecondWait=true;const f=await fixture({generationOptions:{saveRetryMs:[7,11],resumeDelayMs:null,retryWait:async ms=>{waits.push(ms);if(healOnSecondWait&&waits.length===2)f.app.db.exec('DROP TRIGGER fail_generated');}}});try{
    let plan=await f.prepare('auto_save_retry_01');await f.approve(plan);f.app.db.exec(failing);
    await f.call('execute_image_generation',{run_id:plan.run_id});await f.app.imageGeneration.settle();
    assert.deepEqual(waits,[7,11]);assert.equal(f.app.imageGeneration.view(plan.run_id).status,'succeeded');assert.equal(f.calls(),1);
    assert.equal(f.app.imageGeneration.view(plan.run_id).events.filter(e=>e.event==='local_save_retry').length,2);
    // Retries used up: the run waits with an error code; the start-up pass saves it later.
    waits=[];healOnSecondWait=false;plan=await f.prepare('auto_save_retry_02');await f.approve(plan);f.app.db.exec(failing);
    await f.call('execute_image_generation',{run_id:plan.run_id});await f.app.imageGeneration.settle();
    let view=f.app.imageGeneration.view(plan.run_id);assert.equal(view.status,'generated');assert.ok(view.error_code);assert.deepEqual(waits,[7,11]);assert.equal(f.calls(),2);
    f.app.db.exec('DROP TRIGGER fail_generated');await f.app.imageGeneration.resumeStaged();
    view=f.app.imageGeneration.view(plan.run_id);assert.equal(view.status,'succeeded');assert.equal(view.error_code,null);assert.equal(f.calls(),2);
  }finally{await f.close();}
});

test('a transient output decoder outage retries real work immediately and reuses a successful check across catalogue retries',async()=>{
  const waits=[],statuses=[];
  let converts=0,ordinaryDecodes=0,plan;
  const f=await fixture({
    importTestOptions:{
      generatedConverter:async({data})=>{
        assert.deepEqual(Buffer.from(data,'base64'),png);
        if(++converts===1)throw Error('private worker failure');
        return thumbnail(png);
      },
      decodeImage:async bytes=>{ordinaryDecodes++;return thumbnail(bytes);}
    },
    generationOptions:{resumeDelayMs:null,retryWait:async ms=>{
      waits.push(ms);
      const current=f.app.imageGeneration.view(plan.run_id);
      assert.equal(current.error_code,null);
      assert.equal(current.status,'generated');
      statuses.push(current.local_save);
      if(waits.length===2)f.app.db.exec('DROP TRIGGER fail_generated');
    }}
  });
  try{
    plan=await f.prepare();await f.approve(plan);
    f.app.db.exec("CREATE TRIGGER fail_generated BEFORE INSERT ON image_generation_outputs BEGIN SELECT RAISE(ABORT,'fixture'); END;");
    await f.app.imageGeneration.execute(plan.run_id);await f.app.imageGeneration.settle();
    const done=f.app.imageGeneration.view(plan.run_id);
    assert.equal(done.status,'succeeded');
    assert.equal(done.output.sha256,sha(png));
    assert.equal(done.local_save,undefined);
    assert.deepEqual(waits,[500,1500]);
    assert.deepEqual(statuses.map(s=>[s.attempt,s.max_attempts,s.last_error]),[
      [2,6,'OUTPUT_DECODE_FAILED'],[3,6,'REGISTRATION_FAILED']
    ]);
    assert.ok(statuses.every(s=>Number.isFinite(Date.parse(s.retry_at))));
    assert.equal(converts,2);assert.equal(ordinaryDecodes,0);
    assert.equal(f.calls(),1);
    assert.equal(f.app.db.prepare('SELECT count(*) n FROM imported_media_blobs').get().n,1);
    assert.doesNotMatch(JSON.stringify(done.events),/private worker failure/);
  }finally{await f.close();}
});

test('a verified output cannot be swapped between retries or resubmitted when the local hash check stops it',async()=>{
  const bytes=Buffer.from(png);
  let attempts=0;
  const f=await fixture({
    generate:async()=>({bytes,request_id:'fixture_request'}),
    generationOptions:{resumeDelayMs:null,retryWait:async()=>{
      attempts++;
      f.app.db.exec('DROP TRIGGER fail_import');
      bytes[12]^=1;
    }}
  });
  try{
    const plan=await f.prepare();await f.approve(plan);
    f.app.db.exec("CREATE TRIGGER fail_import BEFORE INSERT ON media_imports BEGIN SELECT RAISE(ABORT,'fixture'); END;");
    await f.app.imageGeneration.execute(plan.run_id);await f.app.imageGeneration.settle();
    const paused=f.app.imageGeneration.view(plan.run_id);
    assert.equal(paused.status,'generated');
    assert.equal(paused.error_code,'HASH_MISMATCH');
    assert.equal(attempts,1);
    assert.equal(paused.outputs.length,0);
    assert.equal(f.app.db.prepare('SELECT count(*) n FROM imported_media_blobs').get().n,0);
    await f.app.imageGeneration.resumeStaged();
    const done=f.app.imageGeneration.view(plan.run_id);
    assert.equal(done.status,'succeeded');
    assert.equal(done.output.sha256,sha(png));
    assert.equal(f.calls(),1);
  }finally{await f.close();}
});

test('an incomplete provider image stops locally without waiting for transient errors or calling the provider again',async()=>{
  const waits=[];
  const f=await fixture({generate:async()=>({bytes:png.subarray(0,20)}),
    generationOptions:{resumeDelayMs:null,retryWait:async ms=>waits.push(ms)}});
  try{
    const plan=await f.prepare();await f.approve(plan);
    await f.app.imageGeneration.execute(plan.run_id);await f.app.imageGeneration.settle();
    const paused=f.app.imageGeneration.view(plan.run_id);
    assert.equal(paused.status,'generated');
    assert.equal(paused.error_code,'INVALID_MEDIA');
    assert.equal(paused.outputs.length,0);
    assert.deepEqual(waits,[]);
    assert.equal(f.calls(),1);
  }finally{await f.close();}
});

test('uncertain network attempts are never resubmitted, and startup marks interrupted attempts for reconciliation',async()=>{
  const f=await fixture({generate:async()=>{throw new GenerationError('PROVIDER_OUTCOME_UNKNOWN','fixture',502);}});try{
    const plan=await f.prepare();await f.approve(plan);await f.call('execute_image_generation',{run_id:plan.run_id});await f.app.imageGeneration.settle();assert.equal(f.app.imageGeneration.view(plan.run_id).status,'uncertain');await f.call('execute_image_generation',{run_id:plan.run_id});assert.equal(f.calls(),1);
    f.app.db.prepare("UPDATE image_generation_runs SET status='running' WHERE id=?").run(plan.run_id);await f.app.close();const reopened=await createApp(f.options);try{assert.equal(reopened.imageGeneration.view(plan.run_id).status,'uncertain');assert.equal(reopened.imageGeneration.view(plan.run_id).error_code,'PROCESS_INTERRUPTED');}finally{await reopened.close();}
  }finally{await f.close();}
});

test('image provider adapters use documented JSON references, fixed URLs, bounded bytes, and sanitized receipts',async()=>{
  for(const provider of ['openai','xai']){
    let submitted;const model=provider==='xai'?'grok-imagine-image-2.0':'gpt-image-2.5-sunburst',config={providers:{[provider]:{enabled:true,model}}};
    const manifest={provider,model,provider_prompt:'Fixture reference scene',size:'1024x1024',safety_identifier:'hashed-fixture-user'};
    const run=fetchImpl=>generateProviderImage({manifest,references:[{bytes:png,contentType:'image/png'}],config,env:{OPENAI_API_KEY:'never-return-this',XAI_API_KEY:'never-return-this'},fetchImpl});
    const result=await run(async(url,options)=>{submitted={url,options};return new Response(JSON.stringify({data:[{b64_json:png.toString('base64')}],usage:{total_tokens:20,secret:'omit'}}),{headers:{'x-request-id':'req_fixture'}});});
    assert.equal(result.bytes.equals(png),true);assert.equal(submitted.url,provider==='xai'?'https://api.x.ai/v1/images/edits':'https://api.openai.com/v1/images/edits');const body=JSON.parse(submitted.options.body);assert.ok(body.images[0][provider==='xai'?'url':'image_url'].startsWith('data:image/png;base64,'));assert.equal(JSON.stringify(result).includes('never-return-this'),false);assert.deepEqual(result.usage,{total_tokens:20});
    await assert.rejects(run(async()=>new Response(JSON.stringify({data:[{url:'https://internal.example/output'}]}))),{code:'PROVIDER_RESULT_INVALID'});
    await assert.rejects(run(async()=>new Response('secret upstream error',{status:400})),{code:'PROVIDER_REJECTED'});
    await assert.rejects(run(async()=>{throw Error('secret credential');}),{code:'PROVIDER_OUTCOME_UNKNOWN'});
  }
});

test('disabled providers, reference caps, expiry and changed cost configuration fail before external upload',async()=>{
  let time=Date.now();const f=await fixture({clock:()=>time});try{
    const pending=await f.prepare();time+=86400001;assert.equal((await f.approve(pending)).value.code,'PLAN_EXPIRED');assert.equal(f.calls(),0);time-=86400001;
    const second=await f.prepare('changed_price_plan_01');await f.approve(second);f.options.imageGeneration.providers.xai.estimated_cost_usd=0.2;await assert.rejects(f.call('execute_image_generation',{run_id:second.run_id}),{code:'PROVIDER_CHANGED'});assert.equal(f.calls(),0);
    f.options.imageGeneration.providers.xai.enabled=false;await assert.rejects(f.prepare('disabled_provider_001'),{code:'PROVIDER_DISABLED'});assert.equal((await f.call('get_image_generation_capabilities',{})).providers.find(p=>p.provider==='xai').available,false);
  }finally{await f.close();}
});

test('shared deduplicated output remains available when its generation is withdrawn',async()=>{
  const f=await fixture();try{
    const first=await f.prepare('shared_generation_001');await f.approve(first);await f.call('execute_image_generation',{run_id:first.run_id});await f.app.imageGeneration.settle();
    const second=await f.prepare('shared_generation_002');await f.approve(second);await f.call('execute_image_generation',{run_id:second.run_id});await f.app.imageGeneration.settle();const one=f.app.imageGeneration.view(first.run_id),two=f.app.imageGeneration.view(second.run_id);assert.equal(one.output.media_id,two.output.media_id);
    const result=await f.privateCall(first.run_id,'withdraw',{manifest_hash:first.manifest_hash});assert.equal(result.value.status,'withdrawn');assert.equal(result.value.output.active,true);assert.equal(result.value.events.at(-1).event,'withdrawn_shared_media_retained');assert.equal(f.calls(),2);
  }finally{await f.close();}
});

test('figure orders can bind a selected wardrobe sprite without canon and recheck its identity and bytes',async()=>{
  const f=await fixture();
  try{
    const db=f.app.db,cid=randomUUID(),sid=randomUUID(),source='wardrobe-test.png',other=f.bindings[0].character_id;
    db.prepare('INSERT INTO characters(id,name,notes,created_at) VALUES(?,?,?,?)').run(cid,'Wardrobe fixture','','2026-11-28');
    await fs.writeFile(path.join(f.root,source),png);
    db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,width,height,updated_at,missing,outfit) VALUES(?,?,'alap',?,?,?,1,1,'2026-11-28',0,'shirtless')").run(sid,cid,source,sha(png),png.length);
    const base={role:'shirtless',outfit:'shirtless',sprite_id:sid,sha256:sha(png)};
    const select=db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)');
    select.run('play:wardrobe-bases:'+cid,JSON.stringify({bases:[base]}));
    select.run('play:wardrobe-bases:'+other,JSON.stringify({bases:[base]}));
    const target={target:'figure',character_id:cid,expression:'alap',outfit:'shirtless'};
    const otherContext=await f.app.playImageWorker.context({...target,character_id:other});
    assert.equal(otherContext.brief.sprite_inputs,undefined);
    const order=await f.app.playImageWorker.prepare({...target,request_key:'wardrobe_bound_sprite',max_estimated_capacity_units:3});
    const binding=order.plan.manifest.characters[0];
    assert.equal(binding.revision_id,null);
    assert.equal(binding.sprite_inputs[0].sprite_id,sid);
    assert.equal(binding.sprite_inputs[0].sha256,sha(png));
    await fs.appendFile(path.join(f.root,source),'changed');
    await assert.rejects(f.app.playImageWorker.prepare({...target,request_key:'wardrobe_changed_sprite',max_estimated_capacity_units:3}),{code:'REFERENCE_CHANGED'});
    db.prepare("INSERT INTO sprite_rejections VALUES(?,?,'fixture','2026-11-28')").run(sid,sha(png));
    await assert.rejects(f.app.playImageWorker.context(target));
    assert.equal(f.calls(),0);
  }finally{await f.close();}
});

// Owner 2026-12-02: a learned position travels as a stick-figure guide, the last context image, fingerprinted.
test('a position guide is the last context image, named in the prompt and checked before sending',async()=>{
  const f=await fixture();try{
    const dir=path.join(f.dataDir,'pose-guides');await fs.mkdir(dir,{recursive:true});const guideSha=sha(png);await fs.writeFile(path.join(dir,guideSha+'.png'),png);
    const guide={sha256:guideSha,position:{key:'doggy',group:3,name:'kutyapóz',named:true},labels:['Adult 0','Adult 1']};
    const one=[f.bindings[0]],plan=await f.app.imageGeneration.prepare({request_key:'guide_fixture_0001',provider:'sogni',prompt:'Both adults in the bedroom.',characters:one,guide});
    const refs=one[0].reference_ids.length;
    assert.deepEqual(plan.manifest.guide,{sha256:guideSha,input_index:refs+1,position:guide.position,labels:guide.labels});
    assert.ok(plan.manifest.provider_prompt.includes('image '+(refs+1)+" is a stick-figure guide of the two men's poses (blue figure: Adult 0, orange figure: Adult 1)"));
    // A changed guide file stops the approval: nothing is sent.
    await fs.writeFile(path.join(dir,guideSha+'.png'),Buffer.concat([png,Buffer.from([0])]));
    await assert.rejects(f.app.imageGeneration.decide(plan.run_id,{decision:'approve',manifest_hash:plan.manifest_hash,acknowledge_external_upload_and_cost:true},'creator'),{code:'GUIDE_CHANGED'});
    await assert.rejects(f.app.imageGeneration.prepare({request_key:'guide_fixture_0002',provider:'sogni',prompt:'x',characters:[f.bindings[0]],guide:{...guide,labels:['only one']}}),{code:'INVALID_ARGUMENT'});
  }finally{await f.close();}
});

test('a late native hand-in keeps the newer generated attachment on the original line',async()=>{
  const {f,target,conversation}=await snapshotFixture(createMockProvider(()=>({})));
  try{
    const {db}=f.app;
    const line_id=db.prepare('SELECT id FROM play_lines WHERE conversation_id=?').get(conversation).id;
    const {target:unused,...args}=target;
    const response=await fetch(f.base+'/api/play/generation/scene-job',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({...args,line_id})});
    const job=await response.json();assert.ok(response.ok,JSON.stringify(job));
    const requested_at=Date.parse(db.prepare('SELECT created_at FROM play_generation_jobs WHERE id=?').get(job.job_id).created_at)+1000;
    const next={scene_match:true,source:'picture_order',run_id:randomUUID(),requested_at};
    db.prepare("INSERT INTO play_line_scene VALUES(?,?,'image','non_intimate',NULL,NULL,?,?)")
      .run(line_id,'newer-media',JSON.stringify(next),new Date(requested_at).toISOString());
    const mid=randomUUID(),date=new Date().toISOString();
    await fs.writeFile(path.join(f.root,'native-scene.png'),png);
    db.prepare('INSERT INTO media VALUES(?,?,?,?,?,?,?)').run(mid,'native-scene.png','','image',png.length,date,date);
    const handIn=await fetch(f.base+'/api/mcp-backgrounds',{method:'POST',
      headers:{Authorization:'Bearer '+f.config.token,'Content-Type':'application/json'},
      body:JSON.stringify({operation:'job_finish',arguments:{job_id:job.job_id,outcome:'done',media_id:mid,model:'ChatGPT'}})});
    const result=await handIn.json();assert.ok(handIn.ok,JSON.stringify(result));assert.ok(result.placed.placed_media_id);
    const line=db.prepare('SELECT * FROM play_line_scene WHERE line_id=?').get(line_id);
    assert.equal(line.media_id,'newer-media');assert.deepEqual(JSON.parse(line.display_json),next);
  }finally{await f.close();}
});

test('desktop group snapshots and native cutouts freeze the speaking cast, alpha and exact line',async()=>{
  const asked=[],mock=createMockProvider(req=>{asked.push(JSON.parse(req.user));return {scene:'The named men are reading together.',refused:false};});
  const art=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAGElEQVR4nGOIcDvBgA8jc/6j4aGpAKs3AWrycWkcsypmAAAAAElFTkSuQmCC','base64');
  const {f,target,conversation}=await snapshotFixture(mock,{generate:async()=>({bytes:art,request_id:'fixture_group'}),estimate:async()=>({source:'sogni',capacity_units:2,usd:.01,spark:2})});
  try{
    const db=f.app.db,partners=[target.character_id],date=new Date().toISOString();
    for(let i=2;i<=4;i++){
      const cid=randomUUID(),mid=randomUUID(),file='group-'+i+'.png';
      await fs.writeFile(path.join(f.root,file),png);
      db.prepare('INSERT INTO characters(id,name,notes,created_at) VALUES(?,?,?,?)').run(cid,'Adult '+i,'',date);
      db.prepare('INSERT INTO media VALUES(?,?,?,?,?,?,?)').run(mid,file,'','image',png.length,date,date);
      db.prepare('INSERT INTO depictions VALUES(?,?)').run(mid,cid);
      db.prepare('INSERT INTO canon VALUES(?,?,?,?,?,?,?)').run(randomUUID(),cid,null,'Fictional adult '+i,JSON.stringify([{media_id:mid,sha256:sha(png),role:'general'}]),'Test',date);
      partners.push(cid);
    }
    const last=randomUUID(),selected=randomUUID();
    for(const id of [selected,last]){db.prepare('INSERT INTO play_lines VALUES(?,?,?,?,?)').run(id,conversation,'character','Synthetic meeting '+id,date);db.prepare('INSERT INTO play_line_speaker VALUES(?,?)').run(id,partners[1]);}
    const post=async(route,body)=>{const r=await fetch(f.base+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return [r.status,await r.json()];};
    const provider=f.options.imageGeneration.providers.sogni;
    for(const count of [2,3,4]){
      const group=partners.slice(0,count);
      db.prepare("UPDATE play_conversations SET mode='group',participants_json=? WHERE id=?").run(JSON.stringify(group),conversation);
      provider.model='krea-identity-edit';
      await assert.rejects(f.app.playImageWorker.prepare({...target,line_id:selected,request_key:'small_group_'+count}),e=>e.code==='REFERENCE_LIMIT');
      assert.equal(asked.length,count-2);
      provider.model='seedream-5-5-uncensored';
      const order=await f.app.playImageWorker.prepare({...target,line_id:selected,composition:'cutout',request_key:'group_cutout_'+count,max_estimated_capacity_units:10});
      assert.equal(order.plan.manifest.background,'transparent');
      assert.deepEqual(order.plan.manifest.characters.map(b=>b.character_id),[f.bindings[0].character_id,...group]);
      assert.equal(asked.at(-1).latest_lines_hu.at(-1).who,'Adult 2');
      assert.doesNotMatch(order.plan.manifest.prompt,/between the two adult males/);
      assert.equal(asked.at(-1).latest_lines_hu.some(l=>l.text.includes(last)),false);
      const native={character_id:target.character_id,location_id:target.location_id,conversation_id:conversation,line_id:selected,composition:'cutout'};
      const [code,job]=await post('/api/play/generation/scene-job',native);assert.equal(code,200,JSON.stringify(job));
      assert.deepEqual(job.character_ids,order.brief.character_ids);assert.equal(job.references.length,count+1);
      const [,again]=await post('/api/play/generation/scene-job',native);assert.equal(again.job_id,job.job_id);
      const token={Authorization:'Bearer '+f.config.token,'Content-Type':'application/json'};
      const connector=async(operation,args)=>{const r=await fetch(f.base+'/api/mcp-backgrounds',{method:'POST',headers:token,body:JSON.stringify({operation,arguments:args})});return [r.status,await r.json()];};
      const [,listed]=await connector('jobs',{status:'open'});assert.ok(listed.jobs.some(row=>row.id===job.job_id));assert.ok(!listed.jobs.some(row=>row.id===order.job_id));
      if(count===4){
        const mid=randomUUID();await fs.writeFile(path.join(f.root,'composite.png'),art);db.prepare('INSERT INTO media VALUES(?,?,?,?,?,?,?)').run(mid,'composite.png','','image',art.length,date,date);
        const [bad]=await connector('job_finish',{job_id:job.job_id,outcome:'done',media_id:f.bindings[0].reference_ids[0],model:'ChatGPT'});assert.ok(bad>=400);
        const handIn=()=>connector('job_finish',{job_id:job.job_id,outcome:'done',media_id:mid,model:'ChatGPT'});
        const handIns=await Promise.all([handIn(),handIn()]);assert.deepEqual(handIns.map(([status])=>status).sort(),[200,409]);
        const [,done]=handIns.find(([status])=>status===200);
        const attached=db.prepare('SELECT * FROM play_line_scene WHERE line_id=?').get(selected);assert.equal(attached.media_id,done.placed.placed_media_id);assert.equal(JSON.parse(attached.display_json).composition,'cutout');
        assert.equal(db.prepare('SELECT count(*) n FROM depictions WHERE media_id=?').get(attached.media_id).n,5);
      }
      if(count===4){
        const engine=f.app.imageGeneration,quoted=await engine.estimateRun(order.run_id,{manifest_hash:order.plan.manifest_hash,acknowledge_external_upload:true},'test');
        await f.approve(quoted);await engine.execute(order.run_id);await engine.settle();
        const placed=await f.app.playImageWorker.place(order.run_id,0);
        const scene=db.prepare('SELECT * FROM play_line_scene WHERE line_id=?').get(selected);
        assert.equal(placed.status,'catalogued');assert.equal(placed.attachment,'superseded');
        assert.equal(JSON.parse(scene.display_json).source,'native_order');
        assert.equal(JSON.parse(scene.display_json).job_id,job.job_id);
        assert.equal(db.prepare('SELECT count(*) n FROM depictions WHERE media_id=?').get(placed.selected.placed.placed_media_id).n,5);
        assert.equal(db.prepare('SELECT count(*) n FROM depictions WHERE media_id=?').get(scene.media_id).n,5);
      }
      assert.equal(f.calls(),count===4?1:0);
    }
  }finally{await f.close();}
});

test('automatic sprite references bind every variant to its owner, with or without canon',async()=>{
  const f=await fixture();
  try{
    const db=f.app.db,cid=f.bindings[0].character_id,other=randomUUID(),sid=randomUUID(),second=randomUUID();
    db.prepare('INSERT INTO characters(id,name,notes,created_at) VALUES(?,?,?,?)').run(other,'Sprite fixture','','2026-12-06');
    for(const [id,owner] of [[sid,cid],[second,other]]){
      await fs.writeFile(path.join(f.root,id+'.png'),png);
      db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,width,height,updated_at,missing,outfit) VALUES(?,?,'mosoly-2',?,?,?,1,1,'2026-12-06',0,'room_pose')").run(id,owner,id+'.png',sha(png),png.length);
    }
    const route=id=>f.base+'/api/characters/'+id+'/generation';
    const ctx=async id=>(await fetch(route(id))).json();
    const a=await ctx(cid),b=await ctx(other),s=a.sprite_references[0],t=b.sprite_references[0];
    assert.equal(s.sprite_id,sid);assert.equal(t.sprite_id,second);assert.equal(b.canon,null);
    assert.equal((await fetch(f.base+s.url)).status,200);
    assert.equal((await fetch(f.base+s.url+'&character_id='+other)).status,404);
    const post=async(id,c,ids)=>fetch(route(id),{method:'POST',headers:{Origin:f.base,'Content-Type':'application/json','X-LU-Generation-CSRF':c.csrf},body:JSON.stringify({request_key:randomUUID(),prompt:'A fictional adult in a cafe.',revision_id:c.canon?.revision_id??null,reference_ids:ids,size:'1024x1024'})});
    assert.equal((await post(other,b,[s.reference_id])).status,409);
    const mixed=await (await post(cid,a,[...f.bindings[0].reference_ids,s.reference_id])).json();
    assert.ok(mixed.manifest,JSON.stringify(mixed));
    const binding=mixed.manifest.characters[0];
    assert.equal(binding.references[0].input_index,1);assert.equal(binding.sprite_inputs[0].input_index,2);
    assert.equal(binding.sprite_inputs[0].sha256,sha(png));
    const solo=await (await post(other,b,[t.reference_id])).json();
    assert.equal(solo.manifest.characters[0].revision_id,null);
    const auto=await f.app.playImageWorker.context({target:'figure',character_id:other,expression:'alap',outfit:'shirtless'});
    assert.equal(auto.characters[0].sprite_references[0].sprite_id,second);
    db.prepare("INSERT INTO sprite_rejections VALUES(?,?,'fixture','2026-12-06')").run(second,sha(png));
    assert.deepEqual((await ctx(other)).sprite_references,[]);
    assert.equal((await post(other,b,[t.reference_id])).status,409);
    assert.equal((await fetch(f.base+t.url)).status,404);
    assert.equal(f.calls(),0);
  }finally{await f.close();}
});
