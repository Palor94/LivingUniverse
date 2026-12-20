import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {privateLifeCast,nextPrivateStep} from '../app/private-life.mjs';
import {deriveWish} from '../app/play/intentions.mjs';
import {addDays} from '../app/world-common.mjs';

const a={id:'a',name:'Aladár'},b={id:'b',name:'Béla'};
const day='2026-11-12',at=new Date(day+'T14:00:00');
const previous={id:'plan',phase:'accepted',day:'2026-11-11',from:a.id};
const step=extra=>nextPrivateStep({a,b,day,slot:'delutan',previous,shared:'shore',sharedFreePlace:'shore',known:true,
  decisions:[{actorId:'a',kind:'attend',targetId:'b',score:8},{actorId:'b',kind:'attend',targetId:'a',score:8}],...extra});

test('a fulfilled shore plan is a conversation at this time, never an intimate act or an all-slot reservation',()=>{
  const {payload:p}=step({roll:()=>{throw new Error('an already chosen pair must not be redrawn');}});
  assert.equal(p.private_life.phase,'date');
  assert.equal(p.location_id,null);
  assert.equal(p.observed_location_id,'shore');
  assert.equal(p.intimate,false);
  assert.equal(p.private,true);
  assert.match(p.memories[0].text,/délután/i);
  assert.equal(step({shared:null}),null);
  assert.equal(step({sharedFreePlace:'other'}),null);
  assert.equal(step({day:'2026-11-11'}),null);
  assert.equal(step({day:'2026-11-22'}),null);
  const invitation={...previous,phase:'invited'};
  const answer=step({previous:invitation,decisions:[{actorId:'a',targetId:'b',kind:'invite',score:8},{actorId:'b',kind:'continue'}]});
  assert.equal(answer.payload.private_life.phase,'later');
  assert.equal(answer.payload.private_life.from,b.id);
  assert.equal(answer.payload.observed_location_id,undefined);
  assert.equal(step({previous:null,known:false,decisions:[{actorId:'a',kind:'continue'},{actorId:'b',kind:'continue'}]}),null);
});

test('local eligibility never mutates the paid roster or enrols absent or unavailable guests',()=>{
  const autonomous=[a],meetable=[a,b];
  const positions=new Map([['a','shore'],['b','shore']]);
  const free={kind:'schedule',activity:'Úszás után üldögél.',privacy:'public'};
  positions.why=new Map([['a',free],['b',free]]);
  const cast=()=>privateLifeCast({meetable,autonomous,positions,at,isShore:loc=>loc==='shore'});
  assert.deepEqual(cast().map(c=>c.id),['a','b']);
  assert.deepEqual(autonomous,[a]);
  for(const disallowed of [{privacy:'secret'},{privacy:'private'},{hygiene:true},{work:true},{kind:'appointment'},{activity:'Alszik.'},{kind:'on_the_way'}]){
    positions.why.set('b',{...free,...disallowed});
    assert.deepEqual(cast().map(c=>c.id),['a']);
  }
  positions.why.set('b',free);
  positions.set('b','reeds');
  assert.deepEqual(cast().map(c=>c.id),['a']);
});

async function shoreWorld(t){
  const w=await livingWorld(t,{playRandom:()=>.99}),db=w.app.db,i=w.app.worldEngine.internals;
  const beach=await w.call('/api/locations',{name:'Teszt szabadstrand',kind:'tag'});
  const file=path.join(w.dataDir,'location-canvas.json'),tree=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=tree.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Tesztváros',parent_id:null,kind:'place',placed:true,archived:false,order:0},
    {...nodes[0],id:'n-shore',source_id:beach.id,name:beach.name});
  await fs.writeFile(file,JSON.stringify(tree));
  const set=(key,value)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(value));
  set('play:outdoor-venue:'+beach.id,{style:'shore'});
  const ids=[w.a.id,w.b.id];
  for(const id of ids){
    db.prepare('DELETE FROM world_places WHERE character_id=?').run(id);
    set('ghost:character:'+id,{version:1,values:{},history:[],proposals:[]});
    set('world:schedule:'+id,{entries:[],hours:{
      '4|h12':{location_id:beach.id,activity:'Úszás után a parton pihen.',privacy:'public',flexible:true},
      '4|h14':{location_id:w.cafe.id,activity:'Dolgozik.',privacy:'public'}
    }});
  }
  db.prepare("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES('prior','2026-11-11','meeting','applied','Terv','Terv',?,'rules','2026')").run(JSON.stringify({
    character_ids:ids,private:true,invitation_answer:{id:'invite',accepted:true}
  }));
  const dates=()=>db.prepare("SELECT id,payload_json FROM world_events WHERE json_extract(payload_json,'$.private_life.phase')='date'").all();
  await w.call('/api/play');
  return {...w,db,i,ids,beach,dates,set};
}

