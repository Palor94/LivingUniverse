import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {sideGame,sideGameVenue} from '../app/play/side-games.mjs';
import {wagerReply} from '../app/play/wager-dates.mjs';
import {sideGameHTML,wagerDateLine} from '../app/public/play-side-games.js';

async function setup(t,name,reeds=false){
  const w=await livingWorld(t,{playRandom:()=>.99});
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes;
  nodes[0].name=name;nodes[0].parent_id='town';
  nodes.push({id:'town',name:'Próbaváros',kind:'place',parent_id:null,placed:true,archived:false,order:0});
  if(reeds){
    const hide=await w.call('/api/locations',{name:'Rejtett zug',kind:'tag'});
    nodes.push({...nodes[0],source_id:hide.id,name:'Rejtett zug',id:'n-hide',parent_id:nodes[0].id,order:2});
    const assign=w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)');
    assign.run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:'reeds'}));
    assign.run('play:outdoor-venue:'+hide.id,JSON.stringify({style:'hideout'}));
  }
  await fs.writeFile(file,JSON.stringify(canvas));
  w.greet=()=>w.call('/api/play/talk',{character_id:w.a.id,channel:'in_person',opener:true});
  w.move=(chat,key)=>w.turn(chat,chat.side_game.actions.find(a=>a.key===key).text);
  w.control.reply.reply='Benne vagyok!';
  return w;
}

test('only the four places can host a game, not their dressing rooms or adjacent lots',()=>{
  const node=(name,id='a',parent_id=null)=>({name,id,location_id:id,parent_id});
  for(const [name,venue] of Object.entries({
    'Gárdonyi nudi - Nádas':'reeds','Pákozdi pihenőhely - Kamionparkoló':'truck','M7 Kamion-pihenő':'truck',
    'Káloz - Edzőterem':'gym','Budapest - Edzőterem':'gym','Káloz - Családi ház':'home'
  }))assert.equal(sideGameVenue(node(name),new Map()),venue);
  for(const name of ['Kocsma','Gárdonyi nudi - Nádas - Rejtett zug','Edzőterem - Öltöző','Családi ház - Garázs','Kamionos cég','Pihenő','Parkoló','Nappali','Romos ház','Pákozdi pihenőhely','Lakás'])
    assert.equal(sideGameVenue(node(name),new Map()),null,name);
  assert.equal(sideGameVenue(node('Kamionparkoló'),new Map(),'truck_stop'),'truck');
  assert.equal(sideGameVenue(node('Mosdó'),new Map(),'truck_urinals'),null);
  const homes=new Map([['h',node('Káloz - Ház','h')]]);
  assert.equal(sideGameVenue(node('Nappali','a','h'),homes),'home');
  assert.equal(sideGameVenue(node('Fürdő','a','h'),homes),null);
  assert.equal(sideGameVenue(node('Kávézó'),new Map(),'reeds'),'reeds');
});

test('no group invitation by proxy, overheard quote or omission. Change of audience clears the game',()=>{
  const a={id:'a',name:'Teszt A'},b={id:'b',name:'Teszt B'};
  const game=(saved,people=[a,b])=>sideGame({venue:'home',locationId:'x',conversationId:'town',people,saved});
  const start=game(),ask=start.turn(start.card.actions[0].text);
  const saved=ask.commit([{id:'a',text:'Benne vagyok!'},{id:'b',text:'„Benne vagyok” – ezt ő mondta.'}]);
  assert.equal(saved.stage,'waiting');
  assert.deepEqual(saved.accepted,['a']);
  const wait=game(saved),again=wait.turn(wait.card.actions[0].text);
  assert.equal(again.commit([{id:'b',text:'Igen?'}]).stage,'waiting');
  assert.equal(again.commit([{id:'b',text:'Most nem, kihagyom.'}]).stage,'start');
  const ready=again.commit([{id:'b',text:'Jöhet!'}]);
  assert.equal(ready.stage,'play');
  assert.equal(game(ready,[a]).card.stage,'start');
  assert.equal(game(ready).turn('Erről most más jut eszembe.',{stop:true}).commit([]),null);
});

