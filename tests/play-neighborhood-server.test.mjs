import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {physicalNetwork} from '../app/physical-network.mjs';
import {district as d} from '../app/district-paths.mjs';
import {livingWorld} from './helpers/living-world.mjs';

const n=(id,parent_id,name)=>({id,parent_id,name,location_id:id});
const ids=plan=>plan.steps.map(s=>s.id);
const town={id:'town',name:'Káloz'};
const region=[town,n('region','town','Káloz határa'),n('lake','region','Tó'),n('shore','lake','Tópart'),
  n('park','region','Erdei parkoló'),n('forest','park','Erdő'),n('peak','forest','Hegy')];

test('local routes follow the photographed district via the ruin in both directions',()=>{
  const graph=physicalNetwork([...region,n(d.junction,'town','Telep'),n(d.ruin,d.junction,'Rom'),
    n(d.hide,d.junction,'Rejtekhely'),n(d.wash,d.hide,'Mosdó'),n(d.yard,d.junction,'Udvar')]);
  const there=graph.neighborhood(d.junction)(d.wash),back=graph.neighborhood(d.wash)(d.junction);
  assert.deepEqual(ids(there),[d.junction,d.ruin,d.hide,d.wash]);
  assert.deepEqual(ids(back),ids(there).reverse());
  assert.deepEqual(there.steps.map(s=>s.minutes),[0,1,1,1]);
  assert.equal(there.minutes,3);
  assert.equal(back.minutes,3);
  assert.ok(!there.edges.some(e=>e.from===d.junction&&e.to===d.hide));
  assert.deepEqual(graph.journey(d.junction,d.wash,there.steps).path.map(p=>p.id),[d.ruin,d.hide]);
});

test('walks use the country leg once, entering the lake through the shore and retaining the mountain hike',()=>{
  const graph=physicalNetwork(region);
  const fromTown=graph.neighborhood('town',{mode:'car'});
  const shore=fromTown('lake');
  assert.equal(shore.target_id,'shore');
  assert.deepEqual(ids(shore),['town','region','shore']);
  assert.equal(fromTown('region').minutes,10);
  assert.equal(graph.neighborhood('region')('town').minutes,10);
  assert.equal(graph.neighborhood('shore')('lake').minutes,2);
  assert.deepEqual(fromTown('peak').steps.map(s=>s.minutes),[0,10,15,25,110]);
  assert.equal(graph.neighborhood('peak')('town').minutes,160);
});

test('only an occupied vehicle is reachable, old saves retain a way out, and no camera shortcut is inferred',()=>{
  const nodes=[town,n('house','town','Ház'),n('lounge','house','Nappali'),n('room','house','Szoba'),
    n('car','house','Teszt autója'),{...n('lost','town','Másik ház'),placed:false},n('island','lost','Elszigetelt szoba')];
  const empty=physicalNetwork(nodes),start=empty.neighborhood('town');
  for(const id of ['car','lost','island']){
    assert.equal(start(id).reachable,false);assert.equal(start(id).minutes,null);
    assert.deepEqual(ids(start(id)),[]);
  }
  assert.ok(!start().edges.some(e=>[e.from,e.to].includes('car')));
  assert.deepEqual(ids(empty.neighborhood('car')('room')),['car','lounge','room']);
  assert.deepEqual(ids(empty.neighborhood('house')('room')),['house','lounge','room']);
  assert.equal(empty.neighborhood('room')('house').target_id,'lounge');
  const occupied=physicalNetwork(nodes,{occupied:new Set(['car'])});
  assert.deepEqual(ids(occupied.neighborhood('town')('car')),['town','lounge','car']);
});

