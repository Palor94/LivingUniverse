import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {voiceTrial} from '../app/voice-trial.mjs';
import {showVoiceTrial} from '../app/public/voice-trial.js';

test('creator voice trial serves the client and reads only active one-to-one speech without new requests',async t=>{
  const w=await livingWorld(t),db=w.app.db;
  const route=()=>w.call('/api/dev/voice-trial');
  const origin='http://127.0.0.1:'+w.app.server.address().port;
  const module=await fetch(origin+'/voice-trial.js');
  assert.equal(module.status,200);
  assert.match(await module.text(),/export function showVoiceTrial/);
  assert.deepEqual(await route(),{speakers:[],samples:[]});
  const ask='Mihez lenne kedved ma este?';
  w.control.reply.reply='*Bólintok.* Ma este elmehetnénk sétálni. Te mit szólsz?';
  let a=await w.start('in_person',ask,w.a.id);
  w.control.reply.reply='Ezt már nem szeretném megtartani.';
  a=await w.turn(a,'Még valami?');
  await w.call('/api/play/conversations/'+a.id+'/turn',{action:'undo',expected_reply_id:a.last_turn.reply_id,request_key:'drop-sample'});
  await w.end(a);
  assert.deepEqual((await route()).samples,[]);
  w.control.reply.reply='Menjünk le a partra!';
  const b=await w.start('phone',ask,w.b.id);
  await w.end(b);
  w.control.reply.reply='Ez a társaság mondata.';
  const group=await w.start('group');
  await w.end(group);
  const requested=w.requests.length;
  const {speakers,samples}=await route();
  assert.equal(w.requests.length,requested);
  assert.equal(samples.length,2);
  assert.ok(samples.every(x=>x.shared&&x.question===ask));
  assert.equal(speakers[samples.find(x=>x.quote==='Ma este elmehetnénk sétálni.').answer].name,w.a.name);
  assert.equal(speakers[samples.find(x=>x.quote==='Menjünk le a partra!').answer].name,w.b.name);
  assert.deepEqual(speakers.map(s=>[s.answers,s.sentences,s.questions,s.exclamations]),[[1,2,1,0],[1,1,0,1]]);
  assert.doesNotMatch(JSON.stringify({speakers,samples}),/Bólintok|megtartani|társaság|TITOK|ADMIN|HANG/);
  db.prepare("UPDATE play_conversations SET rewound_at='x' WHERE id=?").run(a.id);
  db.prepare("INSERT INTO play_guests(id,conversation_id,name,description,image_status,created_at) VALUES('guest',?,'Vendég','','none','x')").run(b.id);
  assert.deepEqual(await route(),{speakers:[],samples:[]});
});

test('at most ten distinct Hungarian sentences, preferring answers to the same question',()=>{
  const row=(id,speaker,text)=>({conversation_id:id,character_id:id,name:id==='a'?'Teszt Áron':'Teszt Balázs',speaker,text});
  const rows=[];
  for(const [id,answer] of [['a','Finom a kávé.'],['b','Nagyon ízlik nekem.']]){
    rows.push(row(id,'palor','Hogy ízlik a kávé?'),row(id,'character',answer));
    for(const word of ['édes','friss','szép','vizes','lágy','fekete','kerek','hosszú','vékony','száraz','sötét','világos'])
      rows.push(row(id,'character','Ma is '+word+' a kenyér.'));
  }
  rows.push(row('b','character','*Körülnézek.*'),row('a','character','What a good evening!'),
    row('a','character','Áron vagyok én.'),{...row('a','character','Rossz ember mondta.'),attributed_to:'b'});
  const {samples}=voiceTrial(()=>rows,()=>.5);
  assert.equal(samples.length,10);
  assert.equal(new Set(samples.map(s=>s.quote)).size,10);
  assert.equal(samples.filter(s=>s.shared).length,2);
  assert.doesNotMatch(JSON.stringify(samples),/Körülnézek|evening|Áron|Rossz ember/);
});

test('blind guessing, reveal, escaped text, score and empty state',()=>{
  const guesses=['0','1','-1'].map(voiceGuess=>({dataset:{voiceGuess}})),next={},stats={};
  const round={querySelectorAll:()=>guesses,querySelector:()=>next};
  const box={querySelector:sel=>sel==='[data-voice-round]'?round:stats};
  const speakers=['Teszt Áron','Teszt Balázs'].map(name=>({name,answers:1,sentences:1,words:3,questions:0,exclamations:0,candidate:true}));
  const samples=[{quote:'Ez egy <próba>.',answer:0},{quote:'Itt a második.',answer:1}];
  showVoiceTrial(box,{speakers,samples},s=>s.replaceAll('<','&lt;'));
  assert.doesNotMatch(round.innerHTML,/<próba>|Eltaláltad|Ő mondta/);
  assert.match(round.innerHTML,/&lt;próba/);
  guesses[0].onclick();
  assert.match(round.innerHTML,/Eltaláltad.*Teszt Áron/);
  next.onclick();
  guesses[2].onclick();
  assert.match(round.innerHTML,/Ő mondta.*Teszt Balázs/);
  next.onclick();
  assert.match(round.innerHTML,/1 találat 2 mondatból · 1 kihagyva/);
  assert.equal(stats.open,true);
  showVoiceTrial(box,{speakers:[],samples:[]},String);
  assert.match(round.innerHTML,/legalább két partner/);
});
