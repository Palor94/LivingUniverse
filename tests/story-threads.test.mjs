// Story threads T1 (NEXT_GEN 3.4, 2026-11-24): validation, owner/Play/world steps with D-T2 approval,
// D-T3 cap, D-T4 fading and revive, the `stage` condition leaf, export/restore.
// Synthetic male characters only; mock provider; no paid calls.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';

async function start(dataDir,root,clock){
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:createMockProvider(()=>({reply:'Szia!'})),worldClock:clock,clockBreakCap:false});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const call=async(route,body,method)=>{const r=await fetch('http://127.0.0.1:'+app.server.address().port+route,{method:method||(body?'POST':'GET'),headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  return {app,call};
}
const thread=(a,b,extra={})=>({title:'Az eltűnt pénz',premise:'Hiányzik a pénz a közös kasszából.',character_ids:[a,b],source:[{kind:'teszt',ref:'szintetikus'}],
  stages:[
    {key:'gyanu',title:'Gyanú',brief:'Aladár észreveszi, hogy hiányzik a pénz, és Bélára gyanakszik.',character_id:a,exits:[{id:'rakerdez',label:'Aladár rákérdez',to:'kiderul'}]},
    {key:'kiderul',title:'Kiderül',brief:'Béla bevallja, hogy ő vitte el.',character_id:b,serious:true,exits:[{id:'beismer',label:'Béla mindent elmond',to:'dontes'}]},
    {key:'dontes',title:'Döntés',brief:'Aladár Palortól vár tanácsot.',character_id:a,exits:[{id:'segit',label:'Palor kisegíti Bélát',palor:true,end:'Kibékülnek'},{id:'elarul',label:'Palor elmondja a főnöknek',palor:true,end:'Béla elveszti az állását'}]}],...extra});

test('story threads: validation, steps with owner approval, cap, fading, stage condition, restore',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-st-')),root=path.join(base,'media');await fs.mkdir(root,{recursive:true});
  let now=new Date('2026-11-10T09:00:00');
  let {app,call}=await start(path.join(base,'data'),root,()=>now);
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  const pal=(await call('/api/characters',{name:'Palor',gender:'férfi'})).data.id;
  const ids=[];for(const n of ['Teszt Aladár','Teszt Béla','Teszt Csaba','Teszt Dénes'])ids.push((await call('/api/characters',{name:n,gender:'férfi'})).data.id);
  const [a,b,c,d]=ids,st=app.worldEngine.internals.storyThreads;

  // Validation.
  const bad=async body=>(await call('/api/play/story-threads',body)).status;
  assert.equal(await bad(thread(pal,b)),400,'Palor is not a thread character');
  assert.equal(await bad({...thread(a,b),stages:[]}),400);
  assert.equal(await bad(thread(a,b,{stages:[{title:'x',brief:'y',character_id:c,exits:[{id:'x',label:'x',end:'vége'}]}]})),400,'stage owner outside the thread');
  assert.equal(await bad(thread(a,b,{stages:[{title:'x',brief:'y',character_id:a,exits:[{id:'x',label:'x',to:'sehol'}]}]})),400,'unknown target');
  assert.equal(await bad(thread(a,b,{stages:[{title:'x',brief:'y',character_id:a,exits:[{id:'x',label:'x',to:'1',end:'vége'}]}]})),400,'to and end');
  assert.equal(await bad(thread(a,b,{stages:[{title:'x',brief:'y',character_id:a,exits:[]}]})),400,'no exit');
  assert.equal(await bad(thread(a,b,{stages:[{title:'x',brief:'y',character_id:a,condition:{nope:1},exits:[{id:'x',label:'x',end:'v'}]}]})),400,'bad condition');

  // Draft → edit → activate.
  let T=(await call('/api/play/story-threads',thread(a,b))).data;
  assert.equal(T.status,'draft');assert.equal(T.stages.length,3);assert.equal(T.state.current_stage_id,T.stages[0].id);
  assert.equal(T.stages[0].exits[0].to,T.stages[1].id,'exit keys become stage ids');
  T=(await call('/api/play/story-threads/'+T.id,{...thread(a,b),title:'Az eltűnt pénz (javítva)'},'PUT')).data;assert.equal(T.title,'Az eltűnt pénz (javítva)');
  const [s1,s2,s3]=T.stages.map(s=>s.id);
  assert.equal((await call(`/api/play/story-threads/${T.id}/advance`,{exit_id:'rakerdez'})).status,409,'a draft does not move');
  T=(await call(`/api/play/story-threads/${T.id}/activate`,{})).data;assert.equal(T.status,'active');assert.equal(T.activated_day,'2026-11-10');
  assert.equal((await call('/api/play/story-threads/'+T.id,thread(a,b),'PUT')).status,409,'a running thread keeps its stages');

  // The `stage` leaf: a hidden event that opens two day parts after stage 2 is reached.
  const he=app.worldEngine.internals.hiddenEvents;
  const H=he.create({title:'Utóhang',brief:'Béla kerüli Aladárt.',condition:{stage:s2,slots_since_gte:2},character_ids:[b]},{status:'approved'});
  assert.equal(he.openFor(b,{day:'2026-11-10',weekday:2,slot:'reggel'},{open:false}),null);

  // A Play step out of an ordinary stage applies at once.
  st.advance(T.id,{exitId:'rakerdez',cause:'play',sourceId:'conv-1',day:'2026-11-10',slot:'reggel'});
  T=st.get(T.id);assert.equal(T.state.current_stage_id,s2);assert.equal(T.state.steps.at(-1).status,'applied');
  assert.equal(he.openFor(b,{day:'2026-11-10',weekday:2,slot:'delutan'},{open:false}),null,'one part later: not yet');
  assert.equal(he.openFor(b,{day:'2026-11-10',weekday:2,slot:'este'},{open:false})?.id,H.id,'two parts later: open');
  // Unknown exit; world cannot choose a Palor exit later on.
  assert.throws(()=>st.advance(T.id,{exitId:'nincs',cause:'play'}),/nincs ilyen kijárata/);

  // Leaving a serious stage from Play waits for the owner (D-T2).
  now=new Date('2026-11-10T10:00:00');
  T=st.advance(T.id,{exitId:'beismer',cause:'play',sourceId:'conv-2',day:'2026-11-10',slot:'reggel'});
  assert.equal(T.state.current_stage_id,s2);assert.equal(T.state.pending_step.status,'proposed');
  assert.throws(()=>st.advance(T.id,{exitId:'beismer',cause:'play'}),/jóváhagyásra vár/);
  const stepId=T.state.pending_step.id;
  T=(await call(`/api/play/story-threads/steps/${stepId}/accept`,{})).data;assert.equal(T.state.current_stage_id,s3);
  assert.equal((await call(`/api/play/story-threads/steps/${stepId}/accept`,{})).status,409);
  assert.throws(()=>st.advance(T.id,{exitId:'segit',cause:'world'}),/Palor dönthet/);

  // An ending from Play waits; refused → still at the decision stage; the owner can end it directly.
  T=st.advance(T.id,{exitId:'segit',cause:'play',day:'2026-11-11',slot:'este'});assert.equal(T.state.pending_step.ending,'Kibékülnek');
  T=(await call(`/api/play/story-threads/steps/${T.state.pending_step.id}/refuse`,{})).data;assert.equal(T.state.resolved,false);assert.equal(T.state.current_stage_id,s3);
  // Owner steps back one stage, then ends it.
  T=(await call(`/api/play/story-threads/${T.id}/move`,{stage_id:s2})).data;assert.equal(T.state.current_stage_id,s2);
  T=(await call(`/api/play/story-threads/${T.id}/advance`,{exit_id:'beismer'})).data;assert.equal(T.state.current_stage_id,s3,'owner steps never wait');
  T=(await call(`/api/play/story-threads/${T.id}/advance`,{exit_id:'elarul'})).data;assert.equal(T.state.resolved,true);assert.equal(T.state.ending,'Béla elveszti az állását');
  assert.equal((await call(`/api/play/story-threads/${T.id}/advance`,{exit_id:'segit'})).status,409);

  // D-T3: at most three running threads (a resolved one does not count).
  const mk=async()=>(await call('/api/play/story-threads',thread(c,d))).data.id;
  const r1=await mk(),r2=await mk(),r3=await mk(),r4=await mk();
  for(const id of [r1,r2,r3])assert.equal((await call(`/api/play/story-threads/${id}/activate`,{})).status,200);
  assert.equal((await call(`/api/play/story-threads/${r4}/activate`,{})).status,409);
  await call(`/api/play/story-threads/${r3}/archive`,{});
  assert.equal((await call(`/api/play/story-threads/${r4}/activate`,{})).status,200);

  // D-T4: 14 world days without a step → faded; Play cannot move it; it frees a place; the owner revives it.
  now=new Date('2026-11-24T09:00:00');
  let F=st.get(r1);assert.equal(F.state.faded,true);assert.equal(F.state.running,false);
  assert.throws(()=>st.advance(r1,{exitId:'rakerdez',cause:'play'}),/elhalványult/);
  assert.equal(st.get(r2).state.faded,true,'r2 and r4 also went quiet for 14 days');
  const r5=await mk(),r6=await mk(),r7=await mk();
  for(const id of [r5,r6,r7])assert.equal((await call(`/api/play/story-threads/${id}/activate`,{})).status,200,'faded threads free their place');
  assert.equal((await call(`/api/play/story-threads/${r1}/move`,{stage_id:F.stages[0].id})).status,409,'reviving would exceed the cap');
  await call(`/api/play/story-threads/${r5}/archive`,{});
  F=(await call(`/api/play/story-threads/${r1}/move`,{stage_id:F.stages[0].id})).data;assert.equal(F.state.faded,false);assert.equal(F.state.running,true);

  // Export → restore into an empty catalogue keeps threads, stages and steps.
  const backup=(await call('/api/export')).data;
  assert.equal(backup.story_threads.length,8);assert.ok(backup.story_thread_steps.length>=6);
  await app.close();
  ({app,call}=await start(path.join(base,'restored'),root,()=>now));
  assert.equal((await call('/api/restore',backup)).status,200);
  const back=(await call('/api/play/story-threads')).data.threads.find(x=>x.id===T.id);
  assert.equal(back.state.ending,'Béla elveszti az állását');assert.equal(back.stages.length,3);
  assert.deepEqual(back.state.steps.map(s=>s.status),T.state.steps.map(s=>s.status));
});

test('story threads: Play keeps the latest approved step',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-st2-')),root=path.join(base,'media');await fs.mkdir(root,{recursive:true});
  let now=new Date('2026-11-10T09:00:00');
  const {app,call}=await start(path.join(base,'data'),root,()=>now);
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  await call('/api/characters',{name:'Palor',gender:'férfi'});
  const a=(await call('/api/characters',{name:'Teszt Aladár',gender:'férfi'})).data.id,b=(await call('/api/characters',{name:'Teszt Béla',gender:'férfi'})).data.id;
  let T=(await call('/api/play/story-threads',thread(a,b))).data;await call(`/api/play/story-threads/${T.id}/activate`,{});
  now=new Date('2026-11-10T09:30:00');
  T=(await call(`/api/play/story-threads/${T.id}/advance`,{exit_id:'rakerdez'})).data;assert.equal(T.state.current_stage_id,T.stages[1].id);
  now=new Date('2026-11-10T10:00:00');
  assert.equal((await call('/api/play/story-threads/'+T.id)).data.state.current_stage_id,T.stages[1].id);
});

