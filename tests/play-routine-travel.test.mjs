import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';

async function city(t,{street=false}={}){
  const w=await livingWorld(t,{playRandom:()=>.99}),db=w.app.db,id=w.a.id;
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({...nodes[0],id:'town',source_id:null,name:'Székesfehérvár',parent_id:null},
    {...nodes[0],id:'elsewhere',source_id:null,name:'Pécs',parent_id:null});
  const loc={home:w.cafe.id};
  for(const [key,name,parent_id] of [['work','Kórház','town'],['locker','Öltöző','work'],['other','Másik lakás','elsewhere'],
    ...(street?[['street','Utca','town']]:[])]){
    loc[key]=(await w.call('/api/locations',{name,kind:'tag'})).id;
    nodes.push({...nodes[0],id:key,name,parent_id,source_id:loc[key]});
  }
  await writeFile(file,JSON.stringify(canvas));
  await w.call('/api/world-engine/places',{character_id:id,location_id:loc.work,role:'work'});
  const set=(key,v)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(v));
  const at=(time,day='2026-12-21')=>{
    const instant=new Date(day+'T'+time+':00');
    w.setNow(instant);set('world:clock',{offset_ms:0,seen_ms:+instant,last:null});
  };
  const home={location_id:loc.home,activity:'Titkos otthoni feladat.',privacy:'secret'};
  const work={location_id:loc.work,activity:'Műszak.'};
  const hours={'1|h6':home,'1|h8':work,'1|h10':work,'1|h12':work,'1|h14':work,'1|h16':home};
  const save=extra=>set('world:schedule:'+id,{hours,...extra});
  save();at('15:59');
  const person=async()=> (await w.call('/api/play/map-presence')).people.find(p=>p.id===id);
  const place=node=>w.call('/api/play/place/'+node+'?preview=1');
  const observe=()=>w.call('/api/play/observe/'+id);
  const plan=async()=> (await w.call('/api/play/schedules/'+id+'?trips=1')).travel;
  return {...w,at,db,id,person,place,observe,plan,loc,save,hours,work,home};
}

test('opening a place moves Palor exactly once, with elapsed time and the arriving roster in one response',async t=>{
  const {call,at,requests,id}=await city(t,{street:true});
  at('15:59');
  const go=node_id=>call('/api/play/travel',{node_id,instant:true,neighborhood:true,departure_line:null});
  const arrive=await go('work');
  assert.equal(arrive.node.id,'work');
  assert.ok(arrive.trip.minutes>0);
  assert.ok(!arrive.trip.encounter&&!arrive.trip.story&&!arrive.trip.roadside&&!arrive.trip.via.length);
  assert.ok(!arrive.people.some(c=>c.id===id));
  const here=()=>call('/api/play/map-presence');
  const after=await here();
  assert.equal(after.node_id,'work');
  const time=minutes=>new Date(2026,11,21,15,59+minutes).toTimeString().slice(0,5);
  assert.equal(after.clock.time,time(arrive.trip.minutes));
  const again=await go('work');
  assert.equal(again.trip.minutes,0);
  assert.equal((await here()).clock.time,after.clock.time);
  const street=await go('town');
  assert.equal(street.node.id,'town');
  assert.ok(street.trip.minutes>0);
  assert.equal((await here()).clock.time,time(arrive.trip.minutes+street.trip.minutes));
  assert.equal(requests.length,0);
});

test('a late night causes late arrival, replaces free exercise with a trip home, and rewinds without a stale plan',async t=>{
  const {db,id,at,loc,save,hours,plan,person,call}=await city(t);
  const home={location_id:loc.home,activity:'Otthon van.'};
  const sleep={location_id:loc.home,activity:'Alszik.'};
  const gym={location_id:loc.other,activity:'Edzés.',flexible:true};
  save({hours:{...hours,'0|h22':sleep,'1|h0':sleep,'1|h2':sleep,'1|h4':sleep,'1|h6':home,'1|h16':gym,'1|h18':home},
    preferences:{pace:'early',overtime:'never',transport:'foot'}});
  at('07:00');
  const eight=+new Date('2026-12-21T08:00:00'),baseline=await plan();
  assert.ok(baseline.trips.some(x=>x.offset<0&&x.end<eight));
  assert.ok(baseline.trips.some(x=>x.to.includes('Másik lakás')));
  const stamp=new Date('2026-12-21T02:00:00').toISOString();
  db.prepare("INSERT INTO play_conversations(id,character_id,channel,world_day,slot,status,created_at,closed_at) VALUES('late',?,'in_person','2026-12-20','éjszaka','closed',?,?)").run(id,stamp,stamp);
  db.prepare("INSERT INTO play_lines VALUES('late-reply','late','character','Szia!',?)").run(stamp);
  const late=await plan(),inbound=late.trips.find(t=>t.to.includes('Kórház'));
  assert.ok(inbound.offset>0&&inbound.end>eight);
  assert.equal(inbound.reason,'late');
  assert.ok(late.state.sleepDebt>baseline.state.sleepDebt);
  assert.ok(late.changes.some(x=>x.reason==='tired'));
  assert.ok(!late.trips.some(x=>x.to.includes('Másik lakás')));
  at('08:00');assert.notEqual((await person()).location_id,loc.work);
  at(new Date(inbound.end).toTimeString().slice(0,5));assert.equal((await person()).location_id,loc.work);
  at('17:10');assert.equal((await person()).location_id,loc.home);
  assert.doesNotMatch(JSON.stringify(await call('/api/play/map-presence')),/sleepDebt|lateMinutes|Titkos/);
  db.prepare("UPDATE play_conversations SET rewound_at=? WHERE id='late'").run(stamp);
  at('07:00');assert.deepEqual(await plan(),baseline);
});

