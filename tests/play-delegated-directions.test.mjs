import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chooseIntimacyDirection} from '../app/play/intimacy-direction.mjs';
import {commitIntimacyContinuity,intimacyContinuityPrompt} from '../app/play/intimacy-continuity.mjs';
import {intimacyArcPrompt} from '../app/play/intimacy-arc.mjs';
import {dialogueWindow} from '../app/play/dialogue-context.mjs';

const cast=[{id:'p',name:'Palor',preferences:[]},{id:'a',name:'Ábel',preferences:['teszt']}];
const plan={state:{phase:'building'},cast,playerId:'p'};
const choose=options=>chooseIntimacyDirection({plan,seed:'delegated',delegated:true,...options});

test('a delegated pair no longer asks to take over, switch roles or pass the next step back',()=>{
  for(const kind of ['lead','challenge','intimacy','closeness']){
    const intention={kind,state:'accepted',actorId:'a',targetId:'p'};
    assert.equal(choose({intention,delegated:false}).id,'own_'+kind);
    const direction=choose({intention});
    assert.ok(!direction.id.startsWith('own_'));
    assert.equal(direction.actorId,undefined);
    assert.doesNotMatch(direction.prompt,/kérdezd|kérj egy|szerepet cserélni|átveheted|mit kér/iu);
  }
  const group={plan:{...plan,cast:[...cast,{id:'b'}]}};
  assert.deepEqual(choose(group),choose({...group,delegated:false}));
});

test('delegated actions keep the rotation and still yield to a real request, a pause or a fresh reaction',()=>{
  const ids=['rhythm','initiative','feedback','preference'];
  for(const id of ids){
    const options={plan:{...plan,state:{phase:'building',directions:ids.filter(i=>i!==id)}}};
    const direction=choose(options);
    assert.equal(direction.id,id);
    assert.equal(direction.id,choose({...options,delegated:false}).id);
    assert.doesNotMatch(direction.prompt,/ugyanaz a mozdulat|mit kér|\?/u);
  }
  for(const pace of ['stop','slower'])assert.equal(choose({plan:{...plan,pace}}),null);
  assert.equal(choose({plan:{...plan,slow:true}}).id,'slower_rhythm');
  for(const [by,to] of [['p','a'],['a','p']])
    assert.equal(choose({scene:{requests:[{by,to,status:'open'}]}}),null);
  assert.equal(choose({scene:{individual:{a:{phase:'resting'}}}}),null);
  assert.equal(choose({scene:{reactions:[{by:'p',to:'a',age:0,status:'pending'}]}}).id,'reaction');
});

test('a long transcript contains each recent turn once even across packs and mixed one- and two-line turns',()=>{
  const history=[];
  let continuity;
  for(let n=0;n<9;n++){
    const lines=[{id:'a',text:'TESZT_MOZDULAT_'+n}];
    if(n===0||n===4)lines.unshift({id:'p',text:'TESZT_JELZÉS_'+n});
    continuity=commitIntimacyContinuity(continuity,null,{cast,placeId:'home',phase:'building',lines,firstLine:history.length});
    history.push(...lines.map((l,i)=>({text:l.text,speaker:l.id==='p'?'palor':'character',turn_start:i===0})));
  }
  const before=structuredClone(continuity);
  const transcript=dialogueWindow(history,null,true),transcriptStart=history.length-transcript.length;
  assert.equal(transcriptStart,4);
  const arc={...plan,state:{...plan.state,continuity}};
  const prompt=intimacyArcPrompt(arc,null,'home',{transcriptStart});
  assert.match(prompt,/TESZT_MOZDULAT_2/);
  assert.doesNotMatch(prompt,/TESZT_MOZDULAT_[3-8]|TESZT_JELZÉS_4/);
  assert.doesNotMatch(intimacyArcPrompt(arc,null,'home',{transcriptStart:0}),/TESZT_MOZDULAT/);
  assert.match(intimacyArcPrompt(arc,null,'home'),/TESZT_MOZDULAT_8/);
  assert.deepEqual(continuity,before);
});

test('transcript exclusion preserves poses, closing history, witness boundaries and unindexed quotes',()=>{
  const event=(quote,firstLine,audience=['p','a'])=>({phase:'opening',audience,firstLine,events:[{id:'a',quote}]});
  const state={placeId:'home',poses:[{id:'a',position:'A kanapén ülök.'}],
    packs:[[event('régi sor'),event('új sor',1),event('titkos sor',0,['a'])]]};
  const prompt=options=>intimacyContinuityPrompt(state,cast,'home',options);
  const filtered=prompt({transcriptStart:1});
  assert.match(filtered,/A kanapén ülök/);
  assert.match(filtered,/régi sor/);
  assert.doesNotMatch(filtered,/új sor|titkos sor/);
  assert.equal(prompt({closing:true,transcriptStart:0}),prompt({closing:true}));
  for(const transcriptStart of [null,-1,1.5,'1'])assert.equal(prompt({transcriptStart}),prompt({}));
});
