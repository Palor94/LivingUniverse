import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {sceneRole,savedRole} from '../app/play/suggestion-roles.mjs';

const active='*Lassabban mozgok benned.*',passive='Maradj bennem.',neutral='Jó így veled.';
const choices=[active,passive,neutral];
const menu=v=>[...v.choices,...v.more_choices];
const url=v=>'/api/play/conversations/'+v.id;
const memo=(w,v)=>JSON.parse(w.app.db.prepare('SELECT memo_json FROM play_conversations WHERE id=?').get(v.id).memo_json);
const fix=(w,v,role)=>w.call(url(v)+'/body',{palor_role:role,reply_id:v.lines.at(-1).id});
const open=(w,text)=>w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text});

test('only an actual narrated change or an explicit player correction can reverse an established pair',()=>{
  const partner='Teszt Aladár';
  for(const player of ['Kipróbálnád, ha most én lennék a passzív?', 'Általában passzív vagyok.',
    'Tervezzük, hogy szerepet cserélünk.', 'Szerepet cserélünk?', '„Szerepet cserélünk.”',
    'Képzeld el, hogy bennem vagy.', 'Holnap szerepet cserélünk.', 'A következő alkalommal szerepet cserélünk.',
    'Emlékszel? Akkor is szerepet cseréltünk.',
    'Azt mondtad: „Most én vagyok a passzív.”', 'Majd szerepet cserélünk.', 'Ha szerepet cserélünk, jó lesz.',
    '*Belém hatolnak az ujjaid.*','*Leszállok rólad.*','*Hanyatt fekszem.*']){
    assert.equal(sceneRole('active',{player,partner}),'active',player);
    assert.equal(sceneRole('active',{reply:player,partner}),'active',player);
  }
  for(const player of ['*Szerepet cserélünk.*','*Kihúzom magam, majd szerepet cserélünk.*',
    '*Aladár behatol Palorba.*','Most én vagyok a passzív fél.','*Behatolsz belém.*','*Megfordulok, és belém csúszol.*']){
    assert.equal(sceneRole('active',{player,partner}),'passive',player);
  }
  const swap='*Szerepet cserélünk.*';
  assert.equal(sceneRole('passive',{player:swap,reply:swap,partner}),'active');
  assert.equal(sceneRole('active',{reply:'*Most szerepet cserélünk, én hatolok beléd.*',partner}),'passive');
  assert.equal(sceneRole('active',{reply:'Én vagyok az aktív. *Beléd hatolok.*',partner}),'active');
  assert.equal(savedRole({active_id:'a',passive_id:'b'},['a','c']),null);
});
function check(w,v,role){
  const [a,b]=role==='active'?[w.palor,w.a]:[w.a,w.palor];
  assert.deepEqual(v.scene_roles,{active_id:a.id,passive_id:b.id,active_name:a.name,passive_name:b.name});
  assert.deepEqual(memo(w,v).scene_roles,{active_id:a.id,passive_id:b.id});
  assert.ok(menu(v).includes(role==='active'?active:passive));
  assert.ok(!menu(v).includes(role==='active'?passive:active));
}

test('a saved pair outlasts the dialogue window, interrupted contact, a proposal and conflicting model output',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'Rendben.',beat:'sex',choices};
  let v=await open(w,'*Beléd hatolok.*');
  check(w,v,'active');
  w.control.reply={reply:'*Megcsókollak.*',beat:'kiss',choices,body:{acts:[{by:'Aladár',to:'Palor',act:'csókol',quote:'Megcsókollak'}]}};
  for(let i=0;i<18;i++)v=await w.turn(v,i?'Közel maradok.':'*Kihúzom magam belőled.*');
  assert.equal(memo(w,v).body.acts[0].act,'csókol');
  check(w,await w.call(url(v)),'active');
  w.control.reply={reply:'Benned vagyok.',beat:'sex',choices,body:{acts:[{by:'Aladár',to:'Palor',act:'behatol',quote:'Benned vagyok'}]}};
  for(const text of ['Cseréljünk szerepet?','Mi lenne, ha most én lennék a passzív?','*Hanyatt fekszem.* Most te diktálod a tempót.']){
    v=await w.turn(v,text);
    check(w,v,'active');
    assert.match(w.requests.at(-1).user,/Palor az aktív/);
    assert.ok(!v.body?.role_acts?.some(a=>a.act==='behatol'&&a.by===w.a.id));
  }
});

