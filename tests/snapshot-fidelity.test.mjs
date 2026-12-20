import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {visualProfile,visualInstructions} from '../app/visual-profile.mjs';
import {factsHtml} from '../app/public/visual-profile.js';
import {installSceneImages} from '../app/scene-images.mjs';
import {installPlayImageWorker} from '../app/play-image-worker.mjs';
import {portraitKey} from '../app/play/portrait-index.mjs';
import {createPoseGuides} from '../app/pose-guides.mjs';
import {saveLineFrame} from '../app/play/line-frames.mjs';
import {scenePrompt} from '../app/figure-prompts.mjs';
import {buildProviderPrompt} from '../app/provider-prompt.mjs';

const profile=(value,canon='')=>visualProfile(sql=>sql.includes('application_settings')?
  {value:JSON.stringify({values:{appearance_detail:{kind:'fact',visibility:'creator',value},
    diary:{kind:'fact',visibility:'creator',value:'Szeplős arc. Magasság 231 cm.'}}})}:
  sql.includes('FROM canon')?{appearance:canon}:null,'a');
test('only stated, per-person traits and relative scale supplement the approved appearance',()=>{
  const first=profile('184 cm magas, 86 kg. Sportos testalkat. Kék szem, barna haj. Rövid szakáll, erős mellkasszőrzet, széles állkapocs. '+
    'Ovális arca, egyenes orra, vastag szemöldöke, mandulavágású szeme. Rövid, hullámos haj. Magas hajvonal. Előreugró has. Tetoválás a bal alkarján. Bizalmas. [Javaslat] Ősz haj.',
    'Kerek arc. Hosszú szakáll.');
  const second=profile('Magasság 1,70 m. Keskeny arc. Talán fekete haj. Nem szőrös mellkas. Vékony bajusz.');
  const get=(k)=>first.facts[k]?.value;
  assert.deepEqual(['face','jaw','nose','brows','eyeShape','hairLength','hairTexture','hairline','beard','chestHair','abdomen','tattoo'].map(get),
    ['oval','wide','straight','thick','almond','short','wavy','high','short','dense','projecting','left forearm']);
  assert.equal(first.facts.face.source,'creator');
  assert.ok(first.conflicts.includes('face')&&first.conflicts.includes('beard'));
  const text=visualInstructions([first,second].map((visual_profile,i)=>({slot:i+1,visual_profile})));
  assert.match(text,/Slot 1[^\n]*jaw wide/);
  assert.match(text,/Slot 2[^\n]*moustache thin/);
  assert.match(text,/14 cm taller/);
  assert.doesNotMatch(text,/Bizalmas|231|freckle|black|grey|diary|creator|round|long beard/);
  assert.equal(second.facts.chestHair,undefined);
  assert.match(factsHtml(first,String),/Állkapocs · széles/);
  assert.doesNotMatch(factsHtml(first,String),/undefined|left forearm/);
  assert.doesNotMatch(visualInstructions([{slot:1,visual_profile:first}]),/taller/);
});

test('conflicting or speculative details, private prose and internal anatomy never become traits',()=>{
  const p=profile('Kerek arc. Ovális arc. Heg talán a bal arcán. Nem rövid szakáll. Szemöldök ismeretlen. Titok. Szájüreg hossza 8 cm. [Hipotézis] Szőke haj.');
  assert.deepEqual(p.facts,{});
  assert.equal(visualInstructions([{slot:1,visual_profile:p}]),'');
});

test('English profile fields stay scoped to the feature, even with multiple adjectives or a negation',()=>{
  const values=Object.fromEntries(Object.entries({hair_style:'short, curly',eye_color:'dark brown',eye_shape:'almond',
    build:'muscular',beard:'trimmed',jaw:'square',nose:'straight',appearance_detail:'no bald spots. Maybe a tattoo.'})
    .map(([k,value])=>[k,{kind:'fact',value,visibility:'public'}]));
  const p=visualProfile(sql=>sql.includes('application_settings')?{value:JSON.stringify({values})}:null,'a');
  assert.deepEqual(Object.fromEntries(Object.entries(p.facts).map(([k,v])=>[k,v.value])),
    {hairLength:'short',hairTexture:'curly',eyes:'dark brown',eyeShape:'almond',build:'muscular',beard:'trimmed',jaw:'square',nose:'straight'});
});

