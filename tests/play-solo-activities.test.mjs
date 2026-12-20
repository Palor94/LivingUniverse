import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { livingWorld } from './helpers/living-world.mjs';
import { soloActivitiesAt } from '../app/play/solo-activities.mjs';
import { sceneSpriteOutfit, sceneOutfitSprite } from '../app/public/play-scene.js';

const SOLO = '/api/play/solo-activity';
const VISITS = '/api/play/occasional-visits';

test('naturist outfits follow the beach subtree, the available verified artwork and the conversation',async t=>{
  const w=await setup(t,{playRandom:()=>0.99}),db=w.app.db;
  const file=path.join(w.dataDir,'location-canvas.json');
  const canvas=JSON.parse(await fs.readFile(file,'utf8')),nodes=canvas.revisions[0].state.nodes;
  nodes.find(n=>n.id==='n-library').parent_id='n-park';
  nodes.find(n=>n.id==='n-gym').parent_id='n-library';
  await fs.writeFile(file,JSON.stringify(canvas));
  const setting=db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)');
  setting.run('play:outdoor-venue:'+w.park.id,JSON.stringify({style:'shore',dress_code:'naturist_beach'}));
  setting.run('play:outdoor-venue:'+w.library.id,JSON.stringify({style:'reeds'}));
  const sprite=db.prepare("INSERT INTO character_sprites(id,character_id,expression,relative_path,sha256,size,updated_at,outfit) VALUES(?,?,'alap',?,?,1,'today',?)");
  const trunks=randomUUID(),nude=randomUUID();
  sprite.run(trunks,w.a.id,'fixture/a','hash-a','shirtless');
  sprite.run(nude,w.b.id,'fixture/b','hash-b','intimate');
  setting.run('play:verified-swimwear',JSON.stringify({[trunks]:'hash-a'}));
  await w.call('/api/play/settings',{adult:true});
  for(const person of [w.a,w.b])await w.call('/api/play/schedules/'+person.id,{grid:{'4|delutan':{location_id:w.gym.id}}});
  w.setNow('2026-11-12T15:00:00');
  const room=await w.travel('gym');
  for(const key of ['park','library','gym'])assert.equal((await w.call('/api/play/place/n-'+key)).node.dress_code,'naturist_beach');
  assert.equal((await w.call('/api/play/place/n-cafe')).node.dress_code,undefined);
  const a=room.people.find(p=>p.id===w.a.id),b=room.people.find(p=>p.id===w.b.id);
  assert.equal(a.beach_outfit,'intimate');assert.equal(b.beach_outfit,'intimate');
  const chat=await w.start('in_person');
  assert.equal(sceneOutfitSprite(a,'swimwear')?.id,trunks);
  for(const [p,id] of [[a,undefined],[b,nude]]){
    const outfit=sceneSpriteOutfit(p===a?chat:null,p.id,{beachOutfit:p.beach_outfit});
    assert.equal(sceneOutfitSprite(p,outfit)?.id,id);
  }
  assert.equal(chat.clothing.people.find(p=>p.id===a.id).coverage.whole_body,'bare');
  assert.match(w.requests.at(-1).system,/minden alhelyszínén/);
  // Resuming an existing scene must replace inferred beach briefs even when its broad beat lags.
  const setLabel=db.prepare("UPDATE play_conversations SET memo_json=json_set(memo_json,'$.scene_label',?) WHERE id=?");
  db.prepare("UPDATE play_line_meta SET beat='kiss' WHERE line_id=?").run(chat.lines.at(-1).id);
  setLabel.run('Keményen baszás kutyapózban',chat.id);
  const resumed=await w.call('/api/play/conversations/'+chat.id);
  assert.equal(resumed.clothing.people.find(p=>p.id===a.id).coverage.whole_body,'bare');
  assert.equal(sceneSpriteOutfit(resumed,a.id,{beachOutfit:a.beach_outfit}),'nude');
  setLabel.run('Beszélgetés a szex előtt',chat.id);
  const ordinary=await w.call('/api/play/conversations/'+chat.id);
  assert.equal(sceneSpriteOutfit(ordinary,a.id,{beachOutfit:a.beach_outfit}),'intimate');
  setLabel.run('Erőteljes kutyapóz a nádasban',chat.id);
  for(const beat of ['talk','kiss','flirt']){
    Object.assign(w.control.reply,{beat,scene_label:'Egymásra néznek'});
    await w.turn(chat,'Igen.');
    const reload=await w.call('/api/play/conversations/'+chat.id);
    assert.equal(reload.lines.at(-1).sex_active,true);
    assert.equal(sceneSpriteOutfit(reload,a.id,{beachOutfit:a.beach_outfit}),'nude');
  }
  const stopped=await w.turn(chat,'Álljunk meg.');
  assert.equal(stopped.lines.at(-1).sex_active,false);
  const undone=await w.call('/api/play/conversations/'+chat.id+'/turn',{action:'undo',expected_reply_id:stopped.last_turn.reply_id,request_key:'undo-stop-continuity'});
  assert.equal(undone.lines.at(-1).sex_active,true);
  assert.equal(sceneSpriteOutfit(undone,a.id,{beachOutfit:a.beach_outfit}),'nude');
  await w.turn(chat,'*Rendszer! Miben van a társam?*');
  assert.match(w.requests.at(-1).user,/JELENLEGI RUHÁZAT/);
  const group=await w.call('/api/play/group-talk',{opener:true,character_ids:[a.id,b.id]});
  assert.equal(group.clothing.people.find(p=>p.id===b.id).coverage.whole_body,'bare');
  db.prepare("UPDATE character_sprites SET sha256='replacement' WHERE id=?").run(trunks);
  const replacement=(await w.call('/api/play/place/n-gym')).people.find(p=>p.id===a.id);
  assert.equal(sceneOutfitSprite(replacement,'swimwear'),null);
  await w.start('phone');
  assert.doesNotMatch(w.requests.at(-1).system,/minden alhelyszínén/);
});

