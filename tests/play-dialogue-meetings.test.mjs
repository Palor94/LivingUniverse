import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {dialogueDestination,meetingTime,outingHint} from '../app/play/dialogue-meetings.mjs';

async function world(t){
  const w=await livingWorld(t,{playRandom:()=>.99});
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  const park=await w.call('/api/locations',{name:'Teszt park',kind:'tag'});
  nodes.push({...nodes[0],source_id:park.id,name:'Teszt park',id:'n-park',order:2});
  await fs.writeFile(file,JSON.stringify(canvas));
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const say=reply=>{w.control.reply.reply=reply;};
  const answer=(view,action)=>w.call('/api/play/talk/meeting',{conversation_id:view.id,line_id:view.meeting.line_id,action});
  const undo=view=>w.call('/api/play/conversations/'+view.id+'/turn',{action:'undo',expected_reply_id:view.last_turn.reply_id,request_key:'undo-'+view.last_turn.reply_id});
  const calendar=async()=>(await w.call('/api/play/known-character/'+w.a.id)).appointments;
  const count=()=>w.app.db.prepare("SELECT count(*) n FROM play_appointments WHERE status='accepted'").get().n;
  return {...w,park,say,answer,undo,calendar,count};
}

test('a spoken promise to meet separately actually puts him at the park and records attendance on reunion',async t=>{
  const w=await world(t);
  w.say('Menjünk a parkba?');
  const chat=await w.start('in_person');
  assert.equal(chat.suggested_destination?.node_id,'n-park');
  assert.equal(chat.meeting?.state,'offered');
  assert.equal(w.count(),0);
  w.say('Jó, ott várlak!');
  const yes=await w.turn(chat,'Oké, akkor ott találkozunk.');
  assert.equal(yes.meeting?.state,'booked');
  assert.equal(yes.meeting.time_label,'06:00–12:00');
  const [date]=await w.calendar();
  assert.equal(date.source,'dialogue');
  assert.equal(date.location_id,w.park.id);
  assert.equal(date.met_at,null);
  assert.ok((await w.call('/api/play/place/n-cafe')).people.some(x=>x.id===w.a.id));
  await w.end(yes);
  const arrival=await w.call('/api/play/travel',{node_id:'n-park'});
  assert.equal(arrival.trip.companion_id,null);
  assert.ok(arrival.people.some(x=>x.id===w.a.id));
  assert.equal((await w.calendar()).length,1);
  w.say('Szia!');
  const reunion=await w.start('in_person');
  assert.notEqual(reunion.id,yes.id);
  assert.equal((await w.calendar()).length,0);
  assert.equal(w.app.db.prepare('SELECT conversation_id FROM play_dates WHERE appointment_id=?').get(date.id).conversation_id,reunion.id);
});

test('an accepted NPC invitation and its undo use only the actual prior exchange',async t=>{
  const w=await world(t);
  w.say('Találkozzunk holnap délután a kávézóban?');
  const chat=await w.start('in_person');
  assert.equal(chat.meeting?.state,'offered');
  assert.equal(chat.meeting.world_day,'2026-11-13');
  assert.equal(chat.meeting.slot,'delutan');
  w.say('Rendben, akkor holnap a kávézóban találkozunk. Ne késs!');
  const yes=await w.turn(chat,'Oké, akkor ott találkozunk.');
  assert.equal(yes.meeting?.state,'booked');
  assert.equal(w.count(),1);
  const prior=await w.undo(yes);
  assert.equal(prior.meeting?.state,'offered');
  assert.equal(w.count(),0);
  const no=await w.turn(prior,'Most nem, köszönöm.');
  assert.equal(w.count(),0);
  assert.notEqual(no.meeting?.state,'offered');
});

test('a late-morning promise uses the arrival slot on a trip that starts at 11:20',async t=>{
  const w=await world(t);
  for(const minutes of [60,15,5])await w.call('/api/play/wait',{until:'minutes',minutes});
  assert.equal((await w.call('/api/play')).clock.time,'11:20');
  w.say('Menjünk a parkba?');
  const chat=await w.start('in_person');
  assert.equal(chat.meeting?.slot,'delutan');
  w.say('Rendben, ott várlak.');
  const booked=await w.turn(chat,'Oké, akkor ott találkozunk.');
  assert.equal(booked.meeting?.state,'booked');
  assert.equal(booked.meeting?.slot,'delutan');
  await w.end(booked);
  const arrival=await w.call('/api/play/travel',{node_id:'n-park'});
  assert.equal(arrival.state.clock.slot,'délután');
  assert.ok(arrival.people.some(p=>p.id===w.a.id));
});