test('a real swap replaces both IDs together, undo restores them, stop and a fresh scene clear them',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'Értem.',beat:'sex',choices};
  const v=await open(w,'Én vagyok az aktív fél.');
  const swap=await w.turn(v,'*Szerepet cserélünk, és most te hatolsz belém.*');
  check(w,swap,'passive');
  assert.match(w.requests.at(-1).user,/Palor a passzív/);
  const undo=await w.call(url(v)+'/turn',{action:'undo',expected_reply_id:swap.last_turn.reply_id,request_key:'undo-role-switch'});
  check(w,undo,'active');
  const stopped=await w.call('/api/play/talk',{conversation_id:v.id,pace:'stop'});
  assert.equal(stopped.scene_roles??null,null);
  assert.equal(memo(w,v).scene_roles??null,null);
  w.control.reply={reply:'*Átölellek.*',beat:'kiss',choices};
  const fresh=await w.call('/api/play/talk',{conversation_id:v.id,intimate:true,text:'Kezdjük újra.'});
  assert.equal(fresh.scene_roles??null,null);
  assert.ok(menu(fresh).includes(passive)&&menu(fresh).includes(active));
});

test('manual pair correction is local, scoped to the latest reply and independent of a pose edit',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'*Rád nézek.*',beat:'kiss',choices};
  const v=await open(w,'Itt vagyok.');
  const calls=w.requests.length;
  const fixed=await fix(w,v,'passive');
  check(w,{...v,...fixed},'passive');
  assert.equal(w.requests.length,calls);
  const pose=await w.call(url(v)+'/body',{text:'Palor alul fekszik, Aladár ül.'});
  check(w,{...v,...pose},'passive');
  const next=await w.turn(v,'Most te kezdeményezel.');
  check(w,next,'passive');
  await assert.rejects(fix(w,v,'active'),/változott|frissíts/i);
  await assert.rejects(fix(w,next,'sideways'),/szerep/i);
  check(w,await w.call(url(v)),'passive');
  // The rejected inline option was never saved. A correction can remove the
  // old option but must not generate a replacement or spend another call.
  const flip=await fix(w,next,'active');
  assert.equal(flip.scene_roles.active_id,w.palor.id);
  assert.deepEqual(menu(flip),[neutral]);
  check(w,await w.turn(next,'Folytassuk.'),'active');
  await w.end(next);
  assert.equal(memo(w,v).scene_roles??null,null);
  assert.equal((await w.call(url(v))).scene_roles??null,null);
});

test('secondary body evidence can establish a pair once but cannot reverse it, including on a later page',async t=>{
  const w=await livingWorld(t);
  await w.call('/api/play/settings',{palor_suggestions:'separate'});
  const main={reply:'*Teljesen magamba fogadtalak.*',beat:'sex',choices};
  const act={by:'Palor',to:'Aladár',act:'behatol',with:'pénisz',quote:'Teljesen magamba fogadtalak'};
  const side={body:{acts:[act]},choices:[passive,active]};
  Object.defineProperty(w.control,'reply',{get(){
    return w.requests.at(-1).system.includes('Palor következő lépéseit javaslod')?side:main;
  }});
  const v=await open(w,'Itt vagyok.');
  check(w,v,'active');
  main.reply='*Megölellek.*';
  side.body.acts=[{...act,by:'Aladár',to:'Palor',quote:'Megölellek'}];
  const next=await w.turn(v,'Maradjunk így.');
  check(w,next,'active');
  check(w,await w.call(url(v)),'active');
  for(const req of w.requests.slice(-2))assert.match(req.user,/Palor az aktív/);
  assert.ok(!next.body?.role_acts?.some(a=>a.act==='behatol'&&a.by===w.a.id));
});

test('a role assignment cannot target a phone call, an ordinary meeting, or a group',async t=>{
  const w=await livingWorld(t);
  for(const channel of ['phone','in_person','group']){
    const v=await w.start(channel);
    await assert.rejects(fix(w,v,'active'),/jelenet|beszélgetés/);
    assert.equal((await w.call(url(v))).scene_roles??null,null);
    await w.end(v);
  }
});

test('the pair survives settling, then expires on real closure, not when contact stops',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'Rendben.',beat:'sex',choices};
  const v=await open(w,'*Beléd hatolok.*');
  w.control.reply={reply:'Pihenjünk.',beat:'after',choices};
  const resting=await w.turn(v,'Jó így.');
  assert.equal(memo(w,resting).intimacy_arc.phase,'settling');
  check(w,resting,'active');
  check(w,await w.call(url(resting)),'active');
  w.control.reply={reply:'*Átölellek.*',beat:'sex',intimacy_arc:{phase:'building',quote:'Átölellek'},choices};
  const resumed=await w.turn(resting,'Most folytassuk.');
  check(w,resumed,'active');
  w.control.reply={reply:'Befejeztük.',beat:'talk',intimacy_arc:{phase:'closed',quote:'Befejeztük'},choices:[]};
  const closed=await w.turn(resumed,'Most beszélgessünk.');
  assert.equal(closed.mode,'normal');
  assert.equal(closed.scene_roles,null);
  assert.equal(memo(w,closed).scene_roles??null,null);
});
