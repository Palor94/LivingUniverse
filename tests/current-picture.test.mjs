import test from 'node:test';
import assert from 'node:assert/strict';
import {turnBody,bodyLines} from '../app/play/body-tracker.mjs';
import {currentPicture} from '../app/play/current-picture.mjs';
import {pairNotes,pairRecall} from '../app/play/pair-memory.mjs';
import {commitIntimacyArc} from '../app/play/intimacy-arc.mjs';
import {record} from '../app/offscreen-life.mjs';
import {validateExperienceText} from '../app/social-experiences.mjs';
import {clothingPanelHTML} from '../app/public/clothing-continuity.js';
import {pickChoices} from '../app/play/suggestions.mjs';
import {normalizeEvents} from '../app/world-prompts.mjs';

const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel'}];
const turn=(prev,text,proposal)=>turnBody(prev,proposal,{cast,lines:[{speaker:'p',text}]});
test('last movement wins, obsolete evidence cannot restore the previous pose',()=>{
  const first=turn(null,'*Leülök, majdani terveimen gondolkodom. Felállok.*');
  assert.equal(first.people[0].posture,'áll');
  const second=turn(first,'*Az ablak felé nézek.*',{people:[{name:'Palor',facing:'ablak felé',quote:'ablak felé nézek'}]});
  assert.match(bodyLines(second).join(' '),/áll, ablak felé/);
  assert.deepEqual(turn(second,'Szia!',{people:[{name:'Palor',posture:'ül',quote:'Leülök'}]}),second);
});
test('picture combines visible state and clothing, escapes HTML and honors corrections',()=>{
  const memo={visual:'<mosoly>',body:turn(null,'*Leülök.*')};
  const clothing={people:[{id:'p',name:'Palor',items:[{name:'kabát',state:'removed',where:'szék'}]}]};
  const picture_description=currentPicture({place:'Terem',cast,clothing,memo});
  assert.match(picture_description,/kabát levéve szék/);
  const html=clothingPanelHTML({channel:'in_person',picture_description},x=>x,x=>x.replaceAll('<','&lt;'));
  assert.match(html,/Aktuális képleírás/);assert.doesNotMatch(html,/<mosoly>/);
  memo.body.owner={text:'Mindketten állnak.'};
  assert.doesNotMatch(currentPicture({cast,clothing,memo}),/mosoly|Palor: ül/);
});
test('personal recall needs an actual line from the attributed speaker',()=>{
  const n={kind:'wish',speaker:'character',quote:'Visszajönnék ide.'};
  const ls=[{speaker:'character',text:n.quote,id:'1'}];
  const pair_notes=pairNotes([n,{...n,speaker:'palor'},{...n,quote:'Más'}],ls);
  assert.equal(pair_notes.length,1);
  assert.match(pairRecall([{world_day:'2026-12-06',summary_json:JSON.stringify({pair_notes})}]),/Visszajönnék/);
  assert.deepEqual(pairNotes([n],[...ls,{speaker_id:'guest:1'}]),[]);
});
test('participants can rest separately and resume, without attributing another man’s words',()=>{
  const quote='Most pihenek.',plan={cast,playerId:'p',state:{phase:'settling'}};
  const next=commitIntimacyArc(plan,{phase:'building',quote,participants:cast.map(({id})=>({id,phase:'resting',quote}))},
    {beat:'sex',spoken:[{id:'a',text:quote}]});
  assert.equal(next.phase,'building');assert.deepEqual(Object.keys(next.individual),['a']);
});
test('private invitation requires two expressed interests and stays a proposal',()=>{
  const p={a:cast[1],b:{id:'b',name:'Teszt Béla'},level:2,roll:0.1,location_name:'Park'};
  const days=Array.from({length:28},(_,i)=>'2026-11-'+String(i+1).padStart(2,'0'));
  const invite=days.map(day=>record(p,'este',{day,a:1,b:1})).find(x=>x.invitation);
  const follow=record(p,'este',{day:'2026-12-02',a:1,b:1,pending:{id:'earlier',...invite.invitation}});
  assert.equal(follow.private,true);assert.equal(follow.answer.id,'earlier');
  assert.equal(follow.memories.length,2);
  assert.equal(invite.private,true);assert.match(invite.summary,/nyitott/);
  assert.ok(days.every(day=>!record(p,'este',{day,a:1,b:0}).invitation));
  const [event]=normalizeEvents({events:[{character_ids:['a','b'],title:'Este',summary:'Kettesben.',intimate:true}]},
    {allowed:new Set(['a','b']),knownPairs:['a|b'],slotId:'este',locationExists:()=>false});
  assert.equal(event.payload.private,true);
});
test('direct attraction differs from a question, negation or reported speech',()=>{
  const accept=quote=>validateExperienceText({kind:'attraction',quote});
  assert.ok(accept('Nagyon tetszel.'));assert.ok(accept('Vonzónak talállak.'));
  for(const q of ['Nem kívánlak.','Vágyom rád?','Azt mondta, nagyon tetszel.'])assert.equal(accept(q),null);
});
test('three suggestions can cover three directions before repeating one',()=>{
  const c=[['lépés','*Leülök.*'],['lépés','*Felállok.*'],['szó','Tetszel.'],['csavar','Versenyezzünk!']];
  assert.deepEqual(pickChoices(c.map(([slot,text])=>({slot,text}))),[c[0][1],c[2][1],c[3][1]]);
});
