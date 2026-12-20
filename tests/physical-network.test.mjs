import test from 'node:test';
import assert from 'node:assert/strict';
import {physicalNetwork} from '../app/physical-network.mjs';
import {kindOf} from '../app/place-network.mjs';
import {district as d} from '../app/district-paths.mjs';
import {reviewedMarks} from '../app/door-evidence.mjs';
import {auditDoors} from '../ops/audit-doors.mjs';

const n=(id,parent_id,name=id)=>({id,parent_id,name,location_id:id});
const town={id:'town',name:'Budapest'},street=n('street','town','Utca');
const hotel=[town,street,n('hotel','town'),n('lobby','hotel','Recepció'),n('restaurant','hotel'),
  n('suite','hotel'),n('living','suite','Nappali'),n('bed','suite'),n('bath','suite')];
const ids=(g,id)=>g.exits(id).map(d=>d.id).sort();
const frames=(g,a,b)=>g.journey(a,b).path.map(n=>n.id);

test('nested suites leave through reception, retain the old outward mark and show thresholds in order',()=>{
  const mark={x:.91,y:.5},g=physicalNetwork(hotel,{records:new Map([['living',{exits:{town:mark}}]])});
  assert.deepEqual(ids(g,'living'),['bath','bed','lobby']);
  assert.deepEqual(g.markers('living'),{lobby:mark});
  assert.deepEqual(ids(g,'bed'),['living']);
  assert.deepEqual(frames(g,'bed','restaurant'),['living','suite','lobby']);
  assert.deepEqual(frames(g,'town','bed'),['street','hotel','lobby','suite','living']);
  assert.deepEqual(frames(g,'bed','town'),['living','suite','lobby','hotel','street']);
  assert.deepEqual(frames(g,'bed','bath'),['living']);
});
test('an interrupted or cross-town trip stops at the actual street before any destination threshold',()=>{
  const g=physicalNetwork([...hotel,{id:'other',name:'Káloz'},n('road','other','Utca'),n('house','other'),n('room','house','Nappali')]);
  const trip=g.journey('bed','other');
  assert.equal(trip.departureCount,5);
  assert.deepEqual(trip.path.map(n=>n.id),['living','suite','lobby','hotel','street','road']);
  assert.deepEqual(frames(g,'bed','room').slice(-2),['road','house']);
});
test('lake entry stays reversible and nested paths go back to the region',()=>{
  const g=physicalNetwork([town,n('region','town','Káloz határa'),n('lake','region','Tó'),n('shore','lake','Tópart')]);
  assert.deepEqual(ids(g,'shore'),['lake','region']);
  assert.deepEqual(ids(g,'lake'),['shore']);
  assert.deepEqual(frames(g,'region','lake'),['shore']);
});
test('only occupied personal vehicles appear in Play and parking and truck businesses stay accessible',()=>{
  const nodes=[...hotel,n('car','hotel','Domi autója')];
  assert.ok(!ids(physicalNetwork(nodes),'lobby').includes('car'));
  const g=physicalNetwork(nodes,{occupied:new Set(['car'])});
  assert.ok(ids(g,'lobby').includes('car'));
  assert.ok(!g.exits('lobby',{editor:true}).some(d=>d.id==='car'));
  assert.deepEqual(ids(g,'car'),['lobby']);
  for(const name of ['Kamionparkoló','M7 Kamion-pihenő','Kamionos cég'])assert.notEqual(kindOf({name}),'vehicle');
});
test('district routes and return frames use the same edges as the doors',()=>{
  const nodes=[town,street,n(d.junction,'town'),n(d.house,d.junction),n(d.lounge,d.house,'Nagyszoba'),
    n(d.ruin,d.junction),n(d.yard,d.junction),n(d.hide,d.junction),n(d.wash,d.hide)];
  const g=physicalNetwork(nodes);
  assert.deepEqual(frames(g,d.wash,d.lounge),[d.hide,d.ruin,d.junction,d.house]);
  assert.deepEqual(frames(g,d.yard,d.hide),[d.ruin]);
  assert.deepEqual(ids(g,d.hide),[d.ruin,d.wash].sort());
});
test('reviewed markers require matching artwork and prior state, and respect explicit removal',()=>{
  const [image,to,mark]=reviewedMarks.find(([,t,m,old])=>m.x&&old===null);
  const nodes=[town,n(to,'town'),n('room',to)];
  assert.deepEqual(physicalNetwork(nodes).markers('room',image),{[to]:mark});
  assert.deepEqual(physicalNetwork(nodes).markers('room','other'),{});
  const records=new Map([['room',{physicalLayout:1,exits:{}}]]);
  assert.deepEqual(physicalNetwork(nodes,{records}).markers('room',image),{});
});
test('the audit detects a one-way dead end and out-of-bounds marks',()=>{
  const rows=new Map([['town',{physical_exits:[{id:'room'}],room_exits:{room:{x:2,y:.5}}}],['room',{physical_exits:[]}]]);
  const {errors}=auditDoors([town,n('room','town')],rows,new Set());
  assert.deepEqual(errors.map(e=>e[1]),['invalid coordinates','no way back to town']);
});