test('a street conversation resumed inside the reeds uses the trails and the local motive alongside the scheduled activity',async t=>{
  const w=await setup(t,{playRandom:()=>0.99});
  const file=path.join(w.dataDir,'location-canvas.json');
  const canvas=JSON.parse(await fs.readFile(file,'utf8'));
  const nook=canvas.revisions[0].state.nodes.find(n=>n.id==='n-library');
  nook.parent_id='n-park';
  nook.name='Rejtett zug';
  await fs.writeFile(file,JSON.stringify(canvas));
  w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('play:outdoor-venue:'+w.park.id,JSON.stringify({style:'reeds'}));
  await w.travel('cafe');
  const previous='Csak napozni jöttem. Veled nem szeretnék.';
  w.control.reply.reply=previous;
  const chat=await w.start('in_person');
  const oldScene='Mindketten a járdán állnak.';
  w.app.db.prepare('UPDATE play_conversations SET location_id=NULL,memo_json=? WHERE id=?').run(JSON.stringify({scene:oldScene,scene_label:'A járdán'}),chat.id);
  const activity='A törölközőjén napozik.';
  for(const person of [w.a,w.b])await w.call('/api/play/schedules/'+person.id,{grid:{'4|delutan':{location_id:w.library.id,activity}}});
  w.setNow('2026-11-12T15:00:00');
  const room=await w.travel('library');
  assert.ok(room.people.some(p=>p.id===w.a.id));
  assert.match(room.node.visitor_intent,/szexelni szeretne/);
  assert.match(room.node.terrain,/kitaposott földösvények/);
  assert.equal(room.node.meeting_outfit,undefined);
  assert.equal((await w.call('/api/play/place/n-cafe')).node.visitor_intent,undefined);
  const resumed=await w.call('/api/play/conversations/'+chat.id);
  assert.equal(resumed.location_id,w.library.id);
  assert.equal(resumed.scene_label,null);
  assert.equal(resumed.lines.at(-1).text,previous);
  const readLocation=()=>w.app.db.prepare('SELECT location_id FROM play_conversations WHERE id=?').get(chat.id).location_id;
  assert.equal(readLocation(),null);
  w.control.reply.reply='Van, aki tetszik nekem itt.';
  const checkGrounding=req=>{
    assert.ok(req.system.includes(room.node.visitor_intent));
    assert.ok(req.system.includes(room.node.terrain));
    assert.match(req.system,/Járda vagy burkolt út nincs/);
    assert.match(req.system,/kimondott nemet/);
  };
  await w.turn(chat,'Miért jöttél ide?');
  const req=w.requests.at(-1);
  checkGrounding(req);
  assert.ok(req.user.includes(previous));
  assert.ok(req.user.includes(activity));
  assert.match(req.user,/A JELENET MOST[^\n]*Rejtett zug/);
  assert.ok(!req.user.includes(oldScene));
  assert.equal(readLocation(),w.library.id);
  await w.turn(chat,'*Rendszer! Hol vagyunk?*');
  checkGrounding(w.requests.at(-1));
  await w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id]});
  checkGrounding(w.requests.at(-1));
  await w.start('phone');
  assert.ok(!w.requests.at(-1).system.includes(room.node.visitor_intent));
  assert.ok(!w.requests.at(-1).user.includes(room.node.visitor_intent));
});

