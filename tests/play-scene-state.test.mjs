import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {replyPages} from '../app/public/play-reply-options.js';
import {chooseIntimacyDirection} from '../app/play/intimacy-direction.mjs';

const url=v=>'/api/play/conversations/'+v.id;
const read=(w,v)=>w.call(url(v));
const edit=(w,v,fields)=>w.call(url(v)+'/body',{reply_id:v.lines.at(-1).id,...fields});
const open=(w,text)=>w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',intimate:true,text});
const memo=(w,v)=>JSON.parse(w.app.db.prepare('select memo_json from play_conversations where id=?').get(v.id).memo_json);
const all=v=>[...v.choices,...v.more_choices];

test('one committed scene per exchange, independent leading, tempo, roles, correction and undo',async t=>{
  const w=await livingWorld(t),pid=w.palor.id,cid=w.a.id;
  w.control.reply={reply:'Rendben.',beat:'sex'};
  let v=await open(w,'Én vagyok az aktív fél.');
  assert.equal(v.scene_roles.active_id,pid);
  assert.deepEqual(v.scene_state.cast,[{id:pid,name:'Palor'},{id:cid,name:w.a.name}]);
  const calls=w.requests.length;
  await edit(w,v,{leader_id:cid});
  const fixed=await edit(w,v,{tempo_id:pid});
  assert.equal(fixed.scene_state.leader_id,cid);
  assert.equal(fixed.scene_state.tempo_id,pid);
  assert.equal(fixed.scene_roles.active_id,pid);
  const reopened=await read(w,v);
  assert.deepEqual(reopened.scene_state,fixed.scene_state);
  assert.deepEqual(reopened.lines,v.lines);
  assert.equal(w.requests.length,calls);
  await assert.rejects(edit(w,v,{leader_id:w.b.id}),/szereplő|résztvevő/i);
  await assert.rejects(edit(w,v,{tempo_id:null,palor_role:'active'}),/érvénytelen/i);
  const next=await w.turn(v,'*Hanyatt fekszem.*');
  assert.match(w.requests.at(-1).user,/JELENETÁLLAPOT/);
  assert.equal(next.scene_state.leader_id,cid);
  assert.equal(next.scene_state.tempo_id,pid);
  assert.equal(next.scene_roles.active_id,pid);
  assert.equal(memo(w,next).scene_state.turn_id,next.lines.at(-1).id);
  await assert.rejects(edit(w,v,{leader_id:pid}),/változott|frissíts/i);
  assert.equal((await edit(w,next,{leader_id:null})).scene_state.leader_id,null);
  const back=await w.call(url(next)+'/turn',{action:'undo',expected_reply_id:next.last_turn.reply_id,request_key:'undo-state-change'});
  assert.equal(back.scene_state.leader_id,cid);
  assert.equal(back.scene_state.tempo_id,pid);
  const stop=await w.call('/api/play/talk',{conversation_id:v.id,pace:'stop'});
  assert.equal(stop.scene_state??null,null);
  assert.equal(memo(w,stop).scene_state??null,null);
  const restarted=await w.call('/api/play/talk',{conversation_id:v.id,text:'Újrakezdjük.',intimate:true});
  assert.equal(restarted.scene_state.leader_id,null);
  assert.equal(restarted.scene_state.tempo_id,null);
  await w.end(restarted);
  assert.equal(memo(w,v).scene_state??null,null);
});

test('both suggestion passes, saved choices and frame reflect the same action without adding hidden state to pictures',async t=>{
  const w=await livingWorld(t);
  await w.call('/api/play/settings',{palor_suggestions:'separate'});
  const main={reply:'Jó veled.',beat:'kiss',choices:['*Megcsókollak.*','Halkabban beszélek.']};
  const side={choices:['*Csókot adok neked.*','*Rád mosolygok.*']};
  Object.defineProperty(w.control,'reply',{get(){
    return w.requests.at(-1).system.includes('Palor következő lépéseit javaslod')?side:main;
  }});
  const v=await open(w,'*Megcsókollak.*');
  const state=v.scene_state;
  assert.ok(state.actions.some(a=>a.act==='csókol'&&a.by===w.palor.id&&a.to===w.a.id));
  assert.match(w.requests.at(-1).user,/JELENETÁLLAPOT/);
  assert.match(w.requests.at(-1).user,/csók/i);
  assert.match(v.picture_description,/Palor → Teszt Aladár: csókol/);
  assert.doesNotMatch(v.picture_description,/JELENETÁLLAPOT|ALADAR-TITOK/);
  const frame=JSON.parse(w.app.db.prepare('select state_json from play_line_frames where line_id=?').get(v.lines.at(-1).id).state_json);
  assert.equal(frame.body.acts[0].by,w.palor.id);
  assert.ok(!JSON.stringify(frame).includes('Megcsókollak'));
  assert.ok(all(v).length>0);
  assert.ok(!all(v).some(s=>/csók/i.test(s)));
  main.reply='Közel maradok.';
  const next=await w.turn(v,'*Elhúzódom tőled.*');
  assert.equal(next.scene_state.actions.length,0);
  assert.doesNotMatch(next.picture_description,/→ Teszt Aladár: csókol/);
  assert.ok(!all(await read(w,v)).some(s=>/csók/i.test(s)));
  assert.equal(memo(w,next).scene_state.history.filter(a=>a.act==='csókol').length,1);
});

