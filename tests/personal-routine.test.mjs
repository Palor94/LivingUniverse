import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {addDays} from '../app/world-common.mjs';
import {chooseAction,deriveWish} from '../app/play/intentions.mjs';
import {visitVenue,visitCandidate} from '../app/play/intent-visits.mjs';
import {inspectWeek} from '../ops/verify-routine-week.mjs';

test('only actual public activity locations count, not the parking lot of a shop or a private room',()=>{
  assert.equal(visitVenue('Székesfehérvár - Kávézó'),'cafe');
  assert.equal(visitVenue('Budapest - Városliget'),'park');
  assert.equal(visitVenue('Park'),'park');
  assert.equal(visitVenue('Erdei parkoló – Fantasy Den','forest_parking'),'forest_parking');
  assert.equal(visitVenue('Parkoló'),null);
  assert.equal(visitVenue('Kávézó - Mosdó'),null);
  assert.equal(visitVenue('Park','hideout'),null);
});

test('recorded preferences and a verified earlier visit weigh in, without inventing traits or attendance',()=>{
  const base={venue:'cafe',wish:'activity',destination:'c',day:'2026-12-17',source:'schedule'};
  const actor={profile:{values:{attachment:{value:10}}}};
  assert.equal(visitCandidate({...base,actor}).style,1);
  assert.equal(visitCandidate({...base,actor:{}}).style,0);
  assert.equal(visitCandidate({...base,actor,venue:'park'}).style,0);
  assert.equal(visitCandidate({...base,actor,source:'routine'}).prior,1);
  const previous={day:'2026-12-16',destination:'c'};
  assert.equal(visitCandidate({...base,actor,previous}).repeat,false);
  assert.equal(visitCandidate({...base,actor,previous:{...previous,attendedAt:1}}).repeat,true);
  assert.equal(visitCandidate({...base,actor,wish:'again',previous}),null);
  assert.equal(visitCandidate({...base,actor,wish:'again',previous:{...previous,attendedAt:1}}).repeat,false);
  assert.equal(visitCandidate({...base,actor,wish:'finish'}),null);
  const pick=(person,history)=>chooseAction({actorId:'same',day:base.day,slot:'delutan',wish:base.wish,
    candidates:['cafe','park'].map(venue=>visitCandidate({...base,venue,destination:venue,actor:person,previous:history}))}).targetId;
  assert.equal(pick(actor),'cafe');
  assert.equal(pick({profile:{values:{autonomy:{value:10}}}}),'park');
  assert.equal(pick(actor,{...previous,destination:'cafe',attendedAt:1}),'park');
});

async function routineWorld(t){
  const w=await livingWorld(t,{playRandom:()=>.99}),db=w.app.db,i=w.app.worldEngine.internals;
  const file=path.join(w.dataDir,'location-canvas.json'),tree=JSON.parse(await readFile(file,'utf8'));
  const nodes=tree.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Székesfehérvár',parent_id:null,kind:'place',placed:true,archived:false,order:0});
  const locations={};
  for(const [id,name] of Object.entries({origin:'Teszt klub',park:'Park',cafe:'Székesfehérvár - Kávézó',forest_parking:'Erdei parkoló – Fantasy Den'})){
    const place=await w.call('/api/locations',{name,kind:'tag'});
    locations[id]=place.id;
    nodes.push({...nodes[0],id,name,source_id:place.id});
  }
  await writeFile(file,JSON.stringify(tree));
  const set=(key,value)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(value));
  const read=key=>JSON.parse(db.prepare('SELECT value FROM application_settings WHERE key=?').get(key)?.value||'null');
  set('play:outdoor-venue:'+locations.forest_parking,{style:'forest_parking'});
  for(const person of [w.a,w.b]){
    db.prepare('DELETE FROM world_places WHERE character_id=?').run(person.id);
    set('ghost:character:'+person.id,{version:1,values:{},history:[],proposals:[]});
  }
  await w.call('/api/play/place/n-cafe?preview=1');
  const schedule=(actor,targets)=>{
    const hours={};
    for(let d=0;d<7;d++){
      hours[d+'|h14']={location_id:locations.origin,activity:'Szabadidő.',flexible:true};
      hours[d+'|h16']={location_id:locations.origin,activity:'Műszak.'};
      for(const [index,venue] of targets.entries())hours[d+'|h'+(8+index*2)]={location_id:locations[venue],activity:'Pihen.'};
    }
    set('world:schedule:'+actor.id,{hours});
  };
  const at=(d,time='14:00')=>{
    const instant=new Date(d+'T'+time+':00');
    w.setNow(instant);
    set('world:clock',{offset_ms:0,seen_ms:+instant,last:null});
    return instant;
  };
  const actor=i.meetable().find(p=>p.id===w.a.id);
  const chooseDay=()=>{
    let day='2026-12-17';
    for(let n=0;n<200;n++,day=addDays(day,1))if(deriveWish({...actor,day,slot:'delutan'})==='activity')return day;
    throw Error('No activity day');
  };
  const wait=()=>w.call('/api/play/wait',{until:'minutes',minutes:15});
  const where=async id=>(await w.call('/api/play/whereabouts')).slots.find(s=>s.current).people.find(p=>p.id===id);
  return {...w,db,i,locations,set,read,actor,chooseDay,schedule,at,wait,where};
}

