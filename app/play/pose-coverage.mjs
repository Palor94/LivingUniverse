// Creator-only, read-only report. Count an encounter once, even if its
// transcript was reloaded or a pose persisted across several turns.
import {calibratedRoom,needsSeatedPortrait,parkPropPose,roomPoseSprite,sceneOutfitSprite} from '../public/play-scene.js';
import {gardonyActivitySprite,resolveVisiblePose} from '../public/gardony-staging.js';
import {gardonyNudi} from '../public/room-layout.js';
import {afterStoolSetup,stoolMinutes,stoolSetup} from './stool-activity.mjs';

const owner=x=>x?.character_id??x?.actorId;
const identifier=x=>typeof x==='string'?x:x?.id;
export function classifyPose({actorId,locationId,backgroundHash,imageId,posture,outfit,expression,assets=[],placement,selected}){
  const matching=assets.filter(s=>owner(s)===actorId&&s.expression===expression&&!s.missing&&!s.rejected&&
    (!s.posture||s.posture===posture)&&s.outfit===outfit);
  if(!matching.length)return {reason:'missing',usable:false};
  const usable=matching.filter(s=>!s.torso_only&&!s.face_only&&s.scope!=='face'&&s.width!==0&&s.height!==0&&
    !s.stale&&(!('face_ok' in s||'body_ok' in s)||(s.face_ok===true&&s.body_ok===true)));
  if(!usable.length)return {reason:'review',usable:false};
  const found=usable.find(s=>s.id===identifier(selected));
  const current=placement&&backgroundHash&&owner(placement)===actorId&&
    (placement.location_id??placement.locationId)===locationId&&(placement.image_sha256??placement.backgroundHash)===backgroundHash&&
    (!imageId||placement.image_id===imageId)&&placement.expression===expression&&placement.contact!==false;
  return {reason:!current?'placement':found?'ok':'selection',usable:true,
    identity_checked:(found||usable[0]).face_ok===true&&(found||usable[0]).body_ok===true};
}

const priority={meaning:0,substitution:1,variety:2};
export function rankPoseNeeds(rows){
  return rows.map(({sceneIds,...row})=>({...row,observed:new Set(sceneIds).size}))
    .sort((a,b)=>priority[a.severity]-priority[b.severity]||b.observed-a.observed||b.weekly-a.weekly||a.key.localeCompare(b.key));
}

// A proposed action describes artwork to consider. For instance, setting out
// a stool in a routine is not evidence that the man has sat down on it.
const situations={
  stool:{label:'Leülés a hokedlire',pose:'ulo-hokedli',pattern:/hokedli|ulo-parkolo/,posture:'seated',support:'hokedli'},
  road:{label:'Séta a bekötőúton',pose:'seta-bekotout',pattern:/bekotout|seta-erd|setal.*erd/,posture:'walking'},
  pause:{label:'Pihenő az erdő szélén',pose:'piheno-erdoszel',pattern:/pihen.*erd|erd.*pihen|parkolo.*pihen/,posture:'rest'},
  park:{label:'Séta a parkban',pose:'seta-park',pattern:/seta.*park|park.*seta/,posture:'walking'},
  cafe:{label:'Ülés a kávézóban',pose:'ulo-kavezo',pattern:/^(?!.*(?:tanul|jegyzet)).*(?:ulo-kavezo|napi-.*kavezoban)/,posture:'seated',support:'szék'},
  study:{label:'Tanulás a kávézóban ülve',pose:'napi-tanul-a-kavezoban',pattern:/napi-.*(?:tanul|jegyzet).*kavezoban/,posture:'seated',support:'szék'},
  shore:{label:'Ülés a törölközőn',pose:'gardony-ulo-nude-flaccid',pattern:/^gardony-ulo-nude-flaccid$/,posture:'seated',support:'törölköző'}
};
const forest=['stool','road','pause'];
function situation(place,activity,style){
  const name=place.short_name||place.name||'';
  if(style==='forest_parking'||/erdei parkoló/iu.test(name)){
    if(/hokedli/iu.test(activity))return 'stool';
    if(/bekötőút|bekötőut/iu.test(activity))return 'road';
    if(/pihen/iu.test(activity))return 'pause';
  }
  if(/kávézó/iu.test(name)&&/leül|üldögél|széken ül/iu.test(activity))
    return /tanul|jegyzet/iu.test(activity)?'study':'cafe';
  if(/(?:^|[ -])park$/iu.test(name)&&/sétál/iu.test(activity))return 'park';
  if(place.location_id===gardonyNudi.location&&/üldögél|leül|törölközőjén ül/iu.test(activity))return 'shore';
}
function read(one,key){
  try{return JSON.parse(one('SELECT value FROM application_settings WHERE key=?',key)?.value||'null');}
  catch{return null;}
}
function routineCases(schedule,places,style){
  const cases=new Map();
  if(!schedule||schedule.advisory)return cases;
  const add=(cell,slot)=>{
    if(!cell?.location_id||cell.privacy&&cell.privacy!=='public')return;
    const place=places.get(cell.location_id);
    if(!place)return;
    const kind=situation(place,cell.activity,style(cell.location_id));
    if(!kind)return;
    const key=kind+'|'+cell.location_id;
    if(!cases.has(key))cases.set(key,{kind,place,activity:cell.activity,slots:new Set()});
    cases.get(key).slots.add(slot);
  };
  for(const [key,cell] of Object.entries(schedule.hours||{}))add(cell,key);
  for(const cell of schedule.entries||[])for(const day of cell.days||[])add(cell,day+'|'+cell.slot);
  return cases;
}

