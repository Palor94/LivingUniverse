#!/usr/bin/env node
// Run against an isolated, short-lived copy. No media or provider settings.
// Open scenes stay active by default. With --after-scenes a second,
// counterfactual run releases their holds in this temporary copy only.
import {mkdir,mkdtemp} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {createApp,resolveDataDir} from '../app/server.mjs';
import {copyCatalogue,removeCopy,seededRandom} from './sandbox.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {addDays,localDay,slotIndexAt,SLOTS,worldDayAt} from '../app/world-common.mjs';
import {visitVenue} from '../app/play/intent-visits.mjs';
import {createLocationTree} from '../app/location-tree.mjs';
import {isPassage} from '../app/place-network.mjs';

const dayStart=day=>new Date(day+'T06:00:00');
const minute=60000;
const inc=(counts,key)=>counts[key]=(counts[key]||0)+1;
const digest=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');

export async function inspectWeek({app,start,setNow,get}){
  const db=app.db,w=app.worldEngine.internals;
  const tree=await createLocationTree(app.dataDir).load();
  function inTransit(map,id){
    const r=map.why.get(id),loc=map.get(id);
    if(r?.kind!=='intent_transit')return false;
    if(!loc)return true;
    const node=tree.byLocation.get(loc);
    return !!r.street_walk&&!!r.street_node_id&&
      (node?.id===r.street_node_id||isPassage(node)&&node.parent_id===r.street_node_id&&/^(utca|street)$/iu.test(node.short_name));
  }
  const all=(query,...args)=>db.prepare(query).all(...args);
  const versions=()=>digest(all("SELECT key,value FROM application_settings WHERE key GLOB 'world:schedule:*' OR key GLOB 'ghost:character:*' ORDER BY key"));
  const before=versions(),autonomous=()=>w.autonomous().map(c=>c.id).sort(),roster=digest(autonomous());
  const cast=w.meetable(),paid=new Set(autonomous()),guests=new Set(cast.map(c=>c.id).filter(id=>!paid.has(id)));
  const report={start,end:addDays(start,6),people:cast.length,autonomous:autonomous().length,groups:{},
    cells:0,trips:{},guestTrips:{},arrivals:0,returns:0,meetings:0,byVenue:{},guestMeetings:0,memories:0,issues:{}};
  const issue=key=>inc(report.issues,key);
  const local=report.local={planned:0,observed:0,quiet:0,held:0,heldBy:{},byVenue:{}};
  const samples=new Map(),observed=new Set(),distinctWeeks=new Set();
  const week=(await get('/api/play/whereabouts?week=1')).routine_week;
  const participants={detailed:new Set(),partial:new Set()},groupOf=new Map();
  for(const person of week.people){
    const group=person.detailed?'detailed':'partial';
    groupOf.set(person.id,group);
    const stats=report.groups[group]??={people:0,fixed:0,flexible:0,unknown:0,candidates:0,withVenue:0};
    stats.people++;
    for(const key of ['fixed','flexible','unknown','candidates'])stats[key]+=person[key];
    if(person.venues.length)stats.withVenue++;
    // Sample every projected interval on the real map. Group probes at
    // common instants to avoid running a separate simulation per character.
    if(person.programs?.length)distinctWeeks.add(digest(person.programs));
    for(const period of person.programs||[]){
      local.planned++;
      const sample=new Date(period.from);
      sample.setHours(Math.floor(sample.getHours()/2)*2,0,0,0);
      sample.setMinutes(+sample+45*minute>=period.from?45:75);
      if(+sample<period.from||+sample>=period.until)throw Error('Invalid on-site probe');
      if(!samples.has(+sample))samples.set(+sample,[]);
      samples.get(+sample).push({actor:person.id,period});
    }
  }
  const cursor=()=>db.prepare('SELECT coalesce(max(rowid),0) n FROM world_events').get().n;
  let last=cursor();
  const involved=new Set(),counts={};
  const attendance=(map,at)=>{
    for(const row of all("SELECT id,world_day,payload_json FROM world_events WHERE rowid>? AND rewound_at IS NULL AND json_type(payload_json,'$.private_life')='object'",last)){
      const p=JSON.parse(row.payload_json),key=row.world_day+'|'+p.slot;
      inc(counts,key);
      if(counts[key]>4)issue('slot_capacity');
      for(const id of p.character_ids){
        const person=row.world_day+'|'+id;
        if(involved.has(person))issue('person_twice');
        involved.add(person);
      }
      if(!p.observed_location_id)continue;
      report.meetings++;
      const {name,style}=db.prepare(`SELECT l.name,json_extract(s.value,'$.style') style FROM locations l
        LEFT JOIN application_settings s ON s.key='play:outdoor-venue:'||l.id WHERE l.id=?`).get(p.observed_location_id)||{};
      inc(report.byVenue,visitVenue(name,style)||'other');
      for(const id of p.character_ids)if(groupOf.has(id))participants[groupOf.get(id)].add(id);
      if(p.character_ids.some(id=>guests.has(id)))report.guestMeetings++;
      if(row.world_day!==worldDayAt(at)||p.slot!==SLOTS[slotIndexAt(at)].id||
        p.character_ids.some(id=>map.get(id)!==p.observed_location_id)||p.observed_location_id===w.playerLocation())issue('unverified_presence');
      const memories=all('SELECT character_id FROM character_memories WHERE reason=?','Világmotor esemény '+row.id);
      if(memories.length!==2||p.character_ids.some(id=>memories.filter(m=>m.character_id===id).length!==1))issue('memory_audience');
      report.memories+=memories.length;
      for(const m of p.memories)if(w.recallMemories(m.character_id,{excludePrivate:true,limit:100}).includes(m.text))issue('private_recall');
    }
    last=cursor();
  };
  const timeSet=new Set(samples.keys()),steps=new Set(),checks=new Map();
  function verify(ms,id,location,reason){
    timeSet.add(ms);
    if(!checks.has(ms))checks.set(ms,[]);
    checks.get(ms).push({id,location,reason});
  }
  const end=+dayStart(addDays(start,7));
  for(let n=0;n<7;n++)for(let hour=6;hour<30;hour+=2){
    const at=dayStart(addDays(start,n));at.setHours(hour,0,0,0);
    timeSet.add(+at);steps.add(+at);report.cells++;
  }
  const tripDays=new Set();
  while(timeSet.size){
    const ms=Math.min(...timeSet),at=new Date(ms);
    timeSet.delete(ms);
    setNow(at);
    const day=worldDayAt(at),slot=SLOTS[slotIndexAt(at)].id;
    const locate=await w.prepareOffscreenPositions({day,slot});
    if(!locate)throw Error('Missing clock snapshot '+at.toISOString());
    const positions=()=>locate(cast,{includeWalks:true});
    const map=positions();
    for(const {actor,period} of samples.get(ms)||[]){
      const r=map.why.get(actor);
      if(!r?.guestPeriod){
        local.held++;
        const scene=db.prepare(`SELECT 1 FROM play_conversations WHERE rewound_at IS NULL AND status='open'
          AND (character_id=? OR EXISTS(SELECT 1 FROM json_each(participants_json) WHERE value=?)) LIMIT 1`).get(actor,actor);
        const reason=scene?'scene':r?.kind==='schedule'?(period.requiresSetup?'setup':'unknown'):(r?.kind||'unavailable');
        inc(local.heldBy,reason);
        if(reason==='unknown')issue('unexplained_guest_hold');
        continue;
      }
      if(r.kind!=='schedule'||r.privacy!=='public'||r.work||r.hygiene||r.activity!==period.activity||
        map.get(actor)!==period.location_id||r.localPause!==period.pause)issue('guest_program');
      local.observed++;
      observed.add(actor);
      if(r.localPause)local.quiet++;
      inc(local.byVenue,period.venue);
    }
    // A read-only probe must not trigger extra meetings or route decisions.
    if(!steps.has(ms)&&!checks.has(ms))continue;
    for(const {id,location,reason} of checks.get(ms)||[]){
      if(reason==='intent_transit'?!inTransit(map,id):map.get(id)!==location||reason!=='return'&&map.why.get(id)?.kind!==reason)issue(reason);
      else if(reason==='intent_visit')report.arrivals++;
      else if(reason==='return')report.returns++;
    }
    if(ms>=end)continue;
    // The local Play step after a time advance. The clock moves forward
    // through all departure and arrival boundaries, including trips started
    // during a recheck. The provider-backed scheduler is never started.
    w.resolveIntentVisits(at);
    attendance(map,at);
    const rows=all("SELECT value FROM application_settings WHERE key GLOB 'play:intent-visit:*' AND json_extract(value,'$.leaveAt')=?",ms);
    const departed=rows.length&&positions();
    for(const row of rows){
      const trip=JSON.parse(row.value),id=trip.actorId;
      inc(report.trips,trip.venue);
      if(guests.has(id))inc(report.guestTrips,trip.venue);
      if(tripDays.has(day+'|'+id))issue('duplicate_trip');
      tripDays.add(day+'|'+id);
      if(!inTransit(departed,id))issue('departure');
      if(trip.leaveBy-trip.arriveAt<20*minute||trip.arriveAt<=ms||trip.endAt>end){issue('timing');continue;}
      verify(trip.arriveAt,id,trip.destination,'intent_visit');
      if(trip.leaveBy<trip.endAt)verify(trip.leaveBy,id,null,'intent_transit');
      verify(trip.endAt,id,trip.next,'return');
    }
  }
  report.schedulesAndProfilesUnchanged=before===versions();
  local.people=observed.size;local.distinctWeeks=distinctWeeks.size;
  report.providerRosterUnchanged=roster===digest(autonomous());
  for(const [key,group] of Object.entries(report.groups))group.peopleWhoMet=participants[key].size;
  return report;
}

