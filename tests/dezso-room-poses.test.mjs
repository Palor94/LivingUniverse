import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEZSO_ID,dezsoRooms} from '../app/public/dezso-room-poses.js';
import {calibratedRoom,roomPoseSprite,roomPoseCamera,projectRoomPose} from '../app/public/play-scene.js';
const activities=['Osztályos munka, dokumentál.','Keddi referáló kávéval.','Közös éjszakai ügyelet.','Papírokat rendez a folyosón.','Edzés munka után.','Sör a kollégákkal.','A szaunában pihen.','Bevásárol a következő napokra.'];
test('Dezső weekly poses require matching actor, activity and exact background',()=>{
 for(const [[location_id,cfg],i] of [...dezsoRooms].map((r,i)=>[r,i])){
  const place={node:{location_id},image_id:cfg.backdrop,image_sha256:cfg.fingerprint},room=calibratedRoom(place),pose=cfg.actorPoses[DEZSO_ID];
  const person={id:DEZSO_ID,activity:activities[i],room_poses:[{expression:pose.expression,width:1024,height:1536}]};
  assert.equal(roomPoseSprite(person,null,room,null)?.expression,pose.expression,activities[i]);
  assert.equal(roomPoseSprite({...person,id:'different-person'},null,room,null)?.expression??null,null);
  assert.equal(calibratedRoom({...place,image_sha256:'changed'}),null);
  assert.equal(roomPoseSprite({...person,activity:'Feláll és elindul.'},null,room,null),null);
  for(const [W,H]of [[359,720],[1330,808]]){
   const iw=i===6?1672:1168,ih=i===6?940:784,s=Math.max(W/iw,H/ih);
   const safeBottom=W<H?176:0,safeTop=W<H?160:0;
   const frame=roomPoseCamera({W,H,iw,ih,s,safeBottom,safeTop,dx:(W-iw*s)/2,dy:(H-ih*s)/2},pose,person.room_poses[0]);
   const box=projectRoomPose(frame,pose,person.room_poses[0]);
   assert.ok(box.x-box.width/2>=-.01&&box.x+box.width/2<=W+.01);
   assert.ok(box.y>=safeTop-.01&&box.y+box.height<=H-safeBottom+.01);
  }
 }
});
test('clothing changes do not resurrect a dressed or towel pose',()=>{
 for(const [location_id,cfg]of dezsoRooms){
  const room=calibratedRoom({node:{location_id},image_id:cfg.backdrop}),pose=cfg.actorPoses[DEZSO_ID];
  const p={id:DEZSO_ID,activity:pose.kind==='sauna_towel'?'Szaunázik.':'Osztályos munka, ügyelet, edzés, kávé, referáló, bevásárol.',room_poses:[{expression:pose.expression}]};
  const talk={status:'open',channel:'in_person',character:{id:DEZSO_ID},lines:[],clothing:{people:[{id:DEZSO_ID,coverage:{lower_body:'bare'}}]}};
  assert.equal(roomPoseSprite(p,talk,room,'bare'),null);
 }
});
