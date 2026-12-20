import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {groupReplyStream} from '../app/play/group-conversation.mjs';

async function fixture(t){
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'lu-group-cont-')),root=path.join(tmp,'media'),dataDir=path.join(tmp,'data');
  await fs.mkdir(root);
  const calls=[],model={reply:()=>({replies:[{name:'Aladár',text:'Sziasztok!'}],beat:'talk'})};
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,
    worldProvider:createMockProvider(req=>{calls.push(req);return model.reply(req);}),
    worldClock:()=>new Date('2026-11-13T10:00:00'),playRandom:()=>.99});
  t.after(async()=>{await app.close();await fs.rm(tmp,{recursive:true,force:true});});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body,status=200)=>{
    const r=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
    const data=await r.json();assert.equal(r.status,status,route+' '+JSON.stringify(data).slice(0,200));return data;
  };
  const mk=name=>call('/api/characters',{name,gender:'férfi'},201);
  const palor=await mk('Palor'),a=await mk('Teszt Aladár'),b=await mk('Teszt Béla'),c=await mk('Teszt Csaba');
  const one=(q,...args)=>app.db.prepare(q).get(...args),run=(q,...args)=>app.db.prepare(q).run(...args);
  const loc=name=>call('/api/locations',{name,kind:'tag'});
  const start=await loc('Műhely'),end=await loc('Udvar');
  for(const man of [a,b,c]){
    run('INSERT INTO application_settings(key,value) VALUES(?,?)','ghost:character:'+man.id,JSON.stringify({version:1,values:{goals:{value:'Dolgozni.',interpretation:'',kind:'hypothesis',source:'teszt',visibility:'creator'}},history:[],proposals:[]}));
    await call('/api/world-engine/places',{character_id:man.id,location_id:start.id,role:'work'});
    await call('/api/world-engine/levels',{source_id:man.id,target_id:palor.id,level:2});
  }
  const n=(id,name,parent_id,source_id,order)=>({id,name,parent_id,source_id,order,kind:'place',placed:true,archived:false});
  const nodes=[n('t','Tesztváros',null,null,0),n('s','Műhely','t',start.id,0),n('e','Udvar','t',end.id,1)];
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes}}]}));
  await call('/api/play/travel',{node_id:'s'});
  const open=()=>call('/api/play/group-talk',{opener:true,character_ids:[a.id,b.id,c.id]});
  return {app,model,calls,call,open,one,run,a,b,c,palor,start,end};
}

test('a departing member can recall only the turns he actually heard, even when back in the same room',async t=>{
  const {call,calls,model,one,run,a,b,c,start,end}=await fixture(t);
  // The man who is about to leave is the group's original primary ID.
  // He must not inherit another member's repeated openers as his speaking style.
  const {id}=await call('/api/play/group-talk',{opener:true,character_ids:[c.id,a.id,b.id]});
  await call('/api/play/group-talk',{conversation_id:id,text:'Közösen hallottuk.'});
  const move=loc=>run("UPDATE world_places SET location_id=? WHERE character_id=? AND role='work'",loc,c.id);
  move(end.id);
  await call('/api/play/group-talk',{conversation_id:id,text:'Most kik vagytok itt?',address_id:c.id},409);
  model.reply=()=>({replies:[{name:b.name,text:'Köztünk marad, őrzöm a titkot.'}],beat:'talk'});
  const changed=await call('/api/play/group-talk',{conversation_id:id,text:'Titkos jelünk a dió.',address_id:b.id});
  assert.deepEqual(changed.participants.map(p=>p.id),[a.id,b.id]);
  assert.match(calls.at(-1).user,/Palor most Teszt Béla felé szólt/);
  const memo=JSON.parse(one('SELECT memo_json FROM play_conversations WHERE id=?',id).memo_json);
  assert.deepEqual(memo.heard[changed.lines.at(-1).id],[a.id,b.id]);
  assert.deepEqual(memo.heard[changed.lines.at(-2).id],[a.id,b.id]);
  move(start.id);
  const more=await call('/api/play/group-talk',{conversation_id:id,text:'Rendben.'});
  assert.deepEqual(more.participants.map(p=>p.id),[a.id,b.id]);
  const before=calls.length;
  const closed=await call('/api/play/conversations/'+id+'/end',{});
  assert.equal(closed.status,'closed');assert.equal(calls.length,before);
  assert.doesNotMatch(closed.summary.summary,/Titkos/);
  const recall=cid=>one('SELECT text FROM character_memories WHERE character_id=? ORDER BY rowid DESC LIMIT 1',cid).text;
  assert.match(recall(a.id),/Titkos/);assert.match(recall(b.id),/Titkos/);
  assert.match(recall(c.id),/Közösen/);assert.doesNotMatch(recall(c.id),/Titkos|Köztünk/);
  model.reply=()=>({reply:'Szia újra!'});
  await call('/api/play/talk',{character_id:c.id,channel:'in_person',opener:true});
  assert.doesNotMatch(calls.at(-1).user,/Titkos|Köztünk/);
});

