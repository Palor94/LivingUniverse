import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {FLOW_HEAD} from '../app/conversation-flow.mjs';

const entry=value=>({value,kind:'hypothesis',visibility:'public',source:'synthetic-test'});
const view=req=>JSON.parse(req.user.split(FLOW_HEAD)[1].split('\n')[0]);
const player=req=>req.user.match(/(?:^|\n\n)Palor: ([^\n]*)/)?.[1]||'';
function assertTrackingSchema(system){
  assert.match(system,/flow\/attempts\/thread_progress[^.]*kötelező tömb/,'tracking fields are required in the system instruction');
  const example=system.split('Csak JSON: ')[1]||'';
  for(const key of ['flow','attempts','thread_progress'])assert.match(example,new RegExp('"'+key+'"\\s*:\\s*\\[\\]'),key+' is present in the system response example');
}
async function fixture(t,generate){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lu-flow-http-')),root=path.join(dir,'media'),dataDir=path.join(dir,'runtime');await fs.mkdir(root);
  const requests=[];
  const provider=createMockProvider(req=>{
    requests.push(req);
    if(req.system.includes('ideiglenes mellékszereplőt'))return {name:'Teszt Vendel',description:'Negyvenéves férfi.',portrait:'A fictional adult man.'};
    if(!req.user.includes(FLOW_HEAD))return {title:'Teszt',summary:'Beszélgettek.',choices:[]};
    return generate(req,view(req));
  });
  let app,base;
  const start=async()=>{
    app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-24T10:00:00')});
    await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+app.server.address().port;
  };
  await start();t.after(async()=>{await app.close();await fs.rm(dir,{recursive:true,force:true});});
  const call=async(route,body)=>{const r=await fetch(base+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const v=await r.json();assert.ok(r.ok,JSON.stringify(v));return v;};
  const palor=await call('/api/characters',{name:'Palor',gender:'férfi'});
  const a=await call('/api/characters',{name:'Teszt Ádám',gender:'férfi'}),b=await call('/api/characters',{name:'Teszt Béla',gender:'férfi'});
  for(const c of [a,b])app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+c.id,JSON.stringify({version:1,values:{goals:entry('Segítséget kérni a kert rendbetételéhez.'),play_voice:entry(c.id===a.id?'Röviden, száraz humorral beszélsz.':'Nyugodtan, választékosan beszélsz.')},history:[],proposals:[]}));
  const loc=await call('/api/locations',{name:'Teszt kert',kind:'tag'});
  for(const c of [a,b])await call('/api/world-engine/places',{character_id:c.id,location_id:loc.id,role:'home'});
  const node={id:'n-garden',name:'Teszt kert',parent_id:null,kind:'place',source_id:loc.id,placed:true,archived:false,order:0};
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r',approved_head:'r',revisions:[{id:'r',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[node]}}]}));
  await call('/api/play/travel',{node_id:'n-garden'});
  return {a,b,palor,call,requests,get app(){return app;},state:id=>JSON.parse(app.db.prepare('SELECT memo_json FROM play_conversations WHERE id=?').get(id).memo_json).flow,restart:async()=>{await app.close();await start();}};
}

test('Play accepts a plain two-word reply and retires a speaker-specific cadence cue on the next turn',async t=>{
  const first=['Rendben, Palor. *Leülök.*','*Felnézek.* Palor, figyelj.','Úgy van, Palor. *Intek.*'];
  const f=await fixture(t,(_req,state)=>({reply:first[state.turn-1]||'Ritkán. Este.',beat:'talk'}));
  let conv=await f.call('/api/play/talk',{character_id:f.a.id,channel:'in_person',text:'Ráérsz?'});
  for(const text of ['Hogy telt a reggel?','Érdekel.','Mikor sétálsz?'])conv=await f.call('/api/play/talk',{conversation_id:conv.id,text});
  const req=f.requests.at(-1);
  assert.match(req.system,/Egy-két szó is lehet teljes válasz/);
  assert.match(req.user,/Az utolsó három sorhoz mozdulatleírás társult/);
  assert.match(req.user,/nevén szólítottad Palort/);
  assert.equal(conv.lines.at(-1).text,'Ritkán. Este.');
  await f.call('/api/play/talk',{conversation_id:conv.id,text:'Hová?'});
  assert.doesNotMatch(f.requests.at(-1).user,/Az utolsó három sorhoz/);
  assert.equal(f.requests.length,5);
});

