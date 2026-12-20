import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {sceneSpriteOutfit} from '../app/public/play-scene.js';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
async function fixture(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lu-clothing-')),root=path.join(dir,'media'),dataDir=path.join(dir,'data');await fs.mkdir(root);
 const control={reply:()=>({reply:'Rendben.',beat:'talk',choices:[]})},requests=[];
 const provider=createMockProvider(req=>{requests.push(req);if(req.system.includes('ideiglenes mellékszereplőt'))return {name:'Teszt Vendel',description:'Negyvenéves férfi.',portrait:'An adult fictional man.'};return control.reply(req);});
 let app,origin;const start=async()=>{app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-24T10:00:00')});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+app.server.address().port;};await start();
 t.after(async()=>{await app.close();await fs.rm(dir,{recursive:true,force:true});});
 const call=async(route,body)=>{const res=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const data=await res.json();assert.ok(res.ok,route+': '+JSON.stringify(data));return data;};
 const p=await call('/api/characters',{name:'Palor',gender:'férfi'}),a=await call('/api/characters',{name:'Teszt Ádám',gender:'férfi'}),b=await call('/api/characters',{name:'Teszt Béla',gender:'férfi'});
 for(const c of [a,b])app.db.prepare('INSERT INTO application_settings VALUES(?,?)').run('ghost:character:'+c.id,JSON.stringify({version:1,values:{goals:{value:'Beszélgetni a napi teendőkről.',kind:'hypothesis',visibility:'public',source:'synthetic fixture'}},history:[],proposals:[]}));
 const loc=await call('/api/locations',{name:'Teszt kert',kind:'tag'});for(const c of [a,b])await call('/api/world-engine/places',{character_id:c.id,location_id:loc.id,role:'home'});
 await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r',approved_head:'r',revisions:[{id:'r',state:{nodes:[{id:'n-garden',name:'Teszt kert',parent_id:null,kind:'place',source_id:loc.id,placed:true,archived:false,order:0}]}}]}));await call('/api/play/travel',{node_id:'n-garden'});
 return {dir,root,p,a,b,call,control,requests,get app(){return app;},restart:async()=>{await app.close();await start();}};
}
const change=(id,state,quote,extra={})=>({actor_id:id,item_id:null,item:'kék ing',slot:'top',state,source:'player',quote,...extra});
test('real talk routes: clothing persists through summary windows/restart, undo restores it, export/restore keeps it, and no extra model calls',async t=>{
 const f=await fixture(t);f.control.reply=()=>({reply:'Jó reggelt.',beat:'talk',clothing:[change(f.p.id,'worn','Kék inget viselek.')],choices:[]});
 let conv=await f.call('/api/play/talk',{character_id:f.a.id,channel:'in_person',text:'*Kék inget viselek.*'});const initial=conv.clothing;const item=initial.people[0].items[0];assert.equal(item.state,'worn');assert.match(f.requests.at(-1).user,/RUHÁZAT/);assert.match(f.requests.at(-1).system,/"clothing":\[\]/);
 f.control.reply=()=>({reply:'Leteszem a könyvet.',beat:'talk',clothing:[change(f.p.id,'removed','Leveszem a kék ingemet és a székre teszem.',{item_id:item.id,where:'székre'})]});
 conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'*Leveszem a kék ingemet és a székre teszem.*'});assert.equal(conv.clothing.people[0].items[0].state,'removed');
 const undone=await f.call('/api/play/conversations/'+conv.id+'/turn',{action:'undo',expected_reply_id:conv.last_turn.reply_id,request_key:'clothing_undo_fixture'});assert.deepEqual(undone.clothing,initial);
 conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'*Leveszem a kék ingemet és a székre teszem.*'});
 f.control.reply=()=>({reply:'Más témáról beszélgetünk.',scene:'A kertben beszélgetnek.',memo:'A napi munkákról beszéltek.',beat:'talk',clothing:[]});
 for(let i=0;i<24;i++)conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Új beszélgetési kör '+i+'.'});
 assert.equal(f.requests.length,27);assert.equal(conv.clothing.people[0].items[0].where,'székre');assert.match(f.requests.at(-1).user,/"state":"removed"/);
 await f.restart();const resumed=await f.call('/api/play/conversations/'+conv.id);assert.deepEqual(resumed.clothing,conv.clothing);
 const exported=await f.call('/api/export');assert.equal(JSON.parse(exported.play_conversations.find(x=>x.id===conv.id).memo_json).clothing.people[0].items[0].state,'removed');
 const copy=await createApp({root:f.root,dataDir:path.join(f.dir,'restored'),mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:createMockProvider(()=>({}))});await new Promise(r=>copy.server.listen(0,'127.0.0.1',r));
 try{const origin='http://127.0.0.1:'+copy.server.address().port;const response=await fetch(origin+'/api/restore',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(exported)});assert.equal(response.status,200,await response.text());const restored=await(await fetch(origin+'/api/play/conversations/'+conv.id)).json();assert.deepEqual(restored.clothing,resumed.clothing);}finally{await copy.close();}
 assert.equal(f.app.db.prepare('SELECT count(*) n FROM canon').get().n,0);
});

