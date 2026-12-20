import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {installPlayImageWorker} from '../app/play-image-worker.mjs';

function fixture(t,{count=3,provider='sogni',review,repair}={}){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT);
    CREATE TABLE active_media(id TEXT PRIMARY KEY);
    CREATE TABLE active_play_lines(id,conversation_id);INSERT INTO active_play_lines VALUES ('l','c');
    CREATE TABLE play_conversations(id,location_id);INSERT INTO play_conversations VALUES ('c','room');
    CREATE TABLE play_line_meta(line_id,beat);INSERT INTO play_line_meta VALUES('l','talk');
    CREATE TABLE play_line_scene(line_id PRIMARY KEY,media_id,kind,level,beat,start_at,display_json,created_at);`);
  const one=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
  const id=randomUUID(),key='play-image-order:'+id,checked=[],placed=[],hashes=new Map();
  const order={request:{target:'snapshot',output_count:count,conversation_id:'c'},status:'prepared',run_id:id,job_id:'j',requested_at:123,
    brief:{line_id:'l',target:'scene',character_ids:['a','b'],location_id:'room',content_expected:repair?'sexual_activity':'non_intimate'}};
  run('INSERT INTO application_settings VALUES (?,?)',key,JSON.stringify(order));
  const plan={run_id:id,status:'approved',manifest_hash:'m',manifest:{n:count,provider,characters:[{character_id:'a'},{character_id:'b'}]},outputs:[]};
  for(let i=0;i<count;i++){
    const media_id='output'+i,sha256='sha-'+media_id;
    run('INSERT INTO active_media VALUES(?)',media_id);hashes.set(media_id,sha256);
    plan.outputs.push({media_id,active:true,sha256});
  }
  let submissions=0,active=0,peak=0;
  const imageGeneration={view:()=>structuredClone(plan),execute:async()=>{
    if(plan.status==='approved'){submissions++;plan.status='running';}
    return structuredClone(plan);
  },settle:async()=>{plan.status='succeeded';}};
  const install=()=>installPlayImageWorker({one,run,all:(s,...a)=>db.prepare(s).all(...a),imageGeneration,
    sceneReview:async args=>{
      active++;peak=Math.max(peak,active);checked.push([args.mediaId,args.sha256]);
      try{
        if(review)await review(args);
        return {verdict:args.mediaId==='output1'?'partial':'match',source_sha256:hashes.get(args.mediaId),
          actors:[{face:'likely'}],method:'test'};
      }finally{active--;}
    },
    repair:repair&&{repair:async({index})=>{
      if(index!==0)return {status:'abstained'};
      run("INSERT INTO active_media VALUES('fixed')");hashes.set('fixed','sha-fixed');
      return {status:'repaired',media_id:'fixed'};
    }},
    playAssets:{imageBytes:async({media_id})=>({sha:hashes.get(media_id),bytes:Buffer.from(media_id)}),
      finishJob:async({media_id})=>{placed.push(media_id);return {};}}});
  const worker=install();
  async function execute(){
    let csrf,result;
    await worker.handle({p:'/api/play/picture-queue',req:{method:'GET'},json:x=>csrf=x.csrf});
    await worker.handle({p:'/api/play/picture-orders/'+id+'/execute',req:{method:'POST',headers:{'x-lu-asset-csrf':csrf}},body:{manifest_hash:'m'},json:x=>result=x});
    assert.ok(result.finishing);
  }
  return {id,worker,execute,install,run,plan,hashes,checked,placed,counts:()=>({submissions,peak}),
    read:()=>worker.view(id),line:()=>one('SELECT * FROM play_line_scene')};
}

test('four variants have ordered local reports before selection, preserved across reconnects',async t=>{
  const f=fixture(t,{count:4,review:async({mediaId})=>{if(mediaId==='output2')throw Error('private file location');}});
  await f.execute();await f.worker.settle();
  const reconnected=f.install(),saved=reconnected.view(f.id);
  assert.deepEqual(f.counts(),{submissions:1,peak:1});
  assert.deepEqual(f.checked,[0,1,2,3].map(i=>['output'+i,'sha-output'+i]));
  assert.deepEqual(f.placed,[]);assert.equal(f.line(),undefined);
  assert.equal(saved.output_review,undefined);assert.equal(saved.finishing,undefined);
  assert.deepEqual(saved.variant_reviews.map(r=>[r.index,r.media_id,r.verdict]),[
    [0,'output0','match'],[1,'output1','partial'],[2,'output2','unknown'],[3,'output3','match']]);
  assert.equal(saved.variant_reviews[2].reason,'unavailable');
  assert.doesNotMatch(JSON.stringify(saved),/private file/);
  assert.equal(saved.variant_reviews[3].actors[0].face,'likely');
  const selected=await reconnected.place(f.id,1);
  assert.equal(f.checked.length,4);assert.deepEqual(f.placed,['output1']);
  assert.deepEqual(selected.output_review,saved.variant_reviews[1]);
  assert.equal(JSON.parse(f.line().display_json).output_review.verdict,'partial');
});

test('only repaired visible variants are checked and a removed repair invalidates its report',async t=>{
  const f=fixture(t,{count:2,repair:true});
  await f.execute();await f.worker.settle();
  assert.deepEqual(f.checked,[['fixed',null],['output1','sha-output1']]);
  assert.equal(f.read().variant_reviews[0].media_id,'fixed');
  f.run("DELETE FROM active_media WHERE id='fixed'");
  assert.equal(f.read().variant_reviews[0],null);
  const result=await f.worker.place(f.id,0);
  assert.deepEqual(f.checked.at(-1),['output0','sha-output0']);
  assert.equal(result.output_review.media_id,'output0');
  assert.equal(result.variant_reviews[0].media_id,'output0');
  assert.notEqual(result.repairs[0].status,'repaired');
  assert.equal(f.line().media_id,'output0');
});

test('selection racing a local review waits for the exact report without double placement',async t=>{
  const gate=Promise.withResolvers(),started=Promise.withResolvers();
  const f=fixture(t,{review:async({mediaId})=>{if(mediaId==='output1'){started.resolve();await gate.promise;}}});
  await f.execute();await Promise.race([started.promise,f.worker.settle()]);
  assert.equal(f.read().variant_reviews?.[0]?.media_id,'output0');
  const selection=f.worker.place(f.id,1),same=f.worker.place(f.id,1);
  try{
    await assert.rejects(f.worker.place(f.id,2),{code:'BUSY'});
    assert.deepEqual(f.placed,[]);
  }finally{gate.resolve();}
  await Promise.all([selection,same]);await f.worker.settle();
  assert.equal(f.checked.length,3);assert.deepEqual(f.placed,['output1']);
  assert.equal(f.read().output_review.index,1);assert.equal(f.read().status,'placed');
});

test('inactive outputs have no positive report and a second execute cannot repeat local work',async t=>{
  const f=fixture(t);f.plan.outputs[1].active=false;
  await f.execute();await f.worker.settle();
  await f.execute();await f.worker.settle();
  assert.deepEqual(f.checked,[['output0','sha-output0'],['output2','sha-output2']]);
  assert.equal(f.read().variant_reviews[1].verdict,'unknown');
  await assert.rejects(f.worker.place(f.id,1),{code:'INVALID_STATE'});
  assert.deepEqual(f.placed,[]);
});

test('a different provider never enters the Sogni variant pass',async t=>{
  const f=fixture(t,{provider:'private_gpu',count:2});
  await f.execute();await f.worker.settle();
  assert.equal(f.read().variant_reviews,undefined);assert.deepEqual(f.checked,[]);assert.deepEqual(f.placed,[]);
});

test('a replaced original or a changed repaired file cannot inherit a review for different bytes',async t=>{
  const f=fixture(t,{count:2,repair:true});
  await f.execute();await f.worker.settle();
  f.hashes.set('output1','changed');
  await assert.rejects(f.worker.place(f.id,1),{code:'STALE_OUTPUT'});
  assert.deepEqual(f.placed,[]);
  f.hashes.set('fixed','new-repair');
  const selected=await f.worker.place(f.id,0);
  assert.equal(selected.output_review.source_sha256,'new-repair');
  assert.equal(f.checked.length,3);assert.deepEqual(f.placed,['fixed']);
});

test('a hung local check ends the pass without queueing other probes or discarding variants',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const started=Promise.withResolvers();
  const f=fixture(t,{review:()=>{started.resolve();return new Promise(()=>{});}});
  await f.execute();await started.promise;
  t.mock.timers.tick(41000);await f.worker.settle();
  assert.equal(f.checked.length,1);assert.deepEqual(f.placed,[]);
  assert.deepEqual(f.read().variant_reviews.map(r=>r.reason),['timeout','timeout','timeout']);
  assert.ok(f.read().plan.outputs.every(output=>output.active));
  assert.equal(f.worker.isBusy(),false);
});
