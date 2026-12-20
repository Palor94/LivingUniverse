import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {referenceFixture} from './generation-reference-fixture.mjs';
import {guideNote} from '../app/image-generation.mjs';

async function setup(t,options={},waitForPair=false){
  const counts={batches:[],decoded:0,cropped:0,active:0,peak:0};
  const pair=Promise.withResolvers();
  const fixture=await referenceFixture({
    availabilityMany:async files=>{
      counts.batches.push(files);
      return new Map(files.map(file=>[file,'local']));
    },
    decodeImage:async()=>{
      counts.decoded++;counts.active++;counts.peak=Math.max(counts.peak,counts.active);
      if(counts.active===2)pair.resolve();
      if(waitForPair)await pair.promise;
      counts.active--;
    },
    cropImage:async(bytes,crop)=>{
      counts.cropped++;
      return {data:Buffer.from(JSON.stringify(crop)).toString('base64'),mimeType:'image/jpeg'};
    },
    ...options
  });
  t.after(fixture.close);
  return {...fixture,counts};
}

test('one Windows batch per phase, two decoding lanes and no shared provider buffers',{timeout:10000},async t=>{
  const f=await setup(t,{},true);
  await f.dispatch(await f.approve(await f.quote(await f.prepare())));
  assert.deepEqual(f.counts.batches,[f.files,f.files,f.files,f.files]);
  assert.equal(f.counts.decoded,4);
  assert.equal(f.counts.cropped,2);
  assert.equal(f.counts.peak,2);
  assert.equal(f.sent.length,1);assert.deepEqual(f.sent,f.quoted);
  assert.deepEqual(f.sent[0].map(([,type])=>type),['image/jpeg','image/png','image/jpeg','image/png']);
  assert.equal(new Set(f.sent[0].map(([digest])=>digest)).size,4);
  // A new order must start cold even with the exact same inputs.
  await f.prepare();
  assert.equal(f.counts.decoded,8);assert.equal(f.counts.cropped,4);
});

test('local warmup is scoped to the order and the actual crop, without uploads or grants',async t=>{
  const f=await setup(t),key=randomUUID();
  await f.prewarm(key,f.characters);
  assert.equal(f.counts.decoded,4);
  assert.equal(f.one('SELECT count(*) n FROM image_generation_runs').n,0);
  assert.equal(f.sent.length+f.quoted.length,0);
  const {revision_id}=f.characters[0];
  const refs=JSON.parse(f.one('SELECT references_json FROM canon WHERE id=?',revision_id).references_json);
  refs[0].crop.w=.4;
  f.run('UPDATE canon SET references_json=? WHERE id=?',JSON.stringify(refs),revision_id);
  await f.prepare(key);
  assert.equal(f.counts.cropped,3);
  await f.prewarm(randomUUID(),f.characters);
  await f.prepare();
  assert.equal(f.counts.cropped,7);
});

test('cached crops cannot bypass an offline source, modified bytes, removed reference or unsafe path',async t=>{
  let phase=0;
  const f=await setup(t,{availabilityMany:async files=>new Map(files.map((file,i)=>[file,phase===1&&i===0?'online':'local']))});
  const p=await f.approve(await f.quote(await f.prepare()));
  phase=1;await assert.rejects(f.dispatch(p),{code:'REFERENCE_OFFLINE'});phase=2;
  const original=await fs.readFile(f.files[0]),changed=Buffer.from(original);changed[127]^=1;
  await fs.writeFile(f.files[0],changed);
  await assert.rejects(f.dispatch(p),{code:'REFERENCE_CHANGED'});
  await fs.writeFile(f.files[0],original);
  const {revision_id,reference_ids:[mid]}=f.characters[0];
  f.run('UPDATE media SET relative_path=? WHERE id=?','../outside.png',mid);
  await assert.rejects(f.dispatch(p),{code:'UNSAFE_REFERENCE'});
  f.run("UPDATE canon SET references_json='[]' WHERE id=?",revision_id);
  await assert.rejects(f.dispatch(p),{code:'STALE_REFERENCE'});
  assert.equal(f.sent.length,0);
});

test('a changing media path or binding during Windows availability lookup blocks the send',async t=>{
  let during;
  const f=await setup(t,{availabilityMany:async files=>{
    during?.();return new Map(files.map(file=>[file,'local']));
  }});
  const p=await f.approve(await f.quote(await f.prepare()));
  during=()=>f.run('UPDATE media SET relative_path=? WHERE id=?','different.png',f.characters[0].reference_ids[0]);
  await assert.rejects(f.dispatch(p),{code:'REFERENCE_UNAVAILABLE'});
  assert.equal(f.sent.length,0);
});

test('neutral staging diagrams describe spacing and posture while the scene text controls hands and gaze',()=>{
  const text=guideNote(5,['A','B'],{method:'conversation-staging-v1'});
  assert.match(text,/spacing/i);assert.match(text,/posture/i);assert.match(text,/hand.*gaze/i);
  assert.match(guideNote(5,['A','B']),/limbs and contact exactly/);
});