test('when Palor listens, the group can answer each other in order through one normal turn',async t=>{
  const f=await fixture(t,(_req,state)=>{
    const [a,b]=state.actors;
    return {replies:state.turn===1?[{name:a.name,text:'A végét előre tudtam.'}]:
      [{name:b.name,text:'És ettől rossz a film?'},{name:a.name,text:'Nekem ettől.'}],beat:'talk'};
  });
  let conv=await f.call('/api/play/group-talk',{character_ids:[f.a.id,f.b.id],opener:true});
  conv=await f.call('/api/play/group-talk',{conversation_id:conv.id,text:'Csak hallgatom, mit mondtok egymásnak.'});
  const req=f.requests.at(-1);
  assert.match(req.user,/Ha Palor a társait hallgatja/);
  assert.ok(req.user.includes(f.a.name+': A végét előre tudtam.'));
  assert.deepEqual(conv.lines.slice(-2).map(l=>[l.speaker_id,l.text]),[[f.b.id,'És ettől rossz a film?'],[f.a.id,'Nekem ettől.']]);
  assert.equal(f.requests.length,2);
});

test('30 real talk-route turns: resolution survives summary boundaries, restart and undo; no extra model calls',async t=>{
  const f=await fixture(t,(req,state)=>{
    const a=state.actors[0],i=a.intents[0];
    if(state.turn===1)return {reply:'Kérlek, segíts a kertben.',flow:[{actor_id:a.id,intent_id:i.id,status:'offered',quote:'Kérlek, segíts a kertben.'}],beat:'talk',scene:'A kertben beszélgetnek.'};
    if(state.turn===2)return {reply:'Értem, akkor máskor.',flow:[{actor_id:a.id,intent_id:i.id,status:'addressed',quote:player(req)}],beat:'talk',scene:'A kertben beszélgetnek.'};
    return {reply:'A mai válaszom '+state.turn+'.',flow:[],beat:'talk',memo:'Más témáról beszélgetnek.',scene:'A kertben beszélgetnek.'};
  });
  let conv=await f.call('/api/play/talk',{character_id:f.a.id,channel:'phone',text:'Szia!'});
  const before=f.state(conv.id);
  conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Ma nem tudok segíteni, ezt most lezártuk.'});
  assert.equal(f.state(conv.id).people[0].intents[0].status,'addressed');
  conv=await f.call('/api/play/conversations/'+conv.id+'/turn',{action:'undo',expected_reply_id:conv.last_turn.reply_id,request_key:'flow_undo_resolution'});
  assert.deepEqual(f.state(conv.id),before,'undo restores the complete saliency/lifecycle snapshot');
  conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Ma nem tudok segíteni, ezt most lezártuk.'});
  for(let n=3;n<=30;n++)conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Másik beszélgetési kör '+n+'.'});
  assert.equal(f.requests.length,31,'one main request per accepted or undone turn, no hidden calls');
  const late=f.requests.at(-1),state=f.state(conv.id);
  assertTrackingSchema(late.system);
  assert.doesNotMatch(late.user.split('A BESZÉLGETÉS EDDIG:\n')[1].split('\n\n')[0],/Ma nem tudok segíteni/,'raw resolution left the recent transcript');
  assert.match(late.user,/Ma nem tudok segíteni/,'separate ledger retains the exact resolution');
  assert.doesNotMatch(late.user,/A SAJÁT CÉLOD EBBEN A BESZÉLGETÉSBEN/,'spent agenda is not reinstated');
  assert.match(late.user,/Röviden, száraz humorral/,'voice survives');
  assert.equal(state.people[0].intents[0].status,'addressed');
  await f.restart();assert.deepEqual(f.state(conv.id),state,'normal restart retains flow');
  conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Folytassuk másról.'});
  assert.equal(f.state(conv.id).turn,31);
  assert.match(f.app.db.prepare('SELECT value FROM application_settings WHERE key=?').get('ghost:character:'+f.a.id).value,/Segítséget kérni/,'profile motive was never changed');
});

