import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {talkTics,talkTicLine,cadenceHint} from '../app/reply-check.mjs';
import {NARRATION_RULE,MOVE_ON_RULE,NARRATED_NOW,GROUP_NARRATION_RULE,NARRATION_FACT} from '../app/play/rules.mjs';
import {prepareIntimacyArc,commitIntimacyArc} from '../app/play/intimacy-arc.mjs';
import {readFileSync} from 'node:fs';

test('explicit player narration survives the model jumping from opening to aftermath',()=>{
  const plan=prepareIntimacyArc({enabled:true,active:true,history:[],cast:[{id:'palor'},{id:'npc'}],playerId:'palor'});
  const spoken=[{id:'npc',text:'Kell egy kis csend.'}];
  const output={phase:'settling',quote:'Kell egy kis csend.'};
  assert.deepEqual(commitIntimacyArc(plan,output,{beat:'after',playerText:'*Elértem a csúcsot.*',spoken}),{phase:'settling',climaxes:['palor']});
  assert.deepEqual(commitIntimacyArc(plan,output,{beat:'after',playerText:'*Nem elélveztem. Félrenézek.*',spoken}),{phase:'settling',climaxes:[]});
  assert.deepEqual(commitIntimacyArc(plan,output,{beat:'after',playerText:'*Majd elértem a csúcsot?*',spoken}),{phase:'settling',climaxes:[]});
  assert.deepEqual(commitIntimacyArc(plan,output,{beat:'after',playerText:'*Elértem a csúcsot?*',spoken}),{phase:'settling',climaxes:[]});
  assert.deepEqual(commitIntimacyArc(plan,output,{beat:'after',playerText:'*Ábel azt mondja: elélveztem.*',spoken}),{phase:'settling',climaxes:[]});
  assert.deepEqual(commitIntimacyArc(plan,output,{beat:'after',playerText:'Te mondtad, hogy elértem a csúcsot.',spoken}),{phase:'settling',climaxes:[]});
});

test('scene flow rules stay reconciled with the consent, focus, pace and summary rules',()=>{
  // Consent (2026-11-10/22): the only stop is a limit written in his profile, once; a mood or earlier ask is not one.
  assert.match(NARRATION_RULE,/profilodban leírt valódi határodat[^.]*egyszer/);
  assert.match(NARRATION_RULE,/korábbi kérésed nem ilyen határ/);
  // Focus rule: "a claim is not a proven event" is scoped to the past/elsewhere.
  assert.match(NARRATION_RULE,/múltról vagy máshol történtekről/);
  // The "Lassíts" pace button outranks moving on.
  assert.match(MOVE_ON_RULE,/Ha Palor lassítást vagy megállást kér, tartsd tiszteletben/);
  assert.match(GROUP_NARRATION_RULE,/megtörtént/);assert.match(NARRATION_FACT,/nem kérés vagy parancs/);
  const src=readFileSync(new URL('../app/play-mode.mjs',import.meta.url),'utf8');
  assert.match(src,/const FACT_RULES='[^\n]*'\+' '\+NARRATION_FACT;/,'save-point summaries carry the narration fact rule');
  assert.match(src,/Palor helyett soha senki nem beszél\. \$\{GROUP_NARRATION_RULE\}/,'group scenes carry the narration rule');
});

// Owner review 2026-11-24 (a long 1:1 scene with a guest went flat): Palor's narration counts as
// what happened, a veto is said once, no wind-down note inside a flirt scene, guests get their own
// repeat guard, and talk-wide tics are named. Synthetic characters only.
const entry=value=>({value,interpretation:'',kind:'hypothesis',source:'teszt',visibility:'creator'});

test('cadence cues distinguish a recurring gesture or direct address from ordinary speech',()=>{
  const lines=['Értem, Palor. *Leülök.*','*Felnézek.* Palor, figyelj.','Igen, Palor! *Intek.*'];
  assert.match(cadenceHint(lines,'Olivér'),/^Olivér .*mozdulatleírás.*nevén szólítottad/s);
  assert.equal(cadenceHint(lines.slice(1)),'');
  assert.equal(cadenceHint([...lines,'Talán.']),'');
  assert.equal(cadenceHint(Array(3).fill('Palor itt maradt.')),'');
});

