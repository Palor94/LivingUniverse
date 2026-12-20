import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createMediaDirector,imageSize} from '../app/media-director.mjs';
import {createPlayScenes} from '../app/play/scenes.mjs';

// Synthetic catalogue: two characters (A, B), a third (C), one place, labelled media.
function setup({adult=true,hashes=false}={}){
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE characters(id TEXT PRIMARY KEY,name TEXT);
    CREATE TABLE media(id TEXT PRIMARY KEY,relative_path TEXT,kind TEXT);
    CREATE TABLE media_hidden(media_id TEXT PRIMARY KEY);
    CREATE VIEW active_media AS SELECT m.* FROM media m WHERE NOT EXISTS(SELECT 1 FROM media_hidden h WHERE h.media_id=m.id);
    CREATE TABLE depictions(media_id TEXT,character_id TEXT);
    CREATE TABLE tag_groups(id TEXT,name TEXT);CREATE TABLE structured_tags(id TEXT,group_id TEXT,name TEXT);
    CREATE TABLE media_tags(media_id TEXT,tag_id TEXT);CREATE TABLE locations(id TEXT,name TEXT,tag_id TEXT);
    CREATE TABLE media_locations(media_id TEXT,location_id TEXT);CREATE TABLE media_location_links(media_id TEXT,location_id TEXT);
    CREATE TABLE play_content(media_id TEXT PRIMARY KEY,level TEXT,set_at TEXT);
    CREATE TABLE play_asset_sources(media_id TEXT PRIMARY KEY,target TEXT);
    CREATE TABLE world_review_sources(id TEXT,media_id TEXT,raw_json TEXT${hashes?',source_sha256 TEXT':''});
    CREATE TABLE world_review_documents(source_id TEXT,document_json TEXT);`);
  const one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),run=(s,...a)=>db.prepare(s).run(...a);
  run("INSERT INTO characters VALUES('A','Aba'),('B','Bandi'),('C','Csaba')");
  run("INSERT INTO tag_groups VALUES('g','Setting & location'),('k','Kép típusa')");
  run("INSERT INTO structured_tags VALUES('t-room','g','Feri háza - Hálószoba'),('t-town','g','Feri háza - Konyha'),('t-col','k','Kollázs')");
  run("INSERT INTO locations VALUES('l-room','Feri háza - Hálószoba','t-room'),('l-kitchen','Feri háza - Konyha','t-town'),('l-house','Feri háza','t-house')");
  const media=(id,cast,{kind='image',ai=null,owner=null,tags=[],people=null,desc='',rel=null,framing=null,region=null}={})=>{
    run('INSERT INTO media VALUES(?,?,?)',id,rel||id+'.png',kind);for(const c of cast)run('INSERT INTO depictions VALUES(?,?)',id,c);for(const t of tags)run('INSERT INTO media_tags VALUES(?,?)',id,t);
    if(ai||desc||people||framing){run('INSERT INTO world_review_sources(id,media_id,raw_json) VALUES(?,?,?)','s'+id,id,JSON.stringify({world_details:{content:{level:ai},camera:{framing}},description:{hu:desc}}));
      run('INSERT INTO world_review_documents VALUES(?,?)','s'+id,JSON.stringify({participants:Array.from({length:people||cast.length},(_,i)=>({id:'p'+i,character_id:region&&i===0?cast[0]:null,region:region&&i===0?region:null}))}));}
    if(owner)run("INSERT INTO play_content VALUES(?,?,'x')",id,owner);
  };
  media('ab-sex-room',['A','B'],{ai:'sexual_activity',tags:['t-room'],desc:'Ágyban a hálószobában'});
  media('ab-sex-elsewhere',['A','B'],{ai:'sexual_activity'});
  media('ab-everyday-room',['A','B'],{ai:'non_intimate',tags:['t-room']});
  media('abc-sex-room',['A','B','C'],{ai:'sexual_activity',tags:['t-room']});
  media('a-nude',['A'],{ai:'nudity'});
  media('a-unknown',['A']);
  media('a-video',['A'],{kind:'video'});
  media('a-everyday',['A'],{ai:'non_intimate',desc:'Kávézik a konyhában'});
  media('a-labelled',['A'],{ai:'sexual_activity',owner:'non_intimate'});
  media('a-collage',['A'],{ai:'non_intimate',tags:['t-col']});
  let isAdult=adult;
  const d=createMediaDirector({db,one,all,run,root:null,adult:()=>isAdult});
  return {d,db,one,run,media,setAdult:v=>{isAdult=v;}};
}

test('caption overlays preserve owner bindings, expose directed roles and ignore uncertain replacements',async()=>{
  const {d,db,media,run}=setup({hashes:true});
  try{
    media('bound',['A','B'],{ai:'sexual_activity',desc:'Régi leírás'});
    run('UPDATE world_review_sources SET source_sha256=? WHERE id=?','hash','sbound');
    run('UPDATE world_review_documents SET document_json=? WHERE source_id=?',JSON.stringify({identity_reviewed:true,participants:[{id:'p1',character_id:'A',identity_state:'reviewed',description:'Bal oldalon',region:null},{id:'p2',character_id:'B',identity_state:'reviewed',description:'Jobb oldalon',region:null}]}),'sbound');
    const raw={description:{hu:'Két férfi az ágyon, orális szex látható.'},world_details:{content:{level:'sexual_activity',uncertain:false}},scene_details:{participants:[{id:'p2',screen_position:{hu:'Bal oldalon'}},{id:'p1',screen_position:{hu:'Jobb oldalon'}}],activities:[{id:'a1',uncertain:false,visibility:'visible',roles:[{participant_id:'p2',role:'giving_oral',uncertain:false},{participant_id:'p1',role:'receiving_oral',uncertain:false}]}]}};
    run('INSERT INTO media_scene_captions VALUES(?,?,?,?,?,?,?,?)','cap1','bound','hash',null,null,JSON.stringify(raw),'{}','now');
    const get=async(acts=[])=>(await d.pick({panel:'scene',characters:['A','B'],mood:'intimate',context:'Orális szex az ágyon',limit:20,acts})).items.find(i=>i.media_id==='bound');
    assert.deepEqual((await get()).participant_roles.map(r=>[r.character_id,r.role]),[['A','giving_oral'],['B','receiving_oral']]);
    assert.ok(await get([{by:'A',to:'B',act:'szop'}]));
    assert.equal(await get([{by:'B',to:'A',act:'szop'}]),undefined);
    const uncertain=structuredClone(raw);uncertain.description.hu='Bizonytalan, eltérő leírás';uncertain.world_details.content.uncertain=true;
    run('INSERT INTO media_scene_captions VALUES(?,?,?,?,?,?,?,?)','cap2','bound','hash',null,null,JSON.stringify(uncertain),'{}','later');
    assert.equal((await get()).description,raw.description.hu,'uncertain results cannot displace the usable caption');
    run('UPDATE world_review_documents SET document_json=? WHERE source_id=?',JSON.stringify({identity_reviewed:false,participants:[]}),'sbound');
    assert.deepEqual((await get()).participant_roles,[],'removing owner bindings immediately removes named roles');
  }finally{db.close();}
});

test('media director: current conversation actions break ties while content and cast gates remain enforced',async()=>{
  const {d,db,media}=setup();
  try{
    media('z-train',['A'],{ai:'non_intimate',desc:'Egy férfi ül a vasúti kocsiban.'});
    media('a-reading',['A'],{ai:'non_intimate',desc:'Egy férfi könyvet olvas a kanapén.'});
    media('b-shirtless',['A'],{ai:'shirtless',desc:'Egy férfi félmeztelenül utazik a vonaton.'});
    media('c-wrong-cast',['C'],{ai:'non_intimate',desc:'Vonaton utazik.'});
    const r=await d.pick({panel:'phone',characters:['A'],mood:'everyday',context:'Veled utazom a vonaton.',limit:20});
    assert.equal(r.items[0].media_id,'z-train');
    assert.ok(!r.items.some(i=>['b-shirtless','c-wrong-cast'].includes(i.media_id)));
    const read=await d.pick({panel:'phone',characters:['A'],mood:'everyday',context:'Olvasok egy regényt a pamlagon.',limit:20});
    assert.equal(read.items[0].media_id,'a-reading');
  }finally{db.close();}
});

test('automatic scene media uses action tags and matching clip frames, with place and cast constraints',async()=>{
  const {d,db,media,run}=setup();
  try{
    media('clip',['A'],{kind:'video',owner:'non_intimate',desc:'Egy férfi az asztalnál ül.'});
    run("INSERT INTO media_video_frames(media_id,t,file,sha256,level,description) VALUES('clip',0,'f0','h','non_intimate','Ül az asztalnál.'),('clip',8,'f8','h','non_intimate','A férfi kávét kortyol.')");
    media('wrong-room',['A'],{owner:'non_intimate',desc:'Kávét kortyol egy csészéből.'});
    run("INSERT INTO media_location_links VALUES('wrong-room','l-kitchen')");
    media('wrong-person',['A','C'],{owner:'non_intimate',desc:'Kávét kortyol egy csészéből.'});
    media('plan',['A'],{owner:'non_intimate',desc:'Kávét kortyol egy csészéből.',rel:'20_SHARED_MEDIA/Unassigned/Generation plans, ideas/scene.png'});
    const r=await d.pick({panel:'scene',characters:['A'],location_id:'l-room',requireSceneMatch:true,onlyCast:true,samePlace:true,currentTurn:'A kávémat kortyolom.'});
    assert.ok(!r.items.some(item=>['wrong-room','wrong-person','plan'].includes(item.media_id)));
    assert.equal(r.items.find(item=>item.media_id==='clip')?.start_at,8);
  }finally{db.close();}
});

test('scene matches require the current action, its participants and compatible role evidence',async()=>{
  const {d,db,media}=setup();
  try{
    const options={panel:'scene',characters:['A','B'],location_id:'l-room',requireSceneMatch:true,onlyCast:true,samePlace:true};
    media('nap',['A'],{owner:'non_intimate',desc:'A kanapén alszik.'});
    media('read',['A'],{owner:'non_intimate',desc:'Könyvet olvas a kanapén.'});
    media('crowd',['A','B'],{owner:'non_intimate',desc:'Együtt olvasnak.',people:3});
    const reading=await d.pick({...options,currentTurn:'A kanapén olvasok.'});
    assert.deepEqual(reading.items.map(i=>i.media_id),['read'],'the sofa alone does not establish reading');
    const changed=await d.pick({...options,currentTurn:'Olvasol még? *Elindulok sétálni.*',context:'A kanapén olvasunk.'});
    assert.deepEqual(changed.items,[],'the present narrated action takes precedence over a question and the previous topic');
    media('other-act',['A','B'],{owner:'sexual_activity',desc:'Behatolás az ágyban.'});
    media('other-pair',['A'],{owner:'sexual_activity',desc:'Orális szex az ágyban.'});
    const joint={...options,mood:'intimate',currentTurn:'Az ágyban folytatjuk.',acts:[{by:'A',act:'szop',to:'B'}]};
    assert.deepEqual((await d.pick(joint)).items,[]);
    media('together',['A','B'],{owner:'sexual_activity',desc:'Orális szex.'});
    assert.deepEqual((await d.pick(joint)).items.map(i=>i.media_id),['together']);
  }finally{db.close();}
});

test('reviewed scenes use the visible activity and video time without changing catalogue labels or fallback captions',async()=>{
  const {db,one,run,media}=setup();
  try{
    media('photo',['B','A'],{tags:['t-room']});
    media('film',['A','B'],{kind:'video',owner:'shirtless',tags:['t-room']});
    run("INSERT INTO media_video_frames(media_id,t,file,sha256,level,description) VALUES('film',0,'f0','h','shirtless','A kanapén olvasnak.')");
    db.exec(`ALTER TABLE media ADD COLUMN size INTEGER DEFAULT 100;
      ALTER TABLE media ADD COLUMN modified_at TEXT DEFAULT 'time';
      CREATE TABLE media_fingerprints(media_id TEXT PRIMARY KEY,sha256 TEXT);`);
    const all=(s,...a)=>db.prepare(s).all(...a);
    const d=createMediaDirector({db,one,all,run,root:null});
    const review=(id,changes={})=>{
      const observation={version:1,kind:id==='film'?'video':'image',description:'Ülve átkarolják egymást, a háttérben könyv.',
        level:'shirtless',cast:['A','B'],people:2,actions:['hugging','sitting'],start_at:id==='film'?4.5:null,...changes};
      run("INSERT INTO play_scene_observations VALUES(?,?,'sha',100,'time',?,'{}','now')",id,String(++version),JSON.stringify(observation));
    };
    let version=0;
    review('photo');review('film');
    const pick=async(currentTurn='Ülve átölellek.',overrides={})=>(await d.pick({panel:'scene',characters:['A','B'],location_id:'l-room',
      requireSceneMatch:true,onlyCast:true,samePlace:true,allow:'shirtless',want:1,currentTurn,...overrides})).items;
    const first=await pick();
    assert.deepEqual(first.map(i=>i.media_id).sort(),['film','photo']);
    assert.equal(first.find(i=>i.kind==='video').start_at,4.5);
    assert.equal(one("SELECT count(*) n FROM play_content WHERE media_id='photo'").n,0);
    assert.deepEqual(await pick('A kanapén olvasunk.'),[]);
    assert.deepEqual(await pick('Állva öleljük egymást.'),[]);
    assert.deepEqual(await pick('Leülök.'),[]);
    assert.deepEqual(await pick('Átölellek.',{location_id:'l-kitchen'}),[]);
    assert.deepEqual(await pick('Átölellek.',{characters:['A','C']}),[]);
    assert.ok((await pick('Olvasunk.',{requireSceneMatch:false})).some(i=>i.media_id==='film'&&i.description.includes('olvasnak')));
    review('film',{hold:'Takarás'});review('photo',{people:3});
    assert.deepEqual(await pick(),[]);
    review('film');review('photo');
    run("UPDATE play_content SET level='nudity' WHERE media_id='film'");
    run("UPDATE depictions SET character_id='C' WHERE media_id='photo' AND character_id='B'");
    assert.deepEqual(await pick('Átölellek.',{characters:['A','B','C']}),[]);
    run("UPDATE play_content SET level='shirtless' WHERE media_id='film'");
    run("UPDATE depictions SET character_id='B' WHERE media_id='photo' AND character_id='C'");
    assert.equal((await pick()).length,2);
    run("UPDATE media SET size=120 WHERE id='film'");
    run("INSERT INTO media_fingerprints VALUES('photo','changed')");
    assert.deepEqual(await pick(),[]);
    assert.ok(!(await pick('Olvasunk.')).some(i=>i.media_id==='film'),'a stale review cannot expose another frame');
  }finally{db.close();}
});

test('a generated conflict cannot return through catalogue reuse after another order replaces its line',async()=>{
  const {db,one,run,media}=setup();
  try{
    db.exec('CREATE TABLE play_line_scene(media_id TEXT,display_json TEXT);CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT)');
    const d=createMediaDirector({db,one,all:(s,...a)=>db.prepare(s).all(...a),run,root:null});
    const options={panel:'scene',characters:['A','B'],location_id:'l-room',requireSceneMatch:true,
      onlyCast:true,samePlace:true,currentTurn:'Olvasunk.'};
    for(const id of ['source','placed','partial'])media(id,['A','B'],{ai:'non_intimate',tags:['t-room'],desc:'Mindketten olvasnak.'});
    const before=d.sceneEvidence('placed',options.characters);
    run('INSERT INTO application_settings VALUES(?,?)','play-image-order:old',JSON.stringify({output_review:{verdict:'conflict',media_id:'source'},selected:{placed:{placed_media_id:'placed'}}}));
    run('INSERT INTO play_line_scene VALUES(?,?)','partial',JSON.stringify({output_review:{verdict:'partial'}}));
    const picked=async()=> (await d.pick(options)).items;
    assert.notEqual(d.sceneEvidence('placed',options.characters),before);
    assert.deepEqual((await picked()).map(m=>m.media_id),['partial']);
    const album=await d.pick({panel:'scene',characters:['A','B'],forAlbum:true,limit:Infinity,diverse:false});
    assert.ok(['source','placed','partial'].every(id=>album.items.some(m=>m.media_id===id)));
    assert.ok((await picked())[0].match_grade<75);
    d.feedback({...options,media_id:'partial',verdict:1});
    assert.ok((await picked())[0].match_grade>=75);
    d.feedback({...options,media_id:'placed',verdict:1});
    assert.equal((await picked()).length,1);
  }finally{db.close();}
});

test('a better catalogue match can replace a same-action image and listed evidence invalidates on change',async()=>{
  const {db,d,media,run}=setup();
  try{
    media('old',['A','B'],{ai:'non_intimate',desc:'Mindketten olvasnak.'});
    media('right',['A','B'],{ai:'non_intimate',tags:['t-room'],desc:'Mindketten olvasnak.'});
    const options={panel:'scene',characters:['A','B'],location_id:'l-room',requireSceneMatch:true,
      onlyCast:true,samePlace:true,currentTurn:'Olvasunk.',improveOnCurrent:true};
    const result=await d.pick({...options,after:'old'});
    assert.equal(result.items[0]?.media_id,'right');
    assert.ok(result.items[0].match_grade>=90);
    assert.equal((await d.pick({...options,after:'right'})).items.length,0);
    const before=d.sceneEvidence('right',options.characters);
    run("UPDATE depictions SET character_id='C' WHERE media_id='right' AND character_id='B'");
    assert.notEqual(d.sceneEvidence('right',options.characters),before);
  }finally{db.close();}
});

test('a new action can reuse a different matching frame of the same video',async()=>{
  const {d,db,media,run}=setup();
  try{
    media('film',['A','B'],{kind:'video',owner:'non_intimate',tags:['t-room']});
    run("INSERT INTO media_video_frames(media_id,t,file,sha256,level,description) VALUES('film',0,'f0','h','non_intimate','Együtt olvasnak.'),('film',8,'f8','h','non_intimate','Együtt sétálnak.')");
    const options={panel:'scene',characters:['A','B'],location_id:'l-room',requireSceneMatch:true,
      onlyCast:true,samePlace:true,currentTurn:'Sétálunk.',improveOnCurrent:true,after:'film'};
    const result=await d.pick({...options,previousStart:0});
    assert.equal(result.items[0]?.start_at,8);
    assert.deepEqual((await d.pick({...options,previousStart:8})).items,[]);
  }finally{db.close();}
});

test('a joint pose in a particular seat respects both people and their current clothing',async()=>{
  const {db,one,d,media}=setup();
  try{
    media('solo',['A'],{ai:'shirtless',desc:'A kanapén ül.'});
    media('bed',['A','B'],{ai:'shirtless',desc:'Egy ágy szélén ülnek.'});
    media('dressed',['A','B'],{ai:'non_intimate',desc:'Kabátban ülnek a kanapén.'});
    const here={location_id:'l-room'},moment={cid:'A',here,beat:'flirt',currentTurn:'Leülünk a kanapéra.',
      clothing:{people:[{id:'A',coverage:{upper_body:'bare'}}]}};
    const scenes=createPlayScenes({one,w:{palor:()=>({id:'B'})},director:d,clock:()=>({slot_index:0})});
    assert.equal(await scenes.sceneFor(moment),null);
    media('right',['A','B'],{ai:'shirtless',desc:'A pamlagon ülnek.'});
    assert.equal((await scenes.sceneFor(moment)).media_id,'right');
  }finally{db.close();}
});

test('a first meeting can select one fitting photo among hundreds without reporting the rest as locked',async()=>{
  const {d,db,media,one,all}=setup();
  try{
    db.exec('CREATE TABLE play_seen(media_id TEXT,character_id TEXT,seen_at TEXT)');
    for(let i=0;i<458;i++)media('unrelated-'+i,['A','B'],{owner:'sexual_activity',desc:'Behatolás a hálószobában.'});
    media('match',['A','B'],{owner:'sexual_activity',desc:'Orális szex.',tags:['t-room']});
    const here={location_id:'l-room'},moment={beat:'sex',currentTurn:'Folytatom.',body:{acts:[{by:'A',to:'B',act:'szop'}]}};
    const scenes=createPlayScenes({one,all,w:{palor:()=>({id:'B'})},director:d,intimacyStage:()=>'flirt',
      clock:()=>({slot_index:0}),tree:async()=>[],currentNode:()=>here,photoMoment:()=>moment});
    const selected=await scenes.photos('A',null,{conversationId:'first'});
    assert.equal(selected.hidden,0);
    assert.deepEqual(selected.photos.map(p=>p.media_id),['match']);
    assert.equal((await scenes.sceneFor({cid:'A',here,...moment})).media_id,'match');
    assert.equal(one('SELECT count(*) n FROM play_seen').n,0);
    const ordinary=await scenes.photos('A',null,{beat:'talk',context:'Könyvet olvasok.'});
    assert.equal(ordinary.hidden,0);
    assert.deepEqual(ordinary.photos,[]);
  }finally{db.close();}
});

test('media director: an intimate scene between two NPCs gets explicit media of exactly those two, at that place',async()=>{
  const {d,setAdult}=setup();
  const r=await d.pick({panel:'journal',characters:['A','B'],location_id:'l-room',mood:'intimate',context:'ágyban'});
  assert.equal(r.items[0].media_id,'ab-sex-room');assert.equal(r.items[0].blur,false,'owner core statement 2026-12-01: nothing is blurred');
  assert.ok(r.items.findIndex(i=>i.media_id==='abc-sex-room')>r.items.findIndex(i=>i.media_id==='ab-sex-elsewhere'),'a third person in the picture ranks lower');
  assert.ok(r.items.every(i=>i.media_id!=='a-collage'));
  setAdult(false);
  const off=await d.pick({panel:'journal',characters:['A','B'],location_id:'l-room',mood:'intimate'});
  assert.ok(off.items.length&&off.items.every(i=>i.level==='non_intimate'),'adult switch off: everyday media only');
  assert.equal(off.items[0].media_id,'ab-everyday-room');
});

test('media director: levels — everyday never shows nudity, unknown counts as intimate, owner label wins',async()=>{
  const {d}=setup();
  const everyday=await d.pick({panel:'phone',characters:['A'],mood:'everyday',limit:20});
  assert.ok(everyday.items.every(i=>i.level==='non_intimate'),'unknown picture and unlabelled video stay hidden');
  assert.ok(everyday.items.some(i=>i.media_id==='a-labelled'),'the owner label (everyday) overrides the AI level');
  assert.ok(everyday.items.findIndex(i=>i.media_id==='a-everyday')<everyday.items.findIndex(i=>i.media_id==='ab-everyday-room'),'alone ranks above with others on the phone');
  const flirt=await d.pick({panel:'phone',characters:['A'],mood:'flirt',limit:20});
  assert.ok(flirt.items.some(i=>i.media_id==='a-unknown')&&!flirt.items.some(i=>i.media_id==='a-video'),'unknown image = nudity; unknown video = explicit');
  const portrait=await d.pick({panel:'portrait',characters:['A'],mood:'intimate',limit:20});
  assert.ok(portrait.items.every(i=>i.level==='non_intimate'&&i.kind==='image'),'portraits are always everyday pictures');
});

test('media director: félmeztelen is its own level between everyday and nude (2026-11-22)',async()=>{
  const {d,media}=setup();
  media('a-shirtless',['A'],{owner:'shirtless'});
  media('a-shirtless-ai',['A'],{ai:'nudity',owner:'shirtless'});
  const everyday=await d.pick({panel:'phone',characters:['A'],mood:'everyday',limit:20});
  assert.ok(!everyday.items.some(i=>i.level==='shirtless'),'everyday never shows a shirtless picture');
  const flirt=await d.pick({panel:'phone',characters:['A'],mood:'flirt',limit:20});
  assert.ok(flirt.items.some(i=>i.media_id==='a-shirtless'&&i.level==='shirtless'),'flirt allows shirtless');
  assert.equal(flirt.items.find(i=>i.media_id==='a-shirtless-ai').level,'shirtless','the owner label wins over the AI level');
  assert.equal(flirt.want_level,'shirtless','a flirt wants shirtless first');
  // AI "bare chest" evidence counts as shirtless (owner, 2026-11-22); a nude AI result stays nude.
  const {d:d2,media:m2,run}=setup();
  m2('a-bare',['A']);m2('a-bare-nude',['A']);
  run('INSERT INTO world_review_sources VALUES(?,?,?)','sb','a-bare',JSON.stringify({world_details:{content:{level:'non_intimate',evidence:'A bare chest is visible, with no exposed genitals.'}}}));
  run('INSERT INTO world_review_sources VALUES(?,?,?)','sn','a-bare-nude',JSON.stringify({world_details:{content:{level:'nudity',evidence:'Bare torso and exposed genitals.'}}}));
  assert.ok(!(await d2.pick({panel:'phone',characters:['A'],mood:'everyday',limit:20})).items.some(i=>i.media_id==='a-bare'),'a bare chest is not everyday');
  const fl=await d2.pick({panel:'phone',characters:['A'],mood:'flirt',limit:20});
  assert.equal(fl.items.find(i=>i.media_id==='a-bare').level,'shirtless');assert.equal(fl.items.find(i=>i.media_id==='a-bare-nude').level,'nudity');assert.equal(flirt.items[0].level,'shirtless');
  const capped=await d.pick({panel:'scene',characters:['A'],mood:'intimate',allow:'shirtless',limit:20});
  assert.equal(capped.max_level,'shirtless');assert.ok(capped.items.every(i=>['non_intimate','shirtless'].includes(i.level)),'a shirtless ceiling never shows nudity');
  const wanted=await d.pick({panel:'scene',characters:['A'],mood:'intimate',want:'shirtless',limit:20});
  assert.equal(wanted.want_level,'shirtless','a wanted level can be named');assert.equal(wanted.items[0].level,'shirtless','and it ranks first');
});

test('media director: a talk picture shows only the people of the talk, from this place (2026-11-13)',async()=>{
  const {d,media}=setup();
  media('a-kitchen',['A'],{ai:'non_intimate',tags:['t-town']});
  media('a-house',['A'],{ai:'non_intimate',tags:['t-house']});
  media('a-room',['A'],{ai:'non_intimate',tags:['t-room']});
  const loose=(await d.pick({panel:'scene',characters:['A'],location_id:'l-room',mood:'everyday',limit:30})).items.map(i=>i.media_id);
  assert.ok(loose.includes('ab-everyday-room')&&loose.includes('a-kitchen'),'without the rules: others and other rooms can appear');
  const strict=(await d.pick({panel:'scene',characters:['A'],location_id:'l-room',mood:'everyday',limit:30,onlyCast:true,samePlace:true})).items.map(i=>i.media_id);
  assert.ok(!strict.some(id=>id.startsWith('ab')),'B is in the room, but a talk with A never shows him');
  assert.ok(!strict.includes('a-kitchen'),'a picture tagged with another room is left out');
  assert.ok(strict.includes('a-room')&&strict.includes('a-house')&&strict.includes('a-everyday'),'this room, the house around it and untagged pictures stay');
});

test('media director: feedback and stable journal picks',async()=>{
  const {d,one}=setup();
  const event={id:'e1',title:'Éjszaka',summary:'Ágyban a hálószobában',payload_json:JSON.stringify({character_ids:['A','B'],location_id:'l-room',intimate:true})};
  const first=await d.forEvent(event);assert.equal(first.media_id,'ab-sex-room');
  assert.equal((await d.forEvent(event)).media_id,'ab-sex-room','the same picture on every visit');
  const next=await d.forEvent(event,{repick:true});assert.notEqual(next.media_id,'ab-sex-room');
  d.feedback({media_id:'ab-sex-room',panel:'journal',characters:['B','A'],verdict:-1});
  const r=await d.pick({panel:'journal',characters:['A','B'],location_id:'l-room',mood:'intimate',limit:20});
  assert.ok(!r.items.some(i=>i.media_id==='ab-sex-room'),'"does not fit" removes it for this panel and cast');
  d.feedback({media_id:'ab-everyday-room',panel:'journal',characters:['A','B'],verdict:1});
  const lone={id:'e2',title:'Reggel',summary:'',payload_json:JSON.stringify({character_ids:['C']})};
  assert.equal(await d.forEvent(lone),null,'no picture with C alone: no misleading photo');
  assert.equal(one("SELECT media_id FROM play_event_media WHERE event_id='e2'").media_id,null);
});

test('media director next-gen: escalation, near-duplicates, continuity, video stills, cross-panel feedback, stand-in',async()=>{
  const {d,run,media}=setup();
  // An intimate scene starts with nudity and becomes explicit as it goes on.
  media('ab-nude-room',['A','B'],{ai:'nudity',tags:['t-room']});
  const early=await d.pick({panel:'journal',characters:['A','B'],location_id:'l-room',mood:'intimate',progress:0});
  const late=await d.pick({panel:'journal',characters:['A','B'],location_id:'l-room',mood:'intimate',progress:1});
  assert.equal(early.items[0].media_id,'ab-nude-room');assert.equal(early.want_level,'nudity');
  assert.equal(late.items[0].media_id,'ab-sex-room');
  // Allowed vs wanted: an everyday moment may still offer nudity when allowed, ranked lower.
  const allowed=await d.pick({panel:'phone',characters:['A'],mood:'everyday',allow:'nudity',limit:20});
  assert.ok(allowed.items.some(i=>i.level==='nudity')&&allowed.items[0].level==='non_intimate');
  // Near-duplicates: only the best of a group is offered; a shown one makes its twin less fresh.
  media('ab-sex-room-2',['A','B'],{ai:'sexual_activity',tags:['t-room'],desc:'Ágyban a hálószobában'});
  run("INSERT INTO media_signals(media_id,group_id,updated_at) VALUES('ab-sex-room','g1','x'),('ab-sex-room-2','g1','x')");
  const dup=await d.pick({panel:'journal',characters:['A','B'],location_id:'l-room',mood:'intimate',limit:20});
  assert.equal(dup.items.filter(i=>i.group_id==='g1').length,1);
  // Continuity: after a picture, the next one from the same shoot ranks higher.
  media('shoot-1',['A'],{ai:'non_intimate',rel:'Shoot/IMG_1001.jpg'});media('shoot-2',['A'],{ai:'non_intimate',rel:'Shoot/IMG_1004.jpg'});media('other',['A'],{ai:'non_intimate',rel:'Other/IMG_1002.jpg'});
  const cont=await d.pick({panel:'phone',characters:['A'],mood:'everyday',after:'shoot-1',limit:20});
  const pos=id=>cont.items.findIndex(i=>i.media_id===id);
  assert.ok(pos('shoot-2')<pos('other'));assert.ok(cont.items[pos('shoot-2')].reasons.includes('ugyanabból a sorozatból'));
  // Video stills: the most intimate analysed still sets the level; the loop starts at the best one.
  run("INSERT INTO media_video_frames(media_id,t,file,sha256,level) VALUES('a-video',0,'f0','h','non_intimate'),('a-video',4,'f4','h','sexual_activity')");
  const vid=(await d.pick({panel:'scene',characters:['A'],mood:'intimate',progress:1,limit:20})).items.find(i=>i.media_id==='a-video');
  assert.equal(vid.level,'sexual_activity');assert.equal(vid.start_at,4);assert.ok(!vid.reasons.includes('tartalma nincs megállapítva'));
  assert.ok(!(await d.pick({panel:'scene',characters:['A'],mood:'flirt',limit:20})).items.some(i=>i.media_id==='a-video'),'explicit still → never in a flirt moment');
  // Feedback in one panel counts a little in the others.
  d.feedback({media_id:'a-everyday',panel:'scene',characters:['A'],verdict:1});
  assert.ok((await d.pick({panel:'phone',characters:['A'],mood:'everyday',limit:20})).items.find(i=>i.media_id==='a-everyday').reasons.includes('máshol jónak jelölted'));
  // Stand-in figure: his best everyday portrait, with where he stands in it.
  media('a-portrait',['A'],{ai:'non_intimate',framing:'upper_body',region:{x:0.2,y:0.1,width:0.5,height:0.9}});
  const s=await d.standIn('A');assert.equal(s.media_id,'a-portrait');assert.deepEqual(s.region,{x:0.2,y:0.1,width:0.5,height:0.9});
});

test('image size from file headers',()=>{
  const png=Buffer.alloc(32);png.writeUInt32BE(0x89504e47,0);png.writeUInt32BE(1920,16);png.writeUInt32BE(1080,20);
  assert.deepEqual(imageSize(png),{w:1920,h:1080});
  const jpg=Buffer.from([0xff,0xd8,0xff,0xe0,0,4,0,0,0xff,0xc0,0,11,8,0x04,0x38,0x07,0x80,3,0,0,0,0]);
  assert.deepEqual(imageSize(jpg),{w:1920,h:1080});
  assert.equal(imageSize(Buffer.from('nope')),null);
});
