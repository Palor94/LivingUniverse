import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';
import {cadenceHint,openerLine} from '../app/reply-check.mjs';
import {conversationFocus} from '../app/conversation-focus.mjs';
import {desireRefusal} from '../app/play/pair-memory.mjs';

async function offer(t){
  const w=await arrivalWorld(t,{wish:'pleasure',adults:true});
  await w.wait();
  const e=(await w.place()).initiative;
  assert.equal(e.kind,'intimacy');
  const answer=action=>w.call('/api/play/initiatives/'+e.id+'/respond',{action,expectedRevision:e.revision});
  const open=()=>w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  return {...w,e,answer,open};
}

test('opening a conversation from the second question continues it without a second arrival or a fabricated reply',async t=>{
  const w=await offer(t);
  await w.answer('accept');
  const next=(await w.place()).initiative;
  const c=await w.open(),req=w.requests.at(-1);
  assert.ok(req.user.includes(next.text));
  assert.equal(c.lines.filter(l=>l.speaker==='palor').length,0);
  for(const s of [req.system,req.user]){
    assert.doesNotMatch(s,/Palor még nem szólt|Palor most lép oda|szólalj meg te elsőként|Palor mostani üzenetét is hallod/u);
    assert.match(s,/kérdésedre még nem válaszolt/u);
    assert.doesNotMatch(s,/Palor aktuális üzenetéből|hogyan hatott rád Palor utolsó mondata|Előbb a mostani üzenetre|Palor legutóbbi kérdésére|Válaszolj a mostani jelzésére|Palor mostani szavai/u);
  }
  assert.doesNotMatch(req.user,/VISZONTLÁTÁS\.|MÁSNAP REGGEL\./u);
  assert.equal(w.requests.length,1);
  await w.turn(c,'Még ne menjünk sehová. Miért éppen most jutott eszedbe?');
  assert.doesNotMatch(w.requests.at(-1).system,/kérdésedre még nem válaszolt/u);
});

test('a silent turn never asks for an answer to a non-existent line, even with repeated openings',()=>{
  assert.doesNotMatch(conversationFocus({opener:true}),/Palor mostani üzenetét is hallod/u);
  const reminder=openerLine(['Na, ez érdekes lesz.'],'Na, ez érdekes lesz.',{playerTurn:false});
  assert.match(reminder,/NYITÁS/u);
  assert.doesNotMatch(reminder,/Palor mostani üzenetére/u);
});

for(const interrupted of [false,true])test('an answer after giving him the floor still postpones the proposal, passerby='+interrupted,async t=>{
  const w=await offer(t),chat=await w.open();
  if(interrupted)await w.call('/api/world-engine/places',{character_id:w.b.id,location_id:w.cafe.id,role:'home'});
  await w.call('/api/play/talk',{conversation_id:chat.id,initiative:'lead'});
  const lead=w.requests.at(-1);
  assert.doesNotMatch(lead.system+lead.user,/Palor mostani szavai az elsők|Előbb a mostani üzenetre reagálj/u);
  assert.match(lead.system,/egyes szám első személy/u);
  if(interrupted){
    assert.ok(!lead.user.includes(w.e.text));
    assert.match(lead.user,/Más is van itt/u);
  }else assert.match(lead.system,/Most ne kérdezz újra/u);
  await w.turn(chat,'Igen, de inkább később.');
  const req=w.requests.at(-1);
  assert.equal(w.app.db.prepare('select state from play_initiatives where id=?').get(w.e.id).state,'deferred');
  assert.match(req.user,/Palor későbbre hagyná/u);
  assert.ok(!req.user.includes(w.e.text));
  assert.doesNotMatch(req.user,/Vidd tovább a vállalt részedet/u);
});

for(const interrupted of [false,true])test('delayed acceptance is heard only in a still private exchange, passerby='+interrupted,async t=>{
  const w=await offer(t),chat=await w.open();
  await w.call('/api/play/talk',{conversation_id:chat.id,initiative:'lead'});
  if(interrupted)await w.call('/api/world-engine/places',{character_id:w.b.id,location_id:w.cafe.id,role:'home'});
  await w.turn(chat,'Igen, én is kívánlak!');
  const req=w.requests.at(-1);
  const status=w.app.db.prepare('select state from play_initiatives where id=?').get(w.e.id).state;
  assert.equal(status,interrupted?'offered':'accepted');
  if(interrupted){
    assert.doesNotMatch(req.user,/Palor is vágyat jelzett|Ha illik, ezt ajánld/u);
    assert.ok(!req.user.includes(w.e.text));
  }else assert.match(req.user,/Palor is vágyat jelzett.*Ha illik, ezt ajánld/u);
});

