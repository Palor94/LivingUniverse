import {test} from 'node:test';
import assert from 'node:assert/strict';
import {flirtingStyle,placeBehavior,invitationAllowed,FLIRTING_RULE} from '../app/play/lifelike.mjs';
import {MEETING_VENUES} from '../app/play/solo-activities.mjs';
const profile=v=>({template:{fields:Object.keys(v).map(id=>({id,max:10}))},values:Object.fromEntries(Object.entries(v).map(([id,value])=>[id,{value}]))});
test('the reeds motive belongs to visitors in person, independently of their current activity',()=>{
  const reeds=MEETING_VENUES.get('reeds'),activity='Az ösvényen sétál.';
  const prompt=placeBehavior({outdoorMeeting:reeds,activity});
  assert.ok(prompt.includes(reeds.visitorIntent)&&prompt.includes(activity));
  assert.doesNotMatch(prompt,/A puszta jelenlétből nem ismered más szándékát/);
  assert.ok(!placeBehavior({channel:'phone',outdoorMeeting:reeds}).includes(reeds.visitorIntent));
  assert.ok(!placeBehavior({outdoorMeeting:MEETING_VENUES.get('shore')}).includes(reeds.visitorIntent));
});
test('flirting hints differ by known personality, with no invented traits for unknown scales',()=>{
  const shy=flirtingStyle(profile({directness:1,extraversion:2}),{level:1,stage:'flirt'});
  const bold=flirtingStyle(profile({directness:9,extraversion:8}),{level:3,stage:'intimate'});
  assert.match(shy,/Finoman/);assert.match(shy,/Csendes/);
  assert.match(bold,/Egyenesen/);assert.match(bold,/Könnyen/);
  assert.doesNotMatch(flirtingStyle(profile({directness:null})),/Finoman|Egyenesen/);
  assert.match(FLIRTING_RULE,/visszautasítást/);
});
test('place context uses actual activities and separates phone from physical company',()=>{
  const place=placeBehavior({node:{name:'Kávézó'},kind:'leisure',activity:'Kávézik.',activities:[{id:'kavezas',label:'Kávézás',minutes:30}]});
  assert.match(place,/Kávézó/);assert.match(place,/kavezas: Kávézás/);
  assert.match(place,/sem igazolt a zavartalanság/);
  assert.match(placeBehavior({channel:'phone',node:{name:'PRIVATE_LOCATION'}}),/külön helyen/);
  assert.doesNotMatch(placeBehavior({channel:'phone',node:{name:'PRIVATE_LOCATION'}}),/PRIVATE_LOCATION/);
  assert.match(placeBehavior(),/Nincs igazolt közös program/);
});
test('invitation rate, familiarity, pending proposals, cooldown and decline all gate initiative',()=>{
  const base={day:'2026-11-27',level:2};
  assert.equal(invitationAllowed(base),true);
  for(const change of [{rate:'off'},{pending:true},{level:1},{todayCount:3},{lastDay:'2026-11-26'},{lastDeclinedDay:'2026-11-25'}])assert.equal(invitationAllowed({...base,...change}),false,JSON.stringify(change));
  assert.equal(invitationAllowed({...base,lastDay:'2026-11-25'}),true);
  assert.equal(invitationAllowed({...base,rate:'rare',lastDay:'2026-11-24'}),false);
  assert.equal(invitationAllowed({...base,rate:'frequent',lastDay:'2026-11-26',todayCount:4}),true);
  assert.equal(invitationAllowed({...base,lastDeclinedDay:'2026-11-24'}),true);
});