test('shore choices survive a return to the reeds with the same witness and keep player notes private',async t=>{
  const w=await setup(t,{playRandom:()=>0.99});
  const assign=w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)');
  assign.run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:'shore'}));
  assign.run('play:outdoor-venue:'+w.park.id,JSON.stringify({style:'reeds'}));
  await w.travel('cafe');
  assert.equal((await w.call('/api/play/place/n-cafe')).node.visitor_intent,undefined);
  const greet=cid=>w.call('/api/play/talk',{character_id:cid,channel:'in_person',opener:true});
  let chat=await greet(w.a.id);
  chat=await w.turn(chat,chat.choices[0]);
  const invitation=chat.choices.find(text=>text.includes('kettesben'));
  assert.ok(invitation);
  w.setNow('2026-11-12T10:12:00');
  chat=await w.turn(chat,invitation);
  const closed=await w.end(chat);
  assert.deepEqual(closed.venue_trial,{note:''});
  const note='TESZT-JÁTÉKOSI-VÉLEMÉNY';
  assert.deepEqual(await w.call('/api/play/conversations/'+chat.id+'/trial-note',{note}),{note});
  w.setNow('2026-11-13T15:00:00');
  const {state:{clock}}=await w.travel('park');
  for(const cid of [w.a.id,w.b.id]){
    await w.call(VISITS,{character_id:cid,location_id:w.park.id,starts_at:localTime(clock.day,minuteOf(clock)),ends_at:localTime(clock.day,minuteOf(clock)+90),reason:'Találkozó a parton.'});
  }
  const here=await w.call('/api/play/place/n-park');
  const intent=here.node.visitor_intent;
  assert.match(intent,/Aki a Nádasba jön, szexelni szeretne/);
  assert.match(here.solo_activities.find(activity=>activity.id==='ismerkedes').label,/Szexpartnert keresek/);
  assert.ok(here.people.some(p=>p.id===w.b.id));
  assert.equal((await w.call('/api/play')).node_id,'n-park');
  const bystander=await greet(w.b.id);
  assert.ok(!bystander.choices[0].startsWith('Múltkor'));
  assert.ok(w.requests.at(-1).user.includes(intent));
  const currentRequests=w.requests.length;
  const partner=await greet(w.a.id);
  assert.match(partner.choices[0],/Múltkor kettesben/);
  assert.ok(w.requests.slice(currentRequests).some(r=>r.user.includes('KORÁBBI HELYSZÍNI TALÁLKOZÁS')&&r.user.includes(invitation)));
  const groupRequests=w.requests.length;
  const company=await w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id]});
  assert.match(company.choices[0],/szexpartnert keresek/i);
  assert.ok(w.requests.slice(groupRequests).some(r=>r.user.includes(intent)));
  assert.ok(!company.choices[0].includes('Múltkor kettesben'));
  assert.ok(w.requests.slice(groupRequests).every(r=>!r.user.includes('KORÁBBI HELYSZÍNI TALÁLKOZÁS')));
  assert.ok(w.requests.every(r=>!r.user.includes(note)));
  const state=()=>w.app.db.prepare('SELECT v.rewound_at FROM play_venue_lines v JOIN play_lines l ON l.id=v.line_id WHERE l.text=?').get(invitation);
  assert.equal(state().rewound_at,null);
});

test('the hideout wager switches roles, remembers a typed stake and lets Palor pass',async t=>{
  const w=await setup(t);
  w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:'hideout'}));
  await w.travel('cafe');
  const greet=()=>w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  let chat=await greet();
  chat=await w.turn(chat,chat.choices[0]);
  assert.match(chat.choices[1],/másodikat/);
  assert.match(chat.choices[2],/indulok/);
  chat=await w.turn(chat,chat.choices[1]);
  chat=await w.turn(chat,chat.choices[0]);
  assert.match(chat.choices[0],/Eltaláltad/);
  chat=await w.turn(chat,chat.choices[1]);
  const stake='A vesztes válasszon nekünk zenét.';
  chat=await w.turn(chat,stake);
  await w.end(chat);
  await greet();
  assert.ok(w.requests.at(-1).user.includes('A jelenlévők hallották Palortól: '+JSON.stringify(stake)));
});

test('solo offers span at least fifteen choices and label hospital work by workplace', () => {
  const node = name => ({ name, short_name: name, kind: 'place', location_id: name });
  const offers = (...names) => soloActivitiesAt(names.map(node), 'delutan', []);
  const options = ['Park', 'Edzőterem', 'Kávézó', 'Könyvtár', 'Strand', 'Szauna', 'Erdő', 'Bolt', 'Mozi'];
  assert.ok(new Set(options.flatMap(name => offers(name).map(a => a.id))).size >= 15);
  for (const [city, label] of [
    ['Székesfehérvár', 'Főállás · Műszak'], ['Budapest', 'Másodállás · Műszak'], ['Pécs', 'Kórházi műszak'],
  ]) {
    const foyer = offers('Előtér', 'Kórház', city);
    assert.equal(foyer.find(a => a.id === 'munka')?.label, label);
    assert.ok(foyer.some(a => a.id === 'kave'));
    assert.ok(!offers('Mosdó', 'Kórház', city).some(a => a.id === 'munka'));
  }
  assert.ok(!offers('Edzőterem', 'Budapest').some(a => a.id === 'kave'));
});
const minuteOf = ({ time }) => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};
const localTime = (day, minutes) => `${day}T${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

async function setup(t, options) {
  const w = await livingWorld(t, options);
  const place = name => w.call('/api/locations', { name, kind: 'tag' });
  const [park, gym, workshop, library, home] = await Promise.all([
    place('Teszt Park'), place('Teszt edzőterem'), place('Teszt műhely'), place('Teszt könyvtár'), place('Palor lakása'),
  ]);
  const node = (id, location, order) => ({
    id: `n-${id}`, name: location.name, source_id: location.id, parent_id: 'n-town',
    kind: 'place', placed: true, archived: false, order,
  });
  const nodes = [
    { id: 'n-town', name: 'Tesztváros', parent_id: null, kind: 'place', placed: true, archived: false, order: 0 },
    node('cafe', w.cafe, 1), node('park', park, 2), node('gym', gym, 3),
    node('workshop', workshop, 4), node('library', library, 5), node('home', home, 6),
  ];
  await fs.writeFile(path.join(w.dataDir, 'location-canvas.json'), JSON.stringify({
    schema: 1, head: 'r2', approved_head: 'r2',
    revisions: [{ id: 'r2', parent_id: null, kind: 'approved', state: { schema: 1, types: [], nodes } }],
  }));
  const travel = nodeId => w.call('/api/play/travel', { node_id: `n-${nodeId}` });
  const post = async (route, body) => {
    const response = await fetch(`http://127.0.0.1:${w.app.server.address().port}${route}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  };
  return { ...w, park, gym, workshop, library, home, travel, post };
}

