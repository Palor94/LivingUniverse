import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {judgeChoice,pickChoices,playerLines,palorSidePrompt} from '../app/play/suggestions.mjs';
import {CHOICE_RULES} from '../app/play/palor-voice.mjs';

// Owner review 2026-11-24: suggested Palor lines handed the decision back, hedged, ran long and
// sometimes spoke about Palor in the third person. Synthetic characters only.
test('judgeChoice: asks, wrong voice, long, duplicate and stale are dropped; hedging costs',()=>{
  assert.equal(judgeChoice('Dani, mondd meg, mit csináljak most.').drop,'asks');
  assert.equal(judgeChoice('Te döntsd el, mi legyen.').drop,'asks');
  assert.equal(judgeChoice('*Palor halkan közelebb lép*').drop,'voice');
  assert.equal(judgeChoice(Array(26).fill('szó').join(' ')).drop,'long');
  assert.equal(judgeChoice('*a falhoz nyomlak és megcsókollak*',{kept:['*a falhoz nyomlak, megcsókollak*']}).drop,'duplicate');
  assert.equal(judgeChoice('*letérdelek eléd a csempére*',{recent:['*letérdelek eléd a hideg csempére*']}).drop,'stale');
  const plain=judgeChoice('Gyere ide.'),hedged=judgeChoice('Gyere ide, ha akarod.');
  assert.equal(plain.drop,'');assert.equal(hedged.drop,'');assert.ok(hedged.penalty>plain.penalty);
});

test('pickChoices: a narrated move first, bad ones out, never padded with wrong voice',()=>{
  const got=pickChoices(['Gyere ide.','*Palor halkan*','Mondd meg, mit akarsz.','*megfogom a derekad és megfordítalak*','Most én jövök.']);
  assert.deepEqual(got,['*megfogom a derekad és megfordítalak*','Gyere ide.','Most én jövök.']);
  assert.deepEqual(pickChoices(['*Palor néz*','Palor vagyok']),[]);
  assert.deepEqual(pickChoices(['a','b','c']),['a','b','c'],'short plain lines pass unchanged');
});

test('playerLines: typed lines count, picked suggestions do not',()=>{
  const rows=[{speaker:'character',text:'x',choices_json:JSON.stringify(['Választott sor.','Másik.'])},{speaker:'palor',text:'Választott sor.'},
    {speaker:'character',text:'y',choices_json:JSON.stringify(['A.'])},{speaker:'palor',text:'Ezt én írtam.'},{speaker:'palor',text:'.'}];
  assert.deepEqual(playerLines(rows),['Ezt én írtam.']);
});

test('choice rules carry the fixed slots, with heat-dependent examples',()=>{
  assert.match(CHOICE_RULES(true),/\(1\) LÉPÉS[^]*pózváltás, szerepcsere[^]*\(2\) SZÓ[^]*\(3\) CSAVAR/);
  assert.match(CHOICE_RULES(false),/hely, közelség, tevékenység/);
  assert.match(CHOICE_RULES(false),/Egyik se kérdezze meg a másikat/);
});

