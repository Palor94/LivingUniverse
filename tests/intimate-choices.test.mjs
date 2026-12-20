import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {closenessHTML} from '../app/public/play-closeness.js';
import {positiveAnswer} from '../app/play/intimate-choices.mjs';

async function fixture(t){
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'lu-closeness-')),root=path.join(tmp,'images'),dataDir=path.join(tmp,'data');
  await fs.mkdir(root);
  const calls=[],model={reply:{reply:'Igen, jó itt.',beat:'kiss'}};
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,grokConfig:null,imageGeneration:{},
    worldProvider:createMockProvider(req=>{calls.push(req);return model.reply;}),
    worldClock:()=>new Date('2026-11-13T10:00:00'),playRandom:()=>.99});
  t.after(async()=>{await app.close();await fs.rm(tmp,{recursive:true,force:true});});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body,status=200)=>{
    const r=await fetch(origin+'/api/'+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
    const data=await r.json();assert.equal(r.status,status,route+' '+JSON.stringify(data).slice(0,200));return data;
  };
  const mk=name=>call('characters',{name,gender:'férfi'},201);
  const palor=await mk('Palor'),a=await mk('Teszt Aladár'),b=await mk('Teszt Béla'),c=await mk('Teszt Csaba');
  const run=(q,...args)=>app.db.prepare(q).run(...args);
  const {id}=await call('locations',{name:'Edzőterem',kind:'tag'});
  for(const man of [a,b,c]){
    run('INSERT INTO application_settings(key,value) VALUES(?,?)','ghost:character:'+man.id,JSON.stringify({version:1,values:{goals:{value:'Futni.',interpretation:'',kind:'hypothesis',source:'teszt',visibility:'creator'}},history:[],proposals:[]}));
    await call('world-engine/places',{character_id:man.id,location_id:id,role:'work'});
    await call('world-engine/levels',{source_id:man.id,target_id:palor.id,level:2});
  }
  const n=(id,name,parent_id,source_id)=>({id,name,parent_id,source_id,order:0,kind:'place',placed:true,archived:false});
  const nodes=[n('t','Tesztváros',null,null),n('s','Edzőterem','t',id)];
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes}}]}));
  await call('play/travel',{node_id:'s'});
  const pair=man=>call('play/talk',{character_id:man.id,intimate:true,text:'*Közelebb lépek.*'});
  const group=actors=>call('play/group-talk',{opener:true,character_ids:actors.map(p=>p.id)});
  return {call,calls,model,pair,group,a,b,c,run};
}

function choose(talk,kind,actor,other){
  const {based_on,actions,moments}=talk.closeness;
  const action=actions.find(a=>a.kind===kind);
  assert.ok(action,kind);
  return {conversation_id:talk.id,text:action.text,...(talk.mode==='group'?{address_id:actor.id}:{}),
    closeness:{based_on,kind,target_id:actor.id,other_id:other?.id,...(['again','tradition'].includes(kind)?{moment_id:moments[0].id}:{})}};
}

test('only an unambiguous spoken yes can turn a gesture into a shared line',()=>{
  assert.ok(positiveAnswer('*Vigyorogva rád nézek.* Állom!'));
  for(const line of ['Igen.', 'Igen, legyen!', 'Legyen így.', 'Persze, legyen ez a közös szokásunk.'])assert.ok(positiveAnswer(line,'tradition'),line);
  for(const line of ['Igen?','„Igen.”','*Azt mondod, igen.*','Rendben, de nem most.','Jó lenne.','Jó volna.','Igen, mégsem.','Most nem.',''])assert.equal(positiveAnswer(line),false,line);
});

test('gestures keep exact speakers, resist stale clicks, hold pace and replay in the same private pair only',async t=>{
  const {call,calls,model,pair,a,b,run}=await fixture(t);
  const first=await pair(a),request=choose(first,'you',a);
  assert.match(closenessHTML(first,String),/Te vezetsz/);
  const before=calls.length;
  await call('play/talk',{...request,text:'Másik szöveg'},409);
  await call('play/talk',{...request,closeness:{...request.closeness,target_id:b.id}},409);
  assert.equal(calls.length,before);
  model.reply={reply:'Igen. A mi jelünk a szeder. *Leülök a padra.*',beat:'kiss',
    body:{people:[{name:a.name,posture:'ül',where:'a padon',quote:'Leülök a padra.'}]}};
  const response=await call('play/talk',request);
  assert.equal(response.closeness.leader,a.id);
  assert.ok(closenessHTML(response,String).includes(a.name+' vezet'));
  assert.equal(calls.length,before+1);
  assert.match(calls.at(-1).user,/vedd át a kezdeményezést/);
  await call('play/talk',request,409);
  assert.equal(calls.length,before+1);
  const saved=await call('play/conversations/'+first.id);
  assert.deepEqual(saved.closeness,response.closeness);
  assert.equal(saved.closeness.moments[0].quotes[0].text,model.reply.reply);
  model.reply={reply:'Maradjunk így.',beat:'sex'};
  const held=await call('play/talk',choose(saved,'stay',a));
  assert.equal(held.closeness.leader,undefined);
  assert.equal(held.body.people.find(p=>p.name===a.name)?.where,'a padon');
  assert.match(calls.at(-1).user,/Tartsátok a jelenlegi testhelyzetet/);
  assert.equal(held.lines.at(-1).beat,'kiss');
  const last=calls.length;
  const stopped=await call('play/talk',{conversation_id:first.id,pace:'stop'});
  assert.equal(stopped.closeness,undefined);
  assert.equal(calls.length,last);
  model.reply={summary:'Ketten beszélgettek.',title:'Este'};
  await call('play/conversations/'+first.id+'/end',{});
  model.reply={reply:'Közelebb hajolok.',beat:'kiss'};
  const different=await pair(b);
  assert.deepEqual(different.closeness.moments,[]);
  assert.doesNotMatch(calls.at(-1).user,/szeder/);
  const back=await pair(a),echo=choose(back,'again',a);
  await call('play/talk',echo);
  assert.match(calls.at(-1).user,/A mi jelünk a szeder/);
  run('UPDATE play_conversations SET rewound_at=? WHERE id=?',new Date().toISOString(),first.id);
  assert.deepEqual((await call('play/conversations/'+back.id)).closeness.moments,[]);
});

