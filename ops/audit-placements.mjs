/** Read-only source audit. Run node ops/audit-placements.mjs YYYY-MM-DD [--streets].
 * Only an isolated SQLite snapshot is opened by the game. No listeners, providers,
 * schedulers, live clock changes or media access. The report is private.
 */
import {DatabaseSync,backup} from 'node:sqlite';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createApp,resolveDataDir} from '../app/server.mjs';
import {createMockProvider} from '../app/world-ai.mjs';
import {createLocationTree} from '../app/location-tree.mjs';
import {townOf,isPassage,isRegion,isSettlement,travelMinutes} from '../app/place-network.mjs';
import {worldDayAt,slotIndexAt,SLOTS,addDays} from '../app/world-common.mjs';
import {eventPositions} from '../app/play/event-positions.mjs';

process.env.TZ='Europe/Budapest';
const day=process.argv[2]||worldDayAt(new Date());
if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||addDays(day,0)!==day)throw Error('Supply a calendar date YYYY-MM-DD');
const source=path.resolve(resolveDataDir()),base=await fs.realpath(os.tmpdir());
const copy=await fs.mkdtemp(path.join(base,'lu-placement-'));
const reportDir=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'.local','share'),'LivingUniverse','reports');
let app,instant=new Date(day+'T06:00:00');
try{
  const live=new DatabaseSync(path.join(source,'universe.sqlite'),{readOnly:true});
  try{await backup(live,path.join(copy,'universe.sqlite'));}finally{live.close();}
  await fs.copyFile(path.join(source,'location-canvas.json'),path.join(copy,'location-canvas.json'));
  const root=path.join(copy,'empty-media');await fs.mkdir(root);
  app=await createApp({root,dataDir:copy,privateAccess:null,mcpWrites:null,grokConfig:null,imageGeneration:{},worldProvider:createMockProvider(()=>{throw Error('No model calls in an audit');}),worldClock:()=>instant,clockBreakCap:false});
  const all=(sql,...args)=>app.db.prepare(sql).all(...args),w=app.worldEngine.internals;
  app.db.prepare("DELETE FROM application_settings WHERE key='world:clock'").run();
  const tree=await createLocationTree(copy).load(),cast=w.meetable(),palor=w.palor()?.id;
  await w.prepareOffscreenPositions({day,slot:'reggel'});
  const get=id=>tree.byLocation.get(id),town=id=>get(id)&&townOf(tree.byId,get(id).id);
  const pathOf=id=>get(id)?.path||id,places=id=>w.placesOf(id);
  const rows=all('SELECT id,name FROM characters ORDER BY name').map(c=>({...c,status:c.id===palor?'player':cast.some(x=>x.id===c.id)?'meetable':'outside Play',issues:[],samples:[]}));
  const byId=new Map(rows.map(r=>[r.id,r])),issues=new Map();
  function flag(id,kind,detail){
    const r=byId.get(id);if(!r)return;
    const key=JSON.stringify([id,kind,detail]);
    if(!issues.has(key)){const issue={kind,detail,count:0};issues.set(key,issue);r.issues.push(issue);}
    issues.get(key).count++;
  }
  const schedules=new Map(all("SELECT substr(key,16) id,value FROM application_settings WHERE key LIKE 'world:schedule:%'").map(s=>[s.id,JSON.parse(s.value)]));
  const links=new Map(rows.map(r=>[r.id,places(r.id)])),owners=new Map();
  for(const [id,list] of links)for(const p of list)if(p.role==='home'){
    if(!owners.has(p.location_id))owners.set(p.location_id,new Set());
    owners.get(p.location_id).add(id);
  }
  function homes(loc){
    const ids=new Set();
    for(let n=get(loc);n;n=tree.byId.get(n.parent_id))for(const id of owners.get(n.location_id)||[])ids.add(id);
    return ids;
  }
  function check(id,loc,source){
    if(!loc)return;
    const n=get(loc),s=schedules.get(id);
    if(!n||!n.placed)flag(id,'missing or unplaced destination',[source,pathOf(loc)]);
    else if(isRegion(n)||isPassage(n)&&!(/^(street|utca)$/i.test(n.short_name)&&town(loc)?.id===n.parent_id))flag(id,'non-street passage or region',[source,n.path]);
    if(Array.isArray(s?.allowed_location_ids)&&!s.allowed_location_ids.includes(loc))flag(id,'outside allowed locations',[source,pathOf(loc)]);
  }
  let cells=0;
  for(const r of rows){
    const s=schedules.get(r.id)||{},entries=[...(s.entries||[]),...Object.values(s.hours||{}),...(s.cycle?.states||[]).flatMap(st=>Object.values(st.cells||{}))];
    r.scheduleEntries=entries.length;cells+=entries.length;
    for(const e of entries)check(r.id,e.location_id,'schedule');
    const h=s.hygiene||{};
    for(const loc of [h.bath?.location_id,h.bath?.warm_location_id,h.toilet?.location_id,
      h.shift?.locker_id,h.shift?.shower_id,h.emergency?.locker_id,h.emergency?.shower_id])check(r.id,loc,'hygiene');
    for(const p of links.get(r.id))check(r.id,p.location_id,'linked '+p.role);
    if(r.status==='meetable'&&!entries.length&&!links.get(r.id).length)flag(r.id,'no schedule or linked place',null);
  }
  const visits=all('SELECT character_id,location_id,starts_at,ends_at,trim(reason)<>\'\' explained FROM play_occasional_visits');
  const appointments=all("SELECT character_id,location_id,world_day,slot FROM play_appointments WHERE status='accepted'");
  const events=all(`SELECT payload_json,json_extract(payload_json,'$.play_conversation_id') recap,
    (SELECT value FROM application_settings WHERE key='play:event-positions:'||world_events.id) correction
    FROM world_events WHERE status IN ('accepted','applied') AND rewound_at IS NULL AND
    (json_extract(payload_json,'$.location_id') IS NOT NULL OR json_type(payload_json,'$.character_locations')='object')`);
  const plans=all('SELECT character_id,location_id FROM day_plans WHERE rewound_at IS NULL');
  for(const [type,list] of [['visit',visits],['appointment',appointments],['plan',plans]])for(const x of list)check(x.character_id,x.location_id,type);
  for(const e of events)for(const [id,loc] of eventPositions(e).positions)check(id,loc,'historical event');
  const times=new Set(),start=+instant,end=+new Date(addDays(day,7)+'T06:00:00');
  for(let i=0;i<7;i++)for(let h=6;h<30;h+=2){const t=new Date(addDays(day,i)+'T00:00:00');t.setHours(h);times.add(+t);}
  for(const v of visits)for(const t of [Date.parse(v.starts_at)-60000,Date.parse(v.starts_at),Date.parse(v.ends_at)-60000,Date.parse(v.ends_at)])if(t>=start&&t<end)times.add(t);
  const reasons={},skipped=new Map();
  for(const ms of [...times].sort((a,b)=>a-b)){
    instant=new Date(ms);
    const positions=app.playMode.positions();
    for(const [id,v] of positions.skippedVisits){
      const reason=v.conflict==='hideout_without_local_link'?'The hideout visit has no stated reason or local link.':'The visit would interrupt a routine in another town without a stated reason or local link.';
      skipped.set(v.id,{name:byId.get(id).name,visit:pathOf(v.location_id),kept:pathOf(v.usual),reason});
    }
    for(const [id,loc] of positions){
      const r=byId.get(id),why=positions.why.get(id),source=why?.kind||'unknown',role=why?.role;
      const prev=r.samples.at(-1),from=town(prev?.id),to=town(loc);
      const sample={at:instant.toISOString(),day:worldDayAt(instant),slot:SLOTS[slotIndexAt(instant)].id,id:loc,place:pathOf(loc),source,role};
      r.samples.push(sample);reasons[source]=(reasons[source]||0)+1;
      check(id,loc,source);
      if(!loc)continue;
      if(source==='place'&&role==='other')flag(id,'generic linked-place fallback',pathOf(loc));
      const hosts=homes(loc);
      if(hosts.size&&!hosts.has(id))flag(id,'another linked home',[source,pathOf(loc)]);
      // Extra visit-boundary samples do not shorten another man's two-hour
      // routine block. Compare those only for an actual temporary visit.
      if(from&&to&&from.id!==to.id&&isSettlement(from)&&isSettlement(to)&&
        (prev.source==='occasional_visit'||source==='occasional_visit'||ms-Date.parse(prev.at)>=7200000)){
        const minutes=travelMinutes(tree.byId,from.id,to.id,{mode:'car'});
        if(minutes>(ms-Date.parse(prev.at))/60000)flag(id,'cross-town interval shorter than car route',[prev.place,pathOf(loc),prev.source,source,minutes]);
      }
    }
  }
  const streets=[];
  if(process.argv.includes('--streets'))for(let i=0;i<7;i++){
    const date=addDays(day,i),areas=new Map(tree.nodes.filter(n=>!n.archived&&n.placed!==false&&(isSettlement(n)||isRegion(n)))
      .map(n=>[n.id,{date,area:n.path,samples:168,occupied:0,paired:0,walkers:new Set(),first:null}]));
    for(let m=480;m<1320;m+=5){
      instant=new Date(date+'T00:00:00');instant.setMinutes(m);
      const pos=app.playMode.positions(),occupied=new Set(),paired=new Set();
      for(const [id,r] of pos.why){
        if(r.kind!=='street_walk')continue;
        const area=r.street_node_id,stats=areas.get(area),other=r.street_walk.partner_id,node=get(pos.get(id));
        if(!stats||node&&node.id!==area&&(!isPassage(node)||node.parent_id!==area))throw Error('Walk outside its local map');
        if(other&&(pos.get(other)!==pos.get(id)||pos.why.get(other)?.street_node_id!==area||pos.why.get(other)?.street_walk?.partner_id!==id))throw Error('Separated street pair');
        occupied.add(area);if(other)paired.add(area);
        stats.walkers.add(byId.get(id).name);stats.first??=instant.toTimeString().slice(0,5);
      }
      for(const area of occupied)areas.get(area).occupied++;
      for(const area of paired)areas.get(area).paired++;
    }
    for(const stats of areas.values())streets.push({...stats,walkers:[...stats.walkers]});
  }
  // Independently inspect the base schedule, including people whose current
  // scene would otherwise mask the entire week. Only the disposable copy changes.
  app.db.exec("BEGIN; UPDATE play_conversations SET status='closed' WHERE status='open' AND mode='intimate'; DELETE FROM play_occasional_visits; DELETE FROM play_solo_actions; UPDATE play_appointments SET status='declined_by_palor' WHERE status='accepted'; UPDATE world_events SET rewound_at='audit' WHERE rewound_at IS NULL; UPDATE day_plans SET rewound_at='audit' WHERE rewound_at IS NULL; DELETE FROM application_settings WHERE key='play:state'");
  let baseSamples=0;
  try{
    for(const ms of [...times].sort((a,b)=>a-b)){
      instant=new Date(ms);
      if(instant.getMinutes()||instant.getHours()%2)continue;
      const positions=app.playMode.positions({walks:false});
      for(const [id,loc] of positions){
        const r=byId.get(id),why=positions.why.get(id);
        (r.routine||=[]).push({at:instant.toISOString(),place:pathOf(loc),source:why?.kind||'unknown'});
        check(id,loc,'base routine');baseSamples++;
      }
    }
  }finally{app.db.exec('ROLLBACK');}
  const summary={day,through:addDays(day,6),catalogue:rows.length,meetable:cast.length,schedules:schedules.size,cells,samplesPerPerson:times.size,visits:visits.length,acceptedAppointments:appointments.length,plans:plans.length,locatedEvents:events.length,recaps:events.filter(e=>e.recap).length,reasons,flags:{}};
  for(const r of rows)for(const k of new Set(r.issues.map(x=>x.kind)))summary.flags[k]=(summary.flags[k]||0)+1;
  summary.baseSamples=baseSamples;summary.skippedVisits=[...skipped.values()];
  summary.correctedEvents=events.filter(e=>e.correction).length;
  if(streets.length)summary.streets=streets;
  const report={summary,scope:'Budapest game time. JSON timestamps are UTC. The first pass holds currently open scenes and includes saved events, appointments and visits. The second pass isolates normal routines. Both are projections from a snapshot. Neither predicts future choices. Static checks cover saved weekly, seasonal, two-hour, cycle and hygiene destinations. Home links can include an entire district, shared venue or forest. A match alone does not establish a private visit.',rows};
  await fs.mkdir(reportDir,{recursive:true});
  const file=path.join(reportDir,'placements-'+day+'-'+Date.now()+'.json');
  await fs.writeFile(file,JSON.stringify(report,null,2),{flag:'wx',mode:0o600});
  const clean=s=>String(s||'—').replace(/[|\r\n]/g,' ');
  const lines=['# Living Universe placement review',day+' through '+summary.through,'',
    'Checked '+rows.length+' catalogue records. '+cast.length+' characters can appear in Play. Palor is player-controlled. The remaining '+(rows.length-cast.length-1)+' records are outside the active cast.','',
    'Reviewed '+cells+' saved schedule entries, '+appointments.length+' accepted appointments, '+plans.length+' daily plans, '+visits.length+' one-off visits and '+events.length+' historical events with locations. '+summary.recaps+' of those events are conversation summaries and cannot assign a current location.','',
    'Applied '+summary.correctedEvents+' stored event placement corrections while resolving the snapshot. The source narratives remain intact.','',
    'Resolved '+(cast.length*times.size)+' placements at two-hour intervals and visit boundaries, plus '+baseSamples+' routine-only samples. '+report.scope,'',
    ...(streets.length?['## Local walks by map','', 'Five-minute samples from 08:00 until 22:00. Counts include only short walks, with existing commitments held as in this snapshot.','',
      ...streets.map(s=>'- '+s.date+' '+clean(s.area)+' — '+s.occupied+'/'+s.samples+' occupied, '+s.paired+' with a pair stopping to talk. '+s.walkers.map(clean).join(', ')),'']:[]),
    '## Visits skipped by the current rules','',
    ...[...skipped.values()].map(x=>'- **'+clean(x.name)+'** stays at '+clean(x.kept)+'. Proposed stop was '+clean(x.visit)+'. '+x.reason),'',
    '## Records worth reviewing','',
    ...rows.filter(r=>r.issues.length).map(r=>'### '+clean(r.name)+'\n\n'+r.issues.map(i=>'- '+i.kind+' — '+(Array.isArray(i.detail)?i.detail.map(clean).join(' / '):clean(i.detail))).join('\n')+'\n'),
    '## Full roster','','| Character | Role | Schedule entries | Distinct places sampled |','|---|---|---:|---:|',
    ...rows.map(r=>'| '+clean(r.name)+' | '+r.status+' | '+r.scheduleEntries+' | '+new Set(r.samples.map(x=>x.id).filter(Boolean)).size+' |')];
  await fs.writeFile(file.replace(/\.json$/,'.md'),lines.join('\n')+'\n',{flag:'wx',mode:0o600});
  console.log(JSON.stringify(summary),file);
}finally{
  await app?.close();
  const resolved=await fs.realpath(copy);
  if(path.dirname(resolved)===base&&path.basename(resolved).startsWith('lu-placement-'))await fs.rm(resolved,{recursive:true,force:true});
}
