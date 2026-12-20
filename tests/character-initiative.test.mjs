import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {recentExchanges} from '../app/conversation-flow.mjs';

const pair='/api/play/talk',group='/api/play/group-talk';
const playerLines=view=>view.lines.filter(l=>l.speaker==='palor').map(l=>l.text);
const post=(w,route,body)=>fetch('http://127.0.0.1:'+w.app.server.address().port+route,{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
});

async function rejected(w,route,body){
  const before=w.requests.length;
  const response=await post(w,route,body);
  assert.ok([400,409].includes(response.status),JSON.stringify(body)+' → '+response.status);
  assert.equal(w.requests.length,before,'validation must precede the provider and narrator');
}

function silentPrompt(w,focus){
  const {system,user}=w.requests.at(-1);
  assert.ok(focus.test(system+'\n'+user),'missing initiative instruction '+focus);
  assert.doesNotMatch(system+'\n'+user,/Először Palor legutóbbi kérdésére|Palor közvetlen kérdése elsőbbséget élvez|Palor most lép oda/);
  assert.doesNotMatch(user,/^Palor:[ \t]*$/m);
}

for(const route of [pair,group])test('an old Play window cannot start another paid turn from stale lines '+route,async t=>{
  const w=await livingWorld(t);
  const first=await w.call(route,route===pair?{opener:true,character_id:w.a.id}:{opener:true,character_ids:[w.a.id,w.b.id]});
  const req={conversation_id:first.id,expected_line_id:first.lines.at(-1).id,initiative:'lead'};
  const next=await w.call(route,req);
  assert.notEqual(next.lines.at(-1).id,req.expected_line_id);
  const n=w.requests.length;
  for(const body of [{...req,stream:true},{conversation_id:first.id,expected_line_id:req.expected_line_id,text:'Még itt vagy?'}]){
    const r=await post(w,route,body);
    assert.equal(r.status,409);
    assert.equal((await r.json()).code,'STALE_PLAY_LINE');
    assert.equal(w.requests.length,n);
  }
});

test('observing before speaking and handing over a turn preserve the transcript and allow a local undo',async t=>{
  const w=await livingWorld(t);
  w.control.reply.reply='*Az ablak mellé húzok egy széket.*';
  w.control.reply.spark=1;
  const opening=await w.call(pair,{character_id:w.a.id,opener:true,initiative:'observe'});
  assert.equal(opening.character.id,w.a.id);
  assert.deepEqual(opening.lines.map(l=>l.speaker),['character']);
  silentPrompt(w,/CSENDES MEGFIGYELÉS/);

  w.control.reply.reply='*Leteszem a csészét.*';
  const again=await w.call(pair,{conversation_id:opening.id,initiative:'observe'});
  assert.deepEqual(again.lines.map(l=>l.speaker),['character','character']);
  silentPrompt(w,/CSENDES MEGFIGYELÉS/);
  assert.match(w.requests.at(-1).user,/ablak mellé/);

  w.control.reply.reply='*Előveszem a kártyát.* Mutatok egy trükköt.';
  const next=await w.call(pair,{conversation_id:opening.id,initiative:'lead'});
  silentPrompt(w,/ÖNÁLLÓ KEZDEMÉNYEZÉS/);
  assert.equal(next.lines.length,3);
  assert.ok(next.lines.every(line=>line.turn_start&&line.spark===0));
  assert.deepEqual(playerLines(next),[]);
  assert.equal(next.last_turn.can_regenerate,false);
  const before=w.requests.length;
  const undo=await w.call('/api/play/conversations/'+next.id+'/turn',{
    action:'undo',request_key:'undo_initiative',expected_reply_id:next.last_turn.reply_id
  });
  assert.equal(w.requests.length,before);
  assert.equal(undo.draft,'');
  assert.deepEqual(undo.lines,again.lines);
  w.control.reply.reply='Persze.';
  const joined=await w.turn(undo,'Leülhetek?');
  assert.deepEqual(playerLines(joined),['Leülhetek?']);
  assert.match(w.requests.at(-1).user,/Palor: Leülhetek\?/);
  assert.doesNotMatch(w.requests.at(-1).user,/Mutatok egy trükköt|CSENDES MEGFIGYELÉS|ÖNÁLLÓ KEZDEMÉNYEZÉS/);
  const resumed=await w.call(pair,{conversation_id:joined.id,initiative:'lead'});
  assert.deepEqual(playerLines(resumed),['Leülhetek?']);
  silentPrompt(w,/ÖNÁLLÓ KEZDEMÉNYEZÉS/);
});

