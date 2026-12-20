import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {createRequire} from 'node:module';
import {judgeAnatomy,decodeDetections,NUDENET_LABELS,anatomyCheckAvailable,createAnatomyCheck} from '../app/anatomy-check.mjs';
import {localDir} from '../app/local-identity.mjs';
import {installPlayImageWorker} from '../app/play-image-worker.mjs';

const penis=(score,box)=>({label:'MALE_GENITALIA_EXPOSED',score,box});

test('anatomy judge: one organ per box, nested boxes merge, weak boxes ignored',()=>{
  assert.deepEqual(judgeAnatomy([penis(.6,[0,0,100,50]),penis(.5,[300,0,400,60])],{men:2}).verdict,'ok');
  // Shaft and testicles found as two boxes, the smaller mostly inside the larger: one organ.
  const merged=judgeAnatomy([penis(.51,[832,599,1061,710]),penis(.35,[981,597,1077,708])],{men:2});
  assert.equal(merged.penises,1);assert.equal(merged.verdict,'partial');
  assert.equal(judgeAnatomy([],{men:2}).verdict,'partial');
  assert.equal(judgeAnatomy([penis(.9,[0,0,50,50])],{men:3}).verdict,'partial');
  assert.equal(judgeAnatomy([penis(.7,[0,0,50,50]),penis(.6,[100,0,150,50]),penis(.5,[200,0,250,50])],{men:2}).verdict,'extra');
  assert.equal(judgeAnatomy([penis(.2,[0,0,50,50])],{men:1}).penises,0);
  // A partly hidden second penis (0.27) still counts; a weak extra box (0.31) never makes 'extra'.
  assert.equal(judgeAnatomy([penis(.6,[0,0,50,50]),penis(.27,[200,0,250,50])],{men:2}).verdict,'ok');
  const weakExtra=judgeAnatomy([penis(.64,[0,0,50,50]),penis(.46,[100,0,150,50]),penis(.31,[400,0,450,50])],{men:2});
  assert.equal(weakExtra.verdict,'ok');assert.equal(weakExtra.penises,2);
  assert.equal(judgeAnatomy([{label:'FACE_MALE',score:.9,box:[0,0,9,9]}],{}).verdict,'unknown');
});

test('YOLO head decoding scales boxes back and keeps overlapping boxes of different classes',()=>{
  const classes=NUDENET_LABELS.length,anchors=3,data=new Float32Array((4+classes)*anchors);
  const put=(i,[cx,cy,w,h],label,score)=>{data[i]=cx;data[anchors+i]=cy;data[2*anchors+i]=w;data[3*anchors+i]=h;data[(4+NUDENET_LABELS.indexOf(label))*anchors+i]=score;};
  put(0,[100,100,40,20],'MALE_GENITALIA_EXPOSED',.8);
  put(1,[105,100,40,20],'ANUS_EXPOSED',.6); // same place, other class: both stay
  put(2,[102,100,40,20],'MALE_GENITALIA_EXPOSED',.4); // duplicate of anchor 0: suppressed
  const found=decodeDetections(data,anchors,{scale:2,width:1000,height:1000});
  assert.deepEqual(found.map(d=>d.label),['MALE_GENITALIA_EXPOSED','ANUS_EXPOSED']);
  assert.deepEqual(found[0].box,[160,180,240,220]);
});

test('explicit snapshot orders get one local count per variant, once; other orders and a missing install get none',async()=>{
  const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT);');
  const one=(sql,...a)=>db.prepare(sql).get(...a),all=(sql,...a)=>db.prepare(sql).all(...a),run=(sql,...a)=>db.prepare(sql).run(...a);
  const plans=new Map(),calls=[];let installed=true;
  const imageGeneration={capabilities:()=>({providers:[]}),view:rid=>structuredClone(plans.get(rid))};
  const anatomy={check:async(mediaId,{men})=>{calls.push(mediaId);return installed?{verdict:mediaId.endsWith('1')?'ok':'fewer',penises:mediaId.endsWith('1')?2:1,men}:{verdict:'unavailable'};}};
  const worker=installPlayImageWorker({one,all,run,imageGeneration,sessions:{get:()=>null},playAssets:{},playMode:{},origin:{},palor:()=>null,identity:{},anatomy});
  const order=(content,outputs)=>{const rid=randomUUID();plans.set(rid,{run_id:rid,status:'succeeded',manifest:{},outputs:outputs.map(media_id=>({media_id,active:true}))});
    run('INSERT INTO application_settings VALUES(?,?)','play-image-order:'+rid,JSON.stringify({run_id:rid,request:{},brief:{target:'scene',content_expected:content},status:'prepared',checks:[]}));return rid;};
  const get=async rid=>{let out;await worker.handle({p:'/api/play/picture-orders/'+rid,req:{method:'GET',headers:{}},url:new URL('http://x/'),json:v=>{out=v;}});return out;};
  try{
    installed=false;const pending=order('sexual_activity',['m-0','m-1']);
    assert.equal((await get(pending)).anatomy,undefined);calls.length=0;
    installed=true;const first=await get(pending);
    assert.deepEqual(first.anatomy.map(a=>a.verdict),['fewer','ok']);assert.equal(first.anatomy[0].men,2);assert.deepEqual(calls,['m-0','m-1']);
    await get(pending);assert.equal(calls.length,2);
    calls.length=0;await get(order('nudity',['n-1']));await get(order('non_intimate',['e-1']));assert.equal(calls.length,0);
  }finally{db.close();}
});

test('installed detector runs end to end on a synthetic picture',{skip:!anatomyCheckAvailable()&&'local anatomy model not installed'},async()=>{
  const sharp=createRequire(path.join(localDir(),'node','package.json'))('sharp');
  const picture=await sharp({create:{width:900,height:600,channels:3,background:{r:120,g:140,b:160}}}).png().toBuffer();
  const found=await (await createAnatomyCheck()).detect(picture);
  assert.ok(Array.isArray(found));
  assert.equal(judgeAnatomy(found,{men:2}).penises,0);
});
