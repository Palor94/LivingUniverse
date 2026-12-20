import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';

// Palor starts at another site. Only a real trip to the man's scheduled
// location can trigger the gesture, not a map preview or a place refresh.
async function destination(t,{name,style,wish='close',activity,privacy='public',adults=false}){
  const w=await arrivalWorld(t,{wish,adults});
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  const location=await w.call('/api/locations',{name,kind:'tag'});
  nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Próbaváros',kind:'place',parent_id:null,placed:true,archived:false,order:0},
    {...nodes[0],id:'target',source_id:location.id,name,order:1});
  await writeFile(file,JSON.stringify(canvas));
  if(style)w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)')
    .run('play:outdoor-venue:'+location.id,JSON.stringify({style}));
  else await w.call('/api/world-engine/places',{character_id:w.a.id,location_id:location.id,role:'home'});
  const weekday=new Date(w.day+'T14:00:00').getDay();
  await w.call('/api/play/schedules/'+w.a.id,{grid:{[weekday+'|delutan']:{location_id:location.id,activity,privacy}}});
  const journey=node_id=>w.call('/api/play/travel',{node_id});
  const rows=()=>w.app.db.prepare('SELECT id,actor_id,location_id,kind,state FROM play_initiatives').all().map(row=>({...row}));
  const n=w.requests.length;
  assert.ok(!(await w.call('/api/play/place/target?preview=1')).initiative);
  assert.ok(!(await w.call('/api/play/place/target')).initiative);
  assert.deepEqual(rows(),[]);
  const arrival=await journey('target');
  assert.equal(arrival.trip.from_id,'n-cafe');
  assert.ok(arrival.trip.minutes>0);
  assert.equal(arrival.node.location_id,location.id);
  assert.ok(arrival.people.some(p=>p.id===w.a.id));
  assert.equal(w.requests.length,n);
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM play_lines').get().n,0);
  return {w,arrival,journey,location,rows};
}

test('a real shore arrival offers a seat, leaving silently expires it and re-entry cannot repeat it',async t=>{
  const {w,arrival,journey,location,rows}=await destination(t,{name:'Próbapart',style:'shore',activity:'Úszás után üldögél a parton.'});
  const gesture=arrival.initiative;
  assert.equal(gesture?.kind,'offer_seat');
  assert.deepEqual(rows(),[{id:gesture.id,actor_id:w.a.id,location_id:location.id,kind:'offer_seat',state:'offered'}]);
  assert.equal((await w.call('/api/play/place/target')).initiative.id,gesture.id);
  assert.ok(!(await journey('n-cafe')).initiative);
  assert.equal(rows()[0].state,'expired');
  assert.ok(!(await journey('target')).initiative);
  assert.equal(rows().length,1);
  const reply=await fetch('http://127.0.0.1:'+w.app.server.address().port+'/api/play/initiatives/'+gesture.id+'/respond',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'accept',expectedRevision:gesture.revision})});
  assert.equal(reply.status,409);
  assert.equal(w.requests.length,0);
});

test('a forest parking invitation proposes a walk without moving the pair on acceptance',async t=>{
  const {w,arrival,rows}=await destination(t,{name:'Erdei parkoló',style:'forest_parking',wish:'activity',activity:'Az ösvény mellett pihen.'});
  const gesture=arrival.initiative;
  assert.equal(gesture?.kind,'walk');
  const answer=await w.call('/api/play/initiatives/'+gesture.id+'/respond',{action:'accept',expectedRevision:gesture.revision});
  assert.equal(answer.state,'accepted');
  assert.equal(rows()[0].state,'accepted');
  assert.equal((await w.call('/api/play')).node_id,'target');
  assert.ok((await w.call('/api/play/place/target')).people.some(p=>p.id===w.a.id));
  assert.equal(w.requests.length,0);
});

for(const [name,style,activity,available] of [
  ['Próbapart','shore','Úszás után üldögél a parton.',true],
  ['Teszt Aladár lakása',null,'A kanapén ül és tévézik.',true],
  ['Teszt Aladár lakása',null,'A kanapén ül és tévézik.',false],
  ['Erdei parkoló','forest_parking','Az ösvény elején áll.',true],
  ['Erdei parkoló','forest_parking','Éppen indul a kocsijához.',false]
])test('the same desire respects the visible opportunity · '+name+' · '+activity+' · '+available,async t=>{
  const privacy=!available&&!style?'private':'public';
  const {arrival,w,rows}=await destination(t,{name,style,wish:'pleasure',activity,privacy,adults:true});
  assert.equal(arrival.initiative?.kind,available?'intimacy':undefined);
  assert.equal(rows().length,Number(available));
  assert.equal(w.requests.length,0);
});

for(const [privacy,activity,expected] of [
  ['public','A kanapén ül és tévézik.',true],
  ['private','A kanapén ül és tévézik.',false],
  ['public','Az ablaknál áll.',false]
])test('a home arrival requires visible seating · '+privacy+' · '+activity,async t=>{
  const {arrival,rows}=await destination(t,{name:'Teszt Aladár lakása',privacy,activity});
  assert.equal(arrival.initiative?.kind,expected?'offer_seat':undefined);
  assert.equal(rows().length,Number(expected));
});
