import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {livingWorld} from './helpers/living-world.mjs';
import {mappedPlaces,mapRoster} from '../app/public/play-door.js';
import {streetTitle} from '../app/public/play-atlas.js';
import {atStreetSection,streetSectionLabels,withStreetSections} from '../app/play/street-sections.mjs';
import {routineTravel} from '../app/play/routine-travel.mjs';
import {createLocationTree} from '../app/location-tree.mjs';

test('opening a playable stop never previews it remotely or charges for a second click',async()=>{
  const source=await readFile(new URL('../app/public/play.js',import.meta.url),'utf8');
  const fn=source.slice(source.indexOf('  async function openPlace('),source.indexOf('  // Visual-novel scene:'));
  const moves=[],reads=[],stop={id:'stop',street_stop:true},data={node_id:'home'};
  let release;
  const pause=new Promise(done=>{release=done;});
  const ui={studio:false,data,node:()=>stop,$:()=>null,root:{},mode:'town',current:null,
    document:{body:{classList:{add(){},remove(){}}}},window:{matchMedia:()=>({matches:true})},
    api:async route=>{reads.push(route);return {node:stop};},
    travelTo:async(id,scene,departure,opts)=>{
      moves.push({id,instant:opts.instant});
      return {node:stop,merged:true};
    },render:async()=>pause};
  vm.createContext(ui);vm.runInContext(fn,ui);
  const first=ui.openPlace('stop',false);
  await ui.openPlace('stop');
  assert.deepEqual(moves,[{id:'stop',instant:true}]);
  assert.deepEqual(reads,[]);
  data.node_id='stop';release();await first;
  await ui.openPlace('stop');
  assert.equal(moves.length,1);
  assert.deepEqual(reads,['/api/play/place/stop']);
});

async function city(t){
  const w=await livingWorld(t,{playRandom:()=>.99});
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({...nodes[0],id:'town',source_id:null,name:'Székesfehérvár',parent_id:null});
  const loc={};
  for(const [id,name,parent_id='town'] of [
    ['work','Kórház'],['ward','Osztály','work'],['home','Teszt János lakása'],
    ['home2','Teszt Gábor lakása'],['shop','Bolt'],['street','Utca']
  ]){
    loc[id]=(await w.call('/api/locations',{kind:'tag',name})).id;
    nodes.push({...nodes[0],id,name,parent_id,source_id:loc[id]});
  }
  await writeFile(file,JSON.stringify(canvas));
  const set=(key,v)=>w.app.db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(v));
  const at=time=>{
    const instant=new Date('2026-12-21T'+time+':00');
    w.setNow(instant);set('world:clock',{offset_ms:0,seen_ms:+instant,last:null});
  };
  const schedule=(actor,from,to)=>set('world:schedule:'+actor.id,{
    preferences:{pace:'punctual',transport:'foot',overtime:'never'},
    hours:{'1|h14':{location_id:loc[from],activity:'Műszak.'},
      '1|h16':{location_id:loc[to],activity:'Rejtett program.',privacy:'secret'}}
  });
  schedule(w.a,'ward','home');
  schedule(w.b,'shop','home2');
  at('16:00');
  const visit=node_id=>w.call('/api/play/travel',{node_id,instant:true,neighborhood:true});
  const place=id=>w.call('/api/play/place/'+encodeURIComponent(id)+'?preview=1');
  const person=async actor=>(await w.call('/api/play/map-presence')).people.find(p=>p.id===actor.id);
  return {...w,at,visit,place,person,loc};
}

test('street sections separate simultaneous walks without revealing a resident or a destination',async t=>{
  const w=await city(t),view=await w.call('/api/play');
  const street=key=>view.nodes.find(n=>n.street_section===key);
  const hospital=street('hospital'),shops=street('shop'),homes=street('home');
  assert.equal(view.nodes.filter(n=>n.street_section==='home').length,1);
  assert.doesNotMatch(streetTitle(homes),/Teszt|János|Gábor/);
  assert.ok(hospital.street_stop);
  const roster=mapRoster(view.nodes,view.people);
  assert.equal(roster.exact(await w.person(w.a)).id,hospital.id);
  assert.equal(roster.exact(await w.person(w.b)).id,shops.id);
  assert.ok(!roster.at('town').length);
  assert.ok((roster.within('town')).some(p=>p.id===w.a.id));
  const pins=mappedPlaces({id:'town'},id=>view.nodes.filter(n=>n.parent_id===id));
  assert.ok(!pins.some(n=>n.street_section));
  for(const [id,ids] of [[hospital.id,[w.a.id]],[shops.id,[w.b.id]],['town',[]],['street',[]],['ward',[]],[homes.id,[]]]){
    assert.deepEqual((await w.place(id)).people.map(p=>p.id),ids);
  }
  const detail=await w.call('/api/play/observe/'+w.a.id);
  assert.match(detail.place,/Kórház előtti utca/);
  assert.doesNotMatch(JSON.stringify(detail),/Rejtett program|János/);
  assert.equal(detail.until,'16:05');
  const schedule=await w.call('/api/play/schedules/'+w.a.id+'?trips=1');
  const trip=schedule.travel.trips.find(t=>t.start===+new Date('2026-12-21T16:00:00'));
  assert.deepEqual(trip.areas,[hospital.name,'Székesfehérvár',homes.name]);
  w.at(detail.until);
  assert.equal((await w.person(w.a)).location_id,w.loc.street);
  assert.equal((await w.person(w.a)).street_section_id,null);
  w.at(new Date(trip.end-60000).toTimeString().slice(0,5));
  assert.equal((await w.person(w.a)).street_section_id,homes.id);
  w.at(new Date(trip.end).toTimeString().slice(0,5));
  assert.equal((await w.person(w.a)).location_id,w.loc.home);
});

