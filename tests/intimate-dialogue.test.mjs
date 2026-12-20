import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hashPlan} from '../ops/distinctness-live.mjs';
import {dialogueMetrics,dialoguePlan,runDialogues} from '../ops/intimate-dialogue.mjs';

test('two actual Play games with local replies retain their own history, reserve before dispatch, and stop locally',async()=>{
  const plan=dialoguePlan();let sent=0,latest;
  const provider={model:plan.model,name:plan.provider,async complete(r){
    const row=latest.logs.flat().find(x=>x.hash===hashPlan(r));
    assert.equal(row.status,'sending');
    assert.ok(row.reserve>0);
    assert.ok(!r.user.includes('BIZALMAS_REJTETT'));
    const reply=r.user.includes('16 cm')?'16 cm. Borotvált. Aktív. Bőr.':'21 cm. Természetes. Passzív. Selyem.';
    sent++;
    return {finish:'stop',text:JSON.stringify({reply,beat:'kiss',choices:[],spark:0}),usage:{input:4000,output:100}};
  }};
  const args={plan,provider,hash:hashPlan(plan),cap:plan.cap,ack:true,save:async x=>{latest=x;}};
  for(const change of [{cap:1},{ack:false},{hash:'x'},{plan:{...plan,scripts:['a']}}])
    await assert.rejects(runDialogues({...args,...change}),/CHECK_APPROVAL/);
  assert.equal(sent,0);
  const log=await runDialogues(args);
  assert.equal(log.status,'complete');assert.equal(sent,20);
  for(const c of log.metrics.cases){
    assert.equal(c.turns,10);assert.equal(c.unique,1);assert.equal(c.previous_reply_in_context,9);
    assert.ok(c.reused_phrases>.7);
    assert.deepEqual(Object.values(c.control),['match','match','match','match']);
  }
  assert.equal(log.metrics.identical_turns,0);
  const failed=await runDialogues({...args,provider:{...provider,complete:async()=>{throw Object.assign(Error(),{code:'AI_UNCERTAIN'});}}});
  assert.equal(failed.status,'stopped_no_retry');
  assert.ok(failed.committed>0);assert.ok(failed.logs.every(l=>l.length<=1));
});

test('material mentions exclude a reference to his skin and the automatic score excludes silent stage directions',()=>{
  const example=(turn,reply)=>({turn,status:'complete',reply});
  const result=dialogueMetrics([[example(1,'A bőröd meleg.'),example(4,'Olajat.'),example(9,'*Bőr. Aktív.*')],[]]);
  assert.deepEqual(result.cases[0].spontaneous_material_mentions,[]);
  assert.equal(result.cases[0].material_question_mention,false);
  assert.equal(result.cases[0].control.fetishes,'unclear');
});
