import {test} from 'node:test';
import assert from 'node:assert/strict';
import {previewArrival} from '../app/public/play-door.js';
import {livingWorld} from './helpers/living-world.mjs';
import {promises as fs} from 'node:fs';
import path from 'node:path';

const nodes=[
  ['town',null,{map:true}],['street','town',{passage:true,name:'Utca'}],
  ['forest','town'],['hill','forest'],['house','town',{origin_id:'lounge'}],
  ['lounge','house'],['hall','house'],['bedroom','house'],
  ['lake','town',{origin_id:'shore',place_kind:'nature'}],['shore','lake'],
  ['workshop','town',{map:true}],['yard','workshop'],['shed','yard'],
  ['blocked','house',{placed:false}]
].map(([id,parent_id,extra])=>({id,name:id,parent_id,location_id:extra?.map?null:id,...extra}));
const lookup=id=>nodes.find(n=>n.id===id);
const entry=n=>{while(n.parent_id&&n.parent_id!=='town')n=lookup(n.parent_id);return n;};
const resolve=(fromId,id,steps={})=>previewArrival({fromId,id,steps,lookup,entry,isMap:n=>n.map,open:(target,move)=>[target,move]});

test('a current forest opens its playable scene without travel, and a town street is the town itself',()=>{
  const forest=resolve('forest','forest');
  assert.equal(forest.here,true);assert.equal(forest.exact,true);assert.equal(forest.direct,false);
  assert.equal(forest.current,'forest');assert.equal(forest.target,'forest');
  assert.deepEqual(forest.go(),['forest',false]);
  const street=resolve('town','street');
  assert.ok(street.here&&street.exact);assert.equal(street.go,null);
  assert.equal(resolve('forest','blocked').go,null);
  assert.equal(resolve('forest','missing').go,null);
});

test('entrances, public courtyards and the lake distinguish the preview from the actual arrival',()=>{
  const facade=resolve('lounge','house');
  assert.ok(facade.here&&!facade.exact);
  assert.deepEqual(facade.go(),['lounge',false]);
  assert.deepEqual(resolve('town','bedroom').go(),['lounge',true]);
  assert.deepEqual(resolve('town','yard').go(),['yard',true]);
  assert.deepEqual(resolve('town','shed').go(),['yard',true]);
  assert.deepEqual(resolve('town','lake').go(),['shore',true]);
  assert.deepEqual(resolve('shore','lake',{lake:{via:'lake',target:'lake'}}).go(),['lake',true]);
});

test('only real neighbouring doors offer direct travel and deeper previews use the next door',()=>{
  const steps={hall:{via:'hall',target:'hall'},bedroom:{via:'hall',target:'hall'}};
  assert.equal(resolve('lounge','hall',steps).direct,true);
  const deeper=resolve('lounge','bedroom',steps);
  assert.equal(deeper.direct,false);assert.equal(deeper.target,'hall');
  assert.deepEqual(deeper.go(),['hall',true]);
  assert.equal(resolve('lounge','bedroom',{}).go,null);
  const entrance=resolve('town','house',{lounge:{via:'house',target:'lounge'}});
  assert.ok(entrance.direct);assert.equal(entrance.target,'lounge');
  assert.deepEqual(entrance.go(),['house',true]);
});

test('overview, read-only refresh and trip delta use actual physical exits and server entry redirects',async t=>{
  const w=await livingWorld(t,{playRandom:()=>.99});
  const lake=await w.call('/api/locations',{name:'Tó',kind:'tag'});
  const shore=await w.call('/api/locations',{name:'Tópart',kind:'tag'});
  const file=path.join(w.dataDir,'location-canvas.json');
  const canvas=JSON.parse(await fs.readFile(file,'utf8')),places=canvas.revisions[0].state.nodes;
  places[0].parent_id='town';
  const add=(id,name,parent_id,source_id)=>places.push({...places[0],id,name,parent_id,source_id});
  add('town','Káloz',null,null);add('lake','Tó','town',lake.id);add('shore','Tópart','lake',shore.id);
  await fs.writeFile(file,JSON.stringify(canvas));
  const arrive=await w.call('/api/play/travel',{node_id:'town'});
  const overview=await w.call('/api/play');
  const changes=()=>w.app.db.prepare('SELECT total_changes() n').get().n;
  const before=changes(),refresh=await w.call('/api/play/map-presence');
  assert.equal(changes(),before);
  assert.equal(refresh.node_id,'town');
  assert.deepEqual(refresh.preview_steps,overview.preview_steps);
  assert.deepEqual(refresh.preview_steps,arrive.state.preview_steps);
  assert.equal(refresh.preview_steps.lake.target,'shore');
  const trip=await w.call('/api/play/travel',{node_id:'lake'});
  assert.equal(trip.node.id,'shore');
  assert.deepEqual(trip.state.preview_steps.lake,{via:'lake',target:'lake'});
  assert.ok(trip.physical_exits.some(edge=>edge.id==='lake'));
});
