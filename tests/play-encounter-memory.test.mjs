import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {installSceneLearning} from '../app/play/scene-learning.mjs';
import {pairIntention} from '../app/play/pair-memory.mjs';
import {encounterMemory,verifiedPairRecall} from '../app/play/encounter-memory.mjs';
import {livingWorld} from './helpers/living-world.mjs';

const scope={playerId:'p',partnerId:'a',day:'2026-12-19',locationId:'club'};
const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Aladár'}];
const empty={lines:[],shared:false,playerLike:null,partnerLike:null,after:null};
function fixture(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE play_conversations(id TEXT PRIMARY KEY,character_id,world_day,channel,mode,location_id,
      participants_json,status,closed_at,rewound_at,summary_json,memo_json);
    CREATE TABLE play_lines(id TEXT PRIMARY KEY,conversation_id,speaker,text);
    CREATE TABLE play_line_retractions(line_id TEXT PRIMARY KEY);
    CREATE TABLE play_line_meta(line_id TEXT PRIMARY KEY,beat);
    CREATE TABLE play_line_speaker(line_id TEXT PRIMARY KEY,character_id);
    CREATE TABLE play_guests(conversation_id);
    CREATE VIEW active_play_lines AS SELECT l.rowid rowid,l.* FROM play_lines l
      WHERE NOT EXISTS (SELECT 1 FROM play_line_retractions r WHERE r.line_id=l.id);`);
  const all=(sql,...args)=>db.prepare(sql).all(...args),one=(sql,...args)=>db.prepare(sql).get(...args),
    run=(sql,...args)=>db.prepare(sql).run(...args);
  const learning=installSceneLearning({db,one,all,run});
  let seq=0;
  const scene=(id,ids=null,loc='club')=>run("INSERT INTO play_conversations VALUES(?,?,'2026-12-18','in_person',?,?,?,'closed',?,NULL,'{}','{}')",
    id,ids?.[0]||'a',ids?'group':'intimate',loc,ids?JSON.stringify(ids):null,++seq);
  const line=(scene,speaker,text,beat=null,actor=null)=>{
    const id='l'+(++seq);
    run('INSERT INTO play_lines VALUES(?,?,?,?)',id,scene,speaker,text);
    if(actor)run('INSERT INTO play_line_speaker VALUES(?,?)',id,actor);
    if(beat)run('INSERT INTO play_line_meta VALUES(?,?)',id,beat);
    return id;
  };
  const turn=(conversationId,opts={})=>{
    const priorText=opts.before??'*Átölellek.*',playerText=opts.player??'Ez nekem nagyon jólesik.',replyText=opts.reply??'Itt maradok.';
    const prior=line(conversationId,'character',priorText,'sex');
    const playerLineId=line(conversationId,'palor',playerText);
    const replyId=line(conversationId,'character',replyText,'sex');
    learning.record({...scope,conversationId,context:'intimate',cast,priorText,playerText,replyText,playerLineId,replyId,
      selected:opts.picked,locationId:opts.loc||'club'});
    return {prior,playerLineId,replyId};
  };
  const read=opts=>encounterMemory(all,{...scope,...opts});
  const recall=opts=>verifiedPairRecall(all,{...scope,...opts});
  return {scene,line,turn,read,recall,run,all,db};
}

test('one shared encounter, two independent positive reports, no copied words or preference writes',t=>{
  const {scene,line,turn,read,db}=fixture(t);
  scene('first');
  turn('first');
  turn('first',{player:'*Átölellek.*',reply:'Ez nekem nagyon jólesik.'});
  line('first','character','*Megfogom a kezed.* Titkos mondat.','after');
  db.exec('PRAGMA query_only=ON');
  const m=read();
  assert.equal(m.playerLike,'ölel');
  assert.equal(m.partnerLike,'ölel');
  assert.equal(m.shared,true);
  assert.equal(m.after,'tender');
  assert.match(m.lines[0],/mindketten.*ölelés/u);
  assert.deepEqual(read({turn:3}).lines,[]);
  assert.match(read({turn:3,after:true}).lines[0],/gyengéd/u);
  assert.doesNotMatch(JSON.stringify([m,read({after:true})]),/Átölellek|Titkos|Megfogom|jólesik/u);
});

test('cannot splice two personal memories, infer approval from a click, or carry a preference past a limit',t=>{
  const {scene,line,turn,read}=fixture(t);
  scene('home');turn('home');
  scene('visit',null,'park');
  turn('visit',{loc:'park',player:'*Átölellek.*',reply:'Nekem ez nagyon jólesik.'});
  assert.equal(read().shared,false);
  assert.equal(read().playerLike,'ölel');
  assert.equal(read({locationId:'park'}).partnerLike,'ölel');
  scene('next');turn('next',{picked:true,before:'*Megcsókollak.*'});
  assert.equal(read().playerLike,'ölel');
  turn('next',{player:'Nem jólesik.'});
  assert.deepEqual(read(),empty);
  turn('next',{before:'*Megcsókollak.*'});
  assert.equal(read().playerLike,'csókol');
  line('next','palor','Álljunk meg!');
  assert.deepEqual(read(),empty);
});

test('a removed prior, response or typed line removes the episode; no cross-channel or wrong-partner transfer',t=>{
  const {scene,turn,read,run}=fixture(t);
  scene('solo');const ids=turn('solo');
  assert.equal(read().playerLike,'ölel');
  for(const opts of [{day:'2026-12-17'},{guest:true},{partnerId:'b'},{playerId:'different'},{channel:'phone'},
    {conversationId:'solo'},{groupIds:['a','b']},{groupIds:['a']},{groupIds:['a','guest:x']}]){
    assert.deepEqual(read(opts),empty);
  }
  for(const id of Object.values(ids)){
    run('INSERT INTO play_line_retractions VALUES(?)',id);
    assert.deepEqual(read(),empty);
    run('DELETE FROM play_line_retractions');
  }
  for(const [field,next,initial] of [['channel','phone','in_person'],['status','open','closed'],['rewound_at','now',null]]){
    run('UPDATE play_conversations SET '+field+'=?',next);
    assert.deepEqual(read(),empty);
    run('UPDATE play_conversations SET '+field+'=?',initial);
  }
  run("INSERT INTO play_line_speaker VALUES(?,'guest:x')",ids.prior);
  assert.deepEqual(read(),empty);
  run('DELETE FROM play_line_speaker');
  run("INSERT INTO play_guests VALUES('solo')");
  assert.deepEqual(read(),empty);
});

test('after cue requires an own, recorded after-moment; no wishes, guesses, quotes or inferred intentions',t=>{
  const {scene,line,read,run}=fixture(t);
  scene('solo');
  line('solo','palor','*Felöltözöm.*','after');
  line('solo','character','*Felkuncogok.*','talk');
  for(const text of ['*Nem nevetek.*','*Nézni szeretném, ahogy felöltözöl.*','Felöltözöm.','„*Felöltözöm.*”','*Maradok még?*']){
    line('solo','character',text,'after');
  }
  assert.deepEqual(read({after:true}),empty);
  for(const [text,kind] of [['*Maradok még.*','linger'],['*Elnevetem magam.*','humour'],['*Csendben maradok.*','quiet'],
    ['*Finoman megfogom a kezed, és rád nézek.*','tender'],['*Csendben maradok egy percig.*','quiet'],
    ['*Hátralépek.*','space'],['*Odanyújtom a törölközőt.*','practical'],['*Felöltözöm.*','return']]){
    const id=line('solo','character',text,'after');
    assert.equal(read({after:true}).after,kind);
    run('INSERT INTO play_line_retractions VALUES(?)',id);
    assert.deepEqual(read({after:true}),empty);
  }
});

test('group memories require the very same witnesses and only the man who actually acted gets the cue',t=>{
  const {scene,line,turn,read,run}=fixture(t);
  scene('solo');turn('solo');
  scene('group',['a','b']);
  const id=line('group','character','*Arrébb húzódom.*','after','a');
  const groupIds=['b','a'],group={groupIds,after:true};
  assert.deepEqual(read(group),empty);
  for(const audience of [['a'],['a','b','guest:1'],['a','b']]){
    run("UPDATE play_conversations SET memo_json=? WHERE id='group'",JSON.stringify({heard:{[id]:audience}}));
    if(audience.length!==2)assert.deepEqual(read(group),empty);
  }
  assert.equal(read(group).after,'space');
  assert.equal(read(group).playerLike,null);
  assert.deepEqual(read({...group,partnerId:'b'}),empty);
  assert.deepEqual(read({...group,groupIds:['a','c']}),empty);
  assert.equal(read().after,null);
  for(const wrong of [['a','a'],['a',null],['a','b','c']]){
    run("UPDATE play_conversations SET participants_json=? WHERE id='group'",JSON.stringify(wrong));
    assert.deepEqual(read(group),empty);
  }
  run("UPDATE play_conversations SET participants_json=? WHERE id='group'",JSON.stringify(groupIds));
  run('INSERT INTO play_line_retractions VALUES(?)',id);
  assert.deepEqual(read(group),empty);
});

test('legacy notes are attached to a live, matching statement by the right speaker, not the summary alone',t=>{
  const {scene,line,turn,recall,read,run}=fixture(t);
  scene('solo');turn('solo');
  const quote='Ezt most hagyjuk.',id=line('solo','palor',quote);
  const note={line:id,kind:'limit',speaker:'palor',quote};
  const set=n=>run('UPDATE play_conversations SET summary_json=?',JSON.stringify({pair_notes:[n]}));
  set(note);
  assert.match(recall(),/Ezt most hagyjuk/u);
  assert.deepEqual(read(),empty);
  for(const mismatch of [{line:'x'},{speaker:'character'},{quote:'Eltérő'}]){
    set({...note,...mismatch});
    assert.equal(recall(),'');
    assert.equal(read().playerLike,'ölel');
  }
  set(note);
  run('INSERT INTO play_line_retractions VALUES(?)',id);
  assert.equal(recall(),'');
  run('DELETE FROM play_line_retractions');
  run("INSERT INTO play_guests VALUES('solo')");
  assert.equal(recall(),'');
});

test('malformed legacy metadata is ignored without breaking a current conversation',t=>{
  const {scene,line,read,recall,run}=fixture(t);
  scene('old');
  line('old','character','Szia!','talk');
  for(const payload of ['{','{"pair_notes":"not-json"}','{"pair_notes":[null,"bad",7,{}]}']){
    run('UPDATE play_conversations SET summary_json=?',payload);
    assert.deepEqual(read(),empty);
    assert.equal(recall(),'');
  }
  scene('group',['a','b']);
  line('group','character','*Megfogom a kezed.*','after','a');
  run("UPDATE play_conversations SET memo_json='{', participants_json='[' WHERE id='group'");
  assert.deepEqual(read({groupIds:['a','b']}),empty);
});

test('initiative ignores broken summaries and non-object entries while keeping verified wishes and limits',t=>{
  const {scene,line,all,run}=fixture(t);
  scene('old');
  const quote='Szeretném, ha most én vezetnék.',id=line('old','character',quote);
  const note={line:id,kind:'wish',speaker:'character',quote};
  const check=payload=>{
    run('UPDATE play_conversations SET summary_json=?',payload);
    return pairIntention(all,'a','2026-12-17',scope.day);
  };
  const bad=[null,'bad',7,true,{},JSON.stringify(note),{...note,speaker:'palor'},{...note,quote:'Másik sor.'}];
  for(const payload of ['{','null',JSON.stringify({pair_notes:{one:note}}),JSON.stringify({pair_notes:bad})]){
    assert.equal(check(payload),null);
  }
  assert.deepEqual(check(JSON.stringify({pair_notes:[...bad,note]})),{line:id,wish:'lead'});
  assert.deepEqual(check(JSON.stringify({pair_notes:[...bad,{...note,kind:'limit'}]})),{line:id,limit:true});
});

test('catalogue schema and active lines from a full in-person conversation are compatible',async t=>{
  const w=await livingWorld(t),all=(sql,...args)=>w.app.db.prepare(sql).all(...args);
  const quote='Szeretném, ha most én vezetnék.';
  w.control.reply.reply=quote;
  w.control.summary.pair_notes=[{kind:'wish',quote,speaker:'character'}];
  const chat=await w.start('in_person','Mit szeretnél?');
  const args={partnerId:w.a.id,playerId:w.palor.id,day:'2026-11-12'};
  assert.equal(verifiedPairRecall(all,args),'');
  await w.end(chat);
  assert.match(verifiedPairRecall(all,args),/vezetnék/u);
  assert.deepEqual(encounterMemory(all,args),empty);
  assert.deepEqual(encounterMemory(all,{...args,groupIds:[w.a.id,w.b.id]}),empty);
});
