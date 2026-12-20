import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {nextPrivateStep} from '../app/private-life.mjs';

const a={id:'a',name:'Ábel'},b={id:'b',name:'Béla'};
test('separate decisions, a private place and a later follow-up are required',()=>{
  const step=(phase,opts={})=>nextPrivateStep({a,b,day:'2026-12-06',slot:'este',known:true,
    previous:phase?{phase,day:'2026-12-05',from:a.id}:null,roll:()=>0,...opts})?.payload;
  assert.equal(step(null).private_life.phase,'invited');
  assert.equal(step('invited').private_life.from,b.id);
  assert.equal(step('accepted'),undefined);
  assert.equal(step('accepted',{home:'room',roll:key=>key.endsWith('interest|b')?.99:0}).intimate,false);
  const both=step('accepted',{home:'room'});
  assert.equal(both.intimate,true);assert.equal(both.private,true);assert.equal(both.private_life.count,1);
  assert.equal(step('intimate').private_life.phase,'again');
  assert.equal(step('later'),undefined);
  assert.equal(step(null,{known:false}),undefined);
  assert.equal(step(null,{known:false,shared:'park'}).private_life.phase,'interest');
});

test('local private life runs without model calls, respects commitments, isolates memories and follows rewind',async t=>{
  const w=await livingWorld(t),i=w.app.worldEngine.internals,db=w.app.db;
  const pair=[w.a,w.b],ids=pair.map(c=>c.id);
  const home=await w.call('/api/locations',{name:'Teszt otthon',kind:'tag'});
  await w.call('/api/world-engine/places',{character_id:w.a.id,location_id:home.id,role:'home'});
  db.prepare('DELETE FROM world_places WHERE character_id=?').run(w.b.id);
  i.setLevel(...ids,1,{reason:'teszt',actor:'teszt'});
  const positions=new Map([[w.a.id,home.id],[w.b.id,w.cafe.id]]);
  positions.why=new Map(ids.map(id=>[id,{kind:'appointment'}]));
  const advance=day=>i.privateLife.advance({day,slot:'este',cast:[...pair,w.palor],positions,palorId:w.palor.id});
  const calls=w.requests.length;
  assert.equal(advance('2026-01-01'),0);
  for(const id of ids)positions.why.set(id,{kind:'place',role:'home'});
  let event;
  for(let d=0;d<1500&&!event;d++){
    const day=new Date(Date.UTC(2026,0,d+1)).toISOString().slice(0,10);
    advance(day);assert.equal(advance(day),0);
    event=db.prepare("SELECT * FROM world_events WHERE model='private-life-v1' AND json_extract(payload_json,'$.intimate')=1").get();
  }
  assert.ok(event);assert.equal(w.requests.length,calls);
  const p=JSON.parse(event.payload_json);
  assert.deepEqual(p.character_ids.sort(),ids.sort());assert.equal(p.location_id,home.id);
  const memories=db.prepare('SELECT character_id FROM character_memories WHERE reason=?').all('Világmotor esemény '+event.id);
  assert.deepEqual(memories.map(m=>m.character_id).sort(),ids);
  for(const m of p.memories){
    assert.ok(!i.recallMemories(m.character_id,{excludePrivate:true,limit:100}).includes(m.text),'a group conversation cannot recall the private meeting');
  }
  const latest=()=>i.privateLife.overview(event.world_day)[0];
  assert.equal(latest().phase,'intimate');assert.ok(latest().timeline.length>=3);
  db.prepare('UPDATE world_events SET rewound_at=? WHERE id=?').run('undo',event.id);
  assert.equal(latest().phase,'accepted');
  assert.equal(advance(event.world_day),1);assert.equal(latest().phase,'intimate');
});

test('sleep crosses the evening and resolves a private date without a paid world round',async t=>{
  const w=await livingWorld(t),db=w.app.db,file=path.join(w.dataDir,'location-canvas.json');
  const tree=JSON.parse(await fs.readFile(file,'utf8')),nodes=tree.revisions[0].state.nodes;
  const ids=[w.a.id,w.b.id];
  for(const id of ids){
    const home=await w.call('/api/locations',{name:'Otthon '+id,kind:'tag'});
    db.prepare('DELETE FROM world_places WHERE character_id=?').run(id);
    await w.call('/api/world-engine/places',{character_id:id,location_id:home.id,role:'home'});
    nodes.push({...nodes[0],id:'home-'+id,source_id:home.id,name:home.name});
  }
  await fs.writeFile(file,JSON.stringify(tree));
  const day=(await w.call('/api/play')).clock.day;
  db.prepare("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES('prior','2020-01-01','meeting','applied','Terv','Terv',?,'rules','2020')").run(JSON.stringify({
    character_ids:ids,private:true,invitation_answer:{id:'invite',accepted:true}
  }));
  db.prepare("UPDATE world_events SET world_day=date(?,'-1 day') WHERE id='prior'").run(day);
  const before=w.requests.length;
  await w.call('/api/play/wait',{until:'morning'});
  const social=await w.call('/api/world-engine/social');
  const last=social.private_life.find(x=>x.ids.includes(w.a.id)&&x.ids.includes(w.b.id));
  assert.ok(['date','intimate'].includes(last?.phase),JSON.stringify(last));
  assert.equal(w.requests.length,before);
});