test('requests and individual states use the speaker and distinguish an answer from an action',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'Csókolj meg!',beat:'kiss'};
  const v=await open(w,'Itt vagyok.');
  const proposal=v.scene_state.requests.find(r=>r.by===w.a.id);
  assert.equal(proposal.to,w.palor.id);
  assert.equal(proposal.status,'open');
  assert.equal(v.scene_state.actions.length,0);
  w.control.reply={reply:'Közel vagyok a csúcshoz.',beat:'sex'};
  const yes=await w.turn(v,'Igen.');
  assert.equal(yes.scene_state.requests.at(-1).status,'accepted');
  assert.equal(yes.scene_state.actions.length,0);
  assert.equal(yes.scene_state.individual[w.a.id].phase,'near_peak');
  assert.notEqual(yes.scene_state.individual[w.palor.id].phase,'near_peak');
  w.control.reply={reply:'Jó így.',beat:'kiss'};
  const done=await w.turn(v,'*Megcsókollak.*');
  assert.equal(done.scene_state.requests.at(-1).status,'fulfilled');
  assert.doesNotMatch(done.picture_description,/Csókolj meg|csúcshoz/);
});

test('state is restricted to the current in-person cast and the two-person editor',async t=>{
  const w=await livingWorld(t);
  const phone=await w.start('phone');
  assert.equal(phone.scene_state??null,null);
  await assert.rejects(edit(w,phone,{leader_id:w.a.id}));
  const group=await w.start('group');
  assert.equal(group.scene_state.can_correct,false);
  assert.ok(group.scene_state.cast.some(p=>p.id===w.b.id));
  assert.ok(!JSON.stringify(group.scene_state).includes(w.outsider.id));
  await assert.rejects(edit(w,group,{leader_id:w.a.id}));
  const next=await w.turn(group,'Aladár, csókolj meg!');
  assert.ok(next.scene_state.requests.some(r=>r.to===w.a.id&&r.by===w.palor.id));
  assert.match(w.requests.at(-1).user,/JELENETÁLLAPOT/);
  assert.equal(memo(w,next).scene_state.turn_id,next.lines.at(-1).id);
});

test('local fallback never restores a choice withheld by the scene validator',()=>{
  const v={lines:[{speaker:'character',text:'Szia!'}]};
  const hidden=replyPages(v).flat()[0];
  assert.ok(hidden);
  assert.ok(!replyPages({...v,scene_state:{blocked:[hidden]}}).flat().includes(hidden));
});

test('a fulfilled request survives separation in the same exchange, only current visible contact is pictured',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'Csókolj meg!',beat:'kiss'};
  const v=await open(w,'Rád figyelek.');
  w.control.reply={reply:'Jólesett.',beat:'kiss'};
  const back=await w.turn(v,'*Megcsókollak. Megszakítom a csókot.*');
  assert.equal(back.scene_state.actions.length,0);
  assert.equal(back.scene_state.requests.at(-1).status,'fulfilled');
  assert.doesNotMatch(back.picture_description,/csókol/);
  const hug=await w.turn(back,'*Átölellek.*');
  assert.match(hug.picture_description,/Palor → Teszt Aladár: ölel/);
  const desc=id=>w.app.db.prepare('select description from play_line_picture where line_id=?').get(id).description;
  assert.equal(desc(hug.lines.at(-1).id),hug.picture_description);
  assert.doesNotMatch(desc(back.lines.at(-1).id),/ölel/);
});

