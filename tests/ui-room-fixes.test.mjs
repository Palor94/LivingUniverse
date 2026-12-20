import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrangeRoomLabels,directRoomExits,hospitalLocker,hospitalCorridor,hospitalShower} from '../app/public/room-layout.js';
import {cleanRoomCalibration} from '../app/room-calibration.mjs';
import {calibratedRoom,roomPoseSprite,roomFigures} from '../app/public/play-scene.js';
import {hygieneAt} from '../app/play/hygiene.mjs';

test('hospital changing room has precisely the corridor and shower doors',()=>{
  assert.deepEqual(directRoomExits(hospitalLocker),[hospitalCorridor,hospitalShower]);
  assert.deepEqual(directRoomExits(hospitalShower),[hospitalLocker]);
  assert.equal(directRoomExits('unrelated-gym-locker'),null);
});
test('measured long labels avoid each other, furniture and screen edges; crowded rooms dock',()=>{
  const labels=Array.from({length:5},(_,id)=>({id,x:175,y:200,w:180,h:44}));
  const reserved=[{x:0,y:0,w:375,h:110},{x:200,y:390,w:160,h:200}];
  const r=arrangeRoomLabels(375,700,labels,reserved);assert.equal(r.dock,false);
  const boxes=r.positions.map(p=>({x:p.x-p.w/2,y:p.y-p.h/2,w:p.w,h:p.h}));
  const clash=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  for(const [i,b]of boxes.entries()){assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=375&&b.y+b.h<=700);assert.ok(![...reserved,...boxes.slice(0,i)].some(a=>clash(a,b)));}
  assert.equal(arrangeRoomLabels(240,120,labels).dock,true);
});
test('per-background calibration rejects changed bytes and validates occlusion and pose data',()=>{
  const id='1f3927c7-497f-45ae-8940-eb6bbf6785a7',calibration=cleanRoomCalibration({floor:[[.5,.9,.6]],views:{bed:[.7,.6]},actorPoses:{[id]:{expression:'fekvo-agy-alvas',kind:'bedrest',x:.4,y:.5,width:.5}},foreground:[[[.4,.8],[.9,.8],[.9,1]]]});
  const place={node:{location_id:'custom'},image_id:'night',image_sha256:'abc',room_calibration:{image_id:'night',image_sha256:'abc',calibration}};
  assert.equal(calibratedRoom(place).actorPoses[id].frameFit,true);
  assert.equal(calibratedRoom({...place,image_sha256:'changed'}),null);
  assert.equal(calibratedRoom({...place,image_id:'day'}),null);
  assert.throws(()=>cleanRoomCalibration({...calibration,foreground:[[[0,0],[1,0],[2,1]]]}));
  assert.throws(()=>cleanRoomCalibration({...calibration,floor:[[NaN,0,1]]}));
});
test('Pákozdi sleeps in his bed and gets up without keeping the old pose',()=>{
  const id='1f3927c7-497f-45ae-8940-eb6bbf6785a7',room=calibratedRoom({node:{location_id:'bac1320a-1f35-439a-b096-07647eed02f4'},image_id:'1ad87254-4dfd-45dd-a6fb-37fcb7759357'});
  const p={id,activity:'Még alszik.',room_poses:[{expression:'fekvo-agy-alvas'}]};
  assert.equal(roomPoseSprite(p,null,room).expression,'fekvo-agy-alvas');
  const talk={status:'open',channel:'in_person',character:{id},lines:[{speaker:'character',text:'*Lassan felállok, az ágy mellé lépek.*'}]};
  assert.equal(roomPoseSprite(p,talk,room),null);
  assert.equal(roomPoseSprite({...p,id:'other'},null,room),null);
});
test('Pákozdi sleeps naked on his bed mark, also when his routine text is private',()=>{
  const id='1f3927c7-497f-45ae-8940-eb6bbf6785a7',room=calibratedRoom({node:{location_id:'bac1320a-1f35-439a-b096-07647eed02f4'},image_id:'1ad87254-4dfd-45dd-a6fb-37fcb7759357'});
  const poses=[{expression:'fekvo-agy-alvas'},{expression:'fekvo-agy-alvas-nude-flaccid'},{expression:'fekvo-agy-alvas-nude-erect'},{expression:'fekvo-alsonemu'}];
  const hidden={id,activity:'Otthon van, éjszaka. Gyakori időnyomás és otthoni kötelezettségek.',room_poses:poses};
  assert.equal(roomPoseSprite(hidden,null,room),null);
  const asleep=roomPoseSprite({...hidden,posture:'sleep'},null,room);
  assert.equal(asleep.expression,'fekvo-agy-alvas-nude-flaccid');
  assert.equal(asleep.placement.expression,'fekvo-agy-alvas');
  assert.equal(roomPoseSprite({...hidden,activity:'Még alszik.'},null,room).expression,'fekvo-agy-alvas-nude-flaccid');
  const woken={status:'open',channel:'in_person',character:{id},lines:[{speaker:'character',text:'*Felülök az ágyban.*'}]};
  assert.equal(roomPoseSprite({...hidden,posture:'sleep'},woken,room),null);
});
test('new arrivals retain existing floor anchors and genuine short heights remain proportionate',()=>{
  const frame={W:1200,H:700,s:1,iw:1200,ih:700,dx:0,dy:0},room={photoScale:true,floor:[[.5,.9,.6],[.3,.85,.5]]};
  const before=roomFigures(frame,room,['z'],new Map([['z',130]]));
  const after=roomFigures(frame,room,['a','z','b'],new Map([['z',130],['a',180]]));
  assert.deepEqual(before.get('z'),after.get('z'));assert.equal(after.size,3);assert.ok(after.get('z').height<after.get('a').height);
});
test('post-shift phases follow two-hour schedule transitions and continue across midnight',()=>{
  const shift={sites:['work'],locker_id:'locker',shower_id:'shower',offset:0,phases:[{room:'locker',minutes:5,activity:'Átöltözik.'},{room:'shower',minutes:15,activity:'Zuhanyozik.'},{room:'locker',minutes:5,activity:'Törölközik.'}]};
  const base=at=>({location_id:at.getHours()<16?'work':'home'});
  assert.equal(hygieneAt({shift},new Date('2026-11-27T16:07:00'),base).location_id,'shower');
  assert.equal(hygieneAt({shift},new Date('2026-11-27T16:22:00'),base).activity,'Törölközik.');
  assert.equal(hygieneAt({shift},new Date('2026-11-27T16:25:00'),base),null);
  const night=at=>({location_id:at.getDate()===26&&at.getHours()<22?'work':'home'});
  assert.equal(hygieneAt({shift:{...shift,offset:115}},new Date('2026-11-27T00:01:00'),night).location_id,'shower');
});
