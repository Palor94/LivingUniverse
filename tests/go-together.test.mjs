// Going together (owner, 2026-11-23): face to face, Palor suggests going somewhere; on yes the
// next trip to that place takes him along and the same talk goes on there. Synthetic data only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';

const entry=value=>({value,interpretation:'',kind:'hypothesis',source:'teszt',visibility:'creator'});

test('go together: he comes along and the talk continues at the new place',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-together-')),root=path.join(base,'media'),dataDir=path.join(base,'data');
  await fs.mkdir(root,{recursive:true});
  const prompts=[];
  let decline=false;
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,
    worldProvider:createMockProvider(r=>{
      prompts.push(r.user||'');
      if(decline)return {reply:'Most inkább itt maradok.',move_together:'declined'};
      return {reply:'Jó ötlet, menjünk!',move_together:'accepted'};
    }),worldClock:()=>new Date('2026-11-13T10:00:00'),playRandom:()=>0.99});
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  await new Promise(res=>app.server.listen(0,'127.0.0.1',res));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const x=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:x.status,data:await x.json()};};
  const palor=(await call('/api/characters',{name:'Palor',gender:'férfi'})).data;
  const teszt=(await call('/api/characters',{name:'Teszt Béla',gender:'férfi'})).data;
  const idegen=(await call('/api/characters',{name:'Teszt Kálmán',gender:'férfi'})).data;
  for(const c of [teszt,idegen])app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+c.id,JSON.stringify({version:1,values:{goals:entry('Cél.')},history:[],proposals:[]}));
  const loc=async name=>(await call('/api/locations',{name,kind:'tag'})).data;
  const shop=await loc('Műhely'),hide=await loc('Búvóhely');
  for(const c of [teszt,idegen])await call('/api/world-engine/places',{character_id:c.id,location_id:shop.id,role:'work'});
  await call('/api/world-engine/levels',{source_id:teszt.id,target_id:palor.id,level:2});
  const n=(id,name,parent,src,order=0)=>({id,name,parent_id:parent,kind:'place',source_id:src,placed:true,archived:false,order});
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[
    n('t-x','Tesztváros',null,null,0),n('n-shop','Műhely','t-x',shop.id,0),n('n-hide','Búvóhely','t-x',hide.id,1)]}}]}));
  const where=async id=>(await call('/api/play')).data.people.find(p=>p.id===id)?.location_id??null;
  await call('/api/play/travel',{node_id:'n-shop'});
  assert.equal(await where(teszt.id),shop.id);

  // Talking at the workshop, Palor suggests the hiding place; he says yes in his reply.
  const talk=(await call('/api/play/talk',{character_id:teszt.id,channel:'in_person',opener:true})).data;
  decline=true;
  const declined=await call('/api/play/go-together',{conversation_id:talk.id,node_id:'n-hide',text:'Most nem. Mit szólnál, ha majd átülnénk?'});
  decline=false;
  assert.equal(declined.data.together.status,'declined');
  assert.equal(declined.data.together.reason,'character_choice');
  assert.equal(await where(teszt.id),shop.id);
  const go=await call('/api/play/go-together',{conversation_id:talk.id,node_id:'n-hide'});
  assert.equal(go.status,200,JSON.stringify(go.data));
  assert.equal(go.data.together.status,'accepted');
  assert.match(go.data.lines.at(-2).text,/menjünk át ide: Búvóhely/);
  assert.match(prompts.at(-1),/KÉRÉS: Palor azt javasolja.*szabadon mondhatsz igent vagy nemet/s);

  // The trip there takes him along: no meeting on the way, he is there, the talk stays open there.
  const trip=(await call('/api/play/travel',{node_id:'n-hide'})).data;
  assert.equal(trip.trip.encounter,null);assert.equal(trip.trip.story,null);
  assert.ok(trip.people.some(p=>p.id===teszt.id),'he is at the new place with Palor');
  assert.equal(await where(teszt.id),hide.id);
  const conv=app.db.prepare('SELECT status,location_id,memo_json FROM play_conversations WHERE id=?').get(talk.id);
  assert.equal(conv.status,'open');assert.equal(conv.location_id,hide.id);
  // Full path, not a bare short name that could be any town's (Pákozdi vs M7 mosdó, 2026-11-24).
  assert.match(JSON.parse(conv.memo_json).scene,/ide: Tesztváros › Búvóhely [(]innen: Tesztváros › Műhely[)]/);
  assert.ok((await call('/api/play/conversations/'+talk.id)).data.moved_at,'the talk view says when they moved');
  const next=await call('/api/play/talk',{conversation_id:talk.id,text:'Na, itt nyugodtan beszélhetünk.'});
  assert.equal(next.status,200,JSON.stringify(next.data));
  assert.match(prompts.at(-1),/együtt jöttetek át ide/);
  assert.match(prompts.at(-1),/HOL ÉS MIKOR: itt: .*Búvóhely/);
  const picture=async line=> (await app.playMode.prompts({character_id:teszt.id,conversation_id:talk.id,location_id:hide.id,line_id:line.id})).scene;
  const then=await picture(go.data.lines.at(-1)),now=await picture(next.data.lines.at(-1));
  assert.equal(then.capture.location_id,shop.id);
  assert.match(then.capture.place,/Műhely/);
  assert.equal(then.capture.note,'');
  assert.ok(then.capture.day&&then.capture.slot);
  assert.equal(now.capture.location_id,hide.id);
  assert.match(now.capture.place,/Búvóhely/);
  // The clock persists accented Hungarian labels. Lighting accepts the slot ID.
  app.db.prepare("UPDATE play_line_frames SET state_json=json_set(state_json,'$.slot','délután','$.time','15:12') WHERE line_id=?").run(go.data.lines.at(-1).id);
  const afternoon=await picture(go.data.lines.at(-1));
  assert.equal(afternoon.capture.time,'15:12');
  assert.match(afternoon.prompt,/Time of day: daylight/);
  assert.match((await picture(go.data.lines.at(-2))).capture.note,/előtt/);
  app.db.prepare('DELETE FROM play_line_frames WHERE line_id=?').run(go.data.lines.at(-1).id);
  assert.match((await picture(go.data.lines.at(-1))).capture.note,/részben ismert/);
  assert.ok(app.db.prepare("SELECT 1 FROM character_memories WHERE character_id=? AND text LIKE '%együtt átmentünk ide: Tesztváros › Búvóhely%'").get(teszt.id));

  // A stranger says no: no offer kept, and a trip leaves him where he was.
  await call('/api/play/travel',{node_id:'n-shop'});
  // The first line of a talk may already be the suggestion (no conversation yet).
  const no=(await call("/api/play/go-together",{character_id:idegen.id,node_id:"n-hide",text:"Menjünk a Búvóhelyre!"})).data;const t2=no;assert.equal(no.lines.length,2);assert.equal(no.lines[0].text,"Menjünk a Búvóhelyre!");
  assert.equal(no.together.status,'declined');assert.equal(no.together.reason,'not_close');
  await call('/api/play/travel',{node_id:'n-hide'});
  assert.equal(await where(idegen.id),shop.id);

  // Phone talks and the place where they already are are refused.
  assert.equal((await call('/api/play/go-together',{conversation_id:t2.id,node_id:'n-shop'})).status,409);
});
