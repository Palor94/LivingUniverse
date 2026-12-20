import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {addDays,worldDayAt} from '../app/world-common.mjs';
import {passingPair} from '../app/private-life.mjs';
import {installIntentVisits,visitVenue} from '../app/play/intent-visits.mjs';
import {chooseAction,deriveWish} from '../app/play/intentions.mjs';
import {coordinateOutings,outingOption,recentStops,regularPlaces} from '../app/play/hangouts.mjs';

const date=(day,time='14:00')=>new Date(day+'T'+time+':00');
const day='2026-12-18',slot='delutan',minute=60_000;
const window={leaveAt:+date(day),arriveAt:+date(day,'14:15'),leaveBy:+date(day,'15:40'),endAt:+date(day,'16:00')};
const choice=venue=>({kind:'visit_'+venue,venue,need:'company',targetId:venue,prior:0});
const choose=candidates=>chooseAction({actorId:'a',wish:'company',day,slot,candidates});

test('a regular Friday stop requires separate recent days in the same part of the day',()=>{
  assert.equal(visitVenue('Teszt - Kocsma'),'pub');
  assert.equal(visitVenue('Pub – Öltöző'),null);
  const stop=(days,part=slot)=>({day:addDays(day,days),attendedAt:+date(addDays(day,days)),slot:part,destination:'p',venue:'pub'});
  const recent=recentStops([stop(-28),stop(-7),stop(-7),stop(-3,'este'),stop(1)],day,date(day));
  assert.equal(recent.length,3);
  assert.deepEqual(regularPlaces(recent),[]);
  const habits=regularPlaces([...recent,stop(-14)]);
  assert.deepEqual(habits,[{location_id:'p',venue:'pub',slot,weekday:5,visits:2,last_day:addDays(day,-7)}]);
  assert.equal(regularPlaces([...recent,stop(-13)])[0].weekday,null);
  const pick=choose([outingOption(choice('pub'),window,{},habits[0],day),outingOption(choice('park'),window,{},null,day)]);
  assert.equal(pick.venue,'pub');
});

test('a rainy stop, hunger, budget and a closing time can change a regular’s decision',()=>{
  const option=(venue,state,w=window)=>outingOption(choice(venue),w,state,null,day);
  const pick=state=>choose(['park','cafe'].map(v=>option(v,state)).filter(Boolean)).venue;
  assert.equal(pick({weather:{rain:true}}),'cafe');
  assert.equal(pick({weather:{rain:true},budget:10}),'park');
  assert.equal(pick({hunger:80}),'cafe');
  assert.equal(pick({stress:80}),'park');
  for(const disallowed of [{blocked:true},{affordable:false},{fatigue:95},{sleepDebt:99},{budget:5},{open:false}]){
    assert.equal(option('pub',disallowed),null);
  }
  const morning={arriveAt:+date(day,'09:30'),leaveBy:+date(day,'10:00')};
  assert.equal(option('pub',{},morning),null);
  assert.equal(option('pub',{open:true},morning).venue,'pub');
  assert.equal(option('cafe',{},{arriveAt:+date(day,'21:30'),leaveBy:+date(day,'22:05')}),null);
});

test('a joint decision requires two independent choices, at least 20 minutes together and one partner per person',()=>{
  const offer=(id,change={})=>{
    const candidates=[outingOption(choice('cafe'),{...window,...change},{},null,day)];
    return {id,candidates,best:choose(candidates),wish:'company'};
  };
  const joint=(options,priority=1)=>coordinateOutings(options,day,slot,()=>priority&&{priority});
  const pair=[offer('a'),offer('b',{arriveAt:window.leaveBy-20*minute})];
  assert.equal(joint(pair).get('a').partner,'b');
  assert.equal(joint(pair,0).size,0);
  assert.equal(joint([pair[0],offer('b',{arriveAt:window.leaveBy-19*minute})]).size,0);
  const crowd=[...pair,offer('c')],result=joint(crowd);
  assert.equal(result.size,2);
  assert.deepEqual(result,joint(crowd.reverse()));
  for(const [id,p] of result)assert.equal(result.get(p.partner).partner,id);
});

