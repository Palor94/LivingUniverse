import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {findVisitWindow,visitPhase} from '../app/play/intent-visits.mjs';
import {deriveWish} from '../app/play/intentions.mjs';
import {localDay} from '../app/world-common.mjs';

const time=t=>new Date('2026-11-12T'+t+':00');
const base={origin:'origin',destination:'shore',at:time('14:10'),schedule:{kind:'schedule',flexible:true,privacy:'public'},
  route:(a,b)=>a==='origin'&&b==='shore'?11:a==='shore'&&b==='work'?17:null,nextFixed:{at:time('16:00'),location_id:'work'}};

test('a visit covers a known outward trip, at least 20 minutes and the route to the next commitment',()=>{
  const visit=findVisitWindow(base);
  assert.deepEqual([visit.leaveAt,visit.arriveAt,visit.leaveBy,visit.endAt].map(d=>new Date(d)),['14:10','14:21','15:43','16:00'].map(time));
  assert.deepEqual(['14:09','14:10','14:15','14:21','15:42','15:43','16:00'].map(t=>visitPhase(visit,time(t))),
    [null,'in_transit','in_transit','visiting','visiting','in_transit',null]);
  for(const disallowed of [{flexible:false},{work:true},{hygiene:true},{cycle:true},{privacy:'private'},{activity:'Alszik.'},{kind:'appointment'}]){
    assert.equal(findVisitWindow({...base,schedule:{...base.schedule,...disallowed}}),null);
  }
  for(const bad of [{route:()=>null},{route:()=>-1},{at:time('15:13')},{nextFixed:null},{origin:'shore'}]){
    assert.equal(findVisitWindow({...base,...bad}),null);
  }
  assert.ok(findVisitWindow({...base,at:time('15:12')}));
});

test('night transit crosses midnight using actual dates and elapsed minutes',()=>{
  const visit=findVisitWindow({...base,at:time('23:30'),nextFixed:{at:new Date('2026-11-13T01:00:00'),location_id:'work'}});
  assert.equal(visitPhase(visit,new Date('2026-11-13T00:15:00')),'visiting');
  assert.equal(visitPhase(visit,new Date('2026-11-13T00:50:00')),'in_transit');
});

async function visitWorld(t,hour=14){
  const w=await livingWorld(t),db=w.app.db,i=w.app.worldEngine.internals;
  const shore=await w.call('/api/locations',{name:'Teszt szabadstrand',kind:'tag'});
  const origin=await w.call('/api/locations',{name:'Teszt park',kind:'tag'});
  const file=path.join(w.dataDir,'location-canvas.json'),tree=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=tree.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Tesztváros',parent_id:null,kind:'place',placed:true,archived:false,order:0},
    {...nodes[0],id:'shore',source_id:shore.id,name:shore.name},{...nodes[0],id:'park',source_id:origin.id,name:origin.name});
  await fs.writeFile(file,JSON.stringify(tree));
  const set=(key,value)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(value));
  set('play:outdoor-venue:'+shore.id,{style:'shore'});
  const actor=i.meetable().find(c=>c.id===w.a.id);
  const at=time(hour+':10');
  for(let offset=0;offset<40;offset++){
    const wish=deriveWish({...actor,day:localDay(at),slot:'delutan'});
    if(['activity','game','company','close','pleasure','lead'].includes(wish))break;
    at.setDate(at.getDate()+1);
  }
  w.setNow(at);
  set('world:clock',{offset_ms:0,seen_ms:+at,last:null});
  const scheduleKey='world:schedule:'+w.a.id;
  const current=at.getDay()+'|h'+hour;
  const schedule={hours:{[current]:{location_id:origin.id,flexible:true,activity:'Szabadidő.',privacy:'public'},
    [at.getDay()+'|h'+(hour+2)]:{location_id:w.cafe.id,activity:'Dolgozik.',privacy:'public'},
    [at.getDay()+'|h8']:{location_id:shore.id,activity:'Pihen.',privacy:'public'}}};
  set(scheduleKey,schedule);
  await w.call('/api/play/place/n-cafe?preview=1');
  const get=key=>db.prepare('SELECT value FROM application_settings WHERE key=?').get(key)?.value;
  const where=async instant=>{
    w.setNow(instant);
    const response=await w.call('/api/play/whereabouts');
    return response.slots.find(s=>s.current).people.find(p=>p.id===actor.id);
  };
  return {...w,db,at,i,actor,shore,origin,where,schedule,scheduleKey,set,get,current,readVisit:()=>JSON.parse(get('play:intent-visit:'+actor.id)||'null')};
}

