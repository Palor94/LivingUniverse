// Owner-requested weekly activity pack, 2026-11-27. Presentation only: no schedule,
// clothing ledger or canonical reference is changed. Coordinates belong to ONE
// photographed backdrop; a different picture must not inherit its furniture anchors.
export const MARKO_ID='a3959a61-2ec4-4ba9-853d-edb2d292496e';
const pose=(expression,x,y,width,clothes='dressed')=>({expression,x,y,width,clothes,frameFit:true});
const floor=[[.64,.9,.65],[.3,.87,.6],[.8,.86,.6],[.44,.95,.7],[.85,.95,.7]];
export const markoRooms=new Map([
 ['78ebeb99-d1ca-43a0-972f-722a46d926de',{backdrop:'913059be-c0aa-4b4d-b2a1-b1a7d2e8812f',kind:'bedroom',views:{bed:[.32,.66]},floor,
   poses:{sleep:pose('fekvo-alvas',.04,.58,.49,'underwear'),rest:pose('fekvo-boxer',.067,.551,.428,'underwear'),restShirtless:pose('fekvo-felmeztelen',.067,.551,.428,'shirtless'),restDressed:pose('fekvo-ruhas',.067,.551,.428),phone:pose('ulo-telefon',.31,.455,.29,'underwear')}}],
 ['3d66998d-8e9b-49bf-8480-af81ef879af5',{backdrop:'53c8d404-53aa-42d0-ab01-d5893d66b0f9',kind:'living',views:{sofa:[.72,.65],door:[.22,.45]},floor,
   pose:{character_id:MARKO_ID,kind:'ulo',x:.585,y:.36,width:.245},
   poses:{rest:pose('ulo-kanape-ruhas',.59,.34,.25),restShirtless:pose('ulo-kanape-felmeztelen',.59,.34,.25,'shirtless'),restUnderwear:pose('ulo-kanape-boxer',.59,.34,.25,'underwear')}}],
 ['264b696c-2cfe-47f7-bd4c-9dcdff9793d3',{backdrop:'3254f8d6-2674-42d1-af7a-8fe924ede63b',kind:'bath',views:{bath:[.86,.55],sink:[.48,.55]},floor,
   poses:{shower:pose('allo-zuhany',.78,.10,.22,'swimwear'),towel:pose('allo-torolkozes',.47,.20,.27,'towel')}}],
 ['5d98fe57-e74d-44d6-beeb-76995a503ce7',{backdrop:'a3eca098-6572-468b-b0f8-cfd41db6e52c',kind:'bath',views:{shower:[.24,.42]},floor,
   poses:{shower:pose('allo-zuhany',.15,.13,.145,'swimwear'),towel:pose('allo-torolkozes',.25,.15,.22,'towel')}}],
 ['4f692143-f98f-4995-b7b2-804113ab17de',{backdrop:'7b53796f-9e49-4c1b-9614-e8316d9533dc',kind:'gym',views:{work:[.62,.6]},floor,
   poses:{exercise:pose('allo-edzes',.46,.23,.30,'shirtless')}}],
 ['6600c15a-210a-4d0b-9214-2762deb5beca',{backdrop:'0ad3758b-b8ad-4580-862d-8a914aa19218',kind:'locker',views:{bench:[.62,.65]},floor,
   poses:{towel:pose('allo-torolkozes',.64,.22,.25,'towel')}}],
 ['af39856a-834e-43ac-b585-f563cecddf67',{backdrop:'533e9454-cbcf-4a3a-9cac-3e52cefa67d2',kind:'construction',views:{work:[.46,.65]},floor,
   poses:{work:pose('allo-epitkezes',.32,.34,.24)}}],
 ['f375d077-920a-4985-9fb2-8197d89482de',{backdrop:'682a15d8-9a5d-4c43-a1c0-5bd6b756ee1d',kind:'workshop',views:{work:[.43,.59]},floor,
   poses:{work:pose('allo-szereles',.32,.22,.29,'shirtless')}}],
 ['52ebaa87-517b-4be8-a989-04f7f543ee78',{backdrop:'b28aebb6-ccab-42ca-a046-e683348d8fa8',kind:'hiking',views:{path:[.52,.61]},floor,
   poses:{walk:pose('seta-kirandulas',.41,.28,.26)}}],
 ['3598fe57-8e91-4e76-be13-b22bea334381',{backdrop:'4a6c9a44-5ce5-40b2-9d8c-70b86d49ba05',kind:'pub',views:{table:[.55,.61]},floor,
   poses:{social:pose('allo-tarsasag',.43,.22,.25)}}],
 ['95a06ad5-59ba-4865-8e44-0656f7eb1398',{backdrop:'c915e1db-2a4a-4ec7-944d-899d488b2b95',kind:'yard',views:{yard:[.4,.70]},floor,
   poses:{car:pose('autoapolas',.04,.40,.78),social:pose('allo-tarsasag',.41,.25,.25)}}]
]);
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const actions=/\b(?:felall|felkel|felul|feloltoz|felvesz|elindul|kimegy|kimegyek|at(?:ul|feksz)|leul|lehuppan|lefeksz|lefekud|elnyul|feksz|pihen|alsz|elalsz|felebred|ebred|zuhany|mosaksz|torolkoz|edz|suly|szerel|javit|dolgoz|epit|kirandul|setal|telefon|uzenet|soroz|isz|iszik|beszelget|poliroz|torolget|auto.*mos)/;
export function markoActivity(person,talk){
 let activity=fold(person?.activity);
 const live=talk?.status==='open'&&talk.channel==='in_person';
 const participant=live&&(talk.mode==='group'?(talk.participants||[]).some(p=>p.id===MARKO_ID):talk.character?.id===MARKO_ID);
 if(!participant)return {activity,clothing:null,acted:false};
 let acted=false;
 for(const line of talk.lines||[]){
  if(line.speaker!=='character'||(talk.moved_at&&line.created_at<=talk.moved_at)||(line.speaker_id?line.speaker_id!==MARKO_ID:talk.mode==='group'))continue;
  for(const match of String(line.text||'').matchAll(/\*([^*]+)\*/gu)){
   const action=fold(match[1]).replace(/^marko\s+/,'');
   if(/\?|\b(?:nem|mintha|talan|holnap|tegnap|lehetne|palor|majd)\b/.test(action))continue;
   if(actions.test(action)){activity=action;acted=true;}
  }
 }
 return {activity,acted,clothing:talk.clothing?.people?.find(p=>p.id===MARKO_ID)||null};
}
export function markoRoomPose(person,talk,room,upper,outfit=null){
 if(person?.id!==MARKO_ID||!room?.marko)return {handled:false};
 const {activity:a,clothing,acted}=markoActivity(person,talk),cfg=room.marko,p=cfg.poses;
 const worn=(clothing?.items||[]).filter(i=>i.state==='worn'),outer=worn.some(i=>['top','under_top','outer','full_body'].includes(i.slot));
 const bottoms=worn.filter(i=>['bottom','full_body'].includes(i.slot));
 const lowerBare=clothing?.coverage?.lower_body==='bare'||clothing?.coverage?.whole_body==='bare';
 const underwear=worn.some(i=>i.slot==='under_bottom')&&!bottoms.length;
 const shirtless=!outer&&(upper==='bare'||clothing?.coverage?.upper_body==='bare'||/felmeztelen|polo nelkul/.test(a));
 const inBoxer=underwear||/boxer|alsonemu|gatyaban/.test(a);
 let placement=null;
 // Standing/moving away invalidates an earlier seat even in the same conversation.
 const standing=acted&&/^(?:(?:lassan|majd|aztan)\s+)*(?:felall|felkel|felul|feloltoz|felvesz|elindul|kimegy|at(?:ul|feksz))/.test(a);
 const state=lowerBare&&['intimate','nude'].includes(outfit)?(outfit==='nude'?'erect':'flaccid'):null;
 if(!standing&&(!lowerBare||state))switch(cfg.kind){
  case 'bedroom':
   if(/telefon|uzenet/.test(a))placement=p.phone;
   else if(/ebren|felebred|ebred|pihen|lefeksz|lefekud|elnyul|feksz/.test(a))placement=outer||upper==='covered'?p.restDressed:shirtless&&!inBoxer?p.restShirtless:p.rest;
   else if(/alszik|alvas|alszom|elalsz/.test(a))placement=p.sleep;
   break;
  case 'living': if(/kanape|tevez|pihen|leul|lehuppan/.test(a))placement=shirtless?(inBoxer?p.restUnderwear:p.restShirtless):p.rest;break;
  case 'bath':
   if(/zuhany|mosaksz|furdes|furdi/.test(a))placement=/utan/.test(a)&&!/majd/.test(a)?p.towel:p.shower;
   else if(/torolkoz/.test(a))placement=p.towel;
   break;
  case 'locker': if(/torolkoz/.test(a))placement=p.towel;else if(/oltoz|padon|pihen|leul/.test(a))placement=p.rest;break;
  case 'gym': if(/edz|suly|sorozat|teremben/.test(a))placement=p.exercise;break;
  case 'construction': if(/munka|dolgoz|epit|tegl|cement/.test(a))placement=p.work;break;
  case 'workshop': if(/szerel|javit|muhely|besegit/.test(a))placement=p.work;break;
  case 'hiking': if(/kirandul|setal|tura|gyalog|hegy/.test(a))placement=p.walk;break;
  case 'pub': if(/kocsma|sor|isz|iszik|beszelget|haver|uzletel/.test(a))placement=p.social;break;
  case 'yard': if(/mercedes|auto.*(?:mos|torol|apol)|poliroz/.test(a))placement=p.car;else if(/soroz|sort|sorrel|iszik/.test(a))placement=p.social;break;
 }
 if(state){
  const fitted=placement&&person.room_poses?.find(s=>s.expression===placement.expression+'-nude-'+state);
  return {handled:true,sprite:fitted?{...fitted,placement}:null};
 }
 if(placement){
  const bareTop=['underwear','shirtless','swimwear','towel'].includes(placement.clothes);
  if((bareTop&&(outer||upper==='covered'))||(!bareTop&&shirtless))placement=null;
  else if(['underwear','towel'].includes(placement.clothes)&&bottoms.length)placement=null;
  else if(placement.clothes==='swimwear'&&bottoms.some(i=>!/uszo|furdo|swim|short/.test(fold(i.name))))placement=null;
 }
 const sprite=placement&&person.room_poses?.find(s=>s.expression===placement.expression);
 return {handled:true,sprite:sprite?{...sprite,placement}:null};
}