async function socialWorld(t){
  const w=await livingWorld(t),db=w.app.db,i=w.app.worldEngine.internals;
  const cast=i.meetable().filter(p=>[w.a.id,w.b.id].includes(p.id));
  const [a,b]=cast,life=i.privateLife;
  const one=(sql,...args)=>db.prepare(sql).get(...args);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  const read=key=>JSON.parse(one('SELECT value FROM application_settings WHERE key=?',key)?.value||'null');
  const visit=id=>read('play:intent-visit:'+id);
  const stops=id=>read('play:hangouts:'+id);
  const scene=(loc='origin')=>{
    const positions=new Map(cast.map(c=>[c.id,loc]));
    positions.why=new Map(cast.map(c=>[c.id,{kind:'schedule',location_id:loc,privacy:'public',flexible:true,activity:'Szabadidő.'}]));
    return positions;
  };
  const routes=new Map([[a.id,8],[b.id,16]]);
  const schedules={version:()=>1,locationAllowed:()=>true,detourContext:(id,at)=>({
    version:1,locations:['pub'],nextFixed:{at:date(worldDayAt(at),'16:00'),location_id:'work'},hygieneConflict:()=>false
  })};
  const visits=installIntentVisits({one,all,run,transaction:f=>f(),solo:{planned:()=>[]},placesOf:()=>[],schedules,
    venueAt:loc=>loc==='pub'?'pub':null,nextStop:()=>'work',socialContext:life.outingContext,
    createRoutes:()=>actor=>()=>routes.get(actor.id),visitContext:()=>({socialNeed:80}),
    palorId:()=>w.palor.id,meetStreets:life.meetStreets});
  const plan=(at,positions,busy=new Set())=>visits.plan({at,cast,positions,busy});
  const apply=(at,positions=scene(),busy=new Set())=>{
    visits.apply({at,positions,cast});
    life.describeMeetings({at,positions,busy});
    return positions;
  };
  let d=day;
  for(let n=0;n<200;n++,d=addDays(d,1)){
    if(cast.every(p=>['company','activity','close'].includes(deriveWish({...p,day:d,slot}))))break;
  }
  return {...w,a,b,cast,i,life,visits,visit,stops,one,all,run,scene,plan,apply,routes,d};
}

test('only actual public attendance on a clock step teaches a habit, preserving fixed schedules',async t=>{
  const w=await socialWorld(t),id=w.a.id;
  const at=date(day),pub=w.scene('pub');
  assert.deepEqual(w.visits.habits(id,at),[]);
  w.apply(at,pub);
  assert.equal(w.stops(id),null);
  w.plan(date(addDays(day,-14)),pub);
  w.plan(date(addDays(day,-14),'14:15'),pub);
  assert.equal(w.stops(id).length,1);
  pub.why.get(id).work=true;
  w.plan(date(addDays(day,-7)),pub);
  assert.equal(w.stops(id).length,1);
  pub.why.get(id).work=false;
  w.plan(at,pub);
  assert.equal(w.visits.habits(id,at)[0].weekday,5);
  assert.equal(w.stops(id).length,2);
  assert.equal(w.requests.length,0);
});

