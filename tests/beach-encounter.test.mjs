import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {livingWorld} from './helpers/living-world.mjs';
import {BEACH_LINES as L} from '../app/play/beach-encounter.mjs';

async function setup(t){
  const w=await livingWorld(t,{playRandom:()=>0.99});
  const file=path.join(w.dataDir,'location-canvas.json');
  const canvas=JSON.parse(await fs.readFile(file,'utf8'));
  canvas.revisions[0].state.nodes[0].parent_id='town';
  canvas.revisions[0].state.nodes.push({id:'town',name:'Teszt város',kind:'town',parent_id:null,placed:true,archived:false});
  await fs.writeFile(file,JSON.stringify(canvas));
  w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('play:outdoor-venue:'+w.cafe.id,JSON.stringify({style:'shore'}));
  await w.call('/api/play/settings',{adult:true});
  w.greet=(cid=w.a.id)=>w.call('/api/play/talk',{character_id:cid,channel:'in_person',opener:true});
  return w;
}

for(const [branch,callback,cue] of [
  ['pair',/Múltkor kettesben/,/felvetés nem igazol elfogadást/],
  ['company',/marasztaltam a társaságot/,/nevezne egy helyet jónak/],
  ['decline',/Jó újra látni/,/ne kínáld újra/],
  ['other',/Örülök, hogy összefutottunk/,/ne versengj/],
])test('actual Play preserves '+branch+' after goodbye and across a next-day return',async t=>{
  const w=await setup(t);
  let chat=await w.greet();
  assert.equal(chat.choices[0],L.challenge);
  chat=await w.turn(chat,L[branch]);
  assert.match(w.requests.at(-1).user,cue);
  await w.turn(chat,'Én most indulok. Jó volt látni téged.');
  await w.end(chat);
  w.setNow('2026-11-13T10:00:00');
  const returned=await w.greet();
  assert.match(returned.choices[0],callback);
  assert.match(w.requests.at(-1).user,cue);
  assert.ok(w.requests.at(-1).user.includes(JSON.stringify(L[branch])));
  const stranger=await w.greet(w.b.id);
  assert.equal(stranger.choices[0],L.challenge);
  assert.doesNotMatch(w.requests.at(-1).user,/KORÁBBI HELYSZÍNI TALÁLKOZÁS/);
});

test('the opening develops into teasing and a personal admission; return reverses the invitation',async t=>{
  const w=await setup(t);
  let chat=await w.greet();
  assert.match(w.requests.at(-1).user,/A LEGJOBB HELY/);
  chat=await w.turn(chat,chat.choices[0]);
  assert.ok(chat.choices.includes(L.tease));
  chat=await w.turn(chat,L.tease);
  assert.ok(chat.choices.includes(L.spark));
  chat=await w.turn(chat,L.spark);
  assert.ok(chat.choices.includes(L.pair)&&chat.choices.includes(L.decline));
  assert.match(w.requests.at(-1).user,/most te vállalj/);
  await w.end(chat);
  w.setNow('2026-11-13T10:00:00');
  const returned=await w.greet();
  assert.match(returned.choices[0],/Most te jössz/);
  await w.turn(returned,returned.choices[0]);
  assert.equal(w.app.db.prepare("SELECT kind FROM play_venue_lines ORDER BY rowid DESC LIMIT 1").get().kind,'beach_spark');
});

test('undo removes the unused branch, free speech stays free and phone gets no beach direction',async t=>{
  const w=await setup(t);
  let chat=await w.greet();
  chat=await w.turn(chat,L.tease);
  chat=await w.turn(chat,L.other);
  await w.call('/api/play/conversations/'+chat.id+'/turn',{action:'undo',expected_reply_id:chat.last_turn.reply_id,request_key:'undo-beach-other'});
  await w.turn(chat,'Nem azt mondtam, hogy „'+L.pair+'”');
  await w.end(chat);
  const returned=await w.greet();
  assert.match(returned.choices[0],/fejlődött az idegenvezetésed/);
  assert.doesNotMatch(w.requests.at(-1).user,/Palor kettesben szeretett volna/);
  await w.start('phone');
  assert.doesNotMatch(w.requests.at(-1).user,/PARTI TALÁLKOZÁS/);
});

test('a private branch is not a shared group memory; shared company is remembered only by its witnesses',async t=>{
  const w=await setup(t);
  let chat=await w.greet();
  await w.turn(chat,L.spark);
  await w.end(chat);
  let group=await w.call('/api/play/group-talk',{opener:true,character_ids:[w.a.id,w.b.id]});
  assert.doesNotMatch(w.requests.at(-1).user,/KORÁBBI HELYSZÍNI TALÁLKOZÁS/);
  group=await w.turn(group,L.company);
  await w.end(group);
  const b=await w.greet(w.b.id);
  assert.match(b.choices[0],/marasztaltam a társaságot/);
  const c=await w.greet(w.c.id);
  assert.equal(c.choices[0],L.challenge);
});
