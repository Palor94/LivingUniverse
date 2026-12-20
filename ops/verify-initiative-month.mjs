// node ops/verify-initiative-month.mjs
// Two isolated copies of one synthetic world. UUIDs are shared within a run,
// not across runs. Both branches use current Play, not an archived executable.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backup,DatabaseSync} from 'node:sqlite';
import {copyFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {livingWorld,entry} from '../tests/helpers/living-world.mjs';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {shortWantDetail} from '../app/wants.mjs';
import {planFor} from '../app/play/encounter-plans.mjs';
import {seededRandom} from './sandbox.mjs';

const days=28,minutes=15;
async function fixture(t){
  const w=await livingWorld(t,{playRandom:seededRandom(42)});
  const people=[w.a,w.b,w.c];
  const db=w.app.db;
  db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)')
    .run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:'shore'}));
  db.prepare("DELETE FROM application_settings WHERE key IN ('world:clock','world:private-life-clock')").run();
  await w.call('/api/play/settings',{adult:true,invitation_rate:'normal'});
  const grid=Object.fromEntries(Array.from({length:7},(_,i)=>[i+'|delutan',
    {location_id:w.cafe.id,privacy:'public',activity:'A parton üldögél.',flexible:true}]));
  for(const p of people){
    await w.call('/api/play/schedules/'+p.id,{grid});
    for(const q of people)if(p!==q)await w.call('/api/world-engine/levels',{source_id:p.id,target_id:q.id,level:1});
  }
  return w;
}

async function run(w,reward){
  // livingWorld owns this entire temporary directory and removes it after
  // the test. Do not copy any catalogue from outside this fixture.
  const dataDir=path.join(w.dataDir,'month-'+reward),root=path.join(dataDir,'media');
  await mkdir(root,{recursive:true});
  await copyFile(path.join(w.dataDir,'location-canvas.json'),path.join(dataDir,'location-canvas.json'));
  const file=path.join(dataDir,'universe.sqlite');
  await backup(w.app.db,file);
  const copy=new DatabaseSync(file);
  try{
    const key='ghost:character:'+w.a.id;
    const profile=JSON.parse(copy.prepare('SELECT value FROM application_settings WHERE key=?').get(key).value);
    profile.values.reward=entry(reward);
    copy.prepare('UPDATE application_settings SET value=? WHERE key=?').run(JSON.stringify(profile),key);
  }finally{copy.close();}
  let now=new Date('2026-12-01T14:00:00'),requests=0;
  const app=await createApp({...w.opts,root,dataDir,clockBreakCap:false,worldClock:()=>now,playRandom:seededRandom(42),
    worldProvider:createMockProvider(()=>{requests++;return {};})});
  try{
    await new Promise((ok,fail)=>{app.server.once('error',fail);app.server.listen(0,'127.0.0.1',ok);});
    const origin='http://127.0.0.1:'+app.server.address().port;
    const read=async(route,body)=>{
      const r=await fetch(origin+route,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
      assert.equal(r.status,200,route);
      return r.json();
    };
    const actor=app.worldEngine.internals.meetable().find(p=>p.id===w.a.id);
    assert.equal(actor.profile.values.reward.value,reward);
    const rows=app.db.prepare('SELECT id,actor_id,target_id,kind FROM play_initiatives WHERE world_day=?');
    const people=[w.a.id,w.b.id,w.c.id].sort(),log=[];
    for(let i=0;i<days;i++){
      const day='2026-12-'+String(i+1).padStart(2,'0');
      // Earlier waits already added i * 15 minutes to the game clock.
      now=new Date(new Date(day+'T14:00:00').getTime()-i*minutes*60000);
      const before=await read('/api/play/place/n-cafe');
      assert.ok(!before.initiative);
      assert.equal(rows.all(day).length,0,'reading the place created an event');
      const step=await read('/api/play/wait',{until:'minutes',minutes});
      assert.equal(step.clock.day,day);
      assert.equal(step.clock.time,'14:15');
      assert.equal(step.advanced,minutes);
      const saved=rows.all(day);
      assert.ok(saved.length<=1,'duplicate offers');
      const event=saved[0];
      const after=await read('/api/play/place/n-cafe');
      assert.equal(after.initiative?.id,event?.id);
      assert.equal(after.initiative?.kind,event?.kind);
      for(const scene of [before,after])assert.deepEqual(scene.people.map(p=>p.id).sort(),people,'cast changed');
      if(event)assert.equal(after.initiative.actions.length>0,event.target_id===w.palor.id);
      const input={...actor,day,slot:'delutan',place:w.cafe.id},want=shortWantDetail(input);
      log.push({day,wish:want.wish,text:want.text,plan:planFor(actor,input).path,
        kind:event?.kind,actor:event?.actor_id,target:event?.target_id,
        signature:event?JSON.stringify([event.actor_id,event.target_id,event.kind]):null});
    }
    const lines=app.db.prepare("SELECT count(*) n FROM active_play_lines WHERE speaker='palor'").get().n;
    assert.equal(lines,0);assert.equal(requests,0);
    const count=f=>log.filter(f).length;
    return {log,stats:{reward,eligibleDays:log.length,toPalor:count(x=>x.target===w.palor.id),
      toOthers:count(x=>x.target&&x.target!==w.palor.id),quiet:count(x=>!x.kind),byEditedActor:count(x=>x.actor===w.a.id),
      sameActionOnAdjacentDays:count((x,i)=>x.signature&&x.signature===log[i-1]?.signature),
      byKind:Object.fromEntries([...new Set(log.map(x=>x.kind).filter(Boolean))].sort().map(k=>[k,count(x=>x.kind===k)])),
      modelRequests:requests,palorLines:lines}};
  }finally{await app.close();}
}

test('28 paired afternoons in current Play, no spoken line, no model call',async t=>{
  const w=await fixture(t),low=await run(w,0),high=await run(w,10);
  const count=f=>low.log.filter((a,i)=>f(a,high.log[i])).length;
  const changed=(a,b)=>a.signature!==b.signature;
  const first=low.log.findIndex((a,i)=>changed(a,high.log[i]));
  const example=x=>({wish:x.wish,actor:[w.a.id,w.b.id,w.c.id].indexOf(x.actor)+1||null,kind:x.kind||null,
    target:x.target===w.palor.id?'Palor':x.target?'other':null});
  console.log(JSON.stringify({branches:[low.stats,high.stats],paired:{
    eligibleDays:days,bothActive:count((a,b)=>a.kind&&b.kind),
    changedWantText:count((a,b)=>a.text!==b.text),changedWish:count((a,b)=>a.wish!==b.wish),
    changedConversationPlan:count((a,b)=>a.plan!==b.plan),
    changedAction:count(changed),changedKind:count((a,b)=>a.kind!==b.kind),
    changedActionWithoutChangedWish:count((a,b)=>a.wish===b.wish&&changed(a,b)),
    firstDifference:first<0?null:{day:first+1,low:example(low.log[first]),high:example(high.log[first])}
  }}));
});
