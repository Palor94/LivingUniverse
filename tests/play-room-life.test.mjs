import test from 'node:test';
import assert from 'node:assert/strict';
import {party} from './helpers/room-life.mjs';
import {socialTime,socialRoom,playRound} from '../app/play/room-life.mjs';
import {roomLifeHTML} from '../app/public/play-arrival.js';
import {depthFields,depthCue} from '../app/character-depth.mjs';
import {profileText,castProfileTexts} from '../app/profile-prompt.mjs';



test('outside the room: real introductions and memories, no leaks, playable once on return',async t=>{
  const w=await party(t);
  await w.travel('hall');await w.wait();
  assert.equal((await w.read()).room_life,null);
  assert.deepEqual(w.events().map(x=>x.room_life.kind),['together','looking','game']);
  assert.ok(w.events().every(e=>e.private&&!e.location_id&&!e.character_ids.includes(w.palor.id)));
  const back=await w.travel('n-cafe'),r=back.room_life;
  assert.ok(r.game&&r.seeker&&!r.pair.includes(r.seeker));
  assert.equal(w.app.worldEngine.internals.levelOf(...r.pair),0);
  assert.equal(w.app.worldEngine.internals.levelOf(...r.pair.toReversed()),0);
  assert.equal(back.initiative,null);
  assert.ok(!JSON.stringify(r).includes('TITOK'));
  assert.ok(!back.today.some(e=>e.title==='Társaság'));
  assert.deepEqual((await w.read()).room_life,r);
  assert.equal(r.choices.length,2);
  const responses=await Promise.all(r.choices.map(([key])=>w.tip(r.token,key)));
  assert.deepEqual(responses.map(a=>a.status).sort(),[200,409]);
  assert.equal(w.events().length,4);
  const result=(await w.read()).room_life;
  assert.equal(result.game,false);
  assert.match(result.result,/kérdezhet/);
  assert.equal(w.requests.length,0);
  await w.call('/api/play/group-talk',{opener:true,character_ids:r.pair});
  assert.match(JSON.stringify(w.requests.at(-1)),/A nyertes kérdezhet/);
});

test('a different room or a broken pair invalidates a wager and does not invent an outcome',async t=>{
  const w=await party(t);
  await w.travel('hall');await w.wait();
  assert.equal((await w.tip(w.events()[0].room_life.token,'even')).status,409);
  const r=(await w.travel('n-cafe')).room_life;
  w.set('world:schedule:'+r.pair[0],{entries:[]});
  assert.equal((await w.tip(r.token,'even')).status,409);
  const remaining=(await w.read()).room_life;
  assert.deepEqual(remaining.pair,[]);
  assert.equal(remaining.seeker,r.seeker);
  assert.equal((await w.tip(r.token,'pass')).status,200);
  assert.equal((await w.read()).room_life,null);
  assert.equal(w.events().length,3);
});

test('the seeker can speak for himself on return',async t=>{
  const w=await party(t);
  await w.travel('hall');await w.wait();
  const r=(await w.travel('n-cafe')).room_life;
  const chat=await w.call('/api/play/talk',{character_id:r.seeker,opener:true,channel:'in_person'});
  assert.match(JSON.stringify(w.requests.at(-1)),/Te kerested Palort/);
  await w.end(chat);
  const after=(await w.read()).room_life;
  assert.equal(after.seeker,null);
  assert.deepEqual(after.pair,r.pair);
});

test('private, occupied and fixed time is protected; arrival HTML escapes names and outcomes',()=>{
  const free={kind:'schedule',privacy:'public',flexible:true};
  assert.ok(socialTime(free));
  for(const h of [{work:true},{hygiene:true},{privacy:'private'},{privacy:'secret'},{fixed:true},{timed:true,flexible:false},{outingPartner:'b'}])assert.ok(!socialTime({...free,...h}));
  assert.ok(!socialTime(free,{personal:true}));
  assert.ok(!socialRoom({location_id:'x',name:'Bár - öltöző'},'leisure'));
  const html=roomLifeHTML({room_life:{text:'<név>',game:true,pair:['a','b'],choices:[['even','Páros'],['odd','Páratlan']]},people:[{id:'a'},{id:'b'}]},s=>s.replaceAll('<','&lt;'));
  assert.ok(html.includes('Páratlan')&&!html.includes('<név>'));
});

test('both games have a fixed reveal, exactly one winning guess, no invented Palor dialogue',()=>{
  const duo=['Dénes','Zoli'].map((name,i)=>({name,id:String(i),profile:{values:{}}}));
  for(const [kind,x,y] of [['laugh','first','second'],['parity','even','odd']]){
    const r={kind,token:'a'};
    const rows=[x,y].map(k=>playRound(r,duo,k));
    assert.equal(rows.filter(row=>row.text.includes('Eltaláltad')).length,1);
    assert.equal(rows[0].text.split('.')[0],rows[1].text.split('.')[0]);
    assert.ok(rows.every(row=>!row.story.includes('„')));
  }
});

test('private character cues need a relevant context, never a public profile or another person’s card',()=>{
  const template={fields:depthFields};
  const p={template,values:Object.fromEntries(depthFields.map(f=>[f.id,{value:'PERSONAL-'+f.id,visibility:'creator'}]))};
  assert.equal(depthFields.length,8);
  assert.doesNotMatch(profileText(p,{explicit:true}),/PERSONAL/);
  assert.doesNotMatch(castProfileTexts([p],{intimate:true}).texts[0],/PERSONAL/);
  assert.match(depthCue(p,{text:'Mikor kell hazaérned?'})[0],/PERSONAL-loyalty_duty/);
  assert.match(depthCue(p,{text:'Mi van, ha észrevesznek?'})[0],/PERSONAL-exposure_fear/);
  assert.match(depthCue(p,{text:'Azóta változtál?',familiar:true})[0],/PERSONAL-palor_attachment/);
  assert.doesNotMatch(depthCue(p,{text:'Azóta változtál?'})[0],/PERSONAL-values_shift/);
  assert.deepEqual(depthCue(p,{text:'Jó.',turn:1}),[]);
  assert.deepEqual(depthCue({template,values:{},proposals:[p]}),[]);
});
