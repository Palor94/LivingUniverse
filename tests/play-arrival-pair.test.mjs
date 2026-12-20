import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalGestureHTML,answerGesture,observedPair} from '../app/public/play-arrival.js';

const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
function place(){
  const people=[{id:'b',name:'Béla'},{id:'a',name:'Ádám'},{id:'c',name:'Csaba'}];
  return {people,initiative:{id:'e',actor_id:'a',actor_name:'Ádám',target_id:'b',kind:'signal_partner',
    text:'Béla felé int. <img>',evidence_json:'BIZALMAS',actions:[]}};
}

test('a witnessed wave offers only local navigation to the two men, never an answer on their behalf',async()=>{
  const p=place(),html=arrivalGestureHTML(p,esc);
  assert.deepEqual(observedPair(p),[p.people[1],p.people[0]]);
  assert.match(html,/Béla felé int\. &lt;img>/);
  assert.doesNotMatch(html,/BIZALMAS|<img|data-arrival-action|Csaba|signal_partner/);
  assert.deepEqual([...html.matchAll(/data-arrival-pair="([^"]+)"/g)].map(m=>m[1]),['group','actor']);
  assert.equal((arrivalGestureHTML(p,esc,true).match(/ disabled/g)||[]).length,2);
  for(const action of ['group','actor','talk','accept','decline']){
    await answerGesture(p,action,assert.fail,assert.fail);
  }
  p.initiative.actions=[{action:'accept',label:'Elfogadom'}];
  assert.doesNotMatch(arrivalGestureHTML(p,esc),/data-arrival-action/);
  await answerGesture(p,'accept',assert.fail,assert.fail);
});

test('no local shortcut for missing, changed, duplicated or self-directed participants or a different offer',()=>{
  const p=place(),[b,a,c]=p.people;
  for(const people of [[a,c],[b,c],[b,a,a],[b,b,a],[]]){
    const changed={...p,people};
    assert.equal(observedPair(changed),null);
    assert.doesNotMatch(arrivalGestureHTML(changed,esc),/data-arrival-pair/);
  }
  for(const change of [{target_id:'a'},{target_id:null},{kind:'company'},{actions:[{action:'talk',label:'Beszélek'}]}]){
    const changed={...p,initiative:{...p.initiative,...change}};
    assert.equal(observedPair(changed),null);
    assert.doesNotMatch(arrivalGestureHTML(changed,esc),/data-arrival-pair/);
  }
  assert.equal(observedPair(null),null);
});
