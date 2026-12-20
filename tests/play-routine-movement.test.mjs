import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routineMovement,movementOpening} from '../app/play/routine-movement.mjs';
import {calibratedRoom,roomPoseSprite,roomFigures,movementGuests} from '../app/public/play-scene.js';
import {dailyPoses} from '../app/play/daily-poses.mjs';
import {featuredKey,featuredIds} from '../app/public/play-featured-cast.js';

const id=featuredIds.find(id=>featuredKey(id)==='dani');
const sprite={id:'cup',expression:'napi-presszo-csesze',width:1024,height:1536,character_id:id};
const subject={id,room_poses:[sprite]};
const scene={location:'a8557c2e-d414-4fb3-b9c5-dcf0978856d2',image:'3053e6f9-8f49-46f4-8438-3e9970a783ef',hash:'80b2daf97b7df53a52d8b6c24cfc5cd4010330289a9d1e61accfe6c4bb8fe9b8',hour:13};
const task={kind:'schedule',location_id:scene.location,privacy:'public',activity:'A haverokkal kávézik.'};

test('a seated coffee encounter requires the exact cast, photo, location and active scheduled activity',()=>{
  const move=routineMovement(subject,task,scene);
  assert.equal(move.pose.state,'seated');
  for(const delta of [{privacy:'secret'},{kind:'appointment'},{hygiene:true},{location_id:'other'},{activity:'Dolgozik.'}])
    assert.equal(routineMovement(subject,{...task,...delta},scene),null);
  for(const delta of [{posture:'sleep'},{id:'other'},{street_walk:true},{room_poses:[]}])
    assert.equal(routineMovement({...subject,...delta},task,scene),null);
  for(const delta of [{image:'older'},{hash:'new'},{location:'other'},{detail:{text:'Elindul hazafelé.'}}])
    assert.equal(routineMovement(subject,task,{...scene,...delta}),null);
  const entry={people:[{id,expression:sprite.expression}],location_id:scene.location,image_id:scene.image,image_sha256:scene.hash};
  assert.match(movementOpening(id,entry),/csésze/);
  assert.equal(movementOpening(id,{...entry,image_sha256:'other'}),'');
});

test('the actor keeps the seat while talking and relinquishes it when he stands or puts his cup down',()=>{
  const move=routineMovement(subject,task,scene);
  const actor={...subject,routine_pose:move.pose,routine_outfit:move.outfit};
  const room=calibratedRoom({node:{location_id:scene.location},image_id:scene.image,image_sha256:scene.hash,people:[actor]});
  assert.ok(room.views);
  const talk={channel:'in_person',status:'open',character:{id},location_id:scene.location};
  const resolve=(text,speaker='character',outfit='dressed')=>roomPoseSprite(actor,{...talk,lines:[{speaker,text}]},room,null,outfit)?.id;
  assert.equal(resolve('Felálljak?'),'cup');
  assert.equal(resolve('*Felállok.*','palor'),'cup');
  assert.equal(resolve('*Mosolygok.*'),'cup');
  assert.notEqual(resolve('*Leteszem a csészét.*'),'cup');
  assert.notEqual(resolve('*Felállok.*'),'cup');
  assert.notEqual(resolve('Szia!','character','shirtless'),'cup');
  assert.notEqual(roomPoseSprite(actor,null,{...room,fingerprint:'changed'},null,'dressed')?.id,'cup');
});

test('a visitor uses the matching free spot beside the moving actor only when both are there',()=>{
  const frame={W:1200,H:840,iw:1200,ih:840,dx:0,dy:0,s:1,zoom:1};
  const room={floor:[[.4,.84,.6],[.6,.85,.7]],movement:{character_id:id,companion:[.75,.8,.55]}};
  assert.equal(roomFigures(frame,room,[id,'guest'],new Map()).get('guest').x,900);
  assert.notEqual(roomFigures(frame,room,['guest'],new Map()).get('guest').x,900);
});

test('all 16 actors can use five different poses, two seated and three standing, on their own backdrop',()=>{
  assert.equal(new Set(dailyPoses.map(a=>a.expression)).size,80);
  const actors=new Set(dailyPoses.map(a=>a.actor));
  assert.equal(actors.size,16);
  for(const key of actors){
    const poses=dailyPoses.filter(a=>a.actor===key);
    assert.equal(poses.length,5);
    assert.equal(poses.filter(a=>a.seated).length,2);
    const id=featuredIds.find(id=>featuredKey(id)===key);
    assert.ok(id);
    const person={id,room_poses:poses.map(a=>({...sprite,id:a.expression,character_id:id,expression:a.expression}))};
    for(const a of poses){
      const start=a.phase?.[0]??0;
      const frame={location:a.location,image:a.image,hash:a.hash,hour:10+Math.floor(start/60),minute:start%60};
      const event={...task,location_id:a.scheduled||a.location,activity:a.cue.source};
      const {pose}=routineMovement(person,event,frame);
      assert.equal(pose.expression,a.expression);
      assert.equal(pose.state,a.seated?'seated':'standing');
      assert.ok(pose.x>=0&&pose.y>=0&&pose.x+pose.width<=1&&a.feet<=1);
      assert.equal(routineMovement(person,event,{...frame,detail:{text:'Elindul hazafelé.'}}),null);
      assert.equal(routineMovement(person,event,{...frame,hash:'changed'}),null);
      assert.equal(routineMovement(person,{...event,privacy:'secret'},frame),null);
      assert.equal(routineMovement(person,{...event,kind:'appointment'},frame),null);
    }
  }
});

test('the run finishes with a breathing pause and retains the original sprite when the new one is unavailable',()=>{
  const a=dailyPoses.find(a=>a.expression==='ritmus-futas-utan');
  const id=featuredIds.find(id=>featuredKey(id)==='jiwan');
  const run='napi-ligeti-futas';
  const person={id,room_poses:[run,a.expression].map(expression=>({...sprite,character_id:id,expression}))};
  const event={...task,location_id:a.location,activity:'Lazán fut egy kört a Városligetben.'};
  const pick=minute=>routineMovement(person,event,{...a,hour:9,minute}).pose.expression;
  assert.equal(pick(29),run);
  assert.equal(pick(30),a.expression);
  person.room_poses.pop();
  assert.equal(pick(30),run);
});

test('two fixed actors leave a gap for a third visitor, regardless of roster order',()=>{
  const fixed=(x)=>({placement:{movement:true,expression:'ritmus-test',x,width:.22}});
  const poses=new Map([['a',fixed(.14)],['b',fixed(.64)]]);
  const roster=[{id:'a'},{id:'b'},{id:'visitor'}];
  assert.deepEqual(movementGuests(roster,poses).get('visitor'),[.5,.861,.571]);
  assert.deepEqual(movementGuests([...roster].reverse(),poses),movementGuests(roster,poses));
  assert.equal(movementGuests(roster,new Map()),null);
});
