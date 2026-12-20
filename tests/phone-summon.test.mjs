// Phone summon (owner, 2026-11-23): Palor asks someone on the phone to come to a place; he is on
// the way for 10 game minutes, then stands there and remembers the call. Synthetic data only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';

const entry=value=>({value,interpretation:'',kind:'hypothesis',source:'teszt',visibility:'creator'});

test('phone summon: on the way for 10 minutes, then there, remembering the call',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-summon-')),root=path.join(base,'media'),dataDir=path.join(base,'data');
  await fs.mkdir(root,{recursive:true});
  const prompts=[];
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,
    worldProvider:createMockProvider(r=>{prompts.push(r.user||'');return {reply:'Rendben, indulok!'};}),worldClock:()=>new Date('2026-11-13T10:00:00'),playRandom:()=>0.99});
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  await new Promise(res=>app.server.listen(0,'127.0.0.1',res));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const x=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:x.status,data:await x.json()};};
  const palor=(await call('/api/characters',{name:'Palor',gender:'férfi'})).data;
  const teszt=(await call('/api/characters',{name:'Teszt Béla',gender:'férfi'})).data;
  const idegen=(await call('/api/characters',{name:'Teszt Kálmán',gender:'férfi'})).data;
  for(const c of [teszt,idegen])app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+c.id,JSON.stringify({version:1,values:{goals:entry('Cél.')},history:[],proposals:[]}));
  const loc=async name=>(await call('/api/locations',{name,kind:'tag'})).data;
  const shop=await loc('Műhely'),rest=await loc('Pihenőhely');
  for(const c of [teszt,idegen])await call('/api/world-engine/places',{character_id:c.id,location_id:shop.id,role:'work'});
  await call('/api/world-engine/levels',{source_id:teszt.id,target_id:palor.id,level:2});
  const n=(id,name,parent,src,order=0)=>({id,name,parent_id:parent,kind:'place',source_id:src,placed:true,archived:false,order});
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[
    n('t-x','Tesztváros',null,null,0),n('n-shop','Műhely','t-x',shop.id,0),n('n-rest','Pihenőhely','t-x',rest.id,1)]}}]}));
  const where=async id=>(await call('/api/play')).data.people.find(p=>p.id===id)?.location_id??null;
  await call('/api/play/travel',{node_id:'n-rest'});
  assert.equal(await where(teszt.id),shop.id);

  // A first phone message, then the summon in the same phone talk.
  const first=(await call('/api/play/talk',{character_id:teszt.id,channel:'phone',text:'Szia, mit csinálsz?'})).data;
  const s=await call('/api/play/summon',{conversation_id:first.id,node_id:'n-rest'});
  assert.equal(s.status,200,JSON.stringify(s.data));
  assert.equal(s.data.summon.status,'accepted');assert.equal(s.data.summon.minutes,10);
  assert.equal(s.data.id,first.id,'the summon continues the open phone talk');
  assert.match(s.data.lines.at(-2).text,/Gyere el ide: Pihenőhely/);
  assert.match(prompts.at(-1),/KÉRÉS: Palor most arra kér, hogy menj el ide.*Igent mondasz/s);

  // On the way: on no map, so not at work and not yet here.
  assert.equal(await where(teszt.id),null);
  assert.equal((await call('/api/play/talk',{character_id:teszt.id,channel:'in_person',opener:true})).status,409);

  // 15 minutes later he is here; in person he remembers the call.
  assert.equal((await call('/api/play/wait',{until:'minutes',minutes:15})).status,200);
  assert.equal(await where(teszt.id),rest.id);
  const met=await call('/api/play/talk',{character_id:teszt.id,channel:'in_person',opener:true});
  assert.equal(met.status,200,JSON.stringify(met.data));
  assert.match(prompts.at(-1),/EZÉRT JÖTTÉL IDE: Palor az imént telefonon idehívott/);
  assert.match(prompts.at(-1),/Palor: Gyere el ide: Pihenőhely/);
  const mem=app.db.prepare("SELECT text FROM character_memories WHERE character_id=? AND reason LIKE 'Telefonos idehívás %'").get(teszt.id);
  assert.match(mem.text,/Pihenőhely/);

  // Owner 2026-12-10: a man Palor does not know yet (level 0) can be called over too.
  const stranger=(await call('/api/play/summon',{character_id:idegen.id,node_id:'n-rest'})).data;
  assert.equal(stranger.summon.status,'accepted',JSON.stringify(stranger.summon));
  assert.match(prompts.at(-1),/Igent mondasz/);
  // A tense one (level -1) says no, and stays where he is.
  await call('/api/play/conversations/'+stranger.id+'/end',{});
  await call('/api/world-engine/levels',{source_id:idegen.id,target_id:palor.id,level:-1});
  const before=await where(idegen.id);
  const no=(await call('/api/play/summon',{character_id:idegen.id,node_id:'n-rest'})).data;
  assert.equal(no.summon.status,'declined');assert.equal(no.summon.reason,'not_close');
  assert.match(prompts.at(-1),/Most nem tudsz elmenni/);
  assert.equal(await where(idegen.id),before,'a refusal does not move him');
});