test('Creator can set and undo commuting and budget preferences without replacing the weekly hours',async t=>{
  const {call,id,plan,save,hours,loc,at,person}=await city(t);
  const home={location_id:loc.home,activity:'Otthon van.'};
  save({hours:{...hours,'1|h6':home,'1|h16':home}});
  const base='/api/play/schedules/'+id,old=await call(base);
  const preferences={pace:'early',transport:'car',overtime:'never',budget:'limited'};
  const grid={'2|este':{location_id:loc.home,activity:'Olvas.',flexible:true},'3|este':{location_id:loc.home,activity:'Olvas.'}};
  const changed=await call(base,{grid,expected_version:old.version,preferences});
  assert.equal(changed.grid['2|este'].flexible,true);assert.ok(!changed.grid['3|este'].flexible);
  assert.deepEqual(changed.preferences,preferences);
  assert.deepEqual(changed.hours,old.hours);
  const after=await plan();
  assert.equal(after.pace,'early');assert.ok(after.state.budget<35);
  const trip=after.trips.find(x=>x.to.includes('Kórház'));
  assert.equal(trip.mode,'car');
  at(new Date((trip.start+trip.end)/2).toTimeString().slice(0,5));
  const traveling=await person();
  assert.equal(traveling.location_id,null);assert.equal(traveling.street_node_id,null);
  at(new Date(trip.end).toTimeString().slice(0,5));assert.equal((await person()).location_id,loc.work);
  await assert.rejects(call(base,{grid:old.grid,preferences:{transport:'rocket'}}),/napirendi/);
  assert.deepEqual((await call(base+'/undo',{})).preferences,old.preferences);
});

test('15:59 hospital → 16:00 street → home on the actual route, observable without travel or edits',async t=>{
  const {at,db,id,person,place,observe,plan,loc,call}=await city(t);
  assert.equal((await person()).location_id,loc.work);
  assert.equal((await call('/api/play')).nodes.find(n=>n.id==='town').street_stop,true);
  at('16:00');
  const changes=()=>db.prepare('SELECT total_changes() n').get().n,before=changes();
  const walking=await person(),v=await observe(),schedule=await plan();
  assert.equal(walking.location_id,null);
  assert.equal(walking.street_node_id,'town');
  assert.equal(walking.street_walk.progress,0);
  const arrive=Date.parse(walking.street_walk.ends_at);
  const row=schedule.trips.find(t=>t.start===+new Date('2026-12-21T16:00:00'));
  assert.equal(row.end,arrive);
  assert.deepEqual(row.areas,['Székesfehérvár']);
  assert.equal(v.source,'street');
  assert.equal(v.from,'16:00');
  assert.equal(v.until,new Date(arrive).toTimeString().slice(0,5));
  assert.match(v.place,/Székesfehérvár.*Utca/);
  const town=await place('town');
  assert.ok(town.people.some(p=>p.id===id&&p.activity===v.action));
  assert.doesNotMatch(JSON.stringify([walking,v,town.people]),/Titkos otthoni/);
  for(const node of ['work','n-cafe','elsewhere'])assert.ok(!(await place(node)).people.some(p=>p.id===id));
  assert.deepEqual(await person(),walking);
  assert.equal(changes(),before);
  at(new Date(arrive-60000).toTimeString().slice(0,5));
  assert.equal((await person()).street_node_id,'town');
  at(v.until);
  assert.equal((await person()).location_id,loc.home);
  assert.ok(!(await place('town')).people.some(p=>p.id===id));
  at('07:59');
  assert.equal((await person()).street_node_id,'town');
  at('08:00');
  assert.equal((await person()).location_id,loc.work);
});