async function main(){
  const args=process.argv.slice(2),start=args.find(v=>!v.startsWith('--'))||localDay(new Date());
  if(!/^\d{4}-\d\d-\d\d$/.test(start)||localDay(dayStart(start))!==start)throw Error('Expected YYYY-MM-DD');
  const base=path.join(process.env.LOCALAPPDATA||os.tmpdir(),'LivingUniverse','sandbox');
  await mkdir(base,{recursive:true});
  const dataDir=await mkdtemp(path.join(base,'routine-week-')),root=path.join(dataDir,'empty-media');
  let app,now=dayStart(start),calls=0;
  try{
    await copyCatalogue({liveDir:resolveDataDir(),target:dataDir});
    await mkdir(root);
    app=await createApp({root,dataDir,worldClock:()=>now,playRandom:seededRandom(42),
      worldProvider:createMockProvider(()=>{calls++;throw Error('Unexpected provider request');}),
      mcpWrites:null,privateAccess:null,imageGeneration:{},grokConfig:null});
    app.db.prepare("INSERT OR REPLACE INTO application_settings(key,value) VALUES('world:clock',?)").run(JSON.stringify({offset_ms:0,last:null}));
    // Do not invoke Play's end-of-conversation flow or create a summary.
    // The only connection here belongs to the freshly cloned catalogue.
    const releasedInCopy=args.includes('--after-scenes')?app.db.prepare("UPDATE play_conversations SET status='closed',closed_at=? WHERE status='open' AND rewound_at IS NULL")
      .run(now.toISOString()).changes:0;
    await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
    const get=async route=>{
      const response=await fetch('http://127.0.0.1:'+app.server.address().port+route);
      if(!response.ok)throw Error('Creator report failed '+response.status);
      return response.json();
    };
    const result=await inspectWeek({app,start,get,setNow:at=>{now=at;}});
    console.log(JSON.stringify({...result,releasedInCopy,providerRequests:calls},null,2));
    if(calls||Object.keys(result.issues).length||!result.schedulesAndProfilesUnchanged||!result.providerRosterUnchanged)process.exitCode=1;
  }finally{
    try{await app?.close();}finally{await removeCopy(dataDir);}
  }
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await main();
