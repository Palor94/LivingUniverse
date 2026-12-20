import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {streetTitle,townStopButton} from '../app/public/play-atlas.js';
import {streetPhoto} from '../app/public/play-street.js';
import {mapRoster,mappedPlaces} from '../app/public/play-door.js';
import {updateTownPresence} from '../app/public/play-town-map.js';

const source=readFileSync(new URL('../app/public/play.js',import.meta.url),'utf8');
const town={id:'town',street_stop:true,name:'Tesztváros'};
const cafe={id:'cafe',parent_id:town.id,name:'Kávézó',location_id:'cafe-location'};
const street={id:'street',parent_id:town.id,passage:true,name:'Utca',location_id:'street-location'};
const stairs={id:'stairs',parent_id:cafe.id,passage:true,name:'Lépcsőház',location_id:'stairs-location'};
const nodes=[town,cafe,street,stairs],node=id=>nodes.find(n=>n.id===id);
const kids=id=>nodes.filter(n=>n.parent_id===id);
const esc=value=>value.replaceAll('<','&lt;').replaceAll('"','&quot;');
test('virtual walks and appointments use one street stop and exclude indoor people and stairwells',()=>{
  const people=[{id:'one',street_node_id:'town'},{id:'two',location_id:street.location_id},
    {id:'three',location_id:cafe.location_id},{id:'four',location_id:stairs.location_id}];
  assert.deepEqual(mappedPlaces(town,kids),[cafe]);
  const view=mapRoster(nodes,people,['cafe']);
  assert.deepEqual(view.at(town.id).map(p=>p.id),['one','two']);
  assert.equal(view.onPin('cafe').length,2);
  assert.equal(view.within(town.id).length,4);
  const html=townStopButton({place:{...town,name:'<város>'},street:true,here:true,count:view.at(town.id).length,esc});
  assert.match(html,/data-town-stop="town" data-street-stop aria-current="location"/);
  assert.match(html,/Utca · &lt;város>/);
  assert.match(html,/data-stop-count>2</);
  assert.match(html,/Megnyitom/);
  assert.match(townStopButton({place:cafe,esc}),/Odamegyek/);
  assert.match(streetTitle({...town,region:true}),/Séta a környéken/);
});

test('world pins browse overhead plans and local pins select a destination without travel',async()=>{
  const block=source.slice(source.indexOf('  function bindMapPins('),source.indexOf('  function enableMapNavigation('));
  const actions=[];
  const ctx={node,kids,wrap:f=>f,mapId:pin=>pin.id,mapOrigin:()=>null,browseMap:id=>actions.push('map/'+id)};
  vm.createContext(ctx);vm.runInContext(block,ctx);
  for(const [world,id] of [[true,'town'],[false,'cafe']]){
    const pin={id,setAttribute(){}},svg={querySelectorAll:()=>[pin],selectStop:place=>actions.push('select/'+place.id)};
    ctx.bindMapPins(svg,world);
    await pin.onclick();
    pin.onkeydown({key:'Enter',preventDefault(){}});
    await svg.onMapDive(pin);
  }
  assert.deepEqual(actions,['map/town','map/town','map/town','select/cafe','select/cafe','select/cafe']);
});

test('explicit street stops use the town ID and reopening a street incurs no new trip',async()=>{
  const block=source.slice(source.indexOf('  async function openPlace('),source.indexOf('  // Visual-novel scene:'));
  const calls=[],data={node_id:'cafe'};
  const ctx={studio:false,node,kids,data,label:n=>n.name,mode:'town',current:null,$:()=>null,
    document:{body:{classList:{add(){},remove(){}}}},window:{matchMedia:()=>({matches:true})},root:{},
    travelTo:async id=>{calls.push('trip/'+id);data.node_id=id;return {node:node(id),merged:true};},
    api:async route=>{calls.push(route);return {node:town};},render:async()=>{}};
  vm.createContext(ctx);vm.runInContext(block,ctx);
  await ctx.openPlace(street.id);
  assert.equal(ctx.mode,'place');
  assert.equal(ctx.current.node.id,town.id);
  await ctx.openPlace(town.id);
  assert.deepEqual(calls,['trip/town','/api/play/place/town']);
});

test('empty virtual streets show a local vista, keeping actual street and night photos first',()=>{
  const block=source.slice(source.indexOf('  const placeBackdrop='),source.indexOf('\n  };',source.indexOf('  const placeBackdrop='))+5);
  const area={...town,id:'draft:fc463f3b-8cbf-45bb-9126-8839120c0764'};
  const data={clock:{slot_index:1}},ctx={studio:false,data,node:id=>id===area.id?area:cafe,pic:id=>id||'',streetPhoto};
  vm.createContext(ctx);vm.runInContext(block+';this.backdrop=placeBackdrop;',ctx);
  assert.equal(ctx.backdrop({node:area}),'/vista-fehervar.jpg');
  assert.equal(ctx.backdrop({node:area,image_id:'actual'}),'actual');
  assert.equal(ctx.backdrop({node:cafe}),'');
  data.clock.slot_index=3;
  assert.equal(ctx.backdrop({node:area,image_id:'actual',night_image:'night'}),'night');
});

test('a changing shift updates badge visibility, count and accessible name without replacing the pin',()=>{
  const pin={dataset:{townPin:'cafe'},name:'Kávézó — 1 ember van itt most',
    setAttribute(k,v){this[k]=v;},getAttribute(k){return this[k];}};
  pin['aria-label']=pin.name;
  const count={textContent:'1'},title={textContent:'1 ember van itt most'};
  const badge={...pin,dataset:{mapPeople:'cafe'},querySelector:q=>q==='title'?title:count,removeAttribute(k){delete this[k];}};
  const svg={querySelectorAll:q=>q==='[data-town-pin]'?[pin]:[badge]};
  for(const n of [0,2]){
    updateTownPresence(svg,{onPin:()=>Array(n)});
    assert.equal(badge.display,n?undefined:'none');
    assert.equal(Number(count.textContent),n);
    assert.equal(pin['aria-label'],'Kávézó — '+n+' ember van itt most');
    assert.equal(pin['aria-label'],badge['aria-label']);
  }
});
