import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import {createAgreements,playerAgreementLine} from '../app/play/agreements.mjs';

const actor='partner', outsider='other', scene='scene';
const before='2026-11-25T17:00:00.000Z',after='2026-11-25T17:04:00.000Z';

function fixture(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE characters(id TEXT PRIMARY KEY);
    INSERT INTO characters VALUES ('partner'),('other');
    CREATE TABLE play_conversations(id TEXT PRIMARY KEY, character_id TEXT, mode TEXT, status TEXT, rewound_at TEXT);
    INSERT INTO play_conversations VALUES ('scene','partner','normal','open',NULL),('group','partner','group','open',NULL),('other','other','normal','open',NULL);
    CREATE TABLE play_lines(id TEXT PRIMARY KEY,conversation_id TEXT,speaker TEXT,text TEXT);
    CREATE TABLE play_line_speaker(line_id TEXT PRIMARY KEY,speaker_id TEXT);
    CREATE TABLE play_line_retractions(line_id TEXT PRIMARY KEY);
    CREATE VIEW active_play_lines AS SELECT l.rowid rowid,l.* FROM play_lines l
      WHERE NOT EXISTS(SELECT 1 FROM play_line_retractions r WHERE r.line_id=l.id);`);
  const one=(sql,...a)=>db.prepare(sql).get(...a),all=(sql,...a)=>db.prepare(sql).all(...a),run=(sql,...a)=>db.prepare(sql).run(...a);
  const agreements=createAgreements({db,one,all,run});
  const line=(speaker,text,conversationId=scene)=>{
    const id=randomUUID();
    run('INSERT INTO play_lines VALUES(?,?,?,?)',id,conversationId,speaker,text);
    return id;
  };
  function npc(npcAction,{reply=npcAction.quote,conversationId=scene,npcLineId=line('character',reply,conversationId),at=before}={}){
    agreements.recordTurn({cid:actor,conversationId,npcLineId,npcAction,reply,at});
    return npcLineId;
  }
  function palor(playerAction,npcAction){
    const playerLineId=line('palor',playerAgreementLine(agreements.view(actor),playerAction));
    const reply=npcAction?.quote;
    const npcLineId=reply&&line('character',reply);
    agreements.recordTurn({cid:actor,conversationId:scene,playerLineId,playerAction,npcAction,npcLineId,reply,at:after});
    return playerLineId;
  }
  return {agreements,line,npc,palor,run};
}

test('a private offer needs both actors, supports a counteroffer, and can be ended unilaterally',t=>{
  const {agreements,npc,palor}=fixture(t),view=()=>agreements.view(actor);
  const first=npc({topic:'discretion',action:'propose',value:'open',quote:'Elmondhatjuk a többieknek, hogy találkoztunk?'});
  const pending=view().pending[0];
  assert.deepEqual([pending.actor,pending.value,view().active.length],['npc','open',0]);
  assert.deepEqual(agreements.view(outsider),{active:[],pending:[]});
  assert.equal(agreements.prompt(outsider),'');
  assert.throws(()=>playerAgreementLine(view(),{topic:'discretion',action:'accept',id:'stale'}),{status:409});

  const counter=palor({topic:'discretion',action:'counter',id:pending.id,value:'private'},
    {topic:'discretion',action:'accept',id:'this_turn',quote:'Rendben, maradjon ez köztünk.'});
  const active=view().active[0];
  assert.deepEqual([active.actor,active.value,active.created_at],['npc','private',after]);
  assert.equal(view().pending.length,0);
  assert.match(agreements.prompt(actor),/Köztetek marad/);
  assert.deepEqual(new Set(agreements.lineIds(scene)),new Set([first,counter,active.line_id]));

  npc({topic:'discretion',action:'end',id:active.id,quote:'Visszavonom a diszkrécióról szóló megállapodásomat.'},{at:after});
  assert.deepEqual(view(),{active:[],pending:[]});
});

test('only a full current utterance by the actual actor can create a proposal',t=>{
  const {agreements,npc,line,run}=fixture(t);
  const offer={topic:'meet_again',action:'propose',value:'again',quote:'Találkozzunk újra?'};
  for(const reply of ['Ő kérdezte: „Találkozzunk újra?”','*Találkozzunk újra?*','Szerinted azt mondtam, hogy Találkozzunk újra?','Ha belefér, találkozzunk újra?','Nem akarom, hogy Találkozzunk újra?'])npc(offer,{reply});
  npc(offer,{conversationId:'group'});
  npc(offer,{npcLineId:line('palor',offer.quote)});
  npc(offer,{npcLineId:line('character',offer.quote,'other')});
  const guest=line('character',offer.quote);
  run('INSERT INTO play_line_speaker VALUES(?,?)',guest,'guest:joe');
  npc(offer,{npcLineId:guest});
  assert.deepEqual(agreements.view(actor),{active:[],pending:[]});
  npc(offer,{reply:'*Leül mellé.* Örülök, hogy itt vagy. Találkozzunk újra?'});
  const found=agreements.view(actor).pending[0];
  assert.equal(found.quote,offer.quote);
  assert.equal(agreements.view(actor).active.length,0);
  assert.throws(()=>agreements.recordTurn({cid:actor,conversationId:scene,playerAction:{topic:offer.topic,action:'accept',id:found.id},playerLineId:line('palor','Talán.'),at:after}),{status:409});
  assert.equal(agreements.view(actor).active.length,0);
});

test('source retraction invalidates its dependent acceptance',t=>{
  const {agreements,npc,palor,run}=fixture(t),view=()=>agreements.view(actor);
  const source=npc({topic:'meet_again',action:'propose',value:'again',quote:'Szeretnélek újra látni.'});
  const pending=view().pending[0];
  palor({topic:'meet_again',action:'accept',id:pending.id});
  assert.equal(view().active[0].proposal_id,pending.id);
  assert.equal(view().active[0].value,'again');
  run('INSERT INTO play_line_retractions VALUES(?)',source);
  assert.deepEqual(view(),{active:[],pending:[]});
});

test('declining a replacement preserves the earlier agreement and a proposer cannot accept his own offer',t=>{
  const {agreements,palor,npc}=fixture(t),view=()=>agreements.view(actor);
  palor({topic:'meet_again',action:'propose',value:'again'},
    {topic:'meet_again',action:'accept',id:'this_turn',quote:'Rendben, találkozzunk újra.'});
  const active=view().active[0];
  palor({topic:'meet_again',action:'propose',value:'one_time'});
  const pending=view().pending[0];
  assert.throws(()=>playerAgreementLine(view(),{topic:'meet_again',action:'accept',id:pending.id}),{status:409});
  npc({topic:'meet_again',action:'decline',id:pending.id,quote:'Nem szeretném, hogy egyszeri alkalom maradjon.'},{at:after});
  assert.deepEqual(view(),{active:[active],pending:[]});
  palor({topic:'meet_again',action:'end',id:active.id});
  assert.deepEqual(view(),{active:[],pending:[]});
});
