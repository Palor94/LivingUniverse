import test from 'node:test';
import assert from 'node:assert/strict';
import {district as d,districtDoors,districtMarkers} from '../app/district-paths.mjs';
import {physicalNetwork} from '../app/physical-network.mjs';
import {arrivalOf} from '../app/place-network.mjs';
const parents={junction:'town',ruin:'junction',hide:'junction',wash:'hide',yard:'junction',house:'junction',lounge:'house'};
const nodes=[{id:'town',name:'Town'},...Object.entries(parents).map(([name,parent])=>({id:d[name],parent_id:d[parent]||parent,name:name==='lounge'?'Nagyszoba':name})),
  {id:'bath',name:'Bathroom',parent_id:d.house}];
const exits=k=>districtDoors(nodes,d[k]).map(n=>n.id);
test('separate houses share the junction, with no door between them',()=>{
  assert.deepEqual(exits('junction'),[d.ruin,d.house,d.yard,'town']);
  assert.deepEqual(exits('ruin'),[d.hide,d.yard,d.junction]);
  assert.deepEqual(exits('hide'),[d.wash,d.ruin]);
  assert.deepEqual(exits('wash'),[d.hide]);
  assert.deepEqual(exits('yard'),[d.ruin,d.junction]);
  assert.deepEqual(exits('house'),[d.lounge,d.junction]);
  assert.deepEqual(exits('lounge'),[d.house,'bath']);
  assert.deepEqual(districtDoors(nodes,'bath').map(n=>n.id),[d.lounge]);
  assert.equal(arrivalOf(nodes,new Map(nodes.map(n=>[n.id,n])),d.junction,d.house),d.house);
  for(const k of Object.keys(d))for(const dest of exits(k)){
    if(Object.values(d).includes(dest))assert.ok(districtDoors(nodes,dest).some(n=>n.id===d[k]));
  }
});
test('remove stale shortcuts, retain calibrated doors, and respect subsequent edits',()=>{
  const left={x:.34,y:.5},old={exits:{[d.wash]:left,[d.ruin]:{x:.67,y:.5},[d.house]:{dir:'right'}}};
  assert.deepEqual(districtMarkers(nodes,d.hide,old),{[d.wash]:left,[d.ruin]:{dir:'back'}});
  assert.deepEqual(districtMarkers(nodes,d.lounge,{exits:{town:left}}),{[d.house]:left});
  assert.deepEqual(districtMarkers(nodes,d.hide,{districtLayout:1,exits:{}}),{});
  assert.equal(old.exits[d.ruin].x,.67);
});
test('longer trips show the same intervening thresholds, including the yard path',()=>{
  const g=physicalNetwork(nodes.map(n=>({...n,location_id:n.id})));
  const route=(a,b)=>g.journey(d[a]||a,d[b]||b).path.map(n=>n.id);
  assert.deepEqual(route('wash','bath'),[d.hide,d.ruin,d.junction,d.house,d.lounge]);
  assert.deepEqual(route('yard','hide'),[d.ruin]);
  assert.deepEqual(route('ruin','house'),[d.junction]);
  assert.deepEqual(route('hide','ruin'),[]);
  assert.deepEqual(route('town','hide'),[d.junction,d.ruin]);
});