async function setup(t){
  const w=await livingWorld(t,{playRandom:()=>.99});
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  const locations={};
  for(const [id,parent_id,name] of [['town',null,'Budapest'],['other',null,'Gárdony'],['street','town','Utca'],
    ['hotel','town','Hotel'],['lobby','hotel','Recepció'],['suite','hotel','Lakosztály'],
    ['lounge','suite','Nappali'],['bed','suite','Hálószoba'],['car','hotel','Teszt autója']]){
    const source_id=parent_id?(await w.call('/api/locations',{name,kind:'tag'})).id:null;
    nodes.push({...nodes[0],id,parent_id,name,source_id});locations[id]=source_id;
  }
  await fs.writeFile(file,JSON.stringify(canvas));
  const preview=target=>w.call('/api/play/neighborhood?target='+target);
  const travel=(node_id,more)=>w.call('/api/play/travel',{neighborhood:true,node_id,...more});
  return {...w,preview,travel,locations};
}

test('discovery ignores phone calls and restores a suggestion after rewind',async t=>{
  const w=await setup(t);
  const fresh=async()=> (await w.call('/api/play/neighborhood?discover=1')).new_faces.map(r=>r.id);
  assert.ok((await fresh()).includes(w.a.id));
  const phone=await w.start('phone');
  await w.end(phone);
  assert.ok((await fresh()).includes(w.a.id));
  const talk=await w.start('in_person');
  assert.ok(!(await fresh()).includes(w.a.id));
  w.app.db.prepare('UPDATE play_conversations SET rewound_at=? WHERE id=?').run(new Date().toISOString(),talk.id);
  assert.ok((await fresh()).includes(w.a.id));
});

test('desktop route, ETA, travel frames and clock agree without preview writes or legacy changes',async t=>{
  const w=await setup(t);
  const item=(await w.call('/api/play/items',{kind:'vehicle',name:'Tesztjármű'})).items[0];
  await w.travel('town');
  await w.call('/api/play/travel',{node_id:'n-cafe'});
  w.setNow('2026-11-12T10:12:00');
  const changes=()=>w.app.db.prepare('SELECT total_changes() n').get().n;
  const before=changes();
  const here=await w.call('/api/play/neighborhood');
  assert.equal(here.new_faces,undefined);
  assert.ok(Array.isArray((await w.call('/api/play/neighborhood?discover=1')).new_faces));
  assert.deepEqual(ids(here),['n-cafe']);assert.equal(here.minutes,0);
  const plan=await w.preview('bed');
  assert.deepEqual(ids(plan),['n-cafe','town','lobby','lounge','bed']);
  assert.deepEqual(plan.steps.map(s=>s.minutes),[0,2,35,1,1]);
  assert.equal(plan.minutes,39);
  assert.ok(!plan.edges.some(e=>[e.from,e.to].some(id=>['hotel','suite','car','street','other'].includes(id))));
  for(const [i,s] of plan.steps.entries())if(i>0){
    assert.ok(plan.edges.some(e=>e.from===plan.steps[i-1].id&&e.to===s.id&&e.minutes===s.minutes));
  }
  const far=await w.preview('other');
  assert.equal(far.cross_town,true);assert.equal(far.minutes,null);assert.deepEqual(far.steps,[]);
  assert.ok(far.transport.some(o=>o.mode==='car'&&o.minutes>0));
  assert.ok(far.transport.every(o=>Object.keys(o).sort().join(',')==='minutes,mode'));
  const carPlan=await w.preview('bed&vehicle_id='+item.id);
  assert.equal(carPlan.minutes,29);
  assert.deepEqual((await w.call('/api/play/eta?neighborhood=1&to=bed,hotel,car')).minutes,{bed:39,hotel:37,car:null});
  assert.equal((await w.call('/api/play/eta?neighborhood=1&to=bed&vehicle=1')).minutes.bed,29);
  assert.equal(changes(),before);
  assert.equal((await w.call('/api/play/eta?to=bed&preview=1')).minutes.bed,35);
  const trip=await w.travel('bed',{vehicle_id:item.id});
  assert.equal(trip.trip.minutes,carPlan.minutes);
  assert.deepEqual(trip.trip.via.map(n=>n.id),['street','hotel','lobby','suite','lounge']);
  assert.equal(trip.state.clock.time,'11:18');
  assert.equal((await w.travel('hotel')).node.id,'lobby');
  assert.equal((await w.travel('town')).trip.minutes,2);
  const legacy=await w.call('/api/play/travel',{node_id:'bed'});
  assert.equal(legacy.trip.minutes,35);
});

