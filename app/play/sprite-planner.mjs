import {createHash} from 'node:crypto';
import path from 'node:path';
import {slotIndexAt} from '../world-common.mjs';
import {calibratedRoom} from '../public/play-scene.js';
import {inferPose,placementFor,planOutfits,poseNames,spriteCue,suggestedPlacement} from '../public/sprite-plan.js';

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const lights=['soft morning light','daytime light','warm evening light','local artificial night light'];

// Use the actual weekly resolver, including shift cycles. Sample short visits
// independently since none of them has to intersect a two-hour grid boundary.
export function publicActions({schedule,week,resolve,places}){
  if(!schedule||schedule.advisory)return [];
  const found=new Map();
  function add(cell,at){
    if(!cell?.activity?.trim()||cell.privacy!=='public'||cell.hygiene)return;
    const {location_id,activity}=cell,location=places.get(location_id);
    if(!location)return;
    const slot=slotIndexAt(at),key=digest([location_id,activity,slot]).slice(0,20);
    const time=at.toTimeString().slice(0,5);
    if(!found.has(key))found.set(key,{key,location_id,location,activity,slot,time,kind:inferPose(activity)});
  }
  for(const time of week.times.filter((_,i)=>i%12===0)){
    for(const w of schedule.windows||[]){
      const at=new Date(time);
      at.setHours(0,w.start+(w.start<360?1440:0),0,0);
      const hit=resolve(at);
      if(hit?.short_visit)add(hit,at);
    }
  }
  week.cells.forEach((cell,i)=>add(cell,week.times[i]));
  return [...found.values()];
}

export async function spritePlanner({one,run,transaction,fail,people,nodes,schedules,start,placeImages,
  backgroundHash,calibrationRecord,sprites,venueOutfit,eligible=()=>true},args){
  const read=(key,d=null)=>JSON.parse(one('SELECT value FROM application_settings WHERE key=?',key)?.value||'null')??d;
  const cid=args.character_id;
  if(!cid)return {people:people.map(({id,name})=>({id,name}))};
  if(!people.some(c=>c.id===cid))throw fail('Ismeretlen szereplő.',404);
  const local=new Map(nodes.filter(n=>n.location_id&&n.placed!==false&&!n.archived).map(n=>[n.location_id,n]));
  const schedule=read('world:schedule:'+cid),week=schedules.week(cid,start);
  const places=new Map();
  for(const id of new Set([...week.cells,...(schedule?.windows||[])].map(c=>c?.location_id))){
    const node=local.get(id);
    if(node&&eligible(node))places.set(id,node.short_name||node.name);
  }
  const actions=publicActions({schedule,week,places,resolve:schedules.travelSource(cid).load().resolve});
  if(!args.key)return {actions};
  const action=actions.find(a=>a.key===args.key);
  if(!action)throw fail('A nyilvános napirendi tevékenység megváltozott.',409);
  const {activity,location_id,location,slot}=action;
  const image_id=placeImages(slot).get(location_id);
  const image_sha256=image_id&&await backgroundHash(image_id);
  if(!image_sha256)throw fail('Ehhez a helyszínhez még nincs saját olvasható háttérkép.',409);
  const photo={image_id,image_sha256},node=local.get(location_id);
  const room=calibratedRoom({node,...photo,room_calibration:calibrationRecord(location_id,image_id)});
  const key='play:scheduled-sprites:'+location_id,bindings=read(key,[]);
  const samePhoto=b=>b.image_id===image_id&&b.image_sha256===image_sha256;
  const match=bindings.find(b=>b.character_id===cid&&b.activity===activity&&(!b.image_id||samePhoto(b)));
  const kind=args.kind??match?.placement?.kind??action.kind;
  const outfit=args.outfit??match?.outfit??venueOutfit(cid,node)??(/szauna|medence|uszoda/iu.test(location)?'swimwear':
    /félmeztelen|póló nélkül|meztelen felsőtest/iu.test(activity)?'shirtless':'dressed');
  if(!Object.hasOwn(poseNames,kind)||!planOutfits.includes(outfit))throw fail('Ismeretlen testhelyzet vagy öltözet.');
  const measured=match?.placement?.kind===kind?match:
    bindings.find(b=>samePhoto(b)&&b.placement?.kind===kind&&b.reusable!==false);
  const suggestion=measured?{...measured.placement,source:'saved'}:
    suggestedPlacement({kind,image:image_id,hash:image_sha256,floor:room?.floor});
  const placement=placementFor(kind,args.placement??suggestion);
  if(!placement)throw fail('Ellenőrizd a támasz és a fej helyét a képen.');
  const plan={version:1,character_id:cid,location_id,location,activity,...photo,placement,outfit,light:lights[slot]};
  const p=sprites.promptFor(cid,{plan});
  const candidates=p.sprite_references.filter(r=>r.character_id===cid&&planOutfits.includes(r.outfit)&&r.expression==='alap');
  const source=candidates.find(r=>r.outfit===outfit)||candidates.find(r=>r.outfit==='dressed')||candidates[0];
  const references=[...(p.references||[]),...(source?[source]:[])];
  const ready=p.generation_ready!==false&&!!p.base&&references.length>0;
  const expression='helyzet-'+kind+'-'+digest([cid,location_id,activity,image_sha256,kind,outfit,slot]).slice(0,16)+'p';
  const file=expression+'.png';
  const row=sprites.forCharacter(cid,{outfit:'room_pose'}).find(r=>r.expression===expression);
  const output=row&&p.sprite_references.find(r=>r.sprite_id===row.id&&r.width>0&&r.height>0);
  const needsPoint=!args.placement&&suggestion.source==='manual';
  const prompt=ready&&!needsPoint?p.base:null;
  const revision=digest([plan,p.base,references,output?.sha256,match]);
  const result={plan,source:args.placement?'adjusted':suggestion.source,needsPoint,revision,prompt,expression,
    save_as:path.join(p.folder,'pózok',file),name:p.name,reference_policy:p.reference_policy,references,output,
    reusable:args.apply?args.reusable!==false:measured?.reusable!==false,
    active:!!output&&match?.sprite_id===output.sprite_id&&match.sha256===output.sha256&&samePhoto(match)&&
      digest(placement)===digest(match.placement),
    warning:!ready?'Ehhez a szereplőhöz hiányzik a használható saját referencia.':
      needsPoint?'Jelöld be a támaszt a képen, majd ellenőrizd a méretet.':null};
  if(!args.apply)return result;
  if(!prompt||!output||args.revision!==revision||args.sprite_id!==output.sprite_id||args.sha256!==output.sha256||
    args.face_ok!==true||args.body_ok!==true||args.contact_ok!==true)
    throw fail('A terv, a kép vagy az ellenőrzés hiányos vagy megváltozott. Frissítsd az előnézetet.',409);
  // Only presentation metadata changes. Keep earlier assignments and files.
  const item={character_id:cid,location_id,activity,outfit,expression,...photo,placement,
    sprite_id:output.sprite_id,sha256:output.sha256,cue:spriteCue(activity),scale:1,
    reusable:args.reusable!==false,action_key:action.key,
    plan_version:plan.version,revision,reviewed_at:new Date().toISOString()};
  transaction(()=>{
    const next=[item,...bindings.filter(b=>b.sprite_id!==item.sprite_id||b.sha256!==item.sha256)];
    run('INSERT INTO application_settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,JSON.stringify(next));
  });
  return {...result,active:true};
}
