import {test} from 'node:test';
import assert from 'node:assert/strict';
import {physicalNetwork} from '../app/physical-network.mjs';
import {travelMinutes} from '../app/place-network.mjs';
import {routineTravel,routineTravelWindow} from '../app/play/routine-travel.mjs';

const minute=60_000;
const time=(h,m=0)=>new Date(2026,11,21,h,m);
const work={location_id:'L-ward',work:true},home={location_id:'L-living'};
const evening={boundary:time(16),from:work,to:home};
function fixture(){
  const place=(id,parent_id,name)=>({id,parent_id,name,location_id:'L-'+id});
  const nodes=[{id:'city',name:'Budapest'},place('street','city','Utca'),
    place('hospital','city','Kórház'),place('corridor','hospital','Folyosó'),place('ward','hospital','Osztály'),
    place('house','city','Lakás'),place('living','house','Nappali'),place('bath','house','Fürdő'),
    place('car','house','Autója'),place('van','city','Furgon'),place('cafe','city','Kávézó'),
    {id:'village',name:'Káloz'},place('lane','village','Street'),place('shop','village','Bolt'),
    {id:'road',name:'M7-es autópálya'},place('service','road','Pihenő'),place('fuel','road','Benzinkút'),
    place('region','village','Káloz határa'),place('woods','region','Erdő'),place('lake','region','Tó')];
  const graph=physicalNetwork(nodes);
  return {byId:new Map(nodes.map(n=>[n.id,n])),byLocation:new Map(nodes.map(n=>[n.location_id,n])),
    townStreet:id=>nodes.find(n=>n.parent_id===id&&['Utca','Street'].includes(n.name)&&!n.archived),
    plan:(from,to)=>graph.neighborhood(from)(to)};
}

test('leaving at shift end uses the actual doors and the exact half-open walking interval',()=>{
  const net=fixture(),trip=routineTravelWindow(evening,net);
  assert.equal(trip.start,+time(16));
  assert.equal(trip.end,+time(16,net.plan('ward','living').minutes));
  assert.equal(routineTravel(time(15,59),trip),null);
  const departure=routineTravel(time(16),evening,net);
  assert.equal(departure.kind,'routine_travel');
  assert.equal(departure.street_node_id,'city');
  assert.equal(departure.location_id,'L-street');
  assert.equal(departure.street_walk.progress,0);
  assert.deepEqual(departure,routineTravel(trip.start,trip));
  assert.equal(routineTravel((trip.start+trip.end)/2,trip).street_walk.progress,.5);
  assert.equal(routineTravel(trip.end-1,trip).ends_at,new Date(trip.end).toISOString());
  assert.equal(routineTravel(trip.end,trip),null);
  assert.doesNotMatch(JSON.stringify(departure),/Kórház|Lakás|ward|living/);
});

test('a fixed shift starts on time, including a midnight start on the next calendar date',()=>{
  const net=fixture(),trip=routineTravelWindow({boundary:time(24),from:home,to:work,previous:time(22)},net);
  assert.equal(trip.end,+time(24));
  assert.equal(trip.start,+time(24,-net.plan('living','ward').minutes));
  assert.equal(routineTravel(time(23,59),trip).street_walk.direction,-routineTravel(time(16),evening,net).street_walk.direction);
  assert.equal(routineTravel(time(24),trip),null);
});

test('short visits reserve a real stop between the two walks, even inside a shift',()=>{
  const net=fixture(),coffee={location_id:'L-cafe',short_visit:true};
  for(const length of [5,10,25,30,45,90]){
    const start=time(12),end=time(12,length),midpoint=+start+length*minute/2;
    const walkOut=routineTravelWindow({boundary:start,next:end,from:work,to:coffee},net);
    const walkBack=routineTravelWindow({boundary:end,previous:start,from:coffee,to:work},net);
    assert.equal(walkOut.start,+start);
    assert.equal(walkBack.end,+end);
    assert.ok(walkOut.end+minute<=walkBack.start);
    assert.ok(walkOut.end<=midpoint&&walkBack.start>midpoint);
  }
  assert.equal(routineTravelWindow({...evening,next:time(16,2)},net),null);
});

test('cross-town trips use two distinct streets with no phantom presence during transit',()=>{
  const net=fixture();
  const trip=routineTravelWindow({...evening,to:{location_id:'L-shop'}},net);
  assert.equal(trip.end-trip.start,travelMinutes(net.byId,'ward','shop')*minute);
  const first=routineTravel(trip.start,trip),last=routineTravel(trip.end-minute,trip);
  assert.deepEqual([first.street_node_id,first.location_id],['city','L-street']);
  const middle=routineTravel(Date.parse(first.street_walk.ends_at),trip);
  assert.deepEqual([middle.street_node_id,middle.location_id,middle.street_walk],[null,null,null]);
  assert.deepEqual([last.street_node_id,last.location_id],['village','L-lane']);
  assert.equal(routineTravel(Date.parse(last.street_walk.started_at),trip).street_walk.progress,0);
  assert.equal(routineTravel(trip.end,trip),null);
});

test('a virtual street or regional walk stays on its own map without inventing a street record',()=>{
  const net=fixture();
  net.byId.get('street').archived=true;
  const town=routineTravel(time(16),evening,net);
  assert.equal(town.street_node_id,'city');
  assert.equal(town.location_id,null);
  const rural=routineTravel(time(16),{boundary:time(16),from:{location_id:'L-lake'},to:{location_id:'L-woods'}},net);
  assert.equal(rural.street_node_id,'region');
  assert.equal(rural.location_id,null);
  const trail=routineTravelWindow({boundary:time(16),from:{location_id:'L-shop'},to:{location_id:'L-woods'}},net);
  assert.equal(routineTravel(time(16,11),trail).street_node_id,'village');
  assert.equal(routineTravel(time(16,12),trail).street_node_id,'region');
  assert.equal(routineTravel(time(16,36),trail).street_node_id,'region');
  assert.equal(routineTravel(time(16,37),trail),null);
});

test('indoor movements, inaccessible places and missing routes never put a man on a street',()=>{
  const net=fixture();
  for(const id of ['bath','living','car','van','street','missing'])
    assert.equal(routineTravelWindow({...evening,from:{location_id:'L-'+id}},net),null);
  assert.equal(routineTravel(time(16),{...evening,to:{location_id:'L-car'}},net).street_node_id,'city');
  assert.equal(routineTravelWindow({...evening,to:{location_id:'L-van'}},net),null);
  assert.equal(routineTravelWindow(evening,{...net,plan:()=>({reachable:false})}),null);
  net.byId.get('hospital').placed=false;
  assert.equal(routineTravelWindow(evening,net),null);
});

test('a motorway leg consumes time without placing a pedestrian on the motorway',()=>{
  const net=fixture(),service={location_id:'L-service'},fuel={location_id:'L-fuel'};
  const out=routineTravelWindow({...evening,to:service},net);
  assert.equal(routineTravel(out.start,out).street_node_id,'city');
  assert.equal(routineTravel(out.end-minute,out).street_node_id,null);
  const back=routineTravelWindow({...evening,from:service},net);
  assert.equal(routineTravel(back.start,back).street_node_id,null);
  assert.equal(routineTravel(back.end-minute,back).street_node_id,'city');
  const road=routineTravelWindow({...evening,from:service,to:fuel},net);
  assert.ok(road.end>road.start);
  assert.match(routineTravel(road.start,road).activity,/autópályán/);
  assert.equal(routineTravel(road.start,road).street_node_id,null);
});
