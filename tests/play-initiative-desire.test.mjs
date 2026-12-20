import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';
import {adultCastMember,desireDecision,desireText,desireVoice} from '../app/play/desire.mjs';
import {addDays} from '../app/world-common.mjs';

const profile=fields=>({values:Object.fromEntries(Object.entries(fields).map(([k,value])=>[k,{value}]))});
test('only the adult fictional cast with no contradicting signals can initiate',()=>{
  const eligible=(f,id='cast')=>adultCastMember(id,profile(f),'2026-12-16');
  for(const birth_date of ['2008-12-17','2008','2011-06-05','2004-02-31','bizonytalan'])assert.equal(eligible({birth_date}),false);
  for(const identity of ['17 éves','kiskorú','Életkora ismeretlen','16 éves fiú'])assert.equal(eligible({identity}),false);
  assert.equal(eligible({age:17}),false);
  assert.equal(eligible({age:40},'guest:test'),false);
  assert.equal(eligible({identity:'32 éves férfi',birth_date:'2008-12-16'}),true);
  assert.equal(eligible({birth_date:'1980'}),true);
});
test('profile shapes both the action and each follow-up, without quoting the profile',()=>{
  const lines=new Set(),followups=new Set();
  for(const key of ['attachment','directness','bluntness','sarcasm','autonomy','security']){
    const p=profile({[key]:9,secrets:'SECRET'}),voice=desireVoice(p);
    const line=desireText(voice),ask=desireText(voice,{followup:true});
    assert.match(line,/szeretkez|lefeküd|feküdni/iu);
    assert.match(ask,/\?/u);
    assert.doesNotMatch(line+ask,/SECRET/u);
    lines.add(line);followups.add(ask);
  }
  assert.equal(lines.size,6);assert.equal(followups.size,6);
  const high={baseWish:'pleasure',profile:profile({reward:9})};
  assert.equal(desireDecision(high),true);
  assert.equal(desireDecision({...high,profile:profile({reward:1})}),false);
  assert.equal(desireDecision({...high,own:{wish:'pleasure'}}),false,'a wish for closeness is not an invitation to sex');
  assert.equal(desireDecision({...high,baseWish:'rest',own:{wish:'desire'}}),false);
  assert.equal(desireDecision({...high,activity:'Most csak pihen.'}),false);
});

