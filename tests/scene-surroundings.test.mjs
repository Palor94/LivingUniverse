import test from 'node:test';
import assert from 'node:assert/strict';
import {createSceneSurroundings} from '../app/play/scene-surroundings.mjs';
import {stopBounds} from '../app/play/routine-stops.mjs';

const quiet={pressure:0,minutes:null,company:false,lines:[]};
function fixture(time='2026-09-11T17:49:00',deps={}){
  const at=new Date(time);
  const map=new Map([['A','here'],['P','here']]);
  map.why=new Map([['A',{kind:'scene'}],['P',{kind:'place',role:'routine'}]]);
  map.details=new Map();
  map.stopBounds=new Map();
  const nodes=[['here','Nappali','flat'],['next','Konyha','flat'],['elsewhere','Konyha','outside'],['work','Iroda','street']]
    .map(([location_id,short_name,parent_id])=>({id:'node-'+location_id,location_id,short_name,parent_id}));
  const graph={byLocation:new Map(nodes.map(n=>[n.location_id,n])),byId:new Map(nodes.map(n=>[n.id,n]))};
  const get=createSceneSurroundings({now:()=>at,positions:()=>map,tree:()=>graph,
    placesOf:()=>[{location_id:'work',role:'work'}],
    exits:()=>[{id:'node-next',relation:'next'},{id:'node-elsewhere',relation:'next'}],...deps});
  const scene=opts=>get({cid:'A',locationId:'here',audience:['A','P'],channel:'in_person',...opts});
  const add=(loc,why={})=>{map.set('B',loc);map.why.set('B',{kind:'schedule',privacy:'public',...why});};
  return {scene,map,at,graph,add};
}

test('no physical cues on a call, for guests, at an unknown place or from another room',()=>{
  const guard=fixture(undefined,{positions:()=>assert.fail('unnecessary scene lookup')});
  assert.deepEqual(guard.scene({channel:'phone'}),quiet);
  assert.deepEqual(guard.scene({cid:'guest:3'}),quiet);
  assert.deepEqual(guard.scene({locationId:null}),quiet);
  const {scene,add,graph}=fixture();
  add('here');
  assert.deepEqual(scene({locationId:'next'}),quiet);
  graph.byLocation.get('here').archived=true;
  assert.deepEqual(scene(),quiet);
});

test('an actual route departure takes precedence over a later nominal work cell',()=>{
  const {scene,map,at}=fixture(undefined,{schedules:{entryAt:()=>assert.fail('already has an earlier trip')}});
  map.why.set('A',{kind:'schedule',privacy:'public'});
  map.stopBounds.set('A',stopBounds(at,[{start:+at+3*60000,end:+at+11*60000}]));
  const now=scene();
  assert.equal(now.minutes,3);
  assert.ok(now.pressure>0.6);
  assert.match(now.lines[0],/indul/);
  assert.deepEqual(scene({turn:2}),{...now,lines:[]});
  assert.deepEqual(scene({turn:5,recent:[{speaker:'character',text:'Mindjárt indulnom kell.'}]}),{...now,lines:[]});
});

test('a held scene can still reflect an upcoming work shift without exposing the private schedule',()=>{
  const {scene,at}=fixture(undefined,{schedules:{entryAt:(id,day,slot,dow,month,next,hygiene)=>{
    assert.deepEqual([id,day,slot,dow,month,next.getHours(),hygiene],['A','2026-09-11','este',5,9,18,false]);
    return {location_id:'work',activity:'Titkos munkatárs neve'};
  }}});
  const result=scene();
  assert.equal(result.minutes,11);
  assert.match(result.lines[0],/dolgozol/);
  assert.doesNotMatch(result.lines[0],/Titkos|Iroda|work|11/);
  assert.equal(at.getHours(),17);
});

test('game day rolls at 06:00, calendar time rolls at midnight',()=>{
  for(const [time,day,slot,hour] of [['2026-09-30T23:51:00','2026-09-30','ejszaka',0],
    ['2026-10-01T05:51:00','2026-10-01','reggel',6]]){
    const {scene}=fixture(time,{schedules:{entryAt:(_id,d,s,_dow,m,next)=>{
      assert.deepEqual([d,s,m,next.getHours(),next.getDate()],[day,slot,Number(day.slice(5,7)),hour,1]);
      return {location_id:'elsewhere',activity:'Vizsgázik',timed:true};
    }}});
    assert.match(scene().lines[0],/tanulmányi/);
  }
});

test('an accepted slot with Palor overrides work and is not announced as a precise time',()=>{
  for(const loc of ['here','next','elsewhere']){
    const {scene}=fixture(undefined,{appointmentRules:{booking:(id,d,s)=>{
      assert.deepEqual([id,d,s],['A','2026-09-11','este']);
      return {location_id:loc};
    }},schedules:{entryAt:()=>assert.fail('confirmed booking takes priority')}});
    if(loc==='elsewhere'){
      const {lines,pressure,minutes}=scene();
      assert.equal(minutes,null,'a broad slot must not trigger an immediate departure');
      assert.match(lines[0],/Palorral/);
      assert.doesNotMatch(lines[0],/\d|perc/);
      assert.ok(pressure>0&&pressure<0.5);
    }else assert.deepEqual(scene(),quiet);
  }
});

