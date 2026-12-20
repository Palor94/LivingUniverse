import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduledSprite} from '../app/play/scheduled-sprite.mjs';
import {portableActivityPose} from '../app/public/play-seating.js';
import {livingWorld} from './helpers/living-world.mjs';

const row={id:'sprite',outfit:'room_pose',expression:'mozdulat-ora',character_id:'actor'};
const task={kind:'schedule',location_id:'gym',activity:'Az óráját nézi.',privacy:'public'};
const binding={...task,character_id:row.character_id,sprite_id:row.id,expression:row.expression,
  outfit:'shirtless',scale:.71,cue:'Az óráját nézi'};
const actor={id:'actor',room_poses:[row],activity:task.activity};
test('a visit resolves the scheduled cutout through the actual roster and drops changed files',async t=>{
  const {app,call,a,cafe}=await livingWorld(t,{playRandom:()=>.99});
  const put=(key,value)=>app.db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES (?,?)').run(key,JSON.stringify(value));
  put('world:schedule:'+a.id,{hours:{'4|h10':{...task,location_id:cafe.id}},entries:[]});
  app.db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,updated_at,outfit) VALUES ('sprite',?,?,'test.png','old',1,'now','room_pose')").run(a.id,row.expression);
  put('play:scheduled-sprites:'+cafe.id,[{...binding,location_id:cafe.id,character_id:a.id,sha256:'old'}]);
  const visit=async()=> (await call('/api/play/place/n-cafe')).people.find(p=>p.id===a.id);
  const p=await visit();
  assert.equal(p.scheduled_sprite?.sprite_id,'sprite');
  assert.equal(portableActivityPose(p,null,p.routine_outfit,{location:cafe.id})?.id,'sprite');
  app.db.prepare("UPDATE character_sprites SET sha256='changed' WHERE id='sprite'").run();
  assert.equal((await visit()).scheduled_sprite,undefined);
});
test('only the current public action, its own actor and the correct room can select a scheduled image',()=>{
  const pick=(p={},t={},b={},others=[])=>scheduledSprite({...actor,...p},{...task,...t},'gym',[{...binding,...b}],others);
  assert.equal(pick().sprite_id,row.id);
  for(const t of [{privacy:'private'},{location_id:'park'},{activity:'Sétál.'},{kind:'event'},{hygiene:true}])
    assert.equal(pick({},t),null);
  for(const p of [{id:'other'},{posture:'sleep'},{street_walk:{}},{room_poses:[]}])assert.equal(pick(p),null);
  assert.equal(pick({},{},{partner:'b'}),null);
  assert.equal(pick({},{},{partner:'b',solo:'Bemelegít.'}).solo,'Bemelegít.');
  assert.equal(pick({},{},{partner:'b',solo:'Bemelegít.'},[{id:'b'}]).solo,undefined);
  assert.ok(pick({},{},{partner:'b'},[{id:'b'}]));
});
test('arrival, outfit, conversation and stopping use the same verified image',()=>{
  const person={...actor,scheduled_sprite:scheduledSprite(actor,task,'gym',[binding])};
  const pick=(text,outfit='shirtless',location='gym')=>portableActivityPose(person,text&&{
    channel:'in_person',status:'open',location_id:location,character:actor,
    lines:[{speaker:'character',speaker_id:actor.id,text}]},outfit,{location});
  assert.equal(pick(null)?.pose_scale,.71);
  assert.equal(pick('*Az óráját nézi*')?.id,'sprite');
  for(const text of ['*Feláll.*','*Nem az óráját nézi*','*Az óráját nézi?*','*Abbahagyja.*'])assert.equal(pick(text),null);
  assert.equal(pick(null,'dressed'),null);
  assert.equal(pick(null,'shirtless','other'),null);
});
