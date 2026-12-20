import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {installPlayImageWorker} from '../app/play-image-worker.mjs';
import {pictureProgress} from '../app/public/picture-order.js';

function setup({count=1,review,repair}={}){
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT);
    CREATE TABLE active_play_lines(id,conversation_id);INSERT INTO active_play_lines VALUES ('l','c');
    CREATE TABLE play_conversations(id,location_id);INSERT INTO play_conversations VALUES ('c','room');
    CREATE TABLE play_line_meta(line_id,beat);INSERT INTO play_line_meta VALUES('l','talk');
    CREATE TABLE play_line_scene(line_id PRIMARY KEY,media_id,kind,level,beat,start_at,display_json,created_at);
    CREATE TABLE active_media(id);INSERT INTO active_media VALUES('fixed');`);
  const id=randomUUID(),key='play-image-order:'+id,one=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
  const order={request:{target:'snapshot',conversation_id:'c'},status:'prepared',run_id:id,job_id:'j',requested_at:123,
    brief:{line_id:'l',target:'scene',character_ids:['a','b'],location_id:'room',content_expected:repair?'sexual_activity':'non_intimate'}};
  run('INSERT INTO application_settings VALUES (?,?)',key,JSON.stringify(order));
  const plan={run_id:id,status:'approved',manifest_hash:'m',manifest:{n:count,provider:'sogni',characters:[{character_id:'a'},{character_id:'b'}]},outputs:[]};
  let calls=0,placements=0;
  const imageGeneration={view:()=>structuredClone(plan),execute:async()=>{calls++;plan.status='running';return structuredClone(plan);},settle:async()=>{
    plan.status='succeeded';plan.outputs=Array.from({length:count},(_,i)=>({media_id:'output'+i,active:true}));}};
  const worker=installPlayImageWorker({one,run,all:(s,...a)=>db.prepare(s).all(...a),imageGeneration,sceneReview:review,repair,
    playAssets:{finishJob:async()=>{placements++;return {};}}});
  const execute=async()=>{
    let csrf,result;
    await worker.handle({p:'/api/play/picture-queue',req:{method:'GET'},json:x=>csrf=x.csrf});
    await worker.handle({p:'/api/play/picture-orders/'+id+'/execute',req:{method:'POST',headers:{'x-lu-asset-csrf':csrf}},body:{manifest_hash:'m'},json:x=>result=x});
    return result;
  };
  return {db,worker,id,execute,read:()=>worker.view(id),counts:()=>[calls,placements],line:()=>one('SELECT * FROM play_line_scene')};
}

test('the original single snapshot completes with no browser poll and attaches the actual output verdict',async t=>{
  const checked=[];
  const f=setup({review:async({mediaId})=>{checked.push(mediaId);return {verdict:'partial',method:'local'};}});
  t.after(()=>f.db.close());
  await f.execute();await f.worker.settle();
  assert.equal(f.read().status,'placed');
  assert.deepEqual(checked,['output0']);
  assert.equal(JSON.parse(f.line().display_json).output_review.verdict,'partial');
  await f.worker.place(f.id,0);
  assert.deepEqual(f.counts(),[1,1]);
});

test('a repaired snapshot is evaluated on the visible repaired pixels only',async t=>{
  const checked=[];
  const f=setup({review:async({mediaId})=>{checked.push(mediaId);return {verdict:'conflict'};},
    repair:{repair:async()=>({status:'repaired',media_id:'fixed'})}});
  t.after(()=>f.db.close());await f.execute();await f.worker.settle();
  assert.deepEqual(checked,['fixed']);assert.equal(f.line().media_id,'fixed');
  assert.equal(JSON.parse(f.line().display_json).scene_match,false);
  assert.deepEqual(f.counts(),[1,1]);
});

test('several variants still require explicit choice and unavailable analysis never discards a selected image',async t=>{
  const f=setup({count:2,review:async()=>{throw Error('offline');}});
  t.after(()=>f.db.close());await f.execute();await f.worker.settle();
  assert.deepEqual(f.counts(),[1,0]);
  await f.worker.place(f.id,1);
  assert.equal(f.line().media_id,'output1');
  assert.equal(JSON.parse(f.line().display_json).output_review.verdict,'unknown');
});

test('while server placement is in flight, polling is a fallback and never sends a second select',()=>{
  const p=pictureProgress({finishing:true,plan:{status:'succeeded',outputs:[{active:true}],run_id:'r'}},{snapshot:true});
  assert.equal(p.choose,false);assert.ok(p.poll>0);
});

test('a submitted still warms only local models and a failing warmup cannot interfere with delivery',async t=>{
  const steps=[];
  const review=async()=>{steps.push('review');return {verdict:'unknown'};};
  review.warm=()=>{steps.push('warm');throw Error('missing');};
  const f=setup({review});t.after(()=>f.db.close());
  await f.execute();await f.worker.settle();
  assert.deepEqual(steps,['warm','review']);
  assert.equal(f.read().status,'placed');
});

test('a late single snapshot cannot displace a newer native order at the same line',async t=>{
  const f=setup();t.after(()=>f.db.close());
  f.db.prepare("INSERT INTO play_line_scene VALUES ('l','newer','image','non_intimate','talk',NULL,?,'now')").run(JSON.stringify({source:'native_order',requested_at:456}));
  await f.execute();await f.worker.settle();
  assert.equal(f.line().media_id,'newer');
  assert.equal(f.read().attachment,'superseded');
});
