import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {featuredIds,featuredKey} from '../app/public/play-featured-cast.js';
import {ROOM} from '../app/public/play-dorm.js';
import {detailPositions} from '../app/play/daily-rhythm.mjs';
import {weatherAt} from '../app/play/daily-life.mjs';
import {leisureMoment} from '../app/play/featured-leisure.mjs';
import {observedRoutine} from '../app/play/home-scenes.mjs';
import {publicPresence} from '../app/offscreen-life.mjs';
import {livingWorld} from './helpers/living-world.mjs';

// Synthetic entries with the visual scene's existing location bindings.
const coffee='Leül egy kávéra, és megáll egy kis időre.';
const scenes={
  pakozdi:['badb866d-7903-4904-ae32-30db3d51f8aa','Félmeztelenül szobanövényt forgat.'],
  attila:['3d5d18d7-a722-41fd-99df-9550ad047c09','Félmeztelenül deszkát jelöl.'],
  dani:['e640cc93-d649-4d62-ad19-179f8d4e219f','Félmeztelenül ül, a telefonján olvas.'],
  dezso:['3f2ed988-de34-447f-b664-d5731edcefd6','Félmeztelenül nyújt.'],
  marko:['78ebeb99-d1ca-43a0-972f-722a46d926de','Félmeztelenül a telefonját nézi.'],
  norbi:['03b5be94-8a31-49ea-8db6-7ec5a25569d6','Félmeztelenül egy focilabdát tart.'],
  nicolas:['7420b803-8fe6-4192-ab08-472f34c53144','Félmeztelenül hálózati kábelt tart.'],
  peter:['db2f7ad8-0f91-4cff-b87d-5b64399a076c','Félmeztelenül kávézik.'],
  domi:['e16b817b-7cf5-4c3a-ac62-dfb22db8598b','Félmeztelenül reggelit készít.'],
  mark:['beada51d-8903-4bb6-b5d6-4eae820daf31','Félmeztelenül fejhallgatóval zenét hallgat.'],
  jiwan:[ROOM,'Szókártyákat néz.'],
  kornel:[ROOM,'A makett fölé hajol.'],
  zoli:['cafe',coffee,true],
  barni:['shop','Bevásárol a következő napokra.',true],
  abel:['cafe',coffee,true],
  gabor:['path','Sétál egyet, kiszellőzteti a fejét.',true]
};
const time=(minute=30,day=20)=>new Date(2026,11,day,14,minute);
function fixture(key){
  const [location,activity,flexible=false]=scenes[key];
  const actor={id:featuredIds.find(id=>featuredKey(id)===key),profile:{values:{}}};
  const entry={kind:'schedule',location_id:location,privacy:flexible?'public':'private',
    activity:activity+(flexible?'':' NEM_LÁTHATÓ'),flexible};
  return {actor,entry,location,at:time()};
}

test('all sixteen have distinct clock-driven actions with a second step and no player input',()=>{
  const texts=new Set();
  for(const id of featuredIds){
    const key=featuredKey(id),options=fixture(key);
    const moment=leisureMoment(options);
    assert.ok(moment?.leisure,key);
    assert.deepEqual(leisureMoment(options),moment,key);
    assert.equal(moment.personal,options.entry.privacy==='private');
    assert.doesNotMatch(JSON.stringify(moment),/NEM_LÁTHATÓ/);
    const pose=observedRoutine(id,options.entry,options.location);
    if(pose)assert.ok(moment.text.startsWith(pose.visible),key);
    texts.add(moment.text);
    const atMinute=minute=>leisureMoment({...options,at:time(minute),bounds:{from:875,until:895}});
    assert.equal(atMinute(34),null);
    const first=atMinute(35),second=atMinute(45);
    assert.equal(first.from,'14:35');
    assert.equal(first.until,second.from);
    assert.deepEqual({...first.next[0],next:[]},second);
    assert.notEqual(first.text,second.text);
    assert.equal(second.until,'14:55');
    assert.equal(atMinute(55),null);
  }
  assert.equal(texts.size,16);
});

test('energy and need for company choose different actions at the same time and place',()=>{
  const options=fixture('pakozdi');
  const days=Array.from({length:28},(_,day)=>({...options,at:time(35,day+1),bounds:{from:875,until:895}}));
  const active=days.find(o=>leisureMoment(o).text.includes('Negyed fordulatonként'));
  assert.ok(active);
  assert.match(leisureMoment({...active,life:()=>({socialNeed:90})}).text,/Két hajtást/);
  const rest=leisureMoment({...active,life:()=>({fatigue:90,socialNeed:90})});
  assert.equal(rest.kind,'rest');
  assert.match(rest.text,/levelek alját/);
  assert.deepEqual(leisureMoment({...active,life:()=>({stress:90})}),rest);
  assert.ok(new Set(days.map(o=>leisureMoment(o).text)).size>1);
});

test('changing only the profile can change a choice, and rain slows a walk',()=>{
  const options=fixture('mark');
  const profile=dominant=>({values:Object.fromEntries(['attachment','autonomy','reward','security','recognition']
    .map(name=>[name,{value:name===dominant?10:1}]))});
  const action=(at,key)=>leisureMoment({...options,at,actor:{...options.actor,profile:profile(key)}}).text;
  const days=Array.from({length:28},(_,day)=>time(30,day+1));
  assert.ok(days.some(at=>action(at,'attachment')!==action(at,'autonomy')));
  const walk=at=>leisureMoment({...fixture('gabor'),at});
  const wet=days.filter(at=>weatherAt(at).rain);
  assert.ok(wet.length>0&&wet.every(at=>walk(at).kind==='rest'));
  assert.ok(days.some(at=>walk(at).kind==='hobby'));
});