test('five full profiles fit a long conversation without dropping facts, names, reference roles or staging',()=>{
  const prose='184 cm magas, 86 kg. Sportos testalkat. Kék szem, barna haj. Rövid szakáll, erős mellkasszőrzet, széles állkapocs. '+
    'Ovális arca, egyenes orra, vastag szemöldöke, mandulavágású szeme. Rövid, hullámos haj. Magas hajvonal. Előreugró has. Tetoválás a bal alkarján.';
  const bindings=Array.from({length:5},(_,i)=>({slot:i+1,name:'Teszt Elek '+i,appearance:prose.repeat(4),useReferences:true,visual_profile:profile(prose),
    references:[{role:'face',input_index:2*i+1},{role:'body',input_index:2*i+2}]}));
  const [p,c,...companions]=bindings,description='A'.repeat(1400),staging='B'.repeat(400);
  const shot=scenePrompt({palor:p.name,name:c.name,stage:'intimate',place:'Cafe',path:'Cafe',palorAppearance:p.appearance,
    appearance:c.appearance,companions,talk:{beat:'talk',lines:[{text:'Speech.'}],description,staging}});
  const facts=visualInstructions(bindings),scene=shot.prompt+'\n'+facts;
  const policyPrompt='P'.repeat(80);
  const prompt=buildProviderPrompt({policyPrompt,bindings,scene,limit:5800});
  assert.ok(prompt&&prompt.length<=5800);
  assert.ok(prompt.startsWith(policyPrompt)&&prompt.includes(description)&&prompt.includes(staging)&&prompt.includes(facts));
  for(const person of bindings){
    const line=prompt.split('\n').find(l=>l.startsWith('Character slot '+person.slot));
    assert.ok(line.includes(person.name));
    for(const ref of person.references)assert.ok(line.includes('Image '+ref.input_index)&&line.includes(ref.role));
  }
  assert.equal(buildProviderPrompt({policyPrompt,bindings,scene:scene+'x'.repeat(2000),limit:5800}),null);
});

