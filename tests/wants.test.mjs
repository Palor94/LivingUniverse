// Three-tier wants (2026-12-02): short-term mood wants by rule, a medium goal moved by seeded dice,
// rewound with the world; in a world round the agent names a goal and it ends as an event + memory.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createApp} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {shortWant,SHORT_POOLS,SLOT_WANTS,chances,heartbeat,cleanGoal,installWants,GOAL_STEPS,MAX_SETBACKS,outcomeRecord} from '../app/wants.mjs';
import {agendaCandidates} from '../app/agenda.mjs';

const entry=value=>({value,interpretation:'',kind:'hypothesis',source:'teszt',visibility:'creator'});
const prof=v=>({values:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,entry(x)]))});

test('wants: short-term want is seeded, follows the strongest motive, and varies over the day',()=>{
  const p=prof({reward:10,security:0,attachment:0,autonomy:0,recognition:0});
  const a=shortWant({id:'c1',profile:p,day:'2026-12-02',slot:'este'});
  assert.equal(shortWant({id:'c1',profile:p,day:'2026-12-02',slot:'este'}),a,'same draw for the same moment');
  const all=new Set(),reward=new Set(SHORT_POOLS.reward);let hits=0,n=0;
  for(let d=1;d<=28;d++)for(const slot of ['reggel','delutan','este']){const w=shortWant({id:'c1',profile:p,day:`2026-12-${String(d).padStart(2,'0')}`,slot});all.add(w);n++;if(reward.has(w))hits++;}
  assert.ok(hits/n>0.4,'the strong motive dominates: '+hits+'/'+n);assert.ok(all.size>=4,'not always the same');
  const known=new Set([...Object.values(SHORT_POOLS).flat(),...Object.values(SLOT_WANTS)]);
  assert.ok([...all].every(w=>known.has(w)));
});

test('wants: dice odds follow diligence and steadiness; goal text is cleaned',()=>{
  const busy=chances(prof({conscientiousness:10,autonomy:10,emotional_stability:10})),lazy=chances(prof({conscientiousness:0,autonomy:0,emotional_stability:0}));
  assert.ok(busy.advance>lazy.advance&&busy.setback<lazy.setback);
  assert.ok(chances({},{mood:3}).setback>chances({}).setback,'upset → more setbacks');
  assert.ok(chances({},{daily:true}).advance>chances({}).advance&&chances({},{daily:true}).advance<=0.6);
  assert.equal(heartbeat({profile:{},key:'x'}),heartbeat({profile:{},key:'x'}));
  assert.equal(cleanGoal(' „Összespórolni egy motorra.” '),'Összespórolni egy motorra');
  for(const x of ['',null,'nincs','null','  -  ','abc'])assert.equal(cleanGoal(x),'');
  assert.match(outcomeRecord('Márk','motor','done').memory,/^Sikerült/);assert.match(outcomeRecord('Márk','motor','dropped').memory,/^Feladtam/);
});

test('wants: medium goal life cycle, catch-up days, prompt lines',()=>{
  const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE characters(id TEXT PRIMARY KEY,name TEXT)');db.prepare('INSERT INTO characters VALUES(?,?)').run('c1','Márk');
  const one=(s,...a)=>db.prepare(s).get(...a),all=(s,...a)=>db.prepare(s).all(...a),run=(s,...a)=>db.prepare(s).run(...a);
  let t=Date.parse('2026-12-01T10:00:00Z');const now=()=>new Date(t+=1000);
  const w=installWants({db,one,all,run,now});
  assert.equal(w.agentLine('c1').startsWith('MOST NINCS'),true);assert.equal(w.setGoal('c1','nincs',{day:'2026-12-01'}),null);
  const g=w.setGoal('c1','Összespórolni egy új motorra',{day:'2026-12-01',source:'agent'});
  assert.equal(g.status,'active');assert.equal(w.setGoal('c1','Másik cél valami',{day:'2026-12-01'}),null,'one goal at a time');
  assert.match(w.agentLine('c1'),/AMIN MOSTANÁBAN ÜGYKÖDSZ.*motorra.*elején/);
  assert.match(agendaCandidates({want:w.aim('c1'),person:'ő'}).join('|'),/amin mostanában ügyködik: Összespórolni/);
  const p=prof({conscientiousness:10,autonomy:10,emotional_stability:10});let res=null,day='';
  const dayAt=i=>new Date(Date.UTC(2026,11,2+i)).toISOString().slice(0,10);
  for(let i=0;i<200&&!(res&&['done','dropped'].includes(res.kind));i++){day=dayAt(i);res=w.step('c1',{profile:p,day,slot:'reggel'});}
  assert.ok(['done','dropped'].includes(res.kind),'it ends sooner or later');
  const before=w.current('c1');assert.ok(res.kind==='done'?before.progress===GOAL_STEPS:before.setbacks===MAX_SETBACKS);
  w.close(res.goal,res.kind,{day,slot:'reggel',eventId:'e1'});
  assert.equal(w.current('c1').status,res.kind);assert.equal(w.step('c1',{profile:p,day,slot:'este'}),null,'a finished goal does not roll');
  const next=new Date(Date.parse(day)+864e5).toISOString().slice(0,10),later=new Date(Date.parse(day)+30*864e5).toISOString().slice(0,10);
  const lines=w.promptLines('c1',{profile:p,day:next,slot:'este',person:'ő'});
  assert.match(lines[0],/^MOST ÉPP ERRE VAN KEDVE: /);assert.match(lines[1],res.kind==='done'?/^NEMRÉG ELÉRTE: /:/^NEMRÉG FELADTA: /);
  assert.equal(w.promptLines('c1',{profile:p,day:later,slot:'este'}).length,1,'old news fades');
  // Catch-up: only days without a world round, at most a week, never today.
  db.exec('DELETE FROM character_want_steps');w.setGoal('c1','Kifesteni a szobáját',{day:'2026-12-01'});
  assert.deepEqual(w.catchUpDays('c1','2026-12-05',d=>d==='2026-12-03'),['2026-12-02','2026-12-04']);
  assert.equal(w.catchUpDays('c1','2026-12-30').length,7);
});