test('a guest can lose a stack of questions without losing his turn or replacing the main voice',async t=>{
  let remove=false;
  const f=await fixture(t,(req,state)=>{
    const guest=state.actors.find(a=>a.id.startsWith('guest:'));
    if(!guest)return {reply:'Bent vagyok.'};
    const rewrite=req.user.includes('JAVÍTÁS:');
    return {reply:'Megvan a kulcs.',guests:rewrite&&remove?[]:[{name:guest.name,text:rewrite?'Maradsz?':'Maradsz? Mikor indulsz?'}]};
  });
  let c=await f.call('/api/play/talk',{character_id:f.a.id,channel:'in_person',text:'Szia!'});
  await f.call('/api/play/guests',{conversation_id:c.id,hint:'felnőtt férfi',portrait:false});
  await f.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
  for(remove of [false,true]){
    const before=f.requests.length;
    c=await f.call('/api/play/talk',{conversation_id:c.id,text:'Itt vagyok.'});
    assert.equal(f.requests.length-before,2);
    assert.match(f.requests.at(-1).user,/Teszt Vendel – Több kérdés/u);
    assert.deepEqual(c.lines.slice(-2).map(l=>l.text),['Megvan a kulcs.',remove?'Maradsz? Mikor indulsz?':'Maradsz?']);
  }
});

for(const wrongLeader of [false,true])test('group style review keeps the selected leader and separate histories, changed leader='+wrongLeader,async t=>{
  let turn=0;
  const f=await fixture(t,(req,state)=>{
    const rewrite=req.user.includes('JAVÍTÁS:');
    const replies=state.actors.map(({name})=>{
      const a=name==='Teszt Ádám';
      const text=turn===0?(a?'Indulhatunk, tesó?':'Merre menjünk?'):
        turn===1?(a?'Hozom a táskát, tesó.':'Jó lesz a rövidebb út.'):
        a?(rewrite?'Mehetünk.':'Mehetünk, tesó.'):'Na, tesó, merre?';
      return {name,text};
    }).sort((a,b)=>a.name.localeCompare(b.name,'hu'));
    return {replies:wrongLeader&&rewrite?replies.reverse():replies};
  });
  await f.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
  let c=await f.call('/api/play/group-talk',{character_ids:[f.a.id,f.b.id],opener:true});
  assert.equal(f.requests.length,1,'each speaker can ask one question');
  turn=1;
  c=await f.call('/api/play/group-talk',{conversation_id:c.id,text:'Sétáljunk.'});
  turn=2;
  const n=f.requests.length;
  c=await f.call('/api/play/group-talk',{conversation_id:c.id,initiative:'lead',leader_id:f.a.id});
  assert.equal(f.requests.length,n+2);
  const note=f.requests.at(-1).user.split('JAVÍTÁS:').at(-1).split('ELŐZŐ VÁLTOZAT')[0];
  assert.match(note,/Teszt Ádám – Visszatérő megszólítás/u);
  assert.doesNotMatch(note,/Teszt Béla – Visszatérő/u);
  assert.equal(c.lines.at(-2).text,wrongLeader?'Mehetünk, tesó.':'Mehetünk.');
});

test('guest scene: one semantic rewrite, only the accepted draft commits, guest keeps independent evidence',async t=>{
  const f=await fixture(t,(req,state)=>{
    const a=state.actors[0],id=a.intents[0].id,g=state.actors.find(a=>a.id.startsWith('guest:'));
    if(state.turn===1)return {reply:'Kérlek, segíts a kertben.',flow:[{actor_id:a.id,intent_id:id,status:'offered',quote:'Kérlek, segíts a kertben.'}],beat:'talk'};
    if(!req.user.includes('JAVÍTÁS:'))return {reply:'Most igazán rám férne a közreműködésed a kert rendezésében.',flow:[{actor_id:a.id,intent_id:id,status:'offered',quote:'Most igazán rám férne a közreműködésed a kert rendezésében.'}],beat:'talk'};
    return {reply:'Értem, akkor máskor.',guests:[{name:g.name,text:'Megmutatnád nekem a könyvedet?'}],flow:[{actor_id:a.id,intent_id:id,status:'addressed',quote:player(req)},{actor_id:g.id,intent_id:'new',status:'offered',quote:'Megmutatnád nekem a könyvedet?'}],beat:'talk'};
  });
  let conv=await f.call('/api/play/talk',{character_id:f.a.id,channel:'in_person',text:'Szia!'});
  conv=await f.call('/api/play/guests',{conversation_id:conv.id,hint:'felnőtt férfi',portrait:false});
  await f.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
  const before=f.requests.length;
  conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Most mást csináljunk.'});
  assert.equal(f.requests.length-before,2,'one main call and exactly one semantic rewrite');
  assert.match(f.requests.at(-1).user,/ELŐZŐ VÁLTOZAT \(nem új esemény\)/);
  const state=f.state(conv.id);
  assert.equal(state.turn,2,'discarded draft never advances the reducer');
  assert.equal(state.people[0].intents[0].status,'addressed');
  assert.equal(state.people[1].intents[0].evidence.speaker,state.people[1].id);
  assert.ok(state.people[1].intents[0].evidence.line_id);
  assert.ok(!conv.lines.some(l=>l.text.startsWith('Most igazán rám férne')));
});

