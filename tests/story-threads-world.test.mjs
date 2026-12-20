// Story threads T5 (2026-11-24): the game master sees running stages of those acting this round
// (without Palor's exits) and may tie one written exit to an applied event. Synthetic world, mock GM.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {SLOTS} from '../app/world-common.mjs';

test('story threads in world rounds: GM block, one checked step per thread, serious events and Palor exits excluded',async t=>{
  const w=await livingWorld(t);const st=w.app.worldEngine.internals.storyThreads;
  await w.call('/api/world-engine/settings',{tempo:'lively'});await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.b.id,level:1});
  const T=st.create({title:'Az eltűnt pénz',premise:'Hiányzik a pénz.',character_ids:[w.a.id,w.b.id],stages:[
    {key:'gyanu',title:'Gyanú',brief:'Aladár gyanakszik Bélára.',character_id:w.a.id,exits:[{id:'rakerdez',label:'Aladár rákérdez',to:'kiderul'},{id:'palor',label:'Palor elmondja',palor:true,to:'kiderul'}]},
    {key:'kiderul',title:'Kiderül',brief:'Béla bevallja.',character_id:w.b.id,serious:true,exits:[{id:'beismer',label:'Béla mindent elmond',end:'Kibékülnek'}]}]});
  st.setStatus(T.id,'active');const [s1,s2]=st.get(T.id).stages.map(s=>s.id);
  const ev=(extra={})=>({kind:'meeting',title:'Kávé a kasszánál',summary:'Aladár rákérdez Bélánál a hiányzó pénzre.',character_ids:[w.a.id,w.b.id],memories:[],level_changes:[],...extra});
  const round=async(events,at='2026-11-12T10:10:00',day='2026-11-12',slot=SLOTS[0])=>{w.control.worldEvents=events;w.setNow(at);return w.app.worldEngine.simulateDay(day,slot);};

  // The GM sees the stage and only the exits Palor does not decide; an unknown exit and a
  // Palor exit do nothing.
  await round([ev({thread_step:{n:1,exit:'palor'}}),ev({title:'Másik',thread_step:{n:1,exit:'nincs'}})]);
  const gm=w.requests.findLast(r=>r.system.includes('játékmester'));
  assert.match(gm.user,/AKTÍV TÖRTÉNETSZÁLAK[\s\S]*1\. Az eltűnt pénz – Gyanú[\s\S]*rakerdez = Aladár rákérdez/);
  assert.doesNotMatch(gm.user,/Palor elmondja/);
  assert.equal(st.get(T.id).state.current_stage_id,s1);
  // A serious event cannot step the thread (it may still be refused).
  await round([ev({kind:'serious',title:'Nagy veszekedés',thread_step:{n:1,exit:'rakerdez'}})],'2026-11-12T14:10:00','2026-11-12',SLOTS[1]);
  assert.equal(st.get(T.id).state.current_stage_id,s1);
  // A participant must be the stage owner; two claims in one round give one step (titles differ:
  // the engine drops a repeat of yesterday's event).
  await round([ev({title:'Béla egyedül',character_ids:[w.b.id],thread_step:{n:1,exit:'rakerdez'}}),ev({title:'Kérdés a pénzről',thread_step:{n:1,exit:'rakerdez'}}),ev({title:'Még egyszer szóba kerül',summary:'Újra beszélnek róla.',thread_step:{n:1,exit:'rakerdez'}})],'2026-11-13T10:10:00','2026-11-13',SLOTS[0]);
  let x=st.get(T.id);assert.equal(x.state.current_stage_id,s2);
  const step=x.state.steps.at(-1);assert.equal(step.cause,'world');assert.equal(step.status,'applied');
  assert.equal(w.app.db.prepare('SELECT title FROM world_events WHERE id=?').get(step.source_id).title,'Kérdés a pénzről');
  // Stage 2 is serious: the world's step waits for the owner (D-T2), and Palor's journal does not show world steps.
  await round([ev({title:'Vallomás',summary:'Béla mindent elmond.',thread_step:{n:1,exit:'beismer'}})],'2026-11-13T14:10:00','2026-11-13',SLOTS[1]);
  x=st.get(T.id);assert.equal(x.state.pending_step.ending,'Kibékülnek');assert.equal(x.state.resolved,false);
  assert.equal((await w.call('/api/play/journal')).threads.length,0);
  // While a step waits, the thread is not offered to the GM.
  await round([],'2026-11-14T10:10:00','2026-11-14',SLOTS[0]);
  assert.doesNotMatch(w.requests.findLast(r=>r.system.includes('játékmester')).user,/AKTÍV TÖRTÉNETSZÁLAK/);
});