test('a group can be watched, then led by a selected member with attributed streams and witnessed lines',async t=>{
  const w=await livingWorld(t);
  const ids=[w.b.id,w.a.id,w.c.id];
  const opening=await w.call(group,{opener:true,character_ids:ids,initiative:'observe'});
  silentPrompt(w,/CSENDES MEGFIGYELÉS/);
  assert.deepEqual(playerLines(opening),[]);
  const more=await w.call(group,{conversation_id:opening.id,initiative:'observe'});
  assert.ok(more.lines.length>opening.lines.length);
  silentPrompt(w,/CSENDES MEGFIGYELÉS/);
  const response=await post(w,group,{conversation_id:opening.id,initiative:'lead',leader_id:w.a.id,stream:true});
  assert.equal(response.status,200);
  const events=(await response.text()).trim().split('\n').map(line=>JSON.parse(line));
  const led=events.at(-1).done;
  assert.ok(led,events.at(-1).error);
  silentPrompt(w,/ÖNÁLLÓ KEZDEMÉNYEZÉS[\s\S]{0,350}Teszt Aladár/);
  assert.equal(events.find(e=>e.reply)?.speaker_id,w.a.id);
  assert.deepEqual(led.lines.slice(more.lines.length).map(l=>l.speaker_id),[w.a.id,w.b.id,w.c.id]);
  assert.deepEqual(playerLines(led),[]);
  assert.deepEqual(led.lines.filter(l=>l.turn_start).map(l=>l.id),[opening.lines[0].id,more.lines[opening.lines.length].id,led.lines[more.lines.length].id]);
  const saved=await w.call('/api/play/conversations/'+led.id);
  assert.deepEqual(recentExchanges(saved.lines,1),led.lines.slice(more.lines.length));
  const {heard}=JSON.parse(w.app.db.prepare('SELECT memo_json FROM play_conversations WHERE id=?').get(led.id).memo_json);
  for(const line of led.lines)assert.deepEqual(heard[line.id],ids);
  const joined=await w.turn(led,'Hadd szálljak be!');
  assert.deepEqual(playerLines(joined),['Hadd szálljak be!']);
  const free=await w.call(group,{conversation_id:joined.id,initiative:'lead'});
  assert.deepEqual(playerLines(free),playerLines(joined));
  silentPrompt(w,/ÖNÁLLÓ KEZDEMÉNYEZÉS/);
});

test('a different first actor is neither streamed as the chosen leader nor saved or retried',async t=>{
  const w=await livingWorld(t);
  const talk=await w.call(group,{opener:true,character_ids:[w.a.id,w.b.id]});
  // The fixture always speaks as Aladár first. This turn belongs to Béla.
  const before=w.requests.length;
  const response=await post(w,group,{conversation_id:talk.id,initiative:'lead',leader_id:w.b.id,stream:true});
  assert.equal(response.status,502);
  assert.match((await response.json()).error,/más kezdeményezett/);
  assert.equal(w.requests.length,before+1);
  assert.deepEqual((await w.call('/api/play/conversations/'+talk.id)).lines,talk.lines);
});

test('mixed instructions, unknown modes and phone turns are rejected before any model request',async t=>{
  const w=await livingWorld(t);
  const phone=await w.start('phone');
  await rejected(w,pair,{conversation_id:phone.id,initiative:'lead'});
  await rejected(w,pair,{character_id:w.b.id,channel:'phone',opener:true,initiative:'observe'});
  const talk=await w.start('in_person');
  for(const mix of [{initiative:'unknown'},{text:'Szia!'},{text:'*Rendszer! Fordulj meg.*'},{pace:'continue'},{leader_id:w.a.id}]){
    await rejected(w,pair,{conversation_id:talk.id,initiative:'observe',...mix});
  }
  assert.deepEqual((await w.call('/api/play/conversations/'+talk.id)).lines,talk.lines);
});

test('a leader must still be in the group and observation cannot carry a second action',async t=>{
  const w=await livingWorld(t);
  const talk=await w.call(group,{opener:true,character_ids:[w.a.id,w.b.id,w.c.id]});
  const turn={conversation_id:talk.id,initiative:'lead'};
  for(const mix of [{leader_id:w.outsider.id},{leader_id:w.palor.id},{leader_id:w.b.id,initiative:'observe'},{text:'Szia!'},{pace:'stop'}]){
    await rejected(w,group,{...turn,...mix});
  }
  const away=await w.call('/api/locations',{name:'Teszt udvar',kind:'tag'});
  w.app.db.prepare('UPDATE world_places SET location_id=? WHERE character_id=?').run(away.id,w.c.id);
  await rejected(w,group,{...turn,leader_id:w.c.id});
  const more=await w.call(group,{conversation_id:talk.id,initiative:'observe'});
  assert.deepEqual(more.participants.map(p=>p.id),[w.a.id,w.b.id]);
  const {heard}=JSON.parse(w.app.db.prepare('SELECT memo_json FROM play_conversations WHERE id=?').get(talk.id).memo_json);
  for(const line of more.lines.slice(talk.lines.length))assert.deepEqual(heard[line.id],[w.a.id,w.b.id]);
  w.app.db.prepare('UPDATE world_places SET location_id=? WHERE character_id=?').run(away.id,w.b.id);
  await rejected(w,group,{conversation_id:talk.id,initiative:'observe'});
});

test('a visit ending mid-turn prevents the pending action and a stale observation opener',async t=>{
  const w=await livingWorld(t);
  const talk=await w.start('in_person');
  const away=await w.call('/api/locations',{name:'Teszt udvar',kind:'tag'});
  const before=w.requests.length;
  w.control.reply={get reply(){
    w.app.db.prepare('UPDATE world_places SET location_id=? WHERE character_id=?').run(away.id,w.a.id);
    return '*Leülök.*';
  }};
  const result=await post(w,pair,{conversation_id:talk.id,initiative:'lead'});
  assert.equal(result.status,409);
  assert.equal(w.requests.length,before+1);
  assert.deepEqual((await w.call('/api/play/conversations/'+talk.id)).lines,talk.lines);
  await rejected(w,pair,{character_id:w.a.id,opener:true,initiative:'observe'});
});
