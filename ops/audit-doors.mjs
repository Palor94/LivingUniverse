import {fork} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isSettlement,kindOf,townOf,isPassage,isRegion,isOriginName,originIndex} from '../app/place-network.mjs';
import {district} from '../app/district-paths.mjs';
import {streetApproaches,streetPhoto,cornerAvailable,villageLane} from '../app/public/play-street.js';
import {mappedPlaces} from '../app/public/play-door.js';
import {physicalNetwork} from '../app/physical-network.mjs';

// Audit the same projected exits Play receives, including entry redirects.
// Only issue GETs to an isolated sandbox copy. Keep private names outside Git.
export function auditDoors(nodes,places,occupied){
  const by=new Map(nodes.map(n=>[n.id,n])),errors=[],rows=[],links=new Map(),reverse=new Map();
  const live=n=>n&&(!n.kind||n.kind==='place')&&n.placed!==false&&!n.archived;
  const label=n=>n.path||n.name;
  function inside(id,ancestor){for(let n=by.get(id);n;n=by.get(n.parent_id))if(n.id===ancestor)return true;return false;}
  const arrival=(id,n)=>n.origin_id&&!inside(id,n.id)?n.origin_id:n.id;
  function add(a,b){
    if(!links.has(a))links.set(a,new Set());
    if(!reverse.has(b))reverse.set(b,new Set());
    links.get(a).add(b);reverse.get(b).add(a);
  }
  const settlements=nodes.filter(n=>live(n)&&isSettlement(n));
  for(const n of nodes){
    const t=townOf(by,n.id),place=places.get(n.id),markers=place?.room_exits||{},doors=place?.physical_exits||[];
    const type=!live(n)?'group':isPassage(n)?'passage':!isSettlement(t)?'transport collection':
      kindOf(n)==='vehicle'&&!occupied.has(n.location_id)?'parked vehicle':
      n.origin_id&&kindOf(n)!=='nature'?'entry redirect':isSettlement(n)||isRegion(n)||!n.location_id&&!n.origin_id?'map':'room';
    const row={id:n.id,name:label(n),town:t?.id,type,photo:place?.image_id||null,doors:[],unplaced:[]};
    rows.push(row);
    if(!live(n)||isPassage(n))continue;
    if(!Array.isArray(place?.physical_exits))errors.push([n.id,'missing exit list']);
    for(const d of doors){
      const target=by.get(d.id),m=markers[d.id];
      if(!live(target)||isPassage(target)||target.id===n.id){errors.push([n.id,'invalid destination',d.id]);continue;}
      if(row.doors.some(x=>x.to===d.id))errors.push([n.id,'duplicate',d.id]);
      if(kindOf(target)==='vehicle'&&!occupied.has(target.location_id))errors.push([n.id,'empty vehicle',d.id]);
      if(m?.x!=null||m?.y!=null){
        if(![m.x,m.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1))errors.push([n.id,'invalid coordinates',d.id]);
      }else row.unplaced.push(d.id);
      const at=arrival(n.id,target);
      if(!live(by.get(at)))errors.push([n.id,'unavailable arrival',at]);
      if(type!=='map')add(n.id,at);
      row.doors.push({to:d.id,arrival:at,name:d.name,marker:m||null});
    }
    for(const id of Object.keys(markers))if(!doors.some(d=>d.id===id))errors.push([n.id,'stale displayed mark',id]);
    if(type==='map'){
      const pins=mappedPlaces(n,id=>nodes.filter(c=>c.parent_id===id&&live(c)));
      row.mapTargets=pins.map(pin=>pin.region?pin.id:pin.origin_id||pin.id);
      if(t&&t!==n)row.mapTargets.push(t.id);
      for(const dest of row.mapTargets)add(n.id,dest);
    }
  }
  function reached(graph,start){
    const seen=new Set([start]);for(const a of seen)for(const b of graph.get(a)||[])seen.add(b);return seen;
  }
  for(const t of settlements){
    const outward=reached(links,t.id),inward=reached(reverse,t.id);
    for(const r of rows.filter(r=>r.town===t.id&&['room','map'].includes(r.type))){
      if(!outward.has(r.id))errors.push([r.id,'unreachable from town']);
      if(!inward.has(r.id))errors.push([r.id,'no way back to town']);
    }
  }
  const types={};for(const r of rows)types[r.type]=(types[r.type]||0)+1;
  const counts={nodes:nodes.length,towns:settlements.length,types,exits:rows.reduce((s,r)=>s+r.doors.length,0),
    positioned:rows.reduce((s,r)=>s+r.doors.length-r.unplaced.length,0),errors:errors.length};
  return {counts,errors,scope:'Directed reachability from and back to each settlement through visible exits and arrival redirects. Unplaced lists edge arrows or missing anchors. Image contents and physical adjacency still require visual judgement. Transport collection assets are outside the settlement tree.',rows};
}

