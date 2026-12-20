// Profile growth (2026-11-23): a profile fills in from Palor's talks; owner and Grok text is never
// overwritten; secrets/appearance never grow. Seed orders in the
// Szereplőgyár: a few lines + pictures, profile skipped, 2 figures, 4 scenes (2 everyday, 2 shirtless).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomBytes} from 'node:crypto';
import {installGhostProfiles} from '../app/ghost-profile.mjs';
import {installProfileGrowth,GROWTH_SOURCE,SEED_SOURCE} from '../app/profile-growth.mjs';
import {createApp} from '../app/server.mjs';
import {databaseIdentity} from '../app/character-edit.mjs';

function fixture(){
  const db=new DatabaseSync(':memory:');
  db.exec("CREATE TABLE characters(id TEXT PRIMARY KEY,name TEXT NOT NULL,aliases TEXT NOT NULL DEFAULT '',biography TEXT NOT NULL DEFAULT '',personality TEXT NOT NULL DEFAULT '',appearance TEXT NOT NULL DEFAULT '',notes TEXT NOT NULL DEFAULT '',cover_id TEXT,created_at TEXT NOT NULL DEFAULT '',sexuality TEXT NOT NULL DEFAULT '',speech_style TEXT NOT NULL DEFAULT '');CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);");
  const one=(q,...a)=>db.prepare(q).get(...a),all=(q,...a)=>db.prepare(q).all(...a),run=(q,...a)=>db.prepare(q).run(...a);
  const transaction=fn=>{db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}};
  let clock='2026-11-23T10:00:00.000Z';
  const ghost=installGhostProfiles({one,all,run,transaction});
  const growth=installProfileGrowth({one,all,run,transaction,ghostProfiles:ghost,now:()=>new Date(clock)});
  run("INSERT INTO characters(id,name) VALUES('c1','Ákos')");
  return {db,ghost,growth,one,setClock:v=>{clock=v;}};
}

test('a talk fills empty fields, appends to grown ones, never touches owner text, secrets or looks',()=>{
  const {ghost,growth}=fixture();
  assert.equal(growth.seed('c1','Harminc körüli, nyugodt férfi, a füves haverok házigazdája.'),true);
  let g=ghost.get('c1');assert.equal(g.values.identity.source,SEED_SOURCE);
  // Owner writes goals by hand: growth must leave it alone.
  ghost.saveManual('c1',{expected_version:g.version,template_version:g.template.version,values:{goals:{value:'Saját műhelyt akar.',interpretation:'',kind:'fact',source:'x',visibility:'creator'}}});
  assert.ok(growth.promptLine('c1').includes('foglalkozás'),'he may improvise his job');
  const ins=growth.instruction('c1','Ákos');assert.ok(ins.user.includes('occupation')&&!ins.user.includes('secrets')&&!ins.user.includes('appearance_summary')&&!ins.user.includes('- goals'));
  const r=growth.apply('c1',[
    {field:'occupation',text:'Hangtechnikus egy kis stúdióban',kind:'fact'},
    {field:'identity',text:'Kőbányán nőtt fel egy panelházban',kind:'fact'},
    {field:'goals',text:'Világot akar látni',kind:'fact'},          // owner text: skipped
    {field:'secrets',text:'Titkol valamit',kind:'fact'},             // never grows
    {field:'habits',text:'ismeretlen',kind:'fact'},                  // placeholder
  ],{conversationId:'talk-1',day:'2026-11-23'});
  assert.equal(growth.apply('c1',[{field:'appearance_summary',text:'Magas, borostás'}]).skipped,1,'looks never grow');
  assert.deepEqual([r.added,r.appended,r.skipped],[['occupation'],['identity'],3]);
  assert.equal(r.routine,true,'occupation is a routine field');
  g=ghost.get('c1');
  assert.equal(g.values.occupation.value,'Hangtechnikus egy kis stúdióban.');
  assert.ok(g.values.occupation.source.startsWith(GROWTH_SOURCE));
  assert.equal(g.values.identity.value,'Harminc körüli, nyugodt férfi, a füves haverok házigazdája. Kőbányán nőtt fel egy panelházban.');
  assert.equal(g.values.goals.value,'Saját műhelyt akar.');
  assert.equal(g.values.secrets,undefined);
  assert.equal(g.history.at(-1).actor,'profile-growth');
  // A grown fill field no longer grows; the same sentence twice is not repeated.
  const again=growth.apply('c1',[{field:'occupation',text:'Pék'},{field:'identity',text:'Kőbányán nőtt fel egy panelházban.'}]);
  assert.deepEqual([again.added,again.appended,again.skipped],[[],[],2]);
  // Bad input never throws.
  assert.deepEqual(growth.apply('c1',null).added,[]);assert.deepEqual(growth.apply('c1',[{field:'x'}]).added,[]);
});