test('talkTics: a formula repeated across one scene is named, rare phrases are not',()=>{
  const r=['*arcom lángol, hangom rekedten megbicsaklik* Na.','Jó. *arcom lángol* hangom rekedten megbicsaklik','*hangom rekedten megbicsaklik, arcom lángol*','Most *arcom lángol*, hangom rekedten megbicsaklik.','Valami egészen más mondat itt.'];
  assert.deepEqual(talkTics(r),['hangom rekedten megbicsaklik','arcom lángol']);
  assert.equal(talkTics(r.slice(0,3)).length,0,'three is not yet a tic');
  assert.match(talkTicLine(r),/^ISMÉTLŐDŐ FORDULATAID/);
  assert.match(talkTicLine(r,{who:'Teszt Vendel'}),/^Teszt Vendel ebben a jelenetben/);
  assert.equal(talkTicLine([]),'');
});

test('scene flow: narration rule, no forced ending after long talk, guest repeat guard, tics',async()=>{
  const savedKey=process.env.OPENAI_API_KEY;delete process.env.OPENAI_API_KEY;
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-flow-')),root=path.join(base,'media'),dataDir=path.join(base,'data');await fs.mkdir(root,{recursive:true});
  const requests=[];let beat='flirt',n=0,leaving='';
  const provider=createMockProvider(req=>{requests.push(req);
    if(req.system.includes('ideiglenes mellékszereplőt'))return {name:'Teszt Vendel',description:'Negyvenes férfi.',portrait:'A man.'};
    if(req.system.includes('összefoglal'))return {title:'T',summary:'S'};
    n++;return {reply:`*arcom lángol, hangom rekedten megbicsaklik* Válasz ${n}.`,beat,leaving,guests:[{name:'Vendel',text:'*mordul* Hát öcsi, ha nem akarod, várok.'}],choices:['a'+n,'b'+n,'c'+n],scene:'Ketten állnak.'};});
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-10T09:00:00')});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const r=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  try{
    const mk=async name=>(await call('/api/characters',{name,gender:'férfi'})).data;
    const palor=await mk('Palor'),a=await mk('Teszt Aladár');
    const work=(await call('/api/locations',{name:'Erdő',kind:'tag'})).data;
    app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+a.id,JSON.stringify({version:1,values:{goals:entry('Sétálni.')},history:[],proposals:[]}));
    app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+palor.id,JSON.stringify({version:1,values:{appearance_summary:entry('PALOR-KULSO')},history:[],proposals:[]}));
    await call('/api/world-engine/places',{character_id:a.id,location_id:work.id,role:'work'});
    const node=(id,name,parent_id,source_id)=>({id,name,parent_id,kind:'place',source_id,type_ids:[],placed:true,archived:false,order:0,note:'',x:null,y:null});
    await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[node('n-city','Város',null,null),node('n-work','Erdő','n-city',work.id)]}}]}));
    await call('/api/play/travel',{node_id:'n-work'});
    let v=(await call('/api/play/talk',{character_id:a.id,channel:'in_person',text:'Szia!'})).data;
    const first=requests.at(-1);
    assert.ok(first.system.includes(NARRATION_RULE)&&first.system.includes(MOVE_ON_RULE),'both scene-flow rules are in the system message');
    assert.match(first.system,/"scene":"egy rövid mondat, csak tények/);
    assert.match(first.system,/Egyik se kérdezze meg a másikat/);
    v=(await call('/api/play/guests',{conversation_id:v.id,hint:'egy sofőr',portrait:false})).data;
    for(let i=0;i<7;i++)v=(await call('/api/play/talk',{conversation_id:v.id,text:'Mondat '+i})).data;
    let req=requests.at(-1).user;
    assert.ok(v.lines.length>=14);
    assert.doesNotMatch(req,/kezdd el lezárni/,'no wind-down inside a flirt scene');
    assert.match(req,/ISMÉTLŐDŐ FORDULATAID[^\n]*megbicsaklik/);
    assert.doesNotMatch(req,/NYITÁS:[^\n]*Hát öcsi/,"a guest's lines are not his own openings");
    assert.match(req,/A csatlakozottaknak saját akaratuk/);
    assert.match(req,/Teszt Vendel utolsó sorai/);
    assert.match(req,/Teszt Vendel ebben a jelenetben már sokszor/);
    assert.ok(!req.includes(NARRATED_NOW),'no narration note for a plain line');
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'*Vendel mögém lép.* Gyere.'})).data;
    assert.ok(requests.at(-1).user.includes(NARRATED_NOW),'narration between asterisks is named as happened');
    // Returning to small talk does not turn transcript length into a deadline.
    beat='talk';v=(await call('/api/play/talk',{conversation_id:v.id,text:'Na és?'})).data;
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'Hogy vagy?'})).data;
    assert.ok(v.lines.length>=14);
    assert.doesNotMatch(requests.at(-1).user,/kezdd el lezárni|hosszúra nyúlt/,'ordinary long talk remains open without an automatic wind-down cue');
    assert.equal(v.leaving,undefined,'length alone supplies no leaving reason');
    assert.match(requests.at(-1).system,/"leaving": ha most magadtól le akarod zárni a beszélgetést/,'the character still has a voluntary leaving affordance');
    leaving='El kell indulnom a megbeszélt találkozóra.';
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'Mi a következő programod?'})).data;
    assert.equal(v.leaving,leaving,'a character-authored reason still reaches the player after a long scene');
  }finally{await new Promise(r=>app.server.close(r));app.db.close();if(savedKey!==undefined)process.env.OPENAI_API_KEY=savedKey;await fs.rm(base,{recursive:true,force:true});}
});

