import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {livingWorld} from './helpers/living-world.mjs';
import {walkType,streetWalks,scheduledWalkTown} from '../app/play/street-walks.mjs';

test('only an explicitly named public outdoor walk can surface from an unmapped venue',()=>{
  const r={kind:'off_map',privacy:'public',flexible:true,proposed_place:'Pécs – Park és sétaút',activity:'Sétál egyet.'};
  assert.equal(scheduledWalkTown(r),'Pécs');
  for(const extra of [{privacy:'private'},{flexible:false},{proposed_place:'Park és sétaút'},
    {proposed_place:'Pécs – Kollégium'},{activity:'Találkozóra vár.'},{kind:'appointment'}])
    assert.equal(scheduledWalkTown({...r,...extra}),null);
});

test('walks use free time or breaks inside long everyday tasks, never a booking or shift',()=>{
  const r={kind:'schedule',privacy:'public',activity:'Műhelymunka',work:true,timed:true};
  const broad={workshop:true,repeated:true};
  assert.equal(walkType(r,broad),'break');
  assert.equal(walkType({...r,activity:'Számítógépes és műszaki dolgokon dolgozik.'},{repeated:true}),'break');
  assert.equal(walkType(r,{workshop:true}),null);
  for(const kind of ['appointment','event','scene','day_plan','street_meeting','occasional_visit','off_map','on_the_way'])
    assert.equal(walkType({...r,kind},broad),null);
  for(const extra of [{cycle:true},{privacy:'secret'},{privacy:'private'},{activity:'Műhelymunka, ügyelet'},{activity:'Alszik',flexible:true}])
    assert.equal(walkType({...r,...extra},broad),null);
  assert.deepEqual(streetWalks(new Date('2026-11-12T23:00:00'),'2026-11-12',[{id:'a',type:'walk'}]),[]);
});

test('two overlapping walkers meet briefly, with stable reciprocal identities',()=>{
  const people=['a','b','c','d','e'].map(id=>({id,name:id,type:'walk'}));
  let pair;
  for(let minute=0;minute<120&&!pair;minute+=5){
    const at=new Date(2026,10,12,10,minute);
    const rows=streetWalks(at,'2026-11-12',people);
    assert.deepEqual(rows,streetWalks(at,'2026-11-12',[...people].reverse()));
    const a=rows.find(p=>p.street_walk.partner_id);
    if(a)pair=[a,rows.find(p=>p.id===a.street_walk.partner_id)];
  }
  assert.ok(pair);
  assert.equal(pair[1].street_walk.partner_id,pair[0].id);
  assert.match(pair[0].activity,/megállnak/);
});

test('read-only street previews, presence, talk and return all use one actual location',async t=>{
  const w=await livingWorld(t,{playRandom:()=>.99}),db=w.app.db;
  const street=await w.call('/api/locations',{name:'Utca',kind:'tag'});
  const file=path.join(w.dataDir,'location-canvas.json');
  const canvas=JSON.parse(await fs.readFile(file,'utf8')),nodes=canvas.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({...nodes[0],id:'town',source_id:null,name:'Káloz',parent_id:null},
    {...nodes[0],id:'street',name:'Utca',source_id:street.id});
  await fs.writeFile(file,JSON.stringify(canvas));
  db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,updated_at,outfit) VALUES(?,?,'alap','fixture/a','hash',1,'today','dressed')").run(randomUUID(),w.a.id);
  w.setNow('2026-11-12T07:55:00');
  await w.call('/api/play/travel',{node_id:'town'});
  const presence=()=>w.call('/api/play/map-presence');
  const place=id=>w.call('/api/play/place/'+id+'?preview=1');
  // Pick an occupied minute by reading the actual game clock, including any
  // travel offset. No other resident has a dressed sprite.
  let walker,minute;
  const at=m=>w.setNow(new Date(2026,10,12,8,m));
  for(minute=0;minute<215&&!walker;minute+=5){
    at(minute);
    walker=(await presence()).people.find(p=>p.street_walk);
  }
  assert.equal(walker?.id,w.a.id);
  assert.equal(walker.location_id,street.id);
  const changes=()=>db.prepare('SELECT total_changes() n').get().n;
  const before=changes(),town=await place('town'),road=await place('street'),room=await place('n-cafe');
  assert.deepEqual(await presence(),await presence());
  assert.equal(changes(),before);
  assert.deepEqual(town.people.map(p=>p.id),[w.a.id]);
  assert.deepEqual(town.people[0].street_walk,road.people[0].street_walk);
  assert.ok(town.people[0].activity&&town.people[0].sprites.length);
  assert.ok(!town.inside.some(p=>p.id===w.a.id));
  assert.ok(!room.people.some(p=>p.id===w.a.id));
  // The same minute immediately belongs to a real appointment if one is
  // accepted. Removing the synthetic booking restores the same outing.
  const booking=randomUUID();
  db.prepare("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,'2026-11-12','reggel','accepted',?)")
    .run(booking,w.a.id,w.cafe.id,new Date().toISOString());
  assert.ok(!(await place('town')).people.some(p=>p.id===w.a.id));
  assert.ok((await place('n-cafe')).people.some(p=>p.id===w.a.id));
  db.prepare('DELETE FROM play_appointments WHERE id=?').run(booking);
  assert.deepEqual((await place('town')).people[0].street_walk,walker.street_walk);
  const talk=await w.start('in_person');
  assert.equal(db.prepare('SELECT location_id FROM play_conversations WHERE id=?').get(talk.id).location_id,street.id);
  at(minute+31);
  assert.equal((await place('town')).people[0].id,w.a.id);
  assert.equal((await w.call('/api/play')).open_conversation.id,talk.id);
  await w.turn(talk,'Sétálunk?');
  await w.end(talk);
  // An open phone call blocks another walk even during the next outing.
  const phone=await w.start('phone');
  for(let m=260;m<380;m+=15){
    at(m);
    assert.equal((await presence()).people.find(p=>p.id===w.a.id).location_id,w.cafe.id);
  }
  await w.end(phone);
});