test('entering a frontage takes the estimated minute, resuming and talking do not change streets',async t=>{
  const w=await city(t),view=await w.call('/api/play');
  const id=view.nodes.find(n=>n.street_section==='hospital').id;
  w.at('15:00');
  await w.visit('work');
  w.at('15:59');
  const eta=await w.call('/api/play/eta?preview=1&neighborhood=1&to='+encodeURIComponent(id));
  const trip=await w.visit(id);
  assert.equal(eta.minutes[id],1);
  assert.equal(trip.trip.minutes,eta.minutes[id]);
  assert.equal(trip.node.id,id);
  assert.equal(trip.state.clock.time,'16:00');
  assert.equal((await w.visit(id)).trip.minutes,0);
  assert.deepEqual(trip.people.map(p=>p.id),[w.a.id]);
  const chat=await w.start('in_person');
  w.at('16:09');
  const current=await w.call('/api/play');
  assert.equal(current.open_conversation?.id,chat.id);
  assert.equal(current.node_id,id);
  assert.equal((await w.person(w.a)).street_section_id,id);
  assert.ok(!(await w.place('town')).people.some(p=>p.id===w.a.id));
  await w.end(chat);
  assert.equal((await w.person(w.a)).street_section_id,null);
});

test('a street allowlist applies equally to previews, chats and the route shown in the schedule',async t=>{
  const w=await city(t),key='world:schedule:'+w.a.id;
  const restrict=allowed=>w.app.db.prepare("UPDATE application_settings SET value=json_set(value,'$.allowed_location_ids',json(?)) WHERE key=?")
    .run(JSON.stringify(allowed),key);
  restrict([w.loc.ward,w.loc.home,w.loc.street]);
  const current=await w.person(w.a);
  assert.equal(current.location_id,w.loc.street);
  assert.equal(current.street_section_id,null);
  const schedule=await w.call('/api/play/schedules/'+w.a.id+'?trips=1');
  const trip=schedule.travel.trips.find(t=>t.start===+new Date('2026-12-21T16:00:00'));
  assert.deepEqual(trip.areas,['Székesfehérvár']);
  assert.ok(!(await w.place('street:town:hospital')).people.some(p=>p.id===w.a.id));
  assert.ok((await w.visit('town')).people.some(p=>p.id===w.a.id));
  const chat=await w.start('in_person');
  assert.equal((await w.call('/api/play')).open_conversation?.id,chat.id);
  await w.end(chat);
  restrict([w.loc.ward,w.loc.home]);
  assert.equal((await w.person(w.a)).street_node_id,null);
});

test('only walking approaches of a bus, bicycle or car trip have pedestrians',async t=>{
  const w=await city(t),base=await createLocationTree(w.dataDir).load(),tree=withStreetSections(base);
  assert.equal(tree,withStreetSections(base));
  assert.equal(base.nodes.some(n=>n.street_section),false);
  const outside={street_node_id:'town',location_id:w.loc.street};
  for(const mode of ['bus','car','bike']){
    const trip={start:0,end:1200000,from:w.loc.ward,to:w.loc.home,origin:outside,destination:outside,mode};
    const sample=at=>atStreetSection(routineTravel(at,trip),trip,tree,at);
    assert.equal(sample(0).street_node_id,'street:town:hospital');
    assert.equal(sample(trip.end-1).street_node_id,'street:town:home');
    assert.equal(sample(600000).street_node_id,null);
    assert.equal(sample(600000).street_walk,null);
    const labels=streetSectionLabels(trip,tree);
    assert.equal(labels.includes('Buszmegálló'),mode==='bus');
  }
});
