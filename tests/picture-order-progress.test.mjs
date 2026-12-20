import test from 'node:test';
import assert from 'node:assert/strict';
import {pictureProgress,currentSnapshot,anatomyNote,repairNote,pictureTiming,recordPictureTiming,lastPictureTiming} from '../app/public/picture-order.js';

test('Sogni timings split provider wait from download and registration, without storing private details',()=>{
  const iso=ms=>new Date(100000+ms).toISOString();
  const events=['submitted','provider_submitting','provider_job_created','provider_ready','provider_result_staged','registered']
    .map((event,i)=>({event,created_at:iso([100,300,700,40000,40800,42000][i]),detail:'PRIVATE'}));
  const order={requested_at:100000,plan:{manifest:{provider:'sogni',prompt:'PRIVATE'},events},repair_status:'done',
    repairs:[{started_at:iso(43000),finished_at:iso(58000)},{reason:'LIMITED_VISIBILITY'},{started_at:iso(60000),finished_at:iso(65000)}]};
  const phases={prepare:100,connect:200,submit:400,provider:39300,download:800,register:1200,repair:20000};
  assert.deepEqual(pictureTiming(order),{submitted:100100,phases});
  recordPictureTiming(order);
  assert.deepEqual(lastPictureTiming(),phases);
  const old={plan:{manifest:order.plan.manifest,events:events.filter(e=>!['provider_submitting','provider_ready'].includes(e.event)).map(e=>({...e,created_at:new Date(Date.parse(e.created_at)-500).toISOString()}))}};
  assert.deepEqual(pictureTiming(old).phases,{combined:40100,register:1200});
  recordPictureTiming(old);assert.deepEqual(lastPictureTiming(),phases);
  assert.equal(pictureTiming({plan:{manifest:{provider:'other'},events}}),null);
  assert.equal(pictureTiming({plan:{manifest:order.plan.manifest,events:[]}}),null);
  assert.deepEqual(pictureTiming({...order,requested_at:110000,repair_status:'running',plan:{...order.plan,events:events.slice(0,3)}}).phases,{connect:200,submit:400});
});

const order=(status,extra={})=>({plan:{run_id:'r',status,outputs:[],...extra}});
const one=order('succeeded',{outputs:[{active:true,media_id:'picture'}]});
const snapshot={snapshot:true};

test('F9 reports only numeric local review and placement times and the first visible frame',async()=>{
  const {startPictureClock,visiblePicture}=await import('../app/public/picture-order.js');
  const order={run_id:'r-visible',requested_at:200000,placed_at:204300,output_review:{elapsed_ms:880,actors:['sensitive']},
    plan:{manifest:{provider:'sogni'},events:[{event:'submitted',created_at:new Date(202000).toISOString()}]}};
  recordPictureTiming(order);
  assert.equal(lastPictureTiming().review,880);
  assert.equal(lastPictureTiming().placed,4300);
  startPictureClock(order.run_id,101);
  visiblePicture('another',301);
  assert.equal(lastPictureTiming().visible,undefined);
  visiblePicture(order.run_id,5400);visiblePicture(order.run_id,9000);recordPictureTiming(order);
  assert.equal(lastPictureTiming().visible,5299);
  assert.ok(Object.values(lastPictureTiming()).every(Number.isFinite));
});

test('limited visibility keeps the original without a warning or a failed repair, including older checks',()=>{
  for(const verdict of ['fewer','partial']){
    const note=anatomyNote({verdict,men:2,penises:1});
    assert.match(note,/takarástól/);assert.doesNotMatch(note,/gyanús|hibás|fewer/);
  }
  assert.match(anatomyNote({verdict:'extra',men:2,penises:3}),/kettőződés/);
  const skipped={status:'abstained',reason:'LIMITED_VISIBILITY'};
  assert.match(repairNote(skipped),/nem indult javítás/);
  assert.ok(pictureProgress({...one,repair_status:'done',repairs:[skipped]},snapshot).choose);
});

test('a running picture reports progress and a local save never offers a paid start',()=>{
  assert.equal(pictureProgress(order('running')).poll,2000);
  const pending=pictureProgress(order('generated'));
  assert.ok(pending.saving&&pending.active&&!pending.waiting);
  const retry=pictureProgress(order('generated',{local_save:{attempt:2,max_attempts:6,last_error:'REGISTRATION_FAILED'}}));
  assert.match(retry.message,/2\/6/);
  assert.match(retry.message,/nincs új díj/i);
  assert.ok(retry.saving&&!retry.waiting);
  const delayed=pictureProgress(order('generated'),{savePolls:180});
  assert.ok(delayed.check&&!delayed.poll&&!delayed.waiting);
  const failed=pictureProgress(order('generated',{error_code:'REGISTRATION_FAILED'}));
  assert.ok(failed.waiting&&!failed.check&&!failed.saving&&!failed.active);
  assert.match(failed.message,/helyi mentés/i);
});

test('observations and figures wait for review, only a single active snapshot can auto-select once',()=>{
  assert.ok(!pictureProgress(one).choose);
  assert.ok(pictureProgress(one,snapshot).choose);
  assert.ok(!pictureProgress(one,{...snapshot,autoChosen:'r'}).choose);
  assert.ok(!pictureProgress(order('succeeded',{outputs:[{active:false}]}),snapshot).choose);
  const multi=pictureProgress(order('succeeded',{outputs:[{active:true},{active:true}]}),snapshot);
  assert.ok(!multi.active&&!multi.choose);
  assert.match(multi.message,/választok/i);
  const repairing=pictureProgress({...one,repair_status:'running'},snapshot);
  assert.ok(repairing.active&&!repairing.choose&&repairing.poll===4000);
  assert.match(repairing.message,/utómunka/i);
});

test('a delayed snapshot follows the original line and cannot replace a newer scene',()=>{
  const done={...one,status:'placed',request:{conversation_id:'a'},brief:{line_id:'line',location_id:'home'}};
  const talk={id:'a',status:'open',location_id:'home',lines:[{id:'line'}]};
  assert.equal(currentSnapshot(done,talk),true);
  assert.equal(currentSnapshot(done,{...talk,lines:[...talk.lines,{id:'next'}]}),false);
  assert.equal(currentSnapshot(done,{...talk,id:'b'}),false);
  const ready=pictureProgress(done,snapshot);
  assert.ok(ready.saved&&!ready.choose&&!ready.active);
  assert.match(ready.message,/korábbi/i);
  const orphan=pictureProgress({...done,status:'catalogued'},snapshot);
  assert.ok(orphan.saved&&!orphan.choose);
  assert.match(orphan.message,/katalógus/i);
});

test('uncertain, rejected and failed orders never advance on status checks',()=>{
  for(const status of ['uncertain','failed','rejected','withdrawn','expired']){
    const state=pictureProgress(order(status),snapshot);
    assert.ok(state.stopped&&!state.active&&!state.choose&&!state.waiting&&!state.poll);
  }
});