test('wants in a world round: the agent names a goal, dice move it, the end is an event and his memory',async t=>{
  const base=await fs.mkdtemp(path.join(os.tmpdir(),'lu-wants-')),root=path.join(base,'media'),dataDir=path.join(base,'data');await fs.mkdir(root,{recursive:true});
  const agentUsers=[];
  const provider=createMockProvider(req=>{if(req.system.includes('Egy élő világ szimulációjában')){agentUsers.push(req.user);return {intention:'Dolgozik a műhelyben.',location_id:null,wants_to_meet:[],message_to_palor:null,new_goal:'Megjavítani a régi motorját'};}return {events:[]};});
  const app=await createApp({root,dataDir,mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null,worldProvider:provider,worldClock:()=>new Date('2026-11-12T08:00:00')});
  t.after(async()=>{await app.close();await fs.rm(base,{recursive:true,force:true});});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const call=async(route,body)=>(await (await fetch('http://127.0.0.1:'+app.server.address().port+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined})).json());
  await call('/api/characters',{name:'Palor',gender:'férfi'});
  const c=await call('/api/characters',{name:'Teszt Szerelő',gender:'férfi'});
  app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('ghost:character:'+c.id,JSON.stringify({version:1,values:{goals:entry('Saját műhelyt nyitni.'),conscientiousness:entry(10),autonomy:entry(10),emotional_stability:entry(10)},history:[],proposals:[]}));
  const i=app.worldEngine.internals,whole={id:'nap',label:'egész nap'};
  await app.worldEngine.simulateDay('2026-11-01',whole);
  assert.match(agentUsers[0],/MOST NINCS KÉZZELFOGHATÓ/);
  const g=i.wants.current(c.id);assert.equal(g.text,'Megjavítani a régi motorját');assert.equal(g.source,'agent');
  let ended=null;
  for(let d=2;d<=60&&!ended;d++){const day='2026-'+(d<=30?'11-'+String(d).padStart(2,'0'):'12-'+String(d-30).padStart(2,'0'));await app.worldEngine.simulateDay(day,whole);
    ended=app.db.prepare("SELECT id,payload_json FROM world_events WHERE model='rules' AND json_extract(payload_json,'$.want') IS NOT NULL").get();}
  assert.ok(ended,'the goal ended within two months of daily rolls');
  assert.ok(agentUsers.some(u=>/AMIN MOSTANÁBAN ÜGYKÖDSZ.*motorját/.test(u)),'his turn sees the running goal');
  const kind=JSON.parse(ended.payload_json).want;
  const mem=app.db.prepare('SELECT m.text,s.importance FROM character_memories m JOIN memory_salience s ON s.memory_id=m.id WHERE m.reason=?').get('Világmotor esemény '+ended.id);
  assert.match(mem.text,kind==='done'?/^Sikerült/:/^Feladtam/);assert.equal(mem.importance,3);
  // The next round he names a new goal (the mock repeats the same text, which is fine).
  assert.ok(i.wants.history(c.id).some(r=>r.kind===kind&&r.event_id===ended.id));
});