test('a group invitation travels with the sole accepting partner, continues in private and resumes after reload',async t=>{
  const {call,calls,model,open,one,a,b,c,palor,start,end}=await fixture(t);
  const {id}=await open(),invite=character_ids=>({conversation_id:id,node_id:'e',character_ids});
  const before=calls.length;
  await call('/api/play/go-together',invite([a.id,a.id]),400);
  await call('/api/play/go-together',invite([palor.id]),409);
  assert.equal(calls.length,before);
  model.reply=()=>({replies:[{name:a.name,text:'Én maradok.',move_together:'declined'},{name:b.name,text:'Én is.',move_together:'declined'}]});
  const refused=await call('/api/play/go-together',invite([a.id,b.id]));
  assert.equal(refused.together.status,'declined');assert.equal((await call('/api/play')).node_id,'s');
  model.reply=()=>({replies:[{name:a.name,text:'Én még maradok.',move_together:'declined'},{name:b.name,text:'Induljunk!',move_together:'accepted'},{name:c.name,text:'Én is!',move_together:'accepted'}]});
  const out=await call('/api/play/go-together',invite([a.id,b.id]));
  assert.deepEqual(out.together.character_ids,[b.id]);
  assert.deepEqual(out.lines.slice(-2).map(l=>l.speaker_id),[a.id,b.id]);
  assert.deepEqual(out.together.answers.map(x=>x.status),['declined','accepted']);
  const arrival=await call('/api/play/travel',{node_id:'e'});
  assert.deepEqual(arrival.trip.companion_ids,[b.id]);assert.ok(arrival.trip.minutes>0);
  const state=await call('/api/play'),at=cid=>state.people.find(p=>p.id===cid).location_id;
  assert.equal(at(b.id),end.id);assert.equal(at(a.id),start.id);assert.equal(at(c.id),start.id);
  const next=arrival.trip.continued_id;
  assert.notEqual(next,id);assert.equal(state.open_conversation.id,next);
  const saved=await call('/api/play/conversations/'+next);
  assert.equal(saved.character.id,b.id);assert.equal(saved.mode,'normal');assert.equal(saved.from_group.id,id);
  assert.equal(one('SELECT status FROM play_conversations WHERE id=?',id).status,'closed');
  model.reply=()=>({reply:'Örülök, hogy idejöttünk.'});
  await call('/api/play/talk',{conversation_id:next,text:'Itt csend van.'});
  assert.match(calls.at(-1).user,/Induljunk!/);
  assert.doesNotMatch(calls.at(-1).user,/AMIT LÁTTÁL/);
  const witness=JSON.parse(one('SELECT memo_json FROM play_conversations WHERE id=?',id).memo_json).witnessed_exit;
  assert.deepEqual(witness,{left:[b.id],stayed:[a.id,c.id]});
  await call('/api/play/conversations/'+next+'/end',{});
  await call('/api/play/travel',{node_id:'s'});
  await call('/api/play/talk',{character_id:a.id,channel:'in_person',opener:true});
  assert.match(calls.at(-1).user,/AMIT LÁTTÁL .*Teszt Béla.*Te ott maradtál/);
  assert.doesNotMatch(calls.at(-1).user,/Itt csend van/);
});

test('all members can carry their existing chat to a new place, and contradictory acceptances are rejected',async t=>{
  const {call,model,open,a,b,c}=await fixture(t);
  const people=[a,b,c],ids=people.map(p=>p.id),{id}=await open();
  const invite=()=>call('/api/play/go-together',{conversation_id:id,node_id:'e',character_ids:ids,neighborhood:true});
  model.reply=()=>({replies:[{name:a.name,text:'Nem megyek.',move_together:'accepted'},
    {name:b.name,text:'Talán.',move_together:'accepted'},{name:b.name,text:'Inkább maradok.',move_together:'declined'}]});
  const bad=await invite();
  assert.deepEqual(bad.together.answers.map(x=>x.status),['declined','declined','unanswered']);
  model.reply=()=>({replies:people.map(p=>({name:p.name,text:'Induljunk.',move_together:'accepted'}))});
  const out=await invite();
  assert.deepEqual(out.together.character_ids,ids);
  const arrived=await call('/api/play/travel',{node_id:'e',neighborhood:true});
  assert.equal(arrived.trip.continued_id,id);
  assert.deepEqual(arrived.trip.companion_ids,ids);
  const saved=await call('/api/play/conversations/'+id);
  assert.equal(saved.status,'open');assert.deepEqual(saved.participants.map(p=>p.id),ids);
  assert.deepEqual(saved.lines,out.lines);
});

