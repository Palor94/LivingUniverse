import test from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld,entry} from './helpers/living-world.mjs';
import {featuredIds,featuredKey} from '../app/public/play-featured-cast.js';
import {createMockProvider} from '../app/world-ai.mjs';
import {smsHistory} from './helpers/sms-history.mjs';

const actor=featuredIds.find(id=>featuredKey(id)==='marko');
async function setup(t){
  const w=await livingWorld(t),{db,worldEngine}=w.app;
  db.prepare('INSERT INTO characters(id,name,biography,created_at) VALUES(?,?,?,?)')
    .run(actor,'Teszt Dániel','Nem: férfi.',new Date().toISOString());
  db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+actor,
    JSON.stringify({version:1,values:{goals:entry('Beszélgetni.')},history:[],proposals:[]}));
  worldEngine.internals.setLevel(actor,w.palor.id,2,{reason:'test',actor:'test'});
  await w.call('/api/world-engine/places',{character_id:actor,location_id:w.cafe.id,role:'home'});
  // The fixture registered a new actor after the initial travel cached the cast.
  worldEngine.internals.meetable();
  return w;
}

test('the actor uses his own address history even after a rename, in person and by phone',async t=>{
  const w=await setup(t);
  await w.call('/api/play/settings',{adult:true,reply_guard:'off',palor_suggestions:'inline'});
  for(const channel of ['in_person','phone']){
    w.control.reply={reply:'Doktorkám, itt vagyok.',beat:'talk'};
    const c=await w.call('/api/play/talk',{character_id:actor,channel,text:'Hogy vagy?'});
    assert.equal(c.lines.at(-1).text,'Doki, itt vagyok.');
    w.control.reply={reply:'Na, professzor úr, mesélj még!',beat:'talk'};
    const r=await w.turn(c,'Megjöttem.');
    assert.equal(r.lines.at(-1).text,'Na, mesélj még!');
    assert.match(w.requests.at(-1).user,/semmilyen becézést/);
  }
});

test('a whisper to Palor uses only that speaker’s earlier private replies and keeps the original player words',async t=>{
  const w=await setup(t);
  const group=await w.call('/api/play/group-talk',{opener:true,character_ids:[actor,w.a.id]});
  const send=(recipient,request_id)=>w.call('/api/play/aside',{conversation_id:group.id,recipient,request_id,
    anchor:group.lines.at(-1).id,words:'Hallod, doktorkám?'});
  const n=w.requests.length;
  w.control.reply={reply:'Doktorkám, itt vagyok.'};
  assert.equal((await send(actor,'request-1')).reply,'Doki, itt vagyok.');
  assert.match(w.requests.at(-1).user,/megszólítás nélkül/);
  assert.equal((await send(actor,'request-2')).reply,'Itt vagyok.');
  assert.equal((await send(actor,'request-2')).reply,'Itt vagyok.');
  assert.equal((await send(w.a.id,'request-3')).reply,w.control.reply.reply);
  assert.doesNotMatch(w.requests.at(-1).user,/Palorhoz általában/);
  assert.equal(w.requests.length,n+3);
  const saved=w.app.db.prepare('SELECT * FROM play_asides WHERE request_id=?').get('request-1');
  assert.equal(saved.words,'Hallod, doktorkám?');
  assert.equal(saved.reply,'Doki, itt vagyok.');
});

for(const invite of [false,true])test('an autonomous '+(invite?'invitation':'message')+' avoids repeating a recent address to Palor',async t=>{
  const w=await setup(t),{db,worldEngine}=w.app;
  const old='Doki, nézd meg a képet!';
  db.prepare('INSERT INTO world_messages(id,from_character_id,text,world_day,created_at) VALUES(?,?,?,?,?)')
    .run('older',actor,old,'2026-11-11',new Date('2026-11-11T12:00:00').toISOString());
  smsHistory(db,actor,'2026-11-12');
  const text='Doktorkám, eljössz ma este kávézni?';
  const mock=createMockProvider(req=>{
    w.requests.push(req);
    return {intention:'Pihenek.',location_id:w.cafe.id,...(invite?
      {invite_palor:{location_id:w.cafe.id,slot:'este',text}}:{message_to_palor:text})};
  });
  const provider=w.opts.worldProvider,original=provider.complete;
  provider.complete=req=>req.system.includes('szimulációjában')?mock.complete(req):original(req);
  worldEngine.internals.invitationAvailable=()=>true;
  await worldEngine.simulateDay('2026-11-12',{id:'reggel',label:'reggel'});
  assert.equal(w.requests.filter(r=>r.user.includes('Palorhoz általában')).length,1);
  const messages=db.prepare('SELECT text FROM world_messages WHERE from_character_id=? ORDER BY rowid').all(actor);
  assert.deepEqual(messages.map(x=>x.text),[old,'Eljössz ma este kávézni?']);
  assert.equal(db.prepare('SELECT count(*) n FROM play_appointments WHERE character_id=?').get(actor).n,Number(invite));
});