test('groups and temporary guests keep independent clothing state and refuse another speaker\'s evidence',async t=>{
 const f=await fixture(t);f.control.reply=()=>({replies:[{name:f.a.name,text:'*Kék inget viselek.*'},{name:f.b.name,text:'*Fekete kabátot viselek.*'}],beat:'talk',clothing:[change(f.a.id,'worn','Kék inget viselek.',{source:f.a.id}),{...change(f.b.id,'worn','Fekete kabátot viselek.',{source:f.b.id}),item:'fekete kabát',slot:'outer'}]});
 let group=await f.call('/api/play/group-talk',{character_ids:[f.a.id,f.b.id],opener:true});assert.equal(group.clothing.people.length,2);const before=group.clothing;
 f.control.reply=()=>({replies:[{name:f.a.name,text:'*Leveszem a kék ingemet.*'},{name:f.b.name,text:'Figyellek.'}],beat:'talk',clothing:[change(f.a.id,'removed','Leveszem a kék ingemet.',{source:f.a.id,item_id:before.people.find(p=>p.id===f.a.id).items[0].id}),{...change(f.b.id,'removed','Leveszem a kék ingemet.',{source:f.a.id}),item:'fekete kabát',slot:'outer'}]});
 group=await f.call('/api/play/group-talk',{conversation_id:group.id,text:'Rendben.'});assert.equal(group.clothing.people.find(p=>p.id===f.a.id).items[0].state,'removed');assert.equal(group.clothing.people.find(p=>p.id===f.b.id).items[0].state,'worn');
 f.control.reply=()=>({reply:'Szia.',beat:'talk'});let conv=await f.call('/api/play/talk',{character_id:f.a.id,channel:'in_person',text:'Szia!'});conv=await f.call('/api/play/guests',{conversation_id:conv.id,hint:'Negyvenéves férfi ismerős.',portrait:false});const guest=conv.guests[0];assert.ok(guest);
 f.control.reply=()=>({reply:'Figyelek.',guests:[{name:guest.name,text:'*Kék inget viselek.*'}],beat:'talk',clothing:[change('guest:'+guest.id,'worn','Kék inget viselek.',{source:'guest:'+guest.id})]});
 conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Mutasd az ingedet!'});assert.equal(conv.clothing.people[0].id,'guest:'+guest.id);assert.equal(conv.clothing.people[0].items[0].state,'worn');
 const phone=await f.call('/api/play/talk',{character_id:f.a.id,channel:'phone',text:'*Kék inget viselek.*'});assert.equal(phone.clothing,undefined);assert.doesNotMatch(f.requests.at(-1).user,/RUHÁZAT/);
});

test('the accepted turn updates the free-form label and outfit independently, including after a correction',async t=>{
 const f=await fixture(t);
 f.control.reply=()=>({reply:'Ideülök.',beat:'talk',scene_label:'Reggeli a kertben'});
 let conv=await f.call('/api/play/talk',{character_id:f.a.id,channel:'in_person',text:'Jó reggelt!'});
 assert.equal(conv.scene_label,'Reggeli a kertben');
 assert.equal(sceneSpriteOutfit(conv,f.a.id),'dressed');
 assert.match(f.requests.at(-1).system,/"scene_label"/);
 const reply='Levan már a póló. A szék hátán.';
 f.control.reply=()=>({reply,beat:'talk',scene_label:'Készülődés a kertben',clothing:[
   {actor_id:f.a.id,item:'póló',slot:'top',state:'removed',source:f.a.id,quote:'Levan már a póló.'}
 ]});
 conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Indulhatunk?'});
 assert.equal(conv.scene_label,'Készülődés a kertben');
 assert.equal(sceneSpriteOutfit(conv,f.a.id),'shirtless');
 const item=conv.clothing.people.find(p=>p.id===f.a.id).items[0];
 f.control.reply=()=>({reply:'*Visszaveszem a pólómat.*',beat:'talk',scene_label:'Indulás',clothing:[
   {actor_id:f.a.id,item_id:item.id,item:'póló',slot:'top',state:'worn',source:f.a.id,quote:'Visszaveszem a pólómat.'}
 ]});
 conv=await f.call('/api/play/talk',{conversation_id:conv.id,text:'Menjünk.'});
 assert.equal(conv.scene_label,'Indulás');
 assert.equal(sceneSpriteOutfit(conv,f.a.id),'dressed');
 const undone=await f.call('/api/play/conversations/'+conv.id+'/turn',{action:'undo',expected_reply_id:conv.last_turn.reply_id,request_key:'scene-label-undo-fixture'});
 assert.equal(undone.scene_label,'Készülődés a kertben');
 assert.equal(sceneSpriteOutfit(undone,f.a.id),'shirtless');
 assert.equal(f.requests.length,3);
});