test('gym uses a stable opponent move, one reply per turn, score, undo, repeat and exit',async t=>{
  const w=await setup(t,'Teszt edzőterem');
  assert.equal((await w.call('/api/play/place/n-cafe')).side_game_title,'Szkander');
  let c=await w.greet();
  assert.equal(c.side_game?.venue,'gym');
  assert.ok(sideGameHTML(c.side_game,String).includes('Szkander'));
  const before=w.requests.length;
  c=await w.move(c,'flirt');
  assert.equal(w.requests.length-before,1);
  assert.equal(c.side_game.stage,'play');
  const win=card=>card.cue.includes('megfeszül')?'wait':card.cue.includes('egyenletesen')?'rush':'power';
  const first=c.side_game;
  c=await w.move(c,win(first));assert.equal(c.side_game.score,'1 – 0');
  const again=await w.call('/api/play/conversations/'+c.id);
  assert.deepEqual(again.side_game,c.side_game);
  c=await w.call('/api/play/conversations/'+c.id+'/turn',{action:'undo',expected_reply_id:c.last_turn.reply_id,request_key:'undo-first-round'});
  assert.deepEqual(c.side_game,first);
  c=await w.move(c,win(c.side_game));c=await w.move(c,win(c.side_game));
  assert.equal(c.side_game.score,'2 – 0');assert.equal(c.side_game.stage,'finish');
  assert.ok(w.requests.at(-1).user.includes('Te nyertél'));
  c=await w.move(c,'again');assert.equal(c.side_game.score,'0 – 0');
  c=await w.move(c,'leave');assert.equal(c.side_game.stage,'start');
  assert.equal((await w.start('phone')).side_game,undefined);
});

async function gymDate(t,win){
  const w=await setup(t,'Teszt edzőterem');
  let c=await w.move(await w.greet(),'reverse');
  for(let turn=0;turn<2;turn++){
    const cue=c.side_game.cue,order=win?['wait','rush','power']:['power','wait','rush'];
    c=await w.move(c,order[cue.includes('megfeszül')?0:cue.includes('egyenletesen')?1:2]);
  }
  assert.equal(c.side_game.date_winner,win?'palor':'partner');
  const before=await w.call('/api/play/relationship/'+w.a.id);
  assert.deepEqual(before.appointments,[]);
  c=await w.move(c,'prize');
  assert.equal(c.side_game.stage,'date');
  assert.match(sideGameHTML(c.side_game,String),/Hely és időpont egyeztetése/);
  const node=(await w.call('/api/play')).nodes.find(n=>n.id==='n-cafe');
  const draft=chat=>{
    const {slots,based_on}=chat.side_game.date,slot=slots.find(s=>s.id==='este');
    return {text:wagerDateLine(node,slot),conversation_id:chat.id,wager_date:{node_id:node.id,day:slot.day,slot:slot.id,based_on}};
  };
  const list=async()=>(await w.call('/api/play/relationship/'+w.a.id)).appointments;
  return {...w,c,draft,list};
}

test('a change of day or time in the answer is not an agreement',()=>{
  const slot={day:'2026-11-12',id:'este'};
  for(const answer of ['Igen, holnap este.','Igen, ma délután.','Igen, ha nem esik.','„Igen”, ezt te mondtad.', '*Bólintok.*'])
    assert.notEqual(wagerReply(answer,slot,slot.day),'accepted');
  assert.equal(wagerReply('Igen, ma este.',slot,slot.day),'accepted');
});

test('a won wager becomes a real date only after agreement, then resurfaces on arrival',async t=>{
  const w=await gymDate(t,true);
  const draft=w.draft(w.c);
  await assert.rejects(w.call('/api/play/talk',{...draft,text:'Változtassunk helyet!'}),/Válassz ismét/);
  w.control.reply.reply='*Elmosolyodom.* Talán, még nem biztos.';
  let c=await w.call('/api/play/talk',draft);
  assert.deepEqual(await w.list(),[]);
  assert.equal(c.side_game.stage,'date');
  const fresh=w.draft(c);
  await assert.rejects(w.call('/api/play/talk',draft),/fogadás közben/);
  w.control.reply.reply='Áll a randi! *Rád kacsintok.*';
  c=await w.call('/api/play/talk',fresh);
  assert.match(w.requests.at(-1).user,/SZKANDER UTÁNI RANDI/);
  assert.equal(c.side_game.booked,true);
  const [booked]=await w.list();
  assert.equal(booked.source,'gym_palor');
  assert.equal(booked.upcoming,true);
  await assert.rejects(w.call('/api/play/talk',fresh),/fogadás közben/);
  assert.equal((await w.list()).length,1);
  await w.end(c);
  w.setNow('2026-11-12T18:05:00');
  await w.greet();
  assert.match(w.requests.at(-1).user,/SZKANDERVISSZAVÁGÓ.*Palor nyert/);
  assert.equal((await w.list())[0].upcoming,false);
});