async function offer(t,options={}){
  const w=await arrivalWorld(t,{wish:'pleasure',adults:true,...options});
  await w.wait();
  const event=(await w.place()).initiative;
  assert.equal(event?.kind,'intimacy');
  w.offer=event;
  w.answer=(action,row=event)=>w.call('/api/play/initiatives/'+row.id+'/respond',{action,expectedRevision:row.revision});
  w.state=()=>w.app.db.prepare('SELECT state FROM play_initiatives WHERE id=?').get(event.id).state;
  w.lines=()=>w.app.db.prepare("SELECT count(*) n FROM active_play_lines WHERE speaker='palor'").get().n;
  return w;
}
test('a spontaneous invitation and a concrete second question precede any player speech or model request',async t=>{
  const w=await offer(t);
  assert.match(w.offer.text,/szeretkez/iu);
  assert.doesNotMatch(JSON.stringify(w.offer),/ALADAR|evidence|wishLine|birth_date/);
  assert.equal((await w.answer('accept')).state,'accepted');
  const next=(await w.place()).initiative;
  assert.equal(next.id,w.offer.id);
  assert.match(next.text,/csók.*\?/iu);
  assert.deepEqual(next.actions.map(a=>a.action),['talk','stop']);
  await assert.rejects(w.answer('accept',next));
  assert.deepEqual((await w.place()).initiative,next);
  assert.equal(w.requests.length,0);assert.equal(w.lines(),0);
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM play_conversations').get().n,0);
  assert.equal((await w.answer('stop',next)).state,'stopped');
  assert.ok(!(await w.place()).initiative);
  await assert.rejects(w.answer('accept'));
  await w.wait();assert.ok(!(await w.place()).initiative);
  assert.equal(w.requests.length,0);assert.equal(w.lines(),0);
});
test('ordinary talk continues his actual words, no auto scene or fake consent, a stop stays local',async t=>{
  const w=await offer(t);
  await w.answer('accept');
  const next=(await w.place()).initiative;
  w.control.reply={...w.control.reply,intimate:true,beat:'sex'};
  const chat=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  assert.equal(chat.mode,'normal');assert.equal(w.lines(),0);
  assert.ok(w.requests.at(-1).user.includes(w.offer.text));
  assert.ok(w.requests.at(-1).user.includes(next.text));
  const n=w.requests.length;
  const stopped=await w.turn(chat,'Állj!');
  assert.equal(stopped.mode,'normal');assert.equal(w.state(),'stopped');
  assert.equal(w.requests.length,n);
  const normal=await w.turn(stopped,'Inkább beszélgessünk a hétvégéről.');
  assert.equal(normal.mode,'normal');
  assert.match(w.requests.at(-1).user,/Palor megállította a közeledést/);
  assert.ok(!w.requests.at(-1).user.includes(w.offer.text));
  await w.end(stopped);assert.ok(!(await w.place()).initiative);
});
test('private interest is not disclosed to bystanders, a phone call or a later group',async t=>{
  const w=await offer(t);
  await w.answer('accept');
  const next=(await w.place()).initiative;
  const phone=await w.start('phone');
  assert.ok(!w.requests.at(-1).user.includes(w.offer.text));
  await w.end(phone);
  await w.call('/api/world-engine/places',{character_id:w.b.id,location_id:w.cafe.id,role:'home'});
  await w.start('group');
  assert.ok(!w.requests.at(-1).user.includes(w.offer.text));
  assert.ok(!w.requests.at(-1).user.includes(next.text));
});
test('a hesitation is not consent, a clear refusal is binding',async t=>{
  const w=await offer(t);
  const chat=await w.start('in_person','Talán majd egyszer.');
  assert.equal(w.state(),'offered');
  const n=w.requests.length;
  await w.turn(chat,'Most nem szeretném.');
  assert.equal(w.state(),'stopped');assert.equal(w.requests.length,n);
  await w.end(chat);await w.wait();assert.ok(!(await w.place()).initiative);
});
test('a private, literal desire takes initiative later even without a pleasure draw',async t=>{
  const w=await arrivalWorld(t,{wish:'game',adults:true});
  const quote='Szeretnék veled szeretkezni.';
  w.control.reply={...w.control.reply,reply:quote};
  const chat=await w.start('in_person','Üdv!');
  w.control.summary={...w.control.summary,pair_notes:[{speaker:'character',kind:'wish',quote}]};
  await w.end(chat);
  const n=w.requests.length;
  await w.wait();
  const e=(await w.place()).initiative;
  assert.equal(e?.kind,'intimacy');assert.equal(w.requests.length,n);
  assert.ok(w.app.db.prepare('SELECT source_line_id FROM play_initiatives WHERE id=?').get(e.id).source_line_id);
});
test('a postponement is revisited only once by the same man without creating a date',async t=>{
  const w=await offer(t,{tomorrow:'game'});
  assert.equal((await w.answer('later')).state,'deferred');
  assert.ok(!(await w.place()).initiative);
  w.setNow(addDays(w.day,1)+'T14:00:00');
  w.app.db.prepare("DELETE FROM application_settings WHERE key IN ('world:clock','world:private-life-clock')").run();
  await w.wait();
  const again=(await w.place()).initiative;
  assert.equal(again?.kind,'intimacy');assert.equal(again.actor_id,w.a.id);
  assert.match(again.text,/későbbre/);
  assert.ok(!again.actions.some(a=>a.action==='later'));
  await assert.rejects(w.answer('later',again));
  assert.equal((await w.answer('decline',again)).state,'declined');
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM play_appointments').get().n,0);
  assert.equal(w.requests.length,0);
});
test('disabling invitations or leaving the scene invalidates even a displayed proposal',async t=>{
  const w=await offer(t);
  await w.call('/api/play/settings',{invitation_rate:'off'});
  assert.ok(!(await w.place()).initiative);
  await assert.rejects(w.answer('accept'));
  await w.call('/api/play/settings',{invitation_rate:'normal'});
  w.app.db.prepare('DELETE FROM world_places WHERE character_id=?').run(w.a.id);
  await assert.rejects(w.answer('accept'));
});
