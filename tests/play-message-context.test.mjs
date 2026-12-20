import {test} from 'node:test';
import assert from 'node:assert/strict';
import {livingWorld} from './helpers/living-world.mjs';
import {smsHistory} from './helpers/sms-history.mjs';
import {messageContext,greetingOnly} from '../app/play/message-context.mjs';
import {createMockProvider} from '../app/world-ai.mjs';

const day='2026-11-12',at=new Date(day+'T10:00:00');
async function setup(t){
  const w=await livingWorld(t),{db,worldEngine}=w.app;
  const cid=w.a.id;
  const one=(s,...args)=>db.prepare(s).get(...args);
  const run=(s,...args)=>db.prepare(s).run(...args);
  const reason=()=>messageContext(one,cid,day,at);
  worldEngine.internals.setLevel(cid,w.palor.id,3,{reason:'test',actor:'test'});
  const simulate=async(callback)=>{
    const mock=createMockProvider(req=>callback(req));
    const provider=w.opts.worldProvider,original=provider.complete;
    provider.complete=req=>req.system.includes('szimulációjában')?mock.complete(req):original(req);
    try{return await worldEngine.simulateDay(day,{id:'reggel',label:'reggel'});}
    finally{provider.complete=original;}
  };
  return {w,cid,one,run,reason,simulate,db};
}

test('only an accepted, upcoming shared appointment can prompt a reminder and never a new invitation',async t=>{
  const {w,cid,run,reason}=await setup(t);
  run("INSERT INTO play_appointments VALUES('a',?,?,?,'este','invited','2026-11-11T09:00:00Z')",cid,w.cafe.id,day);
  assert.equal(reason(),null);
  run("UPDATE play_appointments SET status='accepted'");
  assert.equal(reason().invite,false);
  run("INSERT INTO world_messages(id,from_character_id,text,world_day,created_at) VALUES('inv',?,'Meghívó','2026-11-11','2026-11-11T09:00:00Z')",cid);
  assert.equal(reason(),null);
  run("INSERT INTO play_invitations VALUES('a','inv','2026-11-11T09:00:00Z')");
  assert.match(reason().reason,/elfogadott találkozó/);
  run("UPDATE play_appointments SET status='withdrawn'");
  assert.equal(reason(),null);
  run("UPDATE play_appointments SET status='accepted',world_day='2026-11-11'");
  assert.equal(reason(),null);
});

test('a due, unfulfilled promise may outlive the short window but not its evidence',async t=>{
  const {db,cid,run,reason}=await setup(t);
  const {id}=smsHistory(db,cid,'2026-11-02');
  assert.equal(reason(),null);
  const when='2026-11-02T09:00:00Z';
  run("INSERT INTO world_threads VALUES('p',?,'character','Hozom a könyvet.',?,'open',?,NULL,?,?,NULL)",cid,day,id,when,when);
  assert.match(reason().reason,/könyvet/);
  run("UPDATE world_threads SET status='kept'");
  assert.equal(reason(),null);
  run("UPDATE world_threads SET status='open'");
  run('UPDATE play_conversations SET rewound_at=?',at.toISOString());
  assert.equal(reason(),null);
});

test('recheck at commit if the player rewinds the source while the provider is answering',async t=>{
  const {db,cid,run,reason,simulate,one}=await setup(t);
  const {id}=smsHistory(db,cid,day);
  assert.ok(reason());
  let seen=0;
  await simulate(req=>{
    if(req.user.includes('A legutóbbi kétoldalú')){
      seen++;
      run("UPDATE play_conversations SET rewound_at=? WHERE id=?",at.toISOString(),id);
    }
    return {intention:'Olvasok.',message_to_palor:'Elkészültem a könyvvel, hozhatom?'};
  });
  assert.equal(seen,1);
  assert.equal(one('SELECT count(*) n FROM world_messages').n,0);
});

test('an accepted appointment cannot bypass the wait after two unanswered messages',async t=>{
  const {w,cid,run,reason,simulate,one}=await setup(t);
  for(const d of ['10','11'])run("INSERT INTO world_messages(id,from_character_id,text,world_day,created_at) VALUES(?,?,'Várok.',?,?)",
    d,cid,'2026-11-'+d,'2026-11-'+d+'T08:00:00.000Z');
  run("INSERT INTO play_appointments VALUES('a',?,?,?,'este','accepted','2026-11-11T10:00:00Z')",cid,w.cafe.id,day);
  assert.ok(reason());
  await simulate(()=>({intention:'Olvasok.',message_to_palor:'Az esti találkozóhoz hozom a könyvet.',invite_palor:{location_id:w.cafe.id,slot:'este',text:'Látlak este?'}}));
  assert.equal(one('SELECT count(*) n FROM world_messages').n,2);
  assert.equal(one('SELECT count(*) n FROM play_invitations').n,0);
});

test('empty greetings do not consume the shared reason',async t=>{
  for(const s of ['Szia Palor!','Hogy vagy?','Helló, mi újság veled?','Szia, Doki!'])assert.equal(greetingOnly(s),true);
  assert.equal(greetingOnly('Szia! Mikor hozhatom vissza a könyvedet?'),false);
  const {db,cid,reason,simulate,one}=await setup(t);
  smsHistory(db,cid,day);
  await simulate(()=>({intention:'Olvasok.',message_to_palor:'Szia Palor!'}));
  assert.equal(one('SELECT count(*) n FROM world_messages').n,0);
  assert.ok(reason());
});
