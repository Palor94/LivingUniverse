import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {installPlayImageWorker} from '../app/play-image-worker.mjs';
import {currentSnapshot} from '../app/public/picture-order.js';
import {conversationSceneLine} from '../app/public/play-scene.js';

// Owner 2026-12-01 (ideas 1, 2 and 4): a snapshot pictures a chosen talk line (else the latest),
// the placed picture is attached to that line, and a one-variant explicit order whose repair came
// back 'repaired' places itself. Synthetic data only.
test('snapshots anchor to their line, attach on placing, and a repaired single variant places itself',async()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT);CREATE TABLE active_media(id TEXT,kind TEXT);
    CREATE TABLE play_conversations(id TEXT,character_id TEXT,location_id TEXT,channel TEXT,mode TEXT,rewound_at TEXT);
    CREATE TABLE active_play_lines(id TEXT,conversation_id TEXT,speaker TEXT,text TEXT);
    CREATE TABLE play_line_meta(line_id TEXT,beat TEXT);CREATE TABLE canon(id TEXT,character_id TEXT);
    CREATE TABLE image_generation_runs(id TEXT,request_key TEXT);CREATE TABLE play_generation_jobs(id TEXT,brief_json TEXT);
    CREATE TABLE play_line_scene(line_id TEXT PRIMARY KEY,media_id TEXT NOT NULL,kind TEXT NOT NULL,level TEXT NOT NULL,beat TEXT,start_at REAL,display_json TEXT,created_at TEXT NOT NULL);`);
  const one=(sql,...a)=>db.prepare(sql).get(...a),all=(sql,...a)=>db.prepare(sql).all(...a),run=(sql,...a)=>db.prepare(sql).run(...a);
  run("INSERT INTO play_conversations VALUES('c1','partner','loc','in_person','intimate',NULL)");
  db.exec('CREATE TABLE play_line_frames(line_id TEXT PRIMARY KEY,state_json TEXT NOT NULL)');
  run("INSERT INTO play_line_frames VALUES('l2',?)",JSON.stringify({location_id:'previous',palor_id:'palor',members:['partner'],slot:'afternoon'}));
  for(const [id,text] of [['l1','first'],['l2','second'],['l3','third']])run("INSERT INTO active_play_lines VALUES(?,'c1','character',?)",id,text);
  run("INSERT INTO play_line_meta VALUES('l2','sex')");
  for(const cid of ['palor','partner'])run('INSERT INTO canon VALUES(?,?)','rev-'+cid,cid);
  const plans=new Map(),asked=[],placed=[];let n=0;
  const imageGeneration={capabilities:()=>({providers:[]}),view:rid=>structuredClone(plans.get(rid)),
    prepare:async args=>{assert.equal(args.play_target.line_id,undefined);const rid=randomUUID();n++;plans.set(rid,{run_id:rid,status:'pending',manifest:{model:'m',prompt:'Scene: x',characters:[{character_id:'palor'},{character_id:'partner'}]},manifest_hash:'h',outputs:[]});return plans.get(rid);}};
  const repair={available:()=>true,repair:async()=>({status:'repaired',media_id:'fixed'})};
  const worker=installPlayImageWorker({one,all,run,imageGeneration,sessions:{get:()=>null},
    playAssets:{startJob:async()=>({job_id:'job'}),finishJob:async args=>{placed.push(args);return {placed:{placed_media_id:'scene-copy-'+placed.length}};}},
    playMode:{prompts:async args=>{asked.push(args.line_id??null);return {scene:{prompt:'intimate, consensual moment'}};}},
    origin:{allowedReferences:()=>[{role:'face',media_id:'r1',reference_id:'ref1'}]},palor:()=>({id:'palor'}),identity:{},repair});
  const target={target:'snapshot',character_id:'partner',location_id:'loc',conversation_id:'c1'};
  let csrf;await worker.handle({p:'/api/play/picture-orders',req:{method:'GET',headers:{}},url:new URL('http://x/?'+new URLSearchParams(target)),json:v=>{csrf=v.csrf;}});asked.length=0;
  const order=async extra=>{let out,status=200;await worker.handle({p:'/api/play/picture-orders',req:{method:'POST',headers:{'x-lu-asset-csrf':csrf}},url:new URL('http://x/'),body:{request_key:randomUUID(),...target,output_count:1,max_estimated_capacity_units:100,...extra},json:(v,code)=>{out=v;status=code||200;}});if(status>=400)throw Error(out.code+': '+out.error);return out;};
  const handled=await order({line_id:'l2'});
  assert.equal(handled.brief.line_id,'l2');assert.deepEqual(asked,['l2']);
  assert.equal(handled.brief.location_id,'previous');
  const latest=await order({});assert.equal(latest.brief.line_id,'l3');
  assert.equal(latest.brief.location_id,'loc');
  await assert.rejects(order({line_id:'nope',target:'figure'}));
  // Finish the first order with one output; its repair succeeds and it places itself at line l2.
  const rid=handled.run_id;run("INSERT INTO active_media VALUES('orig','image'),('fixed','image')");
  plans.get(rid).status='approved';
  imageGeneration.execute=async id=>{
    plans.set(id,{...plans.get(id),status:'succeeded',outputs:[{media_id:'orig',active:true}]});
    return imageGeneration.view(id);
  };
  imageGeneration.settle=async()=>{};
  await worker.handle({p:'/api/play/picture-orders/'+rid+'/execute',req:{method:'POST',headers:{'x-lu-asset-csrf':csrf}},body:{manifest_hash:'h'},json:()=>{}});
  await worker.settle();
  assert.equal(placed.length,1);assert.equal(placed[0].media_id,'fixed');
  const row=one("SELECT * FROM play_line_scene WHERE line_id='l2'");
  assert.equal(row.media_id,'scene-copy-1');assert.equal(row.level,'sexual_activity');assert.equal(row.beat,'sex');assert.equal(JSON.parse(row.display_json).scene_match,true);
  assert.equal(worker.view(rid).attachment,'history');
  assert.equal(conversationSceneLine([{id:'l2',scene:{...JSON.parse(row.display_json),level:'sexual_activity'}},{id:'l3'}]),null);
  const markReady=({run_id})=>plans.set(run_id,{...plans.get(run_id),status:'succeeded',outputs:[{media_id:'orig',active:true}]});
  const newer=await order({});markReady(newer);markReady(latest);
  const placedNew=await worker.place(newer.run_id,0);
  assert.equal(placedNew.attachment,'current');
  const talk={id:'c1',location_id:'loc',status:'open',lines:[{id:'l3'}]};
  assert.equal(currentSnapshot(placedNew,talk),true);
  assert.equal(currentSnapshot(placedNew,{...talk,location_id:'another'}),false);
  assert.equal(currentSnapshot(placedNew,{...talk,lines:[...talk.lines,{id:'l4'}]}),false);
  const stale=await worker.place(latest.run_id,0);
  assert.equal(stale.attachment,'superseded');assert.equal(stale.status,'catalogued');
  assert.equal(currentSnapshot(stale,talk),false);
  assert.equal(one("SELECT media_id FROM play_line_scene WHERE line_id='l3'").media_id,'scene-copy-2');
  const removed=await order({});markReady(removed);
  run("DELETE FROM active_play_lines WHERE id='l3'");
  const finished=await worker.place(removed.run_id,0);
  assert.equal(finished.status,'catalogued');assert.equal(finished.attachment,'retracted');
  const placedCount=placed.length;
  await worker.place(removed.run_id,0);
  assert.equal(placed.length,placedCount);
  db.close();
});