test('no obligation is invented for hidden, flexible, local, disallowed or missing activities',()=>{
  for(const entry of [{privacy:'secret'},{privacy:'private'},{flexible:true},{location_id:'here'},
    {location_id:'next'},{location_id:'forbidden'},{location_id:'unknown'},{location_id:'elsewhere'}]){
    const {scene}=fixture(undefined,{schedules:{entryAt:()=>({location_id:'work',...entry}),
      locationAllowed:(_cid,id)=>id!=='forbidden'}});
    assert.deepEqual(scene(),quiet);
  }
  const {scene}=fixture('2026-09-11T16:55:00',{schedules:{entryAt:()=>assert.fail('too early for a reminder')}});
  assert.deepEqual(scene(),quiet);
});

test('a visit ending soon is local to the speaker and expires without a state write',()=>{
  const {scene,map,at}=fixture();
  const reason=Object.freeze({kind:'occasional_visit',ends_at:new Date(+at+7*60000).toISOString()});
  map.why.set('A',reason);
  assert.equal(scene().minutes,7);
  at.setMinutes(at.getMinutes()+8);
  assert.deepEqual(scene(),quiet);
  assert.equal(map.why.get('A'),reason);
});

test('participants are excluded, shared cues appear only once and no bystander is identified',()=>{
  const {scene,add}=fixture();
  add('here',{activity:'Azonosító adat'});
  const duo=scene();
  assert.equal(duo.company,true);
  assert.doesNotMatch(duo.lines[0],/Azonosító/);
  assert.deepEqual(scene({audience:['A','B','P']}),quiet);
  const group={audience:['A','C','P']};
  add('here');
  assert.deepEqual(scene({...group,turn:7,recent:[{speaker:'palor',text:'Csak halkan!'}]}).lines,[]);
  assert.deepEqual(scene({...group,audience:['C','A','P']}),{...duo,lines:[]});
});

test('private or uncertain presence and adjacent occupancy alone are not evidence',()=>{
  const {scene,add,map}=fixture(undefined,{exits:()=>assert.fail('no acoustic evidence')});
  for(const r of [{privacy:'secret'},{privacy:'private'},{kind:'appointment'},{kind:'place',role:'home'},
    {activity:'Alszik'},{kind:'last_seen'},{hygiene:true}]){
    add('here',r);
    assert.deepEqual(scene(),quiet);
  }
  add('next',{activity:'Nem kiabál'});
  assert.deepEqual(scene(),quiet);
  add('next',{activity:'Telefonál'});
  assert.deepEqual(scene(),quiet);
  add('next',{activity:'Hangosan beszél'});
  map.details.set('B',{personal:true});
  assert.deepEqual(scene(),quiet);
});

test('possible sounds require public audible activity and an actual door inside the same site',()=>{
  const activity='Kiabál, titkos szöveg';
  const {scene,add}=fixture();
  add('elsewhere',{activity});
  assert.deepEqual(scene(),quiet);
  add('next',{activity});
  const cue=scene();
  assert.match(cue.lines[0],/szűrődhet/);
  assert.doesNotMatch(cue.lines[0],/titkos|Konyha|Kiabál/);
  assert.equal(cue.company,false);
  const disconnected=fixture(undefined,{exits:()=>[]});
  disconnected.add('next',{activity});
  assert.deepEqual(disconnected.scene(),quiet);
});

test('one shared position snapshot respects the current activity over a broad routine and caps pressure',()=>{
  const {scene,add,map}=fixture(undefined,{positions:()=>assert.fail('the group already resolved its positions')});
  add('next',{activity:'Kiabál'});
  const opts={positionMap:map};
  map.details.set('B',{kind:'sleep',text:'Már alszik.'});
  assert.deepEqual(scene(opts),quiet);
  map.details.set('B',{kind:'tv',text:'Felhangosítja a tévét.'});
  assert.match(scene(opts).lines[0],/szűrődhet/);
  map.set('B','here');
  map.why.set('A',{kind:'schedule'});
  map.stopBounds.set('A',{until:17*60+51});
  const combined=scene(opts);
  assert.equal(combined.company,true);
  assert.equal(combined.pressure,1);
  assert.equal(combined.lines.length,1);
});

test('only an explicitly signalled phone cue is used, never a private message or a repeated signal',()=>{
  const {scene}=fixture(undefined,{one:()=>assert.fail('no private inbox access')});
  const signal={speaker:'palor',text:'Megrezzen a telefonom. Titkos szöveg.'};
  const cue=scene({recent:[signal]});
  assert.equal(cue.lines.length,1);
  assert.doesNotMatch(cue.lines[0],/Titkos/);
  for(const recent of [[{...signal,speaker:'narrator'}],[{...signal,text:'*Nem rezeg a telefonom.*'}],[signal,signal],
    [{...signal,text:'Rezeg a telefonod?'}],[signal,{speaker:'character',text:'Na?'}]]){
    assert.deepEqual(scene({recent}),quiet);
  }
});