test('a planned outing does not touch the weekly schedule or duplicate the actor',async t=>{
  const w=await visitWorld(t),before=w.get(w.scheduleKey),calls=w.requests.length;
  assert.equal(w.readVisit(),null);
  assert.equal((await w.where(w.at)).location_id,w.origin.id);
  assert.equal(w.i.resolveIntentVisits(w.at),1);
  const visit=w.readVisit();
  assert.equal(w.i.resolveIntentVisits(w.at),0);
  assert.deepEqual(w.readVisit(),visit);
  assert.equal((await w.where(visit.leaveAt)).reason,'intent_transit');
  assert.equal((await w.where(visit.arriveAt)).location_id,w.shore.id);
  const origin=await w.call('/api/play/place/park?preview=1');
  assert.equal(origin.people.some(c=>c.id===w.actor.id),false);
  assert.equal((await w.where(visit.leaveBy)).location_id,null);
  assert.equal((await w.where(visit.endAt)).location_id,w.cafe.id);
  assert.equal(w.get(w.scheduleKey),before);
  assert.equal(w.db.prepare('SELECT count(*) n FROM play_occasional_visits').get().n,0);
  assert.equal(w.requests.length,calls);
});

test('only an actual time step plans a visit and the remembered route must remain open on arrival',async t=>{
  const w=await visitWorld(t),before=w.requests.length;
  await w.call('/api/play/place/shore?preview=1');
  await w.call('/api/play/whereabouts');
  assert.equal(w.readVisit(),null);
  await w.call('/api/play/wait',{until:'minutes',minutes:15});
  const visit=w.readVisit();
  assert.ok(visit);
  assert.equal(visit.leaveAt,+w.at+15*60_000);
  const file=path.join(w.dataDir,'location-canvas.json'),tree=JSON.parse(await fs.readFile(file,'utf8'));
  tree.revisions[0].state.nodes.find(n=>n.id==='shore').archived=true;
  await fs.writeFile(file,JSON.stringify(tree));
  assert.notEqual((await w.where(visit.arriveAt-15*60_000)).location_id,w.shore.id);
  assert.equal(w.requests.length,before);
});

test('work, bathing, a blocked route and unknown locations prevent departures',async t=>{
  const w=await visitWorld(t),start=w.schedule.hours[w.current];
  for(const override of [{activity:'Épp dolgozik.'},{flexible:false},{activity:'Zuhanyozik.'}]){
    w.schedule.hours[w.current]={...start,...override};w.set(w.scheduleKey,w.schedule);
    assert.equal(w.i.resolveIntentVisits(w.at),0);
  }
  w.schedule.hours[w.current]=start;
  w.set(w.scheduleKey,{...w.schedule,allowed_location_ids:[w.origin.id,w.cafe.id]});
  assert.equal(w.i.resolveIntentVisits(w.at),0);
  w.set(w.scheduleKey,{...w.schedule,hygiene:{toilet:{days:{[w.at.getDay()]:14*60+38},location_id:w.origin.id}}});
  assert.equal(w.i.resolveIntentVisits(w.at),0);
  delete w.schedule.hours[w.at.getDay()+'|h8'];w.set(w.scheduleKey,w.schedule);
  assert.equal(w.i.resolveIntentVisits(w.at),0);
  assert.equal(w.readVisit(),null);
});

test('a later appointment supersedes the destination used to calculate the return route',async t=>{
  const w=await visitWorld(t,16);
  const appointment=()=>w.db.prepare("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES('fixed',?,?,?,'este','accepted',?)")
    .run(w.actor.id,w.origin.id,localDay(w.at),w.at.toISOString());
  appointment();
  assert.equal(w.i.resolveIntentVisits(w.at),0);
  w.db.prepare("DELETE FROM play_appointments WHERE id='fixed'").run();
  assert.equal(w.i.resolveIntentVisits(w.at),1);
  const visit=w.readVisit();
  appointment();
  assert.equal((await w.where(visit.arriveAt)).location_id,w.origin.id);
  assert.equal((await w.where(visit.endAt)).location_id,w.origin.id);
});

test('a newly conflicting authored visit and a changed schedule outrank an already stored outing',async t=>{
  const w=await visitWorld(t);
  assert.equal(w.i.resolveIntentVisits(w.at),1);
  const visit=w.readVisit();
  w.db.prepare("INSERT INTO play_occasional_visits VALUES('manual',?,?,?,?,?)").run(w.actor.id,w.cafe.id,new Date(visit.arriveAt).toISOString(),new Date(visit.endAt).toISOString(),'kézi');
  assert.notEqual((await w.where(visit.arriveAt)).location_id,w.shore.id);
  w.db.prepare("DELETE FROM play_occasional_visits WHERE id='manual'").run();
  w.schedule.hours[w.current]={location_id:w.cafe.id,activity:'Dolgozik.',privacy:'public'};
  w.set(w.scheduleKey,w.schedule);
  assert.equal((await w.where(visit.arriveAt)).location_id,w.cafe.id);
});
