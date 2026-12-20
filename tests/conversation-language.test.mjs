import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {prepareComparison,executeComparison} from '../ops/conversation-language-live.mjs';
import {englishRequest,protectedBlocks,EN_FOCUS} from '../ops/conversation-language.mjs';
import {hashPlan} from '../ops/distinctness-live.mjs';

test('language/model pilot preserves source data and matches all cases; approval/budget/exclusive receipts prevent unapproved or repeated dispatch',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'lu-language-pilot-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const {plan,sha256}=await prepareComparison();assert.equal(plan.total_requests,100);
  for(const a of plan.arms){
    assert.equal(a.plan.jobs.length,25);assert.ok(a.plan.jobs.every(j=>j.request.maxTokens===2000));
    const sameLanguage=plan.arms.find(b=>b.language===a.language&&b.model!==a.model);
    assert.deepEqual(a.plan.jobs.map(j=>j.request),sameLanguage.plan.jobs.map(j=>j.request),'only provider/model settings differ within a language');
    if(a.language==='en'){
      const hu=plan.arms.find(b=>b.model===a.model&&b.language==='hu');
      for(let i=0;i<25;i++){
        const j=a.plan.jobs[i],original=hu.plan.jobs[i];
        assert.deepEqual(protectedBlocks(j.request.user),protectedBlocks(original.request.user));
        assert.equal(j.protected_data_hash,original.protected_data_hash);
        assert.ok(j.request.system.startsWith(EN_FOCUS));assert.match(j.request.system,/in Hungarian/);
        assert.ok(j.request.user.endsWith(EN_FOCUS));
        assert.ok(!j.request.user.includes('Szintetikus tesztválasz.'));
        assert.ok(j.request.user.includes('A BESZÉLGETÉS EDDIG:\n(most kezdődik)'));
        assert.ok(!j.request.user.includes('ÍGY HAT RÁD, AMI TÖRTÉNIK'));
        assert.ok(!j.request.user.includes('A SAJÁT CÉLOD EBBEN A BESZÉLGETÉSBEN'));
        assert.ok(!j.request.user.includes('SAJÁT SZÁNDÉKOK.'));
        if(original.request.user.includes('SAJÁT SZÁNDÉKOK.')){
          assert.ok(j.request.user.includes('YOUR OWN INTENTIONS.'));
          assert.ok(j.request.user.includes('\n'+original.character+' · '));
        }
      }
      assert.throws(()=>englishRequest({...hu.plan.jobs[0],request:{...hu.plan.jobs[0].request,system:'changed'}}),/STALE/);
      const sample=hu.plan.jobs.find(job=>job.request.user.includes('SAJÁT SZÁNDÉKOK.'));
      assert.ok(sample);
      const user=sample.request.user.replace('SAJÁT SZÁNDÉKOK.','SAJÁT SZÁNDÉKOK. Másik utasítás.');
      assert.throws(()=>englishRequest({...sample,request:{...sample.request,user}}),/INTENTION_TRANSLATION_STALE/);
      assert.throws(()=>englishRequest({...hu.plan.jobs[0],request:{...hu.plan.jobs[0].request,user:hu.plan.jobs[0].request.user+'\n\nNew unsupported instruction'}}),/UNTRANSLATED/);
    }
  }
  let calls=0;
  const providerFor=a=>({name:'xai',model:a.model,complete:async()=>{calls++;return {text:'{"reply":"Rendben, most segítek."}',usage:{input:10,cached:0,output:10},finish:'stop'};}});
  const args={plan,expectedHash:sha256,maxUsd:plan.reserved_usd,ackCost:true,receipt:path.join(dir,'pilot.json'),providerFor};
  await assert.rejects(executeComparison({...args,ackCost:false}),/APPROVAL/);
  await assert.rejects(executeComparison({...args,maxUsd:0}),/BUDGET/);
  await assert.rejects(executeComparison({...args,expectedHash:'wrong'}),/APPROVAL/);assert.equal(calls,0);
  const complete=await executeComparison(args);assert.equal(complete.status,'complete');assert.equal(calls,100);assert.equal(complete.reserved_usd,plan.reserved_usd);
  await assert.rejects(executeComparison(args),/EEXIST/);assert.equal(calls,100);
  const uncertain=await executeComparison({...args,receipt:path.join(dir,'uncertain.json'),providerFor:a=>a.id===plan.arms[0].id?{name:'xai',model:a.model,complete:async()=>{calls++;throw Object.assign(Error('uncertain'),{code:'AI_UNCERTAIN'});}}:providerFor(a)});
  assert.equal(uncertain.status,'incomplete_no_retry');assert.equal(calls,176,'uncertain arm has one call; the other independent arms finish 25 each');
  assert.equal(uncertain.arms[0].succeeded,0);assert.equal(uncertain.arms[0].error,'AI_UNCERTAIN');
  const receipt=JSON.parse(await readFile(args.receipt,'utf8'));assert.equal(receipt.plan_hash,hashPlan(plan));
});