test('two concurrent clock reads resolve a prior plan once, privately, for two scheduled guests with no home',async t=>{
  const w=await shoreWorld(t),calls=w.requests.length;
  assert.equal(w.i.autonomous().some(c=>w.ids.includes(c.id)),false);
  w.setNow('2026-11-12T12:15:00');
  await Promise.all([w.call('/api/play'),w.call('/api/play')]);
  assert.equal(w.dates().length,1);
  const row=w.dates()[0],p=JSON.parse(row.payload_json);
  assert.equal(w.i.privateLife.metAtShore(w.a.id,w.b.id,day),row.id);
  assert.equal(w.i.privateLife.metAtShore(w.b.id,w.a.id,day),row.id);
  assert.equal(w.i.privateLife.metAtShore(w.a.id,w.c.id,day),null);
  assert.equal(w.i.privateLife.metAtShore(w.a.id,w.b.id,'2026-11-11'),null);
  assert.equal(p.observed_location_id,w.beach.id);
  assert.equal(p.private_life.previous,'prior');
  assert.equal(p.private_life.decisions.length,2);
  assert.deepEqual(w.db.prepare('SELECT character_id FROM character_memories WHERE reason=?').all('Világmotor esemény '+row.id).map(r=>r.character_id).sort(),[...w.ids].sort());
  for(const m of p.memories)assert.ok(!w.i.recallMemories(m.character_id,{excludePrivate:true,limit:100}).includes(m.text));
  assert.equal(w.i.autonomous().some(c=>w.ids.includes(c.id)),false);
  const place=await w.call('/api/play/place/n-shore?preview=1');
  assert.ok(!JSON.stringify(place).includes(p.memories[0].text));
  w.setNow('2026-11-12T14:15:00');
  const after=await w.call('/api/play/place/n-shore?preview=1');
  assert.equal(after.people.filter(c=>w.ids.includes(c.id)).length,0);
  w.set('play:event-positions:'+row.id,{character_locations:{[w.a.id]:w.beach.id,[w.b.id]:w.cafe.id}});
  assert.equal(w.i.privateLife.metAtShore(w.a.id,w.b.id,day),null);
  const corrected=await w.call('/api/play/place/n-shore?preview=1');
  assert.equal(corrected.people.filter(c=>w.ids.includes(c.id)).length,0);
  assert.equal(w.requests.length,calls);
});

test('mid-afternoon arrivals can meet during actual wait, but mere preview and subsequent waits cannot duplicate it',async t=>{
  const w=await shoreWorld(t);
  for(const id of w.ids)w.set('world:schedule:'+id,{hours:{
    '4|h12':{location_id:w.cafe.id,activity:'Dolgozik.',privacy:'public'},
    '4|h14':{location_id:w.beach.id,activity:'A parton pihen.',privacy:'public',flexible:true}
  }});
  w.setNow('2026-11-12T13:50:00');
  await w.call('/api/play');
  assert.equal(w.dates().length,0);
  w.setNow('2026-11-12T14:00:00');
  await w.call('/api/play/place/n-shore?preview=1');
  assert.equal(w.dates().length,0);
  await w.call('/api/play/wait',{until:'minutes',minutes:15});
  assert.equal(w.dates().length,1);
  await w.call('/api/play/wait',{until:'minutes',minutes:15});
  assert.equal(w.dates().length,1);
});

test('arrival reveals a greeting backed by an actual shore meeting, without exposing it or repeating the date',async t=>{
  const w=await shoreWorld(t),calls=w.requests.length;
  const [actor,other]=w.ids.map(id=>w.i.meetable().find(c=>c.id===id));
  // Keep the Thursday schedule while finding a reproducible wish for the generated IDs.
  let date=day;
  const again=person=>deriveWish({...person,day:date,slot:'delutan'})==='again';
  for(let n=0;!again(actor)||again(other);n++){
    if(n>1000)throw Error('Missing fixture wish');
    date=addDays(date,7);
  }
  w.db.prepare("UPDATE world_events SET world_day=? WHERE id='prior'").run(addDays(date,-1));
  w.db.prepare("DELETE FROM application_settings WHERE key IN ('world:clock','world:private-life-clock')").run();
  w.setNow(date+'T11:55:00');
  await w.call('/api/play');
  const wait=()=>w.call('/api/play/wait',{until:'minutes',minutes:15});
  await wait();
  assert.equal(w.dates().length,1);
  const [meeting]=w.dates();
  assert.equal(w.i.privateLife.metAtShore(actor.id,other.id,date),meeting.id);
  await w.call('/api/play/travel',{node_id:'n-shore'});
  const place=await w.call('/api/play/place/n-shore'),signal=place.initiative;
  assert.equal(signal?.kind,'signal_partner');
  assert.equal(signal.actor_id,actor.id);
  assert.deepEqual(signal.actions,[]);
  assert.match(signal.text,new RegExp(other.name));
  assert.equal(signal.evidence_json,undefined);
  const row=w.db.prepare('SELECT * FROM play_initiatives WHERE id=?').get(signal.id);
  assert.equal(row.target_id,other.id);
  assert.equal(row.state,'observed');
  assert.equal(JSON.parse(row.evidence_json).meeting,meeting.id);
  for(const m of JSON.parse(meeting.payload_json).memories)assert.ok(!JSON.stringify(place).includes(m.text));
  await wait();
  assert.equal((await w.call('/api/play/place/n-shore')).initiative.id,signal.id);
  await w.call('/api/play/travel',{node_id:'n-cafe'});
  await wait();
  assert.deepEqual(w.dates(),[meeting]);
  assert.equal(w.db.prepare('SELECT COUNT(*) n FROM character_memories WHERE reason=?').get('Világmotor esemény '+meeting.id).n,2);
  assert.equal(w.requests.length,calls);
});

