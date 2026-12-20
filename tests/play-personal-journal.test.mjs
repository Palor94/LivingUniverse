import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {livingWorld} from './helpers/living-world.mjs';

const day='2026-11-12',at=day+'T10:00:00Z';
function event(w,title,payload,status='applied'){
  const id=randomUUID();
  w.app.db.prepare(`INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,seen_at,created_at)
    VALUES(?,?,'meeting',?,?,?,?, 'mock',?,?)`).run(id,day,status,title,title+' részletei',JSON.stringify(payload),at,at);
  return id;
}

test('Palor’s journal filters before the limit, including on the picture route and in the downloaded story',async t=>{
  const w=await livingWorld(t);
  const shared=event(w,'Találkoztunk',{character_ids:[w.palor.id,w.a.id]},'accepted');
  const direct=event(w,'Beszélgetés',{with_palor:true,character_ids:[w.b.id],private:true});
  for(let i=0;i<82;i++)event(w,'REJTETT'+i,{character_ids:[w.c.id]});
  const secret=event(w,'REJTETT-MAGÁN',{private_life:{},character_ids:[w.c.id,w.outsider.id]});
  const pending=event(w,'REJTETT-JAVASLAT',{with_palor:true,character_ids:[w.a.id]},'proposed');
  const rejected=event(w,'ELVETETT',{with_palor:true,character_ids:[w.a.id]},'refused');
  const j=await w.call('/api/play/journal');
  assert.equal(j.view,'palor');
  assert.deepEqual(j.events.map(e=>e.id),[direct,shared]);
  assert.ok(j.events.every(e=>e.source==='experience'&&e.with_palor));
  assert.doesNotMatch(JSON.stringify(j),/REJTETT|ELVETETT|Teszt Dénes/);
  const personal=await w.call('/api/play/export?view=unknown');
  assert.match(personal.markdown,/Találkoztunk/);
  assert.doesNotMatch(personal.markdown,/REJTETT|ELVETETT/);
  const owner=await w.call('/api/play/journal?view=creator');
  assert.equal(owner.view,'creator');
  assert.ok(owner.events.some(e=>e.id===secret)&&owner.events.some(e=>e.id===pending));
  assert.ok(!owner.events.some(e=>e.id===rejected));
  const story=await w.call('/api/play/export?view=creator');
  assert.match(story.markdown,/REJTETT-MAGÁN/);
  assert.doesNotMatch(story.markdown,/ELVETETT|REJTETT-JAVASLAT/);
  assert.notEqual(story.filename,personal.filename);
  const request=id=>fetch('http://127.0.0.1:'+w.app.server.address().port+'/api/play/journal/'+id+'/media',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({verdict:1})});
  for(const id of [secret,pending,rejected])assert.equal((await request(id)).status,404);
  assert.equal((await request(shared)).status,200);
  assert.deepEqual(await w.call('/api/play/journal/'+secret+'/media?view=creator',{}),{media:null});
});

test('what Palor heard and believes is attributed without private event details, media, or anyone else’s opinion',async t=>{
  const w=await livingWorld(t),db=w.app.db;
  const privateId=event(w,'REJTETT',{character_ids:[w.b.id,w.outsider.id],private:true});
  const meeting=event(w,'Találkozás',{with_palor:true,character_ids:[w.a.id]});
  const knowledge=(id,person)=>db.prepare('INSERT INTO world_knowledge VALUES(?,?,?,?,?,?,NULL)').run(id,person,w.a.id,meeting,day,at);
  knowledge(privateId,w.palor.id);
  knowledge(event(w,'REJTETT-MÁS',{character_ids:[w.b.id]}),w.c.id);
  const memory=randomUUID();
  db.prepare(`INSERT INTO character_memories VALUES(?,?,1,'memory',?,?,'participants','approved','accurate','',?,?)`)
    .run(memory,w.palor.id,'Késve érkezett.',privateId,at,at);
  const belief=(person,text,refs)=>db.prepare('INSERT INTO world_beliefs VALUES(?,?,?,?,?,?,?,?,?,NULL)')
    .run(randomUUID(),person,w.b.id,w.b.name,text,JSON.stringify(refs),day,'mock',at);
  belief(w.a.id,'REJTETT-VÉLEMÉNY',[meeting]);
  belief(w.palor.id,'Valószínűleg eltévedt.',[memory]);
  const message=(text,read)=>db.prepare('INSERT INTO world_messages VALUES(?,?,?,?,NULL,?,?,NULL)').run(randomUUID(),w.a.id,text,day,read,at);
  message('Késtem pár percet.',at);
  message('REJTETT-OLVASATLAN',null);
  const j=await w.call('/api/play/journal');
  const heard=j.events.find(e=>e.source==='heard');
  assert.deepEqual(heard.characters,[w.a.name]);
  assert.equal(heard.summary,'Késve érkezett.');
  assert.ok(!heard.media);
  assert.ok(j.events.find(e=>e.source==='belief').summary.includes('eltévedt'));
  assert.equal(j.events.find(e=>e.source==='message').summary,'Késtem pár percet.');
  const md=(await w.call('/api/play/export')).markdown;
  assert.match(md,/Hallomás/);assert.match(md,/Feltételezés/);
  assert.doesNotMatch(JSON.stringify(j)+md,new RegExp('REJTETT|Teszt Dénes|'+privateId));
  db.prepare("UPDATE character_memories SET visibility='creator' WHERE id=?").run(memory);
  assert.doesNotMatch(JSON.stringify(await w.call('/api/play/journal')),/Késve érkezett|eltévedt|REJTETT/);
  db.prepare('UPDATE world_events SET rewound_at=? WHERE id=?').run(at,meeting);
  assert.ok(!(await w.call('/api/play/journal')).events.some(e=>e.source==='heard'));
});

test('explicit hearsay in actual dialogue is quoted with speaker, and a silent turn stays an observation',async t=>{
  const w=await livingWorld(t);
  w.control.reply.reply='Úgy hallottam, már úton van.';
  const c=await w.call('/api/play/talk',{character_id:w.a.id,opener:true,initiative:'observe'});
  await w.end(c);
  const j=await w.call('/api/play/journal');
  const observed=j.events.find(e=>e.id===w.event(c).id);
  assert.equal(observed.source,'observed');
  assert.equal(j.events.find(e=>e.source==='heard').summary,w.control.reply.reply);
  assert.deepEqual(j.events.find(e=>e.source==='heard').characters,[w.a.name]);
});
