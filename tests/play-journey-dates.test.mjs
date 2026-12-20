import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {previousConversationHtml} from '../app/public/play-dialog.js';

async function setup(t){
  const w=await livingWorld(t,{playRandom:()=>.99});
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  const park=await w.call('/api/locations',{name:'Teszt park',kind:'tag'});
  nodes.push({...nodes[0],source_id:park.id,name:'Teszt park',id:'n-park',order:2});
  await fs.writeFile(file,JSON.stringify(canvas));
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  w.control.reply={reply:'Veled tartok!',move_together:'accepted'};
  const chat=await w.start('in_person');
  const ask=()=>w.call('/api/play/go-together',{conversation_id:chat.id,node_id:'n-park'});
  const cancel=offer=>w.call('/api/play/go-together/cancel',{conversation_id:chat.id,departure_line:offer.together.departure_line});
  const travel=departure_line=>w.call('/api/play/travel',{node_id:'n-park',departure_line});
  return {...w,ask,cancel,travel,chat,park};
}

test('a cancelled trip cannot take a companion along or cancel a newer one',async t=>{
  const w=await setup(t);
  const first=await w.ask(),second=await w.ask();
  assert.equal((await w.cancel(first)).cancelled,false);
  await assert.rejects(w.travel(first.together.departure_line),/már nem érvényes/);
  assert.equal((await w.cancel(second)).cancelled,true);
  await w.end(w.chat);
  const solo=await w.travel();
  assert.equal(solo.trip.companion_id,null);
  assert.equal(w.app.db.prepare("SELECT count(*) n FROM character_memories WHERE reason LIKE 'Együtt átmentünk %'").get().n,0);
});

test('ordinary travel is independent and a later reply invalidates the accepted departure',async t=>{
  const w=await setup(t);
  const first=await w.ask();
  await w.turn(w.chat,'Még beszélgessünk itt.');
  await assert.rejects(w.travel(first.together.departure_line),/változott a társaság/);
  await w.ask();
  const solo=await w.travel(null);
  assert.equal(solo.trip.companion_id,null);
});

test('a journey is not a date to reschedule, and the reminder prefers the next outstanding slot',async t=>{
  const w=await setup(t);
  const first=await w.ask();
  assert.equal((await w.travel(first.together.departure_line)).trip.companion_id,w.a.id);
  const detail=()=>w.call('/api/play/relationship/'+w.a.id);
  const known=()=>w.call('/api/play/known-character/'+w.a.id);
  const invite=slot_index=>w.call('/api/play/invite',{character_id:w.a.id,node_id:'n-cafe',slot_index});
  const before=await detail();
  assert.deepEqual(before.appointments,[]);
  assert.deepEqual(before.journeys.map(a=>[a.kind,a.place]),[['together','Teszt park']]);
  const night=await invite(3),morning=await invite(0),evening=await invite(2);
  w.app.db.prepare('UPDATE play_dates SET met_at=? WHERE appointment_id=?').run('2026-11-12T10:20:00',morning.id);
  const now=await detail();
  assert.equal(now.journeys[0].place,'Teszt park');
  assert.deepEqual((await known()).appointments.map(a=>a.id),[evening.id,night.id]);
  assert.match(previousConversationHtml(now,String),/este/);
  w.setNow('2026-11-12T22:30:00');
  assert.deepEqual((await known()).appointments.map(a=>a.id),[night.id]);
});

test('old summons and rides stay out of both date hints and missed-date claims',async t=>{
  const w=await setup(t),db=w.app.db;
  const at='2026-11-12T09:00:00';
  for(const kind of ['summon','ride','encounter']){
    db.prepare('INSERT INTO play_appointments VALUES(?,?,?,?,?,?,?)').run(kind,w.a.id,w.cafe.id,'2026-11-12','reggel','accepted',at);
    db.prepare('INSERT INTO play_appointment_sources VALUES(?,?,?)').run(kind,kind,at);
    if(kind==='summon')db.prepare('INSERT INTO play_dates(appointment_id,created_at) VALUES(?,?)').run(kind,at);
  }
  const now=await w.call('/api/play/relationship/'+w.a.id);
  assert.deepEqual(now.journeys.map(j=>j.kind),['summon','ride','encounter']);
  assert.deepEqual(now.appointments,[]);
  await w.turn(w.chat,'Jó reggelt!');
  assert.doesNotMatch(w.requests.at(-1).user,/RANDEVÚ:/);
  w.setNow('2026-11-12T14:00:00');
  await w.turn(w.chat,'Szia!');
  assert.doesNotMatch(w.requests.at(-1).user,/KORÁBBI RANDEVÚ:/);
});
