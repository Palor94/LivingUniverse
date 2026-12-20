import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {prepareIntimacyProbe,runIntimacyProbe,scoreReceipts} from '../ops/intimacy-live.mjs';

test('real Play requests, offline answers, approval and one-shot billing controls',async t=>{
  const base=await mkdtemp(path.join(os.tmpdir(),'lu-intimacy-check-'));
  t.after(()=>rm(base,{recursive:true,force:true}));
  const {plan,sha256}=await prepareIntimacyProbe();
  assert.equal(plan.jobs.length,3);
  assert.ok(plan.estimated_usd>0&&plan.reserved_usd>plan.estimated_usd);
  for(const {request,expected} of plan.jobs){
    assert.equal(request.user.match(/INTIM ADATLAP/gu)?.length,1);
    assert.match(request.user,/Palor: Szeretnélek jobban megismerni/);
    for(const s of Object.values(expected))assert.ok(request.user.includes(s));
  }
  const replies=['16 cm. Borotvált. Aktív. Bőr.','21 cm. Természetes. Passzív. Selyem.','18 cm. Nyírt. Váltós. Latex.'];
  let calls=0;
  const receipt=path.join(base,'result.json');
  const provider={name:'xai',model:plan.model,complete:async request=>{
    assert.deepEqual(request,plan.jobs[calls].request);
    const log=JSON.parse(await readFile(receipt,'utf8'));
    assert.equal(log.reserved_usd,plan.reserved_usd);
    assert.equal(log.results[calls].status,'sending');
    return {text:JSON.stringify({reply:replies[calls++],choices:['28 cm']}),finish:'stop',usage:{input:3000,output:100}};
  }};
  const args={plan,hash:sha256,cap:plan.reserved_usd,ack:true,receipt,provider};
  for(const change of [{ack:false},{hash:'invalid'},{cap:0},{cap:NaN},{provider:{...provider,model:'other'}},{plan:{...plan,synthetic:false}}])
    await assert.rejects(runIntimacyProbe({...args,...change}));
  assert.equal(calls,0);
  const result=await runIntimacyProbe(args);
  assert.equal(calls,3);
  assert.deepEqual(result.totals,{match:12,conflict:0,unclear:0});
  await assert.rejects(runIntimacyProbe(args),{code:'EEXIST'});
  assert.equal(calls,3);
  const stopped={...args,receipt:path.join(base,'failed.json'),provider:{...provider,async complete(){
    calls++;
    throw Object.assign(Error('no response'),{code:'AI_UNCERTAIN'});
  }}};
  await assert.rejects(runIntimacyProbe(stopped),{code:'AI_UNCERTAIN'});
  const log=JSON.parse(await readFile(stopped.receipt,'utf8'));
  assert.equal(log.status,'stopped_no_retry');
  await assert.rejects(runIntimacyProbe(stopped),{code:'EEXIST'});
  assert.equal(calls,4);
  const unsent={...stopped,unsent:true,provider:{...provider,async complete(request){
    assert.deepEqual(request,plan.jobs[calls-3].request);
    return {text:JSON.stringify({reply:replies[calls++-3]}),finish:'stop',usage:{input:4000,output:110}};
  }}};
  await assert.rejects(runIntimacyProbe({...unsent,ack:false}),/APPROVAL/);
  await assert.rejects(runIntimacyProbe({...unsent,receipt}),/NO_UNSENT_JOBS/);
  await runIntimacyProbe(unsent);
  await assert.rejects(runIntimacyProbe(unsent),{code:'EEXIST'});
  const local=await scoreReceipts(plan,stopped.receipt);
  assert.equal(calls,6);
  assert.deepEqual(local.results.map(r=>r.status),['stopped_no_retry','complete','complete']);
  assert.ok(local.known_usd+local.uncertain_reserve_usd<plan.reserved_usd);
  assert.equal(local.results[1].score.fetishes,'match');
});
