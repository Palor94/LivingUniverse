import {test} from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {dailyRhythm} from '../app/play/daily-rhythm.mjs';
import {observationHTML} from '../app/public/play-dialog.js';
import {livingWorld} from './helpers/living-world.mjs';

const when=(h,m=0)=>new Date(2026,10,12,h,m);
const clock=d=>d.toTimeString().slice(0,5);
test('five-minute steps stay in their windows, with distinct and repeatable home and work routines',()=>{
  const kinds=new Set(),starts=new Set();
  for(let i=0;i<12;i++){
    const id='actor'+i;
    for(const role of ['work','home']){
      let earlier;
      for(let m=0;m<1440;m+=5){
        const at=when(0,m),v=dailyRhythm({id,at,role,alone:true});
        kinds.add(v.kind);
        assert.ok(v.from<=clock(at)&&(clock(at)<v.until||v.until==='00:00'));
        if(earlier?.until!==clock(at)&&earlier)assert.deepEqual(v,earlier);
        if(v.next.length)assert.equal(v.next[0].from,v.until);
        if(v.kind==='break'&&m<120)starts.add(v.from);
        if(v.kind==='solo')assert.notEqual(dailyRhythm({id,at,role,alone:false}).kind,'solo');
        earlier=v;
      }
    }
  }
  for(const kind of ['work','break','lunch','toilet','tv','sleep','wash','shower','solo','meal','cook','dishes'])assert.ok(kinds.has(kind),kind);
  assert.ok(starts.size>1);
  for(const activity of ['Éjszakai ügyelet','Otthon vendéget fogad','Műszak után hazafelé indul','Alszik','Kórházi műtétet vezet']){
    assert.equal(dailyRhythm({id:'c',at:when(9),role:'work',activity}),null);
  }
  for(const activity of ['Otthon zongorázik.','Otthon dolgozik.','Elaludt a kanapén.']){
    assert.equal(dailyRhythm({id:'c',at:when(12),role:'home',activity}),null);
  }
});

test('no invented scene, picture order or dialogue for a missing placement',async t=>{
  const w=await livingWorld(t);
  const v=await w.call('/api/play/observe/'+w.outsider.id);
  assert.equal(v.picture,false);
  assert.equal(v.location_id,null);
  assert.equal(v.source,'unknown');
  await assert.rejects(w.app.playMode.observationBrief(v),{status:409});
  await assert.rejects(w.app.playMode.observationBrief({...v,character_id:w.palor.id}),{status:404});
  assert.equal(w.requests.length,0);
});

async function home(t){
  const w=await livingWorld(t),ids={};
  const nodes=[{id:'n-cafe',name:'Teszt kávézó',parent_id:null,kind:'place',source_id:w.cafe.id,placed:true,archived:false,order:0}];
  for(const [key,name] of Object.entries({flat:'Teszt lakása',living:'Nappali',kitchen:'Konyha',bath:'Fürdőszoba',wc:'Mosdó',bed:'Hálószoba'})){
    const loc=await w.call('/api/locations',{name,kind:'tag'});
    ids[key]=loc.id;
    nodes.push({id:key,name,parent_id:key==='flat'?null:'flat',kind:'place',source_id:loc.id,placed:true,archived:false,order:nodes.length});
  }
  await fs.writeFile(path.join(w.dataDir,'location-canvas.json'),JSON.stringify({schema:1,head:'r2',approved_head:'r2',
    revisions:[{id:'r2',parent_id:null,kind:'approved',state:{schema:1,types:[],nodes}}]}));
  await w.call('/api/world-engine/places',{character_id:w.outsider.id,location_id:ids.flat,role:'home'});
  const watch=(id=w.outsider.id)=>w.call('/api/play/observe/'+id);
  return {...w,watch,ids};
}

test('a remote view is read only, uses the room on the map, and a live conversation stays in it',async t=>{
  const w=await home(t),db=w.app.db,id=w.outsider.id;
  const changes=()=>db.prepare('SELECT total_changes() n').get().n;
  w.setNow(when(12,5));
  const before=changes(),v=await w.watch();
  assert.equal(v.source,'rhythm');
  assert.match(v.action,/Ételt készít/);
  assert.equal(v.location_id,w.ids.kitchen);
  assert.equal(v.picture,true);
  assert.equal(v.people[0].id,id);
  assert.ok(v.next.length>0);
  assert.deepEqual(await w.watch(),v);
  const brief=await w.app.playMode.observationBrief(v);
  assert.match(brief.prompt,/Konyha/);
  assert.doesNotMatch(brief.prompt,/PALOR|TITOK|ADMIN|Palor/);
  assert.equal(changes(),before);
  assert.equal(w.requests.length,0);
  const map=await w.call('/api/play/map-presence');
  assert.equal(map.node_id,'n-cafe');
  assert.equal(map.people.find(p=>p.id===id).location_id,v.location_id);
  const where=(await w.call('/api/play/whereabouts')).slots.find(s=>s.current).people.find(p=>p.id===id);
  assert.equal(where.activity,v.from+'–'+v.until+' · '+v.action);
  assert.equal(where.location_id,v.location_id);
  w.setNow(when(13,50));
  assert.notEqual((await w.watch()).observation_id,v.observation_id);
  await assert.rejects(w.app.playMode.observationBrief(v),{status:409});
  w.setNow(when(12,5));
  assert.deepEqual(await w.watch(),v);
  await w.call('/api/play/travel',{node_id:'kitchen'});
  const talk=await w.call('/api/play/talk',{character_id:id,opener:true});
  assert.equal((await w.watch()).source,'chat');
  w.setNow(when(13,45));
  const next=await w.call('/api/play/talk',{conversation_id:talk.id,initiative:'lead'});
  assert.equal(next.location_id,w.ids.kitchen);
  assert.equal(next.lines.length,2);
});