test('profile growth from a later conversation preserves earlier fields',()=>{
  const {ghost,growth,setClock}=fixture();
  growth.apply('c1',[{field:'occupation',text:'Futár'}],{conversationId:'a'});
  setClock('2026-11-23T12:00:00.000Z');
  growth.apply('c1',[{field:'habits',text:'Minden este teázik'}],{conversationId:'b'});
  const g=ghost.get('c1');assert.equal(g.values.occupation.value,'Futár.');assert.equal(g.values.habits.value,'Minden este teázik.');
});

test('Szereplőgyár seed order: few lines and pictures, profile skipped, 2 figures and 4 scenes open at once',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-seed-')),root=path.join(base,'media'),dataDir=path.join(base,'data');
  await fs.mkdir(root,{recursive:true});await fs.mkdir(dataDir,{recursive:true});
  const config={enabled:true,approval_mode:'trusted',token:randomBytes(32).toString('hex'),origin:'https://fixture.example.ts.net',login:'creator@example.test',database_id:databaseIdentity(path.join(dataDir,'universe.sqlite'))};
  const app=await createApp({root,dataDir,mcpWrites:config,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:null,identityAnalyser:null});
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const r=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=','base64');
  const pic={name:'a.png',data_url:'data:image/png;base64,'+PNG.toString('base64')};
  // Pictures stay required for a seed too.
  assert.equal((await call('/api/character-orders',{name:'Mag Nélkül',description:'Pár sor.',seed:true,pictures:[]})).status,400);
  const made=await call('/api/character-orders',{name:'Mag Ákos',description:'Harminc körüli, nyugodt, a füves haverok házigazdája.',seed:true,profile:true,pictures:[pic]});
  assert.equal(made.status,201,JSON.stringify(made.data));
  const o=made.data;
  assert.equal(o.seed,true);assert.ok(o.seed_rule);
  assert.deepEqual([o.profile.state,o.avatars.state,o.gallery.state],['skipped','open','open']);
  assert.equal(o.avatars.want,2);
  assert.deepEqual(o.avatars.missing.map(m=>m.expression+'/'+m.outfit),['alap/dressed','alap/shirtless']);
  assert.equal(o.gallery.want,4);
  assert.deepEqual(o.gallery.scenes.map(s=>s.content),['non_intimate','non_intimate','shirtless','shirtless']);
  const g=(await call('/api/characters/'+o.character_id+'/ghost')).data;
  assert.equal(g.values.identity.value,'Harminc körüli, nyugodt, a füves haverok házigazdája.');
  // A seed character already in the world (seeded, no pictures) is completed, not duplicated.
  const pre=(await call('/api/characters',{name:'Mag Roli',gender:'férfi'})).data;
  assert.equal((await call('/api/characters/'+pre.id+'/ghost/seed',{description:'Kopasz, gondoskodó.'})).data.seeded,true);
  assert.equal((await call('/api/characters/'+pre.id+'/ghost/seed',{description:'Más.'})).data.seeded,false,'never overwrites');
  const done=await call('/api/character-orders',{name:'Mag Roli',description:'Kopasz, gondoskodó.',seed:true,pictures:[pic]});
  assert.equal(done.status,201,JSON.stringify(done.data));assert.equal(done.data.character_id,pre.id);
  assert.equal(app.db.prepare("SELECT count(*) n FROM characters WHERE name='Mag Roli'").get().n,1);
  // ChatGPT sees the seed orders; Grok has nothing to write for them.
  const mcp=async(operation,args={})=>{const r=await fetch(origin+'/api/mcp-backgrounds',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+config.token},body:JSON.stringify({operation,arguments:args})});return (await r.json());};
  assert.equal((await mcp('orders_list',{for:'grok'})).open,0);
  assert.equal((await mcp('orders_list',{for:'chatgpt'})).open,2);
  // ChatGPT creates a seed character end to end: order, places, week (unknown places skipped).
  const beach=(await call('/api/locations',{name:'Teszt Strand',kind:'tag'})).data;
  const made2=await mcp('seed_create',{name:'Mag Géza',description:'Hatvanas, pocakos, nyugodt férfi a strandon.',media_id:o.source_pictures[0].media_id,
    places:[{location_id:beach.id,role:'routine'},{location_id:'11111111-1111-4111-8111-111111111111',role:'home'}],
    week:[{day:6,slot:'delutan',location_id:beach.id,activity:'Napozik a strandon.',privacy:'public'},{day:0,slot:'reggel',location_id:'11111111-1111-4111-8111-111111111111'}]});
  assert.equal(made2.seed,true,JSON.stringify(made2).slice(0,300));assert.deepEqual(made2.life,{places_linked:1,week_cells:1,seasonal_cells:0});
  const week=JSON.parse(app.db.prepare('SELECT value FROM application_settings WHERE key=?').get('world:schedule:'+made2.character_id).value);
  assert.deepEqual(week.entries.map(e=>[e.days,e.slot,e.location_id]),[[[6],'delutan',beach.id]]);
  assert.equal((await mcp('orders_list',{for:'chatgpt'})).open,3);
});

