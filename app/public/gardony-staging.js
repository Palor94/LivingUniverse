// Image-bound outdoor placement. Only the supplied present cast is staged here.
import {gardonyNudi} from './room-layout.js';
import {visiblePosture,spriteAvailable} from './play-seating.js';
export const reedsId='00512c0b-4bd1-4c73-a213-b02c275289ea';
export const nookId='883ddda2-fd94-48f5-b23a-c02aee6dacbb';
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
export const gardonyStages=new Map([
 [reedsId,{backdrop:'114ee7d7-71e5-4d40-932f-7f9f01fcbd03',fingerprint:'d99e535548d06514fa7f3fa3aab85170f24f51304576b4dea0d1419e31635f4f',
  panorama:true,photoScale:true,views:{middle_path:[.52,.65]},
  floor:[[.49,.64,.26],[.58,.73,.34],[.40,.81,.42],[.68,.88,.48],[.29,.92,.51],[.54,.95,.54]]}],
 [nookId,{backdrop:'714be904-bf51-460d-901b-ea3a0fa8ca36',fingerprint:'f8223af2b0bbc5c48d5b97cccf34a255f5a6263fe44a1dea274ba03e6e5d48c3',
  panorama:true,photoScale:true,views:{left_path:[.18,.60],middle_path:[.60,.73]},
  floor:[[.20,.67,.31],[.30,.85,.48],[.88,.87,.50],[.15,.54,.20],[.43,.94,.56]]}]
]);
const beachZones={
 walk:[[.13,.61],[.18,.72],[.27,.82]],
 water:[[.43,.55],[.62,.55],[.78,.53]],
 rest:[[.45,.76],[.72,.80],[.30,.90]],
 stand:[[.34,.65],[.65,.67],[.80,.64],[.57,.88],[.88,.91]]
};
// An arrival stores facts that are visible to the people present. Never keep
// the timetable, a quote, a filename, or coordinates from another photograph.
export function entryPose({location_id,image_id,image_sha256,people=[]}){
 if(!location_id||!image_id||!image_sha256)return null;
 const rows=[];
 for(const p of people){
  if(!p.id)continue;
  const cue=visiblePosture(p,null);
  const zone=location_id===gardonyNudi.location||gardonyStages.has(location_id)?outdoorActivity(p):
    cue?.state==='standing'&&/setal/.test(cue?.action)?'walk':null;
  const cut=p.visible_cut;
  if(!cue&&!cut&&(!zone||zone==='stand'))continue;
  rows.push({id:p.id,state:cue?.state||cut?.state||(zone==='rest'?'rest':'standing'),support:cue?.support||null,
    ...(zone?{zone}:{}),...(cut?{expression:cut.expression,outfit:cut.outfit}:{}),
    ...(Number.isInteger(cut?.slot_index)&&cut.slot_index>=0?{slot_index:cut.slot_index}:{})});
 }
 return rows.length?{location_id,image_id,image_sha256,people:rows}:null;
}

export function outdoorActivity(person,sprite){
 if(sprite?.outdoorKind)return sprite.outdoorKind;
 const cue=visiblePosture(person,null);
 if(cue?.state==='seated'||cue?.state==='lying')return 'rest';
 const words=fold(person.activity+' '+(sprite?.expression||''));
 if(/napoz|fekvo-torolkozo|pihen|nyugagy|strandszek|gardony-ulo/.test(words)||Number(sprite?.pose_scale)>0&&sprite.pose_scale<.8)return 'rest';
 if(/osveny|setal|seta|lepes/.test(words))return 'walk';
 if(/uszas|uszik|vizbol|furdes utan|swim/.test(words))return 'water';
 return 'stand';
}

export function resolveVisiblePose({person,talk,room,outfit}){
 const cue=visiblePosture(person,talk,room);
 const evidence=cue?.live?'action':cue?.evidence||'activity';
 const zone=cue?.zone||(['seated','lying'].includes(cue?.state)?'rest':
   evidence==='activity'?outdoorActivity(person):/setal|elindul/.test(cue?.action)?'walk':'stand');
 const state=cue?.state||(zone==='rest'?'rest':'standing'),support=cue?.support||null;
 let bases=[];
 if(!support||support==='towel'){
  if(state==='seated')bases=['gardony-ulo'];
  else if(state==='lying')bases=['fekvo-torolkozo'];
  else if(zone==='rest')bases=['fekvo-torolkozo','napi-pihen-a-strandon'];
  else if(zone==='water')bases=['uszas-utan'];
  else if(zone==='walk')bases=['nadas-mosoly','gardony-lepes'];
  else if(state==='standing')bases=['gardony-allo'];
 }
 const suffix=outfit==='intimate'?'-nude-flaccid':outfit==='nude'?'-nude-erect':'';
 const expected=bases.map(base=>base+suffix);
 const expression=expected.find(key=>person.room_poses?.some(s=>s.expression===key))||expected[0]||null;
 return {state,support,expression,zone,evidence};
}