test('a smaller group arrives together and stale departures cannot silently take the wrong listeners',async t=>{
  const {call,model,open,a,b,c}=await fixture(t);
  const {id}=await open(),invite={conversation_id:id,node_id:'e',character_ids:[b.id,c.id]};
  model.reply=()=>({replies:[b,c].map(p=>({name:p.name,text:'Jövök.',move_together:'accepted'}))});
  await call('/api/play/go-together',invite);
  await call('/api/play/group-talk',{conversation_id:id,text:'Várjunk még!'});
  await call('/api/play/travel',{node_id:'e'},409);
  await call('/api/play/go-together',invite);
  const out=await call('/api/play/travel',{node_id:'e'});
  const saved=await call('/api/play/conversations/'+out.trip.continued_id);
  assert.deepEqual(saved.participants.map(p=>p.id),[b.id,c.id]);
  assert.ok(!out.people.some(p=>p.id===a.id));
  const next=await call('/api/play/group-talk',{conversation_id:saved.id,text:'Mindketten itt vagytok?'});
  assert.deepEqual(next.participants.map(p=>p.id),[b.id,c.id]);
});

test('a local stop supersedes a delayed group reply, without another model call',async t=>{
  const {call,calls,model,open,a}=await fixture(t);
  model.reply=()=>({replies:[{name:a.name,text:'*Levetkőzöm.*'}],beat:'undress'});
  const {id,intimate_now}=await open();assert.equal(intimate_now,true);
  const turn=(data,status)=>call('/api/play/group-talk',{conversation_id:id,...data},status);
  await turn({pace:'slower'});assert.match(calls.at(-1).user,/lassítást kért/);
  let release,started;
  const waiting=new Promise(resolve=>started=resolve);
  model.reply=()=>new Promise(resolve=>{release=resolve;started();});
  const old=turn({pace:'continue'},409);
  await waiting;
  const n=calls.length,stop=await turn({pace:'stop'});
  release({replies:[{name:a.name,text:'Elkésett válasz.'}],beat:'sex'});await old;
  assert.equal(calls.length,n);assert.equal(stop.intimate_now,false);
  assert.equal(stop.lines.at(-1).text,'*Megállok.*');
  const saved=await call('/api/play/conversations/'+id);
  assert.deepEqual(saved.lines,stop.lines);
  await turn({pace:'slower'},409);assert.equal(calls.length,n);
});

test('group stream preserves independent bubbles, quotes and repeated speakers',()=>{
  const people=[{name:'Aladár',id:'a'},{name:'Béla',id:'b'}],seen=[];
  const stream=groupReplyStream(people,(people,name)=>people.find(p=>p.name===name)?.id,s=>s,(text,name,index,id)=>seen[index]={text,name,id});
  const replies=[{name:'Aladár',text:'Szia, "Béla"! } ]'},{name:'Béla',text:'Én is látlak.'},{name:'Aladár',text:'Na végre!'}];
  const raw=JSON.stringify({replies,choices:[{name:'Béla',text:'nem válasz'}]});
  for(let n=0;n<=raw.length;n++)stream(raw.slice(0,n));
  assert.deepEqual(seen,replies.map((r,i)=>({...r,id:i===1?'b':'a'})));
});

test('a private reply locks the shared scene until it completes, but Palor can stop it locally',async t=>{
  const {call,calls,model,open,a,one}=await fixture(t);
  model.reply=()=>({replies:[{name:a.name,text:'*Levetkőzöm.*'}],beat:'undress'});
  const g=await open();
  let release,started;
  const waiting=new Promise(resolve=>started=resolve);
  model.reply=()=>new Promise(resolve=>{release=resolve;started();});
  const payload={conversation_id:g.id,recipient:a.id,anchor:g.lines.at(-1).id,words:'Privát kérdés',request_id:'unique-test'};
  const old=call('/api/play/aside',payload,409);
  await waiting;
  const n=calls.length;
  try{
    await call('/api/play/aside',payload,409);
    await call('/api/play/group-talk',{conversation_id:g.id,text:'Mehetünk?'},409);
    await call('/api/play/conversations/'+g.id+'/end',{},409);
    const stop=await call('/api/play/group-talk',{conversation_id:g.id,pace:'stop'});
    assert.equal(stop.intimate_now,false);
  }finally{release({reply:'Elkésett válasz.'});await old;}
  assert.equal(calls.length,n);
  assert.equal(one('SELECT count(*) n FROM play_asides').n,0);
});
