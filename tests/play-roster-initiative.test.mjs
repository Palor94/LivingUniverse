import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrivalWorld} from './helpers/arrival-initiative.mjs';
import {invitationStyle,personalFree,personalInterest} from '../app/play/featured-invitations.mjs';
import {leisurePlace} from '../app/play/featured-places.mjs';
import {pairIntention} from '../app/play/pair-memory.mjs';
import {addDays} from '../app/world-common.mjs';
import {DatabaseSync} from 'node:sqlite';
import {installInitiatives} from '../app/play/initiative-events.mjs';
import {deriveWish} from '../app/play/intentions.mjs';
import {featuredIds} from '../app/public/play-featured-cast.js';

const profile=(voice='')=>({values:{age:{value:38},play_voice:{value:voice},secrets:{value:'NONPUBLIC'}}});
test('a scene left open elsewhere does not silence unrelated men or close the old conversation',async t=>{
  const w=await arrivalWorld(t,{adults:true,wish:'pleasure'}),db=w.app.db;
  const other=await w.call('/api/locations',{name:'Másik hely',kind:'tag'});
  const open=(id,person,place,channel='in_person')=>db.prepare("INSERT INTO play_conversations(id,character_id,location_id,channel,world_day,slot,status,created_at,mode) VALUES(?,?,?,?,?,?,'open',?,'normal')")
    .run(id,person,place,channel,w.day,'delutan',w.day+'T10:00:00Z');
  await w.wait();
  open('away',w.b.id,other.id);
  const offer=(await w.place()).initiative;
  assert.equal(offer?.kind,'intimacy');
  open('here',w.a.id,w.cafe.id);
  assert.ok(!(await w.place()).initiative);
  const args={action:'accept',expectedRevision:offer.revision};
  await assert.rejects(w.call('/api/play/initiatives/'+offer.id+'/respond',args),/megváltozott/);
  db.prepare("DELETE FROM play_conversations WHERE id='here'").run();
  open('call',w.c.id,null,'phone');
  assert.ok(!(await w.place()).initiative);
  db.prepare("DELETE FROM play_conversations WHERE id='call'").run();
  const r=await w.call('/api/play/initiatives/'+offer.id+'/respond',args);
  assert.equal(r.state,'accepted');
  assert.equal(db.prepare("SELECT status FROM play_conversations WHERE id='away'").get().status,'open');
  assert.equal(w.requests.length,0);
});
test('all 126 synthetic men plus a newcomer can initiate, including a guest visit at a public venue',t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`CREATE TABLE application_settings(key TEXT PRIMARY KEY,value TEXT);
    CREATE TABLE play_conversations(id,character_id,channel,status,mode,world_day,summary_json,rewound_at);
    CREATE TABLE active_play_lines(id,conversation_id,speaker,text);
    CREATE TABLE play_line_speaker(line_id);
    CREATE TABLE play_guests(conversation_id);`);
  const one=(s,...p)=>db.prepare(s).get(...p),all=(s,...p)=>db.prepare(s).all(...p),run=(s,...p)=>db.prepare(s).run(...p);
  const ctx={location:'room',occupants:1,pid:'p',rate:'normal',people:new Map(),slot:'este',index:2};
  const model=installInitiatives({db,one,all,run,transaction:f=>f(),context:()=>ctx,w:{profile:()=>profile(),canInvite:()=>false,palor:()=>({id:'p'})},again:()=>null});
  const men=[...featuredIds,...Array.from({length:110},(_,i)=>'other-'+i),'newcomer'];
  const openings=new Set(),followups=new Set();
  for(const id of men){
    const guest=id==='newcomer';
    const actor={id,name:'Szereplő',profile:profile(),privateLeisure:!guest,publicLeisure:guest,
      reason:{kind:guest?'occasional_visit':'schedule',timed:true,privacy:guest?'public':'private',location_id:'room',activity:'Szabadidő.'}};
    ctx.people=new Map([[id,actor]]);
    let seen=null;
    for(let i=0;i<365&&!seen;i++){
      ctx.day=addDays('2026-02-01',i);ctx.iso=ctx.day+'T18:00:00Z';
      if(deriveWish({...actor,day:ctx.day,slot:ctx.slot})!=='pleasure')continue;
      model.resolve('travel');
      const event=model.visible({location_id:'room'});
      if(event?.kind==='intimacy')seen=event;
    }
    assert.equal(seen?.actor_id,id);
    openings.add(seen.text);
    model.respond(seen.id,{action:'accept',expectedRevision:seen.revision});
    const reply=model.visible({location_id:'room'});
    followups.add(reply.text);
    assert.ok(model.forTalk(id,'room',[id]).hint.includes(reply.text));
    assert.equal(model.forTalk(id,'room',[id,'other']),null);
    assert.doesNotMatch(JSON.stringify(reply),/NONPUBLIC|wishLine|evidence/);
  }
  assert.ok(openings.size>=25);
  assert.ok(followups.size>=25);
});