// Owner 2026-11-30: the partner was inside Palor, the suggestions spoke as if Palor were inside him.
test('a hot scene keeps the sex roles in the suggestions; the side call states them first',()=>{
  assert.match(CHOICE_RULES(true),/SZEREPEK: a szexben ki kibe hatol, ki van felül vagy alul/);
  assert.match(CHOICE_RULES(true),/harmadik személyben a másik tettét írja le[^]*az X tette, nem Palor-é/);
  assert.match(CHOICE_RULES(true),/nem veszi át a másik saját mondatait/);
  // Owner 2026-11-30 (second report): every suggestion is Palor's own act, never the partner's.
  assert.match(CHOICE_RULES(true),/Minden javaslat Palor SAJÁT tette vagy szava, Palor az alanya[^]*ha a másik dugja Palort, Palor tette például a csípője megemelése[^]*nem a behatolás/);
  assert.match(CHOICE_RULES(true),/Szerepcsere csak LÉPÉS lehet, amely ki is mondja a váltást/);
  // Outside a hot scene nothing changes (the language pilot's fixed prompt stays the same).
  assert.doesNotMatch(CHOICE_RULES(false),/SZEREPEK/);
  const side=hot=>palorSidePrompt({partner:'Teszt Béla',hot,transcript:['Palor: *Teszt Béla dugni kezd*']}).system;
  // The side call fills the tracked body state first (play/body-tracker.mjs), then the choices.
  assert.match(side(true),/SZEREPEK:/);assert.match(side(true),/TESTHELYZET-KÖVETÉS: mielőtt a javaslatokat írod, töltsd ki a "body" mezőt/);
  assert.match(side(true),/Csak JSON: \{"body":/);
  assert.doesNotMatch(side(false),/SZEREPEK|"body"/);
});

test('Palor-side suggestion call: replaces the reply suggestions; a bad answer keeps them',async()=>{
  const savedKey=process.env.OPENAI_API_KEY;delete process.env.OPENAI_API_KEY;
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-sugg-')),root=path.join(base,'media'),dataDir=path.join(base,'data');await fs.mkdir(root,{recursive:true});
  const requests=[];let side={choices:[{slot:'lépés',text:'*közelebb lépek és megfogom a karod*'},{slot:'lépés',text:'*Palor leül*'},{slot:'szó',text:'Ma este velem jössz.'},{slot:'szó',text:'Mondd meg, mit akarsz.'},{slot:'csavar',text:'Van egy kulcsom a tetőhöz.'},{slot:'csavar',text:'Gyere.'}]};
  const provider=createMockProvider(req=>{requests.push(req);
    if(req.system.includes('Palor következő lépéseit javaslod'))return side;
    if(req.system.includes('összefoglal'))return {title:'T',summary:'S'};
    return {reply:'Szia, mi újság?',beat:'talk',choices:['Mondd meg, mit akarsz.','Jó.','Na.']};});
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-10T09:00:00')});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+app.server.address().port;
  const call=async(route,body)=>{const r=await fetch(origin+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
  try{
    const mk=async name=>(await call('/api/characters',{name,gender:'férfi'})).data;
    await mk('Palor');const a=await mk('Teszt Aladár');
    const work=(await call('/api/locations',{name:'Erdő',kind:'tag'})).data;
    app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+a.id,JSON.stringify({version:1,values:{goals:{value:'Sétálni.',interpretation:'',kind:'hypothesis',source:'teszt',visibility:'creator'}},history:[],proposals:[]}));
    await call('/api/world-engine/places',{character_id:a.id,location_id:work.id,role:'work'});
    const node=(id,name,parent_id,source_id)=>({id,name,parent_id,kind:'place',source_id,type_ids:[],placed:true,archived:false,order:0,note:'',x:null,y:null});
    await fs.writeFile(path.join(dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r1',approved_head:'r1',revisions:[{id:'r1',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes:[node('n-city','Város',null,null),node('n-work','Erdő','n-city',work.id)]}}]}));
    await call('/api/play/travel',{node_id:'n-work'});
    // Default with the mock AI: one call per turn, the reply's own suggestions, filtered.
    let v=(await call('/api/play/talk',{character_id:a.id,channel:'in_person',text:'Szia!'})).data;
    assert.deepEqual(v.choices,['Jó.','Na.'],'the "asks" suggestion is dropped');
    assert.ok(!requests.some(r=>r.system.includes('Palor következő lépéseit javaslod')));
    assert.equal((await call('/api/play/settings',{palor_suggestions:'bogus'})).status,400);
    assert.equal((await call('/api/play/settings',{palor_suggestions:'separate'})).status,200);
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'Ezt én írtam magamtól.'})).data;
    const sideReq=requests.at(-1);
    assert.match(sideReq.system,/Palor következő lépéseit javaslod/);
    assert.match(sideReq.user,/A JÁTÉKOS SAJÁT SORAI[^]*Ezt én írtam magamtól\./,'the player\'s own typed line is the style model');
    assert.match(sideReq.user,/Teszt Aladár: Szia, mi újság\?/,'the new reply is in the transcript');
    assert.deepEqual(v.choices,['*közelebb lépek és megfogom a karod*','Ma este velem jössz.','Van egy kulcsom a tetőhöz.']);
    // The new client can use the completed turn before the suggestion-only call
    // resolves. Old, non-streaming callers still receive their choices inline.
    const stream=async text=>fetch(origin+'/api/play/talk',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({conversation_id:v.id,text,stream:true,defer_choices:true}),signal:AbortSignal.timeout(6000)});
    const body=(await (await stream('Megmutatod, hol van?')).text()).trim().split('\n').map(l=>JSON.parse(l));
    const completed=body.find(m=>m.done);assert.equal(completed?.pending_choices,true);
    assert.equal(body.at(-1).suggestions.reply_id,completed.done.lines.at(-1).id);
    assert.deepEqual(body.at(-1).suggestions.choices,v.choices);
    const original=side;
    let release;
    side=new Promise(resolve=>{release=resolve;});
    const reader=(await stream('Milyen volt eddig a napod?')).body.pipeThrough(new TextDecoderStream()).getReader();
    let received='';
    try{
      while(!received.includes('"pending_choices":true')){
        const {done,value}=await reader.read();assert.equal(done,false);received+=value;
      }
      side={choices:[]};
      const next=await call('/api/play/talk',{conversation_id:v.id,text:'Van még egy kérdésem.'});
      assert.equal(next.status,200,'the character lock has already been released');
    }finally{release(original);}
    assert.equal((await reader.read()).done,true,'late suggestions do not reach the next turn');
    // A useless side answer keeps the reply's own suggestions.
    side={choices:[{text:'*Palor les*'}]};
    v=(await call('/api/play/talk',{conversation_id:v.id,text:'Na?'})).data;
    assert.deepEqual(v.choices,['Jó.','Na.']);
    side=null;v=(await call('/api/play/talk',{conversation_id:v.id,text:'És?'})).data;
    assert.equal(v.lines.at(-1).text,'Szia, mi újság?','a failed side call never fails the turn');
  }finally{await new Promise(r=>app.server.close(r));app.db.close();if(savedKey!==undefined)process.env.OPENAI_API_KEY=savedKey;await fs.rm(base,{recursive:true,force:true});}
});