export function gardonyActivitySprite(person,talk,room,outfit){
 const place=room?.gardony;
 const photo=place===gardonyNudi.location?gardonyNudi:gardonyStages.get(place);
 if(!photo||photo.backdrop!==room.backdrop||photo.fingerprint!==room.fingerprint||
    !['intimate','nude','swimwear'].includes(outfit))return null;
 if(talk?.status==='open'&&(talk.location_id!==place||talk.channel!=='in_person'||
   (talk.mode==='group'?!talk.participants?.some(p=>p.id===person.id):talk.character?.id!==person.id)))return null;
 const {state,expression,zone}=resolveVisiblePose({person,talk,room,outfit});
 if(!expression)return null;
 const sprite=person.room_poses?.find(s=>s.expression===expression&&spriteAvailable(person,s)&&!s.torso_only&&!s.face_only&&
   (!s.location_id||s.location_id===place)&&(!s.image_id||s.image_id===room.backdrop)&&(!s.image_sha256||s.image_sha256===room.fingerprint)&&
   (!s.camera||s.camera===room.camera)&&(!s.pose_outfit||s.pose_outfit===outfit));
 if(!sprite)return null;
 const base=expression.replace(/-nude-(?:flaccid|erect)$/,'');
 const fitted=place===nookId&&base==='fekvo-torolkozo'?room.actorPoses?.[person.id]:null;
 if(fitted?.expression===base)return {...sprite,placement:fitted};
 // The photographed support is the bottom edge. Use the same measured
 // seat-to-head fraction as the swimming cutouts, keeping his own aspect ratio.
 const scale=state==='seated'||base==='napi-pihen-a-strandon'?.55:base==='fekvo-torolkozo'?.50:1;
 return {...sprite,outdoor:true,outdoorKind:zone,pose_scale:scale};
}
const assignments=new WeakMap();
export function gardonyFigures(frame,room,people,sprites,entry=null){
 if(!room?.gardony)return null;
 let slots=assignments.get(room.floor);if(!slots){slots=new Map();assignments.set(room.floor,slots);}
 const current=new Set(people.map(p=>p.id));for(const id of slots.keys())if(!current.has(id))slots.delete(id);
 const beach=room.gardony===gardonyNudi.location;
 const zones=beach?beachZones:{walk:room.floor,water:room.floor,rest:room.gardony===nookId?[[.60,.85],[.76,.91]]:room.floor,stand:room.floor};
 const order=[...people].sort((a,b)=>a.id.localeCompare(b.id));
 function assign(person,kind){
  const zone=beach?kind:kind==='rest'&&room.gardony===nookId?'rest':'stand';
  if(slots.get(person.id)?.zone===zone)return;
  slots.delete(person.id);const used=new Set([...slots.values()].map(s=>s.mark.slice(0,2).join(',')));
  const candidates=[...zones[zone],...(beach?beachZones.stand:[]),...room.floor];
  const mark=candidates.find(p=>!used.has(p.slice(0,2).join(',')))||candidates[slots.size%candidates.length];
  slots.set(person.id,{zone,mark});
 }
 // On reload, reserve the original seats before applying later movements.
 // Otherwise one man getting up would slide his neighbour into his place.
 if(!slots.size&&entry?.location_id===room.gardony&&entry.image_id===room.backdrop&&entry.image_sha256===room.fingerprint){
  for(const person of order){
   const zone=entry.people?.find(p=>p.id===person.id)?.zone;
   assign(person,Object.hasOwn(beachZones,zone)?zone:outdoorActivity(person,sprites.get(person.id)));
  }
 }
 for(const person of order)assign(person,outdoorActivity(person,sprites.get(person.id)));
 const result=new Map();
 for(const person of people){
  const {mark}=slots.get(person.id);
  // Overflow stays on inspected dry ground; never extrapolate into water/reeds.
  const x=mark[0],y=mark[1];
  const scale=beach?(y-.33)*.92:(mark[2]||.43);
  const cm=Number(person.height_cm)||178,height=scale*frame.ih*frame.s*cm/178;
  result.set(person.id,{x:frame.dx+x*frame.iw*frame.s,y:frame.dy+y*frame.ih*frame.s,height,maxWidth:height*.60,depth:Math.round(y*1000)});
 }
 return result;
}