test('Palor starts each solo activity from a fitting place and pays only its game time', async t => {
  const w = await setup(t, { playRandom: () => 0.99 });
  const atPark = await w.travel('park');
  assert.ok(atPark.solo_activities.some(activity => activity.id === 'futas' && activity.minutes === 40));
  assert.ok(!atPark.solo_activities.some(activity => activity.id === 'edzes' || activity.id === 'munka'));
  const start = minuteOf(atPark.state.clock);
  const requests = w.requests.length;
  const stale = await w.post(SOLO, { activity_id: 'edzes', location_id: w.gym.id });
  assert.equal(stale.status, 409);
  const unavailable = await w.post(SOLO, { activity_id: 'edzes', location_id: w.park.id });
  assert.equal(unavailable.status, 409);
  assert.equal(minuteOf((await w.call('/api/play')).clock), start);

  const run = { activity_id: 'futas', location_id: w.park.id, request_id: randomUUID() };
  const finish = await w.call(SOLO, run);
  assert.equal(finish.activity.id, 'futas');
  assert.equal(finish.activity.minutes, 40);
  assert.equal(finish.activity.completed_minutes, 40);
  assert.equal(finish.encounter, null);
  assert.equal(finish.place.node.id, 'n-park');
  assert.equal(finish.state.node_id, 'n-park');
  assert.equal(minuteOf(finish.clock), start + 40);
  const replay = await w.post(SOLO, run);
  assert.ok([200, 409].includes(replay.status));
  assert.equal(minuteOf((await w.call('/api/play')).clock), start + 40);

  const atGym = await w.travel('gym');
  assert.ok(atGym.solo_activities.some(activity => activity.id === 'edzes' && activity.minutes === 60));
  const exercise = await w.call(SOLO, { activity_id: 'edzes', location_id: w.gym.id });
  assert.equal(exercise.activity.completed_minutes, 60);
  assert.equal(minuteOf(exercise.clock), minuteOf(atGym.state.clock) + 60);

  const atWorkshop = await w.travel('workshop');
  assert.ok(!atWorkshop.solo_activities.some(activity => activity.id === 'munka'));
  await w.call('/api/world-engine/places', { character_id: w.palor.id, location_id: w.workshop.id, role: 'work' });
  const ready = await w.call('/api/play/place/n-workshop');
  assert.ok(ready.solo_activities.some(activity => activity.id === 'munka' && activity.minutes === 90));
  const work = await w.call(SOLO, { activity_id: 'munka', location_id: w.workshop.id });
  assert.equal(work.activity.completed_minutes, 90);
  assert.equal(minuteOf(work.clock), minuteOf(atWorkshop.state.clock) + 90);
  assert.deepEqual(work.state.items, atWorkshop.state.items);

  const atHome = await w.travel('home');
  assert.ok(atHome.solo_activities.some(activity => activity.id === 'munka' && activity.minutes === 60));
  const homeWork = await w.call(SOLO, { activity_id: 'munka', location_id: w.home.id });
  assert.equal(homeWork.activity.completed_minutes, 60);
  assert.equal(minuteOf(homeWork.clock), minuteOf(atHome.state.clock) + 60);
  assert.equal(w.requests.length, requests);
});

test('a solo run can meet a same-town NPC outside his routine without creating an appointment', async t => {
  let roll = 0.99;
  const w = await setup(t, { playRandom: () => roll });
  const fixed = JSON.stringify({ hours: { '4|h10': { location_id: w.cafe.id } } });
  for (const character of [w.a, w.b, w.c]) {
    w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run(`world:schedule:${character.id}`, fixed);
  }
  await w.call('/api/world-engine/places', { character_id: w.outsider.id, location_id: w.library.id, role: 'routine' });
  const before = await w.travel('park');
  assert.equal(before.state.people.find(person => person.id === w.outsider.id).location_id, w.library.id);
  assert.ok(!before.people.some(person => person.id === w.outsider.id));
  const requests = w.requests.length;
  roll = 0;
  const action = { activity_id: 'futas', location_id: w.park.id, request_id: randomUUID() };
  const run = await w.call(SOLO, action);
  assert.equal(run.encounter?.character_id, w.outsider.id);
  assert.equal(run.encounter.name, w.outsider.name);
  assert.ok(run.place.people.some(person => person.id === w.outsider.id));
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM play_appointments').get().n, 0);
  assert.equal(w.app.db.prepare('SELECT value FROM application_settings WHERE key=?').get(`world:schedule:${w.outsider.id}`), undefined);
  assert.equal(w.requests.length, requests);

  assert.ok((await w.call('/api/play/place/n-park')).people.some(person => person.id === w.outsider.id));

  w.setNow('2026-11-12T11:00:00');
  const after = await w.call('/api/play/place/n-park');
  assert.ok(!after.people.some(person => person.id === w.outsider.id));
  assert.equal((await w.call('/api/play')).people.find(person => person.id === w.outsider.id).location_id, w.library.id);
});

