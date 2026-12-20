import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile,writeFile} from 'node:fs/promises';
import {livingWorld} from './helpers/living-world.mjs';
import {guestPeriod} from '../app/play/guest-routine.mjs';
import {privateLifeCast} from '../app/private-life.mjs';
import {inspectWeek} from '../ops/verify-routine-week.mjs';

const day='2026-12-17',at=new Date(day+'T14:00:00'),actor={id:'a'};
const entry={activity:'A nádas ösvényén sétál.',location_id:'bank',privacy:'public'};
const period=extra=>guestPeriod({actor,entry,venue:'reeds',at,...extra});

test('each on-site period stays in the parent appointment, is reproducible and is personal',()=>{
  const first=period({});
  assert.equal(first.location_id,entry.location_id);
  assert.ok(first.from>=+at+25*60000&&first.until<=+at+115*60000);
  assert.equal(first.activity.startsWith(entry.activity),true);
  assert.deepEqual(period({at:new Date(+at+40*60000)}),first);
  const variants=new Set(),weeks=new Set();
  for(let n=0;n<16;n++){
    const actor={id:'guest-'+n};
    const plans=Array.from({length:7},(_,d)=>period({actor,at:new Date(2026,11,17+d,14)}));
    for(const plan of plans)variants.add(plan.activity);
    weeks.add(JSON.stringify(plans.map(p=>[p.activity,p.from,p.until])));
  }
  assert.equal(weeks.size,16);
  assert.ok(variants.size>1);
  const night=guestPeriod({actor,entry:{...entry,activity:'A vezetőfülkében pihen.'},venue:'truck_stop',at:new Date('2026-12-18T02:25:00')});
  assert.equal(night.day,day);
  assert.equal(new Date(night.from).getDate(),18);
});

test('work, personal care, sensitive routines and unsupported places are not opportunities',()=>{
  for(const flags of [{privacy:'secret'},{privacy:'private'},{hygiene:true},{timed:true},{cycle_state:'szabad'},
    {cycle:true},{work:true},{activity:'A nádas ösvényén sétál. Szolgálatban van.'},{activity:''},{location_id:null}])
    assert.equal(period({entry:{...entry,...flags}}),null);
  for(const venue of ['shore','truck_urinals','hideout',null])assert.equal(period({venue}),null);
  const positions=new Map([['a','bank']]);
  positions.why=new Map([['a',{...entry,kind:'schedule',localPause:true}]]);
  assert.deepEqual(privateLifeCast({meetable:[actor],autonomous:[],positions,at,venue:()=> 'shore'}),[]);
});

async function guests(t){
  const w=await livingWorld(t,{playRandom:()=>.99}),db=w.app.db,i=w.app.worldEngine.internals;
  const set=(key,obj)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(obj));
  const read=key=>db.prepare('SELECT value FROM application_settings WHERE key=?').get(key)?.value;
  const cells={entries:[{...entry,location_id:w.cafe.id,slot:'delutan',days:[4]},
    {location_id:w.cafe.id,slot:'este',days:[4],privacy:'secret',activity:'Titokban pihen.'}]};
  const key='world:schedule:'+w.a.id;
  for(const guest of [w.a,w.b]){
    db.prepare('DELETE FROM world_places WHERE character_id=?').run(guest.id);
    set('ghost:character:'+guest.id,{version:1,values:{},history:[],proposals:[]});
    set('world:schedule:'+guest.id,cells);
  }
  db.prepare('DELETE FROM world_places WHERE character_id=?').run(w.c.id);
  set('play:outdoor-venue:'+w.cafe.id,{style:'reeds'});
  w.setNow(day+'T06:00:00');
  set('world:clock',{offset_ms:0,last:null});
  const readWeek=async()=> (await w.call('/api/play/whereabouts?week=1')).routine_week.people.find(p=>p.id===w.a.id);
  const week=await readWeek();
  const here=async()=> (await w.call('/api/play/whereabouts')).slots.find(s=>s.current).people.find(p=>p.id===w.a.id);
  return {...w,db,i,set,key,read,week,here,readWeek};
}