test('the first spoken answer after accepting a proposal includes the reason asked for after a yes-no question',async t=>{
  const w=await offer(t);
  await w.answer('accept');
  const chat=await w.open();
  await w.turn(chat,'Leülsz mellém? Kíváncsi vagyok, miért pont most kérdezted meg.');
  const req=w.requests.at(-1);
  assert.match(req.user,/PALOR MOSTANI KÉRDÉSE: „Leülsz mellém\? Kíváncsi vagyok, miért pont most kérdezted meg\.”/u);
  assert.match(req.user,/az indokodat is/u);
  assert.doesNotMatch(req.user,/Mondhatsz nemet, kitérhetsz/u);
});

test('choosing conversation instead of answering leaves the offer open without making another approach',async t=>{
  const w=await offer(t);
  await w.open();
  const req=w.requests.at(-1);
  assert.ok(req.user.includes(w.e.text));
  assert.match(req.system,/nyitva maradt/u);
  assert.doesNotMatch(req.user,/Palor most lép oda|Palor is vágyat jelzett/u);
  assert.equal(w.app.db.prepare('select state from play_initiatives where id=?').get(w.e.id).state,'offered');
});

test('after accepting in words the next turn follows the dialogue instead of suggesting the same question again',async t=>{
  const w=await offer(t);
  const row=w.app.db.prepare('select evidence_json from play_initiatives where id=?').get(w.e.id);
  const {followup}=JSON.parse(row.evidence_json);
  w.control.reply.reply=followup;
  const chat=await w.start('in_person','Igen, én is kívánlak!');
  const first=w.requests.at(-1).user;
  assert.ok(first.includes(followup));
  await w.turn(chat,'Jó, csináljuk úgy, ahogy mondtad.');
  const next=w.requests.at(-1).user;
  assert.doesNotMatch(next,/Ha illik, ezt ajánld|Te már ezt kérdezted utána/u);
  assert.doesNotMatch(first,/halkan ezt mondtad neki: Halkan/u);
  assert.ok(next.includes(followup));
});

test('a later answer in his own words is not replaced by a description of a new arrival',async t=>{
  const w=await offer(t);
  const chat=await w.start('in_person','Talán később.');
  assert.match(w.requests.at(-1).user,/későbbre hagyná/);
  assert.doesNotMatch(w.requests.at(-1).user,/Palor nem válaszolt a javaslatra/);
  assert.equal(w.app.db.prepare('select state from play_initiatives where id=?').get(w.e.id).state,'deferred');
  assert.equal(chat.lines.filter(l=>l.speaker==='palor').length,1);
});

test('a yes qualified by later is a postponement, a question or uncertainty is not a decision',async t=>{
  for(const [text,expected] of [['Igen, de inkább később.', 'deferred'],['Igen, később.', 'deferred'],
    ['Én is kívánlak, de csak később.', 'deferred'],['Később?', 'offered'],['Most nem tudom, mit mondjak.', 'offered']]){
    const w=await offer(t);
    await w.start('in_person',text);
    const row=w.app.db.prepare('select state from play_initiatives where id=?').get(w.e.id);
    assert.equal(row.state,expected,text);
    assert.doesNotMatch(w.requests.at(-1).user,/Palor is vágyat jelzett/);
    if(expected==='deferred')assert.match(w.requests.at(-1).user,/későbbre hagyná/);
  }
});

test('a polite no in a live conversation closes the invitation locally',async t=>{
  const w=await offer(t);
  const chat=await w.start('in_person','Köszönöm, de most nem.');
  assert.equal(w.requests.length,0);
  assert.equal(w.app.db.prepare('select state from play_initiatives where id=?').get(w.e.id).state,'stopped');
  assert.equal((await w.place()).initiative,null);
  assert.ok(chat.lines.some(l=>l.speaker==='palor'&&l.text==='Köszönöm, de most nem.'));
});

test('a question about his intentions does not enact the things he describes',async t=>{
  const w=await offer(t);
  await w.answer('accept');
  const chat=await w.open();
  w.control.reply={...w.control.reply,reply:'Azt szeretném, hogy átölelj.',beat:'sex',intimate:true};
  const next=await w.turn(chat,'Az előbb olyan magabiztos voltál. Mi az, amit tényleg szeretnél most tőlem?');
  assert.equal(next.mode,'normal');
  assert.doesNotMatch(w.requests.at(-1).user,/Tedd bele a JSON-ba azt is: "intimate":true/u);
  w.control.reply={...w.control.reply,reply:'*Átölellek.*',beat:'kiss',intimate:true};
  assert.equal((await w.turn(next,'*Átölellek.*')).mode,'intimate');
});

