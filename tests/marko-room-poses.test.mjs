import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MARKO_ID,markoRooms} from '../app/public/marko-room-poses.js';
import {calibratedRoom,roomPoseSprite,roomPoseCamera,projectRoomPose} from '../app/public/play-scene.js';
const byKind=kind=>[...markoRooms].find(([,r])=>r.kind===kind);
test('wide sleeping and car sprites remain whole on phones and desktop with the same backdrop transform',()=>{
 for(const [W,H]of [[359,720],[1330,808]])for(const [kind,state,width,height]of [['bedroom','sleep',2172,724],['yard','car',1752,897]]){
  const pose=byKind(kind)[1].poses[state],iw=1168,ih=784,s=Math.max(W/iw,H/ih);
  const camera=roomPoseCamera({W,H,iw,ih,s,dx:(W-iw*s)/2,dy:(H-ih*s)/2},pose,{width,height});
  const box=projectRoomPose(camera,pose,{width,height});
  assert.ok(box.x-box.width/2>=0&&box.x+box.width/2<=W);
  assert.ok(box.y>=0&&box.y+box.height<=H);
  assert.equal(box.y,camera.dy+pose.y*ih*camera.s);
 }
});
function scene(kind,activity){
 const [location_id,r]=byKind(kind),room=calibratedRoom({node:{location_id},image_id:r.backdrop});
 const person={id:MARKO_ID,activity,room_poses:Object.values(r.poses).map(p=>({expression:p.expression}))};
 return {person,room};
}
test('weekly activities select distinct poses at their calibrated destinations',()=>{
 for(const [kind,activity,expected] of [
  ['bedroom','Als ismeretlen',null],['bedroom','A szobájában alszik.','fekvo-alvas'],
  ['bedroom','Este telefonozik, majd elalszik.','ulo-telefon'],['bedroom','Az ágyon pihen.','fekvo-boxer'],
  ['living','Leül a kanapéra.','ulo-kanape-ruhas'],['bath','Megmosakszik vagy lezuhanyozik, majd megtörölközik.','allo-zuhany'],
  ['bath','Zuhanyzás után törölközik.','allo-torolkozes'],['locker','Törölközik.','allo-torolkozes'],
  ['gym','Sanyiékkal edz a teremben.','allo-edzes'],['construction','Dolgozik a szállodaépítkezésen.','allo-epitkezes'],
  ['workshop','Besegít a műhelyben, szerel.','allo-szereles'],['hiking','Kirándul a hegyekben.','seta-kirandulas'],
  ['pub','Haverokkal sörözik.','allo-tarsasag'],['yard','A régi Mercedesét törölgeti.','autoapolas']
 ]){const {person,room}=scene(kind,activity);assert.equal(roomPoseSprite(person,null,room)?.expression||null,expected,kind+': '+activity);}
});
test('unknown assets, backgrounds and activities safely use the ordinary figure',()=>{
 const {person,room}=scene('gym','Edz.');
 assert.equal(roomPoseSprite({...person,room_poses:[]},null,room),null);
 assert.equal(roomPoseSprite({...person,id:'another-character'},null,room),null);
 assert.equal(roomPoseSprite({...person,activity:'Várakozik.'},null,room),null);
 const [location_id,r]=byKind('gym');
 assert.equal(calibratedRoom({node:{location_id},image_id:'other'}),null);
 assert.equal(calibratedRoom({node:{location_id},image_id:r.backdrop,image_busy:true}),null);
});
test('only the current actor’s completed actions override his schedule',()=>{
 const {person,room}=scene('bedroom','Alszik.');
 const talk={status:'open',channel:'in_person',mode:'group',participants:[{id:MARKO_ID}],moved_at:'2026-11-27T12:00:00Z',lines:[]};
 const line=(text,extra={})=>({speaker:'character',speaker_id:MARKO_ID,created_at:'2026-11-27T12:01:00Z',text,...extra});
 talk.lines=[line('*Felállok.*',{speaker_id:'other'}),line('*Felállok.*',{speaker:'palor'}),line('*Felállok.*',{speaker_id:null}),line('*Felállok.*',{created_at:'2026-11-27T11:00:00Z'}),line('*Nem állok fel.*'),line('*Holnap edzek.*'),line('*Palor feláll.*')];
 assert.equal(roomPoseSprite(person,talk,room)?.expression,'fekvo-alvas');
 talk.lines.push(line('*Az ágyon telefonozom.*'));
 assert.equal(roomPoseSprite(person,talk,room)?.expression,'ulo-telefon');
 talk.lines.push(line('*Felállok.*'));assert.equal(roomPoseSprite(person,talk,room),null);
 talk.lines.push(line('*Felöltözöm.*'));assert.equal(roomPoseSprite(person,talk,room),null);
 talk.status='closed';assert.equal(roomPoseSprite(person,talk,room)?.expression,'fekvo-alvas');
});
test('recorded clothing prevents an incompatible prop or outfit pose',()=>{
 const {person,room}=scene('bedroom','Az ágyon pihen.');
 const clothing={id:MARKO_ID,items:[{slot:'top',state:'worn'},{slot:'bottom',state:'worn'}]};
 const talk={status:'open',channel:'in_person',character:{id:MARKO_ID},lines:[],clothing:{people:[clothing]}};
 assert.equal(roomPoseSprite(person,talk,room)?.expression,'fekvo-ruhas');
 clothing.items=[{slot:'bottom',state:'worn'}];clothing.coverage={upper_body:'bare'};
 assert.equal(roomPoseSprite(person,talk,room,'bare')?.expression,'fekvo-felmeztelen');
 clothing.items=[{slot:'under_bottom',state:'worn'}];
 assert.equal(roomPoseSprite(person,talk,room,'bare')?.expression,'fekvo-boxer');
 clothing.coverage.lower_body='bare';assert.equal(roomPoseSprite(person,talk,room,'bare'),null);
 const gym=scene('gym','Edz.');clothing.coverage={upper_body:'covered'};clothing.items=[{slot:'top',state:'worn'}];
 assert.equal(roomPoseSprite(gym.person,talk,gym.room,'covered'),null);
});