test('asking two men preserves both voices, and the memory disappears when a listener leaves',async t=>{
  const {group,a,b,c,model,call,calls,run}=await fixture(t);
  model.reply={replies:[{name:a.name,text:'*Levetkőzöm.*'}],beat:'undress'};
  const first=await group([a,b,c]);
  const line=choose(first,'together',b,a);
  model.reply={replies:[{name:b.name,text:'Igen, tetszik.'},{name:a.name,text:'Ezt még átgondolom.'}],beat:'undress'};
  const tentative=await call('play/group-talk',line);
  assert.match(calls.at(-1).user,/Teszt Béla és Teszt Aladár felé/);
  assert.deepEqual(tentative.closeness.moments,[]);
  model.reply.replies[1].text='Benne vagyok!';
  const accepted=await call('play/group-talk',choose(tentative,'together',b,a));
  assert.deepEqual(accepted.closeness.moments[0].quotes.map(q=>q.id),[b.id,a.id]);
  const before=calls.length;
  run('DELETE FROM world_places WHERE character_id=?',c.id);
  await call('play/group-talk',choose(accepted,'again',b),409);
  assert.equal(calls.length,before);
  const narrow=await call('play/group-talk',{conversation_id:first.id,text:'Csak mi maradtunk?'});
  assert.deepEqual(narrow.closeness.moments,[]);
});

test('only explicit agreement creates a pair tradition, and undoing the confirmation keeps the original memory',async t=>{
  const {call,calls,model,pair,a,b}=await fixture(t);
  const first=await pair(a);
  model.reply={reply:'Igen, a közös jelünk a szeder.',beat:'kiss'};
  let talk=await call('play/talk',choose(first,'you',a));
  const original=talk.closeness.moments[0].id;
  for(const reply of ['Jó kérdés.','Jó, csak most.','Igen, egyszer.','Persze, talán máskor is.','Igen. Jó így?','*Azt mondod, igen.*']){
    model.reply={reply,beat:'kiss'};
    talk=await call('play/talk',choose(talk,'tradition',a));
    assert.ok(!talk.closeness.moments.some(m=>m.tradition),reply);
  }
  model.reply={reply:'Igen, legyen ez a közös szokásunk!',beat:'kiss'};
  const agreed=await call('play/talk',choose(talk,'tradition',a));
  assert.ok(agreed.closeness.moments.some(m=>m.id===original&&m.tradition));
  assert.match(closenessHTML(agreed,String),/Közös szokás/);
  const before=calls.length;
  const undo=await call('play/conversations/'+talk.id+'/turn',{
    request_key:'undo_shared_tradition',expected_reply_id:agreed.last_turn.reply_id,action:'undo'});
  assert.equal(calls.length,before);
  assert.ok(undo.closeness.moments.some(m=>m.id===original&&!m.tradition));
  assert.match(closenessHTML(undo,String),/Legyen a szokásunk/);
  model.reply={reply:'Persze, máskor is.',beat:'kiss'};
  const renewed=await call('play/talk',choose(undo,'tradition',a));
  assert.ok(renewed.closeness.moments.some(m=>m.id===original&&m.tradition));
  model.reply={title:'Teszt',summary:'Beszélgettek.'};
  await call('play/conversations/'+talk.id+'/end',{});
  model.reply={reply:'Most is örülök neked.',beat:'kiss'};
  const other=await pair(b);
  assert.doesNotMatch(calls.at(-1).user,/KETTŐTÖK SZOKÁSA|szeder/);
  assert.ok(!other.closeness.moments.length);
  const next=await pair(a);
  assert.match(calls.at(-1).user,/KETTŐTÖK SZOKÁSA.*szeder/);
  assert.ok(next.closeness.moments.some(m=>m.id===original&&m.tradition));
});
test('a gesture initiated by the other man is never logged as a Palor selection',async()=>{
  const {installCloseness}=await import('../app/play/intimate-choices.mjs');
  const closeness=installCloseness({});
  const move={actorId:'a',target_id:'p',action:{kind:'you'},audience:['p']};
  assert.deepEqual(closeness.record({},move,'line-palor',[{id:'p',line_id:'line-actor',text:'Igen.'}]),{});
});
