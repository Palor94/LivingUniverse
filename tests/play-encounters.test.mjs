import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {beachChoice} from '../app/play/beach-encounter.mjs';
import {preferredActivity,invitationFor} from '../app/play/encounters.mjs';
import {encounterHTML,morningHTML} from '../app/public/play-encounters.js';

async function setup(t,style){
  const w=await livingWorld(t,{playRandom:()=>.99});
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Próbaváros',kind:'place',parent_id:null,placed:true,archived:false,order:0});
  const assign=w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)');
  if(style)assign.run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style}));
  if(style==='shore'){
    const reeds=await w.call('/api/locations',{name:'Próba nádas',kind:'tag'});
    nodes.push({...nodes[0],source_id:reeds.id,name:'Próba nádas',id:'n-reeds',order:2});
    assign.run('play:outdoor-venue:'+reeds.id,JSON.stringify({style:'reeds'}));
  }
  if(style==='sauna_corridor'){
    const cabin=await w.call('/api/locations',{name:'Próba kabin',kind:'tag'});
    nodes.push({...nodes[0],source_id:cabin.id,name:'Próba kabin',id:'n-cabin',order:2});
    assign.run('play:outdoor-venue:'+cabin.id,JSON.stringify({style:'sauna_cabin'}));
  }
  await fs.writeFile(file,JSON.stringify(canvas));
  w.greet=(person=w.a)=>w.call('/api/play/talk',{character_id:person.id,channel:'in_person',opener:true});
  return w;
}

test('free beach choices preserve only clear intentions including refusal',()=>{
  assert.equal(beachChoice('Kettesben maradnánk egy kicsit?')[0],'pair');
  assert.equal(beachChoice('Nekem jó itt, maradjunk a többiekkel.')[0],'company');
  assert.equal(beachChoice('Ma inkább ne menjünk félre.')[0],'decline');
  for(const s of ['Nem maradnánk kettesben.','Ha itt lennél, menjünk félre?', '„Menjünk félre?” kérdezte.', 'Menjünk félre? Inkább nem.'])assert.equal(beachChoice(s),undefined);
});

test('an actual return offers a trip to the other shore only to the same partner and respects a later withdrawal',async t=>{
  const w=await setup(t,'shore');
  const first=await w.greet(),line='Kettesben maradnánk egy kicsit?';
  await w.turn(first,'Csak neked mondom, a kedvenc színem a türkiz.');
  await w.turn(first,line);await w.end(first);
  w.setNow('2026-11-13T10:00:00');
  const proposal='Van kedved velem sétálni egyet?';
  w.control.reply={reply:proposal,walk_offer:proposal};
  const second=await w.greet();
  assert.equal(second.encounter.walk.id,'n-reeds');
  assert.equal(second.encounter.walk.invited,true);
  assert.match(encounterHTML(second.encounter,String),/Veled tartok/u);
  assert.equal(beachChoice(second.choices[1])[0],'pair');
  assert.match(w.requests.at(-1).user,/Most te hívd meg Palort/u);
  assert.ok(w.requests.at(-1).user.includes(line));
  assert.equal((await w.call('/api/play')).node_id,'n-cafe');
  assert.equal((await w.greet(w.b)).encounter,undefined);
  assert.doesNotMatch(w.requests.at(-1).user,/Kettesben maradnánk|türkiz/u);
  await w.turn(second,'Ma inkább ne menjünk félre.');await w.end(second);
  const third=await w.greet();
  assert.equal(third.encounter,undefined);
  assert.match(w.requests.at(-1).user,/ne kínáld újra/u);
});