test('a coordinated public program is visible and remembered together only when both really arrive',async t=>{
  const w=await socialWorld(t),{a,b,d,life}=w;
  for(const [x,y] of [[a,b],[b,a]])w.i.setLevel(x.id,y.id,2,{reason:'Teszt',actor:'test'});
  // An authored evening visit yesterday must not suppress a new afternoon choice.
  w.plan(date(addDays(d,-1),'19:00'),w.scene('pub'));
  assert.equal(w.plan(date(d),w.scene()),2);
  const first=w.visit(a.id),second=w.visit(b.id);
  assert.equal(first.partner,b.id);
  assert.equal(second.partner,a.id);
  assert.equal(first.destination,second.destination);
  assert.notEqual(first.arriveAt,second.arriveAt);
  const wait=w.apply(new Date(first.arriveAt));
  assert.doesNotMatch(wait.why.get(a.id).activity,/beszélget/iu);
  assert.equal(wait.why.get(b.id).kind,'intent_transit');
  const at=new Date(second.arriveAt),missing=w.scene();
  assert.doesNotMatch(w.apply(at,w.scene(),new Set([b.id])).why.get(a.id).activity,/beszélget/iu);
  missing.why.get(b.id).work=true;
  assert.doesNotMatch(w.apply(at,missing).why.get(a.id).activity,/beszélget/iu);
  const positions=w.apply(at);
  assert.match(positions.why.get(a.id).activity,/beszélget/iu);
  assert.equal(w.stops(a.id).length,1);
  assert.equal(life.overview(d).length,0);
  w.plan(at,positions);
  const cast=w.cast.map(p=>({...p,localVenue:'pub',localLocation:'pub'}));
  const advance=()=>life.advance({day:d,slot,cast,positions,palorId:w.palor.id});
  assert.equal(advance(),1);
  assert.equal(advance(),0);
  const event=life.overview(d)[0];
  assert.equal(event.phase,'outing');
  assert.equal(event.timeline[0].memories.length,2);
  assert.match(event.summary,/pultnál/);
  for(const m of event.timeline[0].memories)
    assert.ok(!w.i.recallMemories(m.character_id,{excludePrivate:true,limit:100}).includes(m.text));
  assert.equal(w.stops(b.id).at(-1).attendedAt,+at);
  assert.doesNotMatch(w.apply(new Date(second.leaveBy)).why.get(a.id).activity,/beszélget/iu);
  assert.equal(w.requests.length,0);
});

test('a brief encounter on the same street can lead to a joint outing without moving either walker',async t=>{
  const w=await socialWorld(t),{a,b,d,life}=w;
  const at=date(d,'13:45'),positions=w.scene(null);
  for(const [x,y] of [[a,b],[b,a]])positions.why.set(x.id,{kind:'routine_travel',street_node_id:'segment',street_walk:{
    started_at:date(d,'13:40').toISOString(),ends_at:date(d,'13:50').toISOString(),direction:1,progress:.5,partner_id:y.id}});
  const walk=positions.why.get(b.id);
  walk.street_node_id='other';
  assert.equal(passingPair(positions,a.id,b.id,at),null);
  w.plan(at,positions);
  assert.equal(life.overview(d).length,0);
  walk.street_node_id='segment';
  w.plan(at,positions,new Set([b.id]));
  assert.equal(life.overview(d).length,0);
  w.plan(at,positions);
  w.plan(at,positions);
  assert.equal(positions.get(a.id),null);
  assert.equal(w.visit(b.id),null);
  const latest=life.overview(d)[0];
  assert.equal(latest.phase,'street');
  assert.equal(latest.timeline.length,1);
  assert.equal(latest.street_node_id,'segment');
  assert.equal(life.outingContext(d)(a.id,b.id).priority,3);
  assert.equal(w.plan(date(d),w.scene()),2);
  assert.equal(w.visit(a.id).partner,b.id);
  w.i.setLevel(b.id,a.id,-1,{reason:'Teszt',actor:'test'});
  assert.equal(life.outingContext(d)(a.id,b.id),null);
  assert.equal(w.requests.length,0);
});

