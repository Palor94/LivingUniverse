import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';
import {desireRefusal,desireTiming,pairPaused} from '../app/play/pair-memory.mjs';

async function offer(t){
  const w=await arrivalWorld(t,{wish:'pleasure',adults:true});
  await w.wait();
  const event=(await w.place()).initiative;
  assert.equal(event.kind,'intimacy');
  const decision=()=>w.app.db.prepare('select state,source_line_id from play_initiatives where id=?').get(event.id);
  const paused=()=>pairPaused((sql,...args)=>w.app.db.prepare(sql).all(...args),w.a.id,w.day,w.day);
  return {...w,event,decision,paused};
}

test('a character’s own negative sentence is not Palor’s stop and cannot swallow his next answer',async t=>{
  const w=await offer(t);
  w.control.reply.reply='Most nem. Inkább kérdezz te.';
  const chat=await w.start('in_person','Elmesélnéd, milyen napod volt?');
  assert.equal(w.paused(),false);
  w.control.reply.reply='Rendben, ráérünk.';
  await w.turn(chat,'Inkább később.');
  assert.equal(w.decision().state,'deferred');
  assert.match(w.requests.at(-1).user,/Palor későbbre hagyná/u);
});

test('a clear change of mind in the second clause ends the approach without a model call',async t=>{
  const w=await offer(t);
  const chat=await w.start('in_person','Én is kívánlak.');
  assert.equal(w.decision().state,'accepted');
  const n=w.requests.length;
  const text='Én is kívánlak, de kérlek, most ne érj hozzám.';
  const next=await w.turn(chat,text);
  assert.equal(w.requests.length,n);
  assert.equal(w.decision().state,'stopped');
  assert.equal(w.paused(),true);
  assert.equal(next.lines.findLast(l=>l.speaker==='palor').text,text);
});

for(const accepted of [true,false])test('uncertainty does not commit a new decision or allow automatic progression, prior yes='+accepted,async t=>{
  const w=await offer(t);
  const chat=await w.start('in_person',accepted?'Én is kívánlak.':'Mire gondoltál?');
  const before=w.decision();
  w.control.reply={...w.control.reply,reply:'Van időnk.',intimate:true,beat:'sex'};
  for(const text of ['Most nem vagyok benne biztos.', 'Még nem tudom, mit szeretnék. Mi lenne, ha beszélgetnénk egy kicsit?', 'Később?']){
    const n=w.requests.length;
    const next=await w.turn(chat,text);
    assert.equal(next.mode,'normal',text);
    assert.equal(w.requests.length,n+1);
    assert.deepEqual(w.decision(),before);
    assert.equal(w.paused(),false);
    assert.match(w.requests.at(-1).user,/Palor még nem döntött/u);
    assert.doesNotMatch(w.requests.at(-1).user,/Palor is vágyat jelzett|Palor későbbre hagyná/u);
  }
});

test('a slower pace remains possible without changing the open offer into consent or a refusal',async t=>{
  const w=await offer(t);
  w.control.reply={...w.control.reply,reply:'Van időnk.',intimate:true,beat:'sex'};
  const chat=await w.start('in_person','Én is kívánlak, de egy kicsit lassabban.');
  assert.equal(chat.mode,'normal');
  assert.equal(w.decision().state,'offered');
  assert.equal(w.paused(),false);
  assert.match(w.requests.at(-1).user,/Palor lassítani szeretne/u);
  assert.doesNotMatch(w.requests.at(-1).user,/Palor is vágyat jelzett/u);
});

test('asking him to sit or talk leaves space for dialogue and a later explicit stop',async t=>{
  const w=await offer(t);
  const chat=await w.start('in_person','Én is kívánlak.');
  const n=w.requests.length;
  w.control.reply={...w.control.reply,reply:'*Leülök.* Mesélj.',intimate:true,beat:'sex'};
  for(const [text,signal] of [
    ['Nem akarom elsietni. Jól esne, ha leülnél mellém.', 'slow'],
    ['Én is szeretném, de ma csak beszélgessünk.', 'uncertain']
  ]){
    assert.equal(desireTiming(text),signal);
    const next=await w.turn(chat,text);
    assert.equal(next.mode,'normal');
    assert.equal(w.decision().state,'accepted');
    assert.equal(w.paused(),false);
    assert.ok(w.requests.at(-1).user.includes(text));
    assert.doesNotMatch(w.requests.at(-1).user,/Palor is vágyat jelzett/u);
  }
  assert.equal(w.requests.length,n+2);
  await w.turn(chat,'Nem akarom elsietni. Kérlek, ezt most hagyjuk abba.');
  assert.equal(w.requests.length,n+2);
  assert.equal(w.decision().state,'stopped');
});