function setup(t,{prewarm,describeTalk,refs,portraitIndex}={}){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT);
    CREATE TABLE play_conversations(id TEXT,character_id TEXT,location_id TEXT,channel TEXT,mode TEXT,rewound_at TEXT,slot TEXT,memo_json TEXT);
    CREATE TABLE active_play_lines(id TEXT,conversation_id TEXT,speaker TEXT,text TEXT);
    CREATE TABLE play_line_meta(line_id TEXT,beat TEXT);
    CREATE TABLE canon(id TEXT,character_id TEXT,appearance TEXT);
    CREATE TABLE characters(id TEXT,name TEXT,appearance TEXT);
    CREATE TABLE locations(id TEXT,name TEXT);
    CREATE TABLE play_line_frames(line_id TEXT PRIMARY KEY,state_json TEXT);
    CREATE TABLE play_line_picture(line_id TEXT, description TEXT);
    CREATE TABLE character_sprites(id TEXT,character_id TEXT,outfit TEXT,expression TEXT,sha256 TEXT,width INT,height INT,size INT,missing INT);
    CREATE TABLE sprite_rejections(sprite_id TEXT,sha256 TEXT);
    CREATE TABLE image_generation_runs(id TEXT,request_key TEXT);
    INSERT INTO play_conversations VALUES('c1','b','loc','in_person','pair',NULL,'nappal','{}');
    INSERT INTO active_play_lines VALUES('l1','c1','character','Private spoken words');
    INSERT INTO play_line_meta VALUES('l1','talk');
    INSERT INTO locations VALUES('loc','Cafe');`);
  const one=(sql,...a)=>db.prepare(sql).get(...a),all=(sql,...a)=>db.prepare(sql).all(...a),run=(sql,...a)=>db.prepare(sql).run(...a);
  for(const id of ['a','b']){
    run('INSERT INTO canon VALUES(?,?,?)','rev-'+id,id,id==='a'?'184 cm magas.':'170 cm magas.');
    run('INSERT INTO characters VALUES(?,?,?)',id,id.toUpperCase(),'');
    for(const [o,e] of [['dressed','alap'],['shirtless','alap'],['shirtless','mosoly'],['swimwear','mosoly']])
      run('INSERT INTO character_sprites VALUES(?,?,?,?,?,100,100,100,0)',id+o+e,id,o,e,'b'.repeat(64));
  }
  const frame={location_id:'loc',place:'Cafe',palor_id:'a',members:['b'],slot:'nappal',clothing:{people:[
    {id:'b',coverage:{upper_body:'bare',lower_body:'covered'},items:[]},
    {id:'a',coverage:{upper_body:'covered',lower_body:'covered'},items:[]}]},expressions:{b:'mosoly'}};
  const save=()=>run("INSERT OR REPLACE INTO play_line_frames VALUES('l1',?)",JSON.stringify(frame));
  save();
  const palor=()=>({id:'a',name:'A'}),target={target:'snapshot',character_id:'b',conversation_id:'c1',location_id:'loc',line_id:'l1'};
  const scenes=installSceneImages({one,all,run,db,root:process.cwd(),locationTree:{load:async()=>({byLocation:new Map()})},palor,
    stageOf:()=>'intimate',describeTalk:describeTalk||async function(){return {scene:'They are together.',refused:false};}});
  const ref=refs||(id=>[{role:'face',media_id:id+'1'},{role:'body',media_id:id+'2'}]);
  const worker=(max_references=7,poseGuides=null)=>installPlayImageWorker({one,all,run,
    imageGeneration:{prewarm,capabilities:()=>({providers:[{provider:'sogni',max_references}]})},playMode:scenes,
    origin:{everydayReferences:ref,allowedReferences:ref},palor,poseGuides,portraitIndex});
  return {frame,save,worker,run,target};
}

test('portrait evidence selects the same crop in preview, prewarm and the order, never entering a provider binding',async t=>{
  const refs=id=>['e','f'].map(k=>({media_id:id+k,sha256:k.repeat(64),role:'face'}));
  const entries={};
  for(const id of ['a','b']){
    const [first,better]=refs(id).map(r=>portraitKey(id,'rev-'+id,r));
    entries[first]={state:'multiple'};
    entries[better]={state:'clear',px:150,confidence:.92,side:.04,scores:{}};
  }
  let warm;
  const {worker,target}=setup(t,{refs,portraitIndex:entries,prewarm:async(k,c)=>{warm=c;}});
  const w=worker(),preview=await w.context(target),order=await w.context(target,{describe:true,requestKey:'x'});
  assert.deepEqual(order.characters.map(c=>c.reference_ids),[['af'],['bf']]);
  assert.deepEqual(preview.characters,warm);assert.deepEqual(order.characters,warm);
  assert.ok(preview.visual_inputs.every(v=>v.face_guidance.changed&&v.face_guidance.checked===1));
  assert.doesNotMatch(JSON.stringify(order.characters),/guidance|confidence|scores/);
  assert.doesNotMatch(order.brief.prompt,/guidance|confidence|scores/);
});

test('snapshot uses the chosen line’s outfit and expression per ID, with face and body references first',async t=>{
  const {frame,save,worker,run,target}=setup(t);
  const refs=async limit=>(await worker(limit).context(target)).characters;
  const picks=async()=> (await refs(6)).map(b=>b.sprite_references?.[0]?.sprite_id);
  assert.deepEqual(await picks(),['adressedalap','bshirtlessmosoly']);
  assert.deepEqual((await refs(4)).map(c=>c.reference_ids),[['a1','a2'],['b1','b2']]);
  assert.ok((await refs(4)).every(c=>!c.sprite_references));
  frame.clothing.people[0].items=[{slot:'bottom',name:'úszónadrág',state:'worn'}];save();
  assert.deepEqual(await picks(),['adressedalap','bswimwearmosoly']);
  run("INSERT INTO sprite_rejections VALUES('bswimwearmosoly',?)",'b'.repeat(64));
  assert.deepEqual(await picks(),['adressedalap',undefined]);
});

test('a dressed-only fallback supplies identity, not clothing, to a sprite-only actor',async t=>{
  const {worker,run,target}=setup(t,{refs:()=>[]});
  run("DELETE FROM character_sprites WHERE character_id='b' AND outfit<>'dressed'");
  const q=await worker().context(target,{describe:true});
  assert.equal(q.characters[1].sprite_references[0].sprite_id,'bdressedalap');
  assert.equal(q.visual_inputs[1].identity_only,true);
  assert.match(q.brief.prompt,/slot 2.*identity only/i);
  assert.match(q.brief.prompt,/B — smiling, torso bare/);
  assert.doesNotMatch(q.brief.prompt,/sensual and close|Private spoken/);
});

test('a legacy scene can remove an optional dressed figure without authorizing any new reference',async t=>{
  let description='B is shirtless, while A holds a cup.';
  const {worker,run,target}=setup(t,{describeTalk:async()=>({scene:description,refused:false})});
  run('DELETE FROM play_line_frames');
  const picks=async describe=>(await worker().context(target,{describe})).characters.map(c=>c.sprite_references?.[0]?.sprite_id);
  assert.deepEqual(await picks(false),['adressedalap','bdressedalap']);
  assert.deepEqual(await picks(true),['adressedalap',undefined]);
  description='Both men stand by the water in swim trunks.';
  assert.deepEqual(await picks(true),[undefined,undefined]);
  description='B is not shirtless. A wears a polo shirt.';
  assert.deepEqual(await picks(true),['adressedalap','bdressedalap']);
});

test('one detected face does not make an uncropped shared frame a better reference than an approved crop',async t=>{
  const refs=id=>['face','body'].flatMap(role=>[
    {media_id:id+role,role},
    {media_id:id+role,role,reference_id:id+role+'-crop',crop:{x:.5,y:0,w:.5,h:1}}
  ]);
  const {worker,run,target}=setup(t,{refs});
  run('CREATE TABLE depictions(media_id TEXT,character_id TEXT)');
  run('CREATE TABLE identity_faces(media_id TEXT,method TEXT,det_score REAL,face_px INTEGER)');
  for(const id of ['a','b'])for(const role of ['face','body']){
    const mid=id+role;
    run('INSERT INTO identity_faces VALUES(?,?,?,?)',mid,'test',.96,120);
    run('INSERT INTO depictions VALUES(?,?)',mid,id);
    if(id==='a')run('INSERT INTO depictions VALUES(?,?)',mid,'b');
  }
  const selected=await worker().context(target);
  assert.deepEqual(selected.characters.map(b=>b.reference_ids),[['aface-crop','abody-crop'],['bface','bbody']]);
});

test('local reference reads overlap the description only for an authorized snapshot and finish before context returns',async t=>{
  const log=[];
  let release;
  const {worker,target}=setup(t,{prewarm:async(key,characters)=>{
    assert.equal(key,'selected-key');
    assert.equal(characters[1].sprite_references[0].sprite_id,'bshirtlessmosoly');
    log.push('read');await new Promise(r=>{release=r;});log.push('ready');
  },describeTalk:async()=>{log.push('describe');release?.();return {scene:'Two adults.',refused:false};}});
  await worker().context(target);
  assert.deepEqual(log,[]);
  await worker().context(target,{describe:true,requestKey:'selected-key'});
  assert.deepEqual(log,['read','describe','ready']);
});

test('gaze and hands are frozen by actor ID, discarded on correction and omit quotes and absent participants',async t=>{
  const {worker,run,target,frame}=setup(t);
  const scene_state={spatial:{a:{gaze:'szemébe néz',gaze_id:'b',left:'támasz',left_surface:'asztal',
    quote:'private',right:'simogat',right_target:'váll',right_id:'b'},b:{gaze:'felé néz',gaze_id:'missing'},missing:{posture:'áll'}}};
  const save=body=>saveLineFrame(run,'l1',{...frame,body,scene_state,guests:[],k:frame,here:frame,visual:{clothing:frame.clothing,picture_description:'Saved.'}});
  save(null);
  const prompt=async()=>(await worker().context(target,{describe:true})).brief.prompt;
  const first=await prompt();
  assert.match(first,/A — making eye contact with B, left hand on table, right hand stroking B's shoulder/);
  assert.doesNotMatch(first,/private|missing|undefined/i);
  save({owner:{text:'New position'}});
  assert.doesNotMatch(await prompt(),/eye contact|hand on table|shoulder/);
});

test('the structured pose reaches the scene, without raw dialogue, and a correction overrides it',async t=>{
  const {frame,save,worker,run,target}=setup(t);
  frame.body={people:[{id:'a',name:'A',posture:'áll'},{id:'b',name:'B',posture:'előrehajol'}],
    acts:[{by:'a',to:'b',by_name:'A',to_name:'B',act:'behatol'}]};save();
  run("UPDATE play_line_meta SET beat='sex'");
  const prompt=async()=>(await worker().context(target,{describe:true})).brief.prompt;
  assert.match(await prompt(),/B bends forward/);
  assert.doesNotMatch(await prompt(),/Private spoken words/);
  frame.body.owner={text:'Kézi javítás'};save();
  assert.doesNotMatch(await prompt(),/bends forward/);
});

test('everyday staging gets a fitted, named guide only on supported evidence and available reference slots',async t=>{
  const {frame,save,worker,target}=setup(t);
  const dataDir=await mkdtemp(path.join(os.tmpdir(),'lu-conversation-'));
  t.after(()=>rm(dataDir,{force:true,recursive:true}));
  const guides=createPoseGuides({dataDir,render:async svg=>Buffer.from(svg)});
  frame.body={people:[{id:'b',name:'B',posture:'ül',relative:'szemben'},{id:'a',name:'A',posture:'áll'}],acts:[]};save();
  const prepare=async limit=>(await worker(limit,guides).context(target,{describe:true})).brief.guide;
  const actual=await prepare(7);
  assert.equal(actual?.position.method,'conversation-staging-v1');
  assert.deepEqual(actual.labels,['A','B']);
  const other=await guides.guide(frame.body,{a:'A',b:'B'},{a:{height:170},b:{height:184}});
  assert.notEqual(other.sha256,actual.sha256);
  assert.equal(await prepare(4),undefined);
  frame.body.people[0].relative='';save();
  assert.equal(await prepare(7),undefined);
  frame.body.people[0].relative='szemben';frame.body.owner={text:'Kézi javítás'};save();
  assert.equal(await prepare(7),undefined);
});