test('true group: independent ledgers survive 26 rounds, and a player boundary retires agenda cues',async t=>{
  const f=await fixture(t,(req,state)=>{
    const replies=state.actors.map((a,i)=>({name:a.name,text:'Saját válasz '+i+' a(z) '+state.turn+'. körben.'}));
    return {replies,flow:state.turn===1?state.actors.map((a,i)=>({actor_id:a.id,intent_id:a.intents[0].id,status:'offered',quote:replies[i].text})):[],beat:'talk',choices:[]};
  });
  let conv=await f.call('/api/play/group-talk',{character_ids:[f.a.id,f.b.id],opener:true});
  for(let n=2;n<=26;n++)conv=await f.call('/api/play/group-talk',{conversation_id:conv.id,text:n===2?'Hagyjuk ezt a témát.':'Új kör '+n});
  const state=f.state(conv.id);assert.equal(state.turn,26);assert.equal(state.people.length,2);assert.equal(state.boundary,true);
  assert.equal(f.requests.length,26,'group mock uses no extra calls');
  for(const p of state.people){assert.equal(p.intents[0].status,'offered');assert.equal(p.intents[0].evidence.speaker,p.id);}
  assert.doesNotMatch(f.requests.at(-1).user,/A SAJÁT CÉLJA MOST/);
  assert.match(f.requests.at(-1).user,/KI SZÓLAL MEG:/,'existing group turn policy stays');
  assertTrackingSchema(f.requests.at(-1).system);
});

test('true group semantic guard shares one rewrite budget and keeps independent speaker state',async t=>{
  const f=await fixture(t,(req,state)=>{
    const rewrite=req.user.includes('JAVÍTÁS:');
    const replies=state.actors.map((a,i)=>({name:a.name,text:state.turn===1?'Kérek egy saját választ '+i+'.':rewrite?'Értem a mostani válaszodat '+i+'.':'Más szavakkal ismét ugyanazt kérem '+i+'.'}));
    const flow=state.actors.map((a,i)=>({actor_id:a.id,intent_id:a.intents[0].id,status:rewrite?'addressed':'offered',quote:rewrite?player(req):replies[i].text}));
    return {replies,flow,beat:'talk'};
  });
  let conv=await f.call('/api/play/group-talk',{character_ids:[f.a.id,f.b.id],opener:true});
  await f.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
  const before=f.requests.length;
  conv=await f.call('/api/play/group-talk',{conversation_id:conv.id,text:'Ezt mindkettőtöknek megválaszoltam.'});
  assert.equal(f.requests.length-before,2,'one rewrite for the whole group, not one per man');
  assert.equal(f.state(conv.id).turn,2);
  assert.ok(f.state(conv.id).people.every(p=>p.intents[0].status==='addressed'));
  assert.ok(conv.lines.filter(l=>l.speaker!=='palor').slice(-2).every(l=>l.text.startsWith('Értem')));
});