// Only verified, available sprite registrations are fed to the real selector.
// Face and body review are independent of this technical availability check.
export async function poseCoverage({all,one,people,nodes,sprites,images,backgroundHash,calibrationRecord,weekCells,venueOutfit=()=>null}){
  const places=new Map(nodes.filter(p=>p.location_id&&p.placed!==false&&!p.archived).map(p=>[p.location_id,p]));
  const styles=new Map(),photos=new Map(),rows=[];
  const style=id=>{
    if(!styles.has(id))styles.set(id,read(one,'play:outdoor-venue:'+id)?.style);
    return styles.get(id);
  };
  // A visit alone cannot certify that he sat or walked. Prefer undercounting
  // on older transcripts to counting every conversation near a chair.
  const seen=all(`SELECT DISTINCT c.id,json_extract(f.state_json,'$.location_id') location_id,
      json_extract(p.value,'$.id') actor,json_extract(p.value,'$.posture') posture
    FROM play_line_frames f JOIN active_play_lines l ON l.id=f.line_id
    JOIN play_conversations c ON c.id=l.conversation_id JOIN json_each(CASE WHEN json_valid(f.state_json) THEN f.state_json END,'$.body.people') p
    WHERE c.channel='in_person' AND c.rewound_at IS NULL
    UNION SELECT c.id,c.location_id,json_extract(p.value,'$.id'),
      CASE WHEN json_extract(p.value,'$.zone')='walk' THEN 'walking' ELSE json_extract(p.value,'$.state') END
    FROM play_conversations c JOIN json_each(CASE WHEN json_valid(c.memo_json) THEN c.memo_json END,'$.entry_pose.people') p
    WHERE c.channel='in_person' AND c.rewound_at IS NULL AND c.location_id=json_extract(CASE WHEN json_valid(c.memo_json) THEN c.memo_json END,'$.entry_pose.location_id')
      AND EXISTS(SELECT 1 FROM active_play_lines l WHERE l.conversation_id=c.id)`);
  for(const person of people){
    const actorId=person.id,cases=routineCases(read(one,'world:schedule:'+actorId),places,style);
    if(!cases.size)continue;
    // Keep seasonal and alternate cases visible, but do not count a day part
    // twice when the same character also has a detailed two-hour grid.
    const active=weekCells?.has(actorId)?routineCases({hours:weekCells.get(actorId)},places,style):null;
    const get=outfit=>sprites?.forCharacter(actorId,{outfit})||[];
    // Measure the ordinary walk even when his first scheduled walk happens
    // to involve a sketchbook. A specialised cut cannot fill that gap.
    const poses=get('room_pose').filter(s=>!parkPropPose(s.expression)),dressed=get('dressed'),bare=get('shirtless');
    const actor={id:actorId,sprites:dressed,sprites_shirtless:bare,room_poses:poses,sprites_intimate:get('intimate')};
    for(const {kind,place,slots,activity} of cases.values()){
      const locationId=place.location_id,rule=situations[kind];
      if(!photos.has(locationId)){
        const image_id=images.get(locationId),image_sha256=image_id?await backgroundHash(image_id):null;
        const room=image_id&&image_sha256?calibratedRoom({node:place,image_id,image_sha256,
          room_calibration:calibrationRecord(locationId,image_id),activity_poses:read(one,'play:activity-poses:'+locationId+':'+image_sha256)}):null;
        photos.set(locationId,{room,image_id,image_sha256});
      }
      const {room,image_id,image_sha256}=photos.get(locationId);
      const outfit=kind==='shore'?'intimate':forest.includes(kind)&&(!dressed.length||venueOutfit(actorId,place)==='shirtless')?'shirtless':'dressed';
      const setup=kind==='stool'&&stoolSetup(activity);
      const p={...actor,activity:setup?afterStoolSetup(activity,stoolMinutes):activity,beach_outfit:kind==='shore'?outfit:null};
      const preparing=setup?roomPoseSprite({...p,activity},null,room,null,outfit):null;
      const outdoor=gardonyActivitySprite(p,null,room,outfit);
      const pose=outdoor||roomPoseSprite(p,null,room,null,outfit);
      const selected=pose||(needsSeatedPortrait(p,null,room)?null:sceneOutfitSprite(p,outfit,'alap'));
      const possible=poses.filter(s=>rule.pattern.test(s.expression)&&(outfit==='intimate'||!/-nude-/.test(s.expression)));
      const marks=[room?.actorPoses?.[actorId],...(room?.activityPoses?.[actorId]||[])].filter(Boolean);
      const match=possible.find(s=>s.id===selected?.id)||possible.find(s=>marks.some(m=>m.expression===s.expression))||possible[0];
      const expression=match?.expression||rule.pose;
      const mark=marks.find(m=>m.expression===expression);
      const shore=kind==='shore'&&room?.gardony&&resolveVisiblePose({person:p,room,outfit}).zone==='rest';
      const placement=(shore||mark)&&{character_id:actorId,location_id:locationId,image_id,image_sha256,expression,
        contact:shore||!!(Number.isFinite(mark.x)&&Number.isFinite(mark.y)&&mark.width>0)};
      const result=classifyPose({actorId,locationId,backgroundHash:image_sha256,imageId:image_id,posture:rule.posture,outfit,expression,
        assets:possible.map(s=>({...s,character_id:owner(s)??actorId,
          outfit:s.outfit&&s.outfit!=='room_pose'?s.outfit:mark?.outfit&&mark.outfit!=='natural'?mark.outfit:outfit})),placement,selected});
      if(setup){
        result.afterMinutes=stoolMinutes;
        result.setupStayedStanding=!preparing?.expression?.startsWith('ulo-')&&!needsSeatedPortrait({...p,activity},null,room);
        if(!result.setupStayedStanding&&result.reason==='ok')result.reason='selection';
      }
      const reference=(outfit==='shirtless'?bare:dressed).find(s=>s.expression==='alap'&&!s.torso_only)||
        [...dressed,...bare].find(s=>s.expression==='alap'&&!s.torso_only);
      // Sitting alone does not establish that he studied.
      const sceneIds=kind==='study'?[]:seen.filter(c=>c.location_id===locationId&&c.actor===actorId&&
        (c.posture===rule.posture||c.posture==='ül'&&rule.posture==='seated')).map(c=>c.id);
      rows.push({...result,key:actorId+'|'+locationId+'|'+kind,actorId,name:person.name,locationId,place:place.path||place.name,
        kind,action:rule.label,outfit,expression,imageId:image_id||null,weekly:active?(active.get(kind+'|'+locationId)?.slots.size||0):slots.size,sceneIds,
        severity:result.reason==='selection'||rule.posture==='seated'&&selected&&!pose?'meaning':result.reason==='ok'?'variety':'substitution',
        camera:rule.support?'Szemmagasság, oldalról. Az ülőfelület és a lábak is látszanak.':'Szemmagasság, egész alak, látható talajjal.',
        reference:reference?{id:reference.id,outfit:reference.outfit}:null,
        checks:[setup?'Amíg kiteszi a hokedlit, áll. Ha '+stoolMinutes+' percig ott marad, leül, a teste érinti az ülőlapot.':
          rule.support?'A képen látszik a támasz ('+rule.support+'), a test érintkezik vele.':'A láb a helyszín talaján van, a mozdulat olvasható.',
          'Megszólításkor a méret és a hely marad, elinduláskor a korábbi póz megszűnik.'],
        sparse:!poses.some(s=>!['fekvo-egyuttlet','palor-paros-oralis'].includes(s.expression))});
    }
  }
  const ranked=rankPoseNeeds(rows),picked=new Set(),candidates=[];
  let regular=0;
  for(const row of ranked){
    if(row.reason!=='missing'||!row.sparse||!row.reference||row.kind==='shore')continue;
    const forestCase=forest.includes(row.kind),key=forestCase?row.kind:row.actorId;
    if(picked.has(key)||(!forestCase&&regular>=4))continue;
    picked.add(key);if(!forestCase)regular++;
    candidates.push(row);
  }
  return {rows:ranked,candidates};
}
