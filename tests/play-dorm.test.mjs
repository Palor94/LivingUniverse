import test from 'node:test';
import assert from 'node:assert/strict';
import {ROOM,JIWAN,KORNEL,dormObservation,isDormRoom} from '../app/public/play-dorm.js';
import {calibratedRoom,roomPoseSprite,keepsRoomPose,projectRoomPose} from '../app/public/play-scene.js';

const place={node:{location_id:ROOM},image_id:'d7c00bba-168c-4af2-a533-a493a083fba7',
  image_sha256:'34f52c62983a3f2ab007a3891c97f68aa12f32353c24140c3d054e8a52528a79'};
const room=calibratedRoom(place);
const make=(id,activity,expression,width,height)=>({
  id,activity,room_poses:[{id:'cut',character_id:id,outfit:'room_pose',expression,width,height}]
});
const jiwan=make(JIWAN,'Szókártyákat néz.','napi-magyar-szavakat-gyakorol',719,1312);
const kornel=make(KORNEL,'A makett fölé hajol.','makett-munka',887,1774);
const pose=(person,talk=null,outfit='dressed')=>roomPoseSprite(person,talk,room,null,outfit);

test('A replacement photo or an unrelated room never inherits furniture or object targets',()=>{
  assert.equal(room.dorm,'day');
  for(const change of [{image_id:'other'},{image_busy:true},{image_sha256:null},{image_sha256:'new'},{node:{location_id:'elsewhere'}}]){
    assert.equal(isDormRoom({...place,...change}),false);
    assert.equal(calibratedRoom({...place,...change}),null);
  }
});

test('A visible private activity yields a short observation without exposing a plan or a secret',()=>{
  const task={location_id:ROOM,privacy:'private',activity:'A makett apró fáit pontosítja. Utána külön programja van.'};
  assert.equal(dormObservation(KORNEL,task),kornel.activity.slice(0,-1)+', ceruzával a kezében.');
  assert.equal(dormObservation(JIWAN,task),null);
  assert.equal(dormObservation(KORNEL,{...task,privacy:'secret'}),null);
  assert.equal(dormObservation(KORNEL,{...task,location_id:'elsewhere'}),null);
  assert.equal(dormObservation(KORNEL,{...task,activity:'Elteszi a makettet, lefekszik.'}),null);
  const study=dormObservation(JIWAN,{...task,activity:'Átveszi a nehéz részt.'});
  assert.equal(pose({...jiwan,activity:study}).placement.state,'seated');
});

test('Only the right activity, garment and usable personal artwork can occupy a support',()=>{
  for(const p of [jiwan,kornel]){
    assert.ok(keepsRoomPose(pose(p)));
    assert.equal(pose({...p,activity:'Hazatér.'}),null);
    assert.equal(pose({...p,posture:'sleep'}),null);
    assert.equal(pose({...p,room_poses:[]}),null);
    assert.equal(pose({...p,room_poses:[{...p.room_poses[0],character_id:'other'}]}),null);
    assert.equal(pose(p,null,'shirtless'),null);
    const talk={channel:'in_person',status:'open',character:p,location_id:ROOM,
      lines:[{speaker:'character',text:'*Felállok és az ajtóhoz lépek.*'}]};
    assert.equal(pose(p,talk),null);
  }
});

test('The chair and the pencil remain on the same furniture as the camera moves',()=>{
  for(const frame of [{iw:1672,ih:941,s:1,dx:0,dy:0},{iw:1600,ih:900,s:1.23,dx:-355,dy:-83}]){
    const point=(p,x,y)=>{
      const sprite=pose(p),b=projectRoomPose(frame,sprite.placement,sprite);
      return [(b.x+b.width*(x-.5)-frame.dx)/frame.iw/frame.s,(b.y+b.height*y-frame.dy)/frame.ih/frame.s];
    };
    const [chair,seat]=point(jiwan,.5,.63),[pencil,table]=point(kornel,.70,.485);
    assert.ok(chair>.34&&chair<.42&&seat>.59&&seat<.65);
    assert.ok(pencil>.81&&pencil<.85&&table>.53&&table<.58);
  }
});
