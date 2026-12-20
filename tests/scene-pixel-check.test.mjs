import test from 'node:test';
import assert from 'node:assert/strict';
import * as review from '../app/scene-output-review.mjs';

test('a single clear face is never credited to two actors, and a tie is unknown',()=>{
  assert.deepEqual(review.faceAssignments([[.74,.19],[.62,.31]]),[0,null]);
  assert.deepEqual(review.faceAssignments([[.72,.69],[.19,.25]]),[null,null]);
  assert.deepEqual(review.faceAssignments([[.35,.76],[.69,.13]]),[1,0]);
  assert.deepEqual(review.faceAssignments([[.66],[.63]]),[null,null]);
});
const expected={people:2,activity:['reading'],place:['bedroom'],clothing:'covered'};
const seen={people:2,faces:2,actors:[{face:'likely'},{face:'likely'}],tags:[{name:'reading',score:.8},{name:'bedroom',score:.86},{name:'shirt',score:.91}]};
test('image evidence is separated from the request and from anatomy and identity approval',()=>{
  const result=review.compareScene(expected,seen);
  assert.equal(result.verdict,'match');
  assert.equal(result.activity,'supported');
  assert.equal(result.place,'supported');
  assert.equal(result.clothing,'supported');
  assert.equal(result.canon_changed,false);
  assert.equal(result.identity_verified,false);
  const unknown=review.compareScene(expected,{people:1,faces:1,actors:[],tags:[]});
  assert.equal(unknown.verdict,'unknown');
  assert.equal(unknown.activity,'unknown');
  assert.equal(unknown.clothing,'unknown');
  assert.equal(unknown.place,'unknown');
});
test('independent extra face and person evidence blocks the stage, uncertain tags never force a rejection',()=>{
  assert.equal(review.compareScene(expected,{...seen,people:3,faces:3}).verdict,'conflict');
  assert.equal(review.compareScene(expected,{...seen,people:2,faces:3}).verdict,'partial');
  assert.equal(review.compareScene(expected,{...seen,tags:[{name:'nude',score:.95}]}).verdict,'partial');
  assert.equal(review.compareScene(expected,{...seen,tags:[{name:'nude',score:.48}]}).verdict,'unknown');
});
test('framing, overlap and ambiguity abstain from assigning one torso to another character',()=>{
  const person={box:[10,5,120,255]},face={box:[45,15,85,55]};
  assert.equal(review.uniquePerson(face,[person]),0);
  assert.equal(review.uniquePerson(face,[person,person]),null);
  assert.equal(review.uniquePerson({box:[0,200,40,240]},[person]),null);
});

test('a prop and a generic shared gesture cannot establish an absent or conflicting main activity',()=>{
  const check=(activity,names)=>review.compareScene({...expected,activity},{...seen,tags:names.map(name=>({name,score:.97}))});
  assert.equal(check(['swimming'],['pool']).activity,'unknown');
  assert.equal(check(['shower'],['shower_head']).activity,'unknown');
  assert.equal(check(['reading','talking'],['talking','running']).verdict,'partial');
  assert.equal(check(['reading','talking'],['talking']).activity,'unknown');
  assert.equal(check(['reading'],['reading','talking']).activity,'supported');
});

test('a later owner edit must not change the expected clothing of an existing order',async()=>{
  const {frameKey}=await import('../app/play/snapshot-match.mjs');
  const frame={place:'office',clothing:{people:[{id:'a',coverage:{upper_body:'covered'}}]}};
  const order={brief:{character_ids:['a'],snapshot_origin:{frame_key:frameKey(frame)},line_id:'line'}};
  frame.clothing.people[0].coverage.upper_body='bare';
  const run=review.createSceneReview({one:s=>s.includes('sqlite_master')?{}:s.includes('state_json')?{state_json:JSON.stringify(frame)}:s.includes('active_media')?{}:null,
    safeFile:async()=>import.meta.filename,analyze:async()=>({people:1,actors:[],faces:1,tags:[{name:'shirt',score:.94}]})});
  const actual=await run({order,mediaId:'m',manifest:{characters:[{slot:1}]}});
  assert.equal(actual.clothing,'unknown');
});

test('individual posture needs visible joints and an identified actor, never the pose of his neighbour',()=>{
  const pts=[];
  pts[5]=[30,50,.92];pts[6]=[110,50,.92];pts[11]=[35,150,.9];pts[12]=[105,150,.95];
  assert.equal(review.visiblePosture(pts),null);
  pts[13]=[40,260,.92];pts[14]=[100,260,.93];pts[15]=[41,355,.9];pts[16]=[99,355,.89];
  assert.equal(review.visiblePosture(pts),'standing');
  const report=review.compareScene({...expected,slots:[{posture:'lying'},{posture:'standing'}]},
    {...seen,actors:[{face:'likely',posture:'standing'},{face:'unknown',posture:'standing'}]});
  assert.equal(report.actors[0].pose_fit,'check');
  assert.equal(report.actors[1].pose_fit,'unknown');
  assert.equal(report.verdict,'partial');
});
