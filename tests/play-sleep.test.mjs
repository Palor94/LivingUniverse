import test from 'node:test';
import assert from 'node:assert/strict';
import {sleepingActivity,asleepAt} from '../app/play/sleep.mjs';
import {sleepPlacement} from '../app/play/home-scenes.mjs';
import {stillAsleep,visiblePosture} from '../app/public/play-seating.js';
import {visibleOutfit,roomPoseSprite,sceneOutfitSprite,calibratedRoom} from '../app/public/play-scene.js';
import {ROOM,JIWAN,KORNEL} from '../app/public/play-dorm.js';

test('sleep detection separates a nap from sleep plans, past actions and other sleepers',()=>{
  for(const s of ['Alszik.','Éjszakai alvás','A kanapén szundít.','Lefekszik és elalszik.',
    'Szombat délelőtt alszik, a társa már ébren van.','Visszaaludt.','Szundikál.','Álomba merül.'])
    assert.equal(sleepingActivity(s),true,s);
  for(const s of ['A falszakaszon dolgozik.','Elalvás előtt olvas.','Aludni készül.',
    'Nem alszik.','Amikor a brigád már alszik, pakol.','Megnézi, hogy alszik-e.',
    'Olvas vagy alszik.','Tegnap aludt.','Alszik?','Az ágyon ül.'])
    assert.equal(sleepingActivity(s),false,s);
});

test('only actual local sleep or a resolved sleep detail triggers the override',()=>{
  const task={kind:'schedule',location_id:'home',activity:'Alszik.',privacy:'secret'};
  const pos=new Map([['a','home']]);
  pos.why=new Map([['a',task]]);
  assert.ok(asleepAt(pos,'a','home'));
  assert.equal(asleepAt(pos,'b','home'),false);
  pos.set('a','bedroom');
  assert.equal(asleepAt(pos,'a','home'),false);
  assert.equal(asleepAt(pos,'a','bedroom'),false);
  pos.details=new Map([['a',{kind:'sleep'}]]);
  assert.equal(asleepAt(pos,'a','bedroom'),true);
  pos.set('a','home');
  pos.details.set('a',{kind:'work'});
  assert.equal(asleepAt(pos,'a','home'),false);
  pos.details.clear();
  task.kind='routine_travel';
  assert.equal(asleepAt(pos,'a','home'),false);
});

const image_id='32af9e09-a2a3-4ea3-bc70-fed81a9b47f0';
const image_sha256='5970a41151972e2bd08b2d1e60a258677ff32b80c1f21481c98a9e88cc00e428';
const room=calibratedRoom({node:{location_id:ROOM},image_id,image_sha256});
function actor(id){
  return {id,posture:'sleep',sleep_outfit:'unclothed',sleep_pose:sleepPlacement(id,ROOM,image_id,image_sha256),
    room_poses:[{character_id:id,expression:'napi-alvas-takaroval'}],sprites:[{id:'standing',expression:'alap'}]};
}
test('two dorm beds use individual cutouts bound to actor, location and exact photograph',()=>{
  const a=actor(JIWAN),b=actor(KORNEL);
  const pose=p=>roomPoseSprite(p,null,room,null);
  assert.ok(pose(a).placement.x<pose(b).placement.x);
  assert.equal(pose({...a,room_poses:b.room_poses}),null);
  assert.equal(pose({...a,sleep_pose:b.sleep_pose}),null);
  assert.equal(sleepPlacement(JIWAN,ROOM,image_id,'changed'),undefined);
  assert.equal(sleepPlacement('other',ROOM,image_id,image_sha256),undefined);
  assert.equal(roomPoseSprite(a,null,{...room,fingerprint:'changed'},null),null);
  assert.equal(roomPoseSprite(a,null,{...room,location_id:'other'},null),null);
  assert.equal(pose({...a,room_poses:[{expression:'fekvo-alvas'}]}),null);
  assert.equal(visibleOutfit(a,room,null),'sleep');
  assert.equal(sceneOutfitSprite(a,'sleep'),null);
});
test('one actor wakes independently and can fall back asleep in the same visit',()=>{
  const a=actor(JIWAN),b=actor(KORNEL);
  const talk={status:'open',channel:'in_person',mode:'group',location_id:ROOM,
    participants:[{id:a.id},{id:b.id}],lines:[]};
  const add=text=>talk.lines.push({speaker:'character',speaker_id:a.id,text});
  add('Felüljek?');
  add('*Talán felülök.*');
  assert.ok(stillAsleep(a,talk));
  add('*Felülök az ágy szélén.*');
  assert.equal(stillAsleep(a,talk),false);
  assert.equal(visiblePosture(a,talk,room).state,'seated');
  assert.ok(stillAsleep(b,talk));
  assert.equal(stillAsleep(a,{...talk,channel:'phone'}),true);
  assert.notEqual(visibleOutfit(a,room,talk),'sleep');
  add('*Visszaalszom.*');
  assert.ok(stillAsleep(a,talk));
  add('*Kinyitja a szemét.*');
  assert.equal(stillAsleep(a,talk),false);
  talk.lines=[];
  add('*Felveszem a pólómat.*');
  assert.equal(stillAsleep(a,talk),false);
});