test('locked tasks, offsite, sleeping, hidden, short or unrecognized occupations cannot become leisure',()=>{
  const options=fixture('dani');
  for(const change of [{kind:'transit'},{kind:'intent_visit'},{privacy:'secret'},{fixed:true},{work:true},
    {role:'work'},{hygiene:true},{cycle_state:'duty'},{cycle:true},{short_visit:true},{localPause:true},
    {fixedVenue:true},{street_walk:true},{activity:'A telefonját nézi.'},
    {activity:options.entry.activity+' Alszik.'},{activity:options.entry.activity+' Ügyelet.'}]){
    assert.equal(leisureMoment({...options,entry:{...options.entry,...change}}),null,JSON.stringify(change));
  }
  for(const change of [{actor:{id:'unknown'}},{location:'away'},{bounds:{from:870,until:884}},{at:new Date(2026,11,20,2,30)}])
    assert.equal(leisureMoment({...options,...change}),null);
  const out=fixture('abel');
  assert.equal(leisureMoment({...out,entry:{...out.entry,flexible:false}}),null);
});

test('Play details retain the actual stop and private observation scope, yielding to conversations',()=>{
  for(const key of ['kornel','abel']){
    const {at,actor,location,entry}=fixture(key);
    const node={id:'site',location_id:location};
    const tree={byLocation:new Map([[location,node]]),byId:new Map([['site',node]]),children:new Map()};
    const map=new Map([[actor.id,location]]);
    map.why=new Map([[actor.id,entry]]);
    const positions={map,at,tree,cast:[actor],links:new Map(),conversations:new Map(),busy:new Set(),allowed:()=>true};
    detailPositions(positions);
    assert.ok(map.details.get(actor.id)?.leisure);
    assert.equal(map.get(actor.id),location);
    assert.equal(map.why.get(actor.id),entry);
    assert.equal(publicPresence(map,'delutan',()=>key).has(actor.id),entry.privacy==='public');
    positions.busy.add(actor.id);
    detailPositions(positions);
    assert.equal(map.details.has(actor.id),false);
  }
});

test('Play exposes both steps in person and in observation with no dialogue or simulation writes',async t=>{
  const w=await livingWorld(t),db=w.app.db,id=fixture('abel').actor.id;
  const set=(key,v)=>db.prepare('INSERT OR REPLACE INTO application_settings(key,value) VALUES(?,?)').run(key,JSON.stringify(v));
  const file=path.join(w.dataDir,'location-canvas.json'),canvas=JSON.parse(await readFile(file,'utf8'));
  const nodes=canvas.revisions[0].state.nodes,created=new Date(2026,1,1).toISOString();
  const locations={cafe:w.cafe.id,shop:randomUUID(),path:randomUUID()};
  for(const [i,cid] of featuredIds.entries()){
    const {entry,location}=fixture(featuredKey(cid)),location_id=locations[location]||location;
    if(!nodes.some(node=>node.source_id===location_id)){
      const name='Próbahely '+i;
      db.prepare('INSERT INTO locations(id,name,name_key,created_at) VALUES(?,?,?,?)').run(location_id,name,'site-'+i,created);
      nodes.push({...nodes[0],name,id:'room-'+i,source_id:location_id,order:nodes.length});
    }
    db.prepare('INSERT INTO characters(id,name,biography,created_at) VALUES(?,?,?,?)')
      .run(cid,'Teszt Feri '+i,'Nem: férfi.',created);
    set('ghost:character:'+cid,{version:1,values:{},history:[],proposals:[]});
    const hour={location_id,activity:entry.activity,privacy:entry.privacy,flexible:entry.flexible};
    set('world:schedule:'+cid,{hours:{'0|h14':hour}});
  }
  await writeFile(file,JSON.stringify(canvas));
  const at=minute=>{
    w.setNow(time(minute));
    set('world:clock',{offset_ms:0,seen_ms:+time(minute),last:null});
  };
  const check=async()=>{
    const watch=await w.call('/api/play/observe/'+id);
    const spot=await w.call('/api/play/place/n-cafe?preview=1');
    assert.equal(watch.location_id,w.cafe.id);
    assert.equal(watch.source,'rhythm');
    assert.equal(spot.people.find(p=>p.id===id)?.activity,watch.action);
    return watch;
  };
  at(30);
  for(const cid of featuredIds){
    const v=await w.call('/api/play/observe/'+cid);
    assert.equal(v.source,'rhythm',featuredKey(cid));
    assert.doesNotMatch(v.action,/NEM_LÁTHATÓ/);
  }
  const view=await check();
  const changes=()=>db.prepare('SELECT total_changes() n').get().n;
  const before=changes();
  assert.deepEqual(await check(),view);
  assert.equal(changes(),before);
  const boundary=view.next.length?view.until:view.from;
  const [h,m]=boundary.split(':').map(Number);
  at((h-14)*60+m-1);
  const initial=await check();
  at((h-14)*60+m);
  const final=await check();
  assert.notEqual(initial.action,final.action);
  assert.equal(initial.until,final.from);
  assert.ok([initial.action,final.action].includes(view.action));
  assert.equal(w.requests.length,0);
});
