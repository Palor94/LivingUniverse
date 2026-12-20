import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classifyPose,rankPoseNeeds,poseCoverage} from '../app/play/pose-coverage.mjs';
import {livingWorld} from './helpers/living-world.mjs';
import {wardrobeCoverage} from '../app/play/wardrobe-coverage.mjs';
import {afterStoolSetup} from '../app/play/stool-activity.mjs';

test('the forest report rehearses the five-minute pause and still detects a missing stool cutout',async()=>{
  const activity='Kiteszi a hokedlit a parkoló szélén.';
  assert.equal(afterStoolSetup(activity,4.99),activity);
  assert.equal(afterStoolSetup(activity,5),'A hokedlin ül a parkoló szélén.');
  const cell={location_id:'forest',activity};
  const mark={expression:'ulo-hokedli',markers:['hokedlin ül','leül a hokedlire'],outfit:'shirtless',x:.4,y:.3,width:.15,kind:'scheduled'};
  const metadata={image_id:'scene',image_sha256:'hash'};
  const config={'world:schedule:a':{entries:[{...cell,days:[4],slot:'delutan'}],hours:{'4|h12':cell}},
    'play:activity-poses:forest:hash':{...metadata,actors:{a:[mark]}}};
  const run=async cut=>{
    const report=await poseCoverage({people:[{id:'a',name:'Próba'}],nodes:[{name:'Erdei parkoló',location_id:'forest'}],
      images:new Map([['forest','scene']]),backgroundHash:()=>metadata.image_sha256,
      calibrationRecord:()=>({...metadata,calibration:{floor:[[.42,.78,.4]]}}),weekCells:new Map([['a',[cell]]]),
      one:(_,key)=>({value:JSON.stringify(config[key])}),all:()=>[],
      sprites:{forCharacter:(id,{outfit})=>outfit==='room_pose'?(cut?[cut]:[]):outfit==='shirtless'?[{id:'base',expression:'alap'}]:[]}});
    return report.rows[0];
  };
  const row=await run({id:'stool',expression:'ulo-hokedli'});
  assert.equal(row.reason,'ok');assert.equal(row.setupStayedStanding,true);assert.equal(row.afterMinutes,5);
  assert.equal(row.weekly,1);assert.equal(row.observed,0);
  assert.equal((await run(null)).reason,'missing');
  assert.equal((await run({id:'stool',expression:'ulo-hokedli',missing:true})).reason,'missing');
});

test('street clothes are ranked only when actually needed, and a seated reaction keeps its own shirt',()=>{
  const people=['part','stool','work','coffee'].map(id=>({id,name:id}));
  const nodes=people.map(p=>({location_id:p.id,name:p.id}));
  const variants={
    part:{intimate:['alap']},
    stool:{shirtless:['alap','mosoly']},
    work:{shirtless:['alap']},
    coffee:{dressed:['alap','flörtöl']}
  };
  const sprites={forCharacter:(id,{outfit})=>(variants[id]?.[outfit]||[]).map(expression=>({id:id+'-'+expression,expression,outfit}))};
  const one=(_,key)=>{const location_id=key.split(':').at(-1);return {value:JSON.stringify({entries:[{location_id,days:[1,3],slot:'am'},
    {location_id:'work',days:[6],slot:'am',privacy:'private'}]})};};
  const frames=['stool','stool','coffee','coffee'].map((id,i)=>({scene:id,actor:id,state_json:JSON.stringify({
    location_id:id,members:[id],expressions:{[id]:i===3?'flortol':'mosoly'},body:{people:[{id,posture:'ül'}]},clothing:{people:[]}})}));
  const report=wardrobeCoverage({people,nodes,sprites,one,all:()=>frames,
    venue:node=>({naturist:node.name==='part',ambient:node.name==='stool'?'if_shirtless_only':null})});
  assert.equal(report.missingDressed,3);
  assert.equal(report.missingRequiredBase,1);
  assert.deepEqual(report.needs.map(r=>[r.actorId,r.expression,r.observed,r.weekly]),[['work','alap',0,2],['coffee','mosoly',1,2]]);
  assert.equal(report.rows.find(r=>r.actorId==='stool').portraits,1);
  assert.equal(report.rows.find(r=>r.actorId==='part').outfit,'intimate');
  assert.equal(report.rows.find(r=>r.actorId==='coffee').observed,1);
  assert.ok(report.rows.every(r=>!('state_json' in r)&&!('scene' in r)));
});

const asset={id:'a',character_id:'one',expression:'ulo-kavezo',posture:'seated',outfit:'dressed',face_ok:true,body_ok:true};
const situation={actorId:'one',locationId:'cafe',backgroundHash:'hash',posture:'seated',outfit:'dressed',
  expression:asset.expression,assets:[asset],placement:{character_id:'one',location_id:'cafe',image_sha256:'hash',expression:asset.expression},selected:'a'};
