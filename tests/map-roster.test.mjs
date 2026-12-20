import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mapRoster,mappedPlaces} from '../app/public/play-door.js';
import {atlasDestination} from '../app/public/play-atlas.js';
import {mapSvg} from '../app/public/play-map.js';

const place=(id,parent_id=null,extra={})=>({id,parent_id,location_id:id+'-loc',...extra});
const nodes=[
  place('town',null,{name:'Káloz',location_id:null}),place('region','town',{region:true,name:'Káloz határa'}),
  place('parking','region'),place('forest','parking'),place('hill','forest'),
  place('lake','region'),place('shore','lake',{origin:true}),place('other','town'),
];
const node=id=>nodes.find(n=>n.id===id),kids=id=>nodes.filter(n=>n.parent_id===id);
const people=['forest','hill','shore','other'].map(id=>({id,location_id:id+'-loc'}));
people.push({id:'walker',street_node_id:'region',location_id:null});
const ids=list=>list.map(p=>p.id);

test('a forest visitor appears once on the deepest pin and never on its car-park ancestor',()=>{
  const pins=mappedPlaces(node('region'),kids).map(n=>n.id);
  const view=mapRoster(nodes,people,pins);
  assert.deepEqual(view.onPin('parking'),[]);
  assert.deepEqual(ids(view.onPin('forest')),['forest']);
  assert.deepEqual(ids(view.onPin('hill')),['hill']);
  assert.deepEqual(ids(view.onPin('lake')),['shore'],'unmarked entrance belongs to the lake');
  assert.equal(view.pinFor('hill'),'hill','Palor also gets one marker');
  assert.equal(view.exact(people[2]).id,'shore','directory retains the real room');
  assert.equal(view.pinFor('shore'),'lake','directory enters through the visible destination');
  assert.deepEqual(ids(view.within('region')),['forest','hill','shore','walker']);
  assert.deepEqual(ids(view.at('region')),['walker']);
  assert.deepEqual(atlasDestination(node('parking'),node,view.onPin).people,[]);
  assert.deepEqual(ids(atlasDestination(node('forest'),node,view.onPin).people),['forest']);
});

test('a separate regional destination owns its people on the world map, while a collapsed view still counts them',()=>{
  const world=mapRoster(nodes,people,['town','region']);
  assert.deepEqual(ids(world.onPin('town')),['other']);
  assert.deepEqual(ids(world.onPin('region')),['forest','hill','shore','walker']);
  assert.deepEqual(ids(mapRoster(nodes,people,['town']).onPin('town')),ids(people));
  const svg=mapSvg({towns:[node('town')],region:node('region'),label:n=>n.name,peopleIn:world.onPin,
    palorTownId:world.pinFor('forest'),slot:1,esc:s=>s,ariaLabel:'Map'});
  assert.equal(svg.match(/class="lm-pin lm-here"/g)?.length,1);
  assert.match(svg,/class="lm-pin lm-here" data-play-region="region"/);
  assert.match(svg,/Káloz · 1 ember/);
  assert.match(svg,/Káloz határa · 4 ember/);
});

test('stable IDs deduplicate rows, and ambiguous sibling locations never create two appearances',()=>{
  const alias=place('alias','region',{location_id:'forest-loc'});
  const view=mapRoster([...nodes,alias],[...people,...people],['forest','alias','hill']);
  assert.deepEqual(view.onPin('forest'),[]);
  assert.deepEqual(view.onPin('alias'),[]);
  assert.deepEqual(ids(view.onPin('hill')),['hill']);
  assert.equal(view.within('town').filter(p=>p.id==='hill').length,1);
  assert.deepEqual(ids(mapRoster([...nodes,{...alias,archived:true}],people,['forest','hill']).onPin('forest')),['forest']);
});