test('in play: a character with gaps may improvise, the save point grows his profile and fills his empty week',async t=>{
  const {createMockProvider}=await import('../app/world-ai.mjs');
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-grow-')),root=path.join(base,'media'),dataDir=path.join(base,'data');
  await fs.mkdir(root,{recursive:true});
  const requests=[];
  const provider=createMockProvider(req=>{requests.push(req);
    if(req.system.includes('ÜRES napszakait'))return {cells:[{day:1,slot:'este',place:'Aladár háza',activity:'Otthon gitározik munka után.',privacy:'public'},{day:1,slot:'reggel',place:'Nincs ilyen hely',activity:'x'}]};
    if(req.system.includes('foglalsz össze'))return {title:'Kávé',summary:'Megbeszélték a napot.',character_memory:'Palor kedves volt.',palor_memory:'Aladár hangszerész.',level_delta:0,reason:'',
      profile:[{field:'occupation',text:'Hangszerész egy kis műhelyben',kind:'fact'},{field:'secrets',text:'x titok'}]};
    return {reply:'Szia, Palor!'};});
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-10T09:00:00')});
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const r=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  const mk=async name=>(await call('/api/characters',{name,gender:'férfi'})).data;
  const palor=await mk('Palor'),a=await mk('Teszt Aladár');
  const work=(await call('/api/locations',{name:'Kórház',kind:'tag'})).data,home=(await call('/api/locations',{name:'Aladár háza',kind:'tag'})).data,flat=(await call('/api/locations',{name:'Palor lakása',kind:'tag'})).data;
  await call('/api/world-engine/places',{character_id:a.id,location_id:work.id,role:'work'});
  await call('/api/world-engine/places',{character_id:a.id,location_id:home.id,role:'home'});
  app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+a.id,JSON.stringify({version:1,values:{goals:{value:'Jól élni.',interpretation:'',kind:'hypothesis',source:'teszt',visibility:'creator'}},history:[],proposals:[]}));
  const node=(id,name,parent_id,source_id)=>({id,name,parent_id,kind:'place',source_id,type_ids:[],placed:true,archived:false,order:0,note:'',x:null,y:null});
  await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[node('n-city','Város',null,null),node('n-work','Kórház','n-city',work.id),node('n-home','Aladár háza','n-city',home.id),node('n-flat','Palor lakása','n-city',flat.id)]}}]}));
  await call('/api/play');await call('/api/play/travel',{node_id:'n-work'});
  let conv=(await call('/api/play/talk',{character_id:a.id,opener:true})).data;
  assert.ok(conv.id,JSON.stringify(conv));
  conv=(await call('/api/play/talk',{conversation_id:conv.id,text:'Mivel foglalkozol?'})).data;
  assert.ok(requests.at(-1).user.includes('KIFORRATLAN RÉSZEID'),'he may improvise where his profile is silent');
  void palor;
  const ended=(await call(`/api/play/conversations/${conv.id}/end`,{})).data;
  assert.equal(ended.status,'closed');
  const summaryReq=requests.find(r=>r.system.includes('foglalsz össze'));
  assert.ok(summaryReq.system.includes('"profile"')&&summaryReq.user.includes('PROFILMEZŐK, AMIK BŐVÜLHETNEK'));
  const g=(await call('/api/characters/'+a.id+'/ghost')).data;
  assert.equal(g.values.occupation.value,'Hangszerész egy kis műhelyben.');assert.equal(g.values.secrets,undefined);
  // The week fills in the background: only known places, only empty cells.
  let s=null;for(let i=0;i<40&&!s;i++){await new Promise(r=>setTimeout(r,50));s=app.db.prepare('SELECT value FROM application_settings WHERE key=?').get('world:schedule:'+a.id);}
  assert.ok(s,'schedule written');const entries=JSON.parse(s.value).entries;
  assert.deepEqual(entries.map(e=>[e.days,e.slot,e.location_id]),[[[1],'este',home.id]]);
  assert.equal(JSON.parse(s.value).actor,'profile-growth');
});