for(const group of [false,true])test('a witnessed wave begins a scene without revealing its cause, group='+group,async t=>{
  const w=await arrivalWorld(t,{wish:'pleasure',otherWish:'finish',adults:true});
  await w.call('/api/world-engine/places',{character_id:w.b.id,location_id:w.cafe.id,role:'home'});
  const q='Vonzódom hozzád.';
  w.app.db.prepare('INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run('past',addDays(w.day,-1),'meeting','applied','Beszélgetés',w.a.name+': '+w.b.name+', '+q,JSON.stringify({character_ids:[w.a.id,w.b.id],interactions:[{actor_id:w.a.id,recipient_id:w.b.id,kind:'attraction',quote:q}]}),'mock',addDays(w.day,-1));
  w.app.worldEngine.internals.experiences.recordWorldEvent('past',{},w.palor.id);
  await w.wait();
  const wave=(await w.place()).initiative;
  assert.equal(wave?.target_id,w.b.id);
  if(group)await w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id]});
  else await w.call('/api/play/talk',{opener:true,channel:'in_person',character_id:w.a.id});
  assert.ok(w.requests.at(-1).user.includes(wave.text));
  assert.ok(!w.requests.at(-1).user.includes(q),w.requests.at(-1).user.split('\n').filter(line=>line.includes(q)).join('\n'));
});
test('new and minimally described men have repeatable but different initiative plans without a curated id',()=>{
  const styles=new Set(),requests=new Set();
  for(let n=0;n<150;n++){
    const actor={id:'synthetic-'+n,profile:profile(),privateLeisure:true};
    const style=invitationStyle(actor.id,actor.profile);
    assert.ok(style);
    assert.deepEqual(invitationStyle(actor.id,actor.profile),style);
    assert.doesNotMatch(JSON.stringify(style),/NONPUBLIC/);
    styles.add(style.ordinary);requests.add(style.step);
    const run=i=>personalInterest({actor,context:{rate:'normal',occupants:1},baseWish:'pleasure',seed:n+'-'+i});
    assert.ok(Array.from({length:20},(_,i)=>run(i)).some(Boolean));
  }
  assert.ok(styles.size>=10);assert.ok(requests.size>=5);
  assert.notEqual(invitationStyle('same',profile('Csipkelődő')).step,invitationStyle('same',profile('Gyengéd')).step);
});

test('timed leisure can use a verified home or public room without granting a featured project',()=>{
  const r={kind:'schedule',location_id:'x',timed:true,privacy:'private',activity:'Zenét hallgat.'};
  const at=(change,where)=>leisurePlace('new','x',{...r,...change},{kind:'hobby'},where);
  assert.equal(at({},'home'),'home');
  assert.equal(at({},undefined),null);
  assert.equal(at({privacy:'public'},'out'),'out');
  assert.equal(at({},'out'),null);
  for(const change of [{fixed:true},{privacy:'secret'},{work:true},{short_visit:true},{cycle:true},{hygiene:true},{activity:'Tanul.'},{location_id:'y'}])
    assert.equal(at(change,'home'),null);
  const a={id:'new',privateLeisure:true,reason:r};
  assert.ok(personalFree(a,{location:'x',occupants:1}));
  assert.equal(personalFree(a,{location:'x',occupants:2}),false);
});

test('a first-person request for a slow pace survives normal Hungarian word order changes',()=>{
  const wish=text=>pairIntention(()=>[{text,speaker:'character',kind:'wish',id:'s'}],'a','2026-01-01','2026-01-02');
  for(const line of ['Lassan szeretnék veled szeretkezni.','Veled szeretnék lefeküdni, de lassan.','Szeretnék veled szeretkezni, de lassan.'])
    assert.deepEqual(wish(line),{line:'s',wish:'desire',step:'slow'});
  for(const line of ['Ő mondta, hogy lassan szeretne veled szeretkezni.', 'Nem szeretnék veled szeretkezni.', 'Lassan szeretnék veled szeretkezni?'])assert.equal(wish(line),null);
});

test('a new man remembers a clear, freely typed response across visits and gives the actual proposal to the conversation',async t=>{
  const w=await arrivalWorld(t,{adults:true,wish:'pleasure',tomorrow:'again'});
  await w.wait();
  const first=(await w.place()).initiative;
  assert.equal(first?.kind,'intimacy');
  const chat=await w.start('in_person','Igen, én is kívánlak!');
  assert.match(w.requests.at(-1).user,/Palor is vágyat jelzett/);
  assert.doesNotMatch(w.requests.at(-1).user,/Palor nem válaszolt a javaslatra/);
  const row=w.app.db.prepare('select state,source_line_id from play_initiatives where id=?').get(first.id);
  assert.equal(row.state,'accepted');
  assert.ok(row.source_line_id);
  await w.end(chat);
  w.setNow(addDays(w.day,1)+'T14:00:00');
  w.app.db.prepare("DELETE FROM application_settings WHERE key IN ('world:clock','world:private-life-clock')").run();
  await w.wait();
  const returning=(await w.place()).initiative;
  assert.equal(returning?.kind,'intimacy');
  assert.notEqual(returning.text,first.text);
  await w.call('/api/play/initiatives/'+returning.id+'/respond',{action:'accept',expectedRevision:returning.revision});
  const follow=(await w.place()).initiative;
  await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  assert.ok(w.requests.at(-1).user.includes(follow.text));
});