test('morning washroom and shower do not disappear on arrival or escape the allowed locations',async t=>{
  const w=await home(t),id=w.outsider.id;
  const minute=Array.from({length:10},(_,i)=>i*5).find(m=>dailyRhythm({id,at:when(6,m),role:'home'}).kind==='toilet');
  w.setNow(when(6,minute));
  const v=await w.watch();
  assert.equal(v.location_id,w.ids.wc);
  assert.equal(v.closeup,true);
  const pos=await w.call('/api/play/place/wc?preview=1');
  assert.ok(pos.people.some(p=>p.id===id));
  assert.doesNotMatch(JSON.stringify(pos.people),/kezet mos/);
  // Compare the exact same minute. A walk across town can itself take longer
  // than the five-minute bathroom interval.
  w.app.db.prepare("UPDATE application_settings SET value=json_set(value,'$.node_id','wc') WHERE key='play:state'").run();
  assert.equal((await w.watch()).location_id,w.ids.wc);
  await w.call('/api/play/schedules/'+id,{grid:{},allowed_location_ids:[w.ids.flat,w.ids.living]});
  assert.equal((await w.watch()).location_id,w.ids.living);
});

test('an authored secret is visible only in the external view, without discovering it for Palor',async t=>{
  const w=await home(t),id=w.outsider.id;
  await w.call('/api/play/schedules/'+id,{grid:{'4|reggel':{location_id:w.ids.living,privacy:'secret',activity:'Titokban levelet ír otthon.'}}});
  const v=await w.watch();
  assert.equal(v.action,'Titokban levelet ír otthon.');
  assert.equal(v.source,'schedule');
  const html=observationHTML({...v,action:'<otthon>'},s=>s.replaceAll('<','&lt;'));
  assert.ok(html.includes('&lt;otthon>')&&!html.includes('<otthon>'));
  assert.doesNotMatch(JSON.stringify(await w.call('/api/play/place/living?preview=1')),/Titokban levelet/);
  assert.doesNotMatch(JSON.stringify(await w.call('/api/play/known-character/'+id)),/Titokban levelet/);
  assert.equal(w.app.db.prepare('SELECT count(*) n FROM secret_discoveries').get().n,0);
  assert.equal(w.requests.length,0);
});

test('only an actual co-located private meeting yields a shared picture and the pair disappears on rewind',async t=>{
  const w=await home(t),id=randomUUID(),db=w.app.db;
  const ids=[w.a.id,w.outsider.id],p={slot:'reggel',character_ids:ids,location_id:w.ids.bed,
    private:true,intimate:true,private_life:{phase:'intimate'},memories:[{character_id:ids[1],text:'Csak ő tudja.'}]};
  db.prepare("INSERT INTO world_events(id,world_day,kind,status,title,summary,payload_json,model,created_at) VALUES(?,'2026-11-12','meeting','applied','Ketten','Ketten vannak a hálóban.',?,'fixture','2026-11-12')").run(id,JSON.stringify(p));
  const v=await w.watch();
  assert.equal(v.source,'event');
  assert.deepEqual(v.people.map(c=>c.id),[ids[1],ids[0]]);
  assert.doesNotMatch(JSON.stringify(v),/Csak ő tudja|TITOK/);
  assert.equal(v.closeup,true);
  assert.doesNotMatch(JSON.stringify(await w.call('/api/play/place/bed?preview=1')),/Ketten vannak/);
  db.prepare('INSERT INTO application_settings(key,value) VALUES(?,?)').run('play:event-positions:'+id,JSON.stringify({character_locations:{[ids[0]]:w.cafe.id,[ids[1]]:w.ids.bed}}));
  const split=await w.watch();
  assert.equal(split.picture,false);
  assert.doesNotMatch(JSON.stringify(split),/Ketten vannak/);
  db.prepare("UPDATE world_events SET rewound_at='2026-11-12' WHERE id=?").run(id);
  assert.equal((await w.watch()).people.length,1);
  await assert.rejects(w.app.playMode.observationBrief(v),{status:409});
});