test('a partner winning the wager and explicitly agreeing books once, and undo retracts only his date',async t=>{
  const w=await gymDate(t,false);
  w.control.reply.reply='Igen, jó nekem.';
  const c=await w.call('/api/play/talk',w.draft(w.c));
  assert.equal((await w.list())[0].source,'gym_partner');
  const original=await w.call('/api/play/conversations/'+c.id+'/turn',{action:'undo',expected_reply_id:c.last_turn.reply_id,request_key:'undo-szkander'});
  assert.deepEqual(await w.list(),[]);
  w.control.reply.reply='„Igen”, ezt te mondtad. *Bólintok.*';
  const unclear=await w.call('/api/play/talk',w.draft(original));
  assert.deepEqual(await w.list(),[]);
  assert.equal(unclear.side_game.stage,'date');
  w.control.reply.reply='Most nem.';
  const no=await w.call('/api/play/talk',w.draft(unclear));
  assert.equal(no.side_game.stage,'start');
  assert.deepEqual(await w.list(),[]);
});

test('truck stop mirror challenge reverses the sequence and has a playable loser branch',async t=>{
  const w=await setup(t,'Kamionparkoló');
  w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run(
    'play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:'truck_stop'}));
  let c=await w.move(await w.greet(),'reverse');
  for(let turn=0;turn<3;turn++){
    const card=c.side_game;
    const expected=card.pattern.split(' → ').reverse().join(' → ');
    assert.equal(card.pattern.split(' → ').length,turn+2);
    const options=card.actions.filter(a=>a.key.startsWith('echo'));
    assert.equal(new Set(options.map(a=>a.label)).size,3);
    assert.equal(options.filter(a=>a.label===expected).length,1);
    c=await w.move(c,options.find(a=>turn===0?a.label===expected:a.label!==expected).key);
  }
  assert.equal(c.side_game.score,'1 – 2');
  assert.match(c.side_game.cue,/másik oldal nyert/);
  assert.match(c.side_game.actions[0].text,/kérdésed/);
});

test('home party invites just current speakers and gives every guest his own round',async t=>{
  const w=await setup(t,'Próba családi ház');
  let c=await w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id]});
  assert.equal(c.side_game.venue,'home');
  assert.equal(c.side_game.guests,[w.a.name,w.b.name].join(', '));
  c=await w.move(c,'look');
  assert.equal(c.side_game.stage,'play');
  assert.match(c.side_game.cue,/Aladár/);
  c=await w.move(c,'move');assert.match(c.side_game.cue,/Béla/);
  c=await w.move(c,'look');assert.equal(c.side_game.stage,'finish');
  assert.deepEqual(c.participants.map(p=>p.id),[w.a.id,w.b.id]);
  assert.equal((await w.move(c,'host')).side_game.stage,'start');
});

test('two clues in the reeds unlock an invitation to an actual child location, without travelling',async t=>{
  const w=await setup(t,'Nádas',true);
  let c=await w.move(await w.greet(),'trail');
  const left=()=>c.side_game.cue.includes('balra');
  const first=c.side_game.cue;
  c=await w.move(c,left()?'right':'left');assert.equal(c.side_game.cue,first);
  c=await w.move(c,left()?'left':'right');assert.equal(c.side_game.score,'1 / 2');
  c=await w.move(c,left()?'left':'right');assert.equal(c.side_game.stage,'finish');
  assert.equal(c.side_game.actions.find(a=>a.key==='travel').destination,'n-hide');
  assert.equal((await w.call('/api/play/map-presence')).node_id,'n-cafe');
});