test('intimate mode persists preference-led progression, supports undo and can stop without the provider',async()=>{
  const savedKey=process.env.OPENAI_API_KEY;delete process.env.OPENAI_API_KEY;
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-auto-')),root=path.join(base,'media'),dataDir=path.join(base,'data');await fs.mkdir(root,{recursive:true});
  const requests=[];let flag=false,beat='flirt',reply='Gyere.',arc=null,unavailable=false;
  const provider=createMockProvider(req=>{requests.push(req);if(unavailable)throw Error('fixture unavailable');if(req.system.includes('összefoglal'))return {title:'T',summary:'S'};return {reply,beat,intimate:flag,intimacy_arc:arc,choices:['a','b','c']};});
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-10T09:00:00')});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const r=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  const ASK=/"intimate":true, ha a jelenet a te válaszod után/;
  try{
    const mk=async name=>(await call('/api/characters',{name,gender:'férfi'})).data;
    const palor=await mk('Palor'),a=await mk('Teszt Aladár');
    const work=(await call('/api/locations',{name:'Erdő',kind:'tag'})).data;
    app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+a.id,JSON.stringify({version:1,values:{goals:entry('Sétálni.'),intimacy:entry('Kivárja, hogy a másik kezdeményezzen.'),sexual_hand_use:entry('Fontos neki, hogy fogják a kezét.')},history:[],proposals:[]}));
    await call('/api/world-engine/places',{character_id:a.id,location_id:work.id,role:'work'});
    const node=(id,name,parent_id,source_id)=>({id,name,parent_id,kind:'place',source_id,type_ids:[],placed:true,archived:false,order:0,note:'',x:null,y:null});
    await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[node('n-city','Város',null,null),node('n-work','Erdő','n-city',work.id)]}}]}));
    await call('/api/play/travel',{node_id:'n-work'});
    // First meetings can progress, but a greeting stays ordinary.
    let v=(await call('/api/play/talk',{character_id:a.id,channel:'in_person',text:'Szia!'})).data;
    assert.match(requests.at(-1).user,ASK);assert.equal(v.mode,'normal');
    assert.doesNotMatch(requests.at(-1).user,/saját preferenciái|fogják a kezét/);
    await call(`/api/play/conversations/${v.id}/end`,{});
    app.db.prepare('INSERT INTO world_relationship_levels VALUES(?,?,?,?) ON CONFLICT DO UPDATE SET level=excluded.level').run(a.id,palor.id,1,'x');
    v=(await call('/api/play/talk',{character_id:a.id,channel:'in_person',text:'Szia megint!'})).data;
    assert.match(requests.at(-1).user,ASK,'closeness allows it: the reply is asked');assert.equal(v.mode,'normal');
    assert.match(requests.at(-1).user,/Teszt Aladár saját preferenciái:[\s\S]*fogják a kezét/);
    const saved=()=>JSON.parse(app.db.prepare('SELECT memo_json FROM play_conversations WHERE id=?').get(v.id).memo_json).intimacy_arc;
    const progress=()=>{const {phase,climaxes}=saved();return {phase,climaxes};};
    flag=true;beat='sex';
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'*megcsókollak és levetkőzünk*'})).data;
    assert.equal(v.mode,'intimate','the scene became sexual: intimate mode');assert.equal(v.lines.at(-1).beat,'sex','the full beats count at once');
    assert.deepEqual(progress(),{phase:'building',climaxes:[]});
    const firstDirection=saved().directions[0];
    assert.match(requests.at(-1).user,/Figyelmi irány:/);
    reply='Elértem a csúcsot.';arc={phase:'peak',quote:reply,climaxes:[{id:a.id,quote:reply},{id:palor.id,quote:reply}]};
    v=(await call('/api/play/talk',{conversation_id:v.id,pace:'slower'})).data;
    assert.deepEqual(progress(),{phase:'building',climaxes:[]});
    assert.deepEqual(saved().directions,[firstDirection]);
    assert.doesNotMatch(requests.at(-1).user,/Figyelmi irány:/);
    assert.match(requests.at(-1).user,/Palor lassítást kért/);
    assert.doesNotMatch(requests.at(-1).user,/Bonts ki egyetlen közös mozzanatot/);
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'Itt vagyok.'})).data;
    assert.match(requests.at(-1).user,/building – Bonts ki egyetlen közös mozzanatot/);
    assert.deepEqual(progress(),{phase:'peak',climaxes:[a.id]});
    const secondDirection=saved().directions[1];
    assert.ok(secondDirection);assert.notEqual(secondDirection,firstDirection);
    const undo=await call(`/api/play/conversations/${v.id}/turn`,{action:'undo',request_key:'undo_peak_fixture',expected_reply_id:v.last_turn.reply_id});
    assert.equal(undo.status,200);assert.deepEqual(progress(),{phase:'building',climaxes:[]});
    assert.deepEqual(saved().directions,[firstDirection]);
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'Itt vagyok.'})).data;
    assert.deepEqual(saved().directions,[firstDirection,secondDirection]);
    beat='after';reply='*Kifújom a levegőt, és egy pillanatig csöndben maradok.*';arc={phase:'settling',quote:reply};
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'Maradok melletted.'})).data;
    assert.match(requests.at(-1).user,/csúcsig: Teszt Aladár/);assert.equal(saved().phase,'settling');
    assert.equal(v.mode,'intimate');assert.equal(v.lines.at(-1).beat,'after');
    beat='talk';reply='Visszaülnék az asztalhoz.';arc={phase:'closed',quote:reply};
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'Kérsz vizet?'})).data;
    assert.match(requests.at(-1).user,/pihegés/);assert.equal(saved().phase,'closed');assert.equal(v.mode,'normal');
    beat='undress';reply='Gyere.';arc=null;
    v=(await call('/api/play/talk',{conversation_id:v.id,intimate:true,text:'Közelebb ülök.'})).data;
    assert.deepEqual(progress(),{phase:'opening',climaxes:[]});assert.equal(v.mode,'intimate');
    assert.equal(saved().directions.length,1,'a new encounter starts a new cue rotation');
    unavailable=true;
    const callsBeforeStop=requests.length;
    v=(await call('/api/play/talk',{conversation_id:v.id,pace:'stop'})).data;
    assert.equal(v.mode,'normal');assert.equal(saved().phase,'closed');assert.equal(v.lines.at(-1).beat,'talk');
    assert.equal(requests.length,callsBeforeStop);assert.equal(v.lines.at(-1).text,'*Megállok.*');
    unavailable=false;
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'Jó volt.'})).data;
    assert.equal(v.mode,'normal','after the stop button it does not re-enter by itself');
    assert.doesNotMatch(requests.at(-1).user,ASK);
  }finally{await new Promise(r=>app.server.close(r));app.db.close();if(savedKey!==undefined)process.env.OPENAI_API_KEY=savedKey;await fs.rm(base,{recursive:true,force:true});}
});

