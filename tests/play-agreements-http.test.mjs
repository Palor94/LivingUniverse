import {test} from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createApp} from '../app/server.mjs';
import {SLOTS} from '../app/world-common.mjs';
import {livingWorld} from './helpers/living-world.mjs';

test('private Play agreements are explicit, can be revised and survive restore',async t=>{
  const w=await livingWorld(t),action=(conversation_id,agreement)=>w.call('/api/play/talk',{conversation_id,agreement});
  const plain=await w.start('in_person','Szia!');
  await assert.rejects(action(plain.id,{action:'propose',topic:'discretion',value:'private'}),/egy intim alkalom után/u);
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  w.control.reply={...w.control.reply,beat:'after',reply:'Jó még itt maradni egy kicsit.'};
  const after=await w.call('/api/play/talk',{conversation_id:plain.id,intimate:true,text:'Maradjunk még egy kicsit.'});
  assert.deepEqual(after.agreements,{pending:[],active:[]});
  w.control.reply={...w.control.reply,reply:'Maradjon ez köztünk?',agreement:{action:'propose',topic:'discretion',value:'private',quote:'Maradjon ez köztünk?'}};
  const offer=await w.turn(after,'Hogyan legyen ezután?');
  const [proposal]=offer.agreements.pending;
  assert.equal(proposal.actor,'npc');
  assert.match(w.requests.at(-1).system,/"agreement":null/u);

  w.setNow('2026-11-12T11:00:00');
  const accept={action:'accept',topic:'discretion',id:proposal.id},count=w.requests.length;
  const accepted=await action(after.id,accept);
  assert.equal(accepted.agreements.active[0].value,'private');
  assert.equal(accepted.last_turn.can_regenerate,false);
  await assert.rejects(action(after.id,accept),/közben változott/u);
  assert.equal(w.requests.length,count,'answer and stale retry need no provider');

  assert.equal((await w.call('/api/play/conversations/'+after.id)).agreements.active[0].value,'private');

  const undone=await w.call('/api/play/conversations/'+after.id+'/turn',{request_key:'undo-agreement',expected_reply_id:accepted.last_turn.reply_id,action:'undo'});
  assert.equal(undone.agreements.pending[0].id,proposal.id);
  const renewed=await action(after.id,accept);
  w.control.reply={...w.control.reply,reply:'Rendben, találkozzunk újra.',agreement:{action:'accept',topic:'meet_again',id:'this_turn',quote:'Rendben, találkozzunk újra.'}};
  const next=await action(after.id,{action:'propose',topic:'meet_again',value:'again'});
  assert.deepEqual(next.agreements.active.map(a=>a.value).sort(),['again','private']);
  assert.equal(w.app.db.prepare('SELECT count(*) AS n FROM play_appointments').get().n,0);

  await w.end(next);
  const summary=w.requests.at(-1).user;
  assert.doesNotMatch(summary,/Maradjon ez köztünk|Rendben, találkozzunk újra/u);
  const closed=w.event(next);
  assert.equal(JSON.parse(closed.payload_json).private,true);
  w.control.reply={...w.control.reply,reply:'Szia!',agreement:null};
  const outside=await w.start('phone','Mi újság?',w.b.id);
  assert.equal(outside.agreements,undefined);
  assert.doesNotMatch(w.requests.at(-1).user,/KETTŐTÖK MEGÁLLAPODÁSAI/u);
  const pair=await w.start('phone','Szia!');
  assert.match(w.requests.at(-1).user,/KETTŐTÖK MEGÁLLAPODÁSAI/u);
  assert.equal(pair.agreements.active.length,2);

  w.setNow('2026-11-13T09:00:00');
  const from=w.requests.length;
  await w.app.worldEngine.simulateDay('2026-11-13',SLOTS[0]);
  const nudged=w.requests.slice(from).filter(r=>r.user.includes('PALORRAL MEGBESZÉLTÉTEK, HOGY SZÍVESEN TALÁLKOZTOK MEGINT'));
  assert.equal(nudged.length,1);
  assert.match(nudged[0].system,/Te most Teszt Aladár vagy/u);

  const snapshot=await w.call('/api/export');
  assert.ok(snapshot.play_agreement_events.some(a=>a.id===renewed.agreements.active[0].id));
  const restored=await createApp({...w.opts,dataDir:path.join(w.dataDir,'agreements-restore')});
  try{
    await new Promise(resolve=>restored.server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+restored.server.address().port;
    const res=await fetch(origin+'/api/restore',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(snapshot)});
    assert.equal(res.status,200,await res.text());
    assert.deepEqual(restored.worldEngine.internals.agreements.view(w.a.id).active.map(a=>a.value).sort(),['again','private']);
  }finally{await restored.close();}
});