test('short, personal timing requests survive word order and politeness without inferring generic questions',()=>{
  for(const text of ['Jó, de kicsit lassabban.', 'Lehetne egy kicsit lassabban?', 'Kívánlak, de egy kicsit lassabban.', 'Lassítsunk, jó?']){
    assert.equal(desireTiming(text),'slow',text);
  }
  for(const text of ['Most nem tudom, mire vágyom.', 'Kérlek, adj még egy kis időt.', 'Talán majd később?']){
    assert.equal(desireTiming(text),'uncertain',text);
    assert.equal(desireRefusal(text),false,text);
  }
  for(const text of ['Most nem, de később szívesen.', 'Ne most, majd később.', 'Én is szeretném, de csak később.']){
    assert.equal(desireTiming(text),'deferred',text);
    assert.equal(desireRefusal(text),false,text);
  }
  for(const text of ['Azt mondta, hogy később.', 'Lassabban megy a munka?', 'Később jön a busz?', 'Még nem döntöttem el, hova megyünk.']){
    assert.equal(desireTiming(text),null,text);
  }
});

for(const text of ['Most nem, majd később.', 'Igen! De inkább egy kicsit később.', 'Hagyjuk ezt inkább későbbre.', 'Inkább majd később, jó?']){
  test('a direct postponement remains eligible for a later visit – '+text,async t=>{
    const w=await offer(t);
    const chat=await w.start('in_person',text);
    const row=w.decision();
    assert.equal(row.state,'deferred');
    assert.equal(row.source_line_id,chat.lines.find(l=>l.speaker==='palor').id);
    assert.equal(w.paused(),false);
    assert.match(w.requests.at(-1).user,/Palor későbbre hagyná/u);
  });
}

test('only an unambiguous first-person response can accept the proposal',async t=>{
  const w=await offer(t);
  const chat=await w.start('in_person','Azt kérdezted, hogy én is kívánlak?');
  assert.equal(w.decision().state,'offered');
  for(const text of ['„Én is szeretnék lefeküdni veled.”','Én is szeretnék lefeküdni veled?', 'Később indulsz haza?']){
    await w.turn(chat,text);
    assert.equal(w.decision().state,'offered',text);
  }
  await w.turn(chat,'Igen. Én is szeretnék lefeküdni veled.');
  assert.equal(w.decision().state,'accepted');
  assert.match(w.requests.at(-1).user,/Palor is vágyat jelzett/u);
});

test('Hungarian pauses, negation and direct stops have different meanings',()=>{
  for(const line of ['Mégse.', 'Bocs, meggondoltam magam.', 'Inkább mégsem.', 'Most már nem szeretném.',
    'Kívánlak, de álljunk meg.', 'Bocsánat, de most inkább ne.', 'Jól esett. Kérlek, hagyd abba!',
    'Most nem tudom, mit szeretnék. Ne érj hozzám.', 'Most nem tudom folytatni.', 'Én is kívánlak, de most még nem.',
    'Most még nem.', 'Légy szíves, állj meg.', 'Kérlek, ezt most hagyjuk abba.', 'Jó, de még ne.']){
    assert.equal(desireRefusal(line),true,line);
  }
  for(const line of ['Most nem szeretnék még hazamenni.', 'Nem akarom, hogy abbahagyd.', 'Nem szeretném, ha elmennél.',
    'Nem szeretnék sietni.', 'Most nem tudom.', 'Kívánlak, de ne állj meg.', 'Azt mondta: „Most ne érj hozzám.”',
    'Inkább ne menj el.', 'Hagyjuk ezt inkább későbbre?', 'Csak azt kérdeztem, hogy álljunk meg.', 'Nem akarom, hogy vége legyen.']){
    assert.equal(desireRefusal(line),false,line);
  }
});
