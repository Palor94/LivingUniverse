import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';
import {addDays} from '../app/world-common.mjs';

async function offer(t,options){
  const w=await arrivalWorld(t,options);
  await w.wait();
  w.offer=(await w.place()).initiative;
  w.reply=(action='accept',extra={})=>fetch('http://127.0.0.1:'+w.app.server.address().port+'/api/play/initiatives/'+w.offer.id+'/respond',
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,expectedRevision:w.offer.revision,...extra})});
  w.state=()=>w.app.db.prepare('SELECT state FROM play_initiatives WHERE id=?').get(w.offer.id).state;
  return w;
}
test('two windows yield one action, shared context follows the actor, no fabricated Palor line',async t=>{
  const w=await offer(t);
  assert.equal((await w.reply('accept',{actor_id:w.b.id})).status,400);
  assert.deepEqual((await Promise.all([w.reply(),w.reply()])).map(r=>r.status).sort(),[200,409]);
  assert.equal(w.state(),'accepted');
  const chat=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  assert.equal(chat.lines.filter(l=>l.speaker==='palor').length,0);
  assert.match(JSON.stringify(w.requests.at(-1)),/Odaült melléd/);
  const memo=JSON.parse(w.app.db.prepare('SELECT memo_json FROM play_conversations WHERE id=?').get(chat.id).memo_json);
  assert.equal(memo.visit_plans[w.a.id].initiative_id,w.offer.id);
});
test('declining has no relationship cost and no replacement proposal',async t=>{
  const w=await offer(t),level=()=>w.app.worldEngine.internals.levelOf(w.a.id,w.palor.id),before=level();
  assert.equal((await w.reply('decline')).status,200);
  await w.wait();assert.ok(!(await w.place()).initiative);
  assert.equal(w.state(),'declined');assert.equal(level(),before);
});
test('silence expires without an answer, late responses cannot create agreement',async t=>{
  const w=await offer(t);
  await w.call('/api/play/wait',{until:'minutes',minutes:60});
  assert.equal((await w.reply()).status,409);
  assert.equal(w.state(),'expired');
});
test('only an unambiguous in-person answer counts and undo removes it',async t=>{
  const w=await offer(t);
  const chat=await w.start('in_person','Talán majd egyszer.');
  assert.equal(w.state(),'offered');
  const accepted=await w.turn(chat,'Odaülök melléd.');
  assert.equal(w.state(),'accepted');
  await w.call('/api/play/conversations/'+chat.id+'/turn',{action:'undo',expected_reply_id:accepted.last_turn.reply_id,request_key:'undo-local-reaction'});
  assert.equal(w.state(),'offered');
  await w.turn(chat,'Most nem.');
  assert.equal(w.state(),'declined');
});
test('a change in presence invalidates the response',async t=>{
  const w=await offer(t);
  w.app.db.prepare('DELETE FROM world_places WHERE character_id=?').run(w.a.id);
  assert.equal((await w.reply()).status,409);
});
test('a real earlier acceptance leads to a calendar invitation, acceptance alone is not attendance',async t=>{
  const w=await offer(t,{tomorrow:'again'}),db=w.app.db;
  await w.reply();
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const day=addDays(w.day,1);
  w.setNow(day+'T14:00:00');
  db.prepare("DELETE FROM application_settings WHERE key IN ('world:clock','world:private-life-clock')").run();
  await w.wait();
  const next=(await w.place()).initiative;
  if(next?.kind==='date'){
    w.offer=next;
    assert.equal((await w.reply()).status,200);
    assert.equal(db.prepare('SELECT met_at FROM play_dates WHERE appointment_id=?').get(next.appointment_id).met_at,null);
  }else assert.fail('Expected next date, got '+next?.kind);
});
test('postponement is neither a date nor a rejection and can return once',async t=>{
  const w=await offer(t);
  assert.equal((await w.reply('later')).status,200);
  assert.equal(w.state(),'deferred');
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM play_appointments').get().n,0);
  await w.wait();
  assert.ok(!(await w.place()).initiative);
  w.setNow(w.day+'T18:05:00');await w.wait();
  const next=(await w.place()).initiative;
  assert.equal(next.kind,'offer_seat');
  assert.ok(!next.actions.some(x=>x.action==='later'));
});
test('stop closes the offer and blocks a stale answer, including after chat close',async t=>{
  const w=await offer(t);
  const c=await w.start('in_person','Állj!');
  await w.end(c);
  assert.equal(w.state(),'stopped');
  assert.equal((await w.reply()).status,409);
});
test('a specific desire spoken to Palor overrides a rest draw and does not cross to a group',async t=>{
  const w=await arrivalWorld(t,{wish:'rest'});
  const quote='Szeretném, ha most én vezetnék.';
  w.control.reply={...w.control.reply,reply:quote};
  const intro=await w.start('in_person','Te mit szeretnél?');
  w.control.summary={...w.control.summary,pair_notes:[{speaker:'character',kind:'wish',quote}]};
  await w.end(intro);
  await w.wait();
  const event=(await w.place()).initiative;
  assert.equal(event?.kind,'lead');
  assert.equal(event.source_line_id,undefined);
  await w.call('/api/world-engine/places',{character_id:w.b.id,location_id:w.cafe.id,role:'home'});
  w.control.reply.reply='Szia!';
  await w.start('group');
  assert.doesNotMatch(w.requests.at(-1).user,/Az imént te kezdeményeztél|Szeretném, ha most én vezetnék/);
});
test('the exported offer survives a fresh database restore without two independent offers',async t=>{
  const w=await offer(t),snapshot=await w.call('/api/export');
  const {createApp}=await import('../app/server.mjs'),{join}=await import('node:path');
  const restored=await createApp({...w.opts,dataDir:join(w.dataDir,'restore')});
  try{
    await new Promise(resolve=>restored.server.listen(0,'127.0.0.1',resolve));
    const r=await fetch('http://127.0.0.1:'+restored.server.address().port+'/api/restore',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot)});
    assert.equal(r.status,200);
    assert.deepEqual(restored.db.prepare('SELECT id FROM play_initiatives').all().map(row=>row.id),[w.offer.id]);
  }finally{await restored.close();}
});
for(const value of ['again','one_time'])test('a confirmed '+value+' agreement takes priority over a random draw',async t=>{
  const w=await arrivalWorld(t,{wish:'rest',tomorrow:'rest'});
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const plain=await w.start('in_person');
  w.control.reply={...w.control.reply,beat:'after',reply:'Jó még itt maradni egy kicsit.'};
  const after=await w.call('/api/play/talk',{conversation_id:plain.id,intimate:true,text:'Maradjunk még egy kicsit.'});
  const quote=value==='again'?'Rendben, találkozzunk újra.':'Rendben, maradjon egyszeri alkalom.';
  w.control.reply={...w.control.reply,reply:quote,agreement:{action:'accept',topic:'meet_again',id:'this_turn',quote}};
  const next=await w.call('/api/play/talk',{conversation_id:after.id,agreement:{action:'propose',topic:'meet_again',value}});
  assert.equal(next.agreements.active[0].value,value);
  await w.end(next);
  const day=addDays(w.day,1);
  w.setNow(day+'T14:00:00');
  const db=w.app.db;
  db.prepare("DELETE FROM application_settings WHERE key IN ('world:clock','world:private-life-clock')").run();
  await w.wait();
  const proposal=(await w.place()).initiative;
  if(value==='one_time'){
    assert.ok(!proposal);assert.equal(db.prepare('SELECT count(*) n FROM play_appointments').get().n,0);
    return;
  }
  assert.equal(proposal?.kind,'date');
  const row=db.prepare('SELECT * FROM play_appointments WHERE id=?').get(proposal.appointment_id);
  assert.equal(row.status,'invited');
  assert.equal(db.prepare('SELECT source FROM play_appointment_sources WHERE appointment_id=?').get(row.id).source,'local_initiative');
  assert.equal(db.prepare('SELECT count(*) n FROM play_invitations').get().n,0);
  assert.equal(w.app.worldEngine.internals.canInvite(w.a.id,w.palor.id,day),false);
  db.prepare("INSERT INTO play_appointments VALUES(?,?,?,?,?,'accepted',?)").run('busy',row.character_id,row.location_id,row.world_day,row.slot,row.created_at);
  await assert.rejects(w.call('/api/play/invitations/'+row.id,{accept:true}),/foglalttá/);
  db.prepare("UPDATE play_appointments SET character_id=? WHERE id='busy'").run(w.b.id);
  await assert.rejects(w.call('/api/play/invitations/'+row.id,{accept:true}),/másik találkozója/);
  db.prepare("DELETE FROM play_appointments WHERE id='busy'").run();
  await w.call('/api/play/invitations/'+row.id,{accept:true});
  assert.equal(db.prepare('SELECT state FROM play_initiatives WHERE id=?').get(proposal.id).state,'accepted');
  assert.equal(w.app.worldEngine.internals.canInvite(w.a.id,w.palor.id,day),false);
  assert.ok(!(await w.place()).initiative);
  assert.equal(db.prepare('SELECT met_at FROM play_dates WHERE appointment_id=?').get(row.id).met_at,null);
  w.setNow(row.world_day+'T'+({reggel:'07',delutan:'14',este:'19'})[row.slot]+':00:00');
  db.prepare("DELETE FROM application_settings WHERE key IN ('world:clock','world:private-life-clock')").run();
  w.control.reply={...w.control.reply,beat:'talk',reply:'Szia!',agreement:null};
  const met=await w.start('in_person');
  assert.equal(db.prepare('SELECT conversation_id FROM play_dates WHERE appointment_id=?').get(row.id).conversation_id,met.id);
});
test('off blocks new proposals, and there is no private callback by phone',async t=>{
  const w=await arrivalWorld(t);
  await w.call('/api/play/settings',{invitation_rate:'off'});
  await w.wait();assert.ok(!(await w.place()).initiative);
  await w.call('/api/play/settings',{invitation_rate:'normal'});
  await w.wait();assert.ok((await w.place()).initiative);
  await w.start('phone');
  assert.doesNotMatch(w.requests.at(-1).user,/Az imént te kezdeményeztél/);
});
