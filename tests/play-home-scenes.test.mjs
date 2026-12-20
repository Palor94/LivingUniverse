import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {observedRoutine,homeScene,homeContext,sleepPlacement} from '../app/play/home-scenes.mjs';
import {calibratedRoom,roomPoseSprite,visibleOutfit,keepsRoomPose,sceneOutfitSprite} from '../app/public/play-scene.js';
import {clothingState} from '../app/clothing-continuity.mjs';
import {detailsA} from '../app/play/home-details-a.mjs';
import {detailsB} from '../app/play/home-details-b.mjs';

const id='1f3927c7-497f-45ae-8940-eb6bbf6785a7',location='badb866d-7903-4904-ae32-30db3d51f8aa';
const photo='2e3f0a30-112b-4978-b178-76c71df62ad4',hash='6e4169468d32b3d911d1e0b749953c8d9ea3061eccde2c5668c243548ad81083';
const now=new Date('2026-12-19T13:00:00');
const cell={activity:'Félmeztelenül a szobanövényt forgatja. Titkos gondolat.',privacy:'private',location_id:location};
const scene=homeScene(()=>null,location,photo,hash,now);
const room=calibratedRoom({node:{location_id:location},image_id:photo,image_sha256:hash,room_scene:scene});

test('ten different rooms each offer five distinct, usable details and one visible consequence',()=>{
  const rooms=[...detailsA,...detailsB];
  assert.equal(rooms.length,10);
  assert.equal(new Set(rooms.map(s=>s.prop.kind)).size,10);
  for(const s of rooms){
    assert.equal(s.objects.length,5);
    assert.equal(new Set(s.objects.map(o=>o.id)).size,5);
    assert.ok(s.objects[0].done.detail);
    for(const o of s.objects){
      assert.ok(o.x>0&&o.x<1&&o.y>0&&o.y<1);
      assert.ok(o.lines.length>=2&&o.lines.every(line=>line.trim()));
    }
  }
  assert.equal(room.featured.owner,id);
  assert.equal(homeScene(()=>assert.fail(),location,photo,'wrong',now),undefined);
  assert.equal(homeScene(()=>assert.fail(),location,'other',hash,now),undefined);
  assert.equal(calibratedRoom({node:{location_id:location},image_id:photo,image_sha256:'other',room_scene:scene})?.featured,undefined);
});

test('private routines yield only a visible cue and only at their actual location',()=>{
  const view=observedRoutine(id,cell,location);
  assert.equal(view.pose.expression,'napi-szobanoveny');
  assert.equal(view.outfit,'shirtless');
  assert.ok(!JSON.stringify(view).includes('Titkos'));
  assert.equal(observedRoutine(id,cell,'away'),null);
  assert.equal(observedRoutine('another',cell,location),null);
  for(const privacy of ['secret',undefined,'unknown'])assert.equal(observedRoutine(id,{...cell,privacy},location),null);
  assert.equal(observedRoutine(id,{...cell,activity:'Félmeztelenül alszik.'},location),null);
});

test('arrival clothing is a default only, not a fictional item or an override',()=>{
  const actor={id,name:'A',routineOutfit:'shirtless'};
  const initial=clothingState(null,[actor]);
  const p=initial.people[0];
  assert.equal(p.coverage.upper_body,'bare');assert.equal(p.coverage.lower_body,'covered');
  assert.deepEqual(p.items,[]);
  p.coverage.upper_body='covered';
  assert.equal(clothingState({clothing:initial},[actor]).people[0].coverage.upper_body,'covered');
  assert.equal(clothingState(null,[{id}]).people[0].coverage.upper_body,'unknown');
});

test('a neutral reply preserves a fitted pose, an actual action or wardrobe change releases it',()=>{
  const {pose}=observedRoutine(id,cell,location);
  const person={id,routine_outfit:'shirtless',routine_pose:pose,room_poses:[{character_id:id,expression:pose.expression}]};
  const chat={channel:'in_person',status:'open',character:{id},location_id:location,lines:[{speaker:'character',text:'Szervusz.'}]};
  assert.equal(visibleOutfit(person,{},null),'shirtless');
  assert.equal(keepsRoomPose(roomPoseSprite(person,chat,room,'bare','shirtless')),true);
  assert.equal(roomPoseSprite(person,chat,room,'covered','dressed')?.placement?.routine,undefined);
  chat.lines.push({speaker:'character',text:'*Leteszem a cserepet és leülök.*'});
  assert.equal(roomPoseSprite(person,chat,room,'bare','shirtless')?.placement?.routine,undefined);
  person.room_poses[0].character_id='wrong';
  assert.equal(roomPoseSprite(person,null,room,null,'shirtless'),null);
});