for(const venue of ['cafe','park','forest_parking'])test('a known '+venue+' can be visited in Play and requires actual time for both legs',async t=>{
  const w=await routineWorld(t),day=w.chooseDay(),calls=w.requests.length;
  w.schedule(w.a,[venue]);
  w.at(day);
  await w.call('/api/play');
  await w.wait();
  const key='play:intent-visit:'+w.a.id,visit=w.read(key);
  assert.equal(visit?.destination,w.locations[venue]);
  assert.equal(visit.venue,venue);
  assert.equal((await w.where(w.a.id)).reason,'intent_transit');
  const walking=(await w.call('/api/play/map-presence')).people.find(p=>p.id===w.a.id);
  assert.equal(walking.street_node_id,'town');
  assert.equal(Date.parse(walking.street_walk.ends_at),visit.arriveAt);
  assert.equal(w.read(key).attendedAt,undefined);
  const steps=Math.ceil((visit.arriveAt-visit.leaveAt)/900000);
  for(let n=0;n<steps;n++)await w.wait();
  const actor=await w.where(w.a.id);
  assert.equal(actor.location_id,w.locations[venue]);
  assert.equal(actor.reason,'intent_visit');
  assert.match(actor.activity,{park:/parkban/,cafe:/kávézóban/,forest_parking:/erdő szélén/}[venue]);
  assert.ok(w.read(key).attendedAt);
  const place=await w.call('/api/play/place/'+venue+'?preview=1');
  assert.equal(place.people.filter(p=>p.id===w.a.id).length,1);
  assert.equal((await w.call('/api/play/place/origin?preview=1')).people.some(p=>p.id===w.a.id),false);
  assert.equal(place.people.find(p=>p.id===w.a.id).activity,actor.activity);
  for(let n=0;n<7-steps;n++)await w.wait();
  assert.equal((await w.where(w.a.id)).location_id,w.locations.origin);
  assert.equal(w.requests.length,calls);
});

test('seven game days preserve every schedule and profile while validating actual departure, arrival and return positions',async t=>{
  const w=await routineWorld(t),start=w.chooseDay(),calls=w.requests.length;
  w.schedule(w.a,['cafe','park','forest_parking']);
  w.schedule(w.b,['park']);
  w.setNow(start+'T06:00:00');
  w.set('world:clock',{offset_ms:0,last:null});
  const report=await inspectWeek({app:w.app,start,get:w.call,setNow:w.setNow});
  assert.equal(report.cells,84);
  assert.ok(report.arrivals>0);
  assert.equal(report.arrivals,report.returns);
  assert.deepEqual(report.issues,{});
  assert.equal(report.schedulesAndProfilesUnchanged,true);
  assert.equal(report.providerRosterUnchanged,true);
  assert.equal(w.requests.length,calls);
});

test('a later schedule edit cannot put somebody into an earlier unverified meeting',async t=>{
  const w=await routineWorld(t),day='2026-12-17';
  w.at(day,'17:00');
  for(const id of [w.a.id,w.b.id])w.set('world:schedule:'+id,{updated_at:new Date(day+'T14:30:00').toISOString(),
    hours:{'4|h14':{location_id:w.locations.cafe,activity:'Leül egy italra.',flexible:true}}});
  const locate=async time=>w.i.prepareOffscreenPositions({day,slot:'delutan',asOf:new Date(day+'T'+time+':00')});
  const earlier=await locate('14:20'),later=await locate('14:35');
  assert.equal(earlier(w.i.meetable()).get(w.a.id),null);
  assert.equal(w.i.advancePrivateLife({day,slot:'delutan',locate:earlier}),0);
  assert.equal(later(w.i.meetable()).get(w.a.id),w.locations.cafe);
});