test('an outdoor meeting can draw a free visitor from a nearby settlement only at the designated place', async t => {
  let roll = 0.99;
  const w = await setup(t, { playRandom: () => roll });
  const file = path.join(w.dataDir, 'location-canvas.json');
  const canvas = JSON.parse(await fs.readFile(file, 'utf8'));
  const nodes = canvas.revisions[0].state.nodes;
  const town = nodes.find(n => n.id === 'n-town');
  town.name = 'Káloz';
  nodes.push({ ...town, id: 'n-near', name: 'Sárbogárd' }, { ...town, id: 'n-far', name: 'Pécs' });
  nodes.find(n => n.id === 'n-park').name = 'Erdei parkoló';
  nodes.find(n => n.id === 'n-library').parent_id = 'n-near';
  nodes.find(n => n.id === 'n-gym').parent_id = 'n-far';
  await fs.writeFile(file, JSON.stringify(canvas));
  const setting = w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES (?,?)');
  setting.run('play:outdoor-venue:' + w.park.id, JSON.stringify({ style: 'forest_parking' }));
  for (const c of [w.a,w.b]) setting.run('world:schedule:' + c.id, JSON.stringify({ hours: { '4|h10': { location_id: w.cafe.id } } }));
  await w.call('/api/world-engine/places', { character_id: w.c.id, location_id: w.gym.id, role: 'routine' });
  const manager = await w.call(VISITS);
  assert.ok(manager.places.some(p => p.id === w.park.id));
  assert.ok(!(await w.travel('workshop')).solo_activities.some(a => a.id === 'ismerkedes'));
  const arrived = await w.travel('park');
  assert.equal(arrived.node.id, 'n-park');
  assert.match(arrived.solo_activities.find(a => a.id === 'ismerkedes').label, /erdőszélen/);
  roll = 0;
  const seek = () => w.call(SOLO, { activity_id: 'ismerkedes', location_id: w.park.id, request_id: randomUUID() });
  assert.equal((await seek()).encounter, null);
  await w.call('/api/world-engine/places', { character_id: w.outsider.id, location_id: w.library.id, role: 'routine' });
  w.setNow('2026-11-12T10:00:00');
  const requests = w.requests.length;
  const met = await seek();
  assert.equal(met.encounter?.character_id, w.outsider.id);
  assert.ok(met.place.people.some(p => p.id === w.outsider.id));
  assert.equal(w.requests.length, requests);
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM play_appointments').get().n, 0);
  const talk = await w.call('/api/play/talk', { character_id: w.outsider.id, channel: 'in_person', opener: true });
  assert.match(talk.choices[0], /fák közé/);
  assert.ok(w.requests.some(r => r.user.includes('erdőszéli megállónál')));
  assert.ok(!talk.lines.some(l => l.speaker === 'palor'));
  const reply = await w.turn(talk, 'Maradjunk itt beszélgetni.');
  assert.ok(!reply.choices.includes(talk.choices[0]));
  const phone = await w.start('phone');
  assert.ok(!phone.choices.includes(talk.choices[0]));
});

test('a scheduled sauna regular moves between public rooms while a booked cabin stays private', async t => {
  const w=await setup(t,{playRandom:()=>0.99});
  const file=path.join(w.dataDir,'location-canvas.json');
  const canvas=JSON.parse(await fs.readFile(file,'utf8')),nodes=canvas.revisions[0].state.nodes;
  const parent=nodes.find(n=>n.id==='n-park');
  parent.name='Duna Szauna';
  const rooms=[[w.library,'library','Jacuzzi','sauna_jacuzzi'],[w.gym,'gym','Cruising folyosó','sauna_corridor'],[w.workshop,'workshop','Privát kabin','sauna_cabin']];
  for(const [room,id,name,style] of rooms){
    const node=nodes.find(n=>n.id==='n-'+id);node.name=name;node.parent_id=style==='sauna_cabin'?'n-gym':parent.id;
    w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('play:outdoor-venue:'+room.id,JSON.stringify({style}));
  }
  await fs.writeFile(file,JSON.stringify(canvas));
  const book=(cid,loc)=>w.call('/api/play/schedules/'+cid,{grid:{'4|este':{location_id:loc},'4|ejszaka':{location_id:loc}}});
  await book(w.a.id,w.park.id);await book(w.b.id,w.park.id);await book(w.c.id,w.workshop.id);
  w.setNow('2026-11-12T19:00:00');
  assert.ok((await w.call('/api/play/place/n-library')).people.some(p=>p.id===w.a.id));
  w.setNow('2026-11-12T22:15:00');
  const hallway=await w.travel('gym');
  assert.equal(hallway.node.meeting_outfit,'shirtless');
  assert.ok(hallway.people.some(p=>p.id===w.a.id)&&hallway.people.some(p=>p.id===w.b.id));
  assert.ok(hallway.solo_activities.some(a=>a.id==='ismerkedes'));
  assert.ok((await w.call('/api/play/place/n-workshop')).people.some(p=>p.id===w.c.id));
  assert.ok(!(await w.call(VISITS)).places.some(p=>p.id===w.workshop.id));
  const chat=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  assert.match(chat.choices[0],/Mondd vagy mutasd/);
  assert.match(chat.choices[1],/kabinba/);
  assert.match(chat.choices[2],/vízbe/);
  const wager=await w.turn(chat,chat.choices[0]);
  await w.turn(wager,wager.choices[0]);
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  w.control.reply.move_together='accepted';
  const move=await w.call('/api/play/go-together',{conversation_id:chat.id,node_id:'n-workshop'});
  assert.equal(move.together.status,'accepted');
  await w.travel('workshop');
  w.control.reply={...w.control.reply,reply:'*Feléd nyújtom a régi öltözőkulcsomat.* Eltesszük a visszavágóra?',offers_locker_key:true};
  const cabin=await w.turn(chat,'Mi legyen a visszavágóval?');
  assert.match(cabin.choices[0],/Elteszem/);
  const withKey=await w.turn(cabin,cabin.choices[0]);
  const taken=w.app.db.prepare("SELECT count(*) n FROM play_venue_lines WHERE kind='key_taken'").get().n;
  assert.equal(taken,1);
  await w.end(withKey);
  const next=await w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  assert.match(next.choices[0],/Előveszem/);
});