test('ordinary passers-by must be near each other in one active section before a greeting becomes visible',async t=>{
  const w=await socialWorld(t),{a,b,d,life}=w;
  const at=date(d,'14:15'),positions=w.scene(null);
  for(const [x,y] of [[a,b],[b,a]]){
    w.i.setLevel(x.id,y.id,2,{reason:'Teszt',actor:'test'});
    positions.why.set(x.id,{kind:'routine_travel',street_node_id:'segment',street_walk:{
      started_at:date(d,'14:00').toISOString(),ends_at:date(d,'14:30').toISOString(),
      section_start:date(d,'14:12').toISOString(),section_end:date(d,'14:18').toISOString(),
      direction:x===a?1:-1,progress:.1,partner_id:null}});
  }
  w.plan(at,positions);
  assert.equal(life.overview(d).length,0);
  for(const reason of positions.why.values())reason.street_walk.progress=.5;
  assert.equal(passingPair(positions,a.id,b.id,date(d,'14:18')),null);
  life.meetStreets({day:d,slot,at,cast:w.cast,positions,busy:new Set(),palorId:w.palor.id,avoidStreet:'segment'});
  assert.equal(life.overview(d).length,0);
  w.plan(at,positions);
  life.describeMeetings({at,positions,busy:new Set()});
  assert.equal(life.overview(d)[0]?.phase,'street');
  for(const [x,y] of [[a,b],[b,a]]){
    assert.equal(positions.why.get(x.id).street_walk.partner_id,y.id);
    assert.match(positions.why.get(x.id).activity,/pár szót/);
  }
});

test('waiting in Play sends two acquaintances to their shared pub while Palor stays elsewhere',async t=>{
  const w=await livingWorld(t,{playRandom:()=>.99}),db=w.app.db,i=w.app.worldEngine.internals;
  const file=path.join(w.dataDir,'location-canvas.json'),tree=JSON.parse(await readFile(file,'utf8'));
  const nodes=tree.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Tesztváros',parent_id:null,kind:'place',placed:true,archived:false,order:0});
  const place=async(id,name)=>{
    const loc=await w.call('/api/locations',{kind:'tag',name});
    nodes.push({...nodes[0],id,name,source_id:loc.id});
    return loc.id;
  };
  const pub=await place('pub','Tesztváros - Kocsma');
  const set=(key,value)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(value));
  const ids=[w.a.id,w.b.id];
  for(const [index,id] of ids.entries()){
    const origin=await place('origin'+index,'Klub '+index);
    db.prepare('DELETE FROM world_places WHERE character_id=?').run(id);
    i.setLevel(id,ids[1-index],2,{actor:'test',reason:'Teszt'});
    set('ghost:character:'+id,{version:1,values:{},history:[],proposals:[]});
    const hours={};
    for(let d=0;d<7;d++){
      hours[d+'|h14']={location_id:origin,flexible:true,activity:'Szabadidő.'};
      hours[d+'|h16']={location_id:origin,activity:'Munkaidő.'};
      hours[d+'|h20']={location_id:pub,activity:'Iszik egy pohár szódát.'};
    }
    set('world:schedule:'+id,{hours});
  }
  await writeFile(file,JSON.stringify(tree));
  const actors=i.meetable().filter(p=>ids.includes(p.id));
  let d=day;
  for(let n=0;n<200;n++,d=addDays(d,1)){
    if(actors.every(p=>['company','activity','close'].includes(deriveWish({...p,day:d,slot}))))break;
  }
  const at=date(d);
  w.setNow(at);
  set('world:clock',{offset_ms:0,seen_ms:+at,last:null});
  const visit=id=>JSON.parse(db.prepare('SELECT value FROM application_settings WHERE key=?').get('play:intent-visit:'+id)?.value||'null');
  const calls=w.requests.length;
  await w.call('/api/play');
  assert.equal(visit(ids[0]),null);
  await w.call('/api/play/wait',{until:'minutes',minutes:15});
  assert.equal(visit(ids[0])?.partner,ids[1]);
  assert.equal(visit(ids[1])?.partner,ids[0]);
  assert.equal(visit(ids[0])?.destination,pub);
  assert.ok(ids.every(id=>!visit(id).attendedAt));
  await w.call('/api/play/wait',{until:'minutes',minutes:30});
  assert.ok(ids.every(id=>visit(id).attendedAt));
  const preview=await w.call('/api/play/place/pub?preview=1');
  for(const id of ids)assert.match(preview.people.find(c=>c.id===id).activity,/beszélget/iu);
  assert.equal(i.privateLife.overview(d)[0]?.phase,'outing');
  assert.equal(i.playerLocation(),w.cafe.id);
  assert.equal(w.requests.length,calls);
});
