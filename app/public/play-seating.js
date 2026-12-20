import {placementFor,planFrame,saunaPhoto,suggestedPlacement} from './sprite-plan.js';
// Only photo-calibrated café/park cuts opt in. Each alternative belongs to
// the same actor and image as the original. Never copy a neighbour's crop.
export const activitySlotPose=pose=>!!pose?.placement&&!pose.placement.scene&&
  (/^(?:ulo-kavezo(?:-|$)|seta-park(?:-|$)|flort-park$|napi-.*(?:kave|parkban))/.test(pose.expression)||Array.isArray(pose.placement.slots));

function choices(actor,pose,room){
  const {slots=[],...base}=pose.placement;
  const options=[];
  if(!spriteAvailable({id:actor},pose)||base.character_id&&base.character_id!==actor||
    base.location_id&&base.location_id!==room?.location_id||base.image_id&&base.image_id!==room?.backdrop||
    base.image_sha256&&base.image_sha256!==room?.fingerprint||base.camera&&base.camera!==room?.camera)return options;
  for(const [index,slot] of [base,...(Array.isArray(slots)?slots.slice(0,20):[])].entries()){
    if(!slot||![slot.x,slot.y,slot.width].every(Number.isFinite)||slot.x<0||slot.y<0||slot.y>=1||slot.width<=0||
      slot.x+slot.width>1.001||slot.contact===false||slot.character_id&&slot.character_id!==actor||
      slot.location_id&&slot.location_id!==room?.location_id||slot.image_id&&slot.image_id!==room?.backdrop||
      slot.image_sha256&&slot.image_sha256!==room?.fingerprint||slot.camera&&slot.camera!==room?.camera||
      slot.expression&&slot.expression!==base.expression||slot.outfit&&slot.outfit!==base.outfit)continue;
    const mark=index===0?base:{...base,x:slot.x,y:slot.y,width:slot.width,slot:slot.slot,
      flip:slot.flip??base.flip,occlusion:slot.occlusion,groundOffset:slot.groundOffset||0};
    options.push({...pose,placement:mark,slot_index:index});
  }
  return options;
}

function overlaps(a,b){
  if(a.slot!=null&&a.slot===b.slot)return true;
  // The cutout includes his chair or walking stride, not just his centre.
  return a.x<b.x+b.width+.001&&b.x<a.x+a.width+.001;
}

// Returned entries either have a conflict-free mark or null (portrait).
// Hiding non-participants can free a real seat for a previously inset guest.
export function assignActivitySlots(people,poses,{room,entry}={}){
  const bound=room?.fingerprint&&entry?.location_id===room.location_id&&entry.image_id===room.backdrop&&entry.image_sha256===room.fingerprint;
  const saved=new Map((bound&&entry.people||[]).map(p=>[p.id,p]));
  const ordered=[],used=[],result=new Map();
  for(const {id} of people){
    const pose=poses.get(id);
    if(!activitySlotPose(pose)){
      if(pose?.placement&&Number.isFinite(pose.placement.x)&&pose.placement.width>0)used.push(pose.placement);
      continue;
    }
    const before=saved.get(id);
    const options=choices(id,pose,room);
    const preferred=before?.expression===pose.expression&&before.outfit===(pose.placement.outfit||'dressed')?
      options.find(p=>p.slot_index===before.slot_index):null;
    ordered.push({id,options,preferred,count:pose.placement.slots?.length||0});
  }
  if(!ordered.length)return result;
  ordered.sort((a,b)=>Number(!!b.preferred)-Number(!!a.preferred)||a.count-b.count||a.id.localeCompare(b.id));
  // Reserve still-valid occupied places first. A newly arrived man cannot
  // cause someone to slide across the café or swap seats with another actor.
  const open=[];
  for(const guest of ordered){
    const {id,preferred}=guest;
    if(preferred&&!used.some(m=>overlaps(m,preferred.placement))){
      result.set(id,preferred);used.push(preferred.placement);
    }else open.push(guest);
  }
  // Small bounded matching problem. A locally attractive first choice may
  // block the only viable placement for a later guest.
  const chosen=new Map();
  let best=new Map(),remaining=6000;
  function seat(i){
    if(chosen.size>best.size)best=new Map(chosen);
    if(i===open.length||--remaining<0||chosen.size+open.length-i<=best.size)return;
    const {id,options}=open[i];
    for(const option of options){
      if(used.some(m=>overlaps(m,option.placement)))continue;
      chosen.set(id,option);used.push(option.placement);
      seat(i+1);
      used.pop();chosen.delete(id);
      if(best.size===open.length)return;
    }
    seat(i+1);
  }
  seat(0);
  for(const {id} of open)result.set(id,best.get(id)||null);
  return result;
}

// Keep a guest who stands up on a measured floor point clear of the chairs
// and other walkers. A missing point means the caller must use a portrait.
export function freeActivityFloor(room,slots,standing){
  const taken=[...slots.values()].map(s=>s?.placement).filter(Boolean);
  const floor=new Map();
  for(const {id} of [...standing].sort((a,b)=>a.id.localeCompare(b.id))){
    let best;
    for(const [index,[x]] of (room.floor||[]).entries()){
      const gap=Math.min(x,1-x,...taken.map(p=>Math.max(p.x-x,x-p.x-p.width)));
      if(gap<.05||best&&gap<=best.gap)continue;
      best={index,x,gap,width:Math.min(.24,2*gap-.01)};
    }
    if(!best)continue;
    floor.set(id,best);
    taken.push({x:best.x-best.width/2,width:best.width});
  }
  return floor;
}