test('parked trucks follow their assigned drivers rather than unrelated visitors', async t => {
  const w=await setup(t,{playRandom:()=>0.99});
  w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run(
    'play:truck-parking:'+w.park.id,JSON.stringify([w.a.id,w.b.id]));
  const grid={'4|reggel':{location_id:w.park.id}};
  await w.call('/api/play/schedules/'+w.a.id,{grid});
  await w.call('/api/play/schedules/'+w.outsider.id,{grid});
  const arrival=await w.travel('park');
  assert.deepEqual(arrival.trucks.map(t=>t.id),[w.a.id]);
  assert.ok(arrival.people.some(p=>p.id===w.outsider.id));
  w.setNow('2026-11-12T12:00:00');
  const later=await w.call('/api/play/place/n-park');
  assert.deepEqual(later.trucks,[]);
});

test('repeat encounters can go from a glimpse to recognition and a conversation opportunity', async t => {
  const rolls=[];
  const w=await setup(t,{playRandom:()=>rolls.shift()??0.99});
  for(const person of [w.a,w.b,w.c])await w.call('/api/world-engine/places',{character_id:person.id,location_id:w.cafe.id,role:'work'});
  await w.call('/api/world-engine/places',{character_id:w.outsider.id,location_id:w.library.id,role:'routine'});
  await w.travel('park');
  for(const [day,draw,beat] of [[16,0.9,'glimpse'],[17,0.9,'recognition'],[18,0,'stop']]){
    w.setNow(`2026-11-${day}T10:00:00`);
    rolls.push(0,0,draw);
    const r=await w.call(SOLO,{activity_id:'futas',location_id:w.park.id});
    assert.equal(r.encounter?.character_id,w.outsider.id);
    assert.equal(r.encounter.beat,beat);
    assert.equal(r.place.people.some(p=>p.id===w.outsider.id),beat==='stop');
  }
  await w.call('/api/play/talk',{character_id:w.outsider.id,channel:'in_person',opener:true});
  assert.ok(w.requests.some(r=>r.user.includes('Korábban is észrevettétek egymást')));
});

test('the two-hour roster updates within a day part and a work block cannot yield a passerby',async t=>{
  let roll=0.99;
  const w=await setup(t,{playRandom:()=>roll});
  const cid=w.outsider.id;
  await w.call('/api/world-engine/places',{character_id:cid,location_id:w.workshop.id,role:'work'});
  await w.call('/api/world-engine/places',{character_id:cid,location_id:w.library.id,role:'routine'});
  const url='/api/play/schedules/'+cid;
  const original=await w.call(url);
  const edited=await w.call(url,{grid:{},expected_version:original.version,hours:{
    '4|h8':{location_id:w.library.id},'4|h10':{location_id:w.workshop.id,activity:'Műszakban dolgozik.'},
  }});
  assert.equal(edited.hour_slots.length,12);
  w.setNow('2026-11-12T09:00:00');
  assert.equal((await w.call('/api/play')).people.find(p=>p.id===cid).location_id,w.library.id);
  w.setNow('2026-11-12T10:00:00');
  assert.equal((await w.call('/api/play')).people.find(p=>p.id===cid).location_id,w.workshop.id);
  await w.travel('park');
  roll=0;
  const result=await w.call(SOLO,{activity_id:'futas',location_id:w.park.id});
  assert.notEqual(result.encounter?.character_id,cid);
  assert.equal(result.state.people.find(p=>p.id===cid).location_id,w.workshop.id);
});

