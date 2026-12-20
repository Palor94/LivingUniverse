import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {livingWorld} from './helpers/living-world.mjs';

async function inviteFixture(t){
  const w=await livingWorld(t);
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const request={character_id:w.a.id,node_id:'n-cafe',slot_index:2};
  const invite=()=>w.call('/api/play/invite',request);
  assert.equal((await invite()).status,'accepted');
  // Owner 2026-12-10: nobody is busy for Palor, so his invitation no longer makes a counteroffer.
  // The answer flow of a pending counteroffer still matters; the fixture records one directly.
  const at=w.app.db.prepare('SELECT created_at FROM play_appointments').get().created_at,offer={id:randomUUID(),day:'2026-11-13',slot:'reggel'};
  w.app.db.prepare('INSERT INTO play_appointments VALUES(?,?,?,?,?,?,?)').run(offer.id,w.a.id,w.cafe.id,offer.day,offer.slot,'invited',at);
  w.app.db.prepare('INSERT INTO play_appointment_sources VALUES(?,?,?)').run(offer.id,'counteroffer',at);
  return {w,invite,offer};
}

test('asked again for the same time he is never busy: one date; a pending offer is answered once, no model call',async t=>{
  const {w,invite,offer}=await inviteFixture(t);
  const requests=w.requests.length,first=w.app.db.prepare("SELECT id FROM play_appointments WHERE status='accepted'").get().id;
  const again=await invite();
  assert.deepEqual([again.status,again.id],['accepted',first]);
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM play_dates').get().n,1);
  const detail=await w.call('/api/play/relationship/'+w.a.id);
  assert.equal(detail.appointments.find(a=>a.id===offer.id).can_answer,true);
  const answer=route=>w.call('/api/play/invitations/'+offer.id,{accept:route});
  assert.equal((await answer(true)).status,'accepted');
  await assert.rejects(answer(true),/already answered/);
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM play_dates').get().n,2);
  assert.equal(w.requests.length,requests);
});

test('a pending time is available to the invited character when Palor brings it up',async t=>{
  const {w,offer}=await inviteFixture(t);
  await w.start('phone','A találkozó időpontja még csak javaslat.');
  assert.match(w.requests.at(-1).user,/FÜGGŐ MEGHÍVÁS: .* Még egyeztetitek/);
  await w.start('phone','Melyik találkozóról tudsz?',w.b.id);
  assert.doesNotMatch(w.requests.at(-1).user,/FÜGGŐ MEGHÍVÁS/);
  assert.equal(w.app.db.prepare('SELECT status FROM play_appointments WHERE id=?').get(offer.id).status,'invited');
});

test('a later conflict invalidates accepting the offer but it may still be declined',async t=>{
  const {w,offer}=await inviteFixture(t);
  w.app.db.prepare('INSERT INTO play_appointments VALUES(?,?,?,?,?,?,?)').run(randomUUID(),w.a.id,w.cafe.id,offer.day,'reggel','accepted',new Date().toISOString());
  const answer=accept=>w.call('/api/play/invitations/'+offer.id,{accept});
  await assert.rejects(answer(true),/időpont közben foglalttá vált/);
  assert.equal((await answer(false)).status,'declined_by_palor');
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM play_dates').get().n,1);
});

test('accepted invitation survives intervening conversations',async t=>{
  const {w,offer}=await inviteFixture(t);
  w.setNow('2026-11-12T11:00:00');
  await w.end(await w.start('phone','Szia.'));
  w.setNow('2026-11-12T12:00:00');
  await w.call('/api/play/invitations/'+offer.id,{accept:true});
  const status=()=>w.app.db.prepare('SELECT status FROM play_appointments WHERE id=?').get(offer.id).status;
  assert.equal(status(),'accepted');
});

test('presence during a date without a recorded conversation cannot be presented as a no-show',async t=>{
  const {w}=await inviteFixture(t);
  w.setNow('2026-11-12T19:00:00');
  const place=await w.call('/api/play/place/n-cafe');
  assert.ok(place.people.some(p=>p.id===w.a.id));
  w.setNow('2026-11-13T10:00:00');
  await w.start('phone','Mi újság?');
  const prompt=w.requests.at(-1).user;
  assert.match(prompt,/KORÁBBI RANDEVÚ.*Nincs igazolt közös beszélgetés/);
  assert.doesNotMatch(prompt,/ELMARADT RANDEVÚ: Palor nem jött el/);
});

test('an in-person group conversation counts as a recorded meeting for its booked participants',async t=>{
  const {w}=await inviteFixture(t);
  w.setNow('2026-11-12T19:00:00');
  const visit=await w.start('group','Szia, látom, mind itt vagytok.');
  const date=w.app.db.prepare('SELECT conversation_id,met_at FROM play_dates').get();
  assert.equal(date.conversation_id,visit.id);
  assert.ok(date.met_at);
});

test('place observations exclude private third-party events and include public ones',async t=>{
  const w=await livingWorld(t);
  const insert=w.app.db.prepare(`INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at)
    VALUES(?,?,'everyday','applied',?,?,?,'mock',?)`);
  const add=(title,privacy)=>insert.run(randomUUID(),'2026-11-12',title,title,JSON.stringify({slot:'reggel',character_ids:[w.a.id],location_id:w.cafe.id,...privacy}),'2026-11-12T10:00:00.000Z');
  add('NYILVANOS',{});
  add('MASOK-TITKA',{private:true});
  add('PALOR-SAJAT',{private:true,with_palor:true});
  const place=await w.call('/api/play/place/n-cafe');
  assert.deepEqual(place.today.map(x=>x.title),['NYILVANOS','PALOR-SAJAT']);
  assert.doesNotMatch(JSON.stringify(place),/MASOK-TITKA/);
});

test('world agents see acquaintances and the game master still sees strangers',async t=>{
  const w=await livingWorld(t);
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.b.id,level:2});
  w.control.worldEvents=[{kind:'meeting',title:'Új ismerős',summary:'Aladár és Csaba bemutatkozott egymásnak.',
    character_ids:[w.a.id,w.c.id],location_id:w.cafe.id,new_acquaintances:[[w.a.id,w.c.id]]}];
  w.app.worldEngine.writeSettings({...w.app.worldEngine.settings(),enabled:true,tempo:'lively'});
  const result=await w.app.worldEngine.runWorld();
  assert.equal(result.stopped,null);
  const a=w.requests.find(x=>x.system.includes('Te most Teszt Aladár vagy'));
  assert.ok(a);
  const known=a.user.split('ISMERT SZEREPLŐK:\n')[1].split('\n\n')[0];
  assert.ok(known.includes(w.b.id));
  assert.ok(!known.includes(w.c.id));
  const gm=w.requests.find(x=>x.system.includes('Te vagy a játékmester'));
  assert.ok(gm.user.includes(w.c.id));
  assert.ok(w.app.db.prepare("SELECT id FROM world_events WHERE title='Új ismerős' AND status='applied'").get());
});
