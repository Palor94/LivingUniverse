import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';

// livingWorld starts a real HTTP server with a temporary catalogue and mock AI.
// Keep the initial room ID so the world schedule and Palor start together.
async function hospital(t,{shower=false}={}){
  const origin=shower?'Öltöző':'Referáló',label=shower?'Zuhanyzó':'Orvosi szoba';
  const w=await livingWorld(t,{placeName:origin,playRandom:()=>.99}),db=w.app.db;
  const file=path.join(w.dataDir,'location-canvas.json'),tree=JSON.parse(await fs.readFile(file,'utf8'));
  const nodes=tree.revisions[0].state.nodes,source=nodes[0];
  const add=async(id,name,parent_id)=>{
    const loc=await w.call('/api/locations',{kind:'tag',name});
    nodes.push({...source,id,name,parent_id,source_id:loc.id,order:nodes.length});
    return loc;
  };
  await add('town','Tesztváros',null);
  await add('hospital','Kórház','town');
  source.parent_id='hospital';
  const target=await add('destination',label,shower?source.id:'hospital');
  await fs.writeFile(file,JSON.stringify(tree));
  const here=()=>w.call('/api/play/map-presence');
  const read=v=>w.call('/api/play/conversations/'+v.id);
  const frame=line=>JSON.parse(db.prepare('SELECT state_json FROM play_line_frames WHERE line_id=?').get(line.id).state_json);
  const picture=line=>db.prepare('SELECT description FROM play_line_picture WHERE line_id=?').get(line.id).description;
  const reply=(text,extra={})=>{w.control.reply={...w.control.reply,reply:text,...extra};};
  const invite=async()=>{
    reply(shower?'*Az ajtóra mutatok.* Gyere velem zuhanyozni!':'Itt nagy a zaj. Menjünk át az orvosi szobába!');
    const v=await w.start('in_person','Beszélgessünk egy kicsit.');
    assert.equal(v.mode,'normal');
    assert.equal(v.location_id,w.cafe.id);
    assert.deepEqual(v.room_offer,{node_id:'destination',label,shower});
    assert.deepEqual((await read(v)).room_offer,v.room_offer);
    assert.equal((await here()).node_id,source.id);
    return v;
  };
  const assertAt=async(moved)=>{
    const presence=await here(),id=moved?target.id:w.cafe.id;
    assert.equal(presence.node_id,moved?'destination':source.id);
    assert.equal(presence.people.find(p=>p.id===w.a.id).location_id,id);
    assert.equal(presence.people.find(p=>p.id===w.b.id).location_id,w.cafe.id);
    const place=await w.call('/api/play/place/'+presence.node_id+'?preview=1');
    assert.ok(place.people.some(p=>p.id===w.a.id));
  };
  return {...w,db,origin,label,source,target,invite,read,reply,frame,picture,assertAt};
}

test('a plain yes moves only the pair, preserving the source line and the destination snapshot through undo',async t=>{
  const w=await hospital(t),first=await w.invite(),before=w.requests.length;
  const original=w.frame(first.lines.at(-1));
  w.reply('*Becsukom az ajtót.* Itt nyugodtan beszélhetünk.',{
    body:{people:[{name:'Palor',posture:'ül',relative:'mögötte',where:'régi szék',quote:'Igen.'}]}
  });
  const v=await w.turn(first,'Igen.');
  assert.equal(w.requests.length,before+1);
  assert.equal(v.id,first.id);
  assert.equal(v.status,'open');
  assert.equal(v.location_id,w.target.id);
  assert.equal(v.room_move.node_id,'destination');
  assert.equal(v.room_move.from_id,w.source.id);
  assert.equal(v.room_move.shower,false);
  assert.ok(!v.room_offer);
  await w.assertAt(true);
  assert.match(w.requests.at(-1).user,/HELYSZÍNVÁLTÁS MEGTÖRTÉNT.*Orvosi szoba/u);
  assert.deepEqual(w.frame(first.lines.at(-1)),original);
  const [yes,answer]=v.lines.slice(-2);
  assert.equal(w.frame(yes).location_id,w.cafe.id);
  assert.match(w.picture(yes),/Referáló/);
  assert.equal(w.frame(answer).location_id,w.target.id);
  assert.match(w.picture(answer),/Orvosi szoba/);
  assert.doesNotMatch(w.picture(answer),/Referáló/);
  const capture=async line=>(await w.app.playMode.prompts({character_id:w.a.id,conversation_id:v.id,
    location_id:w.target.id,line_id:line.id})).scene.capture;
  const then=await capture(yes),now=await capture(answer);
  assert.equal(then.location_id,w.cafe.id);
  assert.match(then.place,/Referáló/);
  assert.equal(now.location_id,w.target.id);
  assert.match(now.place,/Orvosi szoba/);
  assert.equal(now.description,w.picture(answer));
  assert.equal(then.description,w.picture(yes));
  assert.equal((await w.read(v)).picture_description,v.picture_description);
  assert.equal(v.body.people.find(p=>p.id===w.a.id).where,w.label);
  assert.equal(v.body.people.find(p=>p.id===w.palor.id).posture,'áll');
  assert.doesNotMatch(v.picture_description,/mögötte|régi szék/);
  assert.ok(!v.clothing.people.some(p=>p.undressing));
  const saved=w.frame(answer);
  const undone=await w.call('/api/play/conversations/'+v.id+'/turn',{
    action:'undo',expected_reply_id:v.last_turn.reply_id,request_key:'undo-medical-room-arrival'
  });
  assert.equal(undone.draft,'Igen.');
  assert.equal(undone.room_move.undo,true);
  const replay=await w.call('/api/play/conversations/'+v.id+'/turn',{
    action:'undo',expected_reply_id:v.last_turn.reply_id,request_key:'undo-medical-room-arrival'
  });
  assert.deepEqual(replay.room_move,undone.room_move);
  assert.equal(undone.room_move.node_id,w.source.id);
  assert.equal(undone.location_id,w.cafe.id);
  assert.deepEqual(undone.room_offer,first.room_offer);
  assert.equal(undone.lines.at(-1).id,first.lines.at(-1).id);
  assert.deepEqual(w.frame(answer),saved);
  await w.assertAt(false);
  assert.equal(w.requests.length,before+1);
});

