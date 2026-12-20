import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {livingWorld} from './helpers/living-world.mjs';
import {observationPatterns} from '../app/play/observation-patterns.mjs';

const route='/api/dev-tasks/palor-observer';
async function analyze(w){
  const origin='http://127.0.0.1:'+w.app.server.address().port;
  const {csrf}=await w.call('/api/dev-tasks');
  const r=await fetch(origin+route,{method:'POST',headers:{origin,'x-lu-tasks-csrf':csrf,'content-type':'application/json'},body:'{}'});
  assert.equal(r.status,200);
  let s=await r.json();
  for(let n=0;n<40&&s.running;n++){await sleep(10);s=await w.call(route);}
  return s;
}

test('creator can trace the local interpretation to active decisions and cannot see archived evidence',async t=>{
  const requests=[];
  const provider={name:'local-test',model:'synthetic',complete:async req=>{
    requests.push(req);
    return {text:JSON.stringify({candidate:1,reading:1})};
  }};
  const w=await livingWorld(t,{observerProvider:provider});
  const talk=await w.start('in_person','Sétáljunk együtt?');
  w.setNow('2026-11-12T10:30:00');
  await w.turn(talk,talk.choices[0]);
  let s=await analyze(w);
  const line=s.events.find(e=>e.words===talk.choices[0]);
  assert.ok(line.matches_offer);
  assert.deepEqual(line.offered,talk.choices);
  assert.equal(line.partner_id,w.a.id);
  assert.ok(!s.events.some(e=>e.kind==='utazás'));
  assert.ok(s.report.evidence.every(n=>s.events[n-1]));
  const [entry]= (await w.call(route+'/history')).reports;
  assert.equal(entry.fingerprint,s.fingerprint);
  const handoffUrl=route+'/handoff/'+entry.fingerprint;
  const preview=await w.call(handoffUrl);
  assert.ok(preview.text.includes(entry.report.question));
  assert.ok(!preview.text.includes(line.id));
  assert.ok(!preview.text.includes(w.a.id));
  await analyze(w);assert.equal(requests.length,1);
  assert.ok(!requests[0].user.includes('ALADAR-TITOK'));
  w.setNow('2026-11-12T11:00:00');
  // A legacy backup can still contain archived observations.
  w.app.db.exec("UPDATE palor_observations SET rewound_at='2026-11-12T11:00:00Z'");
  s=await w.call(route);
  assert.equal(s.report,null);assert.ok(!s.events.some(e=>e.id===line.id));
  assert.equal((await w.call(route+'/history')).reports.length,0);
  assert.equal((await fetch('http://127.0.0.1:'+w.app.server.address().port+handoffUrl)).status,404);
  w.app.db.exec('UPDATE palor_observations SET rewound_at=NULL');
  assert.ok((await w.call(route)).report);
  assert.equal((await w.call(route+'/history')).reports.length,1);
  assert.deepEqual(await w.call(handoffUrl),preview);
});

test('a selected older report exports just its cited events and keeps player notes optional',async t=>{
  const w=await livingWorld(t,{observerProvider:{name:'test',model:'local',complete:async()=>({text:'{"candidate":1,"reading":1}'})}});
  const talk=await w.start('in_person','Saját első mondat.');
  w.app.db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('dev:venue-trial:'+talk.id,JSON.stringify({note:'Csak külön kiválasztva.'}));
  const old=await analyze(w);
  w.setNow('2026-11-12T10:45:00');
  await w.turn(talk,'Második, különálló mondat.');
  const latest=await analyze(w);
  assert.notEqual(latest.fingerprint,old.fingerprint);
  const previous=(await w.call(route+'/history')).reports.find(r=>r.fingerprint===old.fingerprint);
  const result=await w.call(route+'/handoff/'+previous.fingerprint);
  assert.ok(result.text.includes('Saját első mondat.'));
  assert.ok(!result.text.includes('Második, különálló mondat.'));
  assert.ok(!result.text.includes('Csak külön kiválasztva.'));
  assert.deepEqual(result.notes,[{source:'E1',text:'Csak külön kiválasztva.'}]);
  assert.ok(result.text.includes('két rövid próbát ugyanabból a mentésből'));
});

test('a model cannot insert free prose or reference invented evidence',async t=>{
  const provider={name:'local-test',model:'synthetic',complete:async()=>({text:'{"candidate":98,"reading":1,"hypothesis":"invented"}'})};
  const w=await livingWorld(t,{observerProvider:provider});
  await w.start('phone','Találkozzunk?');
  const s=await analyze(w);
  assert.equal(s.report,null);assert.ok(s.error);assert.equal(s.events[0].channel,'phone');
  assert.equal((await w.call(route+'/history')).reports.length,0);
});

test('repeated dialogue within one scene cannot imply seeking the partner out twice',()=>{
  const e={kind:'megszólalás',partner_id:'a',partner:'Ádám',scene_id:'one'};
  assert.match(observationPatterns([e,e])[0].readings[0],/nem különíthető/);
  const moves=[1,2].map(i=>({kind:'utazás',id:String(i),to_id:'lake',to:'Tó',with_id:'a',with_name:'Ádám'}));
  const patterns=observationPatterns(moves);
  assert.equal(patterns.length,2);assert.deepEqual(patterns[1].evidence,[1,2]);
});