test('a missing picture, a poor match, a different photograph and the wrong selection are separate outcomes',()=>{
  assert.equal(classifyPose(situation).reason,'ok');
  assert.equal(classifyPose({...situation,selected:'standing'}).reason,'selection');
  assert.equal(classifyPose({...situation,backgroundHash:'changed'}).reason,'placement');
  assert.equal(classifyPose({...situation,placement:null}).reason,'placement');
  for(const change of [{character_id:'other'},{posture:'lying'},{outfit:'shirtless'},{missing:true},{rejected:true}]){
    const result=classifyPose({...situation,assets:[{...asset,...change}]});
    assert.equal(result.reason,'missing');assert.equal(result.usable,false);
  }
  for(const change of [{torso_only:true},{body_ok:false},{face_ok:false},{face_ok:true,body_ok:null},{scope:'face'}]){
    const result=classifyPose({...situation,assets:[{...asset,...change}]});
    assert.equal(result.reason,'review');assert.equal(result.usable,false);
  }
});
test('a reload is not a new sighting, and meaning outranks frequency',()=>{
  const rows=rankPoseNeeds([{key:'a',severity:'substitution',sceneIds:['1','1'],weekly:8},
    {key:'b',severity:'meaning',sceneIds:[],weekly:1},{key:'c',severity:'substitution',sceneIds:['3','4'],weekly:1},
    {key:'d',severity:'variety',sceneIds:['5','6','7'],weekly:12}]);
  assert.deepEqual(rows.map(x=>[x.key,x.observed]),[['b',0],['c',2],['a',1],['d',3]]);
  assert.ok(rows.every(x=>!Object.hasOwn(x,'sceneIds')));
});
test('public routines suggest up to three forest poses and four distinct regulars, independently of names',async()=>{
  const nodes=[['wood','Erdei parkoló'],['park','Park'],['cafe','Kávézó']].map(([location_id,name])=>({location_id,name}));
  const schedules=new Map(),people=[];
  const add=(id,location_id,activity,count=1)=>{
    people.push({id,name:'Azonos név'});
    const hours=Object.fromEntries(Array.from({length:count},(_,i)=>[i+'|h10',{location_id,activity,privacy:'public'}]));
    schedules.set('world:schedule:'+id,{value:JSON.stringify({hours})});
  };
  add('a','wood','Kiteszi a hokedlit.');
  add('b','wood','Sétál a bekötőúton.');
  add('c','wood','Pihen a fák alatt.');
  add('d','wood','Pihen egy kicsit.',3);
  for(let i=1;i<=5;i++)add('regular'+i,i%2?'cafe':'park',i%2?'Leül egy kávéra.':'Sétál.',i);
  const sprites={forCharacter:(id,{outfit})=>outfit==='dressed'?[{id:'ref'+id,expression:'alap',outfit}]:
    outfit==='room_pose'?[{id:'act'+id,expression:'fekvo-egyuttlet',outfit}]:[]};
  const report=await poseCoverage({people,nodes,sprites,images:new Map(),all:()=>[],one:(_,key)=>schedules.get(key)});
  assert.equal(report.rows.length,9);assert.equal(report.candidates.length,7);
  assert.deepEqual(report.candidates.map(c=>c.actorId).sort(),['a','b','d','regular2','regular3','regular4','regular5']);
});
test('the creator report uses actual actors, public routines and references, and never starts a job',async t=>{
  const w=await livingWorld(t),db=w.app.db;
  const insert=db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,width,height,updated_at,outfit) VALUES(?,?,?,?,?,1,100,170,'today',?)");
  insert.run('base',w.a.id,'alap','fixture/base','hash-a','dressed');
  insert.run('act',w.a.id,'fekvo-egyuttlet','fixture/act','hash-b','room_pose');
  const cell={location_id:w.cafe.id,activity:'Leül egy kávéra.',privacy:'public'};
  db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run('world:schedule:'+w.a.id,JSON.stringify({entries:[],hours:{
    '0|h10':cell,'1|h10':cell,'1|h12':{...cell,privacy:'private',activity:'Leül egy kávéra. Titkos szöveg.'}}}));
  const snapshot=()=>db.prepare('SELECT total_changes() n').get().n;
  const before=snapshot(),report=await w.call('/api/play/pose-coverage');
  assert.equal(typeof poseCoverage,'function');
  assert.equal(snapshot(),before);
  assert.equal(report.candidates.length,1);
  const row=report.candidates[0];
  assert.equal(row.actorId,w.a.id);assert.equal(row.reference.id,'base');
  assert.equal(row.locationId,w.cafe.id);assert.equal(row.weekly,2);
  assert.equal(row.reason,'missing');assert.equal(row.checks.length,2);
  assert.doesNotMatch(JSON.stringify(report),/Titkos szöveg|fixture\/base/);
  insert.run('sit',w.a.id,'ulo-kavezo','fixture/sit','hash-c','room_pose');
  const again=await w.call('/api/play/pose-coverage');
  assert.equal(again.candidates.length,0);
  assert.equal(again.rows.find(x=>x.actorId===w.a.id)?.reason,'placement');
  assert.equal(w.requests.length,0);
});
test('personal and group replies offer the expressions of the current row',async t=>{
  const w=await livingWorld(t),db=w.app.db;
  const insert=db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,width,height,updated_at,outfit) VALUES(?,?,?,?,?,1,100,170,'today',?)");
  for(const [id,expression,outfit] of [['d','alap','dressed'],['angry','ideges','dressed'],['s','alap','shirtless'],['f','flortol','shirtless']])
    insert.run(id,w.a.id,expression,'fixture/'+id,'hash-'+id,outfit);
  db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:'sauna_corridor'}));
  w.control.reply.mood='flortol';
  const pair=await w.start('in_person');
  assert.match(w.requests.at(-1).system,/alap\|flortol/);assert.equal(pair.mood,'flortol');
  assert.equal((await w.call('/api/play/conversations/'+pair.id)).expressions[w.a.id],'flortol');
  await w.end(pair);
  await w.start('group');
  assert.match(w.requests.at(-1).user,/alap, flortol/);
  assert.doesNotMatch(w.requests.at(-1).user,/alap, ideges/);
});
test('street bases leave forest regulars in their usual row without redressing incidental visitors',async t=>{
  const w=await livingWorld(t),db=w.app.db;
  const insert=db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,width,height,updated_at,outfit) VALUES(?,?,?,?,?,1,100,170,'today',?)");
  for(const person of [w.a,w.b])for(const [expression,outfit] of [['alap','dressed'],['ideges','dressed'],['alap','shirtless'],['flortol','shirtless']]){
    const id=person.id+'-'+outfit+'-'+expression;
    insert.run(id,person.id,expression,'fixture/'+id,'hash-'+id,outfit);
  }
  const save=(key,value)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(value));
  save('play:outdoor-venue:'+w.cafe.id,{style:'forest_parking'});
  const cell={location_id:w.cafe.id,activity:'Pihenőt tart az erdőszélen.',privacy:'public'};
  save('world:schedule:'+w.a.id,{hours:{'4|h10':cell},entries:[]});
  const scene=await w.call('/api/play/place/n-cafe');
  assert.equal(scene.people.find(p=>p.id===w.a.id).venue_outfit,'shirtless');
  assert.equal(scene.people.find(p=>p.id===w.b.id).venue_outfit,undefined);
  const report=await w.call('/api/play/pose-coverage');
  assert.equal(report.rows.find(r=>r.actorId===w.a.id&&r.kind==='pause')?.outfit,'shirtless');
  assert.equal(report.wardrobe.rows.find(r=>r.actorId===w.a.id)?.outfit,'shirtless');
  w.control.reply.mood='flortol';
  const pair=await w.start('in_person');
  assert.match(w.requests.at(-1).system,/alap\|flortol/);
  assert.equal(pair.mood,'flortol');
});
test('a seated study picture does not cover a coffee break at the same café',async()=>{
  const hours={'1|h10':{location_id:'cafe',activity:'Leül egy kávéra.',privacy:'public'},
    '2|h10':{location_id:'cafe',activity:'Leül tanulni a kávézóban.',privacy:'public'}};
  const {rows}=await poseCoverage({nodes:[{location_id:'cafe',name:'Kávézó'}],people:[{id:'one'}],
    all:()=>[],one:(_,key)=>key==='world:schedule:one'?{value:JSON.stringify({hours})}:null,
    images:new Map(),sprites:{forCharacter:(id,{outfit})=>outfit==='room_pose'?[{id:'study',character_id:id,expression:'napi-tanul-a-kavezoban'}]:[]}});
  assert.equal(rows.find(r=>r.kind==='cafe')?.reason,'missing');
  assert.equal(rows.find(r=>r.kind==='cafe')?.weekly,1);
  assert.equal(rows.find(r=>r.kind==='study')?.reason,'placement');
});
test('the park report measures a neutral walk separately from a routine with a prop',async()=>{
  const cell={location_id:'park',activity:'Vasárnap a parkban sétál, szótárfüzettel a kezében.',privacy:'public'};
  const meta={image_id:'scene',image_sha256:'hash'};
  const marks=['seta-park','seta-park-szotar'].map((expression,i)=>({expression,markers:[i?'szótárfüzettel':'sétál'],
    x:.4,y:.3,width:.15,kind:'scheduled',outfit:'dressed'}));
  const config={'world:schedule:a':{hours:{'0|h10':cell}},'play:activity-poses:park:hash':{...meta,actors:{a:marks}}};
  const run=async base=>{
    const report=await poseCoverage({people:[{id:'a'}],nodes:[{name:'Park',location_id:'park'}],
      images:new Map([['park','scene']]),backgroundHash:()=>meta.image_sha256,
      calibrationRecord:()=>({...meta,calibration:{floor:[[.42,.78,.4]]}}),one:(_,key)=>({value:JSON.stringify(config[key])}),all:()=>[],
      sprites:{forCharacter:(id,{outfit})=>outfit==='room_pose'?marks.slice(base?0:1).map(m=>({id:m.expression,expression:m.expression,character_id:id})):[]}});
    assert.equal(report.rows.length,1);
    assert.equal(report.rows[0].expression,'seta-park');
    return report.rows[0].reason;
  };
  assert.equal(await run(true),'ok');
  assert.equal(await run(false),'missing');
});
