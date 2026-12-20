import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildWeeklyRoutine,raiseMappedCoverage} from '../app/play/weekly-routine.mjs';
import {livingWorld} from './helpers/living-world.mjs';

test('weekly expansion fills all 84 cells, keeps known work, and includes real public places',()=>{
  const town={id:'town',name:'Székesfehérvár',kind:'place'};
  const place=(name,id)=>({name,id,location_id:id,parent_id:'town',path:town.name+' › '+name,kind:'place'});
  const home=place('Teszt háza','home'),work=place('Kórház','work'),park=place('Park','park'),market=place('Bolt','market');
  const nodes=[town,home,work,park,market];
  const tree={nodes,byId:new Map(nodes.map(n=>[n.id,n])),byLocation:new Map(nodes.filter(n=>n.location_id).map(n=>[n.location_id,n]))};
  const hours=buildWeeklyRoutine({id:'test',name:'Teszt',race:'human',profile:{occupation:'Orvos.',habits:'Szeret futni és könyvet olvasni.'},
    linked:[{role:'home',location_id:'home'},{role:'work',location_id:'work'}],
    current:{entries:[{days:[1],slot:'reggel',location_id:'work',activity:'Ügyelet'}]},tree});
  assert.equal(Object.keys(hours).length,84);
  assert.ok(Object.values(hours).every(c=>c.activity&&(c.location_id||c.proposed_place)));
  assert.equal(hours['1|h10'].activity,'Ügyelet');
  assert.equal(hours['6|h10'].location_id,'market');
  assert.equal(hours['6|h20'].location_id,'home');
});

test('coverage reaches half the week without assigning the unplaced home to a public venue overnight',()=>{
  const town={id:'t',name:'Székesfehérvár',kind:'place'};
  const place=(name,id)=>({name,id,location_id:id,parent_id:'t',path:town.name+' › '+name,kind:'place'});
  const nodes=[town,place('Park','park'),place('Kávézó','cafe'),place('Bolt','bolt')];
  const tree={nodes,byId:new Map(nodes.map(n=>[n.id,n])),byLocation:new Map(nodes.filter(n=>n.location_id).map(n=>[n.location_id,n]))};
  const args={id:'test',name:'Teszt',race:'human',profile:{},linked:[],tree};
  const old=buildWeeklyRoutine(args);
  const active=raiseMappedCoverage({...args,hours:old});
  assert.equal(Object.values(active).filter(b=>b.location_id).length,42);
  assert.equal(active['1|h2'],old['1|h2']);
  for(const [key,cell] of Object.entries(old))if(cell.location_id)assert.equal(active[key],cell);
});

test('off-map blocks hide the character and proposals rank by unique characters',async t=>{
  const w=await livingWorld(t);
  const first='Tesztváros – Piac',second='Tesztváros – Könyvtár';
  const proposed=place=>({location_id:null,proposed_place:place,activity:'Elintézi a teendőit.'});
  for(const c of [w.a,w.b]){
    const url='/api/play/schedules/'+c.id;
    const old=await w.call(url);
    await w.call(url,{grid:{},expected_version:old.version,hours:{
      '4|h10':proposed(first),...(c===w.a?{'5|h10':proposed(second),'6|h10':proposed(second),'0|h10':proposed(second)}:{}),
    }});
  }
  const prior=w.app.db.prepare('SELECT value FROM application_settings WHERE key=?').get('world:schedule:'+w.a.id).value;
  const reserve=JSON.parse(prior);
  reserve.hours['1|h12']=proposed('Tesztváros – Tanösvény');
  w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('world:schedule-reserve:'+w.a.id,JSON.stringify(reserve));
  assert.equal((await w.call('/api/play')).people.find(c=>c.id===w.a.id).location_id,null);
  const suggestions=(await w.call('/api/location-hub')).suggestions;
  assert.deepEqual(suggestions.map(({name,count,blocks,reserve_only})=>({name,count,blocks,reserve_only})),[
    {name:first,count:2,blocks:2,reserve_only:false},{name:second,count:1,blocks:3,reserve_only:false},
    {name:'Tesztváros – Tanösvény',count:1,blocks:1,reserve_only:true},
  ]);
});
