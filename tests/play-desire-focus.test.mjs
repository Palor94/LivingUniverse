import {test} from 'node:test';
import assert from 'node:assert/strict';
import {conversationFocus} from '../app/conversation-focus.mjs';
import {stanceLines} from '../app/stance.mjs';
import {desireCue} from '../app/profile-prompt.mjs';
import {desireRefusal} from '../app/play/pair-memory.mjs';
import {resistanceState} from '../app/play/yielding.mjs';
import {entry,livingWorld} from './helpers/living-world.mjs';

test('active attraction has its own direction without changing a deferred invitation or assigning consent',()=>{
  for(const group of [false,true]){
    const active=conversationFocus({intimate:true,group});
    assert.match(active,/Kölcsönös közeledéskor.*saját vágya/);
    assert.match(active,/nemet mond, megáll vagy bizonytalan, azonnal álljatok meg/);
    assert.doesNotMatch(active,/kifejezetten megtagadni/);
    assert.match(conversationFocus({group}),/kifejezetten megtagadni/);
  }
  const arrival={kind:'intimacy',current:true,answer:'deferred'};
  assert.equal(conversationFocus({arrival,intimate:true}),conversationFocus({arrival}));
  assert.match(conversationFocus({intimate:true,initiative:'observe'}),/Korábbi megállását és határait/);
  assert.match(stanceLines({})[0],/másra terelheted/);
  assert.match(stanceLines({},{intimate:true})[0],/mindkettőtök határait/);
});

test('the opening cue draws on his own strongest motive once, without quoting a private field',()=>{
  const cue=profile=>desireCue(profile,{opening:true});
  const p={values:{orientation:entry('SAJÁT-ÖNKÉP'),attachment:entry(9),autonomy:entry(8)}};
  const original=structuredClone(p);
  assert.match(cue(p),/vonzalmad.*közelség iránti vágyad/);
  assert.doesNotMatch(cue(p),/SAJÁT-ÖNKÉP/);
  assert.equal(desireCue(p,{opening:false}),'');
  assert.deepEqual(p,original);
  assert.match(cue({legacy:{sexuality:'Heteroszexuális.'}}),/mi fogott meg/);
  assert.equal(cue({legacy:{sexuality:'A meleg takarót kedveli.'}}),'');
  assert.equal(cue({legacy:{sexuality:'Heteroszexuális.'},values:{sexuality:entry(''),reward:entry(6)}}),'');
  assert.match(cue({template:{fields:[{id:'autonomy',max:5}]},values:{autonomy:entry(4)}}),/magadtól/);
  assert.equal(cue({}),'');
});

test('a spoken refusal from either partner still stands, without treating identity as a refusal',()=>{
  for(const answer of ['Nem vagyok rá kapható.','Erre nem vagyok kapható!']){
    assert.ok(desireRefusal(answer));
    assert.equal(resistanceState(['*Hátralépek.* '+answer]).phase,'clarify');
  }
  for(const label of ['Heteroszexuális vagyok.', 'Meglep, de kívánlak.', 'Nem vagyok rá kapható, hogy végig beszéljek.']){
    assert.equal(desireRefusal(label),false);
    assert.equal(resistanceState([label]).phase,'none');
  }
});

async function setup(t){
  const w=await livingWorld(t,{playRandom:()=>.99}),db=w.app.db,id=w.a.id,key='ghost:character:'+id;
  const raw=JSON.stringify({version:1,history:[],proposals:[],values:{birth_date:entry('1989-01-01'),
    sexuality:entry('Heteroszexuális. Nem szereti a hajhúzást.'),autonomy:entry(9)}});
  db.prepare('UPDATE application_settings SET value=? WHERE key=?').run(raw,key);
  db.prepare('DELETE FROM world_places WHERE character_id IN (?,?)').run(w.b.id,w.c.id);
  await w.call('/api/play/settings',{adult:true});
  return {w,db,id,key,raw};
}

test('the mock Play request reconciles a label with desire while leaving a real stop untouched',async t=>{
  const {w,db,id,key,raw}=await setup(t);
  w.control.reply={reply:'*Közelebb hajolok.* Én is kívánlak.',beat:'kiss'};
  const conv=await w.call('/api/play/talk',{character_id:id,channel:'in_person',intimate:true,text:'Kívánlak. Van kedved hozzám?'});
  const {system,user}=w.requests.at(-1);
  assert.match(system,/Kölcsönös közeledéskor/);
  assert.match(user,/Heteroszexuális\. Nem szereti a hajhúzást\./);
  assert.match(user,/mi fogott meg benne/);
  assert.doesNotMatch(user,/Mondhatsz nemet, kitérhetsz|kifejezetten megtagadni a választ/);
  const count=w.requests.length;
  w.control.reply={reply:'*Megállok.*',beat:'talk'};
  const stopped=await w.turn(conv,'Álljunk meg!');
  assert.notEqual(stopped.mode,'intimate');
  for(const r of w.requests.slice(count))assert.doesNotMatch(r.user,/mi fogott meg benne|Kölcsönös közeledéskor/);
  assert.equal(db.prepare('SELECT value FROM application_settings WHERE key=?').get(key).value,raw);
});

for(const text of ['Most nem.', 'Nem vagyok biztos benne.', 'Inkább később.']){
  test('an unresolved answer takes priority over an opening attraction cue — '+text,async t=>{
    const {w,id}=await setup(t);
    w.control.reply={reply:'*Bólintok.*',beat:'talk'};
    await w.call('/api/play/talk',{character_id:id,channel:'in_person',intimate:true,text});
    for(const {system,user} of w.requests){
      assert.doesNotMatch(system,/Kölcsönös közeledéskor/);
      assert.doesNotMatch(user,/mi fogott meg benne|Kölcsönös közeledéskor/);
    }
  });
}
