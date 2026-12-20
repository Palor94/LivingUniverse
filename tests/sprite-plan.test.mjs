import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {inferPose,placementFor,planFrame,suggestedPlacement,saunaPhoto} from '../app/public/sprite-plan.js';
import {scheduledSprite} from '../app/play/scheduled-sprite.mjs';
import {portableActivityPose} from '../app/public/play-seating.js';
import {livingWorld} from './helpers/living-world.mjs';

test('the first concrete action drives the pose and a replaced photo loses its marks',()=>{
  for(const [text,kind] of [['Ülve megtörli a homlokát.','sit'],['Leül, majd sétál.','sit'],
    ['Öltözés közben felnéz.','change'],['Állva olvas, majd leül.','stand'],['Guggolva köt cipőt.','crouch'],
    ['Földön ül.','ground'],['Térdel a kertben.','kneel'],['Sétál.','walk'],['Fekszik.','lie'],['Nem ül le.','stand']])
    assert.equal(inferPose(text),kind,text);
  assert.equal(suggestedPlacement({kind:'sit',image:saunaPhoto,hash:'changed'}).source,'manual');
  assert.equal(placementFor('sit',{x:.5,seat:.6,foot:.5,hip:.67}),null);
  assert.equal(placementFor('stand',{x:NaN,top:.1,foot:.8}),null);
});
test('a later intention is not a posture and greetings cannot resurrect an abandoned pose',()=>{
  const actor={id:'a',room_poses:[{character_id:'a',outfit:'room_pose',expression:'walk',id:'sprite'}]};
  const task={location_id:'l',kind:'schedule',privacy:'public',activity:'A kilátóhoz sétál, majd leül.'};
  const item={...task,character_id:'a',sprite_id:'sprite',outfit:'shirtless',expression:'walk',
    image_id:'i',image_sha256:'h',placement:{kind:'walk',x:.5,foot:.9,top:.2}};
  actor.scheduled_sprite=scheduledSprite(actor,task,'l',[item],[actor],{image:'i',hash:'h'});
  const pose=(...texts)=>portableActivityPose(actor,{channel:'in_person',status:'open',location_id:'l',character:actor,
    lines:texts.map(text=>({text,speaker:'character'}))},'shirtless',{location:'l'});
  assert.equal(actor.scheduled_sprite.cue,'A kilátóhoz sétál');
  assert.equal(pose('Szia!')?.id,'sprite');
  assert.equal(pose('*A kilátóhoz sétál.*','Szia!')?.id,'sprite');
  assert.equal(pose('*Megáll.*','Szia!'),null);
  assert.equal(pose('*Nem indul el.*'),null);
});
test('photo contact and size are consistent at laptop resolutions',()=>{
  const placement={kind:'sit',x:.55,seat:.58,foot:.76,hip:.65};
  for(const [W,H] of [[1280,720],[1920,1080],[1100,800]]){
    const f=planFrame({W,H,iw:1600,ih:900,placement});
    const y=v=>(f.actorY+v*f.height-f.dy)/(f.s*f.ih);
    assert.ok(Math.abs(y(.65)-placement.seat)<1e-8);
    assert.ok(Math.abs(y(1)-placement.foot)<1e-8);
    assert.ok(f.height>.65*H&&f.actorY+f.height<=H-71);
  }
});
test('a creator can prepare, review and reuse one exact pose without changing the schedule or canon',async t=>{
  const {app,call,a,cafe,root}=await livingWorld(t);
  const sql=(q,...args)=>app.db.prepare(q).run(...args);
  const insert=(id,expression,outfit)=>sql("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,width,height,updated_at,outfit) VALUES (?,?,?,?,?,1,640,960,'now',?)",id,a.id,expression,id+'.png',id,outfit);
  const cell={location_id:cafe.id,activity:'Ülve egy könyvet lapoz.',privacy:'public'};
  const schedule=JSON.stringify({hours:{'4|h10':cell,'4|h12':{...cell,privacy:'secret',activity:'Titok'}},entries:[]});
  sql('INSERT OR REPLACE INTO application_settings(key,value) VALUES (?,?)','world:schedule:'+a.id,schedule);
  await writeFile(join(root,'photo.png'),'test');
  sql("INSERT INTO media(id,relative_path,folder,kind,size,modified_at,created_at) VALUES ('photo','photo.png','','image',4,'2026-01-01','2026-01-01')");
  sql('INSERT INTO media_tags VALUES(?,?)','photo',cafe.tag_id);
  const plan=body=>call('/api/play/sprite-plan',{character_id:a.id,...body});
  const {actions}=await plan({});
  assert.equal(actions.length,1);
  const key=actions[0].key;
  assert.equal((await plan({key})).prompt,null);
  insert('source','alap','dressed');
  const first=await plan({key});
  assert.equal(first.needsPoint,true);
  const args={key,placement:{x:.51,foot:.78,seat:.62,hip:.66}};
  const draft=await plan(args);
  assert.match(draft.prompt,/66%/);
  assert.doesNotMatch(draft.prompt,/standing upright|Titok/);
  insert('new',draft.expression,'room_pose');
  const review=await plan(args);
  const apply={...args,apply:true,revision:review.revision,sprite_id:'new',sha256:'new',face_ok:true,body_ok:true,contact_ok:true};
  await assert.rejects(plan({...apply,body_ok:false}));
  await assert.rejects(plan({...apply,revision:'old'}));
  assert.equal((await plan(apply)).active,true);
  assert.equal((await plan({key})).active,true);
  assert.equal((await plan({...args,placement:{...args.placement,x:.42}})).active,false);
  const value=k=>app.db.prepare('SELECT value FROM application_settings WHERE key=?').get(k).value;
  const bindings=JSON.parse(value('play:scheduled-sprites:'+cafe.id));
  const person={id:a.id,room_poses:[{id:'new',expression:draft.expression,outfit:'room_pose',character_id:a.id}]};
  const pick=hash=>scheduledSprite(person,{...cell,kind:'schedule'},cafe.id,bindings,[person],{image:'photo',hash});
  assert.equal(pick(draft.plan.image_sha256).placement.seat,.62);
  assert.equal(pick('changed'),null);
  assert.equal(value('world:schedule:'+a.id),schedule);
});