test('only an actual move reverses the initiative, a later company choice offers a shared round',async t=>{
  const w=await setup(t,'shore');
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const first=await w.greet();
  await w.turn(first,'Menjünk félre kettesben!');
  w.control.reply={reply:'Igen, megyek veled!',move_together:'accepted'};
  const yes=await w.call('/api/play/go-together',{conversation_id:first.id,node_id:'n-reeds'});
  assert.equal(yes.together.status,'accepted');
  const trip=await w.call('/api/play/travel',{node_id:'n-reeds'});
  assert.equal(trip.trip.companion_id,w.a.id);
  await w.end(first);
  w.setNow('2026-11-13T10:00:00');
  await w.call('/api/play/travel',{node_id:'n-cafe'});
  w.control.reply={reply:'Mutatsz nekem egy helyet?',walk_offer:'Mutatsz nekem egy helyet?'};
  const next=await w.greet();
  assert.match(w.requests.at(-1).user,/ma ő mutasson neked helyet/u);
  assert.equal(next.encounter.walk.invited,true);
  assert.match(next.choices[1],/én mutatok/u);
  assert.equal(beachChoice(next.choices[1])[0],'pair');
  await w.turn(next,'Maradjunk a többiekkel.');await w.end(next);
  const shared=await w.greet();
  assert.equal(shared.encounter,undefined);
  assert.match(w.requests.at(-1).user,/Indíts egy játékos kört/u);
  assert.equal(beachChoice(shared.choices[1])[0],'company');
  const withdrawn=await w.turn(shared,'Ne menjünk félre.');
  await w.call('/api/play/conversations/'+shared.id+'/turn',{action:'undo',expected_reply_id:withdrawn.last_turn.reply_id,request_key:'undo-withdrawal'});
  await w.end(shared);
  const afterUndo=await w.greet();
  assert.match(afterUndo.choices[0],/marasztaltam/u);
});

test('a scored wager keeps the same answer across a reload and undo, then reverses by a hidden player decision',async t=>{
  const w=await setup(t,'hideout');
  const intro=await w.greet(),question=await w.turn(intro,intro.choices[0]);
  assert.equal(question.encounter.game.phase,'guess');
  assert.equal(question.encounter.game.answer,undefined);
  const reload=()=>w.call('/api/play/conversations/'+question.id);
  assert.deepEqual((await reload()).encounter.game,question.encounter.game);
  const a=await w.turn(question,question.choices[0]);
  await w.call('/api/play/conversations/'+a.id+'/turn',{action:'undo',expected_reply_id:a.last_turn.reply_id,request_key:'undo-secret-choice'});
  const b=await w.turn(question,question.choices[1]);
  assert.equal(a.encounter.game.answer,b.encounter.game.answer);
  assert.notEqual(a.encounter.game.hit,b.encounter.game.hit);
  assert.equal(b.encounter.game.score.palor+b.encounter.game.score.partner,1);
  const reverse=await w.call('/api/play/talk',{conversation_id:b.id,text:b.encounter.game.myTurn,wager_secret:2});
  const round=reverse.encounter.game;
  assert.equal(round.phase,'reverse');assert.equal(round.answer,2);
  assert.equal(round.hit,round.guess===2);
  assert.equal(round.score.palor+round.score.partner,2);
  assert.match(encounterHTML(reverse.encounter,String),/nyert/u);
  assert.match(encounterHTML(reverse.encounter,String),/tippelt, te a másodikat választottad/u);
  await assert.rejects(w.call('/api/play/talk',{conversation_id:b.id,text:b.encounter.game.myTurn,wager_secret:1}),/köre megváltozott/u);
  await w.turn(reverse,'A tét: válasszunk zenét együtt.');
  await w.end(reverse);
  const rematch=await w.greet();
  assert.equal(rematch.encounter.game.phase,'rematch');
  assert.match(w.requests.at(-1).user,/válasszunk zenét együtt/u);
  assert.equal((await w.greet(w.b)).encounter,undefined);
});

