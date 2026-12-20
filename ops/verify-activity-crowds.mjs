// node ops/verify-activity-crowds.mjs [--week=YYYY-MM-DD] [--db=...] [--root=...]
// Local, read-only catalogue check. No app boot, provider call or simulation.
// The separate --crowd Edge check exercises the viewport with synthetic art.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {readFileSync,realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {BACKDROP_OK_SQL} from '../app/play/backdrops.mjs';
import {createSchedules} from '../app/play/schedules.mjs';
import {worldDayAt} from '../app/world-common.mjs';
import {poseCoverage} from '../app/play/pose-coverage.mjs';
import {calibratedRoom,roomPoseSprite} from '../app/public/play-scene.js';
import {assignActivitySlots} from '../app/public/play-seating.js';
import {entryPose} from '../app/public/gardony-staging.js';

const option=name=>process.argv.find(s=>s.startsWith('--'+name+'='))?.slice(name.length+3);
const root=realpathSync(option('root')||fileURLToPath(new URL('../',import.meta.url)));
const week=option('week')||worldDayAt(new Date());
const db=new DatabaseSync(option('db')||path.join(process.env.LOCALAPPDATA,'LivingUniverse','desktop-catalogue','universe.sqlite'),{readOnly:true});
const all=(sql,...params)=>db.prepare(sql).all(...params),one=(sql,...params)=>db.prepare(sql).get(...params);
const read=key=>JSON.parse(one('SELECT value FROM application_settings WHERE key=?',key)?.value||'null');
const hashes=new Map();
function hash(file){
  if(!hashes.has(file)){
    const full=realpathSync(path.resolve(root,file)),relative=path.relative(root,full);
    if(relative.startsWith('..')||path.isAbsolute(relative))throw Error('Asset outside the catalogue');
    hashes.set(file,createHash('sha256').update(readFileSync(full)).digest('hex'));
  }
  return hashes.get(file);
}
try{
  db.exec('BEGIN');
  const people=all("SELECT c.id FROM characters c JOIN application_settings s ON s.key='world:schedule:'||c.id")
    .filter(p=>!read('world:schedule:'+p.id)?.advisory);
  const nodes=all("SELECT id location_id,name FROM locations").filter(n=>/kávézó|(?:^|[ -])park$/iu.test(n.name));
  const photos=new Map(nodes.map(n=>[n.location_id,one(`SELECT m.id,m.relative_path FROM locations l
    JOIN media_tags t ON t.tag_id=l.tag_id JOIN active_media m ON m.id=t.media_id AND m.kind='image'
    LEFT JOIN media_roles r ON r.media_id=m.id AND r.role='location'
    WHERE l.id=? AND ${BACKDROP_OK_SQL} ORDER BY (r.media_id IS NULL),m.relative_path LIMIT 1`,n.location_id)]));
  const images=new Map([...photos].map(([id,m])=>[id,m?.id]));
  const backgroundHash=id=>hash([...photos.values()].find(m=>m?.id===id).relative_path);
  const calibrationRecord=(id,image)=>read('play:room-calibration:'+id+':'+image);
  const rows=new Map();
  const sprites={forCharacter:(id,{outfit})=>{
    const key=id+'|'+outfit;
    if(!rows.has(key)){
      const list=all(`SELECT id,character_id,expression,outfit,width,height,relative_path,sha256 FROM character_sprites s
        WHERE s.character_id=? AND s.outfit=? AND s.missing=0 AND NOT EXISTS
        (SELECT 1 FROM sprite_rejections r WHERE r.sprite_id=s.id AND r.sha256=s.sha256)
        ORDER BY updated_at DESC,relative_path DESC`,id,outfit);
      rows.set(key,list.filter((s,i)=>list.findIndex(x=>x.expression===s.expression)===i));
    }
    return rows.get(key);
  }};
  const schedules=createSchedules({one});
  const weekCells=new Map(people.map(({id})=>[id,schedules.week(id,week).cells]));
  const report=await poseCoverage({people,nodes,one,all,sprites,images,backgroundHash,calibrationRecord,weekCells});
  const stats={week,baseCases:report.rows.length,ready:0,activities:0,propWalks:0,crowds:0,maxPublicRoster:0,
    maxFullFigures:0,retained:0,focusedFromPortrait:0};
  const issues=new Map();
  const issue=(id,site,reason)=>issues.set([id,site,reason].join('|'),{actor:id,site,reason});
  const publicAt=(cell,site)=>cell?.location_id===site&&(!cell.privacy||cell.privacy==='public');
  const actor=(id,activity)=>({id,activity,room_poses:sprites.forCharacter(id,{outfit:'room_pose'})});
  const select=(person,room,talk=null)=>roomPoseSprite(person,talk,room,null,'dressed');
  if(!report.rows.length)throw Error('No public café or park cases found');
  for(const site of new Set(report.rows.map(r=>r.locationId))){
    const image_id=images.get(site),image_sha256=image_id&&backgroundHash(image_id);
    const room=calibratedRoom({node:{location_id:site},image_id,image_sha256,room_calibration:calibrationRecord(site,image_id),
      activity_poses:read('play:activity-poses:'+site+':'+image_sha256)});
    if(!room){issue(null,site,'missing or changed backdrop');continue;}
    for(const row of report.rows.filter(r=>r.locationId===site)){
      const id=row.actorId;
      if(row.reason!=='ok')issue(id,site,row.reason);
      else stats.ready++;
      const schedule=read('world:schedule:'+id);
      const cells=[...Object.values(schedule.hours||{}),...(schedule.entries||[])];
      for(const activity of new Set(cells.filter(c=>publicAt(c,site)).map(c=>c.activity))){
        const park=row.kind==='park';
        if(!(park?/sétál/iu.test(activity):/leül|üldögél|széken ül/iu.test(activity)))continue;
        if(!park&&(/tanul|jegyzet/iu.test(activity)!==(row.kind==='study')))continue;
        const prop=park&&(/vázlatokat készít/iu.test(activity)?'seta-park-vazlat':/szótárfüzettel/iu.test(activity)?'seta-park-szotar':null);
        const pose=select(actor(id,activity),room);
        stats.activities++;
        if(prop)stats.propWalks++;
        if(pose?.character_id!==id||pose?.expression!==(prop||row.expression))issue(id,site,'activity '+(prop||row.expression));
        if(pose&&hash(pose.relative_path)!==pose.sha256)issue(id,site,'sprite fingerprint');
      }
    }
    for(let i=0;i<84;i++){
      const cast=[];
      for(const [id,cells] of weekCells)if(publicAt(cells[i],site))cast.push(actor(id,cells[i].activity));
      stats.maxPublicRoster=Math.max(stats.maxPublicRoster,cast.length);
      if(cast.length<2)continue;
      const poses=new Map(cast.map(p=>[p.id,select(p,room)]));
      const assigned=assignActivitySlots(cast,poses,{room});
      if(assigned.size<2)continue;
      stats.crowds++;
      const used=[];
      for(const [id,pose] of assigned){
        const base=poses.get(id),person=cast.find(p=>p.id===id);
        if(pose){
          const m=pose.placement;
          if(used.some(p=>m.slot!=null&&m.slot===p.slot||m.x<p.x+p.width&&p.x<m.x+m.width))issue(id,site,'overlap');
          used.push(m);
        }
        const entry=entryPose({location_id:site,image_id,image_sha256,people:[{...person,visible_cut:{
          expression:base.expression,outfit:'dressed',state:/^ulo-/.test(base.expression)?'seated':'standing',slot_index:pose?.slot_index}}]});
        const talk={status:'open',channel:'in_person',location_id:site,entry_pose:entry,character:{id},lines:[]};
        const cut=select({...person,activity:''},room,talk);
        const focused=assignActivitySlots([person],new Map([[id,cut]]),{room,entry}).get(id);
        if(!focused||focused.id!==base.id||focused.character_id!==id||pose&&focused.slot_index!==pose.slot_index)
          issue(id,site,'focus or reload');
        else if(pose)stats.retained++;
        else stats.focusedFromPortrait++;
      }
      stats.maxFullFigures=Math.max(stats.maxFullFigures,used.length);
    }
  }
  if(!stats.crowds)issue(null,null,'no simultaneous scheduled poses');
  console.log(JSON.stringify({...stats,issues:[...issues.values()]},null,2));
  if(issues.size)process.exitCode=1;
}finally{db.close();}