// 2026-12-07: The ordinary Play overview can advance time even on GET.
async function existingSandbox(){
  const get=async route=>{
    const response=await fetch('http://127.0.0.1:4327/api/'+route,{redirect:'error',signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error(route+' '+response.status);
    return response.json();
  };
  const verify=async()=>{
    const status=await get('dev/sandbox-status');
    if(status.sandbox!==true||status.ai!=='mock')throw Error('Expected the mock sandbox on 4327');
  };
  await verify();
  const canvas=await get('location-canvas/export'),presence=await get('play/map-presence');
  const revision=canvas.revisions.find(r=>r.id===canvas.approved_head)||canvas.revisions.at(-1);
  const nodes=[],places=new Map(),layouts=new Map();
  for(const raw of revision.state.nodes){
    if(raw.archived||raw.kind==='type-source')continue;
    if(raw.kind&&raw.kind!=='place'){nodes.push({id:raw.id,name:raw.name,kind:raw.kind,parent_id:raw.parent_id});continue;}
    const id=encodeURIComponent(raw.id),p=await get('play/place/'+id+'?preview=1');
    if(p.node.id!==raw.id)throw Error('Unexpected place in preview');
    const n={...p.node,image_id:p.image_id,passage:isPassage(p.node),region:isRegion(p.node),origin:isOriginName(p.node)};
    nodes.push(n);places.set(n.id,{image_id:p.image_id,physical_exits:p.physical_exits,room_exits:p.room_exits});
  }
  const origins=originIndex(nodes);
  for(const n of nodes)if(n.id!==district.house)n.origin_id=origins.get(n.id)?.id;
  const occupied=new Set(presence.people.map(p=>p.location_id).filter(Boolean));
  const report=auditDoors(nodes,places,occupied);
  for(const r of report.rows.filter(r=>r.type==='map'))layouts.set(r.id,await get('play/town-layout/'+encodeURIComponent(r.id)+'?preview=1'));
  await verify();
  report.source={port:4327,ai:'mock',revision:revision.id,readAt:new Date().toISOString()};
  report.coverage=coverage(nodes,places,layouts,report.rows);
  await save(report);
  console.log(JSON.stringify(report.coverage.totals));
}

function coverage(nodes,places,layouts,rows){
  const by=new Map(nodes.map(n=>[n.id,n])),lookup=id=>by.get(id),name=id=>lookup(id)?.path||lookup(id)?.name||id;
  const kids=id=>nodes.filter(n=>n.parent_id===id&&n.placed!==false);
  const directions=new Set(['left','right','forward','back','up','down']);
  const positioned=m=>[m?.x,m?.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1);
  const totals={positioned:0,directionOnly:0,unmarked:0,missingPhoto:0,planPins:0,savedPins:0,photoLinks:0};
  const review=[],missing=[],streets=[],unreachable=[],nearbyMarks=[],byType={};
  const byRow=new Map(rows.map(r=>[r.id,r]));
  const links=new Map(),reverse=new Map(),seenPairs=new Set();
  for(const r of rows){
    if(r.type==='room'&&!r.photo)totals.missingPhoto++;
    const group=byType[r.type]??={positioned:0,directionOnly:0,unmarked:0};
    for(const d of r.doors){
      const m=d.marker,dir=m?.dir,from=r.name,to=name(d.to);
      const kind=positioned(m)?'positioned':directions.has(dir)?'directionOnly':'unmarked';
      totals[kind]++;group[kind]++;
      if(kind==='unmarked')missing.push({from,to});
      if(positioned(m))for(const other of r.doors){
        if(other===d)break;
        const b=other.marker;
        if(positioned(b)&&Math.hypot(m.x-b.x,m.y-b.y)<.03)nearbyMarks.push({from,to,other:name(other.to)});
      }
      if(dir&&!directions.has(dir))review.push({from,to,reason:'invalid direction',dir});
      if(positioned(m)&&(dir==='left'&&m.x>.75||dir==='right'&&m.x<.25))review.push({from,to,reason:'arrow on opposite image side',dir,x:m.x});
      const back=byRow.get(d.arrival)?.doors.find(x=>x.arrival===r.id);
      const pair=[r.id,d.arrival].sort().join('|');
      if(!seenPairs.has(pair)&&dir&&back?.marker?.dir===dir){
        review.push({from,to,reason:['up','down'].includes(dir)?'same vertical direction both ways':'same camera-relative direction both ways',dir});
        seenPairs.add(pair);
      }
      if(!links.has(r.id))links.set(r.id,new Set());
      if(!reverse.has(d.arrival))reverse.set(d.arrival,new Set());
      links.get(r.id).add(d.arrival);reverse.get(d.arrival).add(r.id);
    }
  }
  const reach=(graph,start)=>{const ids=new Set([start]);for(const id of ids)for(const next of graph.get(id)||[])ids.add(next);return ids;};
  for(const [id,layout] of layouts){
    const town=lookup(id),pins=mappedPlaces(town,kids),ids=new Set(pins.map(n=>n.id));
    const valid=([x,y]=[])=>Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=1200&&y>=0&&y<=layout.height;
    const saved=pins.filter(n=>Array.isArray(layout.positions[n.id])&&valid(layout.positions[n.id]));
    const street=kids(id).find(n=>n.passage&&/^(utca|street)$/iu.test(n.short_name||n.name));
    const picture=street?.image_id||town.image_id,area={town,places:pins,lookup,night:false};
    const paths=[...streetApproaches(id,true),...streetApproaches(id,false,picture)];
    const linked=new Set(paths.map(([to])=>to).filter(to=>ids.has(to)));
    // 2026-12-07: The junction and lane are explicit links outside the generic approach table.
    if(cornerAvailable(area)){
      for(const to of ['3598fe57-8e91-4e76-be13-b22bea334381','8c3c2307-9b71-49b4-a6e8-72ce5323428f']){
        for(let n=lookup(to);n;n=lookup(n.parent_id))if(ids.has(n.id)){linked.add(n.id);break;}
      }
      if(villageLane(area))linked.add('4332e020-e62f-4ff7-8c1a-3707c52cfe75');
    }
    const out=reach(links,id),back=reach(reverse,id);
    if(isSettlement(town))for(const r of rows.filter(r=>r.town===id&&['room','map'].includes(r.type))){
      if(!out.has(r.id)||!back.has(r.id))unreachable.push({name:r.name,fromTown:out.has(r.id),toTown:back.has(r.id)});
    }
    const main=isSettlement(town)||town.region;
    if(main){totals.planPins+=pins.length;totals.savedPins+=saved.length;totals.photoLinks+=linked.size;}
    streets.push({name:name(id),main,planImage:!!layout.image,previewImage:!!picture,namedStreetImage:!!street?.image_id,dayVista:!!streetPhoto(id,false),
      pins:pins.length,saved:saved.length,missingPositions:pins.filter(n=>!(n.id in layout.positions)).map(n=>name(n.id)),
      invalidPositions:Object.entries(layout.positions).filter(([key,v])=>ids.has(key)&&(!Array.isArray(v)||!valid(v))).map(([key])=>name(key)),
      stalePositions:Object.keys(layout.positions).filter(key=>!ids.has(key)),photoLinks:[...linked].map(name),
      withoutPhotoLink:pins.filter(n=>!linked.has(n.id)).map(n=>name(n.id)),
      unmatchedApproaches:paths.filter(([to])=>!ids.has(to)).map(([to])=>name(to)),
      surveyedExits:Object.entries(places.get(id).room_exits||{}).filter(([,m])=>positioned(m)).map(([to])=>name(to))});
  }
  return {totals:{...totals,directionReview:review.length,doorsOnlyUnreachable:unreachable.length,nearbyMarks:nearbyMarks.length},byType,
    scope:'Door-only paths exclude map shortcuts. Pin totals cover settlements and regions. Saved plan coordinates exclude generated layouts. Preview images may be inherited. Photo links count explicit daytime approach signs and junction paths across views, separately from surveyed exits. Nearby marks are less than 0.03 apart in normalized image coordinates. A repeated direction may reflect a changed viewpoint. Inspect photographs before changing markers.',
    streets,unreachable,review,nearbyMarks,missing};
}

async function save(report){
  const dir=path.join(process.env.LOCALAPPDATA||homedir(),'LivingUniverse','reports','door-audit');
  await mkdir(dir,{recursive:true});
  const file=path.join(dir,new Date().toISOString().replace(/[:.]/g,'-')+'.json');
  await writeFile(file,JSON.stringify(report,null,2),{flag:'wx'});
  console.log(report.counts,file);if(report.errors.length)process.exitCode=1;
}
async function main(){
  if(process.argv.length===3&&process.argv[2]==='--existing-4327')return existingSandbox();
  if(process.argv.length>2)throw Error('Usage: node ops/audit-doors.mjs [--existing-4327]');
  const child=fork(fileURLToPath(new URL('./sandbox.mjs',import.meta.url)),['--port','0','--seed','42'],{windowsHide:true,stdio:['ignore','ignore','inherit','ipc']});
  try{
    const {port}=await Promise.race([once(child,'message').then(([m])=>m),once(child,'exit').then(()=>{throw Error('Sandbox failed to start');})]);
    const get=async p=>{const r=await fetch('http://127.0.0.1:'+port+p,{redirect:'error'});if(!r.ok)throw Error(p+' '+r.status);return r.json();};
    if(!(await get('/api/dev/sandbox-status')).sandbox)throw Error('Expected isolated sandbox');
    const {nodes,people}=await get('/api/play'),places=new Map();
    for(const n of nodes)if(!n.kind||n.kind==='place')places.set(n.id,await get('/api/play/place/'+encodeURIComponent(n.id)));
    const report=auditDoors(nodes,places,new Set(people.map(p=>p.location_id).filter(Boolean)));
    // Exercise conditional vehicle doors without changing any schedules.
    const records=new Map([...places].map(([id,p])=>[id,{exits:p.room_exits,physicalLayout:1,districtLayout:1}]));
    report.vehicleChecks={};
    for(const [name,occupied] of [['empty',new Set()],['occupied',new Set(nodes.map(n=>n.location_id).filter(Boolean))]]){
      const g=physicalNetwork(nodes,{records,occupied});
      const simulated=new Map([...places].map(([id,p])=>[id,{...p,physical_exits:g.exits(id),room_exits:g.markers(id)}]));
      const check=auditDoors(nodes,simulated,occupied);
      report.vehicleChecks[name]={counts:check.counts,errors:check.errors};
      if(check.errors.length)process.exitCode=1;
    }
    await save(report);
  }finally{if(child.connected)child.send('sandbox-stop');}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