// T3: the carried stage enters only its owner's Play prompt (before a hidden event, D-T5); the
// save-point summary names a written exit; a serious stage's exit waits; nonsense is ignored.
test('story threads in Play: stage brief in the prompt, exit chosen at the save point',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-st3-')),root=path.join(base,'media'),dataDir=path.join(base,'data');await fs.mkdir(root,{recursive:true});
  const requests=[];let exits=[];const now=new Date('2026-11-10T09:00:00');
  const provider=createMockProvider(req=>{requests.push(req);
    if(req.system.includes('Egy beszélgetést foglalsz össze'))return {title:'x',summary:'x',character_memory:'x',level_delta:0,thread_exits:exits};
    return {reply:'Szia!'};});
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>now,clockBreakCap:false});
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const call=async(route,body)=>{const r=await fetch('http://127.0.0.1:'+app.server.address().port+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  const entry=value=>({value,interpretation:'',kind:'hypothesis',source:'teszt',visibility:'creator'});
  await call('/api/characters',{name:'Palor',gender:'férfi'});
  const mk=async name=>{const c=(await call('/api/characters',{name,gender:'férfi'})).data;app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+c.id,JSON.stringify({version:1,values:{goals:entry('Dolgozni.')},history:[],proposals:[]}));return c.id;};
  const a=await mk('Teszt Aladár'),b=await mk('Teszt Béla');
  const cafe=(await call('/api/locations',{name:'Kávézó',kind:'tag'})).data;
  for(const id of [a,b])await call('/api/world-engine/places',{character_id:id,location_id:cafe.id,role:'work'});
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[{id:'n-c',name:'Kávézó',parent_id:null,kind:'place',source_id:cafe.id,placed:true,archived:false,order:0}]}}]}));
  await call('/api/play/travel',{node_id:'n-c'});
  const st=app.worldEngine.internals.storyThreads,he=app.worldEngine.internals.hiddenEvents;
  // Stage 1 only in the morning; a hidden event for Aladár would also open now.
  const def=thread(a,b);def.stages[0].condition={slot_in:['reggel']};
  let T=(await call('/api/play/story-threads',def)).data;await call(`/api/play/story-threads/${T.id}/activate`,{});
  const [s1,s2,s3]=T.stages.map(s=>s.id);
  he.create({title:'Levél',brief:'Régi levelet talál a fiókban.',condition:{day_gte:'2026-11-01'},character_ids:[a]},{status:'approved'});
  assert.equal(st.stageFor(a,{day:'2026-11-10',weekday:1,slot:'este'}),null,'condition: not in the evening');
  assert.equal(st.stageFor(b,{day:'2026-11-10',weekday:1,slot:'reggel'}),null,'stage 1 is Aladár’s');

  // Béla: no brief. Aladár: the brief, and no hidden event beside it (D-T5).
  let tb=(await call('/api/play/talk',{character_id:b,text:'Szia!'})).data;assert.doesNotMatch(requests.at(-1).user,/BENNED FOLYÓ TÖRTÉNET/);
  await call(`/api/play/conversations/${tb.id}/end`,{});
  let ta=(await call('/api/play/talk',{character_id:a,text:'Szia!'})).data;
  assert.match(requests.at(-1).user,/BENNED FOLYÓ TÖRTÉNET[^\n]*\nAladár észreveszi, hogy hiányzik a pénz/);
  assert.doesNotMatch(requests.at(-1).user,/MOST TÖRTÉNIK VELED/);
  await call('/api/play/talk',{conversation_id:ta.id,text:'Mi a baj?'});assert.match(requests.at(-1).user,/BENNED FOLYÓ TÖRTÉNET/,'kept for the whole talk');
  // The summary sees the exits; an unknown exit changes nothing.
  exits=[{n:1,exit:'nincs-ilyen'},{n:7,exit:'rakerdez'}];
  await call(`/api/play/conversations/${ta.id}/end`,{});
  const sum=requests.findLast(r=>r.system.includes('Egy beszélgetést foglalsz össze'));
  assert.match(sum.system,/thread_exits/);assert.match(sum.user,/FOLYÓ TÖRTÉNETEK[\s\S]*rakerdez = Aladár rákérdez/);
  assert.equal(st.get(T.id).state.current_stage_id,s1);
  // A second talk carries it again; this time the exit happened → stage 2 (from Play, applied).
  exits=[{n:1,exit:'rakerdez'}];
  ta=(await call('/api/play/talk',{character_id:a,text:'Szia megint!'})).data;await call(`/api/play/conversations/${ta.id}/end`,{});
  T=st.get(T.id);assert.equal(T.state.current_stage_id,s2);
  const step=T.state.steps.at(-1);assert.deepEqual([step.cause,step.source_id,step.status],['play',ta.id,'applied']);
  // A summary of a talk without a carried stage cannot move it.
  ta=(await call('/api/play/talk',{character_id:a,text:'Hogy vagy?'})).data;assert.doesNotMatch(requests.at(-1).user,/BENNED FOLYÓ TÖRTÉNET/,'stage 2 is Béla’s');
  exits=[{n:1,exit:'beismer'}];await call(`/api/play/conversations/${ta.id}/end`,{});assert.equal(st.get(T.id).state.current_stage_id,s2);
  // Stage 2 is serious: Béla's talk names the exit, and it waits for the owner (D-T2).
  tb=(await call('/api/play/talk',{character_id:b,text:'Szia!'})).data;assert.match(requests.at(-1).user,/Béla bevallja/);
  await call(`/api/play/conversations/${tb.id}/end`,{});
  T=st.get(T.id);assert.equal(T.state.current_stage_id,s2);assert.equal(T.state.pending_step.to_stage_id,s3);
  // While a step waits, the stage is not carried into new talks.
  await call('/api/play/talk',{character_id:b,text:'Na?'});assert.doesNotMatch(requests.at(-1).user,/BENNED FOLYÓ TÖRTÉNET/);

  // T4 – Palor's journal (D-T6): only the applied step from his own talk, linked to its event.
  let j=(await call('/api/play/journal')).data;
  assert.equal(j.threads.length,1);let jt=j.threads[0];
  assert.equal(jt.title,'Az eltűnt pénz');assert.deepEqual(jt.people,['Teszt Aladár']);
  assert.deepEqual(jt.steps.map(s=>s.label),['Aladár rákérdez'],'the waiting serious step is not shown');
  const ev=j.events.find(e=>e.id===jt.steps[0].event_id);assert.ok(ev,'linked to the talk’s journal event');
  assert.doesNotMatch(JSON.stringify(jt),/Béla bevallja|beismer|Kiderül/,'no briefs, stage titles or unseen exits');
  // Accepted by the owner → seen (it came from Béla's talk with Palor); an owner-only step is not.
  st.decide(T.state.pending_step.id,true);
  j=(await call('/api/play/journal')).data;jt=j.threads[0];
  assert.deepEqual(jt.steps.map(s=>s.label),['Aladár rákérdez','Béla mindent elmond']);assert.deepEqual(jt.people.sort(),['Teszt Aladár','Teszt Béla']);
  st.advance(T.id,{exitId:'elarul',cause:'owner'});
  j=(await call('/api/play/journal')).data;assert.equal(j.threads[0].ending,null,'an ending Palor was not there for stays hidden');assert.equal(j.threads[0].steps.length,2);
  // A secret thread shows no title; a thread Palor never took part in is absent.
  const P=st.create({...thread(a,b),private:true});st.setStatus(P.id,'active');
  assert.equal((await call('/api/play/journal')).data.threads.length,1);
  exits=[{n:1,exit:'rakerdez'}];ta=(await call('/api/play/talk',{character_id:a,text:'Szia!'})).data;await call(`/api/play/conversations/${ta.id}/end`,{});
  j=(await call('/api/play/journal')).data;const secret=j.threads.find(x=>x.id===P.id);
  assert.equal(secret.title,null);assert.equal(secret.private,true);
  // A legacy inactive conversation must stay out of Palor’s journal.
  app.db.prepare('UPDATE play_conversations SET rewound_at=? WHERE id=?').run(new Date().toISOString(),ta.id);
  assert.equal((await call('/api/play/journal')).data.threads.some(x=>x.id===P.id),false);
});