test('the Creator week, real Play wait and the original schedule agree, with no writes to the source',async t=>{
  const w=await guests(t),before=w.read(w.key),calls=w.requests.length;
  assert.equal(w.week.programs.length,3);
  assert.equal(w.week.flexible,0);
  assert.equal(w.week.unknown,79);
  assert.ok(!JSON.stringify(w.week).includes('Titokban'));
  const quiet=w.week.programs.find(p=>p.pause);
  assert.ok(quiet);
  w.setNow(quiet.from-15*60000);
  assert.equal((await w.here()).activity,entry.activity);
  await w.call('/api/play/wait',{until:'minutes',minutes:15});
  assert.equal((await w.here()).activity,quiet.activity);
  const place=await w.call('/api/play/place/n-cafe');
  assert.equal(place.people.find(p=>p.id===w.a.id).activity,quiet.activity);
  assert.notEqual(place.initiative?.actor_id,w.a.id);
  assert.equal(w.read(w.key),before);
  assert.equal(w.requests.length,calls);
  w.setNow(quiet.until-15*60000);
  assert.equal((await w.here()).activity,entry.activity);
  w.setNow(day+'T21:00:00');
  assert.equal((await w.here()).activity,'Titokban pihen.');
  w.setNow(day+'T22:00:00');
  assert.equal((await w.here()).location_id,null);
});

test('an active scene, a home or a newly restricted location suppresses the derived program immediately',async t=>{
  const w=await guests(t),p=w.week.programs[0];
  w.setNow(p.from);
  assert.equal((await w.here()).activity,p.activity);
  w.db.prepare("INSERT INTO play_conversations(id,character_id,location_id,channel,world_day,slot,status,created_at) VALUES('busy',?,?,'in_person',?,'délután','open',?)")
    .run(w.a.id,w.cafe.id,day,new Date(p.from).toISOString());
  assert.equal((await w.here()).activity,entry.activity);
  w.db.prepare("UPDATE play_conversations SET status='closed',closed_at=? WHERE id='busy'").run(new Date(p.from).toISOString());
  await w.call('/api/world-engine/places',{character_id:w.a.id,location_id:w.cafe.id,role:'home'});
  assert.equal((await w.readWeek()).programs.length,0);
  assert.notEqual((await w.here()).activity,p.activity);
  w.set(w.key,{...JSON.parse(w.read(w.key)),allowed_location_ids:[]});
  assert.equal((await w.here()).location_id,null);
  assert.equal((await w.readWeek()).programs.length,0);
});

test('a random passer-by assignment cannot move a scheduled guest, but a manual visit still takes precedence',async t=>{
  const w=await guests(t),p=w.week.programs[0];
  const park=await w.call('/api/locations',{name:'Teszt park',kind:'tag'});
  const file=path.join(w.dataDir,'location-canvas.json'),tree=JSON.parse(await readFile(file,'utf8'));
  const nodes=tree.revisions[0].state.nodes;
  nodes.push({...nodes[0],id:'n-park',name:park.name,source_id:park.id});
  await writeFile(file,JSON.stringify(tree));
  w.set('play:outdoor-venue:'+park.id,{style:'shore'});
  w.setNow(p.from);
  const start=new Date(p.from).toISOString(),end=new Date(p.until).toISOString();
  w.db.prepare(`INSERT INTO play_solo_actions(id,location_id,activity_id,activity_label,minutes,completed_minutes,
    finished_at,encounter_character_id,passerby_until,roll_day,roll_slot)
    VALUES('chance',?,'sit','Pihenés',15,15,?,?,?,?, 'delutan')`).run(park.id,start,w.a.id,end,day);
  assert.equal((await w.here()).location_id,w.cafe.id);
  w.db.prepare("INSERT INTO play_occasional_visits VALUES('authored',?,?,?,?,'kézi')").run(w.a.id,park.id,start,end);
  assert.equal((await w.here()).location_id,park.id);
  assert.equal((await w.here()).reason,'occasional_visit');
});

test('a week of on-site programs is observable in the engine, with no new destination or model calls',async t=>{
  const w=await guests(t),before=w.requests.length;
  const result=await inspectWeek({app:w.app,start:day,get:w.call,setNow:w.setNow});
  assert.equal(result.local.people,2);
  assert.equal(result.local.observed,6);
  assert.equal(result.local.planned,6);
  assert.equal(result.local.distinctWeeks,2);
  assert.deepEqual(result.issues,{});
  assert.equal(result.schedulesAndProfilesUnchanged,true);
  assert.equal(w.requests.length,before);
});