// A floor point describes where feet go. It is never a seat, even if an old
// panorama happens to have one or more points on the dashboard.
const seats=new Set(['driver_seat','passenger_seat','rear_left','rear_right']);
export function isCabin(place){
  const n=place?.node;
  if(!n)return false;
  if(n.place_kind==='vehicle')return true;
  const name=n.short_name||n.name||'';
  return /(?:^|[\s–-])(?:autó(?:ja)?|kocsija|furgon(?:ja)?|utastér|vezetőfülke|kamionfülke)$/iu.test(name.trim());
}

export function cabinPoseCandidate(pose){
  const key=pose?.expression||'';
  return /^(ulo|seated|sofor|vezeto|utas|driver|passenger)(?:$|[-_])/i.test(key)
    &&!/(?:^|[-_])(?:allo|fekvo|standing|lying)(?:$|[-_])/i.test(key);
}

// Physical cues only, attributed to the man and the current room. A question,
// an invitation or a hypothetical is not a completed change of position.
const fold=text=>String(text||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const withoutQuotes=text=>String(text||'').replace(/„.*?[”"]|“.*?”|"[^"]*"|».*?«|«.*?»|‘.*?’/gu,' ');
export const physicalActions=text=>[...withoutQuotes(text).matchAll(/\*([^*]+)\*/gu)].map(m=>completedAction(m[1])).filter(Boolean);
export function completedAction(text){
  const action=fold(withoutQuotes(text)).trim();
  if(/\b(?:felall|felkel|elindul|leul|lefekud|kimegy|kilep|felul|atul)\w*(?:nek|nak|het|hat|ni|jak|jek|junk|na|ne)\b/.test(action))return '';
  return /\?|\b(?:nem|mintha|talan|majd|tegnap|holnap|lehetne|palor|akarok|szeretnek|keszul\w*|ha|fogok|tervez\w*|gondol\w*|idez\w*|mond\w*|iger\w*|szeretne|akarom|fogom|szandekoz\w*)\b/.test(action)?'':action;
}
function postureCue(text){
  // In a routine "leül egy kávéra és megáll egy kis időre" describes
  // taking a break. It does not undo the preceding sit.
  let action=completedAction(text);
  if(/\bleul\w* egy (?:kavera|italra)\b/.test(action))action=action.replace(/\bmegall(?:ok)? egy kis idore\b/g,'');
  if(!action||/felall\w* (?:a )?(?:fark|fasz|penisz)/.test(action))return null;
  const moves=[...action.matchAll(/\b(felall\w*|felkel\w*|elindul\w*|kimegy\w*|setal\w*|megall\w*|megtorpan\w*|kilep\w*|kiszall\w*|allok|all|leul\w*|lehuppan\w*|felul\w*|atul\w*|uldogel\w*|ul|ulok|lefeksz\w*|lefekud\w*|elnyul\w*|fekszik|fekszem|alszik|alszom)\b/g)];
  const last=moves.at(-1),move=last?.[1];
  if(!move||/(?:nek|nak|het|hat|ni|ve|va|jak|jek|junk|na|ne)$/.test(move))return null;
  const state=/^(?:felall|felkel|elindul|kimegy|setal|megall|megtorpan|kilep|kiszall|all)/.test(move)?'standing':
    /^(?:lefeksz|lefekud|elnyul|feksz|alsz)/.test(move)?'lying':'seated';
  const clause=moves.length===1?action:action.slice(last.index);
  const support=/\bnapagy/.test(clause)?'sunbed':/\bagy/.test(clause)?'bed':
    /\bkanape/.test(clause)?'sofa':/\bpad(?:on|ra|jan|jara)?\b/.test(clause)?'bench':
    /\basztal/.test(clause)?'table':/\bszek(?:en|re|ben|be)?\b/.test(clause)?'chair':
    /\bhokedli/.test(clause)?'stool':/\btorolkozo(?:n|jen|re|jere|mon|mre)\b/.test(clause)?'towel':null;
  return {state,support,action};
}
export function stillAsleep(person,talk){
  if(person?.posture!=='sleep'||person.sleep_outfit!=='unclothed')return false;
  if(talk?.status!=='open'||talk.channel!=='in_person'||(talk.mode==='group'?
    !talk.participants?.some(p=>p.id===person.id):talk.character?.id!==person.id))return true;
  const clothes=talk.clothing?.people?.find(p=>p.id===person.id);
  if(clothes?.items?.some(i=>i.state!=='removed'&&i.slot!=='accessory')||Object.values(clothes?.coverage||{}).includes('covered'))return false;
  const body=(!talk.moved_at||talk.body?.updated_at>talk.moved_at)&&talk.body?.people?.find(p=>p.id===person.id);
  if(body?.posture&&!/feksz|hanyatt|hasán|oldalán|alszik/iu.test(body.posture))return false;
  for(const line of (talk.lines||[]).slice().reverse()){
    if(line.pending||line.speaker!=='character'||(line.speaker_id?line.speaker_id!==person.id:talk.mode==='group')||
      (talk.moved_at&&line.created_at<=talk.moved_at))continue;
    for(const action of physicalActions(line.text).reverse()){
      if(/\b(?:visszaalsz|elalsz|elalud)/.test(action))return true;
      if(/\b(?:felebred|ebredek|felkel|felul|felall|kinyit(?:om|ja|otta) a szem|feloltoz|oltoz|kimegy|elindul|leul|kikaszalod|kilep)/.test(action)||
         /\bfelvesz\w* .{0,30}\b(?:ing|polo|nadrag|ruha|alsogatya)/.test(action))return false;
    }
  }
  return true;
}

export function visiblePosture(person,talk,room=null){
  const location=room?.gardony||room?.location_id;
  const live=talk?.status==='open'&&talk.channel==='in_person'&&
    (!location||!talk.location_id||talk.location_id===location)&&
    (talk.mode==='group'?talk.participants?.some(p=>p.id===person.id):talk.character?.id===person.id);
  const tracked=live&&(!location||talk.location_id===location)&&
    (!talk.moved_at||talk.body?.updated_at>talk.moved_at)&&talk.body?.people?.find(p=>p.id===person.id&&p.posture);
  if(live)for(let i=(talk.lines?.length||0)-1;i>=0;i--){
    const line=talk.lines[i];
    if(line.pending||line.speaker!=='character'||(line.speaker_id?line.speaker_id!==person.id:talk.mode==='group')||
      (tracked&&talk.body.updated_at&&line.created_at<talk.body.updated_at)||
      (talk.moved_at&&line.created_at<=talk.moved_at))continue;
    for(const action of physicalActions(line.text).reverse()){
      const cue=postureCue(action);if(cue)return {...cue,live:true};
    }
  }
  if(tracked){
    const cue=postureCue(tracked.posture+' '+(tracked.where||''));
    if(cue)return {...cue,evidence:'body'};
    // Unknown or unsupported postures still displace the arrival pose.
    return {state:'other',support:null,evidence:'body'};
  }
  if(person.sleep_outfit==='unclothed'&&person.posture==='sleep'&&!stillAsleep(person,talk))return null;
  const entry=live&&talk.entry_pose;
  if(entry&&location&&talk.location_id===location&&entry.location_id===location&&room.backdrop===entry.image_id&&
    room.fingerprint&&room.fingerprint===entry.image_sha256){
    const saved=entry.people?.find(p=>p.id===person.id);
    if(saved)return {state:saved.state,support:saved.support,zone:saved.zone,evidence:'entry',
      ...(saved.expression?{expression:saved.expression,outfit:saved.outfit}:{})};
  }
  if(person.posture==='sleep')return {state:'lying'};
  if(['seated','lying','standing'].includes(person.posture))return {state:person.posture};
  return postureCue(person.activity);
}
export function seatConflict({kind,expression}){
  return !seats.has(kind)||!cabinPoseCandidate({expression})||
    kind==='driver_seat'&&/(?:^|[-_])(?:utas|passenger)(?:$|[-_])/i.test(expression)||
    kind!=='driver_seat'&&/(?:^|[-_])(?:sofor|vezeto|driver)(?:$|[-_])/i.test(expression);
}

// Only an explicit, picture-bound assignment may put a seated figure
// into the backdrop. Two men on the same seat stay in separate portraits.
export function cabinPose(person,room,people,outfit,talk){
  const mark=room?.actorPoses?.[person?.id];
  if(!mark||seatConflict(mark))return null;
  const cue=visiblePosture(person,talk,room);
  if(cue&&(cue.state!=='seated'||cue.support))return null;
  if(people.some(p=>p.id!==person.id&&room.actorPoses[p.id]?.kind===mark.kind))return null;
  const expression=mark.expression;
  const clothes=/-nude-erect$/.test(expression)?'nude':
    /(?:-nude-flaccid$|intim)/.test(expression)?'intimate':
    /nude/.test(expression)?null:
    /felmeztelen|shirtless/.test(expression)?'shirtless':
    /alsonemu|boxer|underwear/.test(expression)?'underwear':
    /uszo|swimwear/.test(expression)?'swimwear':'dressed';
  const expected=outfit||'dressed';
  if(clothes!==expected)return null;
  const sprite=person.room_poses?.find(s=>s.expression===expression&&spriteAvailable(person,s)&&s.width>0&&s.height>0);
  return sprite?{...sprite,placement:{...mark,frameFit:true}}:null;
}

// Both the dialogue prompt and the stage use this actor's current row.
export function spriteAvailable(person,s){
  return !!s&&!s.missing&&!s.rejected&&!s.stale&&s.use_allowed!==false&&s.allowed!==false&&
    (!s.character_id||s.character_id===person.id)&&s.width!==0&&s.height!==0;
}
export const expressionKey=name=>fold(name);
export const faceOnly=s=>!!s?.face_only||s?.scope==='face';
export function outfitRows(person,outfit){
  return (['shirtless','swimwear','underwear','intimate','nude'].includes(outfit)
    ?person['sprites_'+outfit]:person.sprites)?.filter(s=>spriteAvailable(person,s)&&
      (!faceOnly(s)||person.id&&s.character_id===person.id&&s.outfit===outfit&&s.expression!=='alap'))||[];
}
export function outfitExpressions(person,outfit){
  return [...new Set(outfitRows(person,outfit).map(s=>expressionKey(s.expression)).filter(key=>
    /^(alap|mosoly|nevet|ideges|szomoru|meglepett|flortol|figyel)$/.test(key)))];
}

// Only an exact expression in the same wardrobe is worth adding next to a
// line. A seated or walking cutout stays attached to its own photograph.
export function poseReaction(person,pose,mood,outfit){
  if(pose?.portable&&!pose.outdoor)return null;
  const key=expressionKey(mood);
  if(!key||key==='alap'||pose?.placement?.scene||pose?.character_id&&pose.character_id!==person.id||
    [pose?.expression,pose?.mood,pose?.placement?.mood].some(x=>expressionKey(x)===key))return null;
  const row=pose?.placement?.outfit;
  if(row&&row!=='natural'&&row!==outfit)return null;
  const portrait=reactionPortrait(person,key,outfit);
  if(!portrait||expressionKey(portrait.expression)!==key||portrait.id===pose?.id)return null;
  // A normal standing reaction is already on the figure. A separate face
  // belongs beside the speaker's line, including when there is no room pose.
  if(!pose&&(!faceOnly(portrait)||outfitRows(person,outfit).some(s=>!faceOnly(s)&&expressionKey(s.expression)===key)))return null;
  return portrait;
}

// Crop the named speaker's own portrait, never a group picture or a
// horizontal activity cutout. The fallback can still be clicked by name.
export function reactionPortrait(person,mood,outfit='dressed',{stage=false}={}){
  const rows=outfitRows(person,outfit),key=expressionKey(mood);
  const dedicated=!stage&&rows.find(s=>faceOnly(s)&&expressionKey(s.expression)===key);
  const best=expression=>rows.find(s=>!faceOnly(s)&&expressionKey(s.expression)===expression&&(!s.width||!s.height||s.width<=s.height));
  return dedicated||best(key)||best('alap')||null;
}

export function portraitLayout(width,height,count){
  if(!count)return [];
  const inset=Math.min(15,Math.floor(width*.04)),gap=Math.min(8,Math.floor(Math.min(width,height)/count*.2));
  const maxWidth=Math.min(width-inset*2,width*(count===1?.36:width<660?.91:.63));
  let best=null;
  for(let rows=1;rows<=count;rows++){
    const cols=Math.ceil(count/rows),h=Math.min((height-gap*(rows-1))/rows,315);
    const w=Math.min((maxWidth-gap*(cols-1))/cols,h*.82,244);
    if(!best||w>best.w)best={w,h,cols};
  }
  const {w,h,cols}=best;
  return Array.from({length:count},(_,i)=>({
    width:Math.floor(w),height:Math.floor(Math.min(h,w*1.35)),
    right:Math.round(inset+(cols-1-i%cols)*(w+gap)),top:Math.round(Math.floor(i/cols)*(Math.min(h,w*1.35)+gap))
  }));
}

export function crowdPortraits(width,height,count){
  if(!count)return [];
  const margin=10,gap=5,room=width-2*margin;
  const cols=Math.min(count,Math.max(1,Math.floor(room/72))),rows=Math.ceil(count/cols);
  const size=Math.max(1,Math.floor(Math.min(106,(room-(cols-1)*gap)/cols,(height-(rows-1)*gap)/rows*1.25)));
  const h=Math.floor(size*.8),start=(width-cols*size-(cols-1)*gap)/2;
  return Array.from({length:count},(_,i)=>({width:size,height:h,right:Math.round(start+(cols-1-i%cols)*(size+gap)),top:Math.floor(i/cols)*(h+gap)}));
}
export function arrangePortraits(stage,vn,cards,crowd=false){
  const box=vn.getBoundingClientRect();
  const dialog=vn.querySelector('#vn-dialog .vn-box')?.getBoundingClientRect();
  const area=stage.getBoundingClientRect();
  const top=box.top+Math.min(65,box.height*.1);
  const bottom=Math.min(dialog?.height?dialog.top:box.bottom,box.bottom-70);
  const layout=crowd?crowdPortraits(area.width,Math.max(52,Math.min(box.height*.18,bottom-top-8)),cards.length):
    portraitLayout(area.width,Math.max(64,bottom-top-8),cards.length);
  cards.forEach((card,i)=>{
    card.classList?.toggle('vn-crowd-portrait',crowd);
    card.inert=false;
    card.style.translate='';
    const point=layout[i];
    for(const [key,value] of Object.entries(point))
      card.style.setProperty('--reaction-'+key,(key==='top'?value+top-area.top:value)+'px');
  });
}

// These cutouts include their own props and seats. Only use them with the
// matching outfit on the actor's own sprite list. A second word distinguishes
// doing something from simply mentioning the prop.
const portableActions = {
  dressed: {
    'teendolista': ['teendoi','atnezi',true,'atnezi a teendoit'],
    'edzesvideo': ['lefilmezi','edzes',false,'lefilmezi az edzeset'],
    'setaszunet': ['megmozgatja','magat',false,'megmozgatja magat'],
    'kosaras': ['bevasarol','napokra',false,'bevasarol'],
    'ebedrendeles': ['ebedet rendel','pultnal',false,'ebedet rendel'],
    'gyujtoget': ['gyujtoget','korulnez',false,'gyujtoget'],
    'vaszontaska': ['bevasarol','napokra',false,'bevasarol'],
    'szallitolevel': ['szallitolevel','leadja',false,'leadja a szallitolevelet'],
    'nyomasmero': ['guminyomas','ellenorzi',false,'ellenorzi a guminyomast'],
    'pultkave': ['ebedszunet','tart',false,'ebedszunetet tart'],
    'kulcskeszlet': ['szerszamokat','elokesziti',false,'elokesziti a szerszamokat'],
    'peron': ['vonatot','varja',false,'varja a vonatot'],
    'bicepsz': ['edzes a szaunas','elo',false,'edzes kozben sulyzozik'],
    'soforkave': ['ebedszunet','tart',true,'ebedszunetet tart'],
    'stopperora': ['edzeseket','tart',false,'edzeseket tart'],
    'mobilkave': ['telefonal','kave',false,'telefonal'],
    'vizmertek': ['szallodaepitkezes','munka',false,'a szallodaepitkezesen dolgozik'],
    'szerzodes': ['targyal','ceg',false,'targyal'],
    'brigadebed': ['foz az egesz','brigad',false,'foz az egesz brigadra'],
    'reggelikepernyo': ['kave es telefon','lassan',false,'kave es telefon'],
    'orjarat': ['jaroroz','gyakorol',false,'jarorozik'],
    'fakanal': ['enni keszit','felszerel',false,'enni keszit'],
    'muhely': ['muhelymunka','dolgozik',false,'muhelymunka kozben szerel'],
    'teglak': ['szallodaepitkezes','munka',false,'a szallodaepitkezesen dolgozik'],
    'edzesnaplo': ['edzesnaplo','tanul',true,'atnezi az edzesnaplojat'],
    'barkacs': ['barkacsol','kert',false,'barkacsol'],
    'tukorpoz': ['edz','tukor',false,'tukor elott pozol'],
    'habarcs': ['szallodaepitkezes','munka',false,'a szallodaepitkezesen dolgozik'],
    'eloadas': ['eloadasokra','jar',false,'egyetemi eloadasokra jar'],
    'munkakesztyu': ['szallodaepitkezes','munka',false,'a szallodaepitkezesen dolgozik'],
    'emailek': ['e-maileket','olvassa',false,'az e-maileket olvassa'],
    'hajnalikave': ['hajnali piheno','kave',false,'hajnali pihenot tart'],
    'forgatokonyv': ['forgatason','probal',false,'a forgatason probal'],
    'sarokasztal': ['sarokasztal','ul',true,'a sarokasztalnal ul'],
    'beosztas': ['beosztast','atveszi',false,'atveszi a heti beosztast'],
    'idopontegyeztetes': ['beosztast','egyezteti',false,'a beosztast egyezteti'],
    'allvany': ['allvanyoz','brigad',false,'allvanyoz a brigaddal'],
    'plazaor': ['plaza bejaratanal','muszak',false,'a plaza bejaratanal dolgozik'],
    'italpiheno': ['leul egy italra','atnezi',true,'leul egy italra'],
    'mernok': ['gepeszmernoki','ul',true,'a gepeszmernoki oran ul'],
    'automataskave': ['tankolas','kave',false,'hajnali tankolas utan kavezik'],
    'egyetemorak': ['egyetemi orakon','van',true,'egyetemi orakon van'],
    'ugyfeledzes': ['ugyfeleket edz','teremben',false,'ugyfeleket edz'],
    'vazlatfuzet': ['vazlatfuzet','rajzol',true,'a vazlatfuzetebe rajzol'],
    'radiologia': ['radiologian','dolgozik',false,'a radiologian dolgozik'],
    'feherje': ['feherjeturmix','iszik',false,'feherjeturmixot iszik'],
    'koborlas': ['koborol','erdoben',false,'az erdoben koborol'],
    'levesfozes': ['fazek levest','foz',false,'egy fazek levest foz'],
    'autoszerelo': ['autot szerel','muhely',false,'autot szerel'],
    'kavehazitanulas': ['kavezoban tanul','ora utan',true,'a kavezoban tanul'],
    'lomok': ['eladhato lom','rendezgeti',false,'elrendezi az eladhato lomokat'],
    'ingazas': ['ingazik','vonaton',true,'a vonaton ingazik'],
    'esetlap': ['atveszi az eseteket','dokumental',false,'atveszi az eseteket'],
    'erkelyszek': ['erkelyen ul','erkely',true,'az erkelyen ul'],
    'szolgalatutan': ['szolgalat utan','kavezik',false,'szolgalat utan kavezik'],
    'ligetifutas': ['fut egy kort','fut',false,'fut egy kort'],
    'futar': ['csomagot','hord ki',false,'csomagot kezbesit'],
    'muszakimunka': ['muszaki dolgokon','dolgozik',false,'muszaki dolgokon dolgozik'],
    'fuvarvaras': ['fuvarra var','udvaron',false,'a fuvarra var'],
    'kabeltekercs': ['kabelez','cipel',false,'kabelez'],
    'medicinlabda': ['labdas gyakorlat','folytatja',false,'labdas gyakorlatokat vegez'],
    'osztalyoskave': ['osztalyos munka','kave',false,'osztalyos munka kozben kavezik'],
    'zarojelentes': ['zarojelentes','alairja',true,'alairja a zarojelentest'],
    'dokumentacio': ['nappalos muszak','ferfiosztalyon',false,'dokumental'],
    'targonca': ['targoncavezeto','muszak',false,'targoncavezetoi muszakot kezd'],
    'szereles': ['szereles es besegites','muhely',false,'szereles es besegites a muhelyben'],
    'vacsoracsomag': ['vacsorat bontja','bontja ki',true,'a vacsorat bontja ki'],
    'helymutatas': ['eloveszi a hokedlit','csomagtarto',false,'eloveszi a hokedlit'],
    'sarfolt': ['bakancsarol','talalgat',false,'a bakancsarol talalgat'],
    'hatizsakpant': ['hatizsakjat igazitja','igazitja',false,'a hatizsakjat igazitja'],
    'padritmus': ['dobolja a ritmust','pad',true,'dobolja a ritmust'],
    'almafelek': ['vag egy almat','ketfele',true,'ketfele vag egy almat'],
    'madarles': ['tavcsovel figyel','kilato',false,'tavcsovel figyel'],
    'masodikpohar': ['masodik poharba','tolt',true,'a masodik poharba is tolt'],
    'csomagoltebed': ['csomagolt ebedet','eloveszi',false,'eloveszi a csomagolt ebedet'],
    'kapufa': ['kapufanak','jatekra',false,'kapufanak kinevez ket taskat'],
    'hullamfoto': ['zaridovel','probalja',false,'ket zaridovel fenykepez'],
    'lapozas': ['konyvet lapoz','kilato',false,'konyvet lapoz'],
    'setany': ['korbejarja','setanyt',false,'korbejarja a setanyt'],
    'gyumolcskinalas': ['gyumolcsot','kinalja',false,'korbekinalja a gyumolcsot'],
    'pocsolya': ['botjaval','kimeri',false,'a botjaval meri a pocsolyat'],
    'szalvetarajz': ['szalvetara','rajzolja',true,'szalvetara rajzol'],
    'korok': ['gyorsabb kor','lassut',false,'ket gyorsabb kor kozott lassit'],
    'padvege': ['pad vegen','foglal helyet',true,'a pad vegen foglal helyet'],
    'fulesle': ['leveszi a fulest','fulest',false,'leveszi a fulest'],
    'lapszam': ['lapszamot','irja',true,'a lapszamot irja fel'],
    'ujsagcim': ['legfurcsabb cimet','felolvassa',true,'felolvassa a nap legfurcsabb cimet'],
    'szembeszel': ['szembeszelet','kommentalja',false,'kommentalja a szembeszelet'],
    'akkord': ['akkord','kiprobalja',true,'egy akkordot probal'],
    'termosztoltes': ['termoszabol','kavet tolt',false,'a termoszabol tolt'],
    'kesztyukereses': ['kesztyuert','visszasetal',false,'visszamegy a kesztyuert'],
    'eteleshordo': ['etelhordobol','ebedel',true,'etelhordobol ebedel'],
    'huszarlepes': ['huszarlepest','kiprobalja',true,'kiprobalja a huszarlepest'],
    'pecset': ['pecset helyet','ellenorzi',false,'a pecset helyet ellenorzi'],
    'raklaphely': ['fer meg el','megmutatja',false,'megmutatja, hol fer meg el egy raklap'],
    'sorvaras': ['ra kerul a sor','kivarja',false,'kivarja, amig ra kerul a sor'],
    'parkoloebed': ['ulve eszik','parkolo',true,'ulve eszik'],
    'rampaszam': ['radion bemondja','rampa',false,'radion bemondja a rampa szamat'],
    'kezjelzes': ['kezjellel','keri',false,'kezjellel keri a raklapot'],
    'kupakverseny': ['kupakverseny','celvonalat',false,'kupakversenyhez huz vonalat'],
    'barista': ['kavet','foz',false],
    'brigad': ['epitkezes','vezet',false],
    'rendeles': ['rendeles','korhaz',false,'delutani rendeles'],
    'iktatas': ['hivatal','dolgoz',false,'rendezi az iratokat'],
    'interju': ['interju','keszit',false,'forgat utcai interjut'],
    'edzosip': ['edzest','tart',false],
    'ajtoor': ['ajtajaban','all',false],
    'vizsgakonyv': ['energiaital','tanul',true],
    'olvasas': ['konyv','olvas',false],
    'kocogas': ['fut','varosliget',false,'fut egy kort'],
    'olvasopad': ['ujsag','olvas',true],
    'kaveujsag': ['ujsag','leul',true,'ujsagot olvas'],
    'utiterkep': ['terkep','megkeres',false,'terkepet terit'],
    'epitesradio': ['epitkezes','iranyit',false],
    'zenesfutas': ['baseballsapk','fut',false,'hosszu futas'],
    'hangkabel': ['bontas','koncert utan',false,'kabelt teker'],
    'tancproba': ['proba','szinpad',false,'tanclepest gyakorol'],
    'egyeztetes': ['targyal','cegnel',false],
    'lancszerviz': ['szerel','kave',false,'lanckereket szerel'],
    'beadando': ['beadando',' ir',true],
    'kartyalap': ['karty','kever',true],
    'kulcscsomo': ['kulcscsom','porget',false],
    'almahej': ['alma','harap',true],
    'bogre': ['bogre','korty',false,'kavet iszik'],
    'ujsag': ['ujsag','olvas',true],
    'turazsak': ['hatizsak','igazit',false],
    'szendvics': ['szendvics','bont',true],
    'terkep': ['terkep','bongesz',false,'terkepet nez'],
    'hokedli': ['szek','visz',false,'kiteszi a hokedlit'],
    'fuvarlevel': ['fuvarlevel','ellenoriz',false],
    'utvonal': ['utvonal','telefon',true],
    'racsnipant': ['heveder','teker',false],
    'termoszkave': ['kave','termosz',true],
    'kesztyu': ['kesztyu','huz',false],
    'ebeddoboz': ['etelhordo','ebedel',true],
    'radios': ['radi','beszel',false],
    'csomag': ['doboz','cipel',false],
    'zseblampa': ['zseblampa','ellenoriz',true],
    'kanna': ['kanna','visz',false],
    'makett': ['makett','mutat',false,'beviszi a makettjet'],
    'piknikkosar': ['piknikkosar','hoz',false],
    'tavcso': ['tavcso','figyel',false],
    'sakk': ['sakk','merlegel',true],
    'teakinal': ['termosz','kinal',false],
    'labda': ['focilabd','hona',false],
    'sporttaska': ['sporttask','cipzar',true],
    'fotogep': ['fenykepezogep','allit',false],
    'konyv': ['konyv','lapoz',true],
    'szatyor': ['vaszontask','gyumolcs',false],
    'setabot': ['turabot','setal',false],
    'frizbi': ['frizbi','dob',false],
    'futocipo': ['cipofuz','kot',true],
    'kavekanal': ['kave','kever',false],
    'hatizsak': ['hatizsak','fuzet',true],
    'fules': ['fejhallgato','tesz',false],
    'palack': ['asvanyvi','nyit',false],
    'rejtveny': ['keresztrejtveny','fejt',true],
    'fagylalt': ['fagylalt','setal',false],
    'gitar': ['gitar','jatszik',true],
    'abrosz': ['peksutemeny','vesz',false],
  },
  shirtless: {
    'borotva': ['borotva','borotvalkoz',false],
    'nyujtas': ['vall','nyujt',false],
    'dinnye': ['dinnye','eszik',true],
    'favagas': ['hasabf','cipel',false],
    'szekeleme': ['szek','javit',true,'megjavit egy torott szeket'],
    'zsebkendo': ['homlok','torl',false],
    'kulacs': ['kulacs','iszik',false],
    'legyezo': ['sapk','legyez',true],
    'vadszeder': ['szeder','falatoz',false],
    'torolkozo': ['torolkozo','tarko',true],
    'arcmosas': ['arc','torli',false,'a mosdoban felfrissul'],
    'gumiszalag': ['gumiszalag','edz',false],
    'hatnyujtas': ['derek','nyujt',false],
    'sarga': ['narancs','hamoz',true],
    'vall': ['nyak','massziroz',false],
    'izesviz': ['palack','huti',false],
    'kendo': ['kendo','csavar',false],
    'sulyzo': ['kezisulyzo','bicepsz',false],
    'bakancs': ['bakancs','igazit',true],
    'polo': ['polo','hajtogat',false],
    'makettfoto': ['makett','fenykepez',true,'lefenykepezi a keszulo makettet'],
  },
  swimwear: {
    'strandtaska': ['strandtask','pakol',true],
    'strandpapucs': ['papucs','viszi',false],
    'hajszaritas': ['haj','torli',false,'uszas utan torolkozojevel'],
    'termosz': ['termosz','csavar',true],
    'uszemuveg': ['uszoszemuveg','igazit',false],
    'labtorles': ['lab','szarit',true],
    'naptej': ['naptej','ken',false],
    'napellenzo': ['sapk','igazit',false],
    'strandlabda': ['strandlabd','dob',false],
    'napszemuveg': ['napszemuveg','tisztit',true],
    'roplabda': ['roplabd','adogat',false],
    'uszosapka': ['uszosapka','huz',false],
    'szalmakalap': ['szalmakalap','arnyekol',true],
    'vizespalack': ['viz','kinal',false],
    'kavics': ['kavic','kacsaz',false],
    'ujsagstrand': ['magazin','olvas',true],
    'hutomentes': ['hutotask','cipel',false],
    'vallszaritas': ['torolkoz','terit',false],
    'sipos': ['ujj','futyul',false],
  },
};

// Optional detail for an otherwise unspecified break. Never use a location
// alone to change clothing, invent a visit, or replace a named task.
const breakProps = {
  hideout: ['dinnye','zsebkendo','kartyalap','kulcscsomo','almahej','ujsag'],
  forest_parking: ['kulacs','legyezo','vadszeder','torolkozo','szendvics','terkep'],
  truck_stop: ['fuvarlevel','utvonal','racsnipant','termoszkave','kesztyu','ebeddoboz',
    'radios','csomag','zseblampa','kanna','abrosz','hatnyujtas','vall','izesviz','narancs'],
  shore: ['strandtaska','strandpapucs','hajszaritas','termosz','uszemuveg','labtorles','naptej',
    'napellenzo','strandlabda','napszemuveg','roplabda','uszosapka','szalmakalap','vizespalack',
    'kavics','ujsagstrand','hutomentes','vallszaritas','sipos']
};

const breakVenues = new Map([
  ['1f9e35ef-3167-48ea-b442-28826062e525','hideout'],
  ['a8fcfb21-bea5-4e63-bd3f-dd4583b6dc2d','forest_parking'],
  ['314c6b11-8d8d-42de-95b0-588b6fcfeb01','truck_stop'],
  ['6f7d92ea-4a9c-457b-948b-d06f15288828','shore'],
  ['8cb55449-9c4d-4062-bbdf-b96c2ef74878','shore']
]);

// Old scheduled sprites have only a relative scale. New ones carry the
// measured photo coordinates used to prepare their generation brief.
export function scheduledMark({image,hash,expression,scale=1,placement}){
  if(placement)return placementFor(placement.kind,placement);
  const seated=expression==='mozdulat-szaunapad';
  if(seated&&image!==saunaPhoto)return null;
  const p=suggestedPlacement({kind:seated?'sit':'stand',image,hash,legacy:true});
  if(seated&&p.source!=='photo')return null;
  if(!seated&&scale<.95)p.top=p.foot-(p.foot-p.top)*Math.max(.70,scale*1.17);
  return placementFor(p.kind,p);
}
export function scheduledFrame(args){
  return planFrame({...args,placement:scheduledMark(args)});
}

// Two independently authored routines may refer to exactly the same seat.
// Only the long, measured sauna bench has interchangeable neighbouring seats.
// Never slide a seated sprite over an arbitrary section of the photograph.
export function reserveSeats(roster,poses,image,hash){
  const seats=new Map(),used=[];
  for(const person of [...roster].sort((a,b)=>a.id.localeCompare(b.id))){
    const pose=poses.get(person.id),binding=person.scheduled_sprite;
    if(!pose?.portable||binding?.sprite_id!==pose.id)continue;
    const p=scheduledMark({...binding,image,hash,expression:pose.expression});
    if(p?.kind!=='sit'&&p?.kind!=='lie')continue;
    const bench=p.kind==='sit'&&image===saunaPhoto&&
      suggestedPlacement({kind:'sit',image,hash,legacy:true}).source==='photo'&&Math.abs(p.seat-.358)<.01;
    const width=(p.foot-p.top)*(pose.width/pose.height||.6)*(bench?941/1672:.6);
    const x=[p.x,...(bench?[.70,.615,.775,.49]:[])].find(x=>
      (!bench||x-width/2>.438&&x+width/2<.86)&&
      used.every(b=>Math.abs(p.foot-b.foot)>.13||Math.abs(x-b.x)>(width+b.width)/2+.008));
    if(x!=null)used.push({x,width,foot:p.foot});
    seats.set(person.id,x==null?null:{...p,x});
  }
  return seats;
}

export function portableActivityPose(person,talk,outfit,{location,minute}={}){
  const venue=breakVenues.get(location);
  const rules=portableActions[outfit];
  if(!location||!person?.room_poses?.length||person.posture==='sleep'||person.street_walk)return null;
  const live=talk?.status==='open'&&talk.channel==='in_person'&&talk.location_id===location&&
    (talk.mode==='group'?talk.participants?.some(p=>p.id===person.id):talk.character?.id===person.id);
  if(live&&(talk.body?.acts?.length||talk.mode==='intimate'))return null;
  const selected=person.scheduled_sprite;
  if(selected&&selected.location_id===location&&selected.character_id===person.id&&selected.outfit===outfit){
    const row=person.room_poses.find(s=>s.id===selected.sprite_id&&s.outfit==='room_pose'&&
      s.character_id===person.id&&spriteAvailable(person,s)&&!faceOnly(s)&&!s.torso_only);
    // A greeting doesn't move the actor. Search back to his last stage
    // direction so ordinary speech cannot bring back a pose he has left.
    const line=live&&talk.lines?.findLast(l=>l.speaker==='character'&&!l.pending&&(!selected.placement||/\*[^*]+\*/u.test(l.text))&&
      (l.speaker_id?l.speaker_id===person.id:talk.mode!=='group')&&(!talk.moved_at||l.created_at>talk.moved_at));
    const actual=line&&physicalActions(line.text).at(-1);
    if(row&&(!line||actual===fold(selected.cue)||selected.placement&&actual?.replace(/[.!]+$/u,'')===fold(selected.cue)))
      return {...row,pose_scale:selected.scale,portable:true};
  }
  if(!Object.hasOwn(portableActions,outfit))return null;
  // In "készülő makett" the adjective refers to the model, not an intention.
  const actual=text=>String(text||'').replace(/készülő\s+(?=makett)/giu,'');
  // Routine descriptions can qualify tone ("de nem harsány") or mention a
  // later walk ("majd sétál"). Only the initial affirmative task is current.
  const routine=actual(person.activity)
    // These are descriptions of the next task or of dialogue after the action.
    // Never strip a condition or a stop cue from a live line.
    .replace(/, majd (?:halad a napi szerelési vagy építési feladatokkal|inkább körbesétálja|a pad mellett nyújt)\.$/iu,'.')
    .replace(/, és csak annyit mond: „Na most\.”$/iu,'.')
    .replace(/\. Csak akkor lapoz tovább, ha összeállt a kép\.$/iu,'.')
    .replace(/, és csak akkor int, ha visszanéznek rá\.$/iu,'.')
    .replace(/, és elrakja a szállítólevelet\.$/iu,'.')
    .replace(/, mielőtt ő maga leülne\.$/iu,'.')
    .replace(/, oldott, de nem harsány beszéddel\.$/iu,'.')
    .replace(/, majd sétál a Városligetben\.$/iu,'.')
    .replace(/, rövid, határozott mondatokkal,/iu,',');
  let action=completedAction(routine);
  if(live){
    const line=talk.lines?.findLast(l=>l.speaker==='character'&&!l.pending&&
      (l.speaker_id?l.speaker_id===person.id:talk.mode!=='group')&&(!talk.moved_at||l.created_at>talk.moved_at));
    if(line){
      action=physicalActions(actual(line.text)).at(-1);
      if(!action)return null;
    }
  }
  if(!action||/\b(?:letesz|leteszi|eltesz|elrak|lerak|abbahagy|befejez|visszarak|becsuk|elpakol|otthagy|megszunik|felall|lefeksz|megcsokol|atolel)\w*/.test(action))return null;
  const pause=!live&&minute>=15&&minute<35&&
    /^(?:a kamionja mellett pihen|a bejaratnal pihen|pihenot tart az erdoszelen|elidozik a rejtekhelyen|beszelgetni nezett be|a strandon pihen es beszelget|a toparton pihen es uszik)\.?$/.test(action);
  // A gesture tied to a specific action can share a prop with an older pose.
  // Rank explicit cues ahead of venue details, then prefer more specific text.
  let best=null,score=-1;
  for(const s of person.room_poses){
    if(!s.expression?.startsWith('mozdulat-')||!spriteAvailable(person,s)||faceOnly(s)||s.torso_only||
       (s.outfit&&s.outfit!=='room_pose')||(s.location_id&&s.location_id!==location)||s.image_id||s.image_sha256||
       (s.pose_outfit&&s.pose_outfit!==outfit))continue;
    const key=s.expression.slice(9);
    if(!Object.hasOwn(rules,key))continue;
    const [noun,verb,seated,phrase]=rules[key];
    const match=Math.max(action.includes(noun)&&action.includes(verb)?noun.length+verb.length:0,
      phrase&&action.includes(phrase)?phrase.length:0);
    if(match<=score||(!match&&!(pause&&breakProps[venue]?.includes(key))))continue;
    if(!seated&&/\b(?:leul|ulok|uldogel|ulve|ul)\b/.test(action))continue;
    score=match;
    const low=['nyomasmero','hullamfoto','kupakverseny'].includes(key);
    best={...s,pose_scale:low ? .62 : seated ? .71 : 1,portable:true,...(!live&&venue==='shore'?{outdoor:true,outdoorKind:seated?'rest':'stand'}:{})};
  }
  return best;
}