test('the first choice requires a sent, active, same-room, direct turn on a prior calendar day',()=>{
  const db=new DatabaseSync(':memory:');
  try{
    db.exec(`CREATE TABLE play_conversations(id,character_id,channel,mode,rewound_at);
      CREATE TABLE active_play_lines(id,conversation_id,speaker,text,created_at);
      CREATE TABLE play_line_frames(line_id,state_json);`);
    const one=(q,...args)=>db.prepare(q).get(...args);
    const stage=()=>homeScene(one,location,photo,hash,now).stage;
    const first=scene.objects[0].lines[0];
    db.prepare("INSERT INTO play_conversations VALUES (1,?,'in_person','solo',NULL)").run(id);
    db.prepare("INSERT INTO active_play_lines VALUES (2,1,'palor',?,?)").run(first,now.toISOString());
    db.prepare("INSERT INTO play_line_frames VALUES (2,?)").run(JSON.stringify({location_id:location}));
    assert.equal(stage(),'base');
    db.prepare('UPDATE active_play_lines SET created_at=?').run(new Date('2026-12-18T23:59:59').toISOString());
    assert.equal(stage(),'done');
    assert.ok(homeContext(one,location,now)[0].includes(scene.objects[0].done.detail));
    for(const q of ["UPDATE play_conversations SET mode='group'","UPDATE play_conversations SET channel='phone'",
      "UPDATE play_conversations SET rewound_at=1","UPDATE play_conversations SET character_id='other'",
      "UPDATE active_play_lines SET text='different'","UPDATE active_play_lines SET speaker='character'",
      "UPDATE play_line_frames SET state_json='{}'","DELETE FROM active_play_lines"]){
      db.exec('BEGIN');db.exec(q);assert.equal(stage(),'base');assert.deepEqual(homeContext(one,location,now),[]);db.exec('ROLLBACK');
    }
  }finally{db.close();}
});

test('two sleepers share one photograph without inheriting each other’s sleeping marks',()=>{
  const ids=['2cd0be95-2a3e-4807-8ff5-06350a793b17','13f4bcea-1b77-42bf-be82-e284922f1fd5'];
  const loc='39f0f8f5-4f3a-4d28-bdc0-de7cbec1699e',image='468fd34a-f0e2-46ac-8db2-7222471426c0',sha='de2fa5ad77103fc550b79438d589ac6fe1b3b724b9b5a85b168d99112b855917';
  const people=ids.map(id=>({id,posture:'sleep',sleep_outfit:'unclothed',sleep_pose:sleepPlacement(id,loc,image,sha),
    room_poses:[{expression:'napi-alvas-takaroval',character_id:id}]}));
  const room=calibratedRoom({node:{location_id:loc},image_id:image,image_sha256:sha,people});
  const [a,b]=people.map(p=>roomPoseSprite(p,null,room,null,'dressed'));
  assert.ok(a.placement.y<b.placement.y&&a.placement.depth<b.placement.depth);
  assert.equal(sleepPlacement(ids[0],loc,image,'changed'),undefined);
  const chat={status:'open',channel:'in_person',location_id:loc,character:{id:ids[0]},lines:[{speaker:'character',text:'*Felkelek az ágyról.*'}]};
  assert.notEqual(roomPoseSprite(people[0],chat,room,null,'dressed')?.expression,a.expression);
});

test('a private grooming cue keeps the correct actor and gives way to new movements',()=>{
  const task={...cell,activity:'Félmeztelenül törölközik. Más személyes részlet.'};
  const visible=observedRoutine(id,task,location);
  assert.equal(visible.prop,'allo-torolkozo');
  const towel={id:'own',expression:visible.prop,character_id:id},base={id:'base',expression:'alap'};
  const actor={id,routine_outfit:visible.outfit,routine_prop:visible.prop,room_poses:[towel],sprites_shirtless:[base]};
  assert.equal(sceneOutfitSprite(actor,'shirtless'),towel);
  const talk={channel:'in_person',status:'open',character:{id},lines:[{speaker:'character',text:'*Leteszem a törölközőt.*'}]};
  assert.equal(sceneOutfitSprite(actor,'shirtless',null,talk),base);
  assert.notEqual(sceneOutfitSprite(actor,'dressed'),towel);
});

test('a shopping basket is limited to the dressed shopper',()=>{
  const sprite={expression:'napi-bevasarlas',character_id:id};
  const p={id,routine_prop:sprite.expression,room_poses:[sprite],sprites:[{expression:'alap'}]};
  assert.equal(sceneOutfitSprite(p,'dressed'),sprite);
  assert.notEqual(sceneOutfitSprite({...p,id:'other'},'dressed'),sprite);
  assert.notEqual(sceneOutfitSprite(p,'shirtless'),sprite);
});