test('an overlapping one-off visit can interrupt a solo activity and its reason stays private', async t => {
  const w = await setup(t, { playRandom: () => 0.99 });
  const scheduleKey = `world:schedule:${w.outsider.id}`;
  const schedule = JSON.stringify({ entries: [{ days: [4], slot: 'reggel', location_id: w.library.id }] });
  w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run(scheduleKey, schedule);
  const atPark = await w.travel('park');
  const start = minuteOf(atPark.state.clock);
  const { day } = atPark.state.clock;
  const reason = 'Teszt: orvosi vizsgálatról jött, a részletek magánügyek.';
  const visit = {
    character_id: w.outsider.id, location_id: w.park.id,
    starts_at: localTime(day, start + 15), ends_at: localTime(day, start + 35), reason,
  };
  const bad = await w.post(VISITS, { ...visit, ends_at: localTime(day, start + 10) });
  assert.ok(bad.status >= 400 && bad.status < 500);
  const empty = await w.call(VISITS);
  assert.deepEqual(empty.visits, []);
  const saved = await w.call(VISITS, visit);
  assert.ok(saved.characters.some(character => character.id === w.outsider.id));
  const row = saved.visits.find(item => item.character_id === w.outsider.id && item.location_id === w.park.id);
  assert.ok(row?.id);
  assert.equal(row.reason, reason);
  assert.equal(minuteOf((await w.call('/api/play')).clock), start);
  const requests = w.requests.length;
  const finish = await w.call(SOLO, { activity_id: 'futas', location_id: w.park.id });
  assert.equal(finish.encounter?.character_id, w.outsider.id);
  assert.ok(finish.activity.completed_minutes >= 15 && finish.activity.completed_minutes < 40);
  assert.equal(minuteOf(finish.clock), start + finish.activity.completed_minutes);
  assert.ok(finish.place.people.some(person => person.id === w.outsider.id));
  assert.ok(!JSON.stringify(finish).includes(reason));
  assert.equal(w.requests.length, requests);

  await w.call('/api/play/talk', { character_id: w.outsider.id, channel: 'in_person', opener: true });
  assert.ok(w.requests.at(-1).user.includes(reason));
  await w.start('phone');
  assert.ok(!w.requests.at(-1).user.includes(reason));
  w.setNow('2026-11-12T11:00:00');
  const after = await w.call('/api/play/place/n-park');
  assert.ok(!after.people.some(person => person.id === w.outsider.id));
  assert.equal((await w.call('/api/play')).people.find(person => person.id === w.outsider.id).location_id, w.library.id);
  assert.equal(w.app.db.prepare('SELECT value FROM application_settings WHERE key=?').get(scheduleKey).value, schedule);
  const removed = await w.call(VISITS, { remove_id: row.id });
  assert.ok(!removed.visits.some(item => item.id === row.id));
});

test('a closed encounter remains history without extending a visit, displacing a routine or creating a last-seen position',async t=>{
  const w=await setup(t,{playRandom:()=>0.99}),cid=w.outsider.id,db=w.app.db;
  const scheduleKey='world:schedule:'+cid;
  const schedule={entries:[{days:[4],slot:'reggel',location_id:w.library.id,activity:'Olvas.'}]};
  db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run(scheduleKey,JSON.stringify(schedule));
  const atPark=await w.travel('park'),day=atPark.state.clock.day;
  await w.call(VISITS,{character_id:cid,location_id:w.park.id,starts_at:localTime(day,9*60),ends_at:localTime(day,10*60+45),reason:''});
  const talk=await w.call('/api/play/talk',{character_id:cid,channel:'in_person',opener:true});
  await w.turn(talk,'Szia, örülök, hogy összefutottunk.');
  await w.end(talk);
  const event=w.event(talk);
  assert.equal(JSON.parse(event.payload_json).location_id,w.park.id);
  const where=async()=>(await w.call('/api/play')).people.find(p=>p.id===cid).location_id;
  assert.equal(await where(),w.park.id,'the authored visit is still active');
  w.setNow('2026-11-12T11:00:00');
  assert.equal(await where(),w.library.id,'the normal routine resumes within the same day part');
  assert.equal((await w.call('/api/play/place/n-library')).people.find(p=>p.id===cid).activity,'Olvas.');
  db.prepare('DELETE FROM application_settings WHERE key=?').run(scheduleKey);
  assert.equal(await where(),null,'without a routine the old conversation cannot place him by last sighting either');
  db.prepare("INSERT INTO play_appointments(id,character_id,location_id,world_day,slot,status,created_at) VALUES(?,?,?,?,'reggel','accepted',?)")
    .run(randomUUID(),cid,w.gym.id,day,new Date().toISOString());
  assert.equal(await where(),w.gym.id,'an actual appointment still places him');
  assert.equal(w.event(talk).id,event.id);
});

test('an unexplained hideout visit cannot pull a stranger out of another town',async t=>{
  const w=await setup(t),cid=w.outsider.id,db=w.app.db;
  const file=path.join(w.dataDir,'location-canvas.json');
  const canvas=JSON.parse(await fs.readFile(file,'utf8')),nodes=canvas.revisions[0].state.nodes;
  nodes.push({...nodes[0],id:'other',name:'Másik város'});
  nodes.find(n=>n.id==='n-library').parent_id='other';
  await fs.writeFile(file,JSON.stringify(canvas));
  const set=db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)');
  set.run('play:outdoor-venue:'+w.park.id,JSON.stringify({style:'hideout'}));
  set.run('world:schedule:'+cid,JSON.stringify({entries:[{days:[4],slot:'reggel',location_id:w.library.id}]}));
  const {clock}=await w.call('/api/play');
  await w.call(VISITS,{character_id:cid,location_id:w.park.id,starts_at:localTime(clock.day,540),ends_at:localTime(clock.day,660),reason:''});
  const where=async()=>(await w.call('/api/play')).people.find(p=>p.id===cid).location_id;
  assert.equal(await where(),w.library.id);
  db.prepare('UPDATE play_occasional_visits SET reason=? WHERE character_id=?').run('Meghívták ide.',cid);
  assert.equal(await where(),w.park.id);
});