// T6: the owner's AI proposal – estimate first, explicit confirmation, sources checked, 'proposed' only.
test('story threads: AI proposal with estimate, confirmation and checked sources',async t=>{
  const w=await livingWorld(t);const st=w.app.worldEngine.internals.storyThreads;
  let answer=null;w.control.planner=()=>answer;
  const ids=[w.a.id,w.b.id];
  const draft=sources=>({title:'Az elveszett kulcs',premise:'Aladár keresi a kulcsát.',source:sources,stages:[
    {key:'a',title:'Keresés',brief:'Aladár keresi a kulcsát.',character_id:w.a.id,exits:[{id:'kerdez',label:'Bélát kérdezi',to:'b'}]},
    {key:'b',title:'Megkerül',brief:'Béla megtalálja.',character_id:w.b.id,exits:[{id:'vege',label:'Palor segít',palor:true,end:'Megvan a kulcs'}]}]});
  const post=(route,body)=>fetch('http://127.0.0.1:'+w.app.server.address().port+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(async r=>({status:r.status,data:await r.json()}));
  // Validation before any call.
  assert.equal((await post('/api/play/story-threads/propose/estimate',{character_ids:[w.a.id]})).status,400);
  assert.equal((await post('/api/play/story-threads/propose/estimate',{character_ids:[w.a.id,w.palor.id]})).status,400);
  const est=await post('/api/play/story-threads/propose/estimate',{character_ids:ids});assert.equal(est.status,200);assert.equal(typeof est.data.usd,'number');
  const calls=()=>w.requests.filter(r=>r.system.includes('Történetszálat javasolsz')).length;
  assert.equal((await post('/api/play/story-threads/propose',{character_ids:ids})).status,409,'needs confirmation');assert.equal(calls(),0);
  // Sources that name no participant or listed event are dropped; none left → refused, nothing saved.
  answer=draft([{kind:'profil',ref:'Valaki Más: célok'},{kind:'esemény',ref:'Kitalált esemény'}]);
  assert.equal((await post('/api/play/story-threads/propose',{character_ids:ids,confirm:true})).status,502);assert.equal(st.list().length,0);
  // A sourced draft is saved as 'proposed' by the AI planner; it does not run until activated.
  answer=draft([{kind:'profil',ref:'Teszt Aladár: célok',note:'dolgozni'},{kind:'profil',ref:'Kitalált: x'}]);
  const r=await post('/api/play/story-threads/propose',{character_ids:ids,confirm:true});assert.equal(r.status,200);
  assert.deepEqual([r.data.status,r.data.actor,r.data.state.running],['proposed','ai-planner',false]);
  assert.deepEqual(r.data.source.map(s=>s.ref),['Teszt Aladár: célok']);
  const req=w.requests.findLast(q=>q.system.includes('Történetszálat javasolsz'));assert.match(req.user,/## Teszt Aladár/);assert.doesNotMatch(req.user,/## Palor/);
  // An invalid structure (exit to an unknown stage) is refused.
  answer={...draft([{kind:'profil',ref:'Teszt Béla: célok'}]),stages:[{key:'a',title:'x',brief:'y',character_id:w.a.id,exits:[{id:'x',label:'x',to:'zz'}]}]};
  assert.equal((await post('/api/play/story-threads/propose',{character_ids:ids,confirm:true})).status,502);assert.equal(st.list().length,1);
});