test('a voiced activity follows the actual goal and becomes a playable invitation, omission invents nothing',async t=>{
  const pool=[{id:'uszas'},{id:'seta'}],profile={id:'a',day:'2026-11-12',slot:'reggel'};
  assert.equal(preferredActivity(pool,{...profile,goal:'Még többet úszni.'}).id,'uszas');
  assert.equal(preferredActivity(pool,{...profile,goal:'Minden nap sétálni.'}).id,'seta');
  assert.equal(invitationFor({id:'uszas',label:'Ússzunk'},'Ússzunk?','Menjünk haza.'),null);
  const w=await setup(t);
  const question='Kávézzunk együtt?';
  for(const reply of ['*Kávézzunk együtt?*','„Kávézzunk együtt?”','Ne is mondd, hogy Kávézzunk együtt?']){
    assert.equal(invitationFor({id:'kavezas'},question,reply),null);
  }
  assert.equal(invitationFor({id:'kavezas'},'Társaságra vágysz?','Társaságra vágysz?'),null);
  w.control.reply={...w.control.reply,reply:question,activity_invitation:question};
  const c=await w.greet();
  assert.match(w.requests.at(-1).user,/SAJÁT MEGHÍVÁS/u);
  assert.equal(c.encounter.activity.id,'kavezas');
  assert.equal(c.encounter.activity.invited,true);
  w.control.reply={reply:'*Leülünk a kávénk mellé.*',activity:'accepted'};
  const accept=()=>w.call('/api/play/talk',{conversation_id:c.id,activity_id:c.encounter.activity.id,accept_activity:true});
  const accepted=await accept();
  assert.equal(accepted.activity.accepted,true);
  assert.match(w.requests.at(-1).user,/Palor elfogadta a meghívásodat/u);
  assert.equal(accepted.encounter,undefined);
  await assert.rejects(accept(),/már nem aktuális/u);
  assert.equal((await w.greet(w.b)).encounter,undefined);
});

for(const next of ['again','one_time'])test('morning after an explicit '+next+' agreement respects its scope',async t=>{
  const w=await setup(t);
  w.setNow('2026-11-12T19:00:00');
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const first=await w.greet();
  w.control.reply={beat:'after',reply:'Jó még itt maradni egy kicsit.'};
  await w.call('/api/play/talk',{conversation_id:first.id,intimate:true,text:'Maradjunk még egy kicsit.'});
  const quote=next==='again'?'Rendben, találkozzunk újra.':'Rendben, maradjon egyszeri alkalom.';
  w.control.reply={reply:quote,beat:'after',agreement:{action:'accept',topic:'meet_again',id:'this_turn',quote}};
  const after=await w.call('/api/play/talk',{conversation_id:first.id,agreement:{action:'propose',topic:'meet_again',value:next}});
  assert.equal(after.agreements.active[0].value,next);
  await w.end(after);
  w.setNow('2026-11-13T08:00:00');
  w.control.reply={reply:'Jó reggelt!',beat:'talk'};
  const contacts=(await w.call('/api/play/phone')).contacts;
  const {morning}=await w.call('/api/play/phone/'+w.a.id);
  const returned=await w.greet();
  if(next==='again'){
    assert.ok(contacts.some(c=>c.id===w.a.id));assert.equal(morning.confirmed,true);
    assert.match(morningHTML(morning,{name:'Próba'},String),/Meghívom/u);
    assert.match(w.requests.at(-1).user,/MÁSNAP REGGEL/u);
    assert.equal(returned.encounter.activity.breakfast,true);
    const booked=await w.call('/api/play/invite',{character_id:w.a.id,node_id:'n-cafe',slot_index:morning.later.slot_index});
    assert.equal(booked.status,'accepted');
    assert.equal((await w.call('/api/play/phone/'+w.a.id)).morning.later,undefined);
  }else{
    assert.equal(morning,undefined);assert.equal(returned.encounter,undefined);
    assert.doesNotMatch(w.requests.at(-1).user,/MÁSNAP REGGEL|SAJÁT MEGHÍVÁS/u);
  }
});

test('a shared evening without a mutual plan offers a greeting but no inferred date or shared morning',async t=>{
  const w=await setup(t);
  w.setNow('2026-11-12T19:00:00');
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const first=await w.greet();
  w.control.reply={beat:'after',reply:'Jó volt veled.'};
  await w.call('/api/play/talk',{conversation_id:first.id,intimate:true,text:'Jó éjszakát.'});
  await w.end(first);
  w.setNow('2026-11-13T08:00:00');
  const {morning}=await w.call('/api/play/phone/'+w.a.id);
  assert.equal(morning.confirmed,false);
  assert.equal(morning.later,undefined);
  assert.match(morning.message,/Hogy indult a napod/u);
  await w.greet();
  assert.match(w.requests.at(-1).user,/közös alvást és ébredést ne feltételezd/u);
  assert.equal((await w.call('/api/play/phone/'+w.b.id)).morning,undefined);
});