test('a later date can override an ordinary routine, while explicit location restrictions still apply',async t=>{
  const w=await world(t);
  const grid={'5|delutan':{location_id:w.cafe.id,activity:'Olvas.'}};
  await w.call('/api/play/schedules/'+w.a.id,{grid});
  await w.call('/api/play/schedules/'+w.b.id,{grid,allowed_location_ids:[w.cafe.id]});
  w.say('Találkozzunk holnap délután a parkban?');
  const forbidden=await w.start('phone','Szia!',w.b.id);
  assert.equal(forbidden.meeting,undefined);
  assert.equal(forbidden.suggested_destination,undefined);
  await w.end(forbidden);
  const chat=await w.start('phone');
  const yes=await w.answer(chat,'accept');
  await w.end(yes);
  const before=await w.call('/api/play/travel',{node_id:'n-park'});
  assert.ok(!before.people.some(p=>p.id===w.a.id));
  await w.call('/api/play/wait',{until:'morning'});
  const at=await w.call('/api/play/wait',{until:'next_slot'});
  assert.equal(at.clock.day,yes.meeting.world_day);
  assert.equal(at.clock.slot,yes.meeting.slot_label);
  const after=await w.call('/api/play/place/n-park');
  assert.ok(after.people.some(p=>p.id===w.a.id));
  assert.ok(!after.people.some(p=>p.id===w.b.id));
  assert.equal((await w.calendar()).length,1);
});

test('accept, stale click, cancellation, decline and undo are local and do not invent dialogue',async t=>{
  const w=await world(t);
  w.say('Találkozzunk holnap délután a parkban?');
  const chat=await w.start('phone'),n=w.requests.length;
  const phone=await w.call('/api/play/phone/'+w.a.id);
  assert.equal(phone.open_meeting_conversation_id,chat.id);
  assert.deepEqual(phone.meeting,chat.meeting);
  assert.equal((await w.call('/api/play/phone/'+w.b.id)).open_meeting_conversation_id,undefined);
  const yes=await w.answer(chat,'accept');
  assert.equal(yes.meeting?.state,'booked');
  assert.equal(yes.meeting?.appointment_id,(await w.calendar())[0].id);
  assert.equal((await w.call('/api/play/phone/'+w.a.id)).meeting.state,'booked');
  assert.deepEqual(yes.lines,chat.lines);
  await assert.rejects(w.answer(chat,'accept'));
  assert.equal(w.count(),1);
  const cancel=await w.answer(yes,'cancel');
  assert.equal(cancel.meeting?.state,'cancelled');
  assert.equal(w.count(),0);
  assert.equal(w.requests.length,n);
  const again=await w.turn(chat,'És egy másik időpont?');
  assert.equal((await w.answer(again,'decline')).meeting.state,'declined');
  await assert.rejects(w.answer(again,'accept'));
  const offer=await w.turn(again,'Javasolsz valamit?');
  const accepted=await w.answer(offer,'accept');
  assert.equal(w.count(),1);
  await w.undo(accepted);
  assert.equal(w.count(),0);
});

test('a different destination in a response is a counterproposal, not consent to the first place',async t=>{
  const w=await world(t);
  w.say('Találkozzunk holnap délután a parkban?');
  const chat=await w.start('in_person');
  w.say('Jó, akkor a kávézóban találkozunk.');
  await w.turn(chat,'Oké, ott leszek.');
  assert.equal(w.count(),0);
  w.say('Rendben.');
  await w.turn(chat,'Találkozzunk holnap délután a parkban? Kértél reggelit?');
  assert.equal(w.count(),0);
});