test('a tagged street is playable and a higher priority booking, location restriction or edit wins immediately',async t=>{
  const {at,db,id,person,place,loc,call,save,hours,work,start,end}=await city(t,{street:true});
  at('16:01');
  const trip=await person();
  assert.equal(trip.location_id,loc.street);
  const booking=randomUUID();
  db.prepare("INSERT INTO play_appointments VALUES(?,?,?,'2026-12-21','delutan','accepted',?)").run(booking,id,loc.work,new Date().toISOString());
  assert.equal((await person()).location_id,loc.work);
  db.prepare('DELETE FROM play_appointments WHERE id=?').run(booking);
  save({allowed_location_ids:[loc.work,loc.home]});
  assert.equal((await person()).location_id,loc.home);
  save({hours:{...hours,'1|h16':work}});
  assert.equal((await person()).location_id,loc.work);
  save();
  assert.deepEqual(await person(),trip);
  const arrival=await call('/api/play/travel',{node_id:'street',neighborhood:true});
  assert.equal(arrival.node.id,'town');
  assert.ok(arrival.people.some(p=>p.id===id));
  assert.equal((await place('street')).people.find(p=>p.id===id).id,id);
  const conversation=await start('in_person');
  assert.equal(db.prepare('SELECT location_id FROM play_conversations WHERE id=?').get(conversation.id).location_id,loc.street);
  await end(conversation);
});

test('changing after work delays departure even with a gap before the locker opens',async t=>{
  const {loc,at,save,person,observe}=await city(t);
  save({hygiene:{shift:{sites:[loc.work],offset:25,locker_id:loc.locker,shower_id:loc.locker,duration:15}}});
  at('16:04');assert.equal((await person()).location_id,loc.work);
  at('16:25');assert.equal((await person()).location_id,loc.locker);
  at('16:44');assert.equal((await person()).location_id,loc.locker);
  at('16:45');assert.equal((await person()).street_node_id,'town');
  assert.equal((await observe()).from,'16:45');
  at('17:30');assert.equal((await person()).location_id,loc.home);
});

test('a short visit includes two trips, and a fixed bathroom stop is never followed by more of the inbound walk',async t=>{
  const {loc,at,save,person,plan}=await city(t);
  save({windows:[{days:[1],start:730,end:760,from:loc.work,location_id:loc.home,activity:'Ebédel.',privacy:'private'}],
    hygiene:{toilet:{days:{1:970},location_id:loc.home}}});
  at('12:09');assert.equal((await person()).location_id,loc.work);
  at('12:10');assert.equal((await person()).street_node_id,'town');
  at('12:25');assert.equal((await person()).location_id,loc.home);
  at('12:39');assert.equal((await person()).street_node_id,'town');
  at('12:40');assert.equal((await person()).location_id,loc.work);
  at('16:09');assert.equal((await person()).street_node_id,'town');
  at('16:10');assert.equal((await person()).location_id,loc.home);
  at('16:15');assert.equal((await person()).location_id,loc.home);
  assert.ok((await plan()).trips.some(t=>t.end===+new Date('2026-12-21T16:10:00')));
});

test('a street wait advances five minutes without moving Palor or giving him remote knowledge',async t=>{
  const {at,call,person,requests}=await city(t);
  at('15:58');
  const trip=await call('/api/play/travel',{node_id:'town',neighborhood:true});
  assert.equal(trip.node.id,'town');
  const before=await person();
  assert.equal(before.street_node_id,'town');
  const wait=await call('/api/play/wait',{until:'minutes',minutes:5});
  assert.equal(wait.advanced,5);
  assert.equal((await call('/api/play/map-presence')).node_id,'town');
  assert.ok((await person()).street_walk.progress>before.street_walk.progress);
  assert.equal(requests.length,0);
});

test('shift rotation crosses 06:00, with separate departure, intercity and arrival legs',async t=>{
  const {loc,at,save,work,home,person,observe}=await city(t);
  save({cycle:{start:'2026-12-21',states:[{name:'Éjszaka',cells:{ejszaka:work}},
    {name:'Pihenő',cells:{reggel:{...home,location_id:loc.other}}}]}});
  const check=time=>at(time,'2026-12-22');
  check('05:59');assert.equal((await person()).location_id,loc.work);
  check('06:00');assert.equal((await person()).street_node_id,'town');
  check('06:15');assert.equal((await person()).street_node_id,null);
  const transit=await observe();
  assert.match(transit.action,/utazik/);
  check(transit.until);assert.equal((await person()).street_node_id,'elsewhere');
  const end=+new Date('2026-12-22T'+(await observe()).until+':00');
  check(new Date(end-60000).toTimeString().slice(0,5));assert.equal((await person()).street_node_id,'elsewhere');
  check(new Date(end).toTimeString().slice(0,5));assert.equal((await person()).location_id,loc.other);
});