test('the sauna invitation requires two witnessed affirmative replies in the same room and expires with the slot',async t=>{
  const w=await setup(t,'sauna_corridor');
  const join=()=>w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id],sauna_round:true});
  const first=await w.greet();
  w.control.reply={reply:'Igen, benne vagyok!',sauna_round:true,beat:'talk'};
  const ready=await w.turn(first,first.encounter.joint.ask);
  assert.equal(ready.encounter.joint.waiting,true);
  await assert.rejects(join(),/két friss/u);
  await w.end(ready);
  const other=await w.greet(w.b),accepted=await w.turn(other,other.encounter.joint.ask);
  assert.equal(accepted.encounter.joint.person.id,w.a.id);
  assert.equal(accepted.encounter.joint.rematch,false);
  const group=await join();
  assert.equal(group.mode,'group');
  assert.match(w.requests.at(-1).user,/KÖZÖS KÖR/u);
  assert.doesNotMatch(w.requests.at(-1).user,/öltözőkulcs/u);
  w.setNow('2026-11-12T14:00:00');
  await assert.rejects(join(),/két friss/u);
});

test('sauna regulars can initiate independently, quoted lines never count and asking to stay a pair cancels',async t=>{
  const w=await setup(t,'sauna_corridor');
  w.control.reply={reply:'Játszunk egy kört hármasban?',sauna_round:true};
  const first=await w.greet();
  assert.equal(first.encounter.joint.waiting,true);
  assert.match(w.requests.at(-1).user,/hívd meg Palort egy játékra hármasban/u);
  await w.end(first);
  w.control.reply.reply='*Játszunk egy kört hármasban?*';
  const second=await w.greet(w.b);
  assert.ok(second.encounter.joint.ask);
  await w.end(second);
  w.control.reply.reply='Játszunk egy kört hármasban?';
  const offer=await w.greet(w.b);
  assert.equal(offer.encounter.joint.person.id,w.a.id);
  assert.equal(offer.encounter.joint.when,'ma délután');
  assert.match(encounterHTML(offer.encounter,String),/Másik időpontot javaslok · ma délután/u);
  const deferred=await w.turn(offer,offer.encounter.joint.later);
  assert.equal(deferred.encounter,undefined);
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM play_appointments').get().n,0);
  await w.call('/api/play/conversations/'+offer.id+'/turn',{action:'undo',expected_reply_id:deferred.last_turn.reply_id,request_key:'undo-later-round'});
  const alone=await w.turn(offer,offer.encounter.joint.stay);
  assert.equal(alone.encounter,undefined);
  await assert.rejects(w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id],sauna_round:true}),/két friss/u);
});

test('a key received in the cabin opens a rematch without disclosing it to the other player',async t=>{
  const w=await setup(t,'sauna_corridor');
  await w.call('/api/world-engine/levels',{source_id:w.a.id,target_id:w.palor.id,level:2});
  const first=await w.greet(),game=await w.turn(first,first.choices[0]);
  await w.turn(game,game.choices[0]);
  w.control.reply={reply:'Igen, megyek veled!',move_together:'accepted'};
  await w.call('/api/play/go-together',{conversation_id:first.id,node_id:'n-cabin'});
  await w.call('/api/play/travel',{node_id:'n-cabin'});
  w.control.reply={reply:'*Odanyújtom a régi öltözőkulcsot.* Elteszed?',offers_locker_key:true};
  const cabin=await w.turn(first,'Mi legyen a visszavágóval?');
  assert.match(cabin.choices[0],/Elteszem/u);
  await w.turn(cabin,cabin.choices[0]);await w.end(cabin);
  w.setNow('2026-11-13T10:00:00');
  await w.call('/api/play/travel',{node_id:'n-cafe'});
  w.control.reply={reply:'Mit szólnál egy visszavágóhoz hármasban?',sauna_round:true};
  const holder=await w.greet();
  assert.match(w.requests.at(-1).user,/A kulcs csak kettőtök emléke/u);
  assert.equal(holder.encounter.joint.waiting,true);
  await w.end(holder);
  w.control.reply.reply='Van kedved hármasban játszani?';
  const partner=await w.greet(w.b);
  assert.doesNotMatch(w.requests.at(-1).user,/kulcs/u);
  assert.equal(partner.encounter.joint.rematch,true);
  await w.call('/api/play/group-talk',{opener:true,character_ids:[w.b.id,w.a.id],sauna_round:true});
  assert.doesNotMatch(w.requests.at(-1).user,/öltözőkulcs/u);
});