test('Palor can propose a date and receive an explicit reply, cancellation and retraction',async t=>{
  const w=await world(t);
  w.say('Rendben, ott leszek.');
  const chat=await w.start('in_person','Találkozzunk holnap este itt: Teszt park. Jó neked?');
  assert.equal(chat.meeting?.state,'booked');
  assert.equal(chat.meeting?.slot,'este');
  assert.equal(w.count(),1);
  w.say('Rendben.');
  const cancel=await w.turn(chat,'Lemondom a holnapi találkozót.');
  assert.equal(w.count(),0);
  await w.undo(cancel);
  assert.equal(w.count(),1);
});

test('an unresolved, negative or changed demand is never silently booked and the same slot cannot be booked twice',async t=>{
  const w=await world(t);
  w.say('Szép a park. Sétáltam ott tegnap.');
  let chat=await w.start('in_person');
  assert.equal(chat.suggested_destination,undefined);
  assert.equal(chat.meeting,undefined);
  for(const reply of ['Nem tudok menni.', 'Talán.', 'Inkább holnap este.', 'Oké, de előbb meglátom.', 'Ott leszek?']){
    w.say(reply);
    chat=await w.turn(chat,'Találkozzunk holnap délután a parkban?');
    assert.equal(w.count(),0,reply);
  }
  w.say('Rendben, ott leszek!');
  chat=await w.turn(chat,'Találkozzunk holnap délután a parkban?');
  assert.equal(w.count(),1);
  w.say('Találkozzunk holnap délután a kávézóban?');
  const clash=await w.start('phone','Szia!',w.b.id);
  assert.equal(clash.meeting?.state,'blocked');
  await assert.rejects(w.answer(clash,'accept'));
  assert.equal(w.count(),1);
});

test('a suggestion to go together keeps the same transcript and does not book a calendar date',async t=>{
  const w=await world(t);
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:0});
  w.say('Menjünk át a parkba?');
  const chat=await w.start('in_person');
  w.control.reply={reply:'Jó, induljunk együtt! Menjünk át a parkba!',move_together:'accepted'};
  const yes=await w.call('/api/play/go-together',{conversation_id:chat.id,node_id:chat.suggested_destination.node_id,text:'Menjünk együtt!'});
  assert.equal(yes.together.status,'accepted');
  assert.equal(yes.meeting,undefined);
  assert.equal(yes.suggested_destination,undefined);
  const arrival=await w.call('/api/play/travel',{node_id:'n-park',departure_line:yes.together.departure_line});
  assert.equal(arrival.trip.companion_id,w.a.id);
  assert.equal((await w.calendar()).length,0);
  const moved=await w.call('/api/play/conversations/'+chat.id);
  assert.equal(moved.meeting,undefined);
  assert.equal(moved.suggested_destination,undefined);
  w.say('Itt vagyunk.');
  const continued=await w.turn(yes,'Megérkeztünk.');
  assert.equal(continued.id,chat.id);
  assert.equal(continued.location_id,w.park.id);
  assert.ok(continued.lines.some(x=>x.id===chat.lines[0].id));
});

test('a level-zero invitation cannot be borrowed for a different destination or an unsolicited trip',async t=>{
  const w=await world(t);
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:0});
  w.say('Találkozzunk a kávézóban?');
  const chat=await w.start('in_person');
  assert.equal(chat.meeting?.node_id,'n-cafe');
  w.control.reply={reply:'Menjünk!',move_together:'accepted'};
  const ask=()=>w.call('/api/play/go-together',{conversation_id:chat.id,node_id:'n-park',text:'Menjünk együtt!'});
  assert.equal((await ask()).together.reason,'not_close');
  assert.equal((await ask()).together.reason,'not_close');
  assert.equal(w.count(),0);
});

test('local place matching avoids arbitrary choices, quoted narration and negation',()=>{
  const nodes=[{id:'a',name:'Első kávézó'},{id:'b',name:'Másik kávézó'}].map(n=>({...n,location_id:n.id}));
  const tree={nodes,byId:new Map(nodes.map(n=>[n.id,n]))};
  assert.equal(dialogueDestination('Találkozzunk a kávézóban?',tree),null);
  assert.equal(dialogueDestination('Találkozzunk az Első kávézóban?',tree)?.id,'a');
  for(const s of ['Ne menjünk az Első kávézóba.', 'Azt mondta, találkozzunk az Első kávézóban.', '*Találkozzunk az Első kávézóban.*', 'Az Első kávézó jó hely.'])
    assert.equal(dialogueDestination(s,tree),null,s);
});

