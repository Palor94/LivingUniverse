import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {installSceneLearning} from '../app/play/scene-learning.mjs';

const cast=[{id:'p',name:'Palor'},{id:'a',name:'Teszt Ábel'}];
const pair={playerId:'p',partnerId:'a',locationId:'park',context:'intimate'};
const emptyStyle={format:null,length:null,question:null};
function fixture(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE play_conversations(id TEXT PRIMARY KEY,character_id TEXT,location_id TEXT,channel TEXT,mode TEXT,rewound_at TEXT);
    INSERT INTO play_conversations VALUES
      ('pair','a','park','in_person','intimate',NULL),('later','a','park','in_person','normal',NULL),
      ('elsewhere','a','room','in_person','normal',NULL),('other','b','park','in_person','normal',NULL),
      ('group','a','park','in_person','group',NULL),('phone','a',NULL,'phone','normal',NULL),
      ('guest','a','park','in_person','normal',NULL),('gone','a','park','in_person','normal','yesterday');
    CREATE TABLE play_lines(id TEXT PRIMARY KEY,conversation_id TEXT,speaker TEXT,text TEXT);
    CREATE TABLE play_line_retractions(line_id TEXT PRIMARY KEY);
    CREATE TABLE play_line_speaker(line_id TEXT PRIMARY KEY,character_id TEXT);
    CREATE TABLE play_guests(conversation_id TEXT);
    INSERT INTO play_guests VALUES('guest');
    CREATE VIEW active_play_lines AS SELECT l.rowid rowid,l.* FROM play_lines l
      WHERE NOT EXISTS(SELECT 1 FROM play_line_retractions r WHERE r.line_id=l.id);`);
  const one=(sql,...args)=>db.prepare(sql).get(...args),all=(sql,...args)=>db.prepare(sql).all(...args),run=(sql,...args)=>db.prepare(sql).run(...args);
  const install=()=>installSceneLearning({db,one,all,run});
  const {record,read}=install();
  let seq=0;
  function line(conversation,speaker,text){
    const id='line-'+(++seq);
    run('INSERT INTO play_lines VALUES(?,?,?,?)',id,conversation,speaker,text);
    return id;
  }
  function turn(options={},save=true){
    const args={...pair,cast,conversationId:'pair',playerText:'Ez nekem nagyon jólesik.',replyText:'Itt maradok.',
      priorText:'*Átölellek.*',selected:false,original:null,...options};
    const prior=args.priorText&&line(args.conversationId,'character',args.priorText);
    args.playerLineId=line(args.conversationId,'palor',args.playerText);
    args.replyId=line(args.conversationId,'character',args.replyText);
    if(save)record(args);
    return {args,prior};
  }
  const repeat=(count,options)=>Array.from({length:count},()=>turn(options));
  const rows=()=>all('SELECT * FROM play_scene_feedback ORDER BY rowid');
  const view=options=>read({...pair,...options});
  return {record,view,rows,run,turn,repeat,install};
}

test('only independent, witnessed player feedback reaches this partner, even after reopening',t=>{
  const {repeat,turn,record,view,rows,install}=fixture(t);
  const [first]=repeat(2);
  record(first.args);
  assert.equal(rows().length,2);
  assert.deepEqual(view().style,emptyStyle);
  assert.deepEqual(view().playerLikes,[]);
  assert.equal(view().partnerPrompt,'');
  assert.equal(view().playerPrompt,'');
  turn({conversationId:'later',cast:[cast[0],{id:'a',name:'Új név'}]});
  const summary=install().read(pair);
  assert.deepEqual(summary.playerLikes,['ölel']);
  assert.match(summary.partnerPrompt,/ölel/iu);
  assert.doesNotMatch(summary.partnerPrompt,/rövid|gépel|javaslat|választott/iu);
  assert.deepEqual(summary.partnerLikes,[]);
  assert.deepEqual(summary.style,{format:'speech',length:'short',question:false});
  assert.match(summary.playerPrompt,/rövid/iu);
  for(const scope of [{partnerId:'b'},{playerId:'p2'},{context:'everyday'},{locationId:'other'}]){
    assert.equal(view(scope).partnerPrompt,'');
    assert.equal(view(scope).playerPrompt,'');
  }
});

test('a witnessed partner reaction is separate from the player’s, and contradictory feedback retires a trend',t=>{
  const {repeat,turn,view}=fixture(t);
  const kiss={playerText:'*Megcsókollak.*',replyText:'Imádom, ahogy megcsókolsz.'};
  repeat(3,kiss);
  assert.deepEqual(view().playerLikes,[]);
  assert.deepEqual(view().partnerLikes,['csókol']);
  assert.equal(view().partnerPrompt,'');
  assert.match(view().playerPrompt,/csók/iu);
  turn({...kiss,replyText:'Ez nekem nem jó.'});
  assert.deepEqual(view().partnerLikes,[]);
  repeat(2,kiss);
  assert.deepEqual(view().partnerLikes,[]);
  turn(kiss);
  assert.deepEqual(view().partnerLikes,['csókol']);
});

test('questions, quotes, wishes, ambiguous actions and irrelevant praise are not positive evidence',t=>{
  const {view,repeat,turn,record}=fixture(t);
  for(const playerText of ['Ez nekem jólesik?', '„Ez nekem jólesik.”', 'Azt mondta, hogy ez nekem nagyon jólesik.',
    'Szeretem a teát.', 'Neki jólesik.', 'Ez nekem jólesne.', 'Tegnap jólesett.', 'Nem szeretem, amikor megölelsz.',
    'Ez jól esik, de most állj meg.', 'Igen!', 'Imádom, ahogy megcsókolsz.'])repeat(3,{playerText});
  for(const priorText of ['', 'Átölelhetlek?', '*Átölellek és megcsókollak.*','*Nem ölellek át.*','*Megölelsz.*']){
    repeat(3,{priorText,state:{actions:[{by:'a',to:'p',act:'ölel'}]}});
  }
  for(let i=0;i<3;i++){
    const {args}=turn({priorText:'*Megcsókollak.*'},false);
    record({...args,priorText:'*Átölellek.*'});
  }
  assert.deepEqual(view().playerLikes,[]);
  assert.deepEqual(view().partnerLikes,[]);
});

test('picks, verified edits and own writing have separate evidence and retain no copied words',t=>{
  const {view,repeat,turn,rows}=fixture(t);
  const selected={selected:true,playerText:'Ez nekem nagyon jólesik.'};
  repeat(3,selected);
  assert.equal(view().pickedFormat,'speech');
  assert.deepEqual(view().style,emptyStyle);
  assert.deepEqual(view().playerLikes,[]);
  const edited={original:'A galambszürke sálat választom.',playerText:'*Felveszem a galambszürke sálat.*'};
  repeat(3,edited);
  assert.deepEqual(view().style,{format:'action',question:null,length:null});
  turn({playerText:'*Felveszem a galambszürke kabátot.*'});
  assert.deepEqual(rows().map(r=>r.source),['picked','picked','picked','edited','edited','edited','own']);
  assert.doesNotMatch(JSON.stringify([view(),rows()]),/galambszürke|jólesik|Ábel|Átölellek|Itt maradok/iu);
});

test('retracted response, prior, player line, rewind and physical removal invalidate dependent evidence',t=>{
  const {view,repeat,rows,run}=fixture(t);
  const [{args,prior}]=repeat(3);
  for(const id of [args.replyId,args.playerLineId,prior]){
    run('INSERT INTO play_line_retractions VALUES(?)',id);
    assert.deepEqual(view().playerLikes,[]);
    if(id!==prior)assert.deepEqual(view().style,emptyStyle);
    run('DELETE FROM play_line_retractions');
    assert.deepEqual(view().playerLikes,['ölel']);
  }
  run("UPDATE play_conversations SET rewound_at='now' WHERE id='pair'");
  assert.equal(view().playerPrompt,'');
  assert.equal(view().partnerPrompt,'');
  run("UPDATE play_conversations SET rewound_at=NULL WHERE id='pair'");
  run('DELETE FROM play_lines WHERE id=?',args.replyId);
  assert.equal(rows().length,2);
  assert.deepEqual(view().playerLikes,[]);
});

test('forged or unrelated evidence, guest, phone and group traffic never contribute',t=>{
  const {turn,record,rows,view,run}=fixture(t);
  for(const conversationId of ['group','phone','other','guest','gone'])turn({conversationId});
  for(const overrides of [{cast:[...cast,{id:'g'}]},{playerId:'a'},{partnerId:'b'},{cast:[]},{context:'other'}])turn(overrides);
  const {args}=turn({},false),second=turn({},false).args;
  record({...args,playerText:'Ezt nem is mondtam.'});
  record({...args,replyText:'Kitalált mondat.'});
  record({...args,replyId:second.replyId});
  run("INSERT INTO play_line_speaker VALUES(?,'guest:g')",args.replyId);
  record(args);
  assert.equal(rows().length,0);
  assert.equal(view().playerPrompt,'');
});

test('stronger pair evidence transfers between places only in the same context and yields to local feedback',t=>{
  const {repeat,view,turn}=fixture(t);
  const other={conversationId:'elsewhere',locationId:'room'};
  repeat(3);repeat(2,other);
  assert.equal(view({locationId:'shore'}).partnerPrompt,'');
  turn(other);
  assert.deepEqual(view({locationId:'shore'}).playerLikes,['ölel']);
  assert.equal(view({locationId:'shore',context:'everyday'}).partnerPrompt,'');
  turn({...other,playerText:'Ez nekem nem jó.'});
  assert.deepEqual(view({locationId:'room'}).playerLikes,[]);
  assert.deepEqual(view().playerLikes,['ölel']);
});

test('pace feedback requires an actual change and is kept separate from role, initiative and stale state',t=>{
  const {repeat,view}=fixture(t);
  repeat(3,{priorText:'*Rád nézek.*',state:{pace:'slower',leader_id:'a',tempo_id:'a'}});
  assert.deepEqual(view().playerLikes,[]);
  repeat(3,{priorText:'*Lassítok.*',playerText:'Ez így nekem nagyon jó.'});
  assert.deepEqual(view().playerLikes,['slower']);
  assert.doesNotMatch(view().partnerPrompt,/aktív|passzív|vezet|irányít/iu);
});

test('only repeated, actual pair initiatives shape the witnessed approach, never an old role, suggestion or mixed question',t=>{
  const {turn,view,repeat}=fixture(t);
  repeat(3,{priorText:'*Átölellek.* Kérsz teát?',playerText:'Imádom.'});
  assert.deepEqual(view().playerLikes,[]);
  repeat(3,{playerText:'Átveheted az irányítást?',state:{leader_id:'a'}});
  assert.ok(!view().approach);
  const move={playerText:'*Átadom neked az irányítást.*',state:{leader_id:'a'}};
  repeat(2,move);
  assert.ok(!view().approach);
  turn(move);
  assert.equal(view().approach,'yield');
  assert.match(view().partnerPrompt,/átadta/);
  assert.doesNotMatch(view().partnerPrompt,/aktív|passzív/u);
  assert.ok(!view({context:'everyday'}).approach);
});

test('direction is learned from actual choices without inventing a preference from a single click',t=>{
  const {repeat,view,turn}=fixture(t);
  const row={selected:true,playerText:'*Ugyanígy folytatom.*'};
  repeat(2,row);
  assert.ok(!view().pickedDirection);
  turn(row);
  assert.equal(view().pickedDirection,'folytatas');
  assert.equal(view().partnerPrompt,'');
});