test('a shower invitation starts undressing at the destination only, without assuming any particular removal',async t=>{
  const w=await hospital(t,{shower:true}),first=await w.invite();
  w.reply('*A fogasra mutatok.* Itt vagyunk.');
  const v=await w.turn(first,'Igen, menjünk!');
  assert.equal(v.room_move.shower,true);
  assert.equal(v.location_id,w.target.id);
  await w.assertAt(true);
  assert.match(v.picture_description,/Zuhanyzó/);
  assert.match(v.picture_description,/vetkőz/iu);
  const partial=w.frame(v.lines.at(-2)),last=w.frame(v.lines.at(-1));
  assert.equal(partial.location_id,w.cafe.id);
  assert.ok(!partial.clothing.people.some(p=>p.undressing));
  assert.equal(last.location_id,w.target.id);
  const {scene}=await w.app.playMode.prompts({character_id:w.a.id,conversation_id:v.id,
    location_id:w.target.id,line_id:v.lines.at(-1).id});
  assert.match(scene.capture.description,/vetkőz/iu);
  assert.match(scene.capture.place,/Zuhanyzó/);
  for(const id of [w.palor.id,w.a.id]){
    const person=v.clothing.people.find(p=>p.id===id);
    assert.equal(person.undressing,true);
    assert.equal(last.clothing.people.find(p=>p.id===id).undressing,true);
    assert.notEqual(person.coverage.whole_body,'bare');
    assert.ok(!person.items.some(i=>i.state==='removed'));
  }
});

test('declining consumes the invitation and a later yes cannot accept it',async t=>{
  const w=await hospital(t),first=await w.invite();
  w.reply('Rendben, itt is beszélgethetünk.');
  const declined=await w.turn(first,'Nem, maradjunk itt.');
  assert.ok(!declined.room_offer&&!declined.room_move);
  w.reply('Akkor hallgatlak.');
  const later=await w.turn(declined,'Igen.');
  assert.ok(!later.room_move);
  assert.equal(later.location_id,w.cafe.id);
  await w.assertAt(false);
});

test('an expired invitation disappears on read and cannot move either participant',async t=>{
  const w=await hospital(t),first=await w.invite();
  w.db.prepare("UPDATE play_conversations SET memo_json=json_set(memo_json,'$.room_offer.at',?) WHERE id=?")
    .run('2026-11-10T00:00:00.000Z',first.id);
  assert.ok(!(await w.read(first)).room_offer);
  w.reply('Rendben.');
  const v=await w.turn(first,'Igen.');
  assert.ok(!v.room_move);
  assert.equal(v.location_id,w.cafe.id);
  await w.assertAt(false);
});

test('regeneration reapplies the same destination once, without an extra appointment on a repeated revision request',async t=>{
  const w=await hospital(t),first=await w.invite();
  w.reply('Itt nyugodtan beszélhetünk.');
  const old=await w.turn(first,'Igen.'),count=w.requests.length;
  const route='/api/play/conversations/'+old.id+'/turn';
  const intent={request_key:'regen-medical-room-arrival',expected_reply_id:old.last_turn.reply_id,
    action:'regenerate',acknowledge_cost:true};
  w.reply('Idebent sokkal csendesebb.');
  const fresh=await w.call(route,intent);
  assert.notEqual(fresh.last_turn.reply_id,old.last_turn.reply_id);
  assert.equal(fresh.lines.at(-1).text,'Idebent sokkal csendesebb.');
  assert.equal(fresh.room_move.node_id,'destination');
  assert.equal(w.frame(fresh.lines.at(-2)).location_id,w.cafe.id);
  assert.equal(w.frame(fresh.lines.at(-1)).location_id,w.target.id);
  const replay=await w.call(route,intent);
  assert.equal(replay.last_turn.reply_id,fresh.last_turn.reply_id);
  assert.deepEqual(replay.room_move,fresh.room_move);
  assert.equal(w.requests.length,count+1);
  const active=w.db.prepare("SELECT COUNT(*) AS n FROM play_appointments WHERE character_id=? AND location_id=? AND status='accepted'")
    .get(w.a.id,w.target.id);
  assert.equal(active.n,1);
  await w.assertAt(true);
});

test('later independent travel prevents an old room undo from relocating Palor or retracting the accepted turn',async t=>{
  const w=await hospital(t),first=await w.invite();
  w.reply('Itt nyugodtan beszélhetünk.');
  const v=await w.turn(first,'Igen.');
  await w.call('/api/play/travel',{node_id:w.source.id,instant:true});
  const before=await w.call('/api/play/map-presence');
  assert.equal(before.node_id,w.source.id);
  const response=await fetch('http://127.0.0.1:'+w.app.server.address().port+'/api/play/conversations/'+v.id+'/turn',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'undo',expected_reply_id:v.last_turn.reply_id,request_key:'undo-after-separate-trip'})
  });
  assert.equal(response.status,409,await response.text());
  assert.equal((await w.call('/api/play/map-presence')).node_id,before.node_id);
  assert.equal((await w.read(v)).lines.at(-1).id,v.last_turn.reply_id);
});