test('natural invitations resolve to the right town without suggesting a move to the current room',()=>{
  const nodes=[{id:'one',name:'Budapest'},{id:'two',name:'Székesfehérvár'},
    {id:'here',name:'Szoba',parent_id:'one'},
    {id:'local',name:'Budapest - Kávézó',short_name:'Kávézó',parent_id:'one'},
    {id:'other',name:'Székesfehérvár - Kávézó',short_name:'Kávézó',parent_id:'two'},
    {id:'park',name:'Park',parent_id:'one'}].map(n=>({...n,location_id:n.id}));
  const tree={nodes,byId:new Map(nodes.map(n=>[n.id,n]))};
  const allowed=node=>node.id!=='park';
  const hints=outingHint(tree,tree.byId.get('here'),allowed);
  assert.match(hints[0],/Kávézó/);
  assert.doesNotMatch(hints[0],/Park|Szoba|Székesfehérvár|Budapest/);
  assert.deepEqual(outingHint(tree,tree.byId.get('local'),allowed),[]);
  assert.deepEqual(outingHint(tree,tree.byId.get('here'),()=>false),[]);
  const where=(text,from='here')=>dialogueDestination(text,tree,tree.byId.get(from))?.id;
  for(const s of ['Beülünk a kávézóba?', 'Eljössz velem a kávézóba?', 'Átmegyünk a kávézóba?',
    'Meghívhatlak egy kávéra a kávézóban?'])assert.equal(where(s),'local',s);
  for(const s of ['Mit szólnál egy sétához a parkban?', 'Nincs kedved eljönni velem a parkba?'])
    assert.equal(where(s),'park',s);
  assert.equal(where('Találkozzunk holnap este itt (Székesfehérvár · Kávézó)?'),'other');
  assert.equal(where('Menjünk a kávézóba?','local'),undefined);
  assert.equal(where('Találkozzunk holnap este a kávézóban?','local'),'local');
  for(const s of ['Átmegyünk a kávézóba.', 'Nem megyünk a kávézóba?', 'Nincs kedvem eljönni veled a parkba.',
    'Talán beülünk a kávézóba?', 'Azt kérdezte, beülünk a kávézóba?'])assert.equal(where(s),undefined,s);
});

test('an outing favors conversation venues over errands, regardless of map order',()=>{
  const root={id:'town',name:'Budapest'};
  const nodes=[root,...['Bolt','Kocsma','Edzőterem','Étterem','Kávézó','Park','Könyvtár'].map(name=>
    ({id:name,location_id:name,name,parent_id:root.id}))];
  const tree={nodes,byId:new Map(nodes.map(n=>[n.id,n]))};
  const [hint]=outingHint(tree,root,()=>true);
  assert.match(hint,/Kávézó, Park, Étterem, Edzőterem/);
  assert.doesNotMatch(hint,/Bolt|Kocsma/);
});

test('relative dates are bounded, include twelve-hour day parts, and leave time near a slot boundary',()=>{
  const at=new Date('2026-11-12T11:50:00');
  const time=s=>meetingTime(s,at);
  assert.equal(time('Menjünk a parkba.').slot,'delutan');
  assert.equal(time('Pénteken délután.').world_day,'2026-11-13');
  assert.equal(time('Ma este 8-kor.').slot,'este');
  assert.equal(time('Holnap 14:30-kor.').slot,'delutan');
  assert.equal(time('2027-01-02 este.'),null);
  assert.equal(time('Holnap reggel vagy este.'),null);
  const depart=new Date('2026-11-12T11:20:00');
  assert.equal(meetingTime('Menjünk a kávézóba?',depart,null,()=>38).slot,'delutan');
  assert.equal(meetingTime('Menjünk a kávézóba?',depart,null,()=>3).slot,'reggel');
  assert.equal(meetingTime('Ma reggel találkozzunk.',depart,null,()=>38).slot,'reggel');
  assert.equal(meetingTime('Ma találkozzunk.',depart,null,()=>38).slot,'delutan');
  assert.equal(meetingTime('Ma találkozzunk.',new Date('2026-11-13T05:30:00'),null,()=>38).world_day,'2026-11-12');
  assert.equal(meetingTime('Találkozzunk itt.',at,null,()=>0).slot,'reggel');
});
