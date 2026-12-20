// Shared activities A1 (NEXT_GEN 3.7, owner decisions D2/E1–E4, 2026-11-24): catalogue validation,
// matching by place, day part, level and workplace, and the Play endpoint. Synthetic data only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadActivities,activitiesFor,activityProblem} from '../app/play/activities.mjs';
import {livingWorld} from './helpers/living-world.mjs';
import {installActivityCatalogue} from '../app/play/activities.mjs';

const node=(name,parent=null)=>({name,short_name:name,location_id:'l-'+name});
const ids=(list,where,{slot='delutan',level=1,work=false}={})=>activitiesFor(list,{node:node(where[0]),ancestors:where.slice(1).map(n=>node(n)),slotId:slot,level,worksHere:work}).map(a=>a.id);

test('Creator activity catalogue: live offer, stale tabs, invalid saves, portable settings',async t=>{
  const w=await livingWorld(t);w.setNow('2026-11-12T14:00:00');
  const base='/api/play/activity-catalogue';
  const original=await w.call(base),edited=structuredClone(original.activities);
  edited.find(a=>a.id==='kavezas').minutes=30;
  const requests=w.requests.length;
  const clockBefore=w.app.db.prepare("SELECT key,value FROM application_settings WHERE key LIKE '%clock%' OR key LIKE '%last-play%'").all();
  const saved=await w.call(base,{activities:edited,expected_version:original.version});
  assert.notEqual(saved.version,original.version);
  assert.deepEqual(w.app.db.prepare("SELECT key,value FROM application_settings WHERE key LIKE '%clock%' OR key LIKE '%last-play%'").all(),clockBefore,'Creator edits do not advance time');
  assert.equal(w.requests.length,requests,'no AI call');
  const offer=await w.call('/api/play/activities?character_id='+w.a.id);
  assert.equal(offer.activities.find(a=>a.id==='kavezas').minutes,30);
  const post=async body=>{const r=await fetch('http://127.0.0.1:'+w.app.server.address().port+base,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return r.status;};
  assert.equal(await post({activities:original.activities,expected_version:original.version}),409);
  assert.equal(await post({activities:[{...edited[0],minutes:1}],expected_version:saved.version}),400);
  assert.equal(await post({activities:[edited[0],edited[0]],expected_version:saved.version}),400);
  assert.equal((await w.call(base)).version,saved.version,'invalid writes leave the saved catalogue intact');
  // A fresh installer reads the saved configuration, not a cached shipped list.
  const one=(sql,...args)=>w.app.db.prepare(sql).get(...args);
  assert.equal(installActivityCatalogue({one}).read().activities.find(a=>a.id==='kavezas').minutes,30);
  const backup=await w.call('/api/export');
  const settings=backup.application_settings.find(r=>r.key==='play:activity-catalogue');
  assert.equal(JSON.parse(settings.value).find(a=>a.id==='kavezas').minutes,30);
});

test('activities catalogue: the shipped list is valid; broken entries are skipped, not the whole list',async t=>{
  const shipped=loadActivities();assert.equal(shipped.length,12);
  assert.equal(activityProblem({id:'x',label:'X',kinds:[],names:['a'],minutes:10,slots:['este']}),'az idő 15–180 perc legyen');
  assert.equal(activityProblem({id:'x',label:'X',kinds:['űr'],names:[],minutes:30,slots:['este']}),'ismeretlen helyfajta');
  assert.equal(activityProblem({id:'x',label:'X',kinds:[],names:[],minutes:30,slots:['este']}),'nincs megadva, hol érhető el');
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'lu-act-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const file=path.join(dir,'a.json');
  await fs.writeFile(file,JSON.stringify({activities:[{id:'jo',label:'Jó',kinds:['home'],names:[],minutes:30,slots:['este']},{id:'jo',label:'Másolat',kinds:['home'],names:[],minutes:30,slots:['este']},{id:'Rossz Id',label:'x',kinds:[],names:['a'],minutes:30,slots:['este']}]}));
  assert.deepEqual(loadActivities(pathToFileURL(file)).map(a=>a.id),['jo']);
  await fs.writeFile(file,'{nem json');assert.deepEqual(loadActivities(pathToFileURL(file)),[]);
});

test('activities matching: place words, day part, level, workplace',()=>{
  const L=loadActivities();
  assert.deepEqual(ids(L,['Pákozdi autója']),[],'"tó" does not match "autója"');
  assert.deepEqual(ids(L,['Erdei parkoló']),[],'"park" does not match "parkoló"');
  assert.deepEqual(ids(L,['Teszt háza - Konyha','Teszt háza']),['fozes','hazimunka']);
  assert.deepEqual(ids(L,['Teszt háza - Nappali','Teszt háza'],{slot:'reggel'}),['hazimunka'],'a film is for the evening');
  assert.deepEqual(ids(L,['Teszt háza - Nappali','Teszt háza'],{slot:'este'}),['filmnezes','hazimunka']);
  assert.deepEqual(ids(L,['Teszt háza - Nappali','Teszt háza'],{slot:'este',level:0}),[],'level 1 needed');
  assert.deepEqual(ids(L,['Kávézó'],{slot:'reggel',level:0}),['kavezas']);
  assert.deepEqual(ids(L,['Kórház - Radiológia','Budapest - Kórház'],{slot:'reggel'}),[],'not his workplace');
  assert.deepEqual(ids(L,['Kórház - Radiológia','Budapest - Kórház'],{slot:'reggel',work:true}),['munka']);
  assert.deepEqual(ids(L,['Tópart']),['uszas','seta','futas']);
});

test('activities endpoint: only with someone here; level and workplace from the world',async t=>{
  const w=await livingWorld(t);w.setNow('2026-11-12T14:00:00');
  const get=async cid=>{const r=await fetch('http://127.0.0.1:'+w.app.server.address().port+'/api/play/activities?character_id='+encodeURIComponent(cid));return {status:r.status,data:await r.json()};};
  assert.deepEqual((await get(w.a.id)).data.activities.map(a=>a.id),['kavezas'],'Teszt kávézó, afternoon, level 0');
  assert.deepEqual((await get(w.outsider.id)).data,{activities:[],reason:'not_here'});
  assert.equal((await get('00000000-0000-4000-8000-000000000000')).status,404);
  assert.equal((await get(w.palor.id)).status,404);
  // His workplace and level 1 → he can be helped at work.
  await w.call('/api/world-engine/places',{character_id:w.b.id,location_id:w.cafe.id,role:'work'});
  assert.ok(!(await get(w.b.id)).data.activities.some(a=>a.id==='munka'),'level 0 is not enough');
  await w.call('/api/world-engine/levels',{source_id:w.b.id,target_id:w.palor.id,level:1});
  assert.deepEqual((await get(w.b.id)).data.activities.map(a=>a.id).sort(),['kavezas','munka']);
});

// A2: an activity is a talk turn – checked here and now, his own yes or no, the activity's time on yes.
test('activities in Play: suggestion, accept or decline, game time, checks',async t=>{
  const w=await livingWorld(t);w.setNow('2026-11-12T14:00:00');
  const port=w.app.server.address().port,post=async(route,body)=>{const r=await fetch(`http://127.0.0.1:${port}${route}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
  const minutesNow=async()=>{const [h,m]=(await w.call('/api/play')).clock.time.split(':').map(Number);return h*60+m;};
  // Not available here / unknown → refused before any model call.
  const asks=()=>w.requests.length;let n=asks();
  assert.equal((await post('/api/play/talk',{character_id:w.a.id,activity_id:'edzes'})).status,409);
  assert.equal((await post('/api/play/talk',{character_id:w.a.id,channel:'phone',activity_id:'kavezas'})).status,409,'not by phone');
  assert.equal(asks(),n);
  // Accepted: Palor's line names it, the prompt carries it, the clock moves by its minutes.
  w.control.reply={reply:'*Leülünk az ablak mellé, kávét kérünk, és elmeséli a hetét.* Ez jólesett.',activity:'accepted'};
  let before=await minutesNow();
  const r=await post('/api/play/talk',{character_id:w.a.id,activity_id:'kavezas'});assert.equal(r.status,200);
  assert.deepEqual(r.data.activity,{id:'kavezas',label:'Kávézzunk / igyunk egyet',minutes:45,accepted:true});
  assert.match(r.data.clock.time,/^\d\d:\d\d$/,'the screen gets the moved clock');
  const prompt=w.requests.at(-1);assert.match(prompt.user,/KÖZÖS TEVÉKENYSÉG, AMIT PALOR MOST JAVASOL: Kávézzunk \/ igyunk egyet \(kb\. 45 perc\)/);
  assert.equal((await minutesNow())-before,45);
  const palorLine=w.app.db.prepare("SELECT text FROM play_lines WHERE conversation_id=? AND speaker='palor' ORDER BY rowid DESC LIMIT 1").get(r.data.id).text;
  assert.equal(palorLine,'*Kávézzunk / igyunk egyet?*');
  // Declined (or anything unclear): only the ordinary few minutes.
  w.control.reply={reply:'Most nem, sietek.',activity:'declined'};before=await minutesNow();
  const d=await post('/api/play/talk',{conversation_id:r.data.id,activity_id:'kavezas',text:'Csak egy gyorsat?'});
  assert.equal(d.data.activity.accepted,false);assert.equal((await minutesNow())-before,4);
  assert.match(w.app.db.prepare("SELECT text FROM play_lines WHERE conversation_id=? AND speaker='palor' ORDER BY rowid DESC LIMIT 1").get(r.data.id).text,/^\*Kávézzunk \/ igyunk egyet\?\* Csak egy gyorsat\?$/);
  w.control.reply={reply:'Hm.',activity:'talán'};before=await minutesNow();
  await post('/api/play/talk',{conversation_id:r.data.id,activity_id:'kavezas'});assert.equal((await minutesNow())-before,4,'unclear answer counts as no');
  // An ordinary line is unchanged.
  w.control.reply={reply:'Szia!'};before=await minutesNow();
  const plain=await post('/api/play/talk',{conversation_id:r.data.id,text:'Mi újság?'});assert.equal(plain.data.activity,undefined);assert.equal((await minutesNow())-before,4);
});