test('maps without street records keep distinct, talkable outdoor stops without fictional catalogue locations',async t=>{
  let roll=.99;
  const w=await livingWorld(t,{playRandom:()=>roll}),db=w.app.db;
  const park=await w.call('/api/locations',{name:'Teszt park',kind:'tag'});
  const outskirts=await w.call('/api/locations',{name:'Káloz határa',kind:'tag'});
  const motorway=await w.call('/api/locations',{name:'Teszt pihenő',kind:'tag'});
  const file=path.join(w.dataDir,'location-canvas.json');
  const canvas=JSON.parse(await fs.readFile(file,'utf8')),nodes=canvas.revisions[0].state.nodes;
  nodes[0].parent_id='city';
  const add=(id,name,parent_id=null,source_id=null)=>nodes.push({...nodes[0],id,name,parent_id,source_id});
  add('city','Székesfehérvár');add('other','Pécs');add('village','Káloz');
  add('region','Káloz határa','village',outskirts.id);add('park',park.name,'region',park.id);
  add('motorway','M7-es autópálya');add('rest',motorway.name,'motorway',motorway.id);
  await fs.writeFile(file,JSON.stringify(canvas));
  for(const c of [w.a,w.b,w.c,w.outsider]){
    db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,updated_at,outfit) VALUES(?,?,'alap',?,?,1,'today','dressed')").run(randomUUID(),c.id,'fixture/'+c.id,c.id);
  }
  db.prepare('UPDATE world_places SET location_id=? WHERE character_id=?').run(park.id,w.b.id);
  db.prepare('UPDATE world_places SET location_id=? WHERE character_id=?').run(motorway.id,w.c.id);
  await w.call('/api/world-engine/places',{character_id:w.outsider.id,location_id:w.cafe.id,role:'home'});
  db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('world:schedule:'+w.outsider.id,JSON.stringify({allowed_location_ids:[w.cafe.id]}));
  w.setNow('2026-11-12T07:50:00');
  await w.call('/api/play/travel',{node_id:'city'});
  const place=id=>w.call('/api/play/place/'+id+'?preview=1');
  const roster=async()=> (await w.call('/api/play/map-presence')).people;
  let cityWalk=false,ruralWalk=false;
  for(let m=0;m<225;m+=5){
    w.setNow(new Date(2026,10,12,8,m));
    const rows=await roster();
    assert.ok(!rows.some(p=>[w.c.id,w.outsider.id].includes(p.id)&&p.street_node_id));
    assert.equal((await place('other')).people.length,0);
    if(!ruralWalk&&rows.some(p=>p.id===w.b.id&&p.street_node_id==='region'&&p.street_walk)){
      ruralWalk=true;
      assert.deepEqual((await place('region')).people.map(p=>p.id),[w.b.id]);
      assert.equal((await place('village')).people.length,0);
      assert.equal((await place('park')).people.length,0);
    }
    if(!cityWalk&&rows.some(p=>p.id===w.a.id&&p.street_node_id==='city'&&p.street_walk)){
      cityWalk=true;
      const scene=await place('city');
      assert.deepEqual(scene.people.map(p=>p.id),[w.a.id]);
      assert.match(scene.people[0].activity,/sét|levegő/);
      const chat=await w.start('in_person');
      assert.equal(db.prepare('SELECT location_id FROM play_conversations WHERE id=?').get(chat.id).location_id,null);
      assert.equal((await w.call('/api/play')).open_conversation.id,chat.id);
      await w.turn(chat,'Szia!');
      assert.equal((await roster()).find(p=>p.id===w.a.id).street_node_id,'city');
      assert.ok(!(await place('n-cafe')).people.some(p=>p.id===w.a.id));
      await w.end(chat);
      roll=0;
      const stop=await w.call('/api/play/travel',{node_id:'n-cafe'});
      assert.equal(stop.trip.encounter?.street_meet?.character_id,w.a.id);
      assert.equal(stop.node.id,'city');
      assert.equal((await place('other')).people.length,0);
      const onward=await w.call('/api/play/travel',{node_id:'n-cafe'});
      assert.equal(onward.node.id,'n-cafe');
      roll=.99;
    }
    if(cityWalk&&ruralWalk)break;
  }
  assert.ok(cityWalk&&ruralWalk);
});