test('a doubled demonstrative is repaired in speech even if the second draft repeats it',async t=>{
  const w=await offer(t);
  await w.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
  w.control.reply.reply='Melletted nyugodt vagyok. Végre nem kell bizonyítanom semmit.';
  const chat=await w.open();
  const n=w.requests.length;
  w.control.reply.reply='Melletted nyugodt vagyok, nem kell bizonyítanom semmit. Ez most pont az kell.';
  const next=await w.turn(chat,'Miért pont most?');
  assert.equal(w.requests.length,n+2);
  assert.equal(next.lines.at(-1).text,'Melletted nyugodt vagyok, nem kell bizonyítanom semmit. Most pont ez kell.');
  const keep='Ez az, ami kell. Most pont az kell. Ez most pont az kellene neki?';
  w.control.reply.reply=keep;
  assert.equal((await w.turn(next,'Tényleg?')).lines.at(-1).text,keep);
});

for(const button of [true,false])test('an earlier yes may still be postponed when answering his next question, button='+button,async t=>{
  const w=await offer(t);
  if(button)await w.answer('accept');
  const chat=button?await w.open():await w.start('in_person','Igen, én is kívánlak!');
  w.control.reply={...w.control.reply,reply:'Rendben, ráérünk.',beat:'sex',intimate:true};
  const next=await w.turn(chat,'Igen, de inkább később.');
  assert.equal(next.mode,'normal');
  const row=w.app.db.prepare('select state,source_line_id from play_initiatives where id=?').get(w.e.id);
  assert.equal(row.state,'deferred');
  assert.equal(row.source_line_id,next.lines.findLast(l=>l.speaker==='palor').id);
  assert.match(w.requests.at(-1).user,/Palor későbbre hagyná/u);
  assert.doesNotMatch(w.requests.at(-1).user,/Palor is vágyat jelzett/u);
});

for(const echo of [false,true])test('one guarded rewrite catches a repeated answer already on turn two, echo='+echo,async t=>{
  const w=await offer(t);
  await w.call('/api/play/settings',{reply_guard:'on',palor_suggestions:'inline'});
  w.control.reply.reply='Melletted nyugodt vagyok. Végre nem kell bizonyítanom semmit.';
  const chat=await w.open();
  const text=echo?'Igen, de inkább később.':'Leülsz mellém? Miért pont most?';
  const improved=echo?'Rendben, ráérünk.':'*Leülök melléd.* Most először mertem kimondani.';
  const first=echo?text:'Nem kell bizonyítanom semmit, melletted nyugodt vagyok.';
  const n=w.requests.length;
  Object.defineProperty(w.control.reply,'reply',{enumerable:true,get:()=>w.requests.length===n+1?first:improved});
  const next=await w.turn(chat,text);
  assert.equal(w.requests.length,n+2);
  assert.match(w.requests.at(-1).user,/ELŐZŐ VÁLTOZAT/u);
  assert.equal(next.lines.at(-1).text,improved);
  assert.equal(next.lines.filter(l=>l.speaker==='palor').length,1);
});

test('unrelated negatives in the reply do not end a conversation or turn into consent',()=>{
  for(const text of ['Nem szeretnék még hazamenni.','Nem akarom elsietni.','Most nem tudom, mit mondjak.',
    'Most ne menj el.','Nem most találkozunk először.','Köszi, de nem kell hazavinned.','Kérlek, most ne állj meg.',
    'Nem szeretném elrontani ezt a pillanatot.','Nem akarom, hogy elmenj.']){
    assert.equal(desireRefusal(text),false,text);
  }
  for(const text of ['Nem szeretnék még hazamenni, de ne érj hozzám.', 'Most nem.', 'Nem akarom ezt.',
    'Most ne.', 'Nem most.', 'Kérlek, most ne érj hozzám.', 'Köszi, de nem.', 'Nem, most nem.', 'Most inkább csak beszélgessünk.',
    'Nem szeretném, hogy hozzám érj.', 'Most nem tudom folytatni.','Nem akarom elsietni. Állj meg.'])assert.equal(desireRefusal(text),true,text);
});

test('repeated spoken launches are recognized across gestures, punctuation and spelling without quoting private lines',()=>{
  const cue=cadenceHint(['*Hallgatok.* Hát, bazdmeg, titok.', 'Na, bazmeg, privát.', '*Felnézek.* Hát baszd meg, megint.']);
  assert.match(cue,/felütés/u);
  assert.doesNotMatch(cue,/titok|privát|megint/iu);
  assert.match(cadenceHint(['Hát, én nem.', 'Hát ez érdekes.', 'Hát... talán.'],'Társ'),/^Társ .*felütés/u);
  for(const lines of [['Igen.','Igen?','Igen!'],['*Hát erre mit mondjak?* Jó.','Hát biztos.','Talán.'],['Hát, így.', 'Hát, úgy.']])
    assert.equal(cadenceHint(lines),'');
});