test('a conversation blocks even a known destination, and a rewound place lesson cannot keep a trip alive',async t=>{
  const w=await routineWorld(t),day=w.chooseDay();
  w.schedule(w.a,[]);
  const instant=w.at(day);
  w.db.prepare("INSERT INTO known_places_learned VALUES(?,?, 'conversation',?,NULL)").run(w.a.id,w.locations.park,new Date(+instant-60000).toISOString());
  w.db.prepare("INSERT INTO play_conversations(id,character_id,location_id,channel,world_day,slot,status,created_at) VALUES('busy',?,?,'in_person',?,'délután','open',?)")
    .run(w.a.id,w.locations.origin,day,instant.toISOString());
  assert.equal(w.i.resolveIntentVisits(instant),0);
  w.db.prepare("UPDATE play_conversations SET status='closed',closed_at=? WHERE id='busy'").run(instant.toISOString());
  assert.equal(w.i.resolveIntentVisits(instant),1);
  const visit=w.read('play:intent-visit:'+w.a.id);
  assert.equal(visit.source,'learned');
  w.db.prepare("UPDATE known_places_learned SET rewound_at=? WHERE character_id=?").run(instant.toISOString(),w.a.id);
  w.setNow(visit.arriveAt);
  assert.equal((await w.where(w.a.id)).location_id,w.locations.origin);
});

test('the Creator week keeps empty and unconfirmed hours unknown and leaves sparse visits and the paid roster untouched',async t=>{
  const w=await routineWorld(t),ids=w.i.autonomous().map(c=>c.id);
  w.schedule(w.a,['cafe','park']);
  const key='world:schedule:'+w.b.id;
  const sparse={entries:[{days:[4],slot:'delutan',location_id:w.locations.forest_parking,activity:'Pihenőt tart az erdőszélen.'}]};
  w.set(key,sparse);
  w.at('2026-12-17');
  const changes=()=>w.db.prepare('SELECT total_changes() n').get().n;
  const before=changes();
  const week=(await w.call('/api/play/whereabouts?week=1')).routine_week;
  assert.equal(week.start,'2026-12-17');
  assert.equal(week.end,'2026-12-23');
  const b=week.people.find(p=>p.id===w.b.id);
  assert.equal(b.fixed,3);
  assert.equal(b.flexible,0);
  assert.equal(b.unknown,81);
  assert.equal(b.candidates,0);
  assert.deepEqual(b.venues,['Erdei parkoló – Fantasy Den']);
  const a=week.people.find(p=>p.id===w.a.id);
  assert.equal(a.flexible,7);
  assert.equal(a.candidates,7);
  assert.equal(a.fixed+a.flexible+a.unknown,84);
  assert.equal(changes(),before);
  assert.deepEqual(w.read(key),sparse);
  assert.deepEqual(w.i.autonomous().map(c=>c.id),ids);
  assert.equal((await w.call('/api/play/whereabouts')).routine_week,undefined);
});

test('putting out a stool and sitting on it are separate, timed public actions at the same stop',async t=>{
  const w=await routineWorld(t),day='2026-12-17',key='world:schedule:'+w.a.id;
  const schedule={entries:[{days:[4],slot:'delutan',location_id:w.locations.forest_parking,activity:'Kiteszi a hokedlit a parkoló szélén.'}]};
  w.set(key,schedule);
  const start=w.at(day,'12:10');
  const action=async()=> (await w.where(w.a.id)).activity;
  assert.match(await action(),/^Kiteszi/);
  w.at(day,'12:15');
  assert.match(await action(),/^Kiteszi/,'previews cannot start a second action');
  w.i.resolveIntentVisits(new Date(+start+5*60000));
  w.at(day,'12:19');
  assert.match(await action(),/^Kiteszi/);
  w.at(day,'12:20');
  assert.equal(await action(),'A hokedlin ül a parkoló szélén.');
  assert.deepEqual(w.read(key),schedule);
  w.set(key,{entries:[{...schedule.entries[0],privacy:'private'}]});
  assert.match(await action(),/^Kiteszi/);
});

test('a sparse scheduled pair may meet at the forest parking lot, never by assuming their empty hours are free',async t=>{
  const w=await routineWorld(t),day='2026-12-17',ids=[w.a.id,w.b.id];
  for(const id of ids)w.set('world:schedule:'+id,{entries:[
    {days:[4],slot:'delutan',location_id:w.locations.forest_parking,activity:'Pihenőt tart az erdőszélen.'}
  ]});
  w.db.prepare("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES('prior','2026-12-16','meeting','applied','Terv','Terv',?,'rules','2026')")
    .run(JSON.stringify({character_ids:ids,private:true,invitation_answer:{id:'invite',accepted:true}}));
  w.at(day,'11:55');
  await w.call('/api/play');
  await w.wait();
  const date=w.db.prepare("SELECT payload_json FROM world_events WHERE json_extract(payload_json,'$.private_life.phase')='date'").get();
  assert.ok(date);
  const p=JSON.parse(date.payload_json);
  assert.equal(p.observed_location_id,w.locations.forest_parking);
  for(const m of p.memories){
    assert.match(m.text,/parkoló/iu);
    assert.doesNotMatch(m.text,/parton/iu);
    assert.ok(!w.i.recallMemories(m.character_id,{excludePrivate:true,limit:100}).includes(m.text));
  }
  for(const id of ids)assert.equal(w.read('play:intent-visit:'+id),null);
});