test('HTTP semantic review catches relabelled requests, uses one review and rejects metadata-only repairs',async t=>{
  const cases=[
    {name:'new label, valid semantic repair',metadata:'new',repair:'valid',accepted:true},
    {name:'bogus ID, valid semantic repair',metadata:'invented-id',repair:'valid',accepted:true},
    {name:'metadata removed but demand retained',metadata:'new',repair:'gesture',accepted:false},
    {name:'fresh text without required comparison',metadata:'new',repair:'missing',accepted:false},
    {name:'comparison quotes a different earlier reply',metadata:'invented-id',repair:'wrong-quote',accepted:false}
  ];
  for(const item of cases)await t.test(item.name,async st=>{
    const demand='Jól jönne a közreműködésed a kert rendbetételében.';
    const fresh='Értem. *Leülök a padra, és fellapozom a könyvet.*';
    const f=await fixture(st,(req,state)=>{
      const actor=state.actors[0],id=actor.intents[0].id;
      if(state.turn===1)return {reply:'Kérlek, segíts a kertben.',flow:[{actor_id:actor.id,intent_id:id,status:'offered',quote:'Kérlek, segíts a kertben.'}],beat:'talk'};
      if(!req.user.includes('SZÁNDÉKELLENŐRZÉS:'))return {reply:demand,flow:[{actor_id:actor.id,intent_id:item.metadata,status:'offered',quote:demand}],beat:'talk'};
      const checks=JSON.parse(req.user.split('Ellenőrzendők: ')[1].split('\nELŐZŐ VÁLTOZAT')[0]);
      const check=checks.find(c=>c.actor_id===actor.id),span=check.spans?.find(s=>s.text.includes('közreműködésed'));
      assert.ok(check.prior_ids.includes(id),'review sees only actual prior request IDs');
      assert.ok(span,'server supplies the full request span being compared');
      const result={reply:item.repair==='gesture'?demand+' *Bólintok.*':fresh,flow:[],beat:'talk'};
      if(item.repair!=='missing')result.intent_review=[{actor_id:actor.id,verdict:'repeated',intent_id:id,span_id:span.id,reason:'Ugyanazt a kerti segítséget kérte már korábban.',quote:item.repair==='wrong-quote'?'Kérlek, segíts a kertben.':span.text}];
      return result;
    });
    let conv=await f.call('/api/play/talk',{character_id:f.a.id,channel:'phone',text:'Szia!'});
    await f.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
    const before=f.requests.length;
    conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Beszéljünk most a könyvemről.'});
    assert.equal(f.requests.length-before,2,'exactly one main and one reviewer call; no third repair');
    assert.equal(f.requests.slice(before).filter(r=>r.user.includes('SZÁNDÉKELLENŐRZÉS:')).length,1);
    assert.equal(conv.lines.at(-1).text,item.accepted?fresh:demand,'only a validated semantic repair replaces the first reply');
    assert.equal(f.state(conv.id).turn,2,'review drafts never commit an extra turn');
    assert.ok(!conv.lines.some(l=>l.text===demand+' *Bólintok.*'),'metadata-only or gesture-only repair is never committed');
    assert.equal(f.state(conv.id).people[0].intents.find(i=>i.id===view(f.requests[0]).actors[0].intents[0].id).status,'offered','review does not reopen or silently close the original request');
  });
});

test('HTTP authored brief is satisfied locally, disappears next turn, and undo restores it without advancing the story',async t=>{
  let stageId;
  const brief='Ádám rákérdez a hiányzó könyvre.';
  const f=await fixture(t,(req,state)=>{
    const actor=state.actors[0];
    if(state.turn===1)return {reply:'Hol van a hiányzó könyvem?',flow:[],beat:'talk',thread_progress:[{stage_id:stageId,exit_id:'asked',actor_id:actor.id,speaker_id:actor.id,quote:'Hol van a hiányzó könyvem?'}]};
    return {reply:'Most a könyvespolcot nézem.',flow:[],beat:'talk',thread_progress:[]};
  });
  let thread=await f.call('/api/play/story-threads',{title:'A keresett könyv',character_ids:[f.a.id,f.b.id],stages:[
    {key:'first',title:'Kérdés',brief,character_id:f.a.id,exits:[{id:'asked',label:'Ádám rákérdez a könyvre',to:'second'}]},
    {key:'second',title:'Béla válasza',brief:'Béla megmutatja, hol van a könyv.',character_id:f.b.id,serious:true,exits:[{id:'shown',label:'Béla megmutatja a könyvet',end:'Megtalálták a könyvet'}]}
  ]});
  thread=await f.call('/api/play/story-threads/'+thread.id+'/activate',{});stageId=thread.stages[0].id;
  const memo=id=>JSON.parse(f.app.db.prepare('SELECT memo_json FROM play_conversations WHERE id=?').get(id).memo_json||'{}')||{};
  let conv=await f.call('/api/play/talk',{character_id:f.a.id,channel:'phone',text:'A könyved felől érdeklődöm.'});
  const firstReply=conv.last_turn.reply_id;
  assert.ok(f.requests.at(-1).user.includes(brief));
  assert.match(f.requests.at(-1).user,/TÖRTÉNETFOKOZAT A JELENETBEN/);
  assert.equal(memo(conv.id).story_progress.completed.length,1);
  assert.equal(memo(conv.id).story_progress.completed[0].stage_id,stageId);
  assert.equal(memo(conv.id).story_progress.completed[0].evidence.line_id,firstReply);
  assert.equal((await f.call('/api/play/story-threads/'+thread.id)).state.current_stage_id,stageId,'local brief satisfaction never advances the permanent authored stage');
  assert.equal(f.app.db.prepare('SELECT COUNT(*) n FROM story_thread_steps').get().n,0);
  conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Rendben, a könyvespolcról beszéljünk.'});
  assert.ok(!f.requests.at(-1).user.includes(brief),'the completed brief is not re-rendered on the next actual talk route');
  assert.doesNotMatch(f.requests.at(-1).user,/TÖRTÉNETFOKOZAT A JELENETBEN|thread_progress/,'completed local protocol is not requested again');
  conv=await f.call('/api/play/conversations/'+conv.id+'/turn',{action:'undo',expected_reply_id:conv.last_turn.reply_id,request_key:'undo_after_story_progress'});
  assert.equal(memo(conv.id).story_progress.completed.length,1,'undoing only the later turn keeps earlier progress');
  conv=await f.call('/api/play/conversations/'+conv.id+'/turn',{action:'undo',expected_reply_id:conv.last_turn.reply_id,request_key:'undo_story_progress_itself'});
  assert.equal((memo(conv.id).story_progress?.completed||[]).length,0,'undoing its source turn removes local satisfaction');
  conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Kezdjük újra a könyv témáját.'});
  assert.ok(f.requests.at(-1).user.includes(brief),'the brief is eligible again after undo');
  assert.match(f.requests.at(-1).user,/TÖRTÉNETFOKOZAT A JELENETBEN/);
  assert.equal(memo(conv.id).story_progress.completed.length,1);
  thread=await f.call('/api/play/story-threads/'+thread.id+'/advance',{exit_id:'asked'});
  assert.equal(thread.state.current_stage_id,thread.stages[1].id);
  conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Várjuk meg Bélát.'});
  assert.ok(!f.requests.at(-1).user.includes(brief),'the stale carried stage is not re-rendered after an owner move');
  assert.doesNotMatch(f.requests.at(-1).user,/TÖRTÉNETFOKOZAT A JELENETBEN|thread_progress/);
  assert.equal((await f.call('/api/play/story-threads/'+thread.id)).state.pending_step,null,'local progress creates no serious-step approval bypass');
});