test('a guest in a separate group cannot leave, and repeated scans respect the four-per-slot and one-per-day caps',async t=>{
  const w=await shoreWorld(t),people=[w.a,w.b];
  for(let n=0;n<8;n++){
    const c=await w.call('/api/characters',{name:'Tesztvendég '+n,gender:'férfi'});
    people.push(c);
    if(n%2===1)w.db.prepare("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES(?,'2026-11-11','meeting','applied','Terv','Terv',?,'rules','2026')")
      .run('pair-'+n,JSON.stringify({character_ids:people.slice(-2).map(p=>p.id),private:true,invitation_answer:{id:'invite-'+n,accepted:true}}));
  }
  const positions=new Map(people.map(c=>[c.id,w.beach.id]));
  positions.why=new Map(people.map(c=>[c.id,{kind:'schedule',activity:'Pihen.',privacy:'public',flexible:true}]));
  const cast=privateLifeCast({meetable:people,autonomous:[],positions,at,isShore:loc=>loc===w.beach.id});
  const advance=slot=>w.i.privateLife.advance({day,slot,cast,positions,palorId:w.palor.id});
  w.db.prepare("INSERT INTO play_conversations(id,character_id,location_id,channel,world_day,slot,status,created_at,mode,participants_json) VALUES('group',?,?,'in_person',?,'délután','open',?,'group',?)")
    .run(w.c.id,w.cafe.id,day,at.toISOString(),JSON.stringify([w.c.id,w.a.id]));
  assert.equal(advance('delutan'),4);
  assert.equal(w.i.privateLife.metAtShore(w.a.id,w.b.id,day),null);
  w.db.prepare("UPDATE play_conversations SET status='closed',closed_at=? WHERE id='group'").run(at.toISOString());
  assert.equal(advance('delutan'),0);
  assert.equal(advance('este'),1);
  assert.equal(advance('ejszaka'),0);
  const participants=w.dates().flatMap(row=>JSON.parse(row.payload_json).character_ids);
  assert.deepEqual(participants.sort(),people.map(c=>c.id).sort());
});

test('a guest stopped on the way is not also at the shore when a game-clock boundary is processed',async t=>{
  const w=await shoreWorld(t);
  w.set('play:state',{node_id:'n-cafe',street_meet:{node_id:'n-cafe',character_id:w.a.id,day,slot:'delutan'}});
  w.setNow(day+'T12:15:00');
  await w.call('/api/play');
  assert.equal(w.dates().length,0);
  w.set('play:state',{node_id:'n-cafe'});
  await w.call('/api/play/wait',{until:'minutes',minutes:15});
  assert.equal(w.dates().length,1);
});

test('a past two-hour cell is evaluated as of its game time, independently of the current cell',async t=>{
  const w=await shoreWorld(t);
  w.setNow('2026-11-12T19:00:00');
  const get=async date=>(await w.i.prepareOffscreenPositions({day,slot:'delutan',asOf:new Date(day+'T'+date+':00')}))(w.i.meetable());
  assert.equal((await get('12:15')).get(w.a.id),w.beach.id);
  assert.equal((await get('14:15')).get(w.a.id),w.cafe.id);
  assert.equal(await w.i.prepareOffscreenPositions({day,slot:'delutan',asOf:new Date(day+'T19:00:00')}),null);
  assert.equal(w.dates().length,0);
});

test('different actual locations never fulfill a plan, nor does the background engine duplicate a witnessed scene',async t=>{
  const w=await shoreWorld(t);
  w.set('world:schedule:'+w.b.id,{hours:{'4|h12':{location_id:w.cafe.id,activity:'Kávézik.',privacy:'public'}}});
  w.setNow('2026-11-12T12:05:00');
  await w.call('/api/play');
  assert.equal(w.dates().length,0);
  w.set('world:schedule:'+w.b.id,{hours:{'4|h12':{location_id:w.beach.id,activity:'Pihen.',privacy:'public'}}});
  const positions=(await w.i.prepareOffscreenPositions({day,slot:'delutan'}))(w.i.meetable());
  const cast=privateLifeCast({autonomous:[],meetable:w.i.meetable(),positions,at,isShore:loc=>loc===w.beach.id});
  assert.equal(cast.length,2);
  assert.equal(w.i.privateLife.advance({day,slot:'delutan',cast,positions,palorId:w.palor.id,avoidLocation:w.beach.id}),0);
});