test('a street interruption costs just the completed part and never shows the destination prematurely',async t=>{
  const w=await setup(t);
  const {clock}=await w.call('/api/play');
  w.app.db.prepare("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,?,'accepted',?)")
    .run(randomUUID(),w.a.id,w.locations.street,clock.day,'reggel',new Date().toISOString());
  const full=await w.preview('bed');
  const stop=await w.travel('bed');
  assert.equal(stop.node.id,'town');
  assert.equal(stop.trip.encounter.street_meet.destination_id,'bed');
  assert.equal(stop.trip.minutes,2);
  assert.deepEqual(stop.trip.via.map(n=>n.id),['street']);
  const onward=await w.travel('bed');
  assert.equal(onward.node.id,'bed');
  assert.equal(onward.trip.minutes+stop.trip.minutes,full.minutes);
});

test('confirmed joint trips keep the same conversation across all the planned thresholds',async t=>{
  const w=await setup(t);
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const chat=await w.start('in_person');
  w.control.reply.move_together='accepted';
  const offer=await w.call('/api/play/go-together',{conversation_id:chat.id,node_id:'bed',neighborhood:true});
  assert.equal(offer.together.status,'accepted');
  const plan=await w.preview('bed'),trip=await w.travel('bed');
  assert.equal(trip.trip.companion_id,w.a.id);
  assert.equal(trip.trip.minutes,plan.minutes);
  assert.equal(trip.trip.encounter,null);
  assert.equal(trip.state.open_conversation.id,chat.id);
  assert.ok(trip.people.some(p=>p.id===w.a.id));
});

test('joint travel rejects unreachable places and same-room aliases before asking the character',async t=>{
  const w=await setup(t);
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const chat=await w.start('in_person');
  w.control.reply.move_together='accepted';
  const invite=node_id=>({conversation_id:chat.id,node_id,neighborhood:true});
  const reject=async node_id=>{
    const calls=w.requests.length;
    const response=await fetch('http://127.0.0.1:'+w.app.server.address().port+'/api/play/go-together',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(invite(node_id))});
    assert.equal(response.status,409,await response.text());
    assert.equal(w.requests.length,calls);
  };
  await reject('car');
  const offer=await w.call('/api/play/go-together',invite('hotel'));
  assert.equal(offer.together.status,'accepted');
  const arrival=await w.travel('hotel');
  assert.equal(arrival.node.id,'lobby');
  assert.equal(arrival.trip.companion_id,w.a.id);
  await reject('hotel');
  assert.equal((await w.preview('hotel')).minutes,0);
});

test('a woodland walk cannot be diverted to a town street outside its route',async t=>{
  let roll=.99;
  const w=await livingWorld(t,{playRandom:()=>roll});
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  for(const {id,parent_id,name} of region){
    const source_id=parent_id?(await w.call('/api/locations',{name,kind:'tag'})).id:null;
    nodes.push({...nodes[0],id,parent_id,name,source_id});
  }
  await fs.writeFile(file,JSON.stringify(canvas));
  await w.call('/api/play/travel',{node_id:'park',neighborhood:true});
  await w.call('/api/play/schedules/'+w.outsider.id,{grid:{'4|reggel':{location_id:w.cafe.id}}});
  const plan=await w.call('/api/play/neighborhood?target=forest');
  assert.deepEqual(ids(plan),['park','forest']);
  roll=0;
  const arrived=await w.call('/api/play/travel',{node_id:'forest',neighborhood:true});
  assert.equal(arrived.node.id,'forest');
  assert.equal(arrived.trip.encounter,null);
  assert.equal(arrived.trip.minutes,plan.minutes);
  // The same forced roll still triggers the existing behavior on the legacy route.
  const legacy=await w.call('/api/play/travel',{node_id:'park'});
  assert.equal(legacy.trip.encounter?.street_meet?.street_id,'town');
});