test('HTTP guard keeps the received answer on a main cutoff, uncertain reviewer or exhausted cap',async t=>{
  for(const mode of ['main-cutoff','uncertain-reviewer','review-cap'])await t.test(mode,async st=>{
    const demand='Jól jönne a közreműködésed a kert rendbetételében.';
    let f;
    f=await fixture(st,(req,state)=>{
      const actor=state.actors[0],id=actor.intents[0].id;
      if(state.turn===1)return {reply:'Kérlek, segíts a kertben.',flow:[{actor_id:actor.id,intent_id:id,status:'offered',quote:'Kérlek, segíts a kertben.'}],beat:'talk'};
      if(req.user.includes('SZÁNDÉKELLENŐRZÉS:')){
        assert.equal(mode,'uncertain-reviewer','a cutoff is never reviewed and a zero cap blocks provider dispatch');
        throw Object.assign(Error('Synthetic uncertain reviewer response'),{code:'AI_UNCERTAIN'});
      }
      if(mode==='main-cutoff')return {__truncated:true,raw:'{"reply":'+JSON.stringify(demand)+',"flow":['};
      if(mode==='review-cap')f.app.worldEngine.updateSettings({daily_cap_usd:0});
      return {reply:demand,flow:[{actor_id:actor.id,intent_id:'new',status:'offered',quote:demand}],beat:'talk'};
    });
    let conv=await f.call('/api/play/talk',{character_id:f.a.id,channel:'phone',text:'Szia!'});
    await f.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
    const before=f.requests.length;
    conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Beszéljünk most a könyvemről.'});
    assert.equal(conv.lines.at(-1).text,demand,'a failed optional review keeps the usable first reply');
    assert.equal(f.state(conv.id).turn,2,'only the received answer commits');
    assert.equal(f.requests.length-before,mode==='uncertain-reviewer'?2:1,'no automatic third attempt or dispatch after a cutoff/cap');
    assert.equal(f.requests.slice(before).filter(r=>r.user.includes('SZÁNDÉKELLENŐRZÉS:')).length,mode==='uncertain-reviewer'?1:0);
    assert.equal(f.state(conv.id).people[0].intents.find(i=>i.id===view(f.requests[0]).actors[0].intents[0].id).status,'offered','a failed review invents no request resolution');
    if(mode==='review-cap')assert.equal(f.app.worldEngine.settings().daily_cap_usd,0);
  });
});