test('a street stop temporarily replaces the usual room and walking on restores it without a second roll',async t=>{
  const w=await setup(t,{playRandom:()=>0}),cid=w.outsider.id;
  const street=await w.call('/api/locations',{name:'Tesztváros - street',kind:'tag'});
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await fs.readFile(file,'utf8'));
  canvas.revisions[0].state.nodes.push({id:'n-street',name:'Street',parent_id:'n-town',kind:'place',source_id:street.id,placed:true,archived:false,order:9});
  await fs.writeFile(file,JSON.stringify(canvas));
  await w.call('/api/play/schedules/'+cid,{grid:{'4|reggel':{location_id:w.library.id}}});
  const stop=await w.travel('park');
  assert.equal(stop.trip.encounter?.street_meet?.character_id,cid,'the home residents were excluded');
  assert.equal(stop.state.people.find(p=>p.id===cid).location_id,street.id);
  assert.ok(stop.people.some(p=>p.id===cid));
  assert.ok(!(await w.call('/api/play/place/n-library?preview=1')).people.some(p=>p.id===cid));
  const arrival=await w.travel('park');
  assert.equal(arrival.node.id,'n-park');
  assert.equal(arrival.state.people.find(p=>p.id===cid).location_id,w.library.id);
});

test('a short unexplained visit respects an established routine in another town, but a local connection supports it',async t=>{
  const w=await setup(t),cid=w.outsider.id;
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await fs.readFile(file,'utf8')),nodes=canvas.revisions[0].state.nodes;
  nodes.push({...nodes[0],id:'other',name:'Másik város'});
  nodes.find(n=>n.id==='n-library').parent_id='other';
  await fs.writeFile(file,JSON.stringify(canvas));
  await w.call('/api/play/schedules/'+cid,{grid:{'4|reggel':{location_id:w.library.id}}});
  const {clock}=await w.call('/api/play');
  await w.call(VISITS,{character_id:cid,location_id:w.park.id,starts_at:localTime(clock.day,540),ends_at:localTime(clock.day,660),reason:''});
  const where=async()=>(await w.call('/api/play')).people.find(p=>p.id===cid).location_id;
  assert.equal(await where(),w.library.id);
  assert.equal(w.app.playMode.positions().skippedVisits.get(cid).conflict,'other_town_without_local_link');
  await w.call('/api/world-engine/places',{character_id:cid,location_id:w.park.id,role:'routine'});
  assert.equal(await where(),w.park.id);
});

test('last sightings follow game time and cannot pull an unplaced character into a future or proposed event',async t=>{
  const w=await setup(t),cid=w.outsider.id,day='2026-11-12';
  const insert=w.app.db.prepare("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES(?,?,'meeting',?,'Teszt','Teszt',?,'test',?)");
  const event=(slot,location_id,status='applied')=>insert.run(randomUUID(),day,status,JSON.stringify({slot,location_id,character_ids:[cid]}),new Date().toISOString());
  const where=async time=>{w.setNow(day+'T'+time+':00');return (await w.call('/api/play')).people.find(p=>p.id===cid).location_id;};
  event('delutan',w.library.id);
  event('reggel',w.park.id,'proposed');
  assert.equal(await where('10:00'),null);
  event('reggel',w.gym.id);
  assert.equal(await where('10:00'),w.gym.id);
  assert.equal(await where('15:00'),w.library.id);
  assert.equal(await where('19:00'),w.library.id);
});

test('remote participants keep independent positions and separate private details stay out of the room',async t=>{
  const w=await setup(t),db=w.app.db,id=randomUUID(),cid=w.outsider.id;
  const p={slot:'reggel',character_ids:[w.a.id,cid],location_id:w.cafe.id};
  db.prepare("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES(?,'2026-11-12','meeting','applied','Teszt','Külön helyen voltak.',?,'test',?)").run(id,JSON.stringify(p),new Date().toISOString());
  const where=async()=>(await w.call('/api/play')).people.find(x=>x.id===cid).location_id;
  assert.equal(await where(),w.cafe.id);
  const key='play:event-positions:'+id,locations={[w.a.id]:w.cafe.id,[cid]:w.library.id};
  db.prepare('INSERT INTO application_settings VALUES(?,?)').run(key,JSON.stringify({character_locations:locations}));
  assert.equal(await where(),w.library.id);
  const cafe=await w.call('/api/play/place/n-cafe');
  assert.ok(!cafe.people.some(x=>x.id===cid));
  assert.ok(!JSON.stringify(cafe.today).includes('Külön helyen'));
  assert.equal(db.prepare('SELECT payload_json FROM world_events WHERE id=?').get(id).payload_json,JSON.stringify(p));
  db.prepare('DELETE FROM application_settings WHERE key=?').run(key);
  assert.equal(await where(),w.cafe.id);
  db.prepare('UPDATE world_events SET payload_json=? WHERE id=?').run(JSON.stringify({...p,location_id:null,character_locations:{...locations,[cid]:null}}),id);
  assert.equal(await where(),null);
});