test('reply guard: a repeating reply gets one rewrite; off by default with the mock AI',async()=>{
  const savedKey=process.env.OPENAI_API_KEY;delete process.env.OPENAI_API_KEY;
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-guard-')),root=path.join(base,'media'),dataDir=path.join(base,'data');await fs.mkdir(root,{recursive:true});
  const requests=[];let rewrite={reply:'*a hajadba túrok* Most te jössz, fordulj meg szépen.',beat:'flirt',choices:['a','b','c']};
  const SAME='*arcom lángol, hangom rekedten megbicsaklik* Ne, Palor. Azt mondtam, maradj lent és szopj tovább.';
  const provider=createMockProvider(req=>{requests.push(req);if(req.system.includes('összefoglal'))return {title:'T',summary:'S'};
    if(req.user.includes('JAVÍTÁS: az előző változatod'))return rewrite;return {reply:SAME,beat:'flirt',choices:['a','b','c']};});
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-10T09:00:00')});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const r=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  try{
    const mk=async name=>(await call('/api/characters',{name,gender:'férfi'})).data;
    await mk('Palor');const a=await mk('Teszt Aladár');
    const work=(await call('/api/locations',{name:'Erdő',kind:'tag'})).data;
    app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+a.id,JSON.stringify({version:1,values:{goals:entry('Sétálni.')},history:[],proposals:[]}));
    await call('/api/world-engine/places',{character_id:a.id,location_id:work.id,role:'work'});
    const node=(id,name,parent_id,source_id)=>({id,name,parent_id,kind:'place',source_id,type_ids:[],placed:true,archived:false,order:0,note:'',x:null,y:null});
    await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[node('n-city','Város',null,null),node('n-work','Erdő','n-city',work.id)]}}]}));
    await call('/api/play/travel',{node_id:'n-work'});
    let v=(await call('/api/play/talk',{character_id:a.id,channel:'in_person',text:'Szia!'})).data;
    for(let i=0;i<4;i++)v=(await call('/api/play/talk',{conversation_id:v.id,text:'Sor '+i})).data;
    assert.ok(!requests.some(r=>r.user.includes('JAVÍTÁS')),'off with the mock AI unless switched on');
    assert.equal((await call('/api/play/settings',{reply_guard:'bogus'})).status,400);
    assert.equal((await call('/api/play/settings',{reply_guard:'on'})).status,200);
    const before=requests.length;
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'Gyere.'})).data;
    assert.equal(requests.length-before,2,'exactly one rewrite');
    assert.match(requests.at(-1).user,/JAVÍTÁS: az előző változatod ismétlés volt \(szinte ugyanaz/);
    assert.equal(v.lines.at(-1).text,rewrite.reply,'the fresh version is kept');
    // A rewrite that is no better: the first version stays, still only one extra call.
    rewrite={reply:SAME,beat:'flirt',choices:['a','b','c']};const n=requests.length;
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'És?'})).data;
    assert.equal(requests.length-n,2);assert.equal(v.lines.at(-1).text,SAME);
  }finally{await new Promise(r=>app.server.close(r));app.db.close();if(savedKey!==undefined)process.env.OPENAI_API_KEY=savedKey;await fs.rm(base,{recursive:true,force:true});}
});
