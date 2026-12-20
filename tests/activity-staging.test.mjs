import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {assignActivitySlots,freeActivityFloor} from '../app/public/play-seating.js';
import {roomPoseSprite,visibleOutfit,roomFigures,calibratedRoom} from '../app/public/play-scene.js';
import {entryPose} from '../app/public/gardony-staging.js';
import {cleanRoomCalibration} from '../app/room-calibration.mjs';
import {livingWorld} from './helpers/living-world.mjs';

const room={location_id:'cafe',backdrop:'image',fingerprint:'hash',camera:'wide'};
const point=(x,slot)=>({x,y:.39,width:.19,slot});
const left=point(.2,'left'),right=point(.58,'right');
const people=['a','b','c'].map(id=>({id,activity:'Leül egy kávéra.'}));
const pose=(id,mark=left,slots=[right],expression='ulo-kavezo')=>({id:'cut-'+id,expression,width:768,height:1180,
  placement:{expression,kind:'scheduled',outfit:'dressed',markers:['leül egy kávéra'],...mark,slots}});
const make=()=>new Map(people.map(({id})=>[id,pose(id)]));
test('one place per guest, room-specific alternatives, stable order and overflow portraits',()=>{
  const poses=make(),cast=assignActivitySlots(people,poses,{room});
  assert.equal(cast.get('a').placement.x,left.x);
  assert.equal(cast.get('b').placement.x,right.x);
  assert.equal(cast.get('b').id,'cut-b');
  assert.equal(cast.get('c'),null);
  assert.deepEqual(assignActivitySlots([...people].reverse(),poses,{room}),cast);
  assert.equal(poses.get('b').placement.x,left.x);
  const hold=entryPose({location_id:'cafe',image_id:'image',image_sha256:'hash',people:people.map(p=>({...p,visible_cut:{
    expression:'ulo-kavezo',state:'seated',outfit:'dressed',slot_index:cast.get(p.id)?.slot_index}}))});
  const reload=assignActivitySlots(people.slice(1),poses,{room,entry:structuredClone(hold)});
  assert.equal(reload.get('b').placement.x,right.x);
  assert.equal(reload.get('c').placement.x,left.x);
  assert.equal(assignActivitySlots([people[2]],poses,{room,entry:hold}).get('c').id,'cut-c');
  assert.equal(assignActivitySlots([people[1]],poses,{room:{...room,fingerprint:'new'},entry:hold}).get('b').placement.x,left.x);
});
test('different actors cannot share a slot or overlapping footprints, and a fixed owner gets priority',()=>{
  const poses=make();
  poses.set('b',pose('b',point(.21,'similar'),[]));
  poses.set('c',pose('c',point(.82,'right'),[]));
  const cast=assignActivitySlots(people,poses,{room});
  assert.equal(cast.get('b')?.placement.x,.21);
  assert.equal(cast.get('a')?.placement.x,right.x);
  assert.equal(cast.get('c'),null);
  for(const item of [{character_id:'other'},{image_sha256:'changed'},{x:-1},{width:0},{camera:'detail'},{contact:false}]){
    poses.set('a',pose('a',left,[{...right,...item}]));
    assert.equal(assignActivitySlots(people.slice(0,2),poses,{room}).get('a'),null);
  }
});
test('a guest getting up beside a seated partner has a real, clear floor point or an inset',()=>{
  const stage={...room,floor:[[.3,.8,.55],[.66,.86,.61]]};
  const slots=new Map([['a',pose('a')]]);
  const floor=freeActivityFloor(stage,slots,[{id:'b'},{id:'c'}]);
  assert.equal(floor.get('b').index,1);
  assert.equal(floor.has('c'),false);
  const frame={W:1000,H:610,iw:1000,ih:610,dx:0,dy:0,s:1};
  const standing=roomFigures(frame,{...stage,activityFloor:floor},['b','a']).get('b');
  assert.equal(standing.x,660);
  assert.ok(standing.x-standing.maxWidth/2>1000*(left.x+left.width));
  assert.equal(freeActivityFloor({...stage,floor:[stage.floor[0]]},slots,[{id:'b'}]).size,0);
});
test('a walker can actually stop, resume and sit down while the other walker keeps his own mark',()=>{
  const person={id:'a',activity:'Sétál a parkban.',room_poses:[{id:'walk',expression:'seta-park'}]};
  const stage={...room,activityPoses:{a:[{...left,expression:'seta-park',markers:['sétál'],outfit:'dressed'}]}};
  const talk={channel:'in_person',status:'open',character:person,location_id:'cafe',lines:[]};
  const select=()=>roomPoseSprite(person,talk,stage,null,'dressed')?.id;
  for(const [text,expected] of [['Megálljak?','walk'],['Megállok egy kis időre.',undefined],
    ['Megint sétálok.','walk'],['Megállok a pad mellett.',undefined],
    ['Újra sétálok.','walk'],['Leülök a padra.',undefined]]){
    talk.lines.push({speaker:'character',text:'*'+text+'*'});assert.equal(select(),expected,text);
  }
});
test('a short coffee break does not undo sitting on the chair',()=>{
  const person={id:'a',activity:'Leül egy kávéra, és megáll egy kis időre.',room_poses:[{id:'cut',expression:'ulo-kavezo'}]};
  const stage={...room,activityPoses:{a:[pose('a').placement]}};
  assert.equal(roomPoseSprite(person,null,stage,null,'dressed')?.id,'cut');
});
test('a specific scheduled walk or coffee break outranks a longer general marker, but not a conversation stop',()=>{
  for(const [activity,expression,older,marker] of [
    ['Sétál, megmozgatja magát, és megáll egy kis szünetre.','seta-park','flort-park','sétál'],
    ['Leül egy kávéra, és megáll egy kis időre.','ulo-kavezo','napi-a-barataival-kavezik','leül egy kávéra']
  ]){
    const person={id:'a',activity,room_poses:[{id:'new',expression},{id:'old',expression:older}]};
    const stage={...room,activityPoses:{a:[{...left,expression:older,markers:[activity],outfit:'dressed'},
      {...right,expression,markers:[marker],outfit:'dressed'}]}};
    assert.equal(roomPoseSprite(person,null,stage,null,'dressed')?.id,'new');
    const talk={channel:'in_person',status:'open',character:person,location_id:'cafe',lines:[{speaker:'character',text:'*Megállok a pad mellett.*'}]};
    assert.equal(roomPoseSprite(person,talk,stage,null,'dressed'),null);
  }
});
test('a legacy park mark remembers the walk on greeting but yields to a real stop',()=>{
  const person={id:'a',activity:'Sétál a parkban.',room_poses:[{id:'walk',expression:'seta-park'}]};
  const stage={...room,actorPoses:{a:{...left,expression:'seta-park',kind:'park_walk'}}};
  const talk={channel:'in_person',status:'open',character:person,location_id:'cafe',lines:[]};
  const select=()=>roomPoseSprite(person,talk,stage,null,'dressed')?.id;
  assert.equal(select(),'walk');
  talk.entry_pose=entryPose({location_id:'cafe',image_id:'image',image_sha256:'hash',people:[{...person,
    visible_cut:{expression:'seta-park',outfit:'dressed',state:'standing',slot_index:0}}]});
  person.activity='';
  assert.equal(select(),'walk');
  person.activity='Sétál a parkban.';
  talk.lines.push({speaker:'character',text:'*Megállok a parkban.*'});
  assert.equal(select(),undefined);
  talk.lines.push({speaker:'character',text:'*Újra sétálok.*'});
  assert.equal(select(),'walk');
});
test('a sketchbook and dictionary require their own named activities, matching actor and wardrobe',()=>{
  const variants=['seta-park','seta-park-vazlat','seta-park-szotar'];
  const person={id:'a',room_poses:variants.map(expression=>({id:expression,expression,character_id:'a'}))};
  const marks=variants.map((expression,i)=>({...left,expression,outfit:'dressed',slots:[right],markers:[
    ['sétál'],['vázlatokat készít'],['szótárfüzettel']][i]}));
  const stage={...room,activityPoses:{a:marks}};
  const pick=(talk=null,outfit='dressed')=>roomPoseSprite(person,talk,stage,null,outfit);
  for(const [index,activity] of [[1,'Vasárnap délután sétál a parkban, és közben vázlatokat készít.'],
    [2,'Vasárnap a parkban sétál, szótárfüzettel a kezében.']]){
    person.activity=activity;
    const pose=pick();
    assert.equal(pose?.id,variants[index]);
    assert.equal(assignActivitySlots([person],new Map([['a',pose]]),{room:stage}).get('a')?.id,pose.id);
    assert.equal(pick(null,'shirtless'),null);
    person.room_poses[index].character_id='other';assert.equal(pick()?.id,'seta-park');
    person.room_poses[index].character_id='a';
    const talk={channel:'in_person',status:'open',character:person,location_id:'cafe',lines:[],
      entry_pose:entryPose({location_id:'cafe',image_id:'image',image_sha256:'hash',people:[{...person,
        visible_cut:{expression:pose.expression,outfit:'dressed',state:'standing',slot_index:1}}]})};
    person.activity='';
    assert.equal(pick(talk)?.id,pose.id);
    talk.lines.push({speaker:'character',text:'*Megállok a pad mellett.*'});assert.equal(pick(talk),null);
    talk.lines.push({speaker:'character',text:'*Újra sétálok.*'});assert.equal(pick(talk)?.id,'seta-park');
  }
  person.activity='Sétál egyet, kiszellőzteti a fejét.';
  marks[1].markers=['sétál'];
  assert.equal(pick()?.id,'seta-park');
  person.room_poses.shift();
  assert.equal(pick(),null);
});
test('saving a calibration keeps the approved alternatives and rejects an invalid or foreign mark',()=>{
  const id='00000000-0000-0000-0000-000000000001';
  const save=slot=>cleanRoomCalibration({floor:[[.2,.7,.5]],activityPoses:{[id]:[pose(id,left,[slot]).placement]}}).activityPoses[id][0];
  const extra={...right,flip:true,occlusion:[[.55,.61],[.64,.61],[.62,.75]]};
  assert.deepEqual(save(extra).slots,[extra]);
  assert.equal(save(extra).slot,'left');
  for(const change of [{x:-1},{x:.95},{width:0},{y:1},{character_id:'other'},{occlusion:[[.1,.2]]}]){
    assert.throws(()=>save({...extra,...change}));
  }
});
test('a venue-specific outfit survives a new street base, but still follows explicit clothing changes',()=>{
  const actor={id:'a',venue_outfit:'shirtless',sprites:[{id:'street',expression:'alap'}]};
  const here={location_id:'forest',meeting_outfit:'if_shirtless_only'};
  assert.equal(visibleOutfit(actor,here,null),'shirtless');
  assert.equal(visibleOutfit(actor,{location_id:'street'},null),'dressed');
  assert.equal(visibleOutfit({...actor,beach_outfit:'intimate'},here,null),'intimate');
  const talk={channel:'in_person',status:'open',character:actor,clothing:{people:[{id:'a',items:[{slot:'top',state:'worn'}],coverage:{upper_body:'covered'}}]}};
  assert.equal(visibleOutfit(actor,here,talk),'dressed');
});
test('opening a conversation at a crowded café saves only the guest’s own calibrated seat and restores it on reload',async t=>{
  const w=await livingWorld(t),db=w.app.db;
  const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9sAAAAASUVORK5CYII=','base64');
  await writeFile(join(w.root,'cafe.png'),bytes);
  const image_id='sample',image_sha256=createHash('sha256').update(bytes).digest('hex');
  db.prepare("INSERT INTO media(id,relative_path,folder,kind,size,modified_at,created_at) VALUES(?,'cafe.png','','image',?,'today','today')").run(image_id,bytes.length);
  db.prepare('INSERT INTO media_tags(media_id,tag_id) SELECT ?,tag_id FROM locations WHERE id=?').run(image_id,w.cafe.id);
  const save=(key,value)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(value));
  const people=[w.a,w.b,w.c].sort((a,b)=>a.id.localeCompare(b.id));
  const actors={},cell={location_id:w.cafe.id,activity:'Leül egy kávéra.',privacy:'public'};
  for(const {id} of people){
    db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,width,height,updated_at,outfit) VALUES(?,?,'ulo-kavezo',?,?,1,100,170,'today','room_pose')").run('cut-'+id,id,'fixture/'+id,'hash-'+id);
    actors[id]=[pose(id).placement];
    save('world:schedule:'+id,{hours:{'4|h10':cell},entries:[]});
  }
  save('play:room-calibration:'+w.cafe.id+':'+image_id,{image_id,image_sha256,calibration:{floor:[[.44,.8,.55]]}});
  save('play:activity-poses:'+w.cafe.id+':'+image_sha256,{image_id,image_sha256,actors});
  const scene=await w.call('/api/play/place/n-cafe'),room=calibratedRoom(scene);
  assert.equal(scene.image_sha256,image_sha256);
  for(const i of [1,2]){
    const id=people[i].id;
    const started=await w.start('in_person','Szia!',id);
    const reloaded=await w.call('/api/play/conversations/'+started.id);
    const entry=reloaded.entry_pose;
    assert.equal(entry?.people?.length,1);
    const [guest]=entry.people;
    assert.equal(guest.id,id);
    assert.equal(guest.expression,'ulo-kavezo');
    assert.equal(guest.slot_index,i===1?1:undefined);
    assert.equal(guest.x,undefined);
    const person={...scene.people.find(p=>p.id===id),activity:''};
    const cut=roomPoseSprite(person,reloaded,room,null,'dressed');
    const focused=assignActivitySlots([person],new Map([[id,cut]]),{room,entry}).get(id);
    assert.equal(focused?.id,'cut-'+id);
    assert.equal(focused.placement.x,i===1?right.x:left.x);
    await w.end(started);
  }
});