test('a known distance constrains both menu pages and an explicit approach makes contact possible',async t=>{
  const w=await livingWorld(t);
  const direct='*Átölellek.*',approach='*Odalépek hozzád, és megcsókollak.*';
  w.control.reply={reply:'*Két méterre állok tőled.*',beat:'talk',
    body:{people:[{name:w.a.name,posture:'áll',distance:'két méterre',quote:'Két méterre állok tőled'}]},
    choices:['Most jó így.','Halkan beszélek.', 'Intek.',direct,approach,'*Megsimogatom az arcodat.*']};
  const v=await open(w,'Figyelek.');
  assert.equal(v.body.people.find(p=>p.id===w.a.id).distance,'két méterre');
  for(const menu of [all(v),all(await read(w,v)),replyPages(v).flat()]){
    assert.ok(!menu.includes(direct)&&!menu.some(s=>s.includes('Megsimogatom')));
    assert.ok(menu.includes(approach));
  }
});

test('the accepted lead button persists through a hold and does not change direction or tempo',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'Jó.',beat:'kiss'};
  const v=await open(w,'Én vagyok az aktív fél. Én diktálom a tempót.');
  const gesture=(talk,kind)=>w.call('/api/play/talk',{conversation_id:talk.id,
    text:talk.closeness.actions.find(a=>a.kind===kind).text,closeness:{kind,target_id:w.a.id,based_on:talk.closeness.based_on}});
  w.control.reply={reply:'Igen.',beat:'kiss'};
  const accepted=await gesture(v,'you');
  const next=await gesture(accepted,'stay');
  for(const x of [accepted,next,await read(w,next)]){
    assert.equal(x.scene_state.leader_id,w.a.id);
    assert.equal(x.scene_state.tempo_id,w.palor.id);
    assert.equal(x.scene_roles.active_id,w.palor.id);
  }
  assert.equal(next.scene_state.pace,'slower');
  assert.match(w.requests.at(-1).user,/Teszt Aladár kezdeményez/);
});

test('a new request can reopen a completed action, an unanswered repetition cannot',async t=>{
  const w=await livingWorld(t);
  const kiss='*Csókot adok neked.*';
  w.control.reply={reply:'Jólesett.',beat:'kiss',choices:[kiss]};
  let v=await open(w,'*Megcsókollak.*');
  v=await w.turn(v,'*Megszakítom a csókot.*');
  assert.ok(!all(v).includes(kiss));
  w.control.reply.reply='Csókolj meg!';
  v=await w.turn(v,'*Rád mosolygok.*');
  assert.ok(all(v).includes(kiss));
});

test('a pre-registry save can recover recent requests and leadership without persisting on read or replaying suggestions',async t=>{
  const w=await livingWorld(t);
  w.control.reply={reply:'Csókolj meg!',beat:'sex',choices:['Én irányítok.','*Átölellek.*']};
  const v=await open(w,'Én vagyok az aktív fél. Most te vezetsz.');
  w.app.db.prepare("UPDATE play_conversations SET memo_json=json_remove(memo_json,'$.scene_state') WHERE id=?").run(v.id);
  const legacy=memo(w,v);
  const restored=await read(w,v);
  assert.equal(restored.scene_state.leader_id,w.a.id);
  assert.equal(restored.scene_state.requests.at(-1).status,'open');
  assert.equal(restored.scene_state.actions.length,0);
  assert.deepEqual(memo(w,v),legacy);
  w.control.reply={reply:'Tetszik!',beat:'kiss'};
  const next=await w.turn(v,'*Megcsókollak.*');
  assert.equal(next.scene_state.requests.at(-1).status,'fulfilled');
  assert.equal(memo(w,v).scene_state.leader_id,w.a.id);
});

test('scene direction respects the latest rest and does not ask a partner already leading to take over',()=>{
  const plan={playerId:'p',cast:[{id:'p'},{id:'a'}],state:{phase:'building'}};
  const intention={kind:'lead',actorId:'a',targetId:'p',state:'accepted'};
  const direction=scene=>chooseIntimacyDirection({plan,scene,intention,seed:'scene'});
  assert.equal(direction({individual:{a:{phase:'resting'}}}),null);
  assert.notEqual(direction({leader_id:'a'})?.id,'own_lead');
  assert.equal(direction({requests:[{by:'p',to:'a',status:'open'}]}),null);
  const wait={by:'p',to:'a',status:'pending',age:0};
  const response=direction({reactions:[wait]});
  assert.equal(response.id,'reaction');
  assert.equal(response.recipientId,'a');
  assert.equal(response.actorId,undefined,'a reaction is not an initiative asking Palor for a new action');
  assert.match(response.prompt,/címzett/);
  assert.equal(direction({reactions:[{...wait,age:1}]}).id,'reaction_followup');
  assert.notEqual(direction({reactions:[{...wait,by:'a',to:'p'}]}).id,'reaction');
});
