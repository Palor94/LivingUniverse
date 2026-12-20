import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalGestureHTML,answerGesture} from '../app/public/play-arrival.js';

const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
function fixture(){
  const person={id:'a',name:'Teszt Ábel'};
  const initiative={id:'event/1',revision:4,actor_id:person.id,actor_name:person.name,kind:'offer_seat',
    text:'Helyet mutat. <img>',evidence_json:'PRIVÁT',
    actions:[{action:'accept',label:'Odaülök'},{action:'talk',label:'Beszélgetek vele'},{action:'decline',label:'Most nem'}]};
  return {people:[person],initiative};
}

test('a gesture shows only the actor, visible text and offered reactions, even when there is no sprite',()=>{
  const place=fixture(),html=arrivalGestureHTML(place,esc);
  assert.match(html,/Teszt Ábel/);
  assert.match(html,/Helyet mutat\. &lt;img>/);
  assert.doesNotMatch(html,/PRIVÁT|<img|event\/1|offer_seat/);
  assert.deepEqual([...html.matchAll(/data-arrival-action="([^"]+)"/g)].map(m=>m[1]),['accept','talk','decline']);
  place.initiative.actions=[];
  assert.match(arrivalGestureHTML(place,esc),/Helyet mutat/);
  assert.doesNotMatch(arrivalGestureHTML(place,esc),/<button/);
  assert.equal(arrivalGestureHTML({...place,people:[]},esc),'');
  assert.equal(arrivalGestureHTML({people:place.people},esc),'');
});

test('the invitation endpoint gets only an offered action and its original revision, not the actor or text',async()=>{
  const place=fixture(),calls=[],answer={state:'accepted',text:'Leültél mellé.'};
  const api=async(...args)=>{calls.push(args);return answer;};
  const open=actor=>calls.push(['opener',actor.id]);
  assert.equal(await answerGesture(place,'accept',api,open),answer);
  await answerGesture(place,'talk',api,open);
  await answerGesture(place,'unknown',api,open);
  await answerGesture({...place,people:[]},'talk',api,open);
  assert.deepEqual(calls,[
    ['/api/play/initiatives/event%2F1/respond',{action:'accept',expectedRevision:4}],
    ['opener','a']
  ]);
});
