import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareFlow,commitFlow,flowAim} from '../app/conversation-flow.mjs';
import {relevantOpportunity,tacticCandidates,ambiguousRequests,validReview} from '../app/conversation-learning.mjs';

const goal='Segítséget kérni a kert rendbetételéhez.';
const cast=[{id:'a',name:'Teszt Ádám',profile:{values:{goals:{value:goal}}}}];
const plan=opts=>prepareFlow({cast,day:'2026-11-24',...opts});
const own=text=>[{id:'a',text,line_id:'line-a'}];
const attempt=(p,outcome,quote,tactic='act')=>[{actor_id:'a',intent_id:p.state.people[0].intents[0].id,tactic,outcome,quote,expected:'A kert rendbetétele.'}];
const start=()=>{const p=plan(),q='Elkezdem a kert rendbetételét.';return commitFlow(p,[],own(q),attempt(p,'attempted',q));};

test('a greeting is only a cue; only an affirmative current invitation can re-cue a still-open goal',()=>{
  const first=plan(),state=commitFlow(first,[],own('Szia.'));
  assert.equal(state.people[0].attempts.length,0);
  for(const text of ['Beszéljünk a kert rendbetételéről.','Nem kérek segítséget a kert rendbetételéhez.','Holnap segítek a kert rendbetételében.','Ha segítek a kert rendbetételében, örülsz?','Azt mondta: „segítek a kert rendbetételében”.']){
    assert.equal(relevantOpportunity(goal,text),false,text);
    assert.equal(flowAim(plan({memo:{flow:state},playerText:text}),'a'),'',text);
  }
  const text='Segítek a kert rendbetételében, kezdjük.';
  assert.match(flowAim(plan({memo:{flow:state},playerText:text}),'a'),/Segítséget kérni a kert/);
  const offered=structuredClone(state);offered.people[0].intents[0].status='addressed';
  assert.equal(flowAim(plan({memo:{flow:offered},playerText:text}),'a'),'','resolved requests never re-cue');
  assert.equal(offered.people[0].intents[0].goal_state,undefined,'underlying goal is still not claimed satisfied');
});

test('attempt outcomes need a prior real attempt and relevant realized evidence; clipped negation cannot settle a goal',()=>{
  const first=plan();
  for(const q of ['Holnap elkezdem a kert rendbetételét.','Ha elkezdem a kert rendbetételét, akkor jobb lesz.'])assert.equal(commitFlow(first,[],own(q),attempt(first,'attempted',q)).people[0].attempts.length,0);
  assert.equal(commitFlow(first,[],own('Elkészült a kert.'),attempt(first,'succeeded','Elkészült a kert.')).people[0].attempts.length,0);
  const state=start(),p=plan({memo:{flow:state}});
  for(const [source,quote] of [['Elkészült a reggeli.','Elkészült a reggeli.'],['Sikerült közelebb kerülnöm a célomhoz.','Sikerült közelebb kerülnöm a célomhoz.'],['Nem sikerült a kert rendbetétele.','sikerült a kert rendbetétele'],['Holnap elkészült a kert.','elkészült a kert']]){
    const after=commitFlow(p,[],own(source),attempt(p,'succeeded',quote));
    assert.equal(after.people[0].attempts.length,1,source);assert.notEqual(after.people[0].intents[0].goal_state,'satisfied');
  }
  const after=commitFlow(p,[],own('Elkészült a kert rendbetétele.'),attempt(p,'succeeded','Elkészült a kert rendbetétele.'));
  assert.equal(after.people[0].intents[0].goal_state,'satisfied');
  assert.equal(after.people[0].attempts[1].attempt_id,after.people[0].attempts[0].attempt_id);
});

test('one terminal result per attempt; separate attempts can learn separate outcomes without changing traits',()=>{
  let state=start(),p=plan({memo:{flow:state}}),q='Nem sikerült a kert rendbetétele.';
  state=commitFlow(p,[],own(q),attempt(p,'failed',q));
  assert.equal(state.people[0].attempts.length,2);
  p=plan({memo:{flow:state}});state=commitFlow(p,[],own(q),attempt(p,'failed',q));
  assert.equal(state.people[0].attempts.length,2,'duplicate outcome gets no further weight');
  assert.equal(tacticCandidates(cast[0].profile,state.people[0].attempts).find(x=>x.id==='act').eligible,false,'failed approach loses preference');
  p=plan({memo:{flow:state}});q='Elkezdem a kert rendbetételét másképpen.';
  state=commitFlow(p,[],own(q),attempt(p,'attempted',q,'reframe'));
  p=plan({memo:{flow:state}});q='Elkészült a kert rendbetétele.';state=commitFlow(p,[],own(q),attempt(p,'succeeded',q));
  assert.equal(state.people[0].attempts.length,4);
  assert.notEqual(state.people[0].attempts[0].attempt_id,state.people[0].attempts[2].attempt_id);
  p=plan({memo:{flow:state}});state=commitFlow(p,[],own(q),attempt(p,'succeeded',q));assert.equal(state.people[0].attempts.length,4);
  assert.deepEqual(cast[0].profile,{values:{goals:{value:goal}}});
});

test('invalid or new flow IDs cannot bypass semantic review; a gesture or removed metadata cannot repair a repeated demand',()=>{
  const p=plan(),id=p.state.people[0].intents[0].id,q='Kérlek, segíts a kert rendbetételében!';
  const state=commitFlow(p,[{actor_id:'a',intent_id:id,status:'offered',quote:q}],own(q)),next=plan({memo:{flow:state}});
  const draft=own('Most jól jönne a segítséged a kertben!');
  for(const raw of [[],[{actor_id:'a',intent_id:'invented',status:'offered',quote:'bogus'}],[{actor_id:'a',intent_id:'new',status:'offered',quote:draft[0].text}]])assert.equal(ambiguousRequests(next,raw,draft).length,1);
  const checks=ambiguousRequests(next,[],draft),review=[{actor_id:'a',verdict:'repeated',intent_id:id,span_id:checks[0].spans[0].id,reason:'Ugyanaz a kérés.',quote:draft[0].text}];
  assert.equal(validReview(checks,review,draft,own(draft[0].text+' *Bólintok.*')),false);
  assert.equal(validReview(checks,[{...review[0],quote:'*Bólintok.*'}],own(draft[0].text+' *Bólintok.*'),draft),false);
  assert.equal(validReview(checks,review,draft,own('Értem. *Leteszem a kesztyűt, és leülök melléd.*')),true);
  assert.equal(validReview(checks,[{...review[0],actor_id:'other'}],draft,own('Értem.')),false);
});
