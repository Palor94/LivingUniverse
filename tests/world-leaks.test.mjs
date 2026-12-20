import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {installWorldSocial,leakChance,LEAK_BASE,LEAK_MAX,MAX_TOLD} from '../app/world-social.mjs';

// Synthetic world (2026-12-02 leaks): Palor confides in Ádám one-to-one; Ádám meets others later.
function world(){
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE characters(id TEXT PRIMARY KEY,name TEXT);
    CREATE TABLE world_events(id TEXT PRIMARY KEY,world_day TEXT,kind TEXT,status TEXT,title TEXT,summary TEXT,payload_json TEXT,created_at TEXT,rewound_at TEXT);
    CREATE TABLE character_memories(id TEXT PRIMARY KEY,character_id TEXT,text TEXT,status TEXT,created_at TEXT,reason TEXT)`);
  const one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),run=(s,...a)=>db.prepare(s).run(...a);
  let tick=0;const now=()=>new Date(Date.UTC(2026,11,2,10,0,tick++));
  const remember=(cid,text,eventId)=>{const id=randomUUID();run('INSERT INTO character_memories VALUES(?,?,?,?,?,?)',id,cid,text,'approved',now().toISOString(),'Világmotor esemény '+eventId);return id;};
  const ids={};for(const n of ['Palor','Ádám','Béla','Csaba']){ids[n]=randomUUID();run('INSERT INTO characters VALUES(?,?)',ids[n],n);}
  const event=(title,people,payload={},day='2026-12-01')=>{const id=randomUUID();run('INSERT INTO world_events VALUES(?,?,?,?,?,?,?,?,NULL)',id,day,'meeting','applied',title,title+' (összefoglaló)',JSON.stringify({character_ids:people.map(n=>ids[n]),...payload}),now().toISOString());return id;};
  const confide=(title,extra={},day='2026-12-01')=>event(title,['Ádám'],{with_palor:true,private:true,private_reason:'agreement',...extra},day);
  const meet=(names,day='2026-12-02')=>{const id=event('Találkozó',names,{},day);return {id,character_ids:names.map(n=>ids[n])};};
  const social=installWorldSocial({db,one,all,run,remember,now});
  return {db,one,all,run,ids,event,confide,meet,social,now};
}
const always=()=>1;

test('a confidence leaks once, to one listener, with a memory for both, never further',()=>{
  const w=world();
  const secret=w.confide('Palor elárulta, hogy fél a víztől');
  const told=w.social.spread([w.meet(['Ádám','Béla'])],'2026-12-02',{palorId:w.ids.Palor,leak:always});
  const leak=told.find(t=>t.leak);assert.ok(leak,'leaked');assert.equal(leak.from,w.ids.Ádám);assert.equal(leak.to,w.ids.Béla);
  const bela=w.all('SELECT text FROM character_memories WHERE character_id=?',w.ids.Béla).map(r=>r.text).join('\n');
  assert.match(bela,/Ádám elmondta nekem \(2026-12-02\), pedig Palor bizalmasan mondta neki/);
  const adam=w.all('SELECT text FROM character_memories WHERE character_id=?',w.ids.Ádám).map(r=>r.text).join('\n');
  assert.match(adam,/Továbbadtam, amit Palor bizalmasan mondott nekem .*Akinek elmondtam: Béla/);
  // Not twice by the same man, and Béla never passes it on.
  const again=w.social.spread([w.meet(['Ádám','Csaba']),w.meet(['Béla','Csaba'])],'2026-12-03',{palorId:w.ids.Palor,leak:always});
  assert.ok(!again.some(t=>t.event_id===secret),'one step, once');
  assert.equal(w.all('SELECT count(*) n FROM world_leaks')[0].n,1);
});

test('never leaks: intimate, own secret routine, old events without a reason, group talks, same day, no leak function',()=>{
  const w=world();
  w.confide('Intim',{intimate:true});
  w.confide('Titkos rutin',{private_reason:'hidden_routine'});
  w.confide('Régi',{private_reason:undefined});
  w.event('Csoportos',['Ádám','Csaba'],{with_palor:true,private:true,private_reason:'agreement'});
  w.confide('Ma történt',{},'2026-12-02');
  assert.ok(!w.social.spread([w.meet(['Ádám','Béla'])],'2026-12-02',{palorId:w.ids.Palor,leak:always}).some(t=>t.leak));
  const x=world();x.confide('Bizalmas');
  assert.ok(!x.social.spread([x.meet(['Ádám','Béla'])],'2026-12-02',{palorId:x.ids.Palor}).some(t=>t.leak),'no leak function, no leak');
  assert.ok(!x.social.spread([x.meet(['Ádám','Béla'])],'2026-12-02',{palorId:x.ids.Palor,leak:()=>0}).some(t=>t.leak),'zero chance');
});

test('at most one leak per round and the round cap holds',()=>{
  const w=world();
  for(let i=0;i<3;i++)w.confide('Bizalmas '+i);
  const told=w.social.spread([w.meet(['Ádám','Béla']),w.meet(['Ádám','Csaba'])],'2026-12-02',{palorId:w.ids.Palor,leak:always});
  assert.equal(told.filter(t=>t.leak).length,1);assert.ok(told.length<=MAX_TOLD);
});

test('leakChance: base, nature and scores, clamped; a middling chance leaks sometimes',()=>{
  const p=v=>({values:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,{value:x}]))});
  assert.equal(leakChance(),LEAK_BASE);
  assert.ok(leakChance({profile:p({expressiveness:9,agreeableness:2}),scores:{resentment:5}})>LEAK_BASE);
  assert.ok(leakChance({profile:p({expressiveness:9,agreeableness:1}),scores:{resentment:9}})<=LEAK_MAX);
  assert.equal(leakChance({scores:{loyalty:8},reason:'agreement'}),0);
  const run=()=>{const w=world();w.confide('Bizalmas');return w.social.spread([{id:'m1',character_ids:[w.ids.Ádám,w.ids.Béla]}],'2026-12-02',{palorId:w.ids.Palor,leak:()=>0.5}).some(t=>t.leak);};
  const outcomes=Array.from({length:40},run);
  assert.ok(outcomes.includes(true)&&outcomes.includes(false),'a 50% chance is neither always nor never');
});

test('prompt lines and reveal keys',()=>{
  const w=world();w.confide('Palor elárulta, hogy fél a víztől');
  w.social.spread([w.meet(['Ádám','Béla'])],'2026-12-02',{palorId:w.ids.Palor,leak:always});
  assert.match(w.social.leakPromptLine(w.ids.Béla),/^TUDSZ VALAMIRŐL.*Kitől tudod: Ádám/);
  assert.match(w.social.leakPromptLine(w.ids.Ádám),/^TE ADTAD TOVÁBB.*Akinek elmondtad: Béla/);
  assert.equal(w.social.leakPromptLine(w.ids.Csaba),'');
  const ask=w.social.revealInstruction(w.ids.Béla);assert.match(ask.text,/L1 = Ádám továbbadta Béla felé/);
  assert.deepEqual(w.social.revealedFrom(ask,['L9','x',null]),[]);
  const rows=w.social.revealedFrom(ask,['l1','L1']);assert.equal(rows.length,1);
  assert.match(w.social.revealText(rows[0]),/^Kiderült, hogy Ádám továbbadta/);
  w.social.markRevealed(rows,'conv-1');
  assert.equal(w.social.leakPromptLine(w.ids.Béla),'','revealed: no longer a secret line');
  assert.equal(w.social.overview().leaks[0].revealed_at!==null,true);
});
