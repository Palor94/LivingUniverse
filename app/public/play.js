import {weekendJournal,attachWeekend} from './play-weekend.js';
import {createReplyPanel,previewDrafts,choiceOrigin} from './play-replies.js';
import {playSequence,sequenceMenu} from './play-sequence.js';
import {controlOptions,controlChange} from './play-control.js';
import {isCabin,cabinPose,reactionPortrait,poseReaction,faceOnly,arrangePortraits,activitySlotPose,assignActivitySlots,freeActivityFloor,portableActivityPose,scheduledMark,reserveSeats} from './play-seating.js';
import {lightStage} from './play-lighting.js';
import {castFrame,placeCast,planFrame,suggestedPlacement} from './sprite-plan.js';
import {needsSeatedPortrait,keepsRoomPose,roomConversationCamera,visibleOutfit,movementGuests} from './play-scene.js';
import {isDormRoom,syncDormProp} from './play-dorm.js';
import {syncAtmosphere,dormCamera} from './play-atmosphere.js';
import {visitExpression} from './play-visit-expression.js';
import {paintRoomObjects,syncRoomProp} from './play-room-objects.js';
import {sideGameHTML,bindSideGame,wagerDateLine} from './play-side-games.js';
import {closenessHTML,closenessSummary,bindCloseness} from './play-closeness.js';
import {createPlaySound} from './play-sound.js';
import {showCycle,loadPanel} from './pose-player.js';
import {openRoomCalibration} from './room-calibration.js';
import {encounterHTML,morningHTML} from './play-encounters.js';
import {roomLifeHTML,meetingArrival,physicalRoute,arrivalGestureHTML,answerGesture,observedPair,discoveryHTML} from './play-arrival.js';
import {meetingPlan,meetingOptions,meetingLine,meetingHTML,meetingTime,arrivalCaption} from './play-meeting.js';
import {gardonyActivitySprite,gardonyFigures} from './gardony-staging.js';
import {arrangeRoomLabels,pakozdParking} from './room-layout.js';
import {upperForSprite,clothingPanelHTML,bindBodyCorrections,sceneStateHTML,bodyPanelHTML,applySceneSupplement} from './clothing-continuity.js';
import {openCommandPalette,readFavouritePlaces,quickPlaces} from './command-palette.js';
import {openPictureOrder,currentSnapshot,visiblePicture} from './picture-order.js';
import {preparePhoto,photoRoleFit} from './play-photo-loader.js';
import {openAssetGeneration} from './asset-generation.js';
import {uploadImage,uploadProgress} from './upload-image.js';
import {cancelUndoWindows,confirmBox,askText,ask,undoWindow,focusOverlay} from './interactions.js';
import {attachMentions,resolveMention} from './place-mention.js';
import {narratorInput} from './narrator-input.js';
// "Játék" screen, full screen. Three levels like location-based browser games:
// world map → overhead town plan → playable place (including a street) →
// place scene (background photo, only the people actually there, talk). Ending a
// conversation saves it as a memory for both sides.
import {t,translateServerMessage} from './i18n.js';
import {cutout} from './sprite-cutout.js';
import {doorArrival,mappedPlaces,mapRoster} from './play-door.js';
import {installWorld3D,prefers3D,showWorldTrip} from './play-map3d.js';
import {installAtlasPreview,townStopButton,streetTitle} from './play-atlas.js';
import {installMapLabels,streetPhoto} from './play-street.js';
import {mapSvg,fitWorldLabels} from './play-map.js';
import {installMapNavigation,mapCoverCrop} from './play-map-layout.js';
import {approachDoor,journeyFrames,playJourney} from './play-journey.js';
import {roadTransition,playStory,roadsideChoice} from './play-story.js';
import {townMapSvg,toMap,KIND_ICON,regionPositions,updateTownPresence} from './play-town-map.js';
import {icon} from './play-icons.js';
import {installPlayDebug} from './play-debug.js';
import {fullLengthCutout,fitRoutePoint,floorSpriteBox,stageHeightFraction,decodedImage,updateScene,syncStageFigures,memoizedRead,calibratedRoom,roomCamera,soloRoomCamera,panoramaCamera,roomPoseCamera,roomFigures,roomPoseSprite,pairedRoomSprite,projectRoomPose,poseOcclusion,recliningConversationSprite,bedScenePose,palorBedPlacement,unionPose,sceneSpriteOutfit,sceneOutfitSprite,conversationSceneLine,conversationPreviewLine,closeupFrame,observeCloseup} from './play-scene.js';
import {bindGrowingInput,openPersonCard,personalChoice,personalArrivalHtml,observePerson,agreementsHTML,bindAgreementActions,actionHtml} from './play-dialog.js';
import {transcriptHtml} from './talk-transcript.js';
import {preferredTravel,rememberedTravel,travelPayload,travelOptionsDialog,tripChoiceNotice} from './play-travel.js';

// Schematic town positions: real north/south/east/west order, close towns spread apart.
const SLOT_ICON=['🌅','☀️','🌇','🌙'];

// 2026-12-07: Only an authored, visible, unobstructed point belongs on the photo.
export function roomExitPositions(targets,saved,box,photo,actors=[]){
  const {W,H,dx,dy,iw,ih,s}=box,points=[],sides=new Set();
  const arrows={left:'←',right:'→',forward:'↑',up:'↑',down:'↓',back:'↩'};
  const rows=targets.map(({id,relation})=>{
    const mark=saved[id]||{},back=relation==='street'||relation==='back';
    const dir=Object.hasOwn(arrows,mark.dir)?mark.dir:back?'back':'';
    const side=dir==='left'?'left':['back','down'].includes(dir)?'back':'right';
    const x=dx+mark.x*iw*s,y=dy+mark.y*ih*s;
    const valid=photo&&[mark.x,mark.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1)
      &&x>=24&&x<=W-24&&y>=90&&y<=H-76;
    const coversActor=actors.some(r=>x+26>r.left&&x-26<r.right&&y+26>r.top&&y-26<r.bottom);
    const point=valid&&!coversActor&&!points.some(p=>Math.abs(p.x-x)<46&&Math.abs(p.y-y)<46);
    if(point)points.push({x,y});else sides.add(side);
    return {x,y,side,arrow:arrows[dir]||'',point:!!point};
  });
  // 2026-12-07: Recheck the opposite edge if a cropped mark opens another stack.
  let changed;
  do{
    changed=false;
    for(const row of rows){
      if(!row.point||!(sides.has('left')&&row.x<232||sides.has('right')&&row.x>W-232))continue;
      row.point=false;sides.add(row.side);changed=true;
    }
  }while(changed);
  return rows;
}

// During an in-person conversation the stage belongs to that conversation. Bystanders stay in
// the place data (so ending/minimising the talk can restore them), but only the current partner or
// the actual group participants are rendered. A participant joining a group therefore adds one
// figure without bringing every person in the room back into view.
export function conversationStagePeople(people,{talk=null,talkCharacter=null,groupTalk=false,talkChannel='in_person',talkMinimized=false}={}){
  const list=Array.isArray(people)?people:[];
  if(!talkCharacter||talkChannel!=='in_person'||talkMinimized||talk?.status==='closed')return list;
  const ids=new Set(talkCharacter.id?[talkCharacter.id]:[]);
  if(groupTalk||talk?.mode==='group')for(const person of talk?.participants||[])if(person?.id)ids.add(person.id);
  return list.filter(person=>ids.has(person.id));
}

// In older conversations only Palor's lines mark the start of a turn. A
// silent turn starts at the first new speaker, even after another silent turn.
export function currentExchange(lines){
  const start=lines.findLastIndex(line=>line.speaker==='palor'||line.turn_start);
  const said=lines[start]?.speaker==='palor'?lines[start]:null;
  return {said,turn:lines.slice(said?start+1:Math.max(0,start))};
}

// Street dialogue can become intimate while its formal mode is still normal.
// Keep the framing through later neutral replies. Only use submitted lines.
export function fullStreetScene(talk){
  if(talk?.status!=='open'||talk.channel!=='in_person'||talk.mode==='group')return false;
  if(talk.mode==='intimate'||talk.intimate_now)return true;
  return (talk.lines||[]).some(line=>!line.pending&&(
    line.sex_active||['kiss','undress','sex','after'].includes(line.beat)||
    /(?:^|[^\p{L}])(?:szex(?:et|re|el\p{L}*|uális\p{L}*)?|fasz(?:t|om\p{L}*|od\p{L}*|á\p{L}*)?|merevedés\p{L}*|álló\s+far\p{L}+|slicc\p{L}*|dudorodó\s+nadrág\p{L}*|orális\s+öröm\p{L}*|leszop\p{L}*|megdug\p{L}*|kívánlak|levetkőz\p{L}*|csókolóz\p{L}*)(?!\p{L})/iu.test(line.text||'')
  ));
}

export function installPlayUI({$,$$,esc,api,toast,exit,studio=false,studioView=()=>({mode:'map'}),openStudio=()=>{},openScreen=async()=>{},createNeighborhood=null}){
  const laptop=()=>!!createNeighborhood&&!studio&&matchMedia('(min-width:900px)').matches;
  const sound=studio?null:createPlaySound();
  const turnIntents=new Map();
  const soloActivityIntents=new Map();
  let soloActivityPending=false;
  let settings={adult:true,text_speed:'normal'};
  const showReplies=createReplyPanel({esc,t,readImmediate:()=>!!settings.quick_send,notify:toast,
    saveImmediate:async quick_send=>{settings=await api('/api/play/settings',{quick_send});}});
  function showTalkReplies(){
    showReplies($('[data-reply-panel="talk"]'),talk,{group:!!groupTalk,phone:talkChannel==='phone',
      thread:talkCharacter?.id,bind:()=>bindQuickChoices(talk?.encounter?.game),resize:fitStage});
  }
  const act=text=>actionHtml(text,esc);
  const topHelp=(key,vars)=>{const text=esc(t(key,vars));return `title="${text}" aria-label="${text}"`;};
  const unreadBadge=count=>count?` <b class="play-menu-badge" ${topHelp('play.top.unread',{count})}>${count}</b>`:'';
  function clockMarkup(c){
    const w=c.weather;
    const icon=/pára|köd/iu.test(w?.label)?'🌫️':w?.rain?(w.temperature<=0?'❄️':'🌧️'):c.slot_index===3?'🌃':'🌤️';
    const weather=Number.isFinite(w?.temperature)?
      `<span class="play-weather" title="${esc(w.label)}"><span aria-hidden="true">${icon}</span><span class="play-sr">${esc(w.label)} </span>${w.temperature} °C</span>`:'';
    return `<span class="play-slot-icon" aria-hidden="true">${SLOT_ICON[c.slot_index]||''}</span>
      <b>${esc(c.weekday)} ${esc(c.slot)}${c.time?' · '+esc(c.time):''}</b>${weather}`;
  }
  function refreshClock(c){
    data.clock=c;
    const bar=$('.play-clock');
    if(bar){bar.title=c.day;bar.innerHTML=clockMarkup(c);}
  }
  function paintUnread(count){
    const unread=count?t('play.top.unread',{count}):t('play.top.noUnread');
    for(const [selector,key] of [['.play-menu:not(.play-wait-menu)>summary','play.top.menu'],['.play-top [data-play-mode="messages"]','play.top.messages']]){
      const parent=$(selector);if(!parent)continue;
      parent.querySelector('.play-menu-badge')?.remove();parent.insertAdjacentHTML('beforeend',unreadBadge(count));
      parent.title=t(key,{unread});parent.setAttribute('aria-label',t(key,{unread}));
    }
  }
  let synced=false,mode='map',data=null,current=null,townId=null,mapView='visual',talk=null,talkCharacter=null,talkChannel='in_person',busy=false,root=null,drive=true;
  let spatialView={mode:'map',townId:null};
  const roomViews=new Map();
  function selectedRoomView(place){
    const id=place.node.location_id;if(roomViews.has(id))return roomViews.get(id);
    let view='wide';try{view=sessionStorage.getItem('lu-room-view:'+id)||view;}catch{}
    roomViews.set(id,view);return view;
  }
  const activeRoom=place=>studio||doorsEditing?null:calibratedRoom(place?.node?{...place,camera:selectedRoomView(place)}:place);
  function changeRoomView(place,view){
    const room=activeRoom(place);if(!room||!(view==='wide'||Object.hasOwn(room.views,view)))return;
    const id=place.node.location_id;roomViews.set(id,view);
    try{sessionStorage.setItem('lu-room-view:'+id,view);}catch{}
    for(const button of $$('.vn [data-room-view]'))button.setAttribute('aria-pressed',String(button.dataset.roomView===view));
    fitStage();paintDoors();
  }
  const sceneStorageKey='lu-play-conversation';
  let rememberedScene=null;
  try{rememberedScene=sessionStorage.getItem(sceneStorageKey);}catch{}
  function rememberScene(id){
    if(rememberedScene===id)return;
    rememberedScene=id;
    try{if(id)sessionStorage.setItem(sceneStorageKey,id);else sessionStorage.removeItem(sceneStorageKey);}catch{}
  }
  // Debug panel (F9) and trail context: what the panel and a bug report show about this screen.
  let replyTiming=null;
  const debugPanel=installPlayDebug({esc,api,toast,studio});
  // "pozíció" is where the server keeps Palor (a town id means its street); "megnyitott hely" is
  // the place screen last shown, which can differ after stepping out.
  if(!studio)window.__luTrail?.setContext('play',()=>({nézet:mode,pozíció:(data?.nodes||[]).find(n=>n.id===data?.node_id)?.name||data?.node_id||null,pozíció_id:data?.node_id||null,megnyitott_hely:mode==='place'?(current?.node?.path||current?.node?.name||null):null,hely_id:mode==='place'?current?.node?.id||null:null,település:townId,beszélgetés:talk?.id||null,beszélgetőtárs:talkCharacter?.name||null,csatorna:talkCharacter?talkChannel:null,foglalt:busy||null,válaszidő:replyTiming,idő:data?.clock?.time||null,nap:data?.clock?.day??null}));
  const img=id=>id?`/media/${encodeURIComponent(id)}`:'';
  // Pictures only: a cached preview of the given width (videos and unreadable pictures are redirected to the original).
  const pic=(id,w=320)=>id?`/thumb/${encodeURIComponent(id)}?w=${w}`:'';
  const placeBackdrop=p=>{
    const night=data?.clock?.slot_index===3;
    if(night&&p?.night_image)return p.night_image;
    const outside=!studio&&node(p?.node?.id)?.street_stop;
    return (outside&&p.image_busy?'':pic(p?.image_id,1600))||(outside?streetPhoto(p.node.street_section?p.node.parent_id:p.node.id,night):'');
  };
  const portrait=(p,cls='play-portrait')=>p.cover_id?`<img class="${cls}" src="${pic(p.cover_id)}" alt="${esc(p.name)}" loading="lazy">`:`<span class="${cls} play-mono">${esc(p.name.slice(0,1))}</span>`;
  // Use the owner's existing cover selection and crop. A missing crop is never guessed to be a
  // canonical face: the selected cover is merely top-aligned for this small presentation.
  const mapPortrait=(p,cls)=>{if(!p.cover_id)return `<span class="${cls} play-mono">${esc(p.name.slice(0,1))}</span>`;
    const src=p.cover_frame?.captured_at?`/api/characters/${encodeURIComponent(p.id)}/cover-frame?v=${encodeURIComponent(p.cover_frame.captured_at)}`:pic(p.cover_id,640),crop=mapCoverCrop(p.cover_crop,p.cover_id);
    return crop?`<canvas class="${cls}" role="img" aria-label="${esc(p.name)}" data-map-portrait-src="${esc(src)}" data-map-portrait-crop="${esc(JSON.stringify(crop))}" data-map-portrait-name="${esc(p.name)}"></canvas>`:`<img class="${cls}" src="${esc(src)}" alt="${esc(p.name)}" data-map-portrait-name="${esc(p.name)}" loading="lazy">`;};
  function paintMapPortraits(root){
    const fallback=element=>{if(!element.isConnected)return;const span=document.createElement('span');span.className=element.className+' play-mono';span.textContent=(element.dataset.mapPortraitName||'?').slice(0,1);element.replaceWith(span);};
    for(const img of root.querySelectorAll('img[data-map-portrait-name]'))if(!img.dataset.mapBound){img.dataset.mapBound='1';img.addEventListener('error',()=>fallback(img),{once:true});if(img.complete&&!img.naturalWidth)fallback(img);}
    for(const canvas of root.querySelectorAll('canvas[data-map-portrait-src]')){if(canvas.dataset.mapBound)continue;canvas.dataset.mapBound='1';const image=new Image();
      image.onload=()=>{if(!canvas.isConnected)return;try{const crop=JSON.parse(canvas.dataset.mapPortraitCrop),w=image.naturalWidth,h=image.naturalHeight,sx=crop.x*w,sy=crop.y*h,sw=crop.w*w,sh=crop.h*h;canvas.width=128;canvas.height=128;const scale=Math.max(128/sw,128/sh),dw=sw*scale,dh=sh*scale;canvas.getContext('2d').drawImage(image,sx,sy,sw,sh,(128-dw)/2,dh>128?0:(128-dh)/2,dw,dh);}catch{fallback(canvas);}};
      image.onerror=()=>fallback(canvas);image.src=canvas.dataset.mapPortraitSrc;
    }
  }
  const wrap=fn=>async(...a)=>{try{await fn(...a);}catch(e){toast(e.message,true);}};
  // Null-safe helpers (2026-11-13): an element drawn only sometimes is never assumed to exist.
  const setClass=(sel,cls)=>{const el=$(sel);if(el)el.className=cls;};
  const submitWith=(inputSel,formSel,value,offered=false)=>{const input=$(inputSel),form=$(formSel);if(!input||!form)return;input.value=value;input.dataset.offered=offered?value:'';form.requestSubmit();};
  // Lasting notices (2026-11-13): problems that need an action stay on screen with a button,
  // instead of a toast that disappears (Grok unreachable, a talk that could not be saved).
  const notices=new Map();
  function paintNotices(){
    let box=document.getElementById('play-notices');
    if(!notices.size){box?.remove();return;}
    if(!box){box=document.createElement('div');box.id='play-notices';box.className='play-notices';box.setAttribute('role','status');document.body.appendChild(box);}
    box.innerHTML=[...notices].map(([k,n])=>`<div class="play-notice"><span>⚠ ${esc(n.text)}</span>${n.action?`<button type="button" class="primary" data-notice="${esc(k)}">${t('play.retry')}</button>`:''}<button type="button" class="subtle" data-notice-close="${esc(k)}" aria-label="${esc(t('common.close'))}">✕</button></div>`).join('');
    for(const b of box.querySelectorAll('[data-notice]'))b.onclick=()=>{const n=notices.get(b.dataset.notice);notices.delete(b.dataset.notice);paintNotices();n?.action?.();};
    for(const b of box.querySelectorAll('[data-notice-close]'))b.onclick=()=>{notices.delete(b.dataset.noticeClose);paintNotices();};
    placeNotices();
  }
  // Under the top bar, wherever it ends: in narrow windows the bar wraps to two or three rows, and a
  // fixed 84 px put the notice over its Térkép and town buttons (found by the layout self-check).
  function placeNotices(){
    const box=document.getElementById('play-notices'),bar=document.querySelector('.play-top');
    if(box&&bar)box.style.top=Math.max(8,Math.round(bar.getBoundingClientRect().bottom)+8)+'px';
    const pill=document.querySelector('.play-talk-pill');if(pill)document.querySelector('.play')?.style.setProperty('--talk-pill-space',Math.ceil(pill.getBoundingClientRect().height)+28+'px');
  }
  const showNotice=(key,text,action=null)=>{notices.set(key,{text,action});paintNotices();};
  const clearNotice=key=>{if(notices.delete(key))paintNotices();};
  // Streamed talk (2026-11-11): the reply appears in the "typing" spot while he writes it;
  // the finished view (beat, choices, scene) arrives at the end.
  // A reply already seen while streaming is not typed out a second time.
  let liveShown=false,groupStopVersion=0,groupAddress=null,silentTurn=null;
  const showLive=(text,msg)=>{
    for(const el of document.querySelectorAll('.vn-typing')){
      if(msg?.speaker&&Number.isInteger(msg.index)&&el.closest('.vn-group')){
        if(!el.classList.contains('vn-live'))el.replaceChildren();
        let line=el.querySelector('[data-live-turn="'+msg.index+'"]');
        if(!line){
          line=document.createElement('span');line.className='vn-group-line';line.dataset.liveTurn=String(msg.index);
          const name=document.createElement('b');name.textContent=msg.speaker+': ';
          line.append(name,document.createElement('span'));el.append(line);
        }
        line.lastElementChild.textContent=msg.reply;pinExchange(true);
      }else el.textContent=text;
      el.classList.add('vn-live');liveShown=true;
    }
  };
  async function finishSuggestions(reader,decoder,buffer,timing,elapsed,source){
    // The final line may share a TCP chunk with the completed turn.
    while(!buffer.includes('\n')){
      const {value,done}=await reader.read();if(done)return;
      buffer+=decoder.decode(value,{stream:true});
    }
    const tail=JSON.parse(buffer.split('\n')[0]).suggestions;
    if(!tail)return;
    setTimeout(()=>{
      if(replyTiming!==timing||!synced||busy||talk!==source||talkMinimized||!$('#play-input'))return;
      const {scene_state,scene_roles}=talk;
      if(!applySceneSupplement(talk,tail))return;
      const summary=$('[data-closeness] > summary');
      if(summary)summary.textContent=closenessSummary(talk);
      if(showTools&&(JSON.stringify(scene_state)!==JSON.stringify(talk.scene_state)||JSON.stringify(scene_roles)!==JSON.stringify(talk.scene_roles))){
        refreshSceneTools();
      }
      timing.kiegészítés_ms=elapsed();
      // The late result must not replace a button under a pointer or a
      // currently focused keyboard choice. Keep the editor and its caret.
      const panel=$('[data-reply-panel="talk"]');
      if(panel&&!panel.matches(':hover,:focus-within')&&!$('#play-input')?.value){
        showTalkReplies();fitStage();
      }
    },0);
  }
  async function talkApi(body,route='/api/play/talk'){
    const version=groupStopVersion;
    const start=performance.now(),timing={};replyTiming=timing;
    const elapsed=()=>Math.round(performance.now()-start);
    liveShown=false;
    // Capture the last saved line before sendLine paints a pending Palor bubble.
    // A second tab may have continued or stopped this scene in the meantime.
    const conversation=body.conversation_id;
    const expected=conversation&&conversation===talk?.id&&talkChannel==='in_person'&&body.pace!=='stop'?
      talk.lines?.at(-1)?.id:null;
    const r=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,
      ...(expected?{expected_line_id:expected}:{}),stream:true,defer_choices:true})});
    const failed=(message,status)=>Object.assign(Error(message?translateServerMessage(message):t('common.actionFailed')),{status});
    const actor=talkCharacter?.id;
    const currentTurn=()=>synced&&replyTiming===timing&&version===groupStopVersion&&
      actor===talkCharacter?.id&&talkChannel==='in_person'&&(!conversation||conversation===talk?.id);
    const rejectTurn=async(msg,status)=>{
      const error=failed(msg.error,status);
      if(expected&&status===409&&msg.code==='STALE_PLAY_LINE'&&currentTurn()){
        const fresh=await api('/api/play/conversations/'+encodeURIComponent(conversation)).catch(()=>null);
        if(fresh?.id===conversation&&currentTurn()){
          talk=fresh;error.refreshed=true;sceneNarration=null;groupAddress=null;
          if(groupTalk&&fresh.participants?.length)talkCharacter=groupSpeaker(fresh.participants);
          clearNotice('talk');refreshStage();
        }
      }
      throw error;
    };
    const accepted=async result=>{
      if(result?.room_move&&currentTurn()){
        talk=result;
        await showRoomMove(result);
      }
      return result;
    };
    if(!(r.headers.get('content-type')||'').includes('ndjson')){const v=await r.json().catch(()=>({}));if(!r.ok)return rejectTurn(v,r.status);return accepted(v);}
    const reader=r.body.getReader(),decoder=new TextDecoder();let buffer='',result=null;
    const preview=route==='/api/play/talk'&&body.text&&body.channel!=='phone'&&actor&&!groupTalk&&!studio
      ?previewDrafts({esc,t,actor,conversation,notify:toast,readInput:()=>currentTurn()?$('#play-input'):null,
        isCurrent:()=>currentTurn()&&busy&&!talkMinimized&&!showHistory&&!!$('.vn-typing.vn-live'),
        resize:()=>{fitStage();pinExchange(true);},
        ready:()=>{timing.piszkozat_ms=timing.javaslatok_ms=elapsed();}}):null;
    try{
      for(;;){
        const {value,done}=await reader.read();if(done)break;
        buffer+=decoder.decode(value,{stream:true});let nl;
        while((nl=buffer.indexOf('\n'))>=0){
          const line=buffer.slice(0,nl).trim();buffer=buffer.slice(nl+1);if(!line)continue;
          const msg=JSON.parse(line);
          if(version!==groupStopVersion)return talk;
          if(typeof msg.reply==='string'){
            showLive(msg.speaker?`${msg.speaker}: ${msg.reply}`:msg.reply,msg);
            if(liveShown&&/[.!?…](?:\s|$)/u.test(msg.reply))timing.első_mondat_ms??=elapsed();
            if(msg.reply_complete)preview?.offer(talk,msg);
          }else if(msg.done){
            result=msg.done;
            if(msg.pending_choices){
              void finishSuggestions(reader,decoder,buffer,timing,elapsed,result).catch(()=>{});
              break;
            }
          }else if(msg.error)await rejectTurn(msg,msg.status);
        }
        if(result)break;
      }
    }finally{
      const withdrawn=preview?.finish(result);
      if(withdrawn&&currentTurn()&&talkDraft===withdrawn)talkDraft='';
    }
    if(!result)throw failed(null,502);
    requestAnimationFrame(()=>{
      if(replyTiming!==timing||result.id!==talk?.id||busy||talkMinimized||!$('#play-input'))return;
      timing.első_mondat_ms??=elapsed();
      if($('[data-reply-panel="talk"] [data-quick]:enabled'))timing.javaslatok_ms??=elapsed();
      if($('#play-form button.primary:enabled'))timing.küldhető_ms=elapsed();
    });
    return accepted(result);
  }
  async function commands(){
    if(studio)return;
    if(!data||!document.body.classList.contains('play-mode')){data=await api('/api/play');buildIndex();}
    const places=index.stops.filter(n=>onMap(n)&&(n.location_id||n.street_stop||laptop()&&(!n.kind||n.kind==='place')));
    const people=data.people.map(p=>({...p,play_node_id:roadLocation(p)?.id}));
    return openCommandPalette({places,people,onError:error=>toast(error.message,true),screens:['play','characters','location-catalogue','image-workshop'].map(id=>({id,label:t('view.'+id)})),onScreen:openScreen,
      onPlace:async (id,hit)=>{
        if(!document.body.classList.contains('play-mode'))await openScreen('play');
        if(laptop()&&data.node_id&&hit?.kind==='person'){
          if(!['place','town','map'].includes(mode))await openPlace(data.node_id);
          return neighborhood.open(id,hit?.kind==='person'?hit.id:null);
        }
        await openPlace(id);
      }});
  }
  // Tree helpers over the overview data, indexed once per load (the tree has ~150 places).
  let index={byId:new Map(),children:new Map(),under:new Map()};
  function buildIndex(){
    const byId=new Map(data.nodes.map(n=>[n.id,n])),children=new Map();
    for(const n of data.nodes){if(!children.has(n.parent_id))children.set(n.parent_id,[]);children.get(n.parent_id).push(n);}
    for(const list of children.values())list.sort((a,b)=>a.order-b.order);
    // The atlas uses town names. The same ID as a route destination means
    // its street, including in search and when following a passer-by.
    const stops=data.nodes.map(n=>{
      if(!n.street_stop)return n;
      const name=streetTitle(n);
      return {...n,short_name:name,path:name};
    });
    index={byId,children,under:new Map(),stops,stopById:new Map(stops.map(n=>[n.id,n]))};
  }
  const kids=id=>index.children.get(id)||[];
  const node=id=>index.byId.get(id);
  const under=id=>{if(!index.under.has(id)){const out=[id];for(let i=0;i<out.length;i++)for(const c of kids(out[i]))out.push(c.id);index.under.set(id,out);}return index.under.get(id);};
  // Keep aggregate totals for a whole map, but partition people whenever
  // several of their location's ancestors are visible at the same time.
  let rosterCache;
  function roster(){
    if(rosterCache?.people!==data.people||rosterCache?.nodes!==data.nodes)
      rosterCache={people:data.people,nodes:data.nodes,value:mapRoster(data.nodes,data.people)};
    return rosterCache.value;
  }
  const peopleIn=id=>roster().within(id);
  const peopleAt=n=>roster().at(n.id);
  function peopleForMap(box){
    const pins=[...box.querySelectorAll('svg [data-town-pin],svg [data-play-town],svg [data-play-region]')]
      .map(el=>el.dataset.townPin||el.dataset.playTown||el.dataset.playRegion);
    return mapRoster(data.nodes,data.people,pins);
  }
  async function doorPreview(button){
    const to=node(button.dataset.door);if(!to||studio||doorsEditing)return '';
    const street=button.dataset.town==='1'||(!to.location_id&&!to.origin_id&&kids(to.id).length);
    const dest=street?kids(to.id).find(n=>n.passage&&/^(utca|street)$/i.test((n.short_name||n.name).trim())):doorArrival(current?.node,to,node);
    if(dest){
      // Same time-of-day selection as the arriving scene. A missing photo
      // leaves the ordinary destination and ETA hint intact.
      const place=await api('/api/play/place/'+encodeURIComponent(dest.id)+'?preview=1').catch(()=>null);
      const url=placeBackdrop(place)||pic(dest.image_id,640);
      if(url)return url;
    }
    if(!street)return '';
    if(to.street_stop)return routePhoto(to);
    const map=await townLayout(to.id);
    return (data.clock.slot_index===3&&map.night_image)||map.image||'';
  }
  const travelHints=installTravelHints({selector:'[data-door]:not(.walk-tile)',preview:doorPreview,active:()=>!!root&&document.body.classList.contains('play-mode')&&!doorsEditing,describe:target=>{
    // Only where it leads and how long it takes; no list of who is there (owner, 2026-11-20,
    // "Felesleges részletezés": the long list covered half the scene).
    return target.getAttribute('title')||target.querySelector('title')?.textContent||target.getAttribute('aria-label')||'';
  }});
  // Street stops use the town ID. Don't duplicate them as passage pins.
  // Cars are vehicles, not rooms (owner, 2026-11-14): no pin, door or search hit; a friend's car
  // is offered in the travel window instead.
  const onMap=n=>n.placed!==false&&!n.passage&&n.place_kind!=='vehicle';
  // An icon and colour tone for places without a photo, guessed only from the name.
  const ICONS=[[/kocsma|disco|bár|pub/i,'🍺','warm'],[/fürdő|mosdó|wc|zuhany|szauna|wellness/i,'🚿','cool'],[/háló|szoba|nappali|konyha|erkély/i,'🛏','warm'],[/ház|lakás|albérlet|otthon/i,'🏠','warm'],[/udvar|kert|park|erdő|tó|strand|határ|mező/i,'🌳','green'],[/kórház|orvos|ügyelet|referáló|zárt/i,'🏥','cool'],[/autó|furgon|vonat|metro|benzinkút|pihenő|parkoló/i,'🚗','grey'],[/bolt|pláza|ikea|market|kávé/i,'🛍','warm'],[/edző|terem|öltöző|stadion/i,'🏋','grey'],[/építkezés|szerelő|műhely|szálló/i,'🛠','grey'],[/rendőr|fogda|cella/i,'🚓','cool'],[/utca|street|telep/i,'🏘','grey']];
  const placeIcon=name=>{for(const [re,icon,tone] of ICONS)if(re.test(name))return {icon,tone};return {icon:'⌖',tone:'grey'};};  // Places show their short name ("Nagyszoba"); the full path is the tooltip.
  const label=n=>n?.short_name||n?.name||'';
  // Collections (Közlekedési eszközök, Átjárók) are not places on the map (2026-11-14).
  const towns=()=>data.nodes.filter(n=>!n.parent_id).filter(onMap).flatMap(r=>r.kind==='world'?kids(r.id):[r]).filter(n=>onMap(n)&&n.kind!=='collection');
  const townOf=id=>towns().find(tw=>under(tw.id).includes(id));

  // reuse: switching between the menu screens keeps the loaded world (no refetch, no flicker);
  // anything that moves time or Palor loads it again. Settings are read once, then kept current.
  let settingsLoaded=false,aiWarned=false;
  // "While you were away" (break cap, 2026-11-23): shown once per break, also across reloads.
function noteAway(clock){const a=clock?.away;if(!a||a.minutes<1)return;let seen=null;try{seen=localStorage.getItem('lu-play-away');}catch{}if(seen===a.at)return;try{localStorage.setItem('lu-play-away',a.at);}catch{}
  const h=Math.floor(a.minutes/60),m=a.minutes%60,span=h>=24?`${Math.floor(h/24)} nap ${h%24} óra`:h?`${h} óra${m?` ${m} perc`:''}`:`${m} perc`;
  toast(t(a.held_minutes>0?'play.awayHeld':'play.away',{span,weekday:clock.weekday,slot:clock.slot}));}
async function render(host,{reuse=false}={}){
    cancelUndoWindows();
    root=host;
    if(!reuse||!data){const route=!synced&&!studio&&rememberedScene?'/api/play?conversation_id='+encodeURIComponent(rememberedScene):'/api/play';const [d,s]=await Promise.all([api(route),settingsLoaded?Promise.resolve(settings):api('/api/play/settings').catch(()=>settings)]);data=d;settings=s;settingsLoaded=true;buildIndex();noteAway(d.clock);}
    // On opening, the screen shows where Palor really is: inside a place → that place; on a
    // town's street → that town (or the map, if it was the map). A remembered view of another
    // town is not where he is.
    if(studio){synced=true;const target=studioView();mode=target.mode||'map';townId=target.townId||null;if(target.placeId){current=await api('/api/play/place/'+encodeURIComponent(target.placeId));mode='place';}townEditing=mode==='town';placeTools=doorsEditing=mode==='place';}
    if(!synced){synced=true;mode=spatialView.mode;townId=spatialView.townId;current=null;const n=node(data.node_id),tw=n?.region?n:n?townOf(n.id):null;
      if(!n){mode='map';townId=null;}
      if(n&&['map','town'].includes(mode)){
        const resumePlace=n.street_stop?spatialView.street===n.id:n.location_id&&n.id!==tw?.id;
        if(resumePlace){try{current=await api('/api/play/place/'+encodeURIComponent(n.id));mode='place';}catch{mode=tw&&spatialView.mode==='town'?'town':'map';townId=tw?.id||null;}}
        else if(tw){if(mode==='town')townId=tw.id;}
        else{mode='map';townId=null;}
      }
      // Keep Play aware of service availability even outside the status page.
      api('/api/system/status').then(s=>{if(s?.tailscale&&s.tailscale!=='Running')showNotice('tailscale',t('play.tailscaleDown'));}).catch(()=>{});
      const open=data.open_conversation;
      const resumeStreet=open&&n&&(n.street_stop||tw?.id===n.id)&&(!rememberedScene||rememberedScene===open.id);
      if(resumeStreet&&!current&&!talkCharacter){
        try{current=await api('/api/play/place/'+encodeURIComponent(n.id));}catch{}
      }
      if(open&&(mode==='place'||resumeStreet)&&current&&!talkCharacter){
        try{
          const saved=await api('/api/play/conversations/'+open.id);
          if(saved?.status==='open'&&(!saved.channel||saved.channel==='in_person')){
            if(saved.mode==='group'&&saved.participants?.length>=2){
              groupTalk=true;groupUnavailable=open.available===false;
              talk=saved;talkCharacter=groupSpeaker(saved.participants);talkChannel='in_person';
              showHistory=groupUnavailable;
              if(resumeStreet){townId=n.id;mode='place';}
            }else if(saved.mode!=='group'){
              const person=(current.people||[]).find(p=>p.id===open.character_id);
              if(person){talk=saved;talkCharacter=person;talkChannel='in_person';}
              if(person&&resumeStreet){
                townId=n.id;mode='place';
              }
            }
          }
        }catch{}
      }
    }
    if(!studio)document.body.classList.add('play-mode');
    const here=node(data.node_id),slot=data.clock.slot_index;let favourites=[];try{favourites=readFavouritePlaces(localStorage);}catch{}const fast=quickPlaces(data.nodes,{recent:data.recent||[],favourites,current:data.node_id});
    // Palor's car stays where he parked it; driving moves it, walking leaves it there.
    const car=(data.items||[]).find(i=>i.kind==='vehicle');
    const crumbs=[`<button class="play-crumb" data-play-mode="map" ${topHelp('play.top.map')}>${t('play.map')}</button>`];
    const town=mode==='town'?node(townId):mode==='place'&&current?townOf(current.node.id):null;
    if(town)crumbs.push(`<button class="play-crumb" data-play-town="${esc(town.id)}" ${topHelp('play.top.town',{place:label(town)})}>${esc(label(town))}</button>`);
    // Places between the town and here stay visible (2026-11-24): "M7-es autópálya › Mosdó" read as
    // the M7 rest stop's toilet; "M7-es autópálya › Pákozdi pihenőhely › Mosdó" does not.
    if(mode==='place'&&current&&current.node.id!==town?.id){const mid=[];for(let p=node(current.node.parent_id);p&&p.id!==town?.id&&p.kind!=='world'&&p.kind!=='collection';p=node(p.parent_id))mid.unshift(p);
      for(const p of mid)crumbs.push(`<span class="play-crumb-mid">${esc(label(p))}</span>`);
      crumbs.push(`<span class="play-crumb-now">${esc(label(current.node))}</span>`);}
    // The selected town can be a remote preview. Build the desktop trail
    // from Palor's actual position so it stays truthful while browsing.
    const homeTown=here&&townOf(here.id),parents=[];
    if(here&&here.id!==homeTown?.id){
      for(let p=node(here.parent_id);p&&p.id!==homeTown?.id&&p.kind!=='world'&&p.kind!=='collection';p=node(p.parent_id))parents.unshift(p);
      if(homeTown)parents.unshift(homeTown);
    }
    const hereName=here?.street_stop?streetTitle(here):here?label(here):'';
    const position=here?[...parents.map(label),hereName].join(' › '):'';
    const markup=`<div class="play play-slot-${slot}">
      <div class="play-top">
        <div class="play-clock" title="${esc(data.clock.day)}">${clockMarkup(data.clock)}</div>
        <nav class="play-crumbs">${crumbs.join('<span class="play-sep">›</span>')}</nav>
        <div class="play-top-actions">
          ${aiMeter()}
          ${here?`<span class="play-position-path">${icon('pin')}<span>Palor helye</span>${parents.map(p=>(p===homeTown?`<button class="play-crumb" data-play-town="${esc(p.id)}" ${topHelp('play.top.town',{place:label(p)})}>${esc(label(p))}</button>`:`<span class="play-crumb-mid">${esc(label(p))}</span>`)+'<span class="play-sep">›</span>').join('')}</span><button data-play-place="${esc(here.id)}" class="play-here-chip" ${topHelp('play.top.here',{place:position})}>${icon('pin')} <span class="play-here-name"><span class="play-sr">${esc(t('play.youAreHere',{place:''}).trim())} </span>${esc(hereName)}</span></button>`:''}
          ${car?(car.here?`<span class="play-seg" role="group" aria-label="${esc(t('play.howTravel'))}"><button id="play-car-on" class="${drive?'primary':'subtle'}" aria-pressed="${drive}" ${topHelp('play.top.carOn')}>${icon('car')} <span class="play-lbl">${t('play.byCar')}</span></button><button id="play-car-off" class="${drive?'subtle':'primary'}" aria-pressed="${!drive}" ${topHelp('play.top.carOff')}>${icon('walk')} <span class="play-lbl">${t('play.onFoot')}</span></button></span>`
            :`<button id="play-car" class="subtle" ${topHelp('play.top.carAt',{vehicle:car.name,place:car.place||'?'})}>${icon('car')}<span class="play-sr"> ${esc(t('play.carAt',{vehicle:car.name,place:car.place||'?'}))}</span></button>`):''}
          <details class="play-menu play-wait-menu"><summary class="subtle" ${topHelp('play.top.waitMenu')}>${icon('clock')} <span class="play-lbl">${t('play.wait')}</span></summary><div class="play-menu-list">
            ${[5,15,60].map(m=>`<button class="subtle" data-play-wait="minutes" data-minutes="${m}" ${topHelp('play.top.waitMinutes',{minutes:m})}>${t('play.waitMinutes',{minutes:m})}</button>`).join('')}
            <button class="subtle" data-play-wait="next_slot" ${topHelp('play.top.waitSlot')}>${t('play.waitNextSlot')}</button>
            <button data-play-wait="morning" class="subtle" ${topHelp('play.sleepTitle')}>${icon('bed')} ${t('play.sleepUntilMorning')}</button></div></details>
          <details class="play-menu"><summary class="subtle" ${topHelp('play.top.menu',{unread:data.unread_messages?t('play.top.unread',{count:data.unread_messages}):t('play.top.noUnread')})}>${icon('menu')} <span class="play-lbl">${t('play.menu')}</span>${unreadBadge(data.unread_messages)}</summary><div class="play-menu-list">
            <button data-play-mode="journal" class="${mode==='journal'?'primary':'subtle'}" ${topHelp('play.top.journal')}>${icon('book')} ${t('play.journal')}</button>
            <button data-play-mode="relationships" class="${mode==='relationships'?'primary':'subtle'}" ${topHelp('play.top.relationships')}>${icon('heart')} ${t('play.relationships')}</button>
            <button data-play-mode="messages" class="${mode==='messages'?'primary':'subtle'}" ${topHelp('play.top.messages',{unread:data.unread_messages?t('play.top.unread',{count:data.unread_messages}):t('play.top.noUnread')})}>${icon('mail')} ${t('play.messagesTitle')}${unreadBadge(data.unread_messages)}</button>
            <button data-play-mode="settings" class="${mode==='settings'?'primary':'subtle'}" ${topHelp('play.top.settings')}>${icon('gear')} ${t('play.settings')}</button>
            <button id="play-tour-open" class="subtle" ${topHelp('play.top.tour')}>${icon('help')} ${t('play.tourOpen')}</button>
            <button id="play-debug-open" class="subtle" ${topHelp('play.top.debug')}>${icon('gear')} ${t('pdbg.open')}</button>
            <button id="play-full" class="subtle" ${topHelp('play.top.fullscreen')}>${icon('expand')} ${t('play.fullscreen')}</button>
            <button id="play-exit" class="subtle" ${topHelp('play.top.exit')}>${icon('close')} ${t('play.exit')}</button></div></details>
        </div>
      </div>
      <div id="play-body"></div><div id="play-talk"></div></div>`;
    // The quick-place strip (search, favourite, recent places) is gone from every screen (owner,
    // 2026-11-20, task "Felső sáv"): it only took room from the picture. The command palette
    // still opens from the keyboard.
    const existing=host.querySelector?.('.play');
    if(existing&&mode==='place'&&current&&existing.querySelector('.vn')){
      const shell=document.createElement('div');shell.innerHTML=markup;
      existing.className='play play-slot-'+slot;
      existing.querySelector('.play-top').replaceWith(shell.querySelector('.play-top'));existing.querySelector('.play-fast-places')?.remove();
    }else host.innerHTML=markup;
    for(const b of $$('.play-top [data-play-mode]'))b.onclick=wrap(async()=>{if(b.dataset.playMode==='map')return goMap();mode=b.dataset.playMode;await render(root,{reuse:true});});
    $('#play-tour-open').onclick=()=>openTour(0);
    $('#play-debug-open').onclick=()=>debugPanel.toggle(true);
    window.__luTrail?.note('view','Játék: '+mode);
    placeNotices();
    // Game clock: waiting and sleeping move time on; the world catches up while Palor waits.
    let waitPending=false;
    for(const b of $$('.play-top [data-play-wait]'))b.onclick=wrap(async()=>{
      const until=b.dataset.playWait;if(waitPending)return;waitPending=true;b.disabled=true;try{
      // Sleeping away from a home or lodging asks first (2026-11-13).
      if(until==='morning'&&!sleepable(data.node_id)&&!await confirmBox(t('play.sleepAway',{place:label(node(data.node_id))})))return;
      if(until==='morning'&&!await undoWindow(t('modal.sleep'),{key:'sleep'}))return;
      // The server first saves any open talk (an AI summary may take a few seconds).
      document.body.classList.add('play-loading');
      let r;try{r=await api('/api/play/wait',{until,...(b.dataset.minutes?{minutes:Number(b.dataset.minutes)}:{})});}finally{document.body.classList.remove('play-loading');}
      // Those talks are closed now: the screen leaves them without ending them a second time.
      if(talk||talkCharacter){talkCharacter=null;talk=null;groupTalk=false;showHistory=false;autoSceneId=null;}
      toast(t(until==='morning'?'play.slept':'play.waited',{weekday:r.clock.weekday,slot:r.clock.slot,time:r.clock.time||''}));
      // Time moved on: people moved too, so the place is read again (it was redrawn stale before).
      // Same place, same arrival: the arrival box keeps its folded/open state (2026-11-14).
      if(mode==='place'&&current?.node?.id){const was=current;current=await api('/api/play/place/'+encodeURIComponent(current.node.id));if(arrival.of===was)arrival.of=current;}
      await render(root);
      }finally{waitPending=false;b.disabled=false;}});
    for(const b of $$('.play-top [data-play-town]'))b.onclick=wrap(()=>browseMap(b.dataset.playTown));
    for(const b of $$('.play-top [data-play-place]'))b.onclick=wrap(()=>openPlace(b.dataset.playPlace));
    if($('#play-car'))$('#play-car').onclick=wrap(async()=>{if(car.node_id)await openPlace(car.node_id);});
    const carPressed=()=>{
      $('#play-car-on')?.setAttribute('aria-pressed',String(drive));$('#play-car-off')?.setAttribute('aria-pressed',String(!drive));
      if(laptop()){
        if(neighborhood.visible)void neighborhood.open();
        const layer=$('#vn-doors');if(layer){delete layer.dataset.sig;paintDoors();}
      }
    };
    if($('#play-car-on'))$('#play-car-on').onclick=()=>{drive=true;setClass('#play-car-on','primary');setClass('#play-car-off','subtle');carPressed();};
    if($('#play-car-off'))$('#play-car-off').onclick=()=>{drive=false;setClass('#play-car-on','subtle');setClass('#play-car-off','primary');carPressed();};
    // Remember the screen across reloads (per browser; harmless if storage is blocked).
    rememberSpatialView();
    $('#play-full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{});};
    $('#play-exit').onclick=wrap(async()=>{sound?.scene(null);if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{});document.body.classList.remove('play-mode');await exit();});
    // Leaving the town view ends pin arranging (2026-11-14).
    if(mode!=='town')townEditing=false;
    if(mode!=='place'||!current)sound?.scene(null);
    if(mode==='place'&&current)await showPlace(current);
    else if(mode==='town'&&townId)await renderTown();
    else if(mode==='messages')await renderMessages();
    else if(mode==='journal')await renderJournal('palor');
    else if(mode==='relationships')await renderRelationships();
    else if(mode==='settings')await renderSettings();
    else renderMap();
    renderTalk();
    bindKeys();
    neighborhood?.mount(host.querySelector('.play'));
    // First visit: a short guided tour (once per browser; reopen it from the menu).
    let seen=true;try{seen=localStorage.getItem('lu-play-tour-v1')==='done';}catch{}
    if(!studio&&!seen&&!document.querySelector('.play-tour'))openTour(0);
  }
  // Today's AI spending against the daily cap; a warning notice once it passes 90 %.
  function aiMeter(){
    const a=data?.ai;if(!a||!(a.cap>0))return '';const pct=Math.min(100,Math.round(a.spent/a.cap*100));
    if(pct>=90&&!aiWarned){aiWarned=true;setTimeout(()=>showNotice('ai',t('play.aiAlmostOut',{pct})),0);}
    const help=topHelp('play.top.aiCache',{spent:a.spent.toFixed(2),cap:a.cap.toFixed(2),pct,cached:a.cached_percent===null||a.cached_percent===undefined?t('play.cacheUnknown'):a.cached_percent+'%'});
    return `<span class="play-ai${pct>=80?' play-ai-warn':''}" ${help}><small>${t('play.top.aiLabel')}</small><meter min="0" max="100" low="80" high="90" optimum="0" value="${pct}" ${help} aria-valuetext="${esc(t('play.top.ai',{spent:a.spent.toFixed(2),cap:a.cap.toFixed(2),pct}))}">${pct}%</meter></span>`;
  }
  // Guided tour: five short steps about the screens and controls.
  function openTour(step){
    document.querySelector('.play-tour')?.remove();
    const steps=[1,2,3,4,5],done=()=>{try{localStorage.setItem('lu-play-tour-v1','done');}catch{}box.remove();};
    const box=document.createElement('div');box.className='play-tour ps-overlay';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
    const draw=()=>{box.setAttribute('aria-label',t('play.tour.'+steps[step]+'.title'));box.innerHTML=`<div class="ps-card play-tour-card"><header class="ps-head">${icon('help')}<b>${esc(t('play.tour.'+steps[step]+'.title'))}</b><small>${step+1}/${steps.length}</small></header>
      <div class="ps-body"><p class="ps-text">${esc(t('play.tour.'+steps[step]+'.text'))}</p></div>
      <div class="ps-end"><button type="button" class="subtle" data-tour="skip">${t('play.tourSkip')}</button><span class="play-top-actions">${step?`<button type="button" class="subtle" data-tour="back">${t('play.tourBack')}</button>`:''}<button type="button" class="primary" data-tour="next">${step<steps.length-1?t('play.continue'):t('play.tourDone')}</button></span></div></div>`;
      box.querySelector('[data-tour="next"]').focus();
      for(const b of box.querySelectorAll('[data-tour]'))b.onclick=()=>{const a=b.dataset.tour;if(a==='skip'||a==='next'&&step===steps.length-1)return done();step+=a==='next'?1:-1;draw();};};
    document.body.appendChild(box);draw();focusOverlay(box,done);
    box.addEventListener('keydown',e=>{if(e.key==='Escape')done();});
  }

  // Search any place by name or path (accents ignored).
  const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  function bindSearch(){
    const input=$('#play-search');if(!input)return;
    input.oninput=()=>{const q=fold(input.value.trim());const box=$('#play-search-results');
      if(q.length<2){box.innerHTML='';return;}
      // Short name, full name, path, the characters linked to the place and who is there now.
      const text=n=>fold([n.short_name,n.name,n.path,...(n.linked||[]),...peopleAt(n).map(p=>p.name)].join(' '));
      const hits=index.stops.filter(n=>onMap(n)&&n.kind!=='collection'&&n.kind!=='world'&&text(n).includes(q))
        .sort((a,b)=>Number(!fold(label(a)).includes(q))-Number(!fold(label(b)).includes(q))).slice(0,12);
      box.innerHTML=hits.map(n=>`<button data-search-hit="${esc(n.id)}" title="${esc(n.path||n.name)}">${n.id===data.node_id?'Megnyitom':'Odamegyek'} · ${esc(label(n))}<small> · ${esc((n.path||'').split(' › ').slice(0,-1).join(' › '))}</small></button>`).join('')||`<small class="muted">${t('play.noHits')}</small>`;
      for(const b of $$('[data-search-hit]'))b.onclick=wrap(()=>openPlace(b.dataset.searchHit));};
  }
  // Remember spatial display preferences only. Menu screens are transient, including
  // when reopening this same UI instance (not just when reloading the browser).
  function rememberSpatialView(){
    if(studio)return;
    if(!['map','town','place'].includes(mode))return;
    const street=mode==='place'&&node(current?.node?.id)?.street_stop?current.node.id:null;
    spatialView={mode:mode==='place'?'map':mode,townId,...(street?{street}:{})};
    try{localStorage.setItem('lu-play-view',JSON.stringify(spatialView));}catch{}
  }
  try{const saved=JSON.parse(localStorage.getItem('lu-play-view')||'null');if(saved&&['map','town'].includes(saved.mode)){spatialView={mode:saved.mode,townId:typeof saved.townId==='string'?saved.townId:null,street:typeof saved.street==='string'?saved.street:null};mode=spatialView.mode;townId=spatialView.townId;}}catch{}

  // Keyboard: M map, N journal, K relationships, T phone, ? help, Esc closes history/talk.
  let keysBound=false;
  function bindKeys(){
    if(studio)return;if(keysBound)return;keysBound=true;
    const unlockSound=e=>{
      if(e.isTrusted&&sound.level&&document.body.classList.contains('play-mode')&&root?.contains(e.target))void sound.unlock();
    };
    for(const event of ['keydown','click'])document.addEventListener(event,unlockSound,{capture:true,passive:true});
    setInterval(refreshLocalPresence,30_000);
    document.addEventListener('visibilitychange',refreshLocalPresence);
    window.addEventListener('lu-picture-placed',event=>{
      const saved=event.detail;
      if(synced&&saved?.request?.conversation_id===talk?.id&&talk?.status==='open')
        displaySnapshot(saved).catch(problem=>toast(problem.message,true));
    });
    // New messages while playing: a quiet toast, checked once a minute.
    setInterval(async()=>{if(document.hidden||!document.body.classList.contains('play-mode')||!data)return;try{const r=await api('/api/play/unread');
      // A new message: a toast once, and the menu button's badge shows the count and pulses.
      if(r.unread_messages>data.unread_messages){toast(t('play.newMessage',{count:r.unread_messages}));const s=document.querySelector('.play-menu:not(.play-wait-menu)>summary');
        if(s){s.classList.remove('play-pulse');void s.offsetWidth;s.classList.add('play-pulse');}}
      paintUnread(r.unread_messages);
      data.unread_messages=r.unread_messages;}catch{}},60_000);
    let resizeFrame;
    window.addEventListener('resize',()=>{
      if(photoMode)placeBubbles();
      fitStage();if(mode==='place')paintDoors();placeNotices();fitMaps();
      // The desktop header can settle a frame later. Refit the photograph
      // and its fixed figures together against the final stage dimensions.
      cancelAnimationFrame(resizeFrame);
      resizeFrame=requestAnimationFrame(()=>{
        if(mode!=='place'||!current?.people?.length)return;
        fitStage();paintDoors();
      });
    });
    if(neighborhood){
      matchMedia('(min-width:900px)').addEventListener('change',()=>{if(synced)neighborhood.mount(root?.querySelector('.play'));});
      document.addEventListener('keydown',e=>{
        if(e.key!=='Escape'||e.isComposing||e.defaultPrevented||!neighborhood.visible||!document.body.classList.contains('play-mode'))return;
        if(document.querySelector('dialog[open],.ps-overlay,.play-album,.play-tour,.play-group-picker,.play-person-card,.vn-zoom,.travel-options-dialog,.play-trip-choice'))return;
        e.preventDefault();e.stopImmediatePropagation();neighborhood.close({focus:true});
      },true);
    }
    document.addEventListener('fullscreenchange',()=>setTimeout(fitMaps,60));
    // The top-bar menu closes when anything outside it is clicked.
    document.addEventListener('click',e=>{for(const menu of document.querySelectorAll('.play-menu[open]:not([data-keep-open])'))if(!menu.contains(e.target))menu.open=false;},{capture:true});
    document.addEventListener('keydown',e=>{
      if(document.body.classList.contains('play-mode')&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!document.querySelector('dialog[open]'))void commands();return;}
      if(!document.body.classList.contains('play-mode')||e.ctrlKey||e.metaKey)return;
      // A story or road pop-up owns the keyboard while it is open.
      if(e.defaultPrevented||e.isComposing||document.querySelector('dialog[open],.ps-overlay,.play-album,.play-tour,.play-group-picker,.play-person-card,.vn-zoom,.travel-options-dialog,.play-trip-choice'))return;
      const writing=document.activeElement?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||'');
      if(!e.repeat&&!e.shiftKey&&/^[1-5]$/.test(e.key)&&(!writing||e.altKey)){
        const panel=mode==='messages'?$('[data-reply-panel="phone"]'):$('[data-reply-panel="talk"],[data-reply-preview]');
        const option=e.key==='5'?panel?.querySelector('[data-reply-approaches]'):e.key==='4'?panel?.querySelector('[data-reply-more]'):panel?.querySelectorAll('[data-quick],[data-phone-choice],[data-preview-choice]')[Number(e.key)-1];
        if(option&&!panel.hidden&&!showHistory){e.preventDefault();option.click();return;}
      }
      if(e.altKey)return;
      if(e.key==='Escape'){if(showHistory){showHistory=false;renderTalk();}else if(talkCharacter&&!talkMinimized){talkMinimized=true;hidePhoto();photoSmall=false;renderTalk();refreshStage();}return;}
      if(writing)return;
      if(e.key==='?'){const old=$('.play-help');if(old)return old.remove();const h=document.createElement('div');h.className='play-help';h.innerHTML=`<h3>${t('play.helpTitle')}</h3><p>${t('play.helpKeys')}</p>`;h.onclick=()=>h.remove();document.body.appendChild(h);return;}
      // Number keys (2026-11-13): in a place 1–9 take the exits and G starts the group talk;
      if(mode==='place'&&!talkCharacter){
        if(/^[1-9]$/.test(e.key)){const ex=$$('#vn-doors [data-door]')[Number(e.key)-1];if(ex){e.preventDefault();ex.click();return;}}
        if(e.key.toLowerCase()==='g'&&$('#vn-group-start')){e.preventDefault();$('#vn-group-start')?.click();return;}
      }
      const go={m:'map',n:'journal',k:'relationships',t:'messages'}[e.key.toLowerCase()];
      if(go==='map')goMap().catch(err=>toast(err.message,true));
      // Same as the menu buttons: switching screens keeps the loaded world (2026-11-14).
      else if(go){mode=go;render(root,{reuse:true}).catch(err=>toast(err.message,true));}
    });
  }

  // ---- journal: the story so far and decisions --------------------------------
  let journalFilter='',journalView='palor',journalVersion=0;
  // The picture the media director chose for an event: intimate ones start blurred and open
  // on click; videos play muted in a loop. Small controls: another picture / fits / does not fit.
  function journalMedia(e){
    const m=e.media,src=img(m.media_id),cls=`jr-media jr-fit-${m.fit}${m.blur?' jr-blurred':''}`;
    const body=m.kind==='video'?`<video src="${src}" muted loop playsinline preload="metadata"${m.blur?'':' autoplay'}></video>`:`<img src="${src}" alt="${esc(e.title)}" loading="lazy">`;
    return `<figure class="${cls}" data-media="${esc(m.media_id)}" title="${esc(m.reasons.join(' · '))}">${body}${m.blur?`<button class="jr-reveal" data-reveal>${t('play.mediaReveal')}</button>`:''}<figcaption class="jr-media-tools"><button class="subtle" data-media-next title="${esc(t('play.mediaNext'))}">↻</button><button class="subtle" data-media-verdict="1" title="${esc(t('play.mediaFits'))}">👍</button><button class="subtle" data-media-verdict="-1" title="${esc(t('play.mediaNotFits'))}">👎</button></figcaption></figure>`;
  }
  function bindJournalMedia(query){
    for(const f of $$('.jr-media')){
      const card=f.closest('[data-event]'),eventId=card.dataset.event;
      f.querySelector('[data-reveal]')?.addEventListener('click',ev=>{ev.stopPropagation();f.classList.remove('jr-blurred');ev.currentTarget.remove();f.querySelector('video')?.play().catch(()=>{});});
      const replace=wrap(async body=>{const {media}=await api('/api/play/journal/'+encodeURIComponent(eventId)+'/media'+query,body);
        if(!card.isConnected)return;
        if(body.verdict===1){toast(t('play.mediaThanks'));return;}
        if(!media){f.remove();card.classList.remove('jr-has-media');toast(t('play.mediaNone'));return;}
        const e={id:eventId,title:card.querySelector('b')?.textContent||'',media};f.outerHTML=journalMedia(e);card.classList.add('jr-has-media');bindJournalMedia(query);});
      f.querySelector('[data-media-next]').onclick=()=>replace({});
      for(const b of f.querySelectorAll('[data-media-verdict]'))b.onclick=()=>replace({verdict:Number(b.dataset.mediaVerdict)});
      // Click on a revealed picture opens it full size.
      f.querySelector('img,video').onclick=()=>{if(!f.classList.contains('jr-blurred'))window.open(img(f.dataset.media),'_blank','noopener');};
    }
  }
  // Journal (2026-11-13): days fold (the newest three open), ten days at a time, the pop-up
  // stories Palor lived through are listed on their day; proposed events are the creator's job
  // and are only pointed to (Élő világ page).
  let journalDays=10,journalThread='';
  async function renderJournal(view=journalView){
    if(view!==journalView){
      journalView=view;journalFilter='';journalThread='';journalDays=10;
      $('#play-body').textContent='';
    }
    const version=++journalVersion,query=view==='creator'?'?view=creator':'';
    const [{events,threads=[],weekend},{runs}]=await Promise.all([api('/api/play/journal'+query),api('/api/play/story-runs').catch(()=>({runs:[]}))]);
    if(version!==journalVersion||mode!=='journal'||!$('#play-body'))return;
    const people=[...new Set(events.flatMap(e=>e.characters))].sort((a,b)=>a.localeCompare(b,'hu'));
    // Story threads (T4): only what Palor was there for; one can narrow the journal to a thread.
    const threadOf=new Map(threads.flatMap(x=>x.steps.filter(s=>s.event_id).map(s=>[s.event_id,x])));
    const threadName=x=>x.title||t('play.threadPrivate',{people:x.people.join(', ')});
    if(journalThread&&!threads.some(x=>x.id===journalThread))journalThread='';
    const shown=(journalFilter?events.filter(e=>e.characters.includes(journalFilter)):events).filter(e=>!journalThread||threadOf.get(e.id)?.id===journalThread);
    const threadsHtml=threads.length?`<section class="jr-threads"><h2>${t('play.storyThreads')}</h2>${threads.map(x=>`<div class="jr-thread${x.id===journalThread?' active':''}"><div class="jr-head"><b>🧵 ${esc(threadName(x))}</b><small>${esc(x.people.join(', '))} · ${esc(t('play.threadSteps',{count:x.steps.length}))}${x.ending?' · '+esc(t('play.threadEnd',{ending:x.ending})):''}</small></div>
      <ol class="jr-thread-steps">${x.steps.map(s=>`<li><small>${esc(s.world_day)}</small> ${esc(s.label)}${s.ending?` → <b>${esc(s.ending)}</b>`:''}</li>`).join('')}</ol>
      <button class="subtle" data-jr-thread="${esc(x.id===journalThread?'':x.id)}">${x.id===journalThread?t('play.threadAll'):t('play.threadOnly')}</button></div>`).join('')}</section>`:'';
    const proposedCount=shown.filter(e=>e.status==='proposed').length,story=shown.filter(e=>e.status!=='proposed');
    const byDay=new Map();for(const e of story){if(!byDay.has(e.world_day))byDay.set(e.world_day,[]);byDay.get(e.world_day).push(e);}
    const runsByDay=new Map();if(!journalFilter&&!journalThread)for(const r of runs){const d=r.world_day||String(r.finished_at).slice(0,10);if(!runsByDay.has(d))runsByDay.set(d,[]);runsByDay.get(d).push(r);if(!byDay.has(d))byDay.set(d,[]);}
    const days=[...byDay].sort((a,b)=>b[0].localeCompare(a[0])),visible=days.slice(0,journalDays);
    const ev=e=>`<article class="jr-event jr-${e.kind}${e.with_palor?' jr-palor':''}${e.media?' jr-has-media':''}" data-event="${esc(e.id)}">${e.media?journalMedia(e):''}<div class="jr-text">${threadOf.get(e.id)?`<span class="jr-thread-tag">🧵 ${esc(threadName(threadOf.get(e.id)))}</span>`:''}<div class="jr-head"><b>${esc(e.title)}</b><small>${esc([e.source_label,e.slot,e.characters.join(', ')].filter(Boolean).join(' · '))}</small></div><p>${esc(e.summary)}</p></div></article>`;
    $('#play-body').innerHTML=`<div class="jr">
      <section class="jr-main">
        <div class="jr-head">
          ${['palor','creator'].map(scope=>`<button class="${scope===view?'primary':'subtle'}" data-jr-view="${scope}" aria-pressed="${scope===view}">${t('play.journal.'+scope)}</button>`).join('')}
          <button class="subtle" id="jr-export">⬇ ${t('we.export')}</button>
        </div>
        <p class="muted">${t(view==='creator'?'play.journal.creatorHint':'play.journal.palorHint')}</p>
        ${proposedCount?`<p class="jr-proposed-note">📝 ${t('play.proposedElsewhere',{count:proposedCount})}</p>`:''}
        ${weekendJournal(weekend,esc)}
        ${threadsHtml}
        <h2>${t('play.storySoFar')}</h2><label class="jr-filter">${t('play.filterBy')} <select id="jr-filter"><option value="">${t('play.everyone')}</option>${people.map(n=>`<option${n===journalFilter?' selected':''}>${esc(n)}</option>`).join('')}</select></label>
        ${visible.length?visible.map(([day,list],i)=>`<details class="jr-day-box"${i<3?' open':''}><summary class="jr-day">${esc(day)} <small class="jr-recap">${t('play.dayRecap',{events:list.length,palor:list.filter(e=>e.with_palor).length,serious:list.filter(e=>e.kind==='serious').length})}</small></summary>
          ${list.map(ev).join('')}${(runsByDay.get(day)||[]).map(r=>`<p class="jr-story">🛣 ${esc(t('play.storyRunLine',{title:r.title,end:t(r.ending_kind==='skipped'?'play.storySkipped':'play.storyEnd.'+r.ending_kind)}))}</p>`).join('')}</details>`).join('')
          +(days.length>visible.length?`<button class="subtle" id="jr-more">${t('play.olderDays',{count:days.length-visible.length})}</button>`:''):`<p class="muted">${t('we.nothing')}</p>`}
      </section>
      </div>`;
    for(const b of $$('[data-jr-view]'))b.onclick=wrap(async()=>{if(b.dataset.jrView!==view)await renderJournal(b.dataset.jrView);});
    $('#jr-export').onclick=wrap(async()=>{
      const r=await api('/api/play/export'+query);
      const a=document.createElement('a');a.href='data:text/markdown;charset=utf-8,'+encodeURIComponent(r.markdown);a.download=r.filename;a.click();
    });
    $('#jr-filter').onchange=wrap(async e=>{journalFilter=e.target.value;journalDays=10;await renderJournal();});
    if($('#jr-more'))$('#jr-more').onclick=wrap(async()=>{journalDays+=10;await renderJournal();});
    for(const b of $$('[data-jr-thread]'))b.onclick=wrap(async()=>{journalThread=b.dataset.jrThread;journalDays=10;await renderJournal();});
    bindJournalMedia(query);
  }

  // One relationship in depth: history both ways, talks, his memories of Palor, friends,
  // appointments; Palor's own feeling can be set; Palor can invite him somewhere.
  async function renderRelDetail(cid,person,labels,{refresh=false}={}){
    const box=$('#rel-detail-'+cid);if(box.innerHTML&&!refresh){box.innerHTML='';return;}
    const d=await api('/api/play/relationship/'+cid);
    // Invitation place in two steps: first the town, then its places (2026-11-13).
    const places=data.nodes.filter(n=>n.location_id&&n.placed!==false);
    const inviteTowns=towns().filter(tw=>places.some(n=>under(tw.id).includes(n.id)));
    const destinations=new Map(d.appointments.filter(a=>a.status==='accepted'&&a.upcoming)
      .map(a=>[a.id,places.find(n=>n.location_id===a.location_id)?.id]).filter(([,id])=>id));
    const durations=await etaFor([...destinations.values()]).catch(()=>({}));
    if(!box.isConnected)return;
    const arrivals=new Map();
    function meeting(a){
      const id=destinations.get(a.id),minutes=durations[id];
      const info=id&&meetingArrival(d.clock||data.clock,a,minutes);
      if(!info)return '';
      arrivals.set(a.id,{...info,id});
      const cross=townOf(id)?.id!==townOf(data.node_id)?.id;
      return `<span class="rel-arrival">${esc(info.caption)} · ${minutes} perc${cross?' autóval':''} · érkezés ${esc(info.time)}
        ${id!==data.node_id?`<button class="subtle" data-meeting-go="${esc(a.id)}">Indulás</button>`:''}
        ${info.late&&person.can_talk?`<button class="subtle" data-meeting-late="${esc(a.id)}">Írok, hogy késni fogok</button>`:''}</span>`;
    }
    const journeyLabels={ride:'Fuvar',encounter:'Útközbeni találkozás',together:'Közös utazás',summon:'Telefonos idehívás'};
    const appointmentLabel=a=>(['gym_palor','gym_partner'].includes(a.source)?'szkanderrandi · ':'')+
      (a.met_at?'találkoztatok':a.passed&&['accepted','invited'].includes(a.status)?'elmúlt':t('play.appt.'+(a.can_answer&&a.source==='counteroffer'?'counteroffer':a.status)));
    box.innerHTML=`<div class="rel-more">
      <label>${t('play.palorFeels')} <select id="rf-${cid}">${person.palor_level===null||person.palor_level===undefined?`<option value="" selected disabled>${esc(t('we.noLevel'))}</option>`:''}${Object.entries(labels).sort((a,b)=>a[0]-b[0]).map(([k,l])=>`<option value="${k}"${String(person.palor_level)===k?' selected':''}>${esc(l)}</option>`).join('')}</select></label>
      ${person.can_talk?`<div class="rel-invite"><b>${t('play.invite')}</b> <select id="ri-town-${cid}" aria-label="${esc(t('play.inviteTown'))}">${inviteTowns.map(tw=>`<option value="${esc(tw.id)}">${esc(label(tw))}</option>`).join('')}</select><select id="ri-place-${cid}" aria-label="${esc(t('play.invitePlace'))}"></select><select id="ri-slot-${cid}" aria-label="${esc(t('play.inviteSlot'))}">${['reggel','délután','este','éjszaka'].map((s,i)=>`<option value="${i}">${s}</option>`).join('')}</select><button class="subtle" id="ri-go-${cid}">${t('play.inviteSend')}</button></div>`:''}
      ${d.appointments.length?`<div><b>${t('play.appointments')}</b>${d.appointments.map(a=>`<p>${esc(a.world_day)} ${esc(a.slot)} – ${esc(a.place)} (${esc(appointmentLabel(a))}) ${a.can_answer?`<button class="subtle" data-rel-invite="${esc(a.id)}" data-accept="1">${t('play.invitationAccept')}</button> <button class="subtle" data-rel-invite="${esc(a.id)}" data-accept="0">${t('play.invitationDecline')}</button>`:''}${meeting(a)}</p>`).join('')}</div>`:''}
      ${d.journeys?.length?`<details><summary>Közös utak és helyszíni találkozások</summary>${d.journeys.map(a=>`<p>${esc(a.world_day)} ${esc(a.slot)} · ${esc(journeyLabels[a.kind])} · ${esc(a.place)}</p>`).join('')}</details>`:''}
      ${d.threads?.length?`<p><b>${t('play.threads')}</b> ${d.threads.map(x=>`${t('play.thread.'+x.promised_by)}: ${esc(x.text)}${x.due_day?' ('+esc(x.due_day)+')':''} – ${t('play.thread.'+x.status)}`).join(' · ')}</p>`:''}
      ${d.dimensions?.evidence?.length?`<details><summary>${t('play.dimensionChanges')}</summary><p>${Object.entries(d.dimensions.scores).map(([key,value])=>`${esc(d.dimensions.labels[key])}: ${value>0?'+':''}${esc(value)}`).join(' · ')}</p>${d.dimensions.evidence.map(e=>`<p><small>${esc(new Date(e.created_at).toLocaleDateString('hu-HU'))}</small> ${esc(e.quote)}</p>`).join('')}</details>`:''}
      ${d.friends.length?`<p><b>${t('play.friends')}</b> ${d.friends.map(f=>`${esc(f.name)} (${esc(f.label)})`).join(', ')}</p>`:''}
      ${d.memories.length?`<details><summary>${t('play.hisMemories',{count:d.memories.length})}</summary>${d.memories.map(m=>`<p class="muted">– ${esc(m)}</p>`).join('')}</details>`:''}
      ${d.encounters?`<details class="rel-encounters"><summary>${t('play.encounters.title')}</summary><p>${['completed','one_to_one','phone','groups','intimate_one_to_one'].map(key=>`${t('play.encounters.'+key)}: ${esc(d.encounters.totals[key])}`).join(' · ')}</p><p class="muted">${t('play.encounters.note')}</p>${['first','latest','first_intimate','latest_intimate'].filter(key=>d.encounters[key]).map(key=>{const x=d.encounters[key];return `<details class="rel-talk" data-rel-talk="${esc(x.id)}"><summary>${t('play.encounters.'+key)}: ${esc(x.world_day)} · ${esc(x.title||t('play.readTalk'))}</summary><div class="talk-lines"></div></details>`;}).join('')}</details>`:''}
      ${d.talks.length?`<details><summary>${t('play.talks',{count:d.talks.length})}</summary>${d.talks.map(x=>`<p><small>${esc(x.world_day)} ${x.channel==='phone'?'✆':''}${x.group?' · '+t('play.encounters.group'):''}${x.intimate?' ♥':''}</small> <b>${esc(x.title)}</b> ${esc(x.summary)}</p><details class="rel-talk" data-rel-talk="${esc(x.id)}"><summary>${t('play.readTalk')}</summary><div class="talk-lines"></div></details>`).join('')}</details>`:''}
      ${d.history.length?`<details><summary>${t('play.levelHistory')}</summary>${d.history.map(h=>`<p class="muted"><small>${esc(new Date(h.created_at).toLocaleDateString('hu-HU'))}</small> ${h.direction==='palor'?'Palor → '+esc(person.name):esc(person.name)+' → Palor'}: ${esc(h.label)} – ${esc(h.reason)}</p>`).join('')}</details>`:''}</div>`;
    const fillPlaces=()=>{const sel=$('#ri-place-'+cid),tw=$('#ri-town-'+cid)?.value;if(!sel||!tw)return;const set=new Set(under(tw));
      sel.innerHTML=places.filter(n=>set.has(n.id)).sort((a,b)=>(a.path||label(a)).localeCompare(b.path||label(b),'hu')).map(n=>`<option value="${esc(n.id)}">${esc(label(n))}${n.parent_id&&n.parent_id!==tw&&node(n.parent_id)?` · ${esc(label(node(n.parent_id)))}`:''}</option>`).join('');};
    if($('#ri-town-'+cid)){const mine=townOf(data.node_id)?.id;if(mine&&inviteTowns.some(x=>x.id===mine))$('#ri-town-'+cid).value=mine;$('#ri-town-'+cid).onchange=fillPlaces;fillPlaces();}
    // Full transcript of a saved talk, loaded the first time it is opened.
    for(const d of box.querySelectorAll('[data-rel-talk]'))d.ontoggle=wrap(async()=>{const out=d.querySelector('.talk-lines');if(!d.open||out.dataset.loaded)return;out.dataset.loaded='1';
      const {lines}=await api('/api/play/talk-log/talk/'+d.dataset.relTalk);out.innerHTML=transcriptHtml(lines,esc);});
    $('#rf-'+cid).onchange=wrap(async e=>{await api('/api/world-engine/levels',{source_id:data.palor_id,target_id:cid,level:Number(e.target.value)});toast(t('play.saved'));});
    const inviteButton=$('#ri-go-'+cid);
    if(inviteButton)inviteButton.onclick=wrap(async()=>{
      inviteButton.disabled=true;
      try{
        const r=await api('/api/play/invite',{character_id:cid,node_id:$('#ri-place-'+cid).value,slot_index:Number($('#ri-slot-'+cid).value)});
        const message={name:person.name,place:r.place,day:r.day,slot:r.slot};
        toast(r.status==='accepted'?t('play.inviteYes',message):r.status==='counteroffer'?t('play.inviteCounter',message):t('play.inviteNo.'+r.reason,message),r.status==='declined');
        await renderRelDetail(cid,person,labels,{refresh:true});
      }finally{inviteButton.disabled=false;}
    });
    for(const b of box.querySelectorAll('[data-meeting-go]'))b.onclick=wrap(()=>openPlace(arrivals.get(b.dataset.meetingGo).id));
    for(const b of box.querySelectorAll('[data-meeting-late]'))b.onclick=wrap(async()=>{
      const draft=arrivals.get(b.dataset.meetingLate).draft;
      phoneDraft=phoneWith===cid&&phoneDraft?phoneDraft:draft;
      phoneWith=cid;phoneTalk=null;phoneSummon=false;
      phoneExtra={id:cid,name:person.name,cover_id:person.cover_id,can_talk:true,last_at:new Date().toISOString(),unread:0};
      mode='messages';await render(root,{reuse:true});focusComposer(true);
    });
    for(const button of box.querySelectorAll('[data-rel-invite]'))button.onclick=wrap(async()=>{
      const answer=await api('/api/play/invitations/'+button.dataset.relInvite,{accept:button.dataset.accept==='1'});
      toast(answer.status==='accepted'?t('play.invitationAccepted',answer):t('play.invitationDeclined'));
      await renderRelDetail(cid,person,labels,{refresh:true});
    });
  }

  // ---- settings: dialogue text speed and play options (the adult switch was removed 2026-11-22) --------------------------------
  async function renderSettings(){
    settings=await api('/api/play/settings');
    const soundLevel=()=>sound.level?sound.level+'%':'Kikapcsolva';
    $('#play-body').innerHTML=`<div class="rel play-settings"><h2>${t('play.settings')}</h2>
      <label class="play-check"><input type="checkbox" id="ps-auto-scene"${settings.auto_scene!==false?' checked':''}> ${t('play.autoScene')}</label>
      <label class="play-check"><input type="checkbox" id="ps-quick-send"${settings.quick_send?' checked':''}> ${t('play.quickSendSetting')}</label>
      <label class="play-check"><input type="checkbox" id="ps-travel-ask"${settings.travel_always_ask?' checked':''}> ${t('play.travelAlwaysAsk')}</label>
      <label>${t('play.guestProvider')}<select id="ps-guest-provider">${['openai','sogni'].map(value=>`<option value="${value}"${(settings.guest_image_provider||'openai')===value?' selected':''}>${t('play.guestProvider.'+value)}</option>`).join('')}</select></label>
      <label>${t('play.invitationRate')} <select id="ps-invitation-rate">${['off','rare','normal','frequent'].map(value=>`<option value="${value}"${(settings.invitation_rate||'normal')===value?' selected':''}>${t('play.invitationRate.'+value)}</option>`).join('')}</select><small>${t('play.invitationRateHint')}</small></label>
      <label>${t('play.textSpeed')} <select id="ps-speed">${['slow','normal','fast','instant'].map(s=>`<option value="${s}"${settings.text_speed===s?' selected':''}>${t('play.speed.'+s)}</option>`).join('')}</select></label>
      ${sound?`<label for="ps-ambience">Környezeti hangok <output id="ps-ambience-level" for="ps-ambience">${soundLevel()}</output>
        <input type="range" id="ps-ambience" min="0" max="100" step="1" value="${sound.level}"${sound.available?'':' disabled'}>
        <small>${sound.available?'A helyszínek halk háttérhangja. A hangerőt csak ebben a böngészőben mentjük.':'Ebben a böngészőben nem érhető el.'}</small></label>`:''}
      <section class="ps-stories" id="ps-stories"></section></div>`;
    const volume=$('#ps-ambience'),volumeLabel=$('#ps-ambience-level');
    if(sound&&volume&&volumeLabel)volume.oninput=e=>{
      if(!e.isTrusted)return;
      sound.setLevel(Number(e.target.value));
      volumeLabel.textContent=soundLevel();
      if(sound.level)void sound.unlock();
    };
    $('#ps-auto-scene').onchange=wrap(async e=>{settings=await api('/api/play/settings',{auto_scene:e.target.checked});toast(t('play.saved'));});
    $('#ps-quick-send').onchange=wrap(async e=>{settings=await api('/api/play/settings',{quick_send:e.target.checked});toast(t('play.saved'));});
    $('#ps-travel-ask').onchange=wrap(async e=>{settings=await api('/api/play/settings',{travel_always_ask:e.target.checked});toast(t('play.saved'));});
    $('#ps-guest-provider').onchange=wrap(async e=>{settings=await api('/api/play/settings',{guest_image_provider:e.target.value});toast(t('play.saved'));});
    $('#ps-invitation-rate').onchange=wrap(async e=>{settings=await api('/api/play/settings',{invitation_rate:e.target.value});toast(t('play.saved'));});
    $('#ps-speed').onchange=wrap(async e=>{settings=await api('/api/play/settings',{text_speed:e.target.value});toast(t('play.saved'));});
    await renderStories();
  }
  // Pop-up stories: how often they come, loading a pasted or saved batch (checked first), the list.
  const SETTING_ICON={road:'🛣',kaloz:'🌾',szekesfehervar:'🏰',budapest:'🌉'};
  let storiesOpen=false;
  async function renderStories(preview=null,text=''){
    const box=$('#ps-stories');if(!box)return;
    const lib=await api('/api/play/stories');
    const bySetting=s=>lib.stories.filter(x=>x.setting===s);
    // Settings show only what a player chooses (owner, 2026-11-21): how often stories come. Loading
    // stories and the story list are authoring tools, folded away; no per-story statistics.
    box.innerHTML=`<h3>${t('play.storiesTitle')}</h3>
      <label>${t('play.storyRate')} <select id="ps-story-rate">${['off','rare','normal','often'].map(r=>`<option value="${r}"${lib.rate===r?' selected':''}>${t('play.storyRate.'+r)}</option>`).join('')}</select></label>
      <details class="ps-manage"${preview||text||storiesOpen?' open':''}><summary>${t('play.storyManage',{count:lib.stories.length})}</summary>
      <details class="ps-import"${preview||text?' open':''}><summary>${t('play.storyImport')}</summary>
        <textarea id="ps-story-text" rows="8" spellcheck="false" placeholder='[{"id":"…","title":"…","setting":"road",…}]'>${esc(text)}</textarea>
        <div class="play-top-actions"><label class="play-upload">${t('play.storyFile')}<input type="file" accept=".json,application/json,text/plain" id="ps-story-file" hidden></label>
          <button class="subtle" id="ps-story-check">${t('play.storyCheck')}</button>
          ${preview?.results.some(r=>['new','replace','exists'].includes(r.status))?`<label class="play-check"><input type="checkbox" id="ps-story-replace"> ${t('play.storyReplace')}</label><button class="primary" id="ps-story-save">${t('play.storySave',{count:preview.results.filter(r=>['new','replace'].includes(r.status)).length})}</button>`:''}</div>
        ${preview?`<ul class="ps-check">${preview.results.map(r=>`<li class="ps-check-${r.status}"><b>${esc(r.title||r.id)}</b> <small>${esc(SETTING_ICON[r.setting]||'')} ${esc(r.id)} · ${r.blocks} ${t('play.storyBlocks')}</small> — ${esc(t('play.storyStatus.'+r.status))}${r.errors.length?`<ul>${r.errors.slice(0,6).map(e=>`<li>${esc(e)}</li>`).join('')}${r.errors.length>6?`<li>… +${r.errors.length-6}</li>`:''}</ul>`:''}</li>`).join('')}</ul>`:''}
      </details>
      ${['road','kaloz','szekesfehervar','budapest'].map(s=>`<h4>${SETTING_ICON[s]} ${t('play.storySetting.'+s)} <small class="muted">${bySetting(s).length}</small></h4>${bySetting(s).length?`<div class="ps-list">${bySetting(s).map(x=>`<div class="ps-row${x.enabled?'':' ps-off'}"><span><b>${esc(x.title)}</b>${x.summary?`<small>${esc(x.summary)}</small>`:''}</span><span class="play-top-actions"><button class="subtle" data-story-play="${esc(x.id)}">▶ ${t('play.storyTry')}</button><button class="subtle" data-story-toggle="${esc(x.id)}" data-on="${x.enabled?'0':'1'}">${t(x.enabled?'play.storyOff':'play.storyOn')}</button></span></div>`).join('')}</div>`:`<p class="muted">${t('play.storyNone')}</p>`}`).join('')}</details>`;
    // Re-rendering after a toggle or a try keeps the section open.
    box.querySelector('.ps-manage').ontoggle=e=>{storiesOpen=e.target.open;};
    $('#ps-story-rate').onchange=wrap(async e=>{settings=await api('/api/play/settings',{story_rate:e.target.value});toast(t('play.saved'));});
    const current=()=>$('#ps-story-text').value;
    $('#ps-story-file').onchange=wrap(async e=>{const f=e.target.files[0];if(!f)return;if(f.size>3*1024*1024)throw Error(t('play.tooLarge'));const txt=await f.text();await renderStories(await api('/api/play/stories/import',{text:txt,dry_run:true}),txt);});
    $('#ps-story-check').onclick=wrap(async()=>{const txt=current();await renderStories(await api('/api/play/stories/import',{text:txt,dry_run:true}),txt);});
    if($('#ps-story-save'))$('#ps-story-save').onclick=wrap(async()=>{const txt=current(),r=await api('/api/play/stories/import',{text:txt,replace:!!$('#ps-story-replace')?.checked});toast(t('play.storySaved',{count:r.saved}));await renderStories(r.saved?null:r,r.saved?'':txt);});
    for(const b of $$('[data-story-toggle]'))b.onclick=wrap(async()=>{await api('/api/play/stories/'+b.dataset.storyToggle,{enabled:b.dataset.on==='1'});await renderStories();});
    for(const b of $$('[data-story-play]'))b.onclick=wrap(async()=>{const r=await api('/api/play/stories/'+b.dataset.storyPlay+'/play',{});await playStory({run_id:r.run_id,story:r.story,api,esc,t,toast});await renderStories();});
  }

  // ---- album: moments seen together ----------------------------------------------------------
  async function openAlbum(person){
    const a=await api('/api/play/album/'+person.id);document.querySelector('.play-album')?.remove();
    const box=document.createElement('div');box.className='play-album';box.setAttribute('role','dialog');box.setAttribute('aria-label',t('play.albumOf',{name:person.name}));
    box.innerHTML=`<div class="play-album-inner"><header><b>${esc(t('play.albumOf',{name:person.name}))}</b><span class="muted">${t('play.albumCount',{seen:a.unlocked.length,total:a.total})}</span><button type="button" class="subtle" data-album-close aria-label="${esc(t('common.closeDialog'))}">✕</button></header>
      ${a.unlocked.length?`<div class="play-album-grid">${a.unlocked.map(m=>`<button type="button" class="play-album-item" data-album-item>${m.kind==='video'?`<video src="${img(m.media_id)}" muted loop playsinline preload="metadata"></video><span class="play-album-video">▶</span>`:`<img src="${pic(m.media_id,640)}" alt="" loading="lazy">`}</button>`).join('')}</div>`:`<p class="muted">${t('play.albumEmpty')}</p>`}
      </div>`;
    document.body.appendChild(box);
    const close=()=>{box.remove();document.removeEventListener('keydown',esc_);};const esc_=e=>{if(e.key==='Escape')close();};document.addEventListener('keydown',esc_);
    box.onclick=e=>{if(e.target===box||e.target.closest('[data-album-close]'))close();};
    for(const el of box.querySelectorAll('[data-album-item]'))el.onclick=()=>{const v=el.querySelector('video');if(v){v.paused?v.play().catch(()=>{}):v.pause();}else el.classList.toggle('play-album-big');};
    box.querySelector('[data-album-close]').focus();
  }
  // ---- relationships ------------------------------------------------------------------------
  // Relationships (2026-11-13): a filter, and the shared photos of a card load only when the card
  // scrolls into view (before: one request per person on every opening).
  let relFilter='all';
  async function renderRelationships(){
    const {people:all_,labels}=await api('/api/play/relationships');
    const known=p=>(p.their_level??-9)>=1||(p.palor_level??-9)>=1;
    const people=all_.filter(p=>relFilter==='all'||relFilter==='known'&&known(p)||relFilter==='strangers'&&!known(p)||relFilter==='talk'&&p.can_talk);
    const bar=level=>level===null?`<span class="rel-bar rel-none">${t('we.noLevel')}</span>`:`<span class="rel-bar"><span class="rel-fill rel-l${level}"></span><em>${esc(labels[level])}</em></span>`;
    $('#play-body').innerHTML=`<div class="rel"><h2>${t('play.relationships')}</h2>
      <label class="jr-filter">${t('play.filterBy')} <select id="rel-filter">${['all','known','strangers','talk'].map(f=>`<option value="${f}"${relFilter===f?' selected':''}>${t('play.relFilter.'+f)}</option>`).join('')}</select></label>
      <div class="rel-grid">${people.map(p=>`<article class="rel-card">${p.can_talk?`<button type="button" class="rel-observe-photo" data-rel-observe="${esc(p.id)}" aria-label="${esc(t('play.observe')+' · '+p.name)}">${portrait(p,'rel-photo')}</button>`:portrait(p,'rel-photo')}
      <div class="rel-body">${p.can_talk?`<button type="button" class="rel-observe-name" data-rel-observe="${esc(p.id)}" title="${esc(t('play.observeNow'))}">${esc(p.name)}</button>`:`<b>${esc(p.name)}</b>`}
        <div class="rel-row"><small>${t('play.theirSide')}</small>${bar(p.their_level)}</div>
        <div class="rel-row"><small>${t('play.palorSide')}</small>${bar(p.palor_level)}</div>
        ${p.last_talk?`<p class="rel-last"><small>${t('play.lastTalk')}</small> ${esc(p.last_talk.summary||p.last_talk.title||'')}</p>`:''}
        ${p.can_talk?`<div class="rel-shared" data-shared-for="${esc(p.id)}"></div>`:''}
        <div class="rel-actions"><button class="subtle" data-rel-detail="${esc(p.id)}">☰ ${t('play.details')}</button>${p.can_talk?`<button class="subtle" data-rel-observe="${esc(p.id)}">${t('play.observe')}</button><button class="subtle" data-rel-album="${esc(p.id)}">🖼 ${t('play.album')}</button><button class="subtle" data-rel-phone="${esc(p.id)}">✆ ${t('play.message')}</button>`:''}</div><div class="rel-detail" id="rel-detail-${esc(p.id)}"></div></div></article>`).join('')||`<p class="muted">—</p>`}</div></div>`;
    $('#rel-filter').onchange=wrap(async e=>{relFilter=e.target.value;await renderRelationships();});
    const fill=async el=>{const photos=(await api('/api/play/shared-photos/'+el.dataset.sharedFor).catch(()=>({photos:[]}))).photos;if(!photos.length||!el.isConnected)return;
      el.innerHTML=`<small>${t('play.sharedPhotos',{count:photos.length})}</small><div class="rel-thumbs">${photos.slice(0,5).map(s=>`<img src="${pic(s.media_id)}" alt="" loading="lazy" class="${s.intimate?'rel-blur':''}" title="${esc(s.description||'')}">`).join('')}</div>`;};
    const io='IntersectionObserver' in window?new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){io.unobserve(e.target);fill(e.target);}},{rootMargin:'200px'}):null;
    for(const el of $$('[data-shared-for]'))io?io.observe(el):fill(el);
    for(const b of $$('[data-rel-detail]'))b.onclick=wrap(()=>renderRelDetail(b.dataset.relDetail,people.find(x=>x.id===b.dataset.relDetail),labels));
    for(const b of $$('[data-rel-observe]'))b.onclick=()=>{
      const person=people.find(p=>p.id===b.dataset.relObserve);
      inspectPerson({...person,...data.people.find(p=>p.id===person.id)},false);
    };
    for(const b of $$('[data-rel-album]'))b.onclick=wrap(()=>openAlbum(people.find(x=>x.id===b.dataset.relAlbum)));
    for(const b of $$('[data-rel-phone]'))b.onclick=wrap(async()=>{const p=people.find(x=>x.id===b.dataset.relPhone);phoneWith=p.id;phoneExtra={id:p.id,name:p.name,cover_id:p.cover_id,can_talk:true,last_at:new Date().toISOString(),unread:0};phoneTalk=null;mode='messages';await render(root);});
  }

  // In Play the map fills the available space. The viewport crops without stretching, and the
  // zoom-out control can reveal the whole map. Studio keeps the full image for pin editing.
  function fitMaps(){
    for(const box of $$('.map-fit')){
      const svg=box.querySelector('svg');if(!svg)continue;
      const vb=svg.viewBox?.baseVal,aspect=Number(svg.dataset.mapAspect)||(vb?.width&&vb?.height?vb.width/vb.height:1.5);
      const holder=box.parentElement,cs=getComputedStyle(holder);
      const availW=holder.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
      const bar=document.querySelector('.play-top'),head=holder.querySelector(':scope > .map-bar');
      const top=Math.max(0,box.getBoundingClientRect().top+window.scrollY);
      const availH=Math.max(180,innerHeight-top-16-parseFloat(cs.paddingBottom||0));
      if(!studio){box.style.width=Math.round(availW)+'px';box.style.height=Math.round(availH)+'px';svg.mapNavigationResize?.();svg.updateMapPresence?.();continue;}
      // Fit the whole studio map within the available laptop window.
      const w=Math.max(160,Math.min(availW,availH*aspect));
      box.style.width=Math.round(w)+'px';box.style.height=Math.round(w/aspect)+'px';
      svg.mapNavigationResize?.();
      svg.updateMapPresence?.();
    }
  }

  // ---- level 1: world map --------------------------------------------------------------
  const mapViewports=new Map();
  let mapPeopleWanted=null;
  const mapZoomControls=()=>`<div class="map-zoom-controls" role="group" aria-label="Térkép nagyítása"><button type="button" data-map-zoom="in" aria-label="Nagyítás" title="Nagyítás">+</button><button type="button" data-map-zoom="out" aria-label="Kicsinyítés" title="Kicsinyítés">−</button><button type="button" data-map-zoom="reset" aria-label="Térkép alaphelyzetbe" title="Térkép alaphelyzetbe">⌂</button></div>`;
  const mapPeoplePanel=()=>'<section class="map-people-panel" hidden tabindex="-1" aria-label="Kik vannak itt?"></section>';
  function bindMapPeople(box,{showOverview=false}={}){
    const panel=box?.querySelector('.map-people-panel');if(!panel)return;
    let opener=null;
    const close=()=>{panel.hidden=true;mapPeopleWanted=false;box.querySelector('svg')?.updateMapPresence?.();opener?.focus();};
    const open=(marker,{automatic=false}={})=>{let ids=[];try{ids=marker.dataset.mapPlaces?JSON.parse(marker.dataset.mapPlaces):[marker.dataset.mapPeople];}catch{return;}
      const places=ids.map(node).filter(Boolean);if(!places.length)return;opener=marker;
      const view=peopleForMap(box),list=marker.classList.contains('map-overview-control')?view.within:view.onPin;
      const people=[...new Map(places.flatMap(p=>list(p.id)).map(p=>[p.id,p])).values()];
      // Report the exact room but enter through its visible map destination.
      const entryFor=exact=>exact?.street_stop?exact:node(view.pinFor(exact?.id))||(exact?.region?exact:exact&&townOf(exact.id));
      panel.innerHTML=`<div class="map-people-head"><div><strong>Ki hol van?</strong><small>${esc(places.length===1?label(places[0]):'Közeli helyszínek')}</small></div><button type="button" class="map-people-close" aria-label="Bezárás">×</button></div><div class="map-people-list">${people.length?people.map(person=>{const exact=view.exact(person),entry=entryFor(exact);return `<div class="map-person"><button type="button" class="map-person-observe" data-map-observe="${esc(person.id)}" title="${esc(t('play.observeNow'))}">${mapPortrait(person,'map-person-photo')}<span><b>${esc(person.name)}</b>${exact?`<small>${esc(exact.street_stop?streetTitle(exact):exact.path||label(exact))}</small>`:''}</span></button>${laptop()&&data.node_id&&exact?`<button type="button" class="map-person-enter road-person-target" data-road-to-person="${esc(person.id)}">${exact.id===data.node_id?'Itt van':'Útvonal'}</button>`:entry?`<button type="button" class="map-person-enter" data-people-entry="${esc(entry.id)}" title="${esc(label(entry))}">Megnézem</button>`:''}</div>`;}).join(''):'<p class="map-people-empty">Most nincs itt senki.</p>'}</div>`;
      panel.hidden=false;box.querySelector('svg')?.updateMapPresence?.();panel.querySelector('.map-people-close').onclick=close;
      paintMapPortraits(panel);
      for(const button of panel.querySelectorAll('[data-map-observe]'))button.onclick=()=>{
        const person=people.find(p=>p.id===button.dataset.mapObserve);
        if(person)inspectPerson(person,false);
      };
      for(const button of panel.querySelectorAll('[data-road-to-person]'))button.onclick=()=>{
        const person=people.find(p=>p.id===button.dataset.roadToPerson);
        if(person){close();void neighborhood.selectPerson(person);}
      };
      for(const button of panel.querySelectorAll('[data-people-entry]'))button.onclick=()=>{
        const pin=Array.from(box.querySelectorAll('[data-play-town],[data-play-region],[data-town-pin]'))
          .find(el=>mapId(el)===button.dataset.peopleEntry);
        if(!pin&&node(button.dataset.peopleEntry)?.street_stop){
          close();
          return wrap(()=>openPlace(button.dataset.peopleEntry))();
        }
        if(!pin)return;
        close();
        pin.ownerSVGElement.onMapDive?.(pin);
      };
      if(!automatic){mapPeopleWanted=true;panel.focus();}};
    box.refreshRoster=()=>{
      if(panel.hidden||!opener?.isConnected)return;
      const scroll=panel.querySelector('.map-people-list')?.scrollTop||0;
      const focused=panel.contains(document.activeElement);
      open(opener,{automatic:true});
      panel.querySelector('.map-people-list').scrollTop=scroll;
      if(focused)panel.focus({preventScroll:true});
    };
    box.addEventListener('click',e=>{const marker=e.target.closest?.('[data-map-people],[data-map-places]');if(!marker||!box.contains(marker)||marker.getAttribute('aria-hidden')==='true')return;e.stopPropagation();open(marker);});
    box.addEventListener('keydown',e=>{const marker=e.target.closest?.('[data-map-people]');if(marker?.tagName.toLowerCase()==='g'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();open(marker);}});
    panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();}});
    const overview=box.querySelector('.map-overview-control');if(showOverview&&overview&&(mapPeopleWanted??false))open(overview,{automatic:true});
  }
  function installMapPresence(box){
    const svg=box.querySelector('svg');
    let queued=false;
    const render=()=>{queued=false;if(!box.isConnected||!svg.matches('.lu-map'))return;
      const bounds=box.getBoundingClientRect();
      const localRect=el=>{const r=el.getBoundingClientRect();return {x:r.left-bounds.left,y:r.top-bounds.top,width:r.width,height:r.height};};
      const controls=[...box.querySelectorAll('.tm-corner,.map-search-float,.map-overview-control,.map-zoom-controls,.map-photo-open,.map-people-panel:not([hidden])')].map(localRect);
      fitWorldLabels(svg,bounds,controls);
    };
    const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(render);}};
    svg.updateMapPresence=schedule;box.classList.add('map-has-presence');schedule();return schedule;
  }
  // Browsing follows a separate stack from Palor's physical itinerary. This
  // matters when a region can be reached from both the world and village maps.
  const mapParents=new Map();
  const mapId=pin=>pin.dataset.townPin||pin.dataset.playTown||pin.dataset.playRegion;
  function mapOrigin(pin){
    const svg=pin.ownerSVGElement,r=svg.getBoundingClientRect();
    const p=(pin.querySelector('.lm-ground,.tm-dot')||pin).getBoundingClientRect();
    const pct=v=>Math.max(0,Math.min(100,v*100))+'%';
    return [pct((p.left+p.width/2-r.left)/r.width),pct((p.top+p.height/2-r.top)/r.height)];
  }
  function setMapOrigin(el,[x,y]){
    el.style.setProperty('--atlas-origin-x',x);el.style.setProperty('--atlas-origin-y',y);
  }
  async function browseMap(id=null,direction='',origin=null){
    if(studio||id&&!node(id))return;
    const from=mode==='town'?townId:null;
    if(direction==='in'&&id!==from)mapParents.set(id,from);
    if(talkCharacter&&!talkMinimized){talkMinimized=true;hidePhoto();photoSmall=false;}
    townNote=null;townEditing=false;townId=id;mode=id?'town':'map';
    await renderSpatialMap(true,{direction,origin,from});
    root.querySelector('.map-navigable > svg')?.focus({preventScroll:true});
  }
  // Zoom only browses maps. Activating a building opens the actual place,
  // with one time advance and no intermediate destination screen.
  function bindMapPins(svg,world){
    svg.onMapDive=wrap((pin,{zoom=false}={})=>{
      const n=node(mapId(pin));if(!n)return;
      if(world||n.region||(!n.location_id&&!n.origin_id&&kids(n.id).length))
        return browseMap(n.id,'in',mapOrigin(pin));
      if(!zoom)return svg.selectStop?.(n);
    });
    if(!world)svg.onMapRise=()=>$('#tm-back')?.click();
    for(const pin of svg.querySelectorAll('[data-play-town],[data-play-region],[data-town-pin]')){
      pin.onclick=()=>svg.onMapDive(pin);
      pin.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)pin.onclick();}
      };
      pin.setAttribute('aria-description',world?'Településtérkép megnyitása':'Helyszín megnyitása');
    }
  }
  function enableMapNavigation(box,key){
    const svg=box?.querySelector('svg'),controls=box?.querySelector('.map-zoom-controls');if(!svg||!controls)return;
    box.classList.add('map-navigable');
    installAtlasPreview(box,{lookup:node,label,peopleIn:id=>peopleForMap(box).onPin(id),pic,mapPortrait,paintMapPortraits,esc});
    const update=installMapPresence(box);
    installMapNavigation(svg,controls,mapViewports.get(key),view=>{mapViewports.set(key,view);update();},{fill:key==='world'&&!studio});
    if(!studio){
      installMapLabels(box,svg);
      bindMapPins(svg,key==='world');
      const slot=data.clock.slot_index;
      box.flatTerrain=()=>import('./map-terrain.js').then(m=>{
        if(box.isConnected&&!svg.stopTerrain&&!box.classList.contains('world-spatial'))return m.animateTerrain(box,svg,slot);
      }).catch(e=>console.warn('Térkép az eredeti háttérrel',e));
      if(key!=='world'||!prefers3D())void box.flatTerrain();
    }
  }
  function renderMap(){
    mode='map';
    const tops=towns(),region=data.nodes.find(n=>n.region);
    const view=mapRoster(data.nodes,data.people,[...tops.map(n=>n.id),...(region?[region.id]:[])]);
    // The terrain is presentation only. Destinations and people come from the current world.
    const svg=mapSvg({towns:tops,label,peopleIn:view.onPin,region,palorTownId:view.pinFor(data.node_id),slot:data.clock.slot_index,
      esc,ariaLabel:t('play.map')});
    // The whole play area is the map (owner, 2026-11-14): no bar above it. Search hides behind a
    // small 🔍 button on the map; list view, recent places, the "other places" categories, the
    // explanation and the picture tools are gone (tools: Alkotói stúdió › Helyszínek).
    $('#play-body').innerHTML=`<div class="play-visual lu-map-wrap map-fit map-full play-sky-${data.clock.slot_index}">${svg}<button class="map-overview-control" type="button" data-map-places="${esc(JSON.stringify(tops.map(n=>n.id)))}">Ki hol van?</button>${searchFloat()}${mapZoomControls()}${mapPeoplePanel()}</div>`;
    fitMaps();enableMapNavigation($('.lu-map-wrap'),'world');bindMapPeople($('.lu-map-wrap'));bindSearchFloat();
    if(!studio){
      const box=$('.lu-map-wrap');
      installWorld3D(box,{towns:tops,region,label,peopleIn:view.onPin,here:view.pinFor(data.node_id),neighborhood:laptop(),
        slot:data.clock.slot_index,portrait:mapPortrait,paint:paintMapPortraits,
        // Three.js remains a world view. Both renderers open the same town plan.
        inspect:area=>browseMap(area,'in'),
        read:async()=>{
          const before=data,state=await api('/api/play/map-presence');
          if(before!==data||!box.isConnected)return state;
          const rows=new Map(state.people.map(p=>[p.id,p]));
          const moved=data.people.some(p=>rows.has(p.id)&&['location_id','street_node_id','street_section_id'].some(k=>(rows.get(p.id)[k]??null)!==(p[k]??null)));
          data.people=data.people.map(p=>rows.has(p.id)?{...p,...rows.get(p.id)}:p);
          if(moved)box.refreshRoster?.();
          const roster=mapRoster(data.nodes,data.people,[...tops.map(n=>n.id),...(region?[region.id]:[])]);
          return {...state,onPin:roster.onPin,here:roster.pinFor(state.node_id)};
        },enter:(id,frame)=>enterFromWorld(box,id,frame,{move:false}),notice:message=>toast(message,true),flat:box.flatTerrain});
    }
    // Hovering a town shows how long the trip takes from here.
    const townPins=$$('.lu-map [data-play-town]');etaFor(townPins.map(g=>g.dataset.playTown)).then(eta=>{for(const g of townPins){const m=eta[g.dataset.playTown];if(!Number.isFinite(m)||!m)continue;g.dataset.eta=t('play.minutesShort',{minutes:m});let ti=g.querySelector(':scope > title');if(!ti){ti=document.createElementNS('http://www.w3.org/2000/svg','title');g.prepend(ti);ti.textContent=g.getAttribute('aria-label')||'';}ti.textContent+=' · '+t('play.minutesShort',{minutes:m});}}).catch(()=>{});
    // On narrow screens the map pans sideways: open it centred on Palor's town.
    const mapBox=$('.lu-map-wrap'),focus=Number($('.lu-map')?.dataset.focus);
    if(mapBox&&mapBox.scrollWidth>mapBox.clientWidth&&Number.isFinite(focus))mapBox.scrollLeft=Math.max(0,focus*mapBox.scrollWidth-mapBox.clientWidth/2);
  }
  // Place search, hidden behind a small button on the map (owner, 2026-11-14: needed rarely).
  const searchFloat=()=>`<div class="map-search-float"><button type="button" class="map-search-btn" id="map-search-btn" aria-expanded="false" title="${esc(t('play.searchPlace'))}" aria-label="${esc(t('play.searchPlace'))}">🔍</button><div class="play-tools map-search" id="map-search-box" hidden><input id="play-search" type="search" placeholder="${esc(t('play.searchPlace'))}" aria-label="${esc(t('play.searchPlace'))}"><div id="play-search-results" class="play-children"></div></div></div>`;
  function bindSearchFloat(){const btn=$('#map-search-btn'),box=$('#map-search-box');if(!btn||!box)return;
    btn.onclick=()=>{box.hidden=!box.hidden;btn.setAttribute('aria-expanded',String(!box.hidden));btn.closest('.map-fit')?.querySelector('svg')?.updateMapPresence?.();if(!box.hidden)$('#play-search')?.focus();};bindSearch();}
  // ---- where Palor is (2026-11-13) --------------------------------------------------------
  // Travel options always start at Palor's actual position, even when the
  // player has explored several other towns with the camera.
  const carHere=()=>(data?.items||[]).find(i=>i.kind==='vehicle'&&i.here);
  // Between two towns a small window asks how Palor travels (owner, 2026-11-14): bicycle, car or,
  // where a direct line runs, train, each with its travel time. Resolves the choice or null.
  let travelPreference=null;
  try{const saved=JSON.parse(localStorage.getItem('lu-travel-preference-v1'));if(typeof saved?.choice==='string'&&saved.choice.length<1000&&Array.isArray(saved.options)&&saved.options.length<=16&&saved.options.every(key=>typeof key==='string'&&key.length<1000))travelPreference=saved;}catch{}
  async function chooseTravel(nodeId,{force=false}={}){
    const here=data?.node_id?townOf(data.node_id):null,there=townOf(nodeId);
    if(!here||!there||here.id===there.id)return {};
    const {options}=await api('/api/play/travel-options?'+new URLSearchParams({to:nodeId}));if(!options?.length)return {};
    const automatic=preferredTravel(options,travelPreference,{alwaysAsk:settings.travel_always_ask,force});
    const selected=automatic||await travelOptionsDialog({options,from:label(here),to:label(there),esc});if(!selected)return null;
    travelPreference=rememberedTravel(selected,options);try{localStorage.setItem('lu-travel-preference-v1',JSON.stringify(travelPreference));}catch{}
    return {...travelPayload(selected),automatic:!!automatic};
  }
  // The trip's small state delta (C1, 2026-11-14) is merged into the loaded overview, so the next
  // render reuses it instead of fetching /api/play again. False (= full reload) when the delta is
  // missing or the cast changed. peopleIn/peopleAt read data.people directly (no cache to clear).
  function mergeState(s){
    if(!data||!s||typeof s.node_id!=='string'||!s.clock||!Array.isArray(s.people)||!Array.isArray(s.items))return false;
    const at=new Map(s.people.map(p=>[p.id,{location_id:p.location_id||null,street_node_id:p.street_node_id||null,street_section_id:p.street_section_id||null,street_walk:p.street_walk||null}]));
    if(at.size!==data.people.length||data.people.some(p=>!at.has(p.id))||!node(s.node_id))return false;
    // The studio changed the tree since the last overview: reload it (2026-11-14).
    if(s.tree_version!==data.tree_version)return false;
    data.people=data.people.map(p=>({...p,...at.get(p.id)}));
    Object.assign(data,{node_id:s.node_id,preview_steps:s.preview_steps||{},clock:s.clock,ai:s.ai||null,items:s.items,unread_messages:s.unread_messages||0,open_conversation:s.open_conversation||null,previous_id:s.previous_id||null,recent:s.recent||[]});
    return true;
  }
  let travelling=false;
  async function travelTo(nodeId,arrival,departure,{instant=false}={}){
    if(travelling)return null;travelling=true;
    try{
    if((mode==='map'||mode==='town')&&nodeId!==data?.node_id&&talk?.status==='open'&&talk?.mode==='intimate'&&talkChannel==='in_person'&&!await confirmBox(t('play.leaveSceneConfirm',{name:talkCharacter?.name||''})))return null;
    townNote=null;
    let selected=instant&&!settings.travel_always_ask?{}:await chooseTravel(nodeId);if(selected===null)return null;
    if(selected.automatic){const decision=await tripChoiceNotice({place:label(node(nodeId)),mode:selected.mode,esc});if(decision===null)return null;if(decision==='change'){selected=await chooseTravel(nodeId,{force:true});if(selected===null)return null;}}
    const {automatic,...choice}=selected;
    document.body.classList.add('play-loading');
    // "Úton ide: …" appears if the trip takes more than a moment, so a click never seems ignored.
    const going=document.createElement('div');going.className='play-going';going.setAttribute('role','status');going.textContent=t('play.going',{place:label(node(nodeId))});
    const show=instant?null:setTimeout(()=>document.body.appendChild(going),180);
    const approach=!instant&&data?.node_id?approachDoor(nodeId):null;
    let result;try{const car=carHere();result=await api('/api/play/travel',{node_id:nodeId,...(instant?{instant:true}:{}),departure_line:departure?.line??null,...(physicalRoute(data,studio)?{neighborhood:true}:{}),...(choice.mode?choice:drive&&car?{vehicle_id:car.id}:{})});}finally{if(!result)approach?.cancel();clearTimeout(show);going.remove();document.body.classList.remove('play-loading');}
    if(mode==='place'&&result&&(result.node?.id||nodeId)!==data?.node_id)sound?.scene(null);
    if(departure)departure.used=true;
    if(result?.trip?.continued_id){
      const saved=await api('/api/play/conversations/'+result.trip.continued_id);
      groupTalk=saved.mode==='group';groupUnavailable=false;groupAddress=null;
      talk=saved;talkChannel='in_person';talkMinimized=false;showHistory=false;
      talkCharacter=groupTalk?groupSpeaker(saved.participants):result.people.find(p=>p.id===saved.character.id)||saved.character;
      forgetPhoto();hidePhoto();rememberScene(saved.id);
    }else if(talkCharacter&&talkChannel!=='phone'&&!(result?.people||[]).some(p=>p.id===talkCharacter.id))leaveTalk();
    // The overview's position follows the trip (debug panel, "here" marks) until the next reload.
    // The server may set him down elsewhere: the living room of a home, the shore of the lake.
    if(data&&result){if(mergeState(result.state))result.merged=true;else data.node_id=result.node?.id||nodeId;}
    if(instant)return result;
    // 2026-12-07: Trace only a journey confirmed by Play.
    if(!studio&&prefers3D()&&result?.trip){
      const areas=[...towns().map(n=>n.id),...data.nodes.filter(n=>n.region).map(n=>n.id)];
      const assignment=mapRoster(data.nodes,[],areas);
      const key=id=>{const n=node(assignment.pinFor(id));return n?.region?'region':n?.name?.toLocaleLowerCase('hu');};
      await showWorldTrip(result.trip,key(result.trip.from_id),key(result.node?.id),data.clock.slot_index);
    }
    // A story on the way can take minutes of game time: the merged snapshot is stale then (2026-11-14).
    try{if(await afterTrip(result?.trip,result,approach,arrival)&&result)result.merged=false;}finally{approach?.cancel();}
    return result;
    }finally{travelling=false;}
  }
  // The road moment between towns (or the street and stairwell walked through), then a story if
  // one came up, before the destination shows.
  // True when a story was played (time went on meanwhile).
  function journeyActor(id,result){
    if(!id)return null;
    const local=result.people?.find(p=>p.id===id),overview=data?.people?.find(p=>p.id===id);
    if(!local&&!overview)return null;
    const person={...overview,...local};
    return {portrait:mapPortrait(person,'journey-portrait'),paint:paintMapPortraits,
      sprite:sceneOutfitSprite(person,person.natural_form?'shirtless':'clothed','alap')};
  }
  async function afterTrip(trip,result,approach,arrival){
    if(!trip)return false;let story=false;
    const frames=journeyFrames(trip),road=trip.road,vehicle=trip.vehicle||trip.ride_with?.vehicle||null;
    const route=road?[road.from_town,road.to_town].join(' → '):'';
    const detail=road?t(trip.mode&&trip.mode!=='foot'?'play.roadBy.'+trip.mode:vehicle?'play.roadByCar':'play.roadOnFoot',
      {minutes:trip.minutes,line:trip.line||'',vehicle:vehicle||''}):'';
    if(approach)await approach.finished.catch(()=>{});
    if(road&&!frames.length)await roadTransition({from:road.from_town,to:road.to_town,minutes:trip.minutes,vehicle,mode:trip.mode,line:trip.line,esc,t});
    const companion=trip.companion_id&&result.people?.find(p=>p.id===trip.companion_id);
    if(companion){
      if(!frames.length)frames.push({name:label(result.node),image_id:result.image_id,night_image:result.night_image});
      frames.at(-1).text=trip.companion_ids?.length>1?t('play.groupOn',{names:trip.companion_ids.map(id=>result.people.find(p=>p.id===id)?.name).filter(Boolean).join(', ')}):t('play.goTogetherOn',{name:companion.name});
    }
    const actor=trip.encounter?.street_meet?null:journeyActor(trip.encounter?.character_id||companion?.id,result);
    await playJourney(frames,{route,detail,actor,skip:t('play.storySkip'),lastView:arrival?.road});
    if(trip.ride_with?.parted)toast(t('play.rideParted',{name:trip.ride_with.name}));
    // Someone by the road (car trip, no story): stop or drive on; stopping starts a road story.
    if(trip.roadside&&!trip.story&&await roadsideChoice({text:trip.roadside.text,esc,t})){
      try{const r=await api('/api/play/roadside',{token:trip.roadside.token});
        if(r?.story){story=true;await playStory({run_id:r.story.run_id,story:r.story.story,api,esc,t,toast});}else toast(t('play.roadsideGone'));}
      catch(e){toast(e.message,true);}
    }
    if(trip.story){story=true;await playStory({run_id:trip.story.run_id,story:trip.story.story,api,esc,t,toast});}
    if(trip.arrival_video&&!trip.encounter?.street_meet&&trip.from_id!==result.node?.id)
      await playJourney([{name:label(result.node),image_id:result.image_id,video_id:trip.arrival_video}],{skip:t('play.storySkip'),lastView:arrival?.road});
    return story;
  }
  // Travel times from Palor's place (server: same rule as the trip itself), by car when he drives.
  async function etaFor(ids){
    ids=[...new Set(ids.filter(Boolean))];if(!ids.length)return {};
    const car=carHere();return (await api('/api/play/eta?preview=1&'+new URLSearchParams({to:ids.map(encodeURIComponent).join(','),vehicle:drive&&car?'1':'0',...(physicalRoute(data,studio)?{neighborhood:'1'}:{})}))).minutes||{};
  }
  // The next places' backdrops are fetched in advance, so stepping through a door feels instant.
  const warmExits=memoizedRead(async id=>{
    const n=node(id);if(n?.image_id&&data.clock.slot_index!==3){const image=new Image();image.src=pic(n.image_id,1600);void decodedImage(image);}
    if(data.clock.slot_index===3){const place=await api('/api/play/place/'+encodeURIComponent(id)+'?preview=1');const url=placeBackdrop(place);if(url){const image=new Image();image.src=url;void decodedImage(image);}}
  },{ttl:30000,max:12});
  function preloadExits(ids){for(const id of [...new Set(ids)].slice(0,6))void warmExits(id).catch(()=>{});}
  // Only a real town has a street; a grouping layer ("Egyéb helyek") is not a place to stand in.
  const isStreet=n=>!!n&&(!n.kind||n.kind==='place');
  // Where sleeping fits: a home (or a room of one), lodging, a dormitory, a tent.
  const sleepable=id=>{for(let n=node(id);n;n=n.parent_id?node(n.parent_id):null){if(n.place_kind==='home'||/szálló|szállás|motel|hotel|kollégium|\bkoli|sátor|háló/i.test(n.short_name||n.name||''))return true;}return false;};
  // Snapshot only the map after any travel choice/story finishes. Keep the header steady
  // and let keyboard/touch navigation proceed as soon as the destination is interactive.
  let mapTransition=null;
  async function renderSpatialMap(reuse,{direction='',origin=null,from=null}={}){
    const previous=root.querySelector('.tm-wrap,.lu-map-wrap');
    if(studio||!previous||!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches)return render(root,{reuse});
    mapTransition?.skipTransition();
    const html=document.documentElement;
    html.classList.add('lu-map-changing');
    html.dataset.atlasDirection=direction;
    setMapOrigin(html,origin||['50%','50%']);
    const change=document.startViewTransition(async()=>{
      await render(root,{reuse});
      if(direction==='out'&&from){
        const pin=[...root.querySelectorAll('.map-navigable svg [data-town-pin],.lu-map [data-play-town],.lu-map [data-play-region]')].find(p=>mapId(p)===from);
        if(pin)setMapOrigin(html,mapOrigin(pin));
      }
      const href=root.querySelector('.lm-terrain,.tm-map image')?.getAttribute('href');
      if(href){const image=new Image();image.src=href;await Promise.race([image.decode().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,350))]);}
    });
    mapTransition=change;
    const finish=()=>{if(mapTransition===change){mapTransition=null;html.classList.remove('lu-map-changing');delete html.dataset.atlasDirection;html.style.removeProperty('--atlas-origin-x');html.style.removeProperty('--atlas-origin-y');}};
    change.finished.then(finish,finish);
    await change.updateCallbackDone;
  }
  async function goMap(){
    return browseMap(null,mode==='town'?'out':'');
  }
  // ---- level 2: town view ---------------------------------------------------------------
  let townNote=null;
  // A 3D world trip ends on the same overhead plan as a 2D trip.
  async function enterFromWorld(box,id,frame,{move=true}={}){
    if(!frame)return openTown(id,{move});
    const cover=document.createElement('div');
    cover.className='world-arrival';cover.setAttribute('aria-hidden','true');cover.append(frame);
    function fit(){
      const r=box.getBoundingClientRect();
      if(!r.width||!r.height)return;
      Object.assign(cover.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
    }
    function hold(){
      if(cover.isConnected||!box.isConnected)return;
      fit();document.body.append(cover);
    }
    function road(media){
      const w=media?.videoWidth||media?.naturalWidth,h=media?.videoHeight||media?.naturalHeight;
      if(!w||!h||!box.isConnected)return;
      const r=box.getBoundingClientRect(),m=media.getBoundingClientRect();
      if(!r.width||!r.height||!m.width||!m.height)return;
      const scale=Math.max(m.width/w,m.height/h);
      const x=m.left-r.left+(m.width-w*scale)/2,y=m.top-r.top+(m.height-h*scale)/2;
      try{
        const ctx=frame.getContext('2d');
        ctx.setTransform(frame.width/r.width,0,0,frame.height/r.height,0,0);
        ctx.drawImage(media,x,y,w*scale,h*scale);
        hold();
      }catch{/* 2026-12-07: Keep the flight frame if a video has already ended. */}
    }
    async function reveal(reuse){
      hold();
      await render(root,{reuse});
      if(!cover.isConnected||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      cover.style.pointerEvents='none';
      const timing={duration:780,easing:'cubic-bezier(.28,.04,.19,1)',fill:'forwards'};
      frame.animate([{transform:'scale(1)'},{transform:'scale(1.34)'}],timing);
      await cover.animate([{opacity:1},{opacity:0}],timing).finished.catch(()=>{});
    }
    try{await openTown(id,{move,arrival:{road,reveal}});}
    finally{cover.remove();}
  }
  async function openTown(id,{move=true,arrival=null,departure}={}){
    if(studio)move=false;
    // Someone met on the way stays mentioned on the town view until the next step.
    let merged=false;
    if(move&&data?.node_id!==id&&isStreet(node(id))){const r=await travelTo(id,arrival,departure);if(!r)return;merged=!!r.merged;const met=r?.trip?.encounter;townNote=met?.kind==='person'?met.text:null;}
    if(id!==townId)townEditing=false;
    mapParents.delete(id);
    // Already standing there: nothing changed, keep the loaded world (2026-11-14).
    townId=id;mode='town';
    const reuse=merged||data?.node_id===id;
    if(arrival)await arrival.reveal(reuse);else await renderSpatialMap(reuse);
  }
  // The town as a street map with pictogram pins; the card view is gone and pin arrangement sits
  // behind a small ⋯ menu (owner, 2026-11-14). While arranging, Mentés/Alaphelyzet/Mégse sit
  // inline in the bar so no open list covers the map.
  let townEditing=false;
  const townLayout=memoizedRead(id=>api('/api/play/town-layout/'+encodeURIComponent(id)+'?preview=1'));
  let readingPresence=false;
  async function refreshLocalPresence(){
    const map=mode==='town'?$('.tm-wrap'):null,street=mode==='place'&&node(current?.node?.id)?.street_stop?current:null;
    const visible=()=>synced&&!document.hidden&&!travelling&&!busy&&!talkCharacter&&!soloActivityPending&&
      !document.body.classList.contains('play-loading')&&(map?.isConnected&&mode==='town'||street&&mode==='place'&&current===street);
    if(readingPresence||!visible())return;
    readingPresence=true;
    try{
      const before=data,state=await api('/api/play/map-presence');
      if(!visible()||before!==data||state.node_id!==data.node_id)return;
      const rows=new Map(state.people.map(p=>[p.id,p]));
      const moved=data.people.some(p=>rows.has(p.id)&&['location_id','street_node_id','street_section_id'].some(k=>(rows.get(p.id)[k]??null)!==(p[k]??null)));
      const changedSlot=state.slot_index!==data.clock.slot_index;
      data.people=data.people.map(p=>rows.has(p.id)?{...p,...rows.get(p.id)}:p);
      if(state.clock)refreshClock(state.clock);
      if(map){
        if(changedSlot)return await renderTown();
        if(moved){map.updatePeople?.();map.refreshRoster?.();}
      }else{
        const here=peopleAt(street.node);
        if(!changedSlot&&here.length===street.people.length&&here.every(p=>street.people.some(q=>q.id===p.id)))return;
        const fresh=await api('/api/play/place/'+encodeURIComponent(street.node.id)+'?preview=1');
        if(!visible()||before!==data)return;
        current={...street,...fresh};
        if(arrival.of===street)arrival.of=current;
        await showPlace(current);
      }
    }catch{/* Leave the last complete projection visible until the next sample. */}
    finally{readingPresence=false;}
  }
  function bindTownStops(svg,tw,view){
    const box=svg.parentElement,bar=document.createElement('div');
    bar.className='tm-stops';bar.dataset.mapControl='';bar.setAttribute('role','group');bar.setAttribute('aria-label','Úti cél');
    box.append(bar);
    svg.selectStop=target=>{
      if(!target||travelling||busy)return;
      neighborhood?.close({forget:true});
      return openPlace(target.street_stop||target.id===data.node_id?target.id:target.origin_id||target.id);
    };
    const sections=kids(tw.id).filter(n=>n.street_section);
    const button=place=>townStopButton({place,street:true,here:data.node_id===place.id,
      count:view.at(place.id).length,photo:place===tw?routePhoto(tw):null,esc});
    const list=sections.length?`<details class="tm-sections"><summary>További utcák <b>${sections.length}</b></summary>
      <div class="tm-section-list">${sections.map(button).join('')}</div></details>`:'';
    bar.innerHTML=(tw.street_stop?button(tw):'')+list;
    for(const img of bar.querySelectorAll('img'))img.onerror=()=>img.remove();
    for(const b of bar.querySelectorAll('[data-town-stop]'))b.onclick=wrap(()=>svg.selectStop(node(b.dataset.townStop)));
    const menu=bar.querySelector('.tm-sections');
    if(menu){
      menu.onkeydown=e=>{
        if(e.key==='Escape'){e.stopPropagation();menu.open=false;menu.querySelector('summary').focus();}
      };
      box.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))menu.open=false;});
    }
    svg.stopTimes=times=>{
      for(const button of bar.querySelectorAll('[data-town-stop]')){
        const minutes=times[button.dataset.townStop];
        button.querySelector('[data-stop-eta]').textContent=minutes>0?' · '+t('play.minutesShort',{minutes}):'';
      }
    };
    box.updatePeople=()=>{
      view=peopleForMap(box);
      updateTownPresence(svg,view);
      box.querySelector('.map-overview-control span').textContent=view.within(tw.id).length;
      for(const b of bar.querySelectorAll('[data-town-stop]')){
        const id=b.dataset.townStop;
        b.querySelector('[data-stop-count]').textContent=view.at(id).length;
      }
    };
  }
  async function renderTown(){
    if(studio)townEditing=true;
    const tw=node(townId);if(!tw){mode='map';return renderMap();}
    const extra=await townLayout(tw.id).catch(()=>({positions:{},image:null}));
    if(mode!=='town'||tw.id!==townId)return;
    // A region map (Káloz határa) shows its places at every depth: lake, car park, forest,
    // mountain (not the lake shore, which is the lake's way in).
    const places=mappedPlaces(tw,kids),isArea=n=>!tw.region&&!n.origin_id&&kids(n.id).some(c=>kids(c.id).length);
    const view=mapRoster(data.nodes,data.people,places.map(n=>n.id)),palorPin=view.pinFor(data.node_id);
    const pins=places.map(n=>{const ps=view.onPin(n.id);return {id:n.id,name:label(n),kind:isArea(n)?'area':n.place_kind||'place',count:ps.length,people:ps.map(p=>p.name),avatars:ps.filter(p=>p.cover_id).slice(0,1).map(p=>pic(p.cover_id)),rooms:kids(n.id).filter(onMap).length,here:palorPin===n.id};});
    const saved=regionPositions(tw,pins,extra);
    const draw=()=>townMapSvg({town:tw,pins,saved,image:extra.image,nightImage:extra.night_image,height:extra.height||720,slot:data.clock.slot_index,esc,ariaLabel:label(tw),editing:townEditing});
    const here=peopleIn(tw.id);
    // Play: only the top bar stays above the map (owner, 2026-11-20, "Pici térkép"). The way out of
    // the town sits on the map's top-left corner and the map takes all the remaining room; search,
    // the "who is where" list, studio editing and the badge explanation are gone. The studio keeps
    // its arranging bar.
    const enclosing=townOf(tw.id),backTown=mapParents.has(tw.id)?node(mapParents.get(tw.id)):(enclosing&&enclosing.id!==tw.id?enclosing:null);
    const leave=`<button class="map-back tm-corner" id="tm-back" title="${esc(backTown?label(backTown):t('play.backToMapTitle'))}">${icon('map')} ${backTown?esc(label(backTown)):t('play.backToMap')}</button>`;
    const studioBar=studio?`<div class="map-bar"><h2 class="map-title">${esc(label(tw))}</h2>
        ${townEditing?`<span class="map-lead muted">${t('play.townEditLead')}</span>`:''}
      ${townEditing?`<span class="play-top-actions tm-edit-actions"><button class="primary" id="tm-save">${t('play.townSave')}</button><button class="subtle" id="tm-reset">${t('play.townReset')}</button><button class="subtle" id="tm-cancel">${t('common.cancel')}</button></span>`:`<span class="play-top-actions"><details class="play-menu tm-tools"><summary class="subtle" title="${esc(t('play.townTools'))}" aria-label="${esc(t('play.townTools'))}">⋯</summary><div class="play-menu-list"><button class="subtle" id="tm-edit" title="${esc(t('play.townEditTitle'))}">✥ ${t('play.townEdit')}</button></div></details></span>`}</div>`:'';
    $('#play-body').innerHTML=`<div class="play-town-view tm-view${studio?'':' tm-full'} play-sky-${data.clock.slot_index}">${studioBar}
      <div class="tm-wrap map-fit">${draw()}${studio?'':leave+`<button type="button" class="map-overview-control" data-map-people="${esc(tw.id)}">Kik vannak itt? <span>${here.length}</span></button>`+searchFloat()+mapZoomControls()+mapPeoplePanel()}${townNote&&!studio?`<span class="tm-encounter tm-corner-note">🤝 ${esc(townNote)}</span>`:''}</div>
      ${places.length?'':`<p class="muted">${t('play.empty')}</p>`}</div>`;
    fitMaps();
    if(!studio&&!townEditing){enableMapNavigation($('.tm-wrap'),'town:'+tw.id);bindMapPeople($('.tm-wrap'),{showOverview:true});}
    if($('#tm-back'))$('#tm-back').onclick=wrap(()=>browseMap(backTown?.id||null,'out'));
    bindSearchFloat();
    $('#tm-edit')?.addEventListener('click',()=>{townEditing=true;renderTown();});
    $('#tm-cancel')?.addEventListener('click',()=>{townEditing=false;renderTown();});
    $('#tm-reset')?.addEventListener('click',wrap(async()=>{await api('/api/play/town-layout/'+encodeURIComponent(tw.id),{positions:{}});townLayout.invalidate(tw.id);townEditing=false;await renderTown();}));
    const svg=$('.tm-map');
    if(!studio)bindTownStops(svg,tw,view);
    // Hover shows who is inside (in the pin's title) and how long the walk or drive takes.
    etaFor([...pins.map(p=>p.id),tw.street_stop&&tw.id,...kids(tw.id).filter(n=>n.street_section).map(n=>n.id)]).then(eta=>{
      if(!svg.isConnected)return;
      svg.stopTimes?.(eta);
      for(const g of svg.querySelectorAll('[data-town-pin]')){
        const m=eta[g.dataset.townPin],ti=g.querySelector('title');
        if(ti&&Number.isFinite(m)){g.dataset.eta=t('play.minutesShort',{minutes:m});ti.textContent+=' · '+g.dataset.eta;}
      }
    }).catch(()=>{});
    if(townEditing){
      // Drag a pin; the arrangement is saved only with "Mentés".
      let drag=null;
      svg.addEventListener('pointerdown',e=>{const g=e.target.closest('[data-town-pin]');if(!g)return;drag=g;g.setPointerCapture?.(e.pointerId);e.preventDefault();});
      svg.addEventListener('pointermove',e=>{if(!drag)return;const [x,y]=toMap(svg,e);drag.setAttribute('transform',`translate(${x},${y})`);saved[drag.dataset.townPin]=[x,y];});
      svg.addEventListener('pointerup',()=>{drag=null;});
      if($('#tm-save'))$('#tm-save').onclick=wrap(async()=>{for(const g of $$('[data-town-pin]')){const m=/translate\(([-\d.]+),([-\d.]+)\)/.exec(g.getAttribute('transform'));if(m)saved[g.dataset.townPin]=[Math.round(+m[1]),Math.round(+m[2])];}
        await api('/api/play/town-layout/'+encodeURIComponent(tw.id),{positions:saved});townLayout.invalidate(tw.id);townEditing=false;toast(t('play.townSaved'));await renderTown();});
      return;
    }
  }
  // ---- level 3: place scene ---------------------------------------------------------------
  async function openPlace(nodeId,{departure}={}){
    if(openingPlace)return;
    const n=node(nodeId);
    if(!studio&&n?.passage&&/^(utca|street)$/iu.test(label(n))&&node(n.parent_id)?.street_stop)
      return openPlace(n.parent_id,{departure});
    if(!studio&&n?.origin_id===data?.node_id&&n?.origin_id&&n.place_kind!=='nature')
      return openPlace(n.origin_id);
    // A physical street uses the same scene as other stops, even without a
    // catalogue location. Map-only groups still open their overhead plan.
    if(n&&!n.street_stop&&(n.region||towns().some(tw=>tw.id===n.id)||!n.location_id&&kids(n.id).length&&!n.origin_id))return openTown(n.id,{move:false});
    // Outside the studio a concrete scene is always Palor's location. Keep
    // the click locked until the new scene replaces the old controls.
    const move=!studio&&nodeId!==data?.node_id,body=$('#play-body');
    openingPlace=true;
    try{
      let merged=false;
      if(move){
        body?.setAttribute('aria-busy','true');
        const result=await travelTo(nodeId,null,departure,{instant:true});
        if(!result)return;
        current=result;merged=!!result.merged;
      }else{
        document.body.classList.add('play-loading');
        try{current=await api('/api/play/place/'+encodeURIComponent(nodeId));}
        finally{document.body.classList.remove('play-loading');}
      }
      mode='place';
      await render(root,{reuse:merged});
      if(move&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        $('#play-body > .vn')?.animate?.([{opacity:.35,transform:'scale(.985)'},{opacity:1,transform:'scale(1)'}],{duration:320,easing:'ease-out'});
    }finally{
      openingPlace=false;
      body?.removeAttribute('aria-busy');
    }
  }
  let openingPlace=false;
  // Visual-novel scene: background photo, figures standing on it, dialogue box below.
  const moodBy=new Map();
  const stagePeople=()=>conversationStagePeople(current?.people||[],{talk,talkCharacter,groupTalk,talkChannel,talkMinimized});
  const inScene=person=>talk?.mode==='group'?(talk.participants||[]).some(p=>p.id===person.id):talk?.character?.id===person.id;
  const outfitOf=(person,room=current?.node)=>visibleOutfit(person,room,inScene(person)&&room?.id===current?.node?.id?talk:null);
  const recliningFor=(person,room=current?.node)=>talkCharacter&&!talkMinimized&&room?.location_id===talk?.location_id?recliningConversationSprite(person,talk):null;
  const moodFor=person=>visitExpression(person,{place:current,clock:data?.clock,talk:inScene(person)?talk:null,
    mood:inScene(person)?(talk?.expressions?.[person.id]??(talk?.mode==='group'?moodBy.get(person.id):talk?.mood)):moodBy.get(person.id),
    outfit:outfitOf(person),skip:studio||photoMode||doorsEditing});
  const spriteFor=(person,room=current?.node)=>{
    const reclining=recliningFor(person,room);if(reclining)return reclining;
    const mood=moodFor(person);
    return sceneOutfitSprite(person,outfitOf(person,room),mood,talk?{...talk,scene_place_name:room?.name||room?.short_name}:null);
  };
  const rawPoseFor=person=>{
    if(!person)return null;
    if(outfitOf(person)==='sleep')return roomPoseSprite(person,null,activeRoom(current),null,'sleep');
    if(isCabin(current)){
      const room=activeRoom(current),localTalk=talk?.location_id===current.node.location_id?talk:null;
      const seat=cabinPose(person,room,current.people,outfitOf(person),localTalk);
      if(seat||room?.actorPoses||!person.scheduled_sprite)return seat;
      // Only a verified cutout supplied for this particular unmarked cabin.
      const pose=portableActivityPose(person,localTalk,outfitOf(person),{location:current.node.location_id});
      return pose?.id===person.scheduled_sprite.sprite_id?pose:null;
    }
    // A sex scene on his own calibrated bed: drawn in the room photo, also while the talk is minimized.
    if(current?.node?.location_id&&talk?.location_id===current.node.location_id){const bed=bedScenePose(person,talk,activeRoom(current));if(bed)return bed;}
    if(recliningFor(person))return null;
    if(!current?.node?.location_id)return null;
    const room=activeRoom(current);
    const localTalk=talk?.location_id===current.node.location_id?talk:null;
    const portable=portableActivityPose(person,localTalk,outfitOf(person),{
      location:current.node.location_id,minute:Number(data?.clock?.time?.split(':')[1])});
    if(portable&&person.scheduled_sprite?.placement&&person.scheduled_sprite.sprite_id===portable.id&&
      (studio||doorsEditing||photoMode||current.image_id!==person.scheduled_sprite.image_id||
        current.image_sha256!==person.scheduled_sprite.image_sha256))return null;
    if(portable?.expression==='mozdulat-szaunapad'&&
      (suggestedPlacement({kind:'sit',image:current.image_id,hash:current.image_sha256,legacy:true}).source!=='photo'||
        studio||doorsEditing||photoMode))return null;
    if(portable)return portable;
    const outdoor=gardonyActivitySprite(person,localTalk,room,outfitOf(person));if(outdoor)return outdoor;
    if(person.beach_outfit&&!room?.actorPoses?.[person.id]&&!room?.activityPoses?.[person.id])return null;
    const outfit=outfitOf(person),pose=roomPoseSprite(person,localTalk,room,localTalk?upperForSprite(localTalk,person.id):null,outfit);
    return pose||((outfit==='intimate'||outfit==='nude')&&localTalk?pairedRoomSprite(room,person,spriteFor(person),localTalk):null);
  };
  // Fit and draw use exactly the same reservations, including while images
  // are decoding. Switching to a conversation frees the hidden guests' marks.
  let activityCache=null;
  function activityAssignments(){
    const roster=stagePeople();
    const key=[current,talk,roster.map(p=>p.id).join('|'),talk?.lines?.at(-1),talk?.body,talk?.clothing,talk?.entry_pose,
      selectedRoomView(current),talkMinimized,studio,doorsEditing,photoMode];
    if(activityCache&&activityCache.key.every((x,i)=>x===key[i]))return activityCache.slots;
    const room=activeRoom(current),poses=new Map(roster.map(p=>[p.id,rawPoseFor(p)]));
    const seats=reserveSeats(roster,poses,current.image_id,current.image_sha256);
    const slots=assignActivitySlots(roster,poses,{room,entry:talk?.entry_pose});
    // Busy cafés also have bystanders whose standing floor marks predate
    // the photographed chairs. Keep them available without stacking them on
    // seated guests. A focused conversation can use its own free floor.
    let floor;
    if(slots.size){
      const standing=[];
      for(const p of roster){
        if(poses.get(p.id)||recliningFor(p))continue;
        if(roster.length>2&&!inScene(p)||needsSeatedPortrait(p,talk,room))slots.set(p.id,null);
        else standing.push(p);
      }
      floor=freeActivityFloor(room,slots,standing);
      for(const p of standing)if(!floor.has(p.id))slots.set(p.id,null);
    }
    const guests=room?.movement&&roster.length>1?movementGuests(roster,poses):null;
    for(const [id,p] of seats)if(!p)slots.set(id,null);
    activityCache={key,slots,floor,guests,seats};
    return slots;
  }
  function stageRoom(){
    const room=activeRoom(current);
    if(!room)return room;
    activityAssignments();
    const {floor,guests}=activityCache;
    return floor?.size||guests?.size?{...room,activityFloor:floor,movementGuests:guests}:room;
  }
  const poseFor=person=>{
    const pose=rawPoseFor(person);
    if(!activitySlotPose(pose)){
      if(pose?.portable&&person.scheduled_sprite?.sprite_id===pose.id){
        activityAssignments();
        if(activityCache.seats.get(person.id)===null)return null;
      }
      return pose;
    }
    const slots=activityAssignments();
    return slots.has(person.id)?slots.get(person.id):pose;
  };
  // Owner 2026-12-01: during sex on his bed Palor has a figure of his own, lying in front of the partner.
  const palorScene=()=>{const partner=talk?.character&&(current?.people||[]).find(p=>p.id===talk.character.id),act=partner&&poseFor(partner);
    return talk?.palor_pose&&act?.placement?.kind==='bed_act'?{act,place:palorBedPlacement(act.placement,act,talk.palor_pose)}:null;};
  const palorFigure=()=>{const pose=talk?.palor_pose;return pose&&palorScene()?.place?`<span class="vn-palor-figure" aria-hidden="true"><img class="vn-sprite" data-sprite="${esc(pose.id)}" data-room-pose="${esc(pose.expression)}" data-v="${esc(pose.updated_at||'')}" alt=""></span>`:'';};
  function needsInset(person,pose){
    if(studio||pose)return false;
    if(outfitOf(person)==='sleep'||isCabin(current))return true;
    if(current?.node&&activityAssignments().get(person.id)===null)return true;
    return !recliningFor(person)&&needsSeatedPortrait(person,talk?.location_id===current?.node?.location_id?talk:null,activeRoom(current));
  }
  const sleepBadge=()=>`<span aria-hidden="true">${icon('bed')}</span><strong>${esc(t('play.sleeping'))}</strong>`;
  function figure(person){
    const pose=poseFor(person),pendingHygiene=person.id==='aa0e83d9-5329-4b05-8b40-1418289641d0'&&['9bd672e5-4b8c-4921-bc0b-98f04aacd975','c2e97762-5d76-4bac-b944-dd4fef410176'].includes(current?.node?.location_id)&&/fecske|alsónadrág|alsónemű|zuhanyoz|zuhanyzik|kifárad|falnak dől/iu.test(person.activity||'');
    const inset=needsInset(person,pose),sleeping=outfitOf(person)==='sleep';
    const s=sleeping?pose:inset?null:(pose?.placement?.kind==='bed_plate'?pose:null)||recliningFor(person)||pose||(!pendingHygiene?spriteFor(person):null);
    const needsPortrait=inset||inScene(person)&&['intimate','nude'].includes(outfitOf(person))&&!s;
    const portraitSprite=sleeping?null:inset?reactionPortrait(person,moodFor(person),outfitOf(person),{stage:true}):needsPortrait&&(person.sprites_shirtless?.find(s=>s.expression==='alap')||person.sprites?.find(s=>s.expression==='alap'));
    // In a group talk the one who spoke last steps forward; people outside the talk are dimmed.
    const speaking=groupTalk?[...(talk?.lines||[])].reverse().find(l=>l.speaker==='character')?.speaker_id||null:talkCharacter?.id;
    const inTalk=groupTalk?(talk?.participants||[]).some(x=>x.id===person.id)||speaking===person.id:talkCharacter?.id===person.id;
    return `<button class="vn-figure${inset?' vn-reaction':''}${needsPortrait?' vn-portrait-mode':''}${talkCharacter&&!talkMinimized&&talkChannel==='in_person'?(speaking===person.id?' vn-speaking':inTalk?'':' vn-dim'):''}" data-play-talk="${esc(person.id)}" data-closeup="${closeupActive()?1:0}" data-inspect-person="${esc(person.id)}" title="${esc(person.name+(person.activity?' — '+person.activity:''))}" aria-label="${esc(t('play.inspectPerson',{name:person.name})+' — '+(person.activity||''))}">`
      +(sleeping&&!s?`<span class="vn-card vn-sleep-card">${sleepBadge()}</span>`:s?`<img class="vn-sprite${s.outfit==='intimate'||s.torso_only?' vn-fade':''}" data-sprite="${esc(s.id)}" ${s.outfit==='intimate'&&!s.torso_only&&!pose?.placement?'data-check-length="1"':''} ${s.outfit==='oral'||s.expression==='palor-paros-oralis'?'data-oral="1"':''} ${s.outfit==='oral'||['fekvo-egyuttlet','palor-paros-oralis'].includes(s.expression)?'data-reclining="1"':''} ${s.pose_scale?`data-pose-scale="${esc(s.pose_scale)}"`:''} ${s.portable?'data-portable="1"':pose&&s.id===pose.id&&!pose.outdoor?`data-room-pose="${esc(pose.expression)}"${pose.placement?.movement?' data-movement="'+esc(pose.placement.state)+'"':''}`:''} data-v="${esc(s.updated_at||'')}" data-height="${esc(person.height_cm||'')}" alt="${esc(person.name)}">`:needsPortrait&&portraitSprite?`<span class="vn-card vn-portrait-fallback"><img class="vn-card-photo" data-portrait-sprite="${esc(portraitSprite.id)}" data-v="${esc(portraitSprite.updated_at||'')}" alt="${esc(person.name)}"></span>`:!needsPortrait&&person.stand_in&&!pendingHygiene?standIn(person):`<span class="vn-card">${portrait(person.beach_outfit?{...person,cover_id:null}:person,'vn-card-photo')}</span>`)
      +`<span class="vn-name"${!talkCharacter&&person.personal_decision?.stage>1?' data-returning="1"':''}>${esc(person.name)}</span></button>`;
  }
  // Photo figure for someone without a drawn figure: his own everyday picture, cropped to
  // where he stands in it (when known) and faded at the edges so it sits in the scene.
  function standIn(person){
    return `<span class="vn-standin" data-standin="${esc(person.id)}"><img src="${pic(person.stand_in.media_id,1600)}" alt="${esc(person.name)}" loading="lazy"></span>`;
  }
  // Crop by scaling the picture so his region fills the box (CSSOM: the CSP forbids inline
  // style attributes). Without a known region the whole picture is used.
  function paintStandIns(people){
    for(const el of $$('[data-standin]')){
      const s=people.find(p=>p.id===el.dataset.standin)?.stand_in,im=el.querySelector('img');if(!s||!im)continue;const r=s.region;
      const ratio=r&&s.width&&s.height?(r.width*s.width)/(r.height*s.height):s.width&&s.height?s.width/s.height:0.6;
      el.style.aspectRatio=Math.max(0.35,Math.min(1.2,ratio)).toFixed(3);
      if(r&&r.width>0&&r.height>0)Object.assign(im.style,{width:(100/r.width).toFixed(2)+'%',height:(100/r.height).toFixed(2)+'%',left:(-100*r.x/r.width).toFixed(2)+'%',top:(-100*r.y/r.height).toFixed(2)+'%'});
      else Object.assign(im.style,{width:'100%',height:'100%',left:'0',top:'0',objectFit:'cover'});
    }
  }
  const closeupActive=()=>!studio&&!isCabin(current)&&!!talkCharacter&&!talkMinimized&&talkChannel==='in_person'&&talk?.status!=='closed'&&!(node(current?.node?.id)?.street_stop&&fullStreetScene(talk))&&
    !((isDormRoom(current)||current?.room_scene)&&!photoMode&&talk?.mode!=='intimate')&&!stagePeople().some(person=>{
    const pose=poseFor(person);
    if(needsInset(person,pose)||keepsRoomPose(pose)||pose?.outdoor)return true;
    if(!pose)return false;
    return pose.placement&&(pose.placement.scene||/-nude-(?:flaccid|erect)$/.test(pose.expression))||
      current?.node?.location_id==='3d5d18d7-a722-41fd-99df-9550ad047c09'&&person.id==='c12f1678-d524-42b0-b165-f8634ae1d618';
  });
  const closeupObserver=observeCloseup(()=>{fitStage();if(photoMode)fitPhoto();});
  function figureFallback(el){
    const person=current?.people?.find(p=>p.id===el.closest('[data-play-talk]')?.dataset.playTalk);
    if(!el.isConnected)return;
    if(!person){if(el.closest('.vn-palor-figure'))el.closest('.vn-palor-figure').hidden=true;return;}
    const button=el.closest('[data-play-talk]');
    if(button&&(isCabin(current)||keepsRoomPose(poseFor(person)))){
      button.classList.remove('vn-furniture-pose');
      button.classList.add('vn-reaction','vn-portrait-mode');
    }
    el.parentElement.querySelector('.vn-path-shadow')?.remove();
    const card=document.createElement('span'),sleeping=outfitOf(person)==='sleep';
    card.className=sleeping?'vn-card vn-sleep-card':'vn-card';
    card.innerHTML=sleeping?sleepBadge():portrait(person.beach_outfit?{...person,cover_id:null}:person,'vn-card-photo');
    const image=card.querySelector('img');if(image)image.onerror=()=>{image.remove();card.textContent=person.name;};el.replaceWith(card);fitStage();
  }
  async function paintFigures(){if(studio)return;paintStandIns(current?.people||[]);fitStage();
    await Promise.allSettled($$('[data-sprite]').map(async el=>{
      const url='/api/sprites/'+el.dataset.sprite+(el.dataset.v?'?v='+encodeURIComponent(el.dataset.v):'');
      try{const src=el.hasAttribute('data-room-pose')&&!closeupActive()?url:await cutout(url);if(!src){figureFallback(el);return;}
        const changed=el.getAttribute('src')!==src;
        if(changed){
          const image=new Image();image.src=src;if(!await decodedImage(image)){figureFallback(el);return;}
          if(el.dataset.checkLength)el.classList.toggle('vn-fade',!fullLengthCutout(image.naturalWidth,image.naturalHeight));
        }
        if(el.isConnected){
          el.onload=()=>{fitStage();paintDoors();};el.onerror=()=>figureFallback(el);if(changed)el.src=src;
          if(el.dataset.transition==='1'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){el.animate([{opacity:0},{opacity:1}],{duration:220,easing:'ease-out'});delete el.dataset.transition;}
          if(activeRoom(current)?.panorama&&!isCabin(current)&&!el.classList.contains('vn-fade')){
            let shadow=el.parentElement.querySelector('.vn-path-shadow');
            if(!shadow){shadow=new Image();shadow.alt='';shadow.className='vn-path-shadow';el.before(shadow);}
            shadow.src=src;
          }
          fitStage();
        }
      }catch{figureFallback(el);}
    }));
    await Promise.allSettled($$('[data-portrait-sprite]').map(async el=>{
      const src=await cutout('/api/sprites/'+encodeURIComponent(el.dataset.portraitSprite)+(el.dataset.v?'?v='+encodeURIComponent(el.dataset.v):''));
      if(!el.isConnected)return;
      if(src){el.onerror=()=>figureFallback(el.closest('.vn-card')||el);if(el.getAttribute('src')!==src)el.src=src;}else figureFallback(el.closest('.vn-card')||el);
    }));paintDoors();
  }
  // Keep the same floor marks as Play. Where the exit photographs cover
  // someone's feet, move him a little farther back and reduce his apparent
  // height. Furniture poses must stay registered with their background.
  function fitRouteCast(stage,figs,frame,room){
    const width=stage.clientWidth,height=stage.clientHeight,floor=height-68;
    if(!width||floor<100)return;
    const marks=[];
    for(const f of figs){
      const name=f.querySelector('.vn-name'),body=f.querySelector('.vn-sprite,.vn-standin,.vn-card');
      if(!name||!body)continue;
      // Play also uses top-anchored pose images for outdoor activities.
      // Those can move on the ground. A seated or masked interior pose
      // must keep its exact registration with the furniture.
      const posed=f.classList.contains('vn-furniture-pose');
      const floorPose=posed&&current.node.place_kind==='nature'&&!body.style.clipPath&&!room?.foreground?.length&&
        !keepsRoomPose(poseFor(current.people.find(p=>p.id===f.dataset.playTalk)));
      if(!frame||posed&&!floorPose){
        f.style.setProperty('--route-name-y',posed?'calc(100% + 6px)':(f.clientHeight-body.offsetTop+6)+'px');
        continue;
      }
      const read=k=>parseFloat(f.style.getPropertyValue('--room-actor-'+k));
      const x=read('x'),h=read('height'),w=read('width'),y=read('y')+(posed?h:0);
      if(![x,y,h,w].every(Number.isFinite)||h<=0||w<=0)continue;
      // A panorama intentionally has neighbours beyond the current camera.
      if(room.panorama&&(f.inert||x<0||x>width))continue;
      const ratio=posed?w/h:body.naturalWidth/body.naturalHeight;
      // Floor sprites already had the available space applied at full stature.
      const {y:foot,height:size}=!posed&&body.matches('.vn-sprite')?{y,height:h}:
        fitRoutePoint(y,ratio?Math.min(h,w/ratio):h,height,name.offsetHeight);
      marks.push({f,x,foot,size,ratio:ratio||w/h,label:name.offsetWidth,body,posed});
    }
    marks.sort((a,b)=>a.x-b.x);
    // The bed occupies the left side of some photos. In a crowd allow
    // shoulders to overlap a little before reducing everyone's stature.
    const [start,end]=room?.standingRange?.map(x=>Math.max(0,Math.min(width,frame.dx+x*frame.iw*frame.s)))||[0,width];
    const compact=room?.standingRange&&marks.reduce((sum,m)=>sum+Math.max(m.label,m.size*m.ratio)+20,0)>end-start;
    const gap=compact?5:20;
    const span=m=>Math.max(m.label,m.size*m.ratio*(compact?.78:1))+gap;
    const total=marks.reduce((sum,m)=>sum+span(m),0);
    if(total>end-start){
      const scale=Math.max(.2,(end-start-marks.length*gap)/Math.max(1,total-marks.length*gap));
      for(const m of marks)m.size*=scale;
    }
    // Average the left- and right-biased solutions so a collision is shared
    // equally. Already spaced actors keep their exact authored coordinates.
    let left=start,right=end;
    for(const m of marks){m.lo=Math.max(m.x,left+span(m)/2);left=m.lo+span(m)/2;}
    for(let i=marks.length-1;i>=0;i--){
      const m=marks[i];m.hi=Math.min(m.x,right-span(m)/2);right=m.hi-span(m)/2;
    }
    left=start;
    for(const m of marks){
      m.x=Math.max(left+span(m)/2,(m.lo+m.hi)/2);left=m.x+span(m)/2;
    }
    right=end;
    for(let i=marks.length-1;i>=0;i--){
      const m=marks[i];m.x=Math.min(m.x,right-span(m)/2);right=m.x-span(m)/2;
      const style=m.f.style;
      style.setProperty('--room-actor-x',m.x+'px');
      style.setProperty('--room-actor-y',(m.posed?m.foot-m.size:m.foot)+'px');
      style.setProperty('--room-actor-width',m.size*m.ratio+'px');
      style.setProperty('--room-actor-height',m.size+'px');
      if(m.body.matches('.vn-sprite'))m.body.style.height='100%';
      style.setProperty('--route-name-y',(m.size+6)+'px');
    }
  }
  // A single photo transform is also used by pictureBox for exits and objects.
  // Cache only photo-space positions. Resizing or showing the reply panel must
  // never decide who gets a chair or move a bystander across the room.
  let castLayout;
  function actorShot(vn,figs,room){
    if(studio||doorsEditing||photoMode||!figs.length||current?.image_busy)return null;
    const bg=vn.querySelector('img.vn-bg-current:not([hidden])');
    if(!bg?.naturalWidth||!bg.naturalHeight||!current?.image_id)return null;
    const W=vn.clientWidth,H=vn.clientHeight,iw=bg.naturalWidth,ih=bg.naturalHeight;
    const controls=(figs.length>1&&vn.querySelector('#vn-dialog > .vn-arrival-gesture'))||
      vn.querySelector('#vn-dialog .reply-grid')||vn.querySelector('.vn-form');
    const bottom=Math.max(72,controls?.clientHeight?vn.getBoundingClientRect().bottom-controls.getBoundingClientRect().top+10:0);
    const viewport={W,H,iw,ih,bottom};
    const image=current.image_id,hash=current.image_sha256,actors=[];
    const visible=new Map(stagePeople().map(p=>[p.id,p]));
    let scheduled=false,hasPose=false;
    for(const f of figs){
      const id=f.dataset.playTalk,person=visible.get(id),img=f.querySelector('.vn-sprite');
      if(!person||img?.matches('[data-reclining],[data-oral]'))return null;
      const pose=poseFor(person),binding=person.scheduled_sprite;
      const matched=img?.hasAttribute('data-portable')&&binding?.sprite_id===img.dataset.sprite;
      const aspect=img?.naturalWidth/img?.naturalHeight||pose?.width/pose?.height||.42;
      const actor={id,aspect,sprite:img?.dataset.sprite};
      if(matched){
        if(binding.placement&&(binding.image_id!==image||binding.image_sha256!==hash))return null;
        activityAssignments();
        actor.placement=activityCache.seats.get(id)||
          scheduledMark({...binding,image,hash,expression:pose?.expression});
        if(!actor.placement)return null;
        actor.priority=binding.placement?2:1;
        scheduled=true;
      }else if(img?.hasAttribute('data-room-pose')){
        const mark=pose?.placement||room?.pose;
        if(!mark||mark.scene||mark.kind==='bed_act'||!pose?.width||!pose.height)return null;
        const box=projectRoomPose({iw,ih,dx:0,dy:0,s:1},mark,pose);
        actor.placement={kind:'furniture',x:box.x/iw,top:box.y/ih,foot:(box.y+box.height)/ih};
        actor.fixed=true;actor.aspect=box.width/box.height;
        hasPose=true;
      }else{
        const floor=room?.floor||[];
        const mark=suggestedPlacement({kind:'stand',image,hash,floor});
        const cm=person.height_cm>0?person.height_cm:178;
        const factor=(Number(img?.dataset.poseScale)||1)*cm/178;
        const h=Math.min(mark.foot-.04,(mark.foot-mark.top)*factor);
        const torso=img?.classList.contains('vn-fade');
        actor.placement={...mark,top:mark.foot-h,foot:mark.foot-(torso?h*.36:0)};
        actor.portrait=!img||torso;
      }
      actors.push(actor);
    }
    // Bespoke room sequences, directed close-ups and hand-selected views
    // already have their own fitted projection. Keep those on their path.
    if(!scheduled&&(hasPose||actors.some(a=>a.portrait)||room?.gardony||
      room?.movement||room?.photoScale===false||isCabin(current)||selectedRoomView(current)!=='wide'||
      figs.length===1&&(room?.panorama||room?.dorm||room?.featured||vn.classList.contains('vn-closeup'))||
      current.node.street_stop||talk?.mode==='intimate'))return null;
    const key=JSON.stringify([image,hash,iw,ih,room?.floor,room?.walkable,actors]);
    if(castLayout?.key!==key){
      const placed=placeCast(actors,room?.floor,iw,ih,hash,room?.walkable);
      if(!placed)return null;
      castLayout={key,placed};
    }
    const placed=castLayout.placed;
    const shot=castFrame({...viewport,placed});
    if(!shot)return null;
    if(scheduled&&actors.length===1){
      // Keep the workshop preview in exact agreement for a single figure.
      const a=actors[0],solo=planFrame({...viewport,aspect:a.aspect,placement:a.placement});
      if(solo&&solo.actorY>=0&&solo.actorY+solo.height<=H-bottom+2&&
        solo.actorX>=solo.height*a.aspect/2&&solo.actorX+solo.height*a.aspect/2<=W){
        return {...solo,scheduled,boxes:new Map([[a.id,{...solo,width:solo.height*a.aspect,depth:1}]])};
      }
    }
    return {...shot,scheduled};
  }
  function paintForeground(vn,stage,room,frame,insets){
    let layer=vn.querySelector('.vn-foreground');
    if(!frame||!room?.foreground?.length){layer?.remove();return;}
    if(!layer){
      layer=document.createElement('div');layer.className='vn-foreground';layer.setAttribute('aria-hidden','true');
    }
    const parent=insets.length?stage:vn;
    if(layer.parentElement!==parent)parent.append(layer);
    layer.replaceChildren();
    for(const polygon of room.foreground){
      const image=new Image();image.src=vn.querySelector('img.vn-bg-current')?.src||'';
      Object.assign(image.style,{position:'absolute',left:frame.dx+'px',top:frame.dy+'px',
        width:frame.iw*frame.s+'px',height:frame.ih*frame.s+'px',
        clipPath:'polygon('+polygon.map(([x,y])=>x*100+'% '+y*100+'%').join(',')+')'});
      layer.append(image);
    }
  }
  // Shrinks all figures together when they do not fit beside each other (CSS var --fit).
  function fitStage(){
    const stage=$('.vn-stage');if(!stage)return;const figs=[...stage.querySelectorAll('.vn-figure:not(.vn-reaction)')];
    const vn=stage.closest('.vn'),close=closeupActive();
    vn?.classList.toggle('vn-closeup',close);
    vn?.classList.toggle('vn-conversation',!!talkCharacter&&!talkMinimized&&talkChannel==='in_person');
    const routeCast=figs.length&&!isCabin(current)&&!studio&&!doorsEditing&&!photoMode&&!close&&(!talkCharacter||talkMinimized)
      &&vn?.classList.contains('vn-photo-routes')&&matchMedia('(min-width:900px)').matches;
    stage.classList.toggle('vn-route-cast',!!routeCast);
    // The lying scene figures face left in their files; flipped, his head is on the right (owner 2026-12-01).
    {const scenePose=close?null:stagePeople().map(p=>poseFor(p)).find(p=>p?.placement?.scene);vn?.classList.toggle('vn-scene-head-right',!!(scenePose?.placement.headRight??scenePose?.placement.flip));}
    const room=stageRoom();
    const anchored=room&&!close&&!studio&&!photoMode&&(room.gardony||stagePeople().some(p=>keepsRoomPose(poseFor(p))));
    if(!anchored&&vn?.hasAttribute('data-fixed-stage')){
      vn.style.removeProperty('max-height');
      vn.removeAttribute('data-fixed-stage');
    }
    if(anchored||vn?.classList.contains('vn-conversation')){
      const viewport=window.visualViewport;
      const available=Math.max(180,(viewport?viewport.height+viewport.offsetTop:innerHeight)-vn.getBoundingClientRect().top-(anchored?16:8))+'px';
      // The toolbar may take space away, but a greeting must not enlarge the
      // original photograph or move the supports down the screen.
      if(anchored){
        vn.setAttribute('data-fixed-stage','');
        vn.style.maxHeight=available;
        const form=vn.querySelector('.vn-form');
        if(form)vn.style.setProperty('--fixed-controls',Math.ceil(vn.getBoundingClientRect().bottom-form.getBoundingClientRect().top)+'px');
      }
      vn.style.setProperty('--conversation-height',anchored?'min(100vh - 92px, '+available+')':available);
    }
    closeupObserver.sync(vn?.classList.contains('vn-conversation')||figs.length>1?vn:null);
    if(vn?.dataset.placeId!==current?.node?.id)return;
    const insets=[...stage.querySelectorAll('.vn-reaction')];
    stage.classList.toggle('vn-insets-only',insets.length>0&&!figs.length);
    if(insets.length){
      const crowd=figs.some(f=>activitySlotPose(poseFor(current.people.find(p=>p.id===f.dataset.playTalk))));
      arrangePortraits(stage,vn,insets,crowd);
    }
    lightStage(stage,{room,close,skip:studio||doorsEditing||photoMode||isCabin(current)});
    syncAtmosphere(stage,{place:current,room,close,people:stagePeople(),
      talking:!!talkCharacter&&!talkMinimized&&talkChannel==='in_person',skip:studio||doorsEditing||photoMode||isCabin(current),
      refresh:()=>{fitStage();paintDoors();}});
    syncDormProp(vn,current,room?.dorm&&!close&&!photoMode);
    syncRoomProp(vn,current,!!room?.featured&&!close&&!studio&&!doorsEditing&&!photoMode);
    vn?.classList.toggle('vn-panorama',!!room?.panorama&&!close);
    for(const f of figs){f.inert=false;const image=f.querySelector('.vn-sprite');if(image?.style.clipPath)image.style.clipPath='';}
    const shot=actorShot(vn,figs,room);
    vn.classList.toggle('vn-cast-shot',!!shot);
    vn.classList.toggle('vn-group-shot',!!shot&&figs.length>1);
    vn.classList.toggle('vn-scheduled-shot',!!shot?.scheduled);
    vn.classList.toggle('vn-bench-shot',!!shot&&[...shot.boxes.values()].some(p=>p.seated));
    if(shot){
      vn.classList.add('vn-room-camera');
      stage.classList.remove('vn-room-stage');
      const {dx,dy,iw,ih,s,W,H}=shot;
      for(const [key,n] of Object.entries({'room-camera-x':dx,'room-camera-y':dy,
        'room-camera-width':iw*s,'room-camera-height':ih*s}))vn.style.setProperty('--'+key,n+'px');
      // Continue the same defocused backdrop behind any exposed photo edges.
      const margins=dx>.5||dy>.5||dx+iw*s<W-.5||dy+ih*s<H-.5;
      vn.classList.toggle('vn-cast-margins',margins);
      if(margins)vn.style.setProperty('--cast-fill','url("'+vn.querySelector('img.vn-bg-current').src+'")');
      paintForeground(vn,stage,room,shot,insets);
      for(const f of figs){
        const id=f.dataset.playTalk,b=shot.boxes.get(id),img=f.querySelector('.vn-sprite');
        const pose=img?.hasAttribute('data-room-pose')?poseFor(current.people.find(p=>p.id===id)):null;
        f.classList.toggle('vn-furniture-pose',!!pose);
        f.classList.toggle('vn-seat-contact',b.seated);
        f.style.translate='';
        for(const [k,n] of Object.entries({x:b.actorX,y:b.actorY,height:b.height,width:b.width}))
          f.style.setProperty('--shot-'+k,n+'px');
        f.style.setProperty('--shot-hip',b.hip*100+'%');
        f.style.setProperty('--shot-depth',b.depth);
        f.style.setProperty('--route-name-y',(b.height+4)+'px');
        if(img){
          img.style.height='100%';
          img.style.transform=pose?.placement?.flip?'scaleX(-1)':'';
          img.style.clipPath=pose?poseOcclusion(shot,{x:b.actorX,y:b.actorY,width:b.width,height:b.height},
            pose.placement?.occlusion,pose.placement?.flip):'';
        }
      }
      return;
    }
    vn.classList.remove('vn-cast-margins');
    if(close){
      vn.classList.remove('vn-room-camera');stage.classList.remove('vn-room-stage');
      // Owner 2026-12-01: a sex close-up keeps his surroundings: the photo is aimed at his bed.
      if(room?.views?.bed&&figs.some(f=>f.querySelector('.vn-sprite[data-reclining]'))){const aim=pictureBox();if(aim){vn.classList.add('vn-room-camera');
        vn.style.setProperty('--room-camera-x',aim.dx+'px');vn.style.setProperty('--room-camera-y',aim.dy+'px');vn.style.setProperty('--room-camera-width',aim.iw*aim.s+'px');vn.style.setProperty('--room-camera-height',aim.ih*aim.s+'px');}}
      vn.querySelector('.vn-foreground')?.remove();
      // Waist-up portraits need their lower edge above the reply buttons.
      // Full figures can still extend behind the buttons to the composer.
      // Handheld props and seats can extend down to the feet.
      const fullAction='.vn-sprite[data-portable]';
      const replies=figs.some(f=>f.querySelector('.vn-sprite.vn-fade,'+fullAction))&&vn.querySelector('#vn-dialog .reply-grid');
      const controls=replies?.clientHeight?replies:vn.querySelector('.vn-form'),sceneRect=vn.getBoundingClientRect();
      const reserved=Math.ceil(controls?Math.max(0,sceneRect.bottom-controls.getBoundingClientRect().top):vn.querySelector('#vn-dialog')?.getBoundingClientRect().height||0);
      vn.style.setProperty('--conversation-bottom',reserved+'px');
      const portraits=figs.filter(f=>f.classList.contains('vn-portrait-mode'));
      stage.style.setProperty('--portrait-count',String(Math.max(1,portraits.length)));
      portraits.forEach((f,index)=>f.style.setProperty('--portrait-index',String(index)));
      const figureIds=figs.map(f=>f.dataset.playTalk);
      for(const [index,f] of figs.entries()){
        f.classList.remove('vn-furniture-pose');f.style.translate='';
        const image=f.querySelector('.vn-sprite'),body=image||f.querySelector('.vn-standin,.vn-card');
        const source=image||body?.querySelector('img');
        const movable=image&&!image.dataset.roomPose&&!image.dataset.portable&&!image.dataset.reclining&&!image.dataset.oral&&
          !(Number(image.dataset.poseScale)<.8)&&!photoMode;
        const box=closeupFrame({width:stage.clientWidth,height:stage.clientHeight,
          scene:movable?talk?.scene_state:null,figureIds,
          imageWidth:source?.naturalWidth,imageHeight:source?.naturalHeight,count:figs.length,index,portrait:!image||image.matches(fullAction)||image.classList.contains('vn-fade')||Boolean(image.dataset.reclining)||Number(image.dataset.poseScale)<.8});
        if(image?.dataset.oral)box.y=Math.max(12,stage.clientHeight-box.height);
        for(const [key,value] of Object.entries(box))f.style.setProperty('--closeup-'+key,value+'px');
        if(image){image.style.height='100%';image.style.transform=poseFor(current.people.find(p=>p.id===f.dataset.playTalk))?.placement?.flip?'scaleX(-1)':'';}
      }
      return;
    }
    const frame=room?pictureBox():null;
    const shownPeople=(current?.people||[]).filter(p=>room?.gardony||figs.some(f=>f.dataset.playTalk===p.id));
    const points=frame?(gardonyFigures(frame,room,shownPeople,new Map(shownPeople.map(p=>[p.id,poseFor(p)||spriteFor(p)])),talk?.entry_pose)||roomFigures(frame,room,figs.map(f=>f.dataset.playTalk),
      new Map((current?.people||[]).map(p=>[p.id,p.height_cm])))):null;
    vn?.classList.toggle('vn-room-camera',!!frame);
    stage.classList.toggle('vn-room-stage',!!points?.size);
    if(vn&&frame){
      vn.style.setProperty('--room-camera-x',frame.dx+'px');
      vn.style.setProperty('--room-camera-y',frame.dy+'px');
      vn.style.setProperty('--room-camera-width',frame.iw*frame.s+'px');
      vn.style.setProperty('--room-camera-height',frame.ih*frame.s+'px');
    }
    paintForeground(vn,stage,room,figs.length?frame:null,insets);
    const palorEl=stage.querySelector('.vn-palor-figure'),palorAt=palorEl&&frame&&!close?palorScene():null;
    if(palorEl){palorEl.hidden=!palorAt?.place;if(palorAt?.place){const box=projectRoomPose(frame,palorAt.place,talk.palor_pose);for(const [k,v] of Object.entries(box))palorEl.style.setProperty('--room-actor-'+k,v+'px');
      palorEl.style.setProperty('--room-actor-depth','2');const img=palorEl.querySelector('.vn-sprite');if(img)img.style.transform=palorAt.place.flip?'scaleX(-1)':'';}}
    if(points?.size){
      for(const f of figs){
        const p=points.get(f.dataset.playTalk);
        const sprite=f.querySelector('.vn-sprite');
        const pose=sprite?.hasAttribute('data-room-pose')?poseFor(current.people.find(c=>c.id===f.dataset.playTalk)):null;
        if(pose){
          const box=projectRoomPose(frame,pose.placement||room.pose,pose);
          f.classList.add('vn-furniture-pose');
          f.inert=false;
          sprite.style.clipPath=poseOcclusion(frame,box,pose.placement?.occlusion,pose.placement?.flip);
          sprite.style.transform=pose.placement?.flip?'scaleX(-1)':'';
          sprite.style.height='100%';
          for(const [k,v] of Object.entries(box))f.style.setProperty('--room-actor-'+k,v+'px');
          f.style.setProperty('--room-actor-depth',room.gardony?Math.round((box.y+box.height-frame.dy)/(frame.ih*frame.s)*1000):String(pose.placement?.depth||1));
          f.style.translate='';
          continue;
        }
        f.classList.remove('vn-furniture-pose');
        f.inert=false;
        let box={x:p.x,y:p.y,height:p.height,width:p.maxWidth};
        if(sprite){
          sprite.style.transform='';sprite.style.clipPath='';sprite.style.height='100%';
          const point=routeCast?{...p,...fitRoutePoint(p.y,p.height,frame.H,f.querySelector('.vn-name').offsetHeight)}:p;
          // A free-standing figure can use his natural width. Respect reserved
          // gaps beside furniture, as well as dedicated panorama placements.
          const poseScale=Number(sprite.dataset.poseScale);
          const reserved=room.activityFloor?.has(f.dataset.playTalk)||room.panorama&&!poseScale;
          box=floorSpriteBox(point,{ratio:sprite.naturalWidth/sprite.naturalHeight,
            waistUp:sprite.classList.contains('vn-fade'),poseScale,widthLimit:reserved?p.maxWidth:frame.W*.95,
            screenWidth:room.panorama||reserved?null:frame.W});
        }
        f.style.setProperty('--room-actor-x',box.x+'px');f.style.setProperty('--room-actor-y',box.y+'px');
        f.style.setProperty('--room-actor-height',box.height+'px');f.style.setProperty('--room-actor-width',box.width+'px');
        f.style.setProperty('--room-actor-depth',p.depth);
        if(room.panorama)f.inert=p.x+p.maxWidth/2<=0||p.x-p.maxWidth/2>=frame.W||p.y<=0||p.y-p.height>=frame.H;
        f.style.translate='';
      }
      if(routeCast)fitRouteCast(stage,figs,frame,room);
      return;
    }
    if(!figs.length)return;
    const bg=vn.querySelector('img.vn-bg-current:not([hidden])');
    const photoHeight=bg?.naturalWidth?Math.max(vn.clientHeight,vn.clientWidth*bg.naturalHeight/bg.naturalWidth):0;
    const availableHeight=stage.clientHeight;
    for(const f of figs){
      const image=f.querySelector('.vn-sprite');if(!image)continue;
      const fraction=stageHeightFraction(availableHeight,photoHeight,Number(image.dataset.height));
      image.style.height=image.classList.contains('vn-fade')?'':(100*fraction*(Number(image.dataset.poseScale)||1)).toFixed(1)+'%';
    }
    // Measured at full size (reading the boxes forces the layout), then shrunk in one step.
    stage.style.setProperty('--fit','1');
    // The gaps (a % of the stage) do not shrink with the figures: only the figures' share scales.
    const cs=getComputedStyle(stage),avail=stage.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
    const widths=figs.reduce((s,f)=>s+f.offsetWidth,0),span=figs.at(-1).getBoundingClientRect().right-figs[0].getBoundingClientRect().left,gaps=Math.max(0,span-widths);
    stage.style.setProperty('--fit',span>avail&&widths>0?Math.max(0.4,(avail-gaps)/widths*0.98).toFixed(3):'1');
    if(routeCast)fitRouteCast(stage,figs,null,null);
    dodgeDoors();
  }
  // Nobody stands on a door or exit tag (owner, 2026-11-22): a figure whose body sits under a tag
  // is nudged sideways to the nearest free spot. Presentation only; reset when the tags are gone.
  function dodgeDoors(){
    const figs=$$('.vn-stage .vn-figure:not(.vn-reaction)'),vn=$('.vn');if(!figs.length||!vn)return;
    for(const f of figs)f.style.translate='';
    if(vn.querySelector('.vn-room-stage'))return;
    const tags=$$('#vn-doors button');if(!tags.length)return;
    const vr=vn.getBoundingClientRect(),spans=tags.map(b=>{const r=b.getBoundingClientRect();return {l:r.left-10,r:r.right+10,t:r.top,b:r.bottom};});
    const placed=[];
    for(const f of figs){
      const body=f.querySelector('.vn-sprite,.vn-standin,.vn-card')||f,r=body.getBoundingClientRect();if(!r.width)continue;
      const hits=(d,x=r)=>spans.some(k=>x.right+d>k.l&&x.left+d<k.r&&x.bottom>k.t&&x.top<k.b);
      const clash=d=>placed.some(q=>r.right+d>q.left+12&&r.left+d<q.right-12);
      let best=null;
      if(!hits(0)&&!clash(0)){placed.push({left:r.left,right:r.right});continue;}
      for(const k of spans)for(const d of [k.l-r.right-1,k.r-r.left+1]){
        if(r.left+d<vr.left+8||r.right+d>vr.right-8||hits(d)||clash(d))continue;
        if(best===null||Math.abs(d)<Math.abs(best))best=d;}
      const d=best??0;if(d)f.style.translate=d.toFixed(0)+'px 0';
      placed.push({left:r.left+d,right:r.right+d});
    }
  }
  async function showPlace(p){
    if(studio){placeTools=true;doorsEditing=true;}
    if(!studio&&synced&&document.body.classList.contains('play-mode'))
      sound.scene(p.node.id===data.node_id?p.node.ambience:null,p.node.location_id||p.node.id,data.clock.slot_index);
    const street=!studio&&node(p.node.id)?.street_stop;
    // No usable backdrop: a calm placeholder in the colours of the place's kind, with its icon.
    const kind=p.node.place_kind||'place',room=activeRoom(p);
    const roomView=room&&selectedRoomView(p),focus=room&&Object.hasOwn(room.views,roomView)?roomView:'wide';
    const viewLabel=t(room?.panorama?'play.roomView.trails':'play.roomView.label');
    const soloHere=!studio&&p.node.location_id&&p.node.id===data.node_id;
    const soloResult=soloHere?p.soloResult:null;
    const html=`<div class="vn vn-sky-${data.clock.slot_index}"><div class="vn-bg vn-bg-empty vn-tone-${esc(kind)}" aria-hidden="true"><span>${KIND_ICON[kind]||'⌖'}</span></div><div class="vn-shade play-shade"></div>
      <div class="vn-info"><div class="vn-title-row"><h2 class="vn-title" tabindex="0">${esc(street?streetTitle(node(p.node.id)):label(p.node))}</h2>
        ${street?`<button type="button" class="vn-town-plan">${icon('map')} Településtérkép</button>`:''}
        ${studio?`<button type="button" class="vn-place-tools-btn" id="vn-place-tools" aria-expanded="${placeTools}" title="${esc(t('play.toolsTitle'))}">${placeTools?'✕':'⋯'} ${t('play.tools')}</button>`:''}</div>
        ${soloResult?`<p class="vn-solo-result" role="status">${esc(t('play.soloActivityElapsed',{minutes:soloResult.activity.completed_minutes}))}${soloResult.encounter?' '+esc(t({glimpse:'play.soloActivityGlimpse',recognition:'play.soloActivityRecognition',stop:'play.soloActivityStop'}[soloResult.encounter.beat]||'play.soloActivityEncounter',{name:soloResult.encounter.name})):''}</p>`:''}
        ${room&&Object.keys(room.views).length?`<details class="vn-room-options"><summary>${esc(viewLabel)}</summary><div class="vn-room-views" role="group" aria-label="${esc(viewLabel)}">${['wide',...Object.keys(room.views)].map(view=>`<button type="button" data-room-view="${view}" aria-pressed="${view===focus}">${esc(t('play.roomView.'+(room.panorama&&view==='wide'?'panorama':view)))}</button>`).join('')}</div></details>`:''}
        ${p.node.location_id&&p.image_id&&!p.image_busy?'<details class="vn-room-options"><summary>Megjelenés szerkesztése</summary><button type="button" id="vn-calibration">Figurák illesztése</button></details>':''}
        ${p.node.kind_label?`<p class="vn-kind">${esc(p.place_life?.category||p.node.kind_label)}${p.town&&p.town!==label(p.node)?` · ${esc(p.town)}`:''}${p.place_life?' · '+esc(p.place_life.hours||t('play.closedToday')):''}</p>`:''}
        ${!studio&&p.side_game_title?`<p class="vn-game-hint">${esc(p.side_game_title)} · Szólíts meg valakit!</p>`:''}
        ${!street&&p.inside?.length?`<p class="vn-kind vn-inside">${esc(t('play.insideHere',{list:p.inside.map(x=>x.name+' – '+x.room).join(', ')}))}</p>`:''}
        ${p.branches?.length?`<div class="play-children"><small>${t('play.branches')}</small>${p.branches.map(b=>`<button data-play-place="${esc(b.id)}">${esc(b.short_name)} · ${esc(b.town)}</button>`).join('')}</div>`:''}
        ${itemsRow()}
        <div class="vn-place-tools"${studio&&placeTools?'':' hidden'}>
          <div class="play-items"><button data-item-add="item" class="subtle">${t('play.addItem')}</button>${(data?.items||[]).some(i=>i.kind==='vehicle')?'':`<button data-item-add="vehicle" class="subtle">${t('play.addVehicle')}</button>`}</div>
          ${p.node.location_id?`<div class="play-upload-row"><button type="button" class="play-upload" id="play-generate-background">${t('play.makeBackground')}</button><button type="button" class="play-upload" id="play-bg-prompt">📋 ${t('play.bgPrompt')}</button><label class="play-upload">${t('play.uploadBackground')}<input type="file" accept="image/png,image/jpeg" id="play-upload" hidden></label>${!p.image_id||p.image_busy?`<small>${t('play.noBackground')}</small>`:''}</div>`:''}
          <span class="play-top-actions"><button type="button" class="subtle" id="vn-notes">${t('play.notes')}</button>${doorsEditing?`<button type="button" class="primary" id="vn-doors-save">${t('play.doorsSave')}</button><button type="button" class="subtle" id="vn-doors-reset">${t('play.doorsReset')}</button><button type="button" class="subtle" id="vn-doors-cancel">${t('common.cancel')}</button>`:`<button type="button" class="subtle" id="vn-doors-edit">🚪 ${t('play.doorsEdit')}</button>`}</span></div></div>
      <div class="vn-trucks" id="vn-trucks"></div>
      <div class="vn-doors" id="vn-doors"></div>
      <div class="vn-stage">${conversationStagePeople(p.people,{talk,talkCharacter,groupTalk,talkChannel,talkMinimized}).map(figure).join('')}${palorFigure()}</div>
      <div class="vn-dialog vn-establish" id="vn-dialog"></div></div>`;
    if(!await updateScene($('#play-body'),html,{placeId:p.node.id,imageUrl:placeBackdrop(p),busy:p.image_busy}))return;
    const scene=$('.vn');
    const plan=scene.querySelector('.vn-town-plan');
    if(plan)plan.onclick=wrap(()=>browseMap(p.node.street_section?p.node.parent_id:p.node.id));
    scene.classList.toggle('vn-photo-routes',desktopRoutes());
    scene.classList.toggle('vn-night-art',data.clock.slot_index===3&&!!p.night_image);
    if(room?.panorama)scene.style.setProperty('--panorama-image',`url("${placeBackdrop(p)}")`);
    else scene.style.removeProperty('--panorama-image');
    for(const b of $$('.vn [data-room-view]'))b.onclick=()=>changeRoomView(p,b.dataset.roomView);
    if($('#vn-calibration'))$('#vn-calibration').onclick=wrap(()=>openRoomCalibration({place:p,room:calibratedRoom(p),people:p.people,api,imageUrl:pic(p.image_id,1600),onSaved:()=>openPlace(p.node.id)}));
    // A missing or unreadable picture never leaves a broken icon in the scene.
    for(const im of $$('.vn img:not(.vn-bg)'))im.onerror=()=>{if(im.matches('[data-sprite]'))figureFallback(im);else{im.hidden=true;im.closest('button')?.setAttribute('data-image-missing','true');}};
    paintFigures();
    for(const b of $$('#play-body [data-play-place]'))b.onclick=wrap(()=>openPlace(b.dataset.playPlace));
    // Free fallback: an image saved from the Grok app (or any own picture) for this place.
    if($('#play-generate-background'))$('#play-generate-background').onclick=wrap(()=>openAssetGeneration({kind:'background',targetId:p.node.location_id,time:data.clock.slot_index===3?'ejjel':data.clock.slot_index===2?'este':'nappal',api,onSaved:()=>openPlace(p.node.id)}));
    if($('#play-bg-prompt'))$('#play-bg-prompt').onclick=wrap(async()=>{const r=await api('/api/play/prompts?'+new URLSearchParams({location_id:p.node.location_id}));await navigator.clipboard.writeText(r.background.base+'\n\n'+r.background.evening+'\n\n'+r.background.night+'\n\nMentés: '+r.background.save_as);toast(t('play.promptCopied'));});
    if($('#play-upload'))$('#play-upload').onchange=wrap(async e=>{
      const file=e.target.files[0];if(!file)return;if(file.size>20*1024*1024)throw Error(t('play.tooLarge'));
      const progress=uploadProgress(e.target);e.target.disabled=true;try{await uploadImage({url:'/api/backgrounds/upload',file,fields:{location_id:p.node.location_id},onProgress:progress.update});toast(t('play.uploaded'));await openPlace(p.node.id);}finally{progress.close();e.target.disabled=false;e.target.value='';}
    });
    for(const b of $$('[data-play-talk]'))b.onclick=()=>inspectPerson(p.people.find(x=>x.id===b.dataset.playTalk));
    // Door markers: drawn once the backdrop's size is known (and again on resize).
    // Doors appear once the background picture has its size, at their final spot (no jump).
    const bgImg=$('.vn > img.vn-bg-current');if(bgImg&&!bgImg.hidden&&!bgImg.complete){bgImg.addEventListener('load',()=>{fitStage();paintDoors();},{once:true});bgImg.addEventListener('error',()=>paintDoors(true),{once:true});}else paintDoors();
    if($('#vn-notes'))$('#vn-notes').onclick=wrap(()=>openNotes(p));
    if($('#vn-doors-edit'))$('#vn-doors-edit').onclick=()=>{doorsEditing=true;placeTools=true;showPlace(current);};
    if($('#vn-doors-cancel'))$('#vn-doors-cancel').onclick=wrap(finishDoorEdit);
    if($('#vn-doors-save'))$('#vn-doors-save').onclick=wrap(async()=>{await saveDoors();return finishDoorEdit();});
    if($('#vn-doors-reset'))$('#vn-doors-reset').onclick=wrap(async()=>{const r=await api('/api/play/room-exits/'+encodeURIComponent(current.node.id),{exits:{},replace:true});current.room_exits=r.saved;current.physical_exits=[...r.neighbours,...(current.physical_exits||[]).filter(e=>node(e.id)?.place_kind==='vehicle')];return finishDoorEdit();});
    if($('#vn-place-tools'))$('#vn-place-tools').onclick=()=>{placeTools=!placeTools;$('.vn-place-tools').hidden=!placeTools;$('#vn-place-tools').setAttribute('aria-expanded',String(placeTools));$('#vn-place-tools').textContent=(placeTools?'✕ ':'⋯ ')+t('play.tools');};
    // Touch screens: a tap on the title shows the small place details (hover elsewhere).
    const title=$('.vn-title'),info=$('.vn-info');
    const toggleDetails=()=>{const open=info.classList.toggle('vn-show-kind');title.setAttribute('aria-expanded',String(open));paintDoors();};
    title.onclick=toggleDetails;title.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleDetails();}};
    title.setAttribute('role','button');title.setAttribute('aria-expanded',String(info.classList.contains('vn-show-kind')));
    for(const menu of info.querySelectorAll('details'))menu.ontoggle=()=>paintDoors();
    for(const b of $$('[data-item-add]'))b.onclick=wrap(async()=>{const name=await askText(t(b.dataset.itemAdd==='vehicle'?'play.vehicleName':'play.itemName'));if(!name?.trim())return;await api('/api/play/items',{name,kind:b.dataset.itemAdd});await render(root);});
    for(const b of $$('[data-item-take],[data-item-drop]'))b.onclick=wrap(async()=>{if(b.disabled)return;b.disabled=true;try{if(b.dataset.itemDrop&&!await undoWindow(t('modal.putDown'),{key:'drop:'+b.dataset.itemDrop}))return;await api('/api/play/items/'+(b.dataset.itemTake||b.dataset.itemDrop),{action:b.dataset.itemTake?'take':'drop'});await render(root);}finally{b.disabled=false;}});
    renderTalk();
  }
  async function startSoloActivity(place,activityId,button){
    const stillHere=()=>synced&&mode==='place'&&current===place&&place.node.id===data.node_id&&!talkCharacter&&!busy&&!travelling;
    if(soloActivityPending||!stillHere()||!place.solo_activities?.some(a=>a.id===activityId))return;
    const focused=document.activeElement===button;
    soloActivityPending=true;
    for(const marker of $$('[data-solo-activity]'))marker.disabled=true;
    try{
      const locationId=place.node.location_id,key=JSON.stringify([locationId,activityId]);
      const pending=soloActivityIntents.get(key);
      const requestId=pending?.id||crypto.randomUUID();
      let result;
      try{
        result=await api('/api/play/solo-activity',{activity_id:activityId,location_id:locationId,request_id:requestId});
        soloActivityIntents.delete(key);
        pending?.notice?.remove();
      }catch(error){
        pending?.notice?.remove();
        if(error.uncertain||error.status>=500){
          soloActivityIntents.set(key,{id:requestId,notice:toast(error.message,true)});
          return;
        }
        soloActivityIntents.delete(key);
        if(error.status===409&&stillHere()){
          const fresh=await api('/api/play/place/'+encodeURIComponent(place.node.id)).catch(()=>null);
          if(fresh&&stillHere()){
            current=fresh;
            if(arrival.of===place)arrival.of=current;
            await render(root);
          }
        }
        throw error;
      }
      if(!stillHere())return;
      const merged=mergeState(result.state);
      if(!merged)data.clock=result.clock;
      current={...result.place,soloResult:{activity:result.activity,encounter:result.encounter}};
      if(arrival.of===place)arrival.of=current;
      await render(root,{reuse:merged});
    }finally{
      soloActivityPending=false;
      for(const marker of $$('[data-solo-activity]'))marker.disabled=false;
      if(synced&&mode==='place'&&current?.node.id===place.node.id){
        const next=$$('[data-solo-activity]').find(b=>b.dataset.soloActivity===activityId);
        if(focused&&!talkCharacter)(next||$('.vn-title'))?.focus({preventScroll:true});
      }
    }
  }
  // The owner's corrections for a character (2026-11-15): written during play, they apply at once
  // to the character's next replies (server: play_director_notes) and can be withdrawn here.
  async function openNotes(p){
    const who=new Map();if(talkCharacter?.id)who.set(talkCharacter.id,talkCharacter.name);for(const x of p.people||[])who.set(x.id,x.name);
    if(!who.size){toast(t('play.notesNobody'));return;}
    $('.play-notes')?.remove();
    const box=document.createElement('div');box.className='play-album play-notes';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
    let cid=talkCharacter?.id&&who.has(talkCharacter.id)?talkCharacter.id:[...who.keys()][0];
    const close=()=>{box.remove();document.removeEventListener('keydown',onKey);};
    const onKey=e=>{if(e.key==='Escape')close();};document.addEventListener('keydown',onKey);
    const draw=async()=>{
      const {notes}=await api('/api/play/notes/'+encodeURIComponent(cid));
      box.setAttribute('aria-label',t('play.notesTitle',{name:who.get(cid)}));
      box.innerHTML=`<div class="play-album-inner"><header><b>${esc(t('play.notesTitle',{name:who.get(cid)}))}</b><button type="button" class="subtle" data-notes-close aria-label="${esc(t('common.closeDialog'))}">✕</button></header>
        <p class="muted">${esc(t('play.notesLead'))}</p>
        ${who.size>1?`<label>${esc(t('play.notesWho'))} <select id="play-notes-who">${[...who].map(([id,name])=>`<option value="${esc(id)}"${id===cid?' selected':''}>${esc(name)}</option>`).join('')}</select></label>`:''}
        <label for="play-notes-text">${esc(t('play.notes'))}</label><textarea id="play-notes-text" rows="3" maxlength="600" placeholder="${esc(t('play.notesPlaceholder'))}"></textarea>
        <p><button type="button" class="primary" id="play-notes-add">${esc(t('play.notesAdd'))}</button></p>
        ${notes.length?`<ul class="play-notes-list">${notes.map(n=>`<li><span>${esc(n.text)}</span> <small class="muted">${esc(new Date(n.created_at).toLocaleString('hu-HU'))}</small> <button type="button" class="subtle" data-note-withdraw="${esc(n.id)}">${esc(t('play.notesWithdraw'))}</button></li>`).join('')}</ul>`:`<p class="muted">${esc(t('play.notesNone'))}</p>`}</div>`;
      box.querySelector('[data-notes-close]').onclick=close;
      box.querySelector('#play-notes-who')?.addEventListener('change',e=>{cid=e.target.value;draw().catch(err=>toast(err.message,true));});
      box.querySelector('#play-notes-add').onclick=wrap(async()=>{const text=box.querySelector('#play-notes-text').value.trim();if(!text)return;await api('/api/play/notes',{character_id:cid,text});toast(t('play.notesSaved'));await draw();});
      for(const b of box.querySelectorAll('[data-note-withdraw]'))b.onclick=wrap(async()=>{await api('/api/play/notes/'+encodeURIComponent(b.dataset.noteWithdraw),undefined,'DELETE');await draw();});
      box.querySelector('#play-notes-text').focus();
    };
    box.onclick=e=>{if(e.target===box)close();};
    document.body.appendChild(box);focusOverlay(box,close);await draw();
  }
  // Palor's bag and the things left in this building (a car is shown in the top bar).
  // Shown only when there is something to show; adding things is under "Eszközök".
  let placeTools=false;
  function itemsRow(){
    const items=data?.items||[],carried=items.filter(i=>i.carried),left=items.filter(i=>!i.carried&&i.here&&i.kind==='item');
    if(!carried.length&&!left.length)return '';
    return `<div class="play-items">${carried.length?`<small>🎒 ${t('play.bag')}</small>${carried.map(i=>`<button data-item-drop="${esc(i.id)}" title="${esc(t('play.drop'))}">${esc(i.name)} ⤓</button>`).join('')}`:''}
      ${left.length?`<small>${t('play.itemsHere')}</small>${left.map(i=>`<button data-item-take="${esc(i.id)}" title="${esc(t('play.take'))}">${esc(i.name)} ⤒</button>`).join('')}`:''}</div>`;
  }
  function refreshStage(){
    if(mode!=='place'||!current)return;
    const stage=$('.vn-stage');if(!stage)return;
    const previous=new Map([...stage.querySelectorAll('[data-play-talk]')].map(f=>[f.dataset.playTalk,f.querySelector('[data-sprite]')?.dataset.sprite||null]));
    const next=document.createElement('div');next.innerHTML=stagePeople().map(figure).join('')+palorFigure();
    stage.classList.add('vn-settled');syncStageFigures(stage,next);
    for(const b of $$('.vn-stage [data-play-talk]')){
      b.onclick=()=>inspectPerson(current.people.find(x=>x.id===b.dataset.playTalk));
      const image=b.querySelector('[data-sprite]');
      if(image&&previous.has(b.dataset.playTalk)&&previous.get(b.dataset.playTalk)!==image.dataset.sprite)image.dataset.transition='1';
    }
    paintFigures();
  }
  // The dialogue box at the bottom of the scene (in-person talks).
  // Authoring tools (scene prompt, own picture, content marks) sit behind one "⋯" button (2026-11-12):
  // the talk screen shows only what playing needs.
  let showHistory=false,showTools=false;
  // Ways out of the place, inside the scene (2026-11-13): rooms inside, the next rooms of the same
  // building, back to the building, and out onto the town's street. The breadcrumbs stay as a
  // shortcut, but walking happens here.
  // The ways out of a place, in one order for the "Merre mész?" list and the door markers:
  // rooms inside, next rooms of the building, back to the building, out to the street.
  function exitTargets(id){
    if(current?.node?.id!==id)return [];
    // The street scene is a stop. Destinations stay on its overhead map.
    if(!studio&&node(id)?.street_stop)return [];
    // Play, previews and the editor share the server's physical route list.
    return (current.physical_exits||[]).map(e=>{
      const dest=node(e.id),street=e.relation==='street',back=e.relation==='back';
      if(!dest||doorsEditing&&dest.place_kind==='vehicle')return null;
      if(street&&!studio&&!doorsEditing){
        // A confirmed outside door opens onto the frontage of this building.
        // Keep its photographed position under the original editor key.
        let site=node(id);
        while(site&&site.parent_id!==dest.id)site=node(site.parent_id);
        const nearby=site&&kids(dest.id).find(n=>n.street_sites?.includes(site.id));
        if(nearby)return {...e,id:nearby.id,mark_id:e.id,node:nearby,town:true,ico:'door',
          text:streetTitle(nearby),short:label(nearby)};
      }
      const text=street?t('play.exitLeave',{place:label(current.node),town:e.name}):
        t(back?'play.exitBack':e.relation==='inside'?'play.exitInto':'play.exitNext',{place:e.name});
      return {...e,town:street,ico:street?'door':back?'back':e.relation==='inside'?'enter':'swap',
        text,short:street&&!dest.region?t('play.streetShort',{town:e.name}):e.name,node:dest};
    }).filter(Boolean);
  }
  function exitsHtml(id){
    const exits=exitTargets(id),view=mapRoster(data.nodes,data.people,[id,...exits.map(e=>e.id)]);
    const count=x=>view.onPin(x.id).length;
    const all=exits.map(e=>`<button type="button" class="vn-exit" ${e.town?`data-exit-town="${esc(e.id)}"`:`data-exit-place="${esc(e.id)}"`}><span aria-hidden="true">${icon(e.ico)}</span> ${esc(e.text)}${e.node&&count(e.node)?` <b>${count(e.node)}</b>`:''}</button>`);
    // Numbered for the keyboard (1–9).
    return all.length?`<div class="vn-exits"><small>${t('play.exitsTitle')}</small><div class="vn-exit-list">${all.map((h,i)=>i<9?h.replace('<button type="button" class="vn-exit"',`<button type="button" class="vn-exit" data-key="${i+1}"`):h).join('')}</div></div>`:'';
  }
  // Door markers on the room's picture (2026-11-13, point-and-click): a way out with a saved
  // place sits where its door is drawn; the others are arrows at the edge in their direction
  // (saved, else: back/street at the lower right, the rest right, left, ahead in turn). Hidden
  // during a talk. The owner can drag them into place ("Ajtók elhelyezése").
  let doorsEditing=false;
  const AUTO_DIRS=['right','left','forward'];
  const EDGE={left:[3,46],right:[97,46],forward:[50,24],up:[50,24],back:[93,74],down:[93,74]};
  function pictureBox(){
    const vn=$('.vn');if(!vn)return null;const W=vn.clientWidth,H=vn.clientHeight,img=$('.vn > img.vn-bg-current:not([hidden])');
    if(!img||!img.naturalWidth)return roomCamera({W,H,s:1,dx:0,dy:0,iw:W,ih:H},null);
    const iw=img.naturalWidth,ih=img.naturalHeight,s=Math.max(W/iw,H/ih),room=stageRoom();
    if(vn.classList.contains('vn-cast-shot')){
      const shot=actorShot(vn,$$('.vn-stage .vn-figure:not(.vn-reaction)'),room);
      if(shot)return shot;
    }
    const view=room?selectedRoomView(current):null;
    const point=room&&Object.hasOwn(room.views,view)?room.views[view]:null;
    const frame={W,H,s,dx:(W-iw*s)/2,dy:(H-ih*s)/2,iw,ih};
    if((room?.dorm||room?.featured)&&!point&&!studio&&!doorsEditing&&!photoMode&&!closeupActive()){
      const shot=dormCamera(frame,{place:current,room,talking:!!talkCharacter&&!talkMinimized&&talkChannel==='in_person',
        speaker:talkCharacter?.id,people:stagePeople().filter(p=>!needsInset(p,poseFor(p))),poseFor});
      if(shot)return shot;
      if((!talkCharacter||talkMinimized)&&!room.movement)return roomCamera(frame,null);
    }
    // Keep an already readable seated group on its original wide shot. A
    // tight viewport or an obscured support still uses the fitted camera.
    if(room&&!room.gardony&&!point&&W>=H&&!closeupActive()&&!isCabin(current)){
      const poses=stagePeople().map(p=>poseFor(p)).filter(Boolean);
      if(poses.length&&poses.every(p=>{
        if(!keepsRoomPose(p)||!p.placement||!p.width||!p.height)return false;
        const b=projectRoomPose(frame,p.placement,p);
        return b.x-b.width/2>=0&&b.x+b.width/2<=W&&b.y>=H*.08&&b.y+b.height<=H*.76&&b.height>=H*.23;
      }))return roomCamera(frame,null);
    }
    if(!point&&room&&!closeupActive()&&talkCharacter&&!talkMinimized&&talkChannel==='in_person'&&!isCabin(current)){
      const controls=vn.querySelector('.vn-form');
      const bottom=controls?Math.max(0,vn.getBoundingClientRect().bottom-controls.getBoundingClientRect().top+40):0;
      const focus=roomConversationCamera(frame,room,stagePeople().filter(person=>!needsInset(person,poseFor(person))),poseFor,bottom);
      if(focus)return focus;
    }
    if(room?.panorama&&!closeupActive()&&(point||!isCabin(current)||!stagePeople().some(p=>poseFor(p))))return panoramaCamera(frame,point);
    if(!point&&room?.views?.bed&&closeupActive()&&$$('.vn-stage .vn-sprite[data-reclining]').length)return roomCamera(frame,room.views.bed,1.2);
    const visible=room?stagePeople():[];
    const poses=visible.map(p=>poseFor(p)).filter(Boolean),activePose=poses[0];
    const exitSpace=vn.querySelector('.vn-route-cast')?68:0;
    if(!point&&activePose?.placement?.frameFit){
      const controls=vn.querySelector('.vn-form');
      const talkBottom=talkCharacter&&!talkMinimized&&controls?Math.max(0,vn.getBoundingClientRect().bottom-controls.getBoundingClientRect().top+40):0;
      // Keep the same floor mark when the reply toolbar gains or loses one row.
      const pairReserve=talkBottom&&(activePose.placement.scene||/-nude-(?:flaccid|erect)$/.test(activePose.expression))?H*(W<H?.38:.24):0;
      // With Palor's own figure on the bed, the camera frames both men.
      const pair=activePose.placement.kind==='bed_act'?palorScene():null,focus=activePose.placement.focus;
      // An act picture: the camera aims at where the two men are in it.
      const framed=focus?{pose:{x:focus[0],y:focus[1],width:focus[2],scene:true,fill:true},sprite:{width:focus[2]*iw,height:focus[3]*ih}}:pair?.place?unionPose([{pose:activePose.placement,sprite:activePose},{pose:pair.place,sprite:talk.palor_pose}],iw,ih):null;
      return roomPoseCamera({...frame,safeTop:W<H?Math.min(160,H*.23):0,safeBottom:Math.max(exitSpace,talkBottom,pairReserve,W<H&&exitTargets(current.node.id).length?Math.min(176,H*.26):0)},framed?.pose||activePose.placement,framed?.sprite||activePose);
    }
    if(!point&&W<H&&activePose&&(activePose.placement||room.pose)){
      const {x,width,y}=activePose.placement||room.pose;
      return roomCamera(frame,[x+width/2,y],1);
    }
    // A fixed pose cannot move separately from a chair or bed. Reframe
    // the original image with the pose only if the route strip covers it.
    if(exitSpace&&!point&&poses.length&&current.node.place_kind!=='nature'){
      const fixed=unionPose(poses.map(sprite=>({sprite,pose:sprite.placement||room.pose})),iw,ih);
      if(fixed){
        const box=projectRoomPose(frame,fixed.pose,fixed.sprite);
        if(box.y+box.height>H-exitSpace)return roomPoseCamera({...frame,safeBottom:exitSpace},{...fixed.pose,scene:false},fixed.sprite);
      }
    }
    // Follow a solo actor's floor mark when a portrait screen crops the sides of the photo.
    if(!point&&W<H&&room?.floor?.length&&visible.length===1)return soloRoomCamera(frame,room,visible[0].id);
    return roomCamera(frame,point);
  }
  function paintTrucks(box){
    const layer=$('#vn-trucks');if(!layer)return;
    const parked=current?.node?.location_id===pakozdParking.location;
    let trucks=box&&!studio&&!doorsEditing?(current?.trucks||[]):[];
    if(parked){
      const matches=current.image_id===pakozdParking.backdrop&&current.image_sha256===pakozdParking.fingerprint
        &&$('.vn')?.dataset.background===placeBackdrop(current);
      trucks=matches?trucks.slice(0,pakozdParking.cabs.length):[];
    }
    const signature=JSON.stringify([parked,trucks.map(t=>[t.id,t.name,t.art])]);
    if(layer.dataset.sig!==signature){
      layer.dataset.sig=signature;
      layer.innerHTML=trucks.map(t=>`<button type="button" class="vn-truck" data-truck-driver="${esc(t.id)}" aria-label="${esc(t.name+' kamionja')}" title="${esc(t.name+' kamionja')}">${parked?'':`<img src="/api/play/truck-art/${t.art}" alt="">`}</button>`).join('');
      for(const button of layer.querySelectorAll('[data-truck-driver]'))button.onclick=()=>inspectPerson(current.people.find(p=>p.id===button.dataset.truckDriver));
    }
    if(!box)return;
    const slots=parked?pakozdParking.cabs:[[.04,.43,.20],[.23,.43,.20],[.42,.43,.20],[.61,.43,.20],[.80,.43,.20],
      [.02,.58,.24],[.25,.58,.24],[.48,.58,.24],[.71,.58,.24]];
    for(const [index,button] of [...layer.children].entries()){
      const [x,y,width,height]=slots[index%slots.length];
      button.style.left=(box.dx+x*box.iw*box.s)+'px';
      button.style.top=(box.dy+y*box.ih*box.s)+'px';
      button.style.width=(width*box.iw*box.s)+'px';
      if(parked)button.style.height=(height*box.ih*box.s)+'px';
    }
  }
  // Keep the same photographic exits in the playable room and its preview.
  // The studio retains the draggable positions on the original photograph.
  function desktopRoutes(){
    return !studio&&!doorsEditing&&(!talkCharacter||talkMinimized)&&matchMedia('(min-width:900px)').matches;
  }
  function routePhoto(n){
    if(n?.street_stop){
      const area=n.street_section?n.parent_id:n.id;
      const street=kids(area).find(c=>c.passage&&c.placed!==false&&/^(utca|street)$/iu.test(label(c)));
      return pic(!street?.image_busy&&street?.image_id,360)||streetPhoto(area,data.clock.slot_index===3)||'';
    }
    const source=n?.origin_id?node(n.origin_id):null;
    return pic(n?.image_id||source?.image_id,360)||streetPhoto(n?.id,data.clock.slot_index===3)||'';
  }
  function captionDoor(door){
    const name=door.dataset.caption||'',eta=door.dataset.eta||'';
    const caption=name&&eta?name+' · '+eta:name;
    if(door.dataset.painted===caption)return;
    door.dataset.painted=caption;door.textContent=name;
    if(name&&eta){const time=document.createElement('small');time.textContent=eta;door.append(time);}
  }
  function paintPhotoRoutes(layer,targets){
    const marks=targets.map((e,index)=>`<button type="button" data-tile="${index}" data-label="${esc(e.short)}" aria-label="${esc(e.text)}"></button>`).join('');
    const routes=targets.map(e=>{
      const src=routePhoto(e.node);
      const back=['back','street'].includes(e.relation);
      return `<button type="button" class="walk-tile" data-door="${esc(e.id)}" data-town="${e.town?'1':'0'}" aria-label="${esc(e.text)}">
        ${src?`<img alt="" src="${esc(src)}">`:''}<span class="walk-caption"><strong>${back?'↩ ':''}${esc(e.short)}</strong></span></button>`;
    }).join('');
    const activities=!talkCharacter&&current.node.id===data.node_id?(current.solo_activities||[]):[];
    const actions=activities.map(a=>`<button type="button" data-solo-activity="${esc(a.id)}">${esc(a.label)} <small>${esc(t('play.minutesShort',{minutes:a.minutes}))}</small></button>`).join('');
    const calibrate=$('#vn-calibration')?'<button type="button" data-fit-actors>Figurák illesztése</button>':'';
    const group=laptop()&&!talkCharacter&&current.node.id===data.node_id&&current.people.length>=2;
    const html=`${group?'<button type="button" class="vn-group-direct">Többeket megszólítok</button>':''}<details class="vn-route-picker"${routes?'':' hidden'}><summary>Kijáratok</summary>
      <nav class="vn-route-grid" aria-label="Kijáratok">${routes}</nav></details><div class="vn-photo-marks">${marks}</div>
      <div class="vn-edge vn-edge-left"></div><div class="vn-edge vn-edge-right"></div><div class="vn-edge vn-edge-back"></div>
      <details class="walk-tools"><summary aria-label="Tevékenységek és részletek" title="Tevékenységek és részletek">${actions?'Tevékenységek':'Részletek'} ▾</summary>
        <div class="walk-menu">${actions}<button type="button" data-room-details>Helyszín és szereplők</button>${calibrate}</div></details>`;
    if(layer.dataset.sig===html&&layer.firstElementChild)return;
    layer.classList.remove('vn-doors-docked');
    layer.innerHTML=html;layer.dataset.sig=html;
    const menu=layer.querySelector('.walk-tools'),picker=layer.querySelector('.vn-route-picker'),rail=picker.querySelector('nav');
    const direct=layer.querySelector('.vn-group-direct');
    if(direct)direct.onclick=()=>$('#vn-group-start')?.click();
    picker.addEventListener('focusout',e=>{if(!picker.contains(e.relatedTarget))picker.open=false;});
    picker.onkeydown=e=>{
      if(e.key!=='Escape'||!picker.open)return;
      e.preventDefault();e.stopPropagation();picker.open=false;picker.querySelector('summary').focus();
    };
    picker.ontoggle=()=>{if(picker.open)menu.open=false;};
    menu.ontoggle=()=>{if(menu.open)picker.open=false;};
    for(const img of rail.querySelectorAll('img'))img.onerror=()=>img.remove();
    etaFor(targets.map(e=>e.id)).then(eta=>{
      for(const b of rail.querySelectorAll('[data-door]')){
        const minutes=eta[b.dataset.door];
        if(!Number.isFinite(minutes)||minutes<1||minutes===1&&!laptop())continue;
        const time=document.createElement('small');
        time.textContent=t('play.minutesShort',{minutes});
        b.querySelector('.walk-caption').prepend(time);
        b.setAttribute('aria-label',b.getAttribute('aria-label')+' · '+time.textContent);
        if(laptop()&&b.isConnected){
          const mark=layer.querySelector('[data-tile="'+Array.from(rail.children).indexOf(b)+'"]');
          if(mark){
            mark.dataset.eta=time.textContent;mark.setAttribute('aria-label',b.getAttribute('aria-label'));
            mark.dataset.hint=mark.dataset.label+' · '+time.textContent;captionDoor(mark);
          }
        }
      }
    }).catch(()=>{});
    for(const b of rail.querySelectorAll('[data-door]'))b.onclick=wrap(()=>{
      if(picker.open){picker.open=false;picker.querySelector('summary').focus();}
      travelHints.hide();
      return openPlace(b.dataset.door);
    });
    for(const door of layer.querySelectorAll('[data-tile]')){
      const tile=rail.children[Number(door.dataset.tile)];
      if(laptop()){
        const to=node(tile.dataset.door);
        door.dataset.roadNode=to?.origin_id&&to.place_kind!=='nature'?to.origin_id:doorArrival(current.node,to,node)?.id||tile.dataset.door;
        const highlight=()=>{
          const on=door.matches(':hover,:focus-visible');
          for(const stop of root.querySelectorAll('.ng-stop[data-neighbor-id]')){
            if(stop.dataset.neighborId===door.dataset.roadNode)stop.classList.toggle('road-mark-active',on);
          }
        };
        for(const event of ['mouseenter','mouseleave','focus','blur'])door.addEventListener(event,highlight);
      }
      door.onclick=()=>tile.click();
      for(const [source,other] of [[door,tile],[tile,door]]){
        const sync=()=>other.classList.toggle('vn-route-highlight',source.matches(':hover,:focus-visible'));
        for(const event of ['mouseenter','mouseleave','focus','blur'])source.addEventListener(event,sync);
      }
    }
    menu.addEventListener('focusout',e=>{if(!menu.contains(e.relatedTarget))menu.open=false;});
    menu.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();menu.open=false;menu.querySelector('summary').focus();}};
    for(const b of menu.querySelectorAll('[data-solo-activity]'))b.onclick=wrap(()=>{
      menu.open=false;return startSoloActivity(current,b.dataset.soloActivity,b);
    });
    menu.querySelector('[data-room-details]').onclick=()=>{
      menu.open=false;
      const folded=$('.vn-arrival-min');
      setArrivalFold(!folded);
      (folded?$('.vn-arrival-hide'):menu.querySelector('summary'))?.focus();
    };
    const fit=menu.querySelector('[data-fit-actors]');
    if(fit)fit.onclick=()=>{menu.open=false;$('#vn-calibration')?.click();};
  }
  function paintDoors(force=false){
    const layer=$('#vn-doors');if(!layer||!current?.node)return;
    const scene=layer.closest('.vn'),desktop=desktopRoutes();
    if(desktop){
      const top=scene.getBoundingClientRect().top+window.scrollY;
      const height=Math.max(320,innerHeight-top-16)+'px';
      if(scene.style.getPropertyValue('--route-height')!==height){
        scene.style.setProperty('--route-height',height);
        if(scene.classList.contains('vn-photo-routes')&&scene.classList.contains('vn-cast-shot'))fitStage();
      }
    }
    if(scene.classList.contains('vn-photo-routes')!==desktop){
      scene.classList.toggle('vn-photo-routes',desktop);fitStage();
    }
    // A picture still loading would place the doors on the whole stage first, then move them.
    const bg=$('.vn > img.vn-bg-current:not([hidden])');if(force!==true&&bg&&!bg.complete)return;
    if(isDormRoom(current)||current?.room_scene||scene.querySelector('.vn-room-objects')){
      paintRoomObjects({scene,box:pictureBox(),read:()=>({place:current,here:data?.node_id,busy,
        blocked:!(isDormRoom(current)||current?.room_scene)||!synced||studio||doorsEditing||photoMode||!!talkCharacter||!desktopRoutes(),
        draft:$('#play-input')?.value||talkDraft||failedText,immediate:settings.quick_send}),
        choose:({person,text})=>startTalk(person,'in_person',text)});
    }
    if(talkCharacter&&!talkMinimized&&!doorsEditing){layer.innerHTML='';paintTrucks(null);dodgeDoors();return;}
    const box=pictureBox();if(!box)return;const saved={...current.room_exits},targets=exitTargets(current.node.id);let auto=0;const stack={};
    for(const target of targets)if(target.mark_id)saved[target.id]=saved[target.mark_id];
    paintTrucks(box);
    if(desktop){
      paintPhotoRoutes(layer,targets);
      // 2026-12-07: Route every control through the same physical exit as its tile.
      const bounds=layer.getBoundingClientRect();
      const actors=laptop()?Array.from(scene.querySelectorAll('.vn-figure:not([inert]) :is(.vn-sprite,.vn-standin,.vn-name,.vn-card),.vn-arrival-gesture'))
        .map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)
        .map(r=>({left:r.left-bounds.left,right:r.right-bounds.left,top:r.top-bounds.top,bottom:r.bottom-bounds.top})):[];
      const positions=roomExitPositions(targets,saved,box,bg?.naturalWidth,actors);
      // The architect's transparent margin reaches into the doorway.
      // When it displaces the default exit, use the handle on the same door.
      if(isDormRoom(current)&&positions.length===1&&!positions[0].point){
        const id=targets[0].id,mark=saved[id];
        if(mark?.x===.682&&mark.y===.375){
          const [handle]=roomExitPositions(targets,{[id]:{...mark,x:.634,y:.38}},box,bg?.naturalWidth,actors);
          if(handle.point)positions[0]=handle;
        }
      }
      const rail=layer.querySelector('.vn-route-grid');
      for(const door of layer.querySelectorAll('[data-tile]')){
        const index=Number(door.dataset.tile),tile=rail.children[index];
        const {x,y,point,side,arrow}=positions[index];
        const host=layer.querySelector(point?'.vn-photo-marks':'.vn-edge-'+side);
        if(door.parentElement!==host)host.append(door);
        door.classList.toggle('vn-photo-door',point);
        const name=point?'':[arrow,door.dataset.label].filter(Boolean).join(' ');
        door.dataset.caption=name;captionDoor(door);
        door.style.transform=point?'translate3d('+(x-22)+'px,'+(y-22)+'px,0)':'';
        tile.dataset.left=point?x:arrow==='←'?0:arrow==='→'?box.W:box.W/2;
        tile.dataset.top=point?y:arrow==='↑'?0:side==='back'?box.H:box.H/2;
      }
      const edges=[...layer.querySelectorAll('.vn-edge-left,.vn-edge-right')];
      for(const edge of edges)edge.classList.remove('vn-edge-crowded');
      if(scene.classList.contains('vn-group-shot')){
        const crowded=edges.filter(edge=>{
          const r=edge.getBoundingClientRect();
          return r.width&&actors.some(a=>r.left<bounds.left+a.right&&r.right>bounds.left+a.left&&
            r.top<bounds.top+a.bottom&&r.bottom>bounds.top+a.top);
        });
        for(const edge of crowded)edge.classList.add('vn-edge-crowded');
      }
      return;
    }
    const html=targets.map(e=>{const sv=saved[e.id]||{},dir=sv.dir||(['back','street'].includes(e.relation)?'back':AUTO_DIRS[auto++%AUTO_DIRS.length]);
      const placed=Number.isFinite(sv.x)&&Number.isFinite(sv.y);let left,top;
      // A door low or at the very edge of the picture can fall into the cropped part or under the
      // arrival bar: keep every marker inside the visible scene (2026-11-14, forest → car park).
      if(placed){left=Math.min(box.W-70,Math.max(70,box.dx+sv.x*box.iw*box.s));top=Math.min(box.H-90,Math.max(40,box.dy+sv.y*box.ih*box.s));}
      else{const [px,py]=EDGE[dir]||EDGE.right,k=stack[dir]=(stack[dir]||0)+1;left=px/100*box.W;top=py/100*box.H+(k-1)*46;}
      const arrow={left:'←',right:'→',forward:'↑',up:'↑',back:'↓',down:'↓'}[dir];
      const marker=placed?'<span class="vn-door-dot" aria-hidden="true"></span>':`<span aria-hidden="true">${arrow||'→'}</span>`;
      const caption=`<span class="vn-door-label">${esc(e.short)}</span>`;
      return `<button type="button" class="${placed?'vn-door':'vn-arrow vn-arrow-'+dir}${doorsEditing?' vn-door-edit':''}" data-door="${esc(e.id)}" data-town="${e.town?'1':''}" data-left="${left.toFixed(1)}" data-top="${top.toFixed(1)}" title="${esc(e.text)}">${placed||dir==='left'?marker+caption:caption+marker}</button>`;});
    if(!studio&&!doorsEditing&&!talkCharacter&&current.node.id===data.node_id){
      for(const a of current.solo_activities||[]){
        const duration=t('play.minutesShort',{minutes:a.minutes});
        html.push(`<button type="button" class="vn-solo-activity" data-solo-activity="${esc(a.id)}" title="${esc(a.label+' · '+duration)}" aria-label="${esc(a.label+' · '+duration)}"><span aria-hidden="true">${esc(a.icon||'•')}</span>${esc(a.label)}</button>`);
      }
    }
    // Repainting (the background picture finished loading, a resize) must not replace the buttons:
    // a click whose press landed on a replaced button was lost (2026-11-15, "the bubble jumps and
    // nothing happens"). The same doors only move; new buttons are made only when the doors change.
    const sig=html.map(h=>h.replace(/ data-left="[^"]*" data-top="[^"]*"/,'')).join('')+(doorsEditing?'|edit':'');
    if(layer.dataset.sig!==sig||layer.children.length!==html.length){layer.innerHTML=html.join('');layer.dataset.sig=sig;
      if(!doorsEditing){
        for(const b of layer.querySelectorAll('[data-door]'))b.onclick=wrap(()=>{
          travelHints.hide();
          return openPlace(b.dataset.door);
        });
        for(const b of layer.querySelectorAll('[data-solo-activity]'))b.onclick=wrap(()=>startSoloActivity(current,b.dataset.soloActivity,b));
      }}
    else html.forEach((h,i)=>{const m=/ data-left="([^"]*)" data-top="([^"]*)"/.exec(h),b=layer.children[i];if(m&&b){b.dataset.left=m[1];b.dataset.top=m[2];}});
    // Positions through CSSOM (the page's security policy forbids inline style attributes).
    for(const b of layer.querySelectorAll('[data-door]')){b.style.left=b.dataset.left+'px';b.style.top=b.dataset.top+'px';}
    layoutDoorLabels(layer,box);
    positionSoloMarkers(layer,box);
    bindDoorDrag(layer);
    dodgeDoors();
  }
  function layoutDoorLabels(layer,box){
    layer.classList.remove('vn-doors-docked');
    const rect=layer.getBoundingClientRect();
    const reserved=[$('.vn-info'),$('.vn-dialog .vn-arrival'),$('.vn-arrival-gesture'),...$$('.vn-stage .vn-figure')].filter(Boolean).map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height).map(r=>({x:r.left-rect.left,y:r.top-rect.top,w:r.width,h:r.height}));
    if(activeRoom(current)?.panorama&&box.dy>=52)reserved.push({x:0,y:box.dy,w:box.W,h:box.ih*box.s});
    const buttons=[...layer.querySelectorAll('[data-door]')];
    if(doorsEditing){
      const occupied=[],priority=b=>b.dataset.editX!==undefined?0:b.classList.contains('vn-door')?1:2;
      for(const b of [...buttons].sort((a,b)=>priority(a)-priority(b))){
        const x=b.dataset.editX===undefined?Number(b.dataset.left):box.dx+Number(b.dataset.editX)*box.iw*box.s;
        const y=b.dataset.editY===undefined?Number(b.dataset.top):box.dy+Number(b.dataset.editY)*box.ih*box.s;
        const w=b.offsetWidth,h=b.offsetHeight;
        const pos=arrangeRoomLabels(box.W,box.H,[{x,y,w,h}],[...reserved,...occupied]).positions[0];
        const left=pos?.x??Math.max(w/2,Math.min(box.W-w/2,x)),top=pos?.y??Math.max(h/2,Math.min(box.H-h/2,y));
        b.style.left=left+'px';b.style.top=top+'px';
        occupied.push({x:left-w/2,y:top-h/2,w,h});
      }
      return;
    }
    const result=arrangeRoomLabels(box.W,box.H,buttons.map((b,i)=>({id:i,x:parseFloat(b.dataset.left),y:parseFloat(b.dataset.top),w:b.offsetWidth,h:b.offsetHeight})),reserved);
    layer.classList.toggle('vn-doors-docked',result.dock);
    // On small windows the doors can take several rows below the invitation.
    const dialog=$('.vn-arrival-gesture')?.parentElement;
    if(dialog)dialog.style.setProperty('--gesture-rail',result.dock?layer.offsetHeight+'px':'0px');
    for(const p of result.positions){buttons[p.id].style.left=p.x+'px';buttons[p.id].style.top=p.y+'px';}
  }
  function positionSoloMarkers(layer,box){
    const buttons=[...layer.querySelectorAll('[data-solo-activity]')];if(!buttons.length)return;
    for(const button of buttons)button.disabled=soloActivityPending;
    if(layer.classList.contains('vn-doors-docked'))return;
    const stage=layer.getBoundingClientRect();
    const occupied=[...layer.querySelectorAll('[data-door]'),$('.vn-info'),$('.vn-dialog .vn-arrival'),$('.vn-arrival-gesture'),...$$('.vn-panorama .vn-figure:not([inert])')].filter(Boolean)
      .map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)
      .map(r=>({left:r.left-stage.left,right:r.right-stage.left,top:r.top-stage.top,bottom:r.bottom-stage.top}));
    const columns=box.W<540?[0.26,0.74,0.5]:[0.24,0.76,0.5,0.38,0.62];
    const points=[0.32,0.43,0.54,0.65,0.76,0.22,0.86].flatMap(y=>columns.map(x=>[x*box.W,y*box.H]));
    for(const button of buttons){
      button.disabled=soloActivityPending;
      const w=button.offsetWidth/2,h=button.offsetHeight/2;
      const candidates=points.map(([x,y])=>[Math.min(box.W-w-8,Math.max(w+8,x)),Math.min(box.H-h-8,Math.max(h+8,y))]);
      const overlap=([x,y])=>occupied.reduce((sum,r)=>sum+
        Math.max(0,Math.min(x+w+5,r.right)-Math.max(x-w-5,r.left))*
        Math.max(0,Math.min(y+h+5,r.bottom)-Math.max(y-h-5,r.top)),0);
      const [x,y]=candidates.reduce((best,point)=>overlap(point)<overlap(best)?point:best);
      button.style.left=x+'px';button.style.top=y+'px';
      occupied.push({left:x-w,right:x+w,top:y-h,bottom:y+h});
    }
  }
  function bindDoorDrag(layer){
    if(layer.dataset.dragBound)return;
    layer.dataset.dragBound='1';
    let drag=null;
    layer.onpointerdown=e=>{
      const button=e.target.closest('[data-door]');
      if(!doorsEditing||drag||!button||e.button!==0)return;
      const r=button.getBoundingClientRect();
      drag={button,id:e.pointerId,dx:r.left+r.width/2-e.clientX,dy:r.top+r.height/2-e.clientY};
      button.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    layer.onpointermove=e=>{
      if(!doorsEditing||drag?.id!==e.pointerId)return;
      const box=pictureBox(),r=layer.getBoundingClientRect(),b=drag.button;
      if(!box?.iw||!box.ih)return;
      const left=Math.max(0,Math.min(box.W,e.clientX-r.left+drag.dx)),top=Math.max(0,Math.min(box.H,e.clientY-r.top+drag.dy));
      b.dataset.editX=String(Math.max(0,Math.min(1,(left-box.dx)/(box.iw*box.s))));
      b.dataset.editY=String(Math.max(0,Math.min(1,(top-box.dy)/(box.ih*box.s))));
      b.className='vn-door vn-door-edit';b.style.left=left+'px';b.style.top=top+'px';
    };
    layer.onlostpointercapture=layer.onpointerup=layer.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null;};
  }
  function finishDoorEdit(){
    for(const button of $$('#vn-doors [data-edit-x]')){delete button.dataset.editX;delete button.dataset.editY;}
    $('#vn-doors')?.removeAttribute('data-sig');
    doorsEditing=false;return showPlace(current);
  }
  async function saveDoors(){
    const exits={};
    for(const b of $$('#vn-doors [data-door][data-edit-x]'))exits[b.dataset.door]={x:Number(b.dataset.editX),y:Number(b.dataset.editY)};
    const r=await api('/api/play/room-exits/'+encodeURIComponent(current.node.id),{exits});current.room_exits=r.saved;current.physical_exits=[...r.neighbours,...(current.physical_exits||[]).filter(e=>node(e.id)?.place_kind==='vehicle')];toast(t('play.doorsSaved'));
  }
  // One way to end a talk (2026-11-13): "Elköszönök" saves it and shows the summary card; with
  // nothing said yet it simply closes; after the card "Tovább" returns to the place.
  const goodbyeButtons=(lines,ended)=>ended?`<button type="button" id="play-close" class="primary">${t('play.continue')}</button>`
    :talk&&lines.length>=2?`<button type="button" id="play-end" class="vn-goodbye">👋 ${t('play.goodbye')}</button>`:`<button type="button" id="play-close">✕ ${t('common.cancel')}</button>`;
  // What the talk left behind: the relationship step, what he will remember, a milestone.
  function summaryCard(s){
    const d=Number(s.level_delta)||0;
    return `<div class="vn-summary"><b>${esc(s.title||t('play.saved'))}</b>${s.milestone?`<span class="vn-summary-star">★ ${esc(s.milestone)}</span>`:''}
      <p>${esc(s.summary||'')}</p>
      ${d?`<p class="vn-summary-level ${d>0?'up':'down'}">${d>0?'▲':'▼'} ${esc(t(d>0?'play.levelUp':'play.levelDown'))}${s.reason?` – ${esc(s.reason)}`:''}</p>`:s.held_back?`<p class="vn-summary-level">${t('play.heldBack')}</p>`:''}
      ${s.leak_revealed?`<p class="vn-summary-leak">🗣 ${esc(s.leak_revealed)}</p>`:''}
      ${s.character_memory?`<p class="vn-summary-memory">💭 ${esc(t('play.willRemember'))} ${esc(s.character_memory)}</p>`:''}
      ${talk?.venue_trial?`<details><summary>Játékpróba · saját jegyzet</summary><label>Melyik férfit keresnéd meg újra, és melyik pillanat miatt?
        <textarea id="venue-trial-note" maxlength="1200">${esc(talk.venue_trial.note)}</textarea></label>
        <button type="button" id="save-venue-trial">Jegyzet mentése</button></details>`:''}</div>`;
  }
  function bindVenueTrial(){
    const button=$('#save-venue-trial');
    if(!button)return;
    const conversation=talk,field=$('#venue-trial-note');
    button.onclick=wrap(async()=>{
      button.disabled=true;
      try{
        conversation.venue_trial=await api('/api/play/conversations/'+conversation.id+'/trial-note',{note:field.value});
        toast(t('play.playtestSaved'));
      }finally{button.disabled=false;}
    });
  }
  // Arrival box folds into a small pill (owner, 2026-11-14): about 6 s after arriving, never while
  // hovered, focused, unseen (hidden tab) or during a talk; the pill opens it again. After the
  // player opens or folds it by hand it stays as they left it.
  let arrival={of:null,collapsed:false,auto:true,timer:0};
  const ARRIVAL_FOLD_MS=6000;
  function setArrivalFold(collapsed){
    arrival.collapsed=collapsed;const el=$('.vn-box.vn-arrival');if(!el)return;
    el.classList.toggle('vn-arrival-min',collapsed);
    el.querySelector('.vn-arrival-pill')?.setAttribute('aria-expanded',String(!collapsed));
    fitStage();paintDoors();
  }
  function bindArrivalFold(box){
    const el=box.querySelector('.vn-arrival');if(!el)return;
    const pill=el.querySelector('.vn-arrival-pill'),hide=el.querySelector('.vn-arrival-hide');
    pill.onclick=()=>{clearTimeout(arrival.timer);arrival.auto=false;setArrivalFold(false);hide.focus();};
    hide.onclick=()=>{clearTimeout(arrival.timer);arrival.auto=false;setArrivalFold(true);($('.vn-photo-routes .walk-tools summary')||pill).focus();};
    if(!arrival.auto||arrival.collapsed||arrival.timer)return;
    const st=arrival;
    const tryFold=()=>{
      if(arrival!==st||!st.auto)return;
      const now=$('.vn-box.vn-arrival');
      if(talkCharacter||!now){arrival.timer=0;return;}
      // Wait while the pointer or keyboard focus is on it, or the tab is not visible.
      if(document.hidden||now.matches(':hover')||now.contains(document.activeElement)){arrival.timer=setTimeout(tryFold,document.hidden?ARRIVAL_FOLD_MS:1500);return;}
      arrival.timer=0;arrival.auto=false;setArrivalFold(true);
    };
    st.fold=tryFold;
    arrival.timer=setTimeout(tryFold,ARRIVAL_FOLD_MS);
  }
  // Back from a hidden tab: the full 6 s start again, so the text is really seen (2026-11-14).
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden||!arrival.auto||arrival.collapsed||!arrival.timer||!arrival.fold)return;
    clearTimeout(arrival.timer);arrival.timer=setTimeout(arrival.fold,ARRIVAL_FOLD_MS);
  });
  const pendingGestures=new Set(),passedGestures=new WeakSet();
  function atArrival(place){
    return synced&&!studio&&!doorsEditing&&!talkCharacter&&mode==='place'&&current===place&&
      place.node?.id===data?.node_id;
  }
  async function reloadArrivalGesture(place,notice=null){
    if(!atArrival(place))return;
    const fresh=await api('/api/play/place/'+encodeURIComponent(place.node.id)).catch(()=>null);
    if(!atArrival(place))return;
    current={...place,discovery:null,...(fresh||{initiative:null})};
    if(arrival.of===place)arrival.of=current;
    refreshStage();renderTalk();
    // A changed question announces itself. On a narrow viewport a second
    // notification here can cover the "stop" button in the new question.
    const next=current.initiative,old=place.initiative;
    if(notice&&(!next||next.id===old?.id&&next.revision===old?.revision))toast(notice.message,!!notice.error);
  }
  // A second tab can answer, stop or move on while this card or its
  // group picker stays visible. Check the same offer, not just who's here,
  // before requesting anyone's opening line.
  async function openArrivalTalk(place,event,both=false){
    const here=()=>atArrival(place)&&!busy&&!travelling&&!soloActivityPending;
    if(!here())return;
    const fresh=await api('/api/play/place/'+encodeURIComponent(place.node.id)+'?preview=1');
    if(!here())return;
    const latest=fresh.initiative;
    const same=latest&&['id','revision','actor_id','target_id','kind'].every(key=>event[key]===latest[key]);
    if(same&&event.kind==='signal_partner'){
      const pair=observedPair(fresh);
      if(pair)return both?startGroup(pair):startTalk(pair[0],'in_person');
    }else if(same&&!both&&latest.actions.some(a=>a.action==='talk')){
      const actor=fresh.people.find(p=>p.id===event.actor_id);
      if(actor)return startTalk(actor,'in_person');
    }
    await reloadArrivalGesture(place,{message:'Közben megváltozott a helyzet.'});
  }
  async function joinRoomLife(p,b){
    const r=p.room_life,key=b.dataset.roomLife;
    const valid=()=>atArrival(p)&&!travelling&&!busy&&!soloActivityPending;
    if(!r||!b.isConnected||!valid()||pendingGestures.has(r.token))return;
    pendingGestures.add(r.token);
    for(const button of $$('[data-room-life]'))button.disabled=true;
    try{
      if(key==='pair'||key==='seek'){
        const fresh=await api('/api/play/place/'+encodeURIComponent(p.node.id)+'?preview=1');
        if(!valid())return;
        const latest=fresh.room_life;
        if(latest?.token===r.token){
          const find=id=>fresh.people.find(c=>c.id===id);
          if(key==='seek'&&r.seeker&&latest.seeker===r.seeker&&find(r.seeker))return await startTalk(find(r.seeker),'in_person');
          if(key==='pair'&&r.pair.length===2&&r.pair.every(id=>latest.pair.includes(id)&&find(id)))return await startGroup(r.pair.map(find));
        }
        return await reloadArrivalGesture(p,{message:'Közben megváltozott a társaság.'});
      }
      const result=await api('/api/play/room-life',{token:r.token,action:key});
      if(valid())p.room_life=result.room_life;
    }catch(error){await reloadArrivalGesture(p);throw error;}
    finally{
      pendingGestures.delete(r.token);
      if(valid()){renderTalk();paintDoors();}
    }
  }
  async function respondAtArrival(place,button){
    const event=atArrival(place)&&place.initiative;
    if(!event||!button.isConnected||busy||travelling||soloActivityPending||pendingGestures.has(event.id))return;
    const action=button.dataset.arrivalAction,focused=button===document.activeElement;
    pendingGestures.add(event.id);
    const buttons=$$('[data-arrival-action]');
    for(const b of buttons)b.disabled=true;
    try{
      let result,notice;
      try{result=await answerGesture(place,action,api,()=>openArrivalTalk(place,event));}
      catch(error){
        if(action==='talk'||!(error.status===409||error.status===404||error.uncertain))throw error;
        // Another window may already have answered. Re-read before allowing
        // another click, and never retry a response automatically.
        notice={message:error.message,error:true};
      }
      if(action==='talk'||!atArrival(place))return;
      await reloadArrivalGesture(place,notice);
      // The next question is the confirmation. A second notification over
      // that card can obscure both the reply and the stop action on phones.
      if(result?.text&&current?.node?.id===place.node.id&&!talkCharacter&&
        !(event.kind==='intimacy'&&action==='accept'&&current.initiative?.id===event.id))toast(result.text);
      if(focused&&current?.node?.id===place.node.id&&!talkCharacter)($('[data-arrival-action]')||$('.vn-title'))?.focus({preventScroll:true});
    }finally{
      pendingGestures.delete(event.id);
      if(current?.initiative?.id===event.id)for(const b of $$('[data-arrival-action]'))b.disabled=false;
    }
  }
  function renderSceneDialog(box){
    const lines=talk?.lines||[],ended=talk?.status==='closed',last=lines.at(-1),sceneLabel=shownSceneLabel(lines);
    if(!talkCharacter||talkMinimized){
      // Arrival: who is here and what they are doing, plus what happened here today.
      const p=current||{people:[],today:[]};
      // Starts as the small pill and never folds by itself (owner, 2026-11-20): a box that shrank
      // after a few seconds made the scene change under the player. What someone is doing is on
      // the figure's hover; the pill still opens the full text.
      if(arrival.of!==p){clearTimeout(arrival.timer);arrival={of:p,collapsed:true,auto:false,timer:0};}
      const company=atArrival(p)&&p.room_life;
      const event=!company&&atArrival(p)&&p.initiative;
      const lead=!company&&!event&&atArrival(p)&&!passedGestures.has(p)&&p.people.find(x=>x.personal_decision?.lead&&personalChoice(p,x.id));
      const discovery=!event&&!lead&&atArrival(p)&&p.discovery;
      box.innerHTML=`${company?roomLifeHTML(p,esc,pendingGestures.has(company.token)):event?arrivalGestureHTML(p,esc,pendingGestures.has(event.id)):lead?personalArrivalHtml(lead,esc):discoveryHTML(discovery,esc,pendingGestures.has(discovery?.token))}<div class="vn-box vn-arrival${arrival.collapsed?' vn-arrival-min':''}">
        <button type="button" class="vn-arrival-pill" aria-expanded="false" title="${esc(t('play.arrivalShow'))}"><b>${esc(t('play.youArrive',{place:label(p.node)||''}))}</b>${p.people.length?`<span class="vn-arrival-count">${esc(t('play.peopleCount',{count:p.people.length}))}</span>`:''}<span class="vn-arrival-more">${t('play.arrivalShow')}</span></button>
        <div class="vn-text">
        <button type="button" class="vn-arrival-hide subtle" title="${esc(t('play.arrivalHide'))}" aria-label="${esc(t('play.arrivalHide'))}">–</button>
        <b class="vn-who">${esc(t('play.youArrive',{place:label(p.node)||''}))}</b>
        ${(p.node?.terrain||p.place_life?.description)?`<p>${esc(p.node.terrain||p.place_life.description)}</p>`:''}
        ${p.node?.visitor_intent?`<p>${esc(p.node.visitor_intent)}</p>`:''}
        ${p.trip?.minutes?`<p class="vn-trip">🧭 ${esc(t('play.tripMinutes',{minutes:p.trip.minutes}))}${p.trip.vehicle?' · '+esc(t('play.tripByCar',{vehicle:p.trip.vehicle})):''}${p.trip.ride_with?' · '+esc(t('play.tripRideWith',{name:p.trip.ride_with.name})):''}</p>`:''}
        ${p.trip?.encounter?`<p class="vn-encounter"><b>${t('play.encounter')}:</b> ${esc(p.trip.encounter.text)}</p>`:''}
        ${p.people.length?p.people.map(x=>`<p class="vn-activity"><button class="vn-link" data-arrival-talk="${esc(x.id)}">${esc(x.name)}</button>${x.mood==="good"?" 🙂":x.mood==="bad"?" 😠":""}${x.level!==null&&p.level_labels?` <span class="vn-rel">${esc(p.level_labels[x.level])}</span>`:''} — ${esc(x.activity||'')}</p>`).join(''):`<p>${t('play.nobody')}</p>`}
        ${p.today?.length?`<details class="vn-today"><summary>${t('play.todayHere',{count:p.today.length})}</summary>${p.today.map(e=>`<p><b>${esc(e.slot)}:</b> ${esc(e.title)} – ${esc(e.summary)}</p>`).join('')}</details>`:''}
        <div class="vn-arrival-doors"${node(p.node?.id)?.street_stop?' hidden':''} >${doorsEditing?`<small>${t('play.doorsDragHint')}</small> <button type="button" class="primary" id="vn-arr-doors-save">${t('play.doorsSave')}</button> <button type="button" class="subtle" id="vn-arr-doors-reset">${t('play.doorsReset')}</button> <button type="button" class="subtle" id="vn-arr-doors-cancel">${t('common.cancel')}</button>`:`<button type="button" class="subtle" id="vn-arr-doors-edit">🚪 ${t('play.doorsEdit')}</button>`}</div>
        ${p.people.length>=2&&!talkCharacter?`<button type="button" class="vn-group-start" id="vn-group-start">👥 ${t('play.groupChoose')}</button>`:''}
        </div></div>`;
      // The ways out are only on the picture now (owner, 2026-11-14): door markers where the door
      // is drawn, arrows at the edges; the list under the arrival text is gone.
      for(const b of $$('[data-arrival-talk]'))b.onclick=()=>inspectPerson(p.people.find(x=>x.id===b.dataset.arrivalTalk));
      if(lead){
        box.querySelector('[data-personal-open]').onclick=()=>{if(atArrival(p))inspectPerson(lead);};
        box.querySelector('[data-personal-later]').onclick=()=>{
          if(!atArrival(p))return;
          passedGestures.add(p);renderTalk();paintDoors();
          $('.vn-title')?.focus({preventScroll:true});
        };
      }
      for(const b of box.querySelectorAll('[data-room-life]'))b.onclick=wrap(()=>joinRoomLife(p,b));
      for(const b of box.querySelectorAll('[data-arrival-action]'))b.onclick=wrap(()=>respondAtArrival(p,b));
      for(const b of box.querySelectorAll('[data-discovery]'))b.onclick=wrap(async()=>{
        if(!atArrival(p)||!discovery||!b.isConnected||busy||travelling||soloActivityPending||pendingGestures.has(discovery.token))return;
        const token=discovery.token;
        pendingGestures.add(token);
        for(const button of box.querySelectorAll('[data-discovery]'))button.disabled=true;
        try{
          const r=await api('/api/play/discovery',{token,dismiss:b.dataset.discovery==='dismiss'});
          if(current?.discovery?.token!==token||!atArrival(current))return;
          current.discovery=null;
          renderTalk();paintDoors();
          if(r.story)await playStory({...r.story,api,esc,t,toast});
          if(atArrival(current))$('.vn-title')?.focus({preventScroll:true});
        }catch(e){await reloadArrivalGesture(p);throw e;}
        finally{pendingGestures.delete(token);}
      });
      for(const b of box.querySelectorAll('[data-arrival-pair]'))b.onclick=wrap(async()=>{
        const valid=()=>atArrival(p)&&current.initiative?.id===event.id&&!busy&&!travelling&&!soloActivityPending;
        const pair=valid()&&observedPair(current);
        if(!pair||!b.isConnected||pendingGestures.has(event.id))return;
        pendingGestures.add(event.id);
        try{
          if(b.dataset.arrivalPair==='actor')return await openArrivalTalk(p,event);
          const selected=await chooseGroupParticipants(pair,esc);
          if(selected&&valid()&&observedPair(current))await openArrivalTalk(p,event,true);
        }finally{pendingGestures.delete(event.id);}
      });
      const exits=$$('#vn-doors [data-door]');if(!desktopRoutes())etaFor(exits.map(b=>b.dataset.door)).then(eta=>{for(const b of exits){const m=eta[b.dataset.door];if(Number.isFinite(m)&&m>1&&b.isConnected&&!b.title.includes('·'))b.title+=' · '+t('play.minutesShort',{minutes:m});}}).catch(()=>{});
      preloadExits(exits.filter(b=>!b.dataset.town).map(b=>b.dataset.door));
      if($('#vn-group-start'))$('#vn-group-start').onclick=wrap(async()=>{const selected=await chooseGroupParticipants(p.people,esc);if(selected)await startGroup(selected);});
      // Move the door tags onto the drawn doors from here (owner, 2026-11-22); the box stays open while editing.
      if($('#vn-arr-doors-edit'))$('#vn-arr-doors-edit').onclick=()=>{doorsEditing=true;arrival.collapsed=false;showPlace(current);};
      if($('#vn-arr-doors-cancel'))$('#vn-arr-doors-cancel').onclick=wrap(finishDoorEdit);
      if($('#vn-arr-doors-save'))$('#vn-arr-doors-save').onclick=wrap(async()=>{await saveDoors();return finishDoorEdit();});
      if($('#vn-arr-doors-reset'))$('#vn-arr-doors-reset').onclick=wrap(async()=>{const r=await api('/api/play/room-exits/'+encodeURIComponent(current.node.id),{exits:{},replace:true});current.room_exits=r.saved;current.physical_exits=[...r.neighbours,...(current.physical_exits||[]).filter(e=>node(e.id)?.place_kind==='vehicle')];return finishDoorEdit();});
      bindArrivalFold(box);
      return;
    }
    // Both sets of controls depend on photoMode and the list for this exact turn.
    syncScene();
    if(groupTalk)return renderGroupDialog(box,lines,ended);
    const offer=!busy&&!studio&&!ended&&talkChannel==='in_person'&&talk?.room_offer;
    const proposal=!offer&&!busy&&!studio&&meetingPlan(talk,data.node_id);
    const speakerIsPalor=last?.speaker==='palor';
    // Scene guests (2026-11-18): when a guest spoke this turn, the whole turn is shown with names.
    const guests=talk?.guests||[],isGuest=l=>typeof l?.speaker_id==='string'&&l.speaker_id.startsWith('guest:');
    const {turn,said}=currentExchange(silentTurn===talk?[]:lines),mixed=!busy&&turn.some(isGuest);
    // When the generated text is intimate right now (the server decides from the content, owner
    // 2026-11-18), show the intimate crop, falling back to the shirtless portrait.
    box.innerHTML=`<div class="vn-box${guests.length?' vn-has-guests':''}">${portrait(talkCharacter,'vn-speaker')}
        <div class="vn-text"><div class="vn-exchange">${said&&(!speakerIsPalor||busy)?`<p class="vn-player-bubble">${act(said.text)}</p>`:''}<div class="vn-reply-bubble"><b class="vn-who">${busy||mixed?esc(talkCharacter.name):last?(speakerIsPalor?'Palor':esc(talkCharacter.name)):esc(talkCharacter.name)}</b>${sceneLabel?`<span class="vn-beat">${esc(sceneLabel)}</span>`:''}${talk&&Number.isFinite(talk.chemistry)&&!(talk.mode==='intimate'&&talk.chemistry<0)?`<span class="vn-chem ${talk.chemistry>0?'vn-chem-up':talk.chemistry<0?'vn-chem-down':''}" title="${esc(t('play.chemistry'))}" aria-label="${esc(t('play.chemistry'))}: ${talk.chemistry}">${talk.chemistry>=0?'♥':'💔'} ${talk.chemistry>0?'+':''}${talk.chemistry}</span>`:''}
        <p class="vn-say" aria-live="polite">${busy?`<span class="vn-typing">${silentTurn?t('play.initiativePending'):esc(t('play.typingName',{name:talkCharacter.name}))}</span>`:mixed?turn.map(l=>`<b>${esc(isGuest(l)?l.speaker_name||'?':talkCharacter.name)}:</b> ${act(l.text)}`).join('<br>'):last?act(last.text):''}</p></div></div>
        ${guests.length?`<div class="vn-guests">${guests.map(g=>{const outfit=sceneSpriteOutfit(talk,'guest:'+g.id),wantClose=['intimate','nude'].includes(outfit),wantBare=outfit!=='dressed',close=wantClose&&g.intimate==='done',bare=!close&&wantBare&&g.bare==='done';return `<span class="vn-guest" title="${esc(g.description)}">${g.image==='done'?`<img class="vn-guest-pic" src="/api/play/guests/${esc(g.id)}/image${close?'?intimate=1':bare?'?bare=1':''}" alt="${esc(g.name)}">`:g.image==='pending'?`<span class="vn-guest-pic vn-guest-wait" title="${esc(t('play.guestImagePending'))}">⏳</span>`:g.image==='failed'?`<span class="vn-guest-pic vn-guest-wait" title="${esc(t('play.guestImageFailed')+(g.image_note?' '+g.image_note:''))}">⚠</span>`:''}${g.intimate==='pending'?`<span class="muted" title="${esc(t('play.guestIntimatePending'))}">⏳</span>`:g.intimate==='failed'?`<span class="muted" title="${esc(t('play.guestIntimateFailed')+(g.image_note?' '+g.image_note:''))}">⚠</span>`:''}${g.bare==='pending'&&g.image==='done'?`<span class="muted" title="${esc(t('play.guestBarePending'))}">⏳</span>`:g.bare==='failed'?`<span class="muted" title="${esc(t('play.guestBareFailed')+(g.image_note?' '+g.image_note:''))}">⚠</span>`:''}<b>${esc(g.name)}</b><span class="vn-guest-row">${g.saved?`<span class="muted">${t('play.guestSaved')}</span>`:ended?'':`<button type="button" class="subtle" ${[g.image,g.bare,g.intimate].includes('pending')?'disabled':''} data-guest-save="${esc(g.id)}">${t('play.guestSave')}</button>`}${!ended&&g.image==='done'&&(g.bare==='off'||g.bare==='failed')?`<button type="button" class="subtle" data-guest-bare="${esc(g.id)}">${t('play.guestBareMake')}</button>`:''}${!ended&&settings.guest_image_provider!=='sogni'&&g.bare==='done'&&(g.intimate==='off'||g.intimate==='failed')?`<button type="button" class="subtle" data-guest-intimate="${esc(g.id)}">${t('play.guestIntimateMake')}</button>`:''}${!ended&&g.image!=='pending'&&g.bare!=='pending'&&g.intimate!=='pending'?`<button type="button" class="subtle" data-guest-renew="${esc(g.id)}">${t('play.guestRenew')}</button>`:''}${ended?'':`<button type="button" class="subtle" data-guest-leave="${esc(g.id)}">${t('play.guestLeave')}</button>`}</span></span>`;}).join('')}</div>`:''}
        ${showTools?clothingPanelHTML(talk,t,esc):''}${!ended?agreementsHTML(talk?.agreements,esc,{disabled:busy}):''}${ended&&talk.summary?summaryCard(talk.summary):''}
        ${!busy&&!ended?encounterHTML(talk?.encounter,esc):''}
        ${offer?roomOfferHTML(offer):meetingHTML(proposal,esc)}
        ${!ended&&talk?.leaving?`<p class="vn-leaving" role="status">🚪 ${esc(t('play.leaving',{text:talk.leaving}))}</p>`:''}
        ${ended?'':`${busy?'':'<div class="reply-panel" data-reply-panel="talk"></div>'}<form id="play-form" class="vn-form"><textarea id="play-input" rows="1" aria-label="${esc(t('play.inputLabel'))}" maxlength="2000" autocomplete="off" placeholder="${esc(t('play.placeholder'))}" aria-describedby="play-input-help"></textarea><button class="primary" ${busy?'disabled':''}>${t('play.send')}</button></form>`}
        ${showShared&&sharedFor.length?`<div class="vn-shared">${sharedFor.map(s=>`<button type="button" data-show-photo="${esc(s.media_id)}" title="${esc(s.description||'')}"><img src="${pic(s.media_id)}" alt="" loading="lazy" class="${s.intimate?'rel-blur':''}"></button>`).join('')}</div>`:''}
        ${!ended&&talk?.mode==='intimate'?`<div class="vn-pace" role="group" aria-label="${esc(t('play.paceLabel'))}">${(busy?['stop']:['slower','continue','stop']).map(p=>`<button type="button" data-pace="${p}" class="vn-pace-${p}">${t('play.pace.'+p)}</button>`).join('')}</div>`:''}
        <div class="vn-buttons">${!ended&&talk?.last_turn?`<button type="button" id="vn-undo-turn" ${busy?'disabled':''}>${t('play.undoTurn')}</button>${talk.last_turn.can_regenerate?`<button type="button" id="vn-regenerate" ${busy?'disabled':''}>${t('play.regenerate')}</button>`:''}`:''}${!ended&&talkChannel==='in_person'&&talk?.mode!=='intimate'?(talkCharacter.stage==='intimate'?`<button type="button" id="vn-closer">💋 ${t('play.closer')}</button>`:''):''}${!ended&&!busy&&talkChannel==='in_person'&&talk?.id&&!groupTalk&&talk?.mode!=='intimate'?`<button type="button" id="vn-activity" title="${esc(t('play.activityHint'))}">🎯 ${t('play.activity')}</button>`:''}${!ended&&!busy&&talkChannel==='in_person'&&talk?.id&&!groupTalk?`<button type="button" id="vn-go-together" title="${esc(t('play.goTogetherHint'))}">📍 ${t('play.goTogether')}</button>`:''}${photoMode?`<button type="button" id="vn-photo-size">${photoSmall?'⛶ '+t('play.photoBig'):'▣ '+t('play.photoSmall')}</button>`:''}${!ended&&showTools&&sharedFor.length?`<button type="button" id="vn-shared">📷 ${t('play.showShared')}</button>`:''}${talkChannel==='in_person'&&(showTools||photoMode)?`<button type="button" id="vn-photo">${photoMode?t('play.photoOff'):t('play.photoOn')}</button>${photoMode&&photoList.length?`<button type="button" id="vn-photo-prev" aria-label="${esc(t('play.prevPhoto'))}">◀</button>${showTools?`<span class="vn-mark">${['non_intimate','shirtless','nudity','sexual_activity'].map(l=>`<button type="button" data-mark="${l}" title="${esc(t('play.mark.'+l))}">${{non_intimate:'☀',shirtless:'🩳',nudity:'🔥',sexual_activity:'🔞'}[l]}</button>`).join('')}</span>`:''}<span class="vn-photo-count">${photoIdx+1}/${photoList.length}${photoList[photoIdx]?.intimate?' 🔞':''}${photoList[photoIdx]?.with_palor?' · Palorral':''}</span><button type="button" id="vn-photo-next" aria-label="${esc(t('play.nextPhoto'))}">▶</button>`:''}`:''}${!ended&&talkChannel==='in_person'&&!photoMode&&talk?.id&&!busy?`<button type="button" id="vn-moment" class="vn-moment">✨ ${t('play.moment')}</button>`:''}${talkChannel==='in_person'&&!ended?`<button type="button" id="vn-snapshot" title="${esc(t('picture.snapshotHint'))}">📸 ${t('picture.snapshot')}</button>`:''}${talkChannel==='in_person'&&showTools?`${snapshotControls()}<button type="button" id="vn-scene-prompt">📋 ${t('play.scenePrompt')}</button><label class="vn-add">➕ ${t('play.addScene')}<input type="file" id="vn-add-scene" accept="image/png,image/jpeg" hidden></label>`:''}${showTools||talkChannel!=='in_person'?`<button type="button" id="vn-talk-notes" title="${esc(t('play.notesLead'))}">${t('play.notes')}</button>`:''}${talkChannel==='in_person'?`<button type="button" id="vn-tools" class="vn-tools" aria-expanded="${showTools}" title="${esc(t('play.toolsTitle'))}">${showTools?'✕':'⋯'} ${t('play.tools')}</button>`:''}${!ended&&showTools&&talk&&talkChannel==='in_person'&&guests.length<2?`<button type="button" id="vn-guest-add" title="${esc(t('play.guestAddTitle'))}">${t('play.guestAdd')}</button>`:''}<button type="button" id="vn-history">${t('play.history')}</button>${goodbyeButtons(lines,ended)}</div></div></div>
      ${showHistory?`<div class="vn-history">${lines.map(l=>`<p><b>${l.speaker==='palor'?'Palor':esc(isGuest(l)?l.speaker_name||'?':talkCharacter.name)}:</b> ${act(l.text)}${talkChannel==='in_person'&&l.id&&!busy?` <button type="button" class="vn-line-cam subtle" data-picture-line="${esc(l.id)}" title="${esc(t('play.pictureLine'))}" aria-label="${esc(t('play.pictureLine'))}">📷</button> <button type="button" data-chatgpt-scene="${esc(l.id)}">ChatGPT</button>`:''}</p>${l.scene?`<button type="button" class="vn-line-photo" data-line-photo="${esc(l.id)}" aria-label="${esc(t('play.linePhoto'))}"><img src="${pic(l.scene.media_id)}" alt="" loading="lazy"></button>`:''}`).join('')||`<p class="muted">—</p>`}${talk?.revised_turns?.length?`<details class="vn-revisions"><summary>${t('play.earlierVersions')}</summary>${talk.revised_turns.map(revision=>`<article><small>${esc(new Date(revision.created_at).toLocaleString('hu-HU'))} · ${esc(t('play.revision.'+revision.action))}</small>${revision.lines.map(l=>`<p><b>${l.speaker==='palor'?'Palor':esc(talkCharacter.name)}:</b> ${act(l.text)}</p>`).join('')}</article>`).join('')}</details>`:''}</div>`:''}`;
    bindTalkControls();
    if(offer)bindRoomOffer(box,talk);
    if(proposal)bindMeeting(box,proposal,talk);
    bindAgreementActions(box,wrap,async agreement=>{
      if(!talk?.id||busy)return;
      const conversation_id=talk.id;
      busy=true;renderTalk();
      try{talk=await api('/api/play/talk',{conversation_id,agreement});}
      finally{busy=false;renderTalk();}
    });
    const revise=action=>wrap(async()=>{
      if(busy||!talk?.last_turn)return;
      const text=[...talk.lines].reverse().find(line=>line.speaker==='palor')?.text||'';
      if(action==='regenerate'&&!await confirmBox(t('play.regenerateConfirm')))return;
      const signature=talk.id+':'+talk.last_turn.reply_id+':'+action;
      if(!turnIntents.has(signature))turnIntents.set(signature,'turn_'+crypto.randomUUID());
      const cid=talk.id,expected=talk.last_turn.reply_id;
      talkDraft=text;if($('#play-input'))$('#play-input').value=text;
      busy=true;renderTalk();
      try{
        talk=await api('/api/play/conversations/'+cid+'/turn',{request_key:turnIntents.get(signature),expected_reply_id:expected,action,...(action==='regenerate'?{acknowledge_cost:true}:{})});
        talkDraft=action==='undo'?talk.draft||text:'';
        turnIntents.delete(signature);
        if(talk.room_move)await showRoomMove(talk);
      }finally{busy=false;if($('#play-input'))$('#play-input').value=talkDraft;renderTalk();}
    });
    if($('#vn-undo-turn'))$('#vn-undo-turn').onclick=revise('undo');if($('#vn-regenerate'))$('#vn-regenerate').onclick=revise('regenerate');
    bindGuests(guests);
    if($('#vn-photo-size'))$('#vn-photo-size').onclick=()=>{photoSmall=!photoSmall;$('.vn')?.classList.toggle('vn-photo-small',photoSmall);renderTalk();};
    typeOut(mixed?null:last,busy);
    sparkPop(mixed?turn.find(l=>l.speaker==='character'&&!isGuest(l)):last);
    $('#vn-history').onclick=()=>{showHistory=!showHistory;renderTalk();scrollHistoryEnd();};
    if($('#vn-tools'))$('#vn-tools').onclick=()=>{showTools=!showTools;renderTalk();};if($('#vn-talk-notes'))$('#vn-talk-notes').onclick=wrap(()=>openNotes(current||{people:[]}));
    showTalkReplies();
    if($('#vn-photo'))$('#vn-photo').onclick=wrap(togglePhoto);
    for(const b of $$('[data-mark]'))b.onclick=wrap(async()=>{const item=photoList[photoIdx];if(!item)return;await api('/api/play/content',{media_id:item.media_id,level:b.dataset.mark});item.intimate=b.dataset.mark!=='non_intimate';if(photoFor&&item.level!==b.dataset.mark){forgetPhoto();hidePhoto();photoFor=null;photoList=[];}toast(t('play.marked'));renderTalk();});
    // Owner 2026-12-01: the camera on a history line pictures that moment; the placed picture then
    // shows under that line in the history (play-image-worker attaches it).
    bindSnapshotButtons();
    if($('#vn-scene-prompt'))$('#vn-scene-prompt').onclick=wrap(async()=>{const r=await api('/api/play/prompts?'+new URLSearchParams({character_id:talkCharacter.id,location_id:current?.node?.location_id||'',...(talk?.id&&talkChannel!=='phone'?{conversation_id:talk.id}:{})}));await navigator.clipboard.writeText(r.scene.prompt+'\n\n'+r.scene.howto);toast(t('play.promptCopied'));});
    if($('#vn-add-scene'))$('#vn-add-scene').onchange=wrap(async e=>{const file=e.target.files[0];if(!file)return;if(file.size>20*1024*1024)throw Error(t('play.tooLarge'));
      const progress=uploadProgress(e.target);e.target.disabled=true;let r;try{r=await uploadImage({url:'/api/play/scenes/upload',file,fields:{character_id:talkCharacter.id,location_id:current?.node?.location_id||null},onProgress:progress.update});}finally{progress.close();e.target.disabled=false;e.target.value='';}toast(r.duplicate?t('play.sceneDuplicate'):t('play.sceneAdded'));
      // The uploaded picture becomes the scene picture above the conversation at once (2026-11-13).
      autoSceneId=null;photoList=[{media_id:r.media_id,kind:'image',at_place:true,with_palor:true,intimate:false,description:null}];photoIdx=0;photoFor=null;photoMode=true;
      renderTalk();showPhoto();$('.vn-photo')?.classList.remove('vn-scene-in');void $('.vn-photo')?.offsetWidth;$('.vn-photo')?.classList.add('vn-scene-in');placeBubbles();});
    if($('#vn-moment'))$('#vn-moment').onclick=wrap(togglePhoto);
    // Palor steps closer: the conversation becomes an intimate scene (both must want it).
    // Going somewhere together (owner, 2026-11-23): Palor asks, he answers in his reply; on yes a
    // short transition plays, both travel, and the same talk goes on at the new place.
    // Shared activities (NEXT_GEN 3.7, A3): Palor suggests something to do together.
    if($('#vn-activity'))$('#vn-activity').onclick=wrap(chooseActivity);
    for(const button of $$('[data-encounter]'))button.onclick=wrap(async()=>{
      const card=talk?.encounter,key=button.dataset.encounter;
      if(!card||busy||!button.isConnected)return;
      if(key==='walk')return goTogetherTo(card.walk.id,card.walk.invited?'Veled tartok! Menjünk át ide: '+card.walk.label+'?':'');
      if(key==='activity')return chooseActivity(card.activity);
      if(key==='group'){
        const other=current?.people?.find(p=>p.id===card.joint.person.id);
        if(!other)return toast(t('play.goneFromPlace',{name:card.joint.person.name}),true);
        return startGroup([talkCharacter,other],true);
      }
      const input=$('#play-input');
      if(!input)return;
      if(key==='stake'){
        if(!input.value)input.value='A tét: ';
        input.focus();return;
      }
      const line=key==='rematch'?card.game.rematch:['word','sign'].includes(key)?card.game?.rewards?.[key]:card.joint?.[key];
      if(line&&input.value.trim()&&input.value!==line)return toast('Küldd el vagy tedd félre előbb a piszkozatodat.');
      if(line)submitWith('#play-input','#play-form',line,true);
    });
    if($('#vn-go-together'))$('#vn-go-together').onclick=wrap(chooseTogetherDestination);
    if($('#vn-closer'))$('#vn-closer').onclick=wrap(async()=>{
      busy=true;renderTalk();
      try{talk=await talkApi(talk?{conversation_id:talk.id,intimate:true,text:t('play.closerLine')}:{character_id:talkCharacter.id,channel:'in_person',intimate:true,text:t('play.closerLine')});if(talk.mood){moodBy.set(talkCharacter.id,talk.mood);refreshStage();}}
      finally{busy=false;renderTalk();}
    });
    if($('#vn-shared'))$('#vn-shared').onclick=()=>{showShared=!showShared;renderTalk();};
    for(const b of $$('[data-pace]'))b.onclick=wrap(async()=>{
      const pace=b.dataset.pace,id=talk.id;
      if((busy||savingControl.has(talk))&&pace!=='stop')return;
      if(pace==='stop'){groupStopVersion++;b.disabled=true;}
      const version=groupStopVersion;
      busy=true;renderTalk();
      if(pace==='stop')$('[data-pace="stop"]')?.setAttribute('disabled','');
      try{
        const next=await talkApi({conversation_id:id,pace});
        if(version!==groupStopVersion||talk?.id!==id)return;
        talk=next;
        if(pace==='stop')toast(t('play.paceStopped'));
        if(talk.mood){moodBy.set(talkCharacter.id,talk.mood);refreshStage();}
      }catch(error){if(version===groupStopVersion)throw error;}
      finally{if(version===groupStopVersion){busy=false;renderTalk();}}
    });
    for(const b of $$('[data-show-photo]'))b.onclick=wrap(async()=>{
      const version=groupStopVersion;
      showShared=false;busy=true;renderTalk();
      try{
        const next=await talkApi(talk?{conversation_id:talk.id,photo_id:b.dataset.showPhoto,text:$('#play-input')?.value||''}:{character_id:talkCharacter.id,channel:talkChannel,photo_id:b.dataset.showPhoto});
        if(version!==groupStopVersion)return;
        talk=next;if(talk.mood){moodBy.set(talkCharacter.id,talk.mood);refreshStage();}
      }catch(error){if(version===groupStopVersion)throw error;}
      finally{if(version===groupStopVersion){busy=false;renderTalk();}}
    });
    if($('#vn-photo-prev'))$('#vn-photo-prev').onclick=()=>{photoIdx=(photoIdx-1+photoList.length)%photoList.length;showPhoto();renderTalk();};
    if($('#vn-photo-next'))$('#vn-photo-next').onclick=()=>{photoIdx=(photoIdx+1)%photoList.length;showPhoto();renderTalk();};
    if(photoMode)placeBubbles();
  }

  // ---- group scene: Palor with 2–4 people here; each turn may get several short replies ----
  let groupTalk=false,groupUnavailable=false;
  const groupSpeaker=people=>({id:people[0].id,name:people.map(p=>p.name.split(/\s/).at(-1)).join(', '),cover_id:people[0].cover_id,stage:'none'});
  function focusComposer(phone=false){
    const input=$(phone?'#phone-input':'#play-input');
    if(!input)return;
    if(settings.quick_send&&!input.value&&$(phone?'[data-phone-choice]':'[data-quick]'))return;
    input.focus();
  }
  async function startGroup(people,saunaRound=false){
    hidePhoto();photoSmall=false;photoList=[];photoFor=null;lastPhotoId=null;
    talkMinimized=false;talkDraft='';const oldInput=$('#play-input');if(oldInput)oldInput.value='';
    talk=null;groupTalk=true;groupUnavailable=false;showHistory=false;showShared=false;sharedFor=[];
    talkCharacter=groupSpeaker(people);talkChannel='in_person';
    busy=true;renderTalk();refreshStage();
    try{talk=await talkApi({opener:true,character_ids:people.map(p=>p.id),...(saunaRound?{sauna_round:true}:{})},'/api/play/group-talk');}catch(e){talk=null;groupTalk=false;talkCharacter=null;refreshStage();toast(e.message,true);}finally{busy=false;renderTalk();focusComposer();}
  }
  let nativeOrder=null,compositionChoice=null;
  const snapshotWaiters=new Set();
  function resumeSnapshots(){
    for(const resolve of snapshotWaiters)resolve();
    snapshotWaiters.clear();
  }
  async function displaySnapshot(saved){
    const id=saved.request?.conversation_id,anchor=saved.brief?.line_id;
    if(saved.status!=='placed'||!id||!anchor)return false;
    // The pending speech bubble isn't a committed turn. Wait for the reply
    // (or a failed send) and recheck if another turn crossed the read.
    while(talk?.id===id&&talk.status==='open'&&talkChannel==='in_person'&&synced){
      if(busy){await new Promise(resolve=>snapshotWaiters.add(resolve));continue;}
      const moment=photoMomentKey(),updated=await api('/api/play/conversations/'+id);
      if(busy||moment!==photoMomentKey())continue;
      const line=talk.lines.find(l=>l.id===anchor),scene=updated.lines.find(l=>l.id===anchor)?.scene;
      if(!line||scene?.run_id!==saved.run_id||line.scene?.requested_at>scene.requested_at||
        updated.lines.at(-1)?.id!==talk.lines.at(-1)?.id)return false;
      // Merge only the attachment and the server's display decisions. Never roll
      // back a reply or the player's draft when a completion arrives late.
      line.scene=scene;
      const byId=new Map(updated.lines.map(l=>[l.id,l.scene]));
      for(const row of talk.lines){
        const fresh=byId.get(row.id);
        if(fresh&&row.scene?.media_id===fresh.media_id&&row.scene.run_id===fresh.run_id)row.scene=fresh;
      }
      if(talkMinimized||!synced||!$('.vn'))return false;
      if(!currentSnapshot(saved,talk)||!currentSnapshot(saved,updated)){
        renderTalk();
        return conversationPreviewLine(talk.lines,{movedAt:talk.moved_at})===line;
      }
      // The reply itself may have delivered this attachment before the poll.
      if(photoMode&&photoList[photoIdx]?.run_id===scene.run_id&&photoList[photoIdx].media_id===scene.media_id)return true;
      photoOffFor=null;autoSceneId=null;jointPhotoFor=null;
      photoList=[{...scene,at_place:true,with_palor:true,intimate:scene.level!=='non_intimate'}];
      photoIdx=0;photoFor=moment;photoMode=true;
      renderTalk();placeBubbles();
      return true;
    }
    return false;
  }
  function snapshotControls(){
    const saved=nativeOrder?.conversation===talk?.id&&nativeOrder?.job;
    const cutout=compositionChoice?.conversation===talk?.id&&compositionChoice?.value==='cutout';
    return `<label>${t('picture.composition')} <select id="vn-composition"><option value="photo">${t('picture.photo')}</option><option value="cutout" ${cutout?'selected':''}>${t('picture.cutout')}</option></select></label><button type="button" data-chatgpt-scene="">${t('picture.native')}</button>${saved?`<button type="button" id="vn-copy-scene-order">${t('picture.copyNative')}</button>`:''}`;
  }
  function bindSnapshotButtons(){
    const snapshotConversation=talk?.id;
    const selector=$('#vn-composition');
    if(selector)selector.onchange=()=>{compositionChoice={conversation:snapshotConversation,value:selector.value};};
    const targetFor=lineId=>({character_id:talk?.character?.id||talkCharacter.id,location_id:talk?.location_id||current?.node?.location_id||'',conversation_id:snapshotConversation,...(lineId?{line_id:lineId}:{}),...($('#vn-composition')?.value==='cutout'?{composition:'cutout'}:{})});
    const orderSnapshot=lineId=>openPictureOrder({target:{target:'snapshot',...targetFor(lineId)},api,onSaved:displaySnapshot});
    if($('#vn-snapshot'))$('#vn-snapshot').onclick=wrap(()=>orderSnapshot(null));
    for(const b of $$('[data-picture-line]'))b.onclick=wrap(()=>orderSnapshot(b.dataset.pictureLine));
    const exchange=$('#vn-dialog .vn-exchange');
    const preview=!busy&&talk?.status==='open'&&talkChannel==='in_person'&&conversationPreviewLine(talk.lines,{movedAt:talk.moved_at});
    if(exchange&&preview&&!(photoMode&&photoList[photoIdx]?.media_id===preview.scene.media_id)){
      const {media_id,kind,start_at,match_grade,match_reason}=preview.scene;
      const button=document.createElement('button'),video=kind==='video',thumb=document.createElement(video?'video':'img');
      button.type='button';button.className='vn-scene-preview';button.dataset.linePhoto=preview.id;
      button.title=match_reason;button.setAttribute('aria-label',t('play.scenePreviewOpen',{grade:match_grade,reason:match_reason}));
      if(video){
        thumb.muted=true;thumb.playsInline=true;thumb.preload='metadata';
        thumb.src=img(media_id)+'#t='+Math.max(.01,Number(start_at)||0);
      }else{thumb.alt='';thumb.src=pic(media_id);}
      thumb.onerror=()=>button.remove();
      button.append(thumb,t('play.scenePreview',{grade:match_grade}));
      exchange.append(button);
    }
    for(const b of $$('[data-line-photo]'))b.onclick=()=>{const line=talk?.lines?.find(l=>l.id===b.dataset.linePhoto);if(!line?.scene)return;
      const partial=b.classList.contains('vn-scene-preview');
      if(partial&&(busy||line!==conversationPreviewLine(talk.lines,{movedAt:talk.moved_at})))return;
      photoOffFor=null;autoSceneId=null;photoList=[line.scene];photoIdx=0;photoFor=partial?photoMomentKey():null;photoMode=true;showHistory=false;renderTalk();if(!$('.vn-photo'))showPhoto();placeBubbles();};

    if($('#vn-copy-scene-order'))$('#vn-copy-scene-order').onclick=wrap(async()=>{await navigator.clipboard.writeText(t('picture.nativeInstruction',{id:nativeOrder.job}));toast(t('play.promptCopied'));});
    for(const button of $$('[data-chatgpt-scene]'))button.onclick=wrap(async()=>{
      if(button.disabled)return;button.disabled=true;
      try{const job=await api('/api/play/generation/scene-job',targetFor(button.dataset.chatgptScene||null));if(talk?.id===snapshotConversation){nativeOrder={conversation:snapshotConversation,job:job.job_id};renderTalk();toast(t('picture.nativeQueued',{id:job.job_id}));}}
      finally{if(button.isConnected)button.disabled=false;}
    });
  }
  function renderGroupDialog(box,lines,ended){
    const unavailable=groupUnavailable&&!ended;
    const active=!ended&&!unavailable&&talk?.id;
    const people=talk?.participants||[];
    if(!people.some(p=>p.id===groupAddress?.id&&talk.id===groupAddress.talk))groupAddress=null;
    const controls=active?`<div class="vn-group-controls" role="group" aria-label="${esc(t('play.groupAddress'))}">
      ${busy?'':people.map(p=>`<button type="button" class="subtle" data-group-address="${esc(p.id)}" aria-pressed="${groupAddress?.id===p.id}" title="${esc(t('play.groupAddress'))}">${esc(p.name)}</button>`).join('')}
      ${busy?'':`<button type="button" id="vn-group-go">${t('play.goTogether')}</button>`}
      ${talk.intimate_now?`<div class="vn-pace" role="group" aria-label="${esc(t('play.paceLabel'))}">${(busy?['stop']:['slower','continue','stop']).map(p=>`<button type="button" data-group-pace="${p}" class="vn-pace-${p}">${t('play.pace.'+p)}</button>`).join('')}</div>`:''}
    </div>`:'';
    const {turn,said}=currentExchange(silentTurn===talk?[]:lines);
    const sceneLabel=shownSceneLabel(lines);
    box.innerHTML=`<div class="vn-box vn-group">${portrait(talkCharacter,'vn-speaker')}<div class="vn-text"><div class="vn-exchange"><b class="vn-who">${esc(talkCharacter.name)}</b>${sceneLabel?`<span class="vn-beat">${esc(sceneLabel)}</span>`:''}
        ${said?`<p class="vn-group-palor"><b>Palor:</b> ${act(said.text)}</p>`:''}
        <div class="vn-say" aria-live="polite">${busy?`<span class="vn-typing">${t(silentTurn?'play.initiativePending':'play.waiting')}</span>`:turn.map(l=>`<p class="vn-group-line"><b>${esc(l.speaker_name||'?')}:</b> ${act(l.text)}</p>`).join('')}</div>
        </div>${showTools?clothingPanelHTML(talk,t,esc):''}${ended&&talk.summary?summaryCard(talk.summary):''}
        ${unavailable?`<p role="status">${t('play.groupUnavailable')}</p>`:''}
        ${controls}
        ${ended||unavailable||busy?'':'<div class="reply-panel" data-reply-panel="talk"></div>'}
        ${ended||unavailable?'':`<form id="play-form" class="vn-form"><textarea id="play-input" rows="1" aria-label="${esc(t('play.inputLabel'))}" maxlength="2000" autocomplete="off" placeholder="${esc(t('play.placeholderGroup'))}" aria-describedby="play-input-help"></textarea><button class="primary" ${busy?'disabled':''}>${t('play.send')}</button></form>`}
        <div class="vn-buttons">${talk?.id&&!busy?snapshotControls():''}${!photoMode&&!ended&&!unavailable&&!busy&&talk?.id?`<button type="button" id="vn-moment">✨ ${t('play.moment')}</button>`:''}${photoMode?`<button type="button" id="vn-group-hide-photo">${t('play.photoOff')}</button>`:''}<button type="button" id="vn-history">${t('play.history')}</button>${goodbyeButtons(lines,ended||unavailable)}</div></div></div>
      ${showHistory?`<div class="vn-history">${lines.map(l=>`<p><b>${l.speaker==='palor'?'Palor':esc(l.speaker_name||'?')}:</b> ${act(l.text)} ${l.id&&!busy?`<button type="button" data-picture-line="${esc(l.id)}" aria-label="${t('play.pictureLine')}">📷</button> <button type="button" data-chatgpt-scene="${esc(l.id)}">ChatGPT</button>`:''}${l.scene?`<button type="button" data-line-photo="${esc(l.id)}">${t('play.linePhoto')}</button>`:''}</p>`).join('')||`<p class="muted">—</p>`}</div>`:''}`;
    bindTalkControls();bindSnapshotButtons();
    for(const b of $$('[data-group-address]'))b.onclick=()=>{
      setGroupAddress(groupAddress?.id===b.dataset.groupAddress?null:b.dataset.groupAddress);
      updateLeadButton();
      focusComposer();
    };
    for(const b of $$('[data-group-pace]'))b.onclick=wrap(async()=>{
      const pace=b.dataset.groupPace;
      if((busy||savingControl.has(talk))&&pace!=='stop')return;
      if(pace==='stop'){groupStopVersion++;b.disabled=true;}
      const version=groupStopVersion,id=talk.id;
      busy=true;renderTalk();
      if(pace==='stop')$('.vn-group [data-group-pace="stop"]')?.setAttribute('disabled','');
      try{
        const next=await talkApi({conversation_id:id,pace},'/api/play/group-talk');
        if(version===groupStopVersion&&talk?.id===id){
          talk=next;
          if(pace==='stop')toast(t('play.paceStopped'));
        }
      }finally{if(version===groupStopVersion){busy=false;renderTalk();}}
    });
    if($('#vn-group-go'))$('#vn-group-go').onclick=wrap(chooseTogetherDestination);
    if($('#vn-moment'))$('#vn-moment').onclick=wrap(togglePhoto);
    if($('#vn-group-hide-photo'))$('#vn-group-hide-photo').onclick=()=>{photoOffFor=talk.id;forgetPhoto();hidePhoto();renderTalk();};
    $('#vn-history').onclick=()=>{showHistory=!showHistory;renderTalk();scrollHistoryEnd();};
    if($('#vn-tools'))$('#vn-tools').onclick=()=>{showTools=!showTools;renderTalk();};if($('#vn-talk-notes'))$('#vn-talk-notes').onclick=wrap(()=>openNotes(current||{people:[]}));
    showTalkReplies();
  }

  // ---- photo scenes: own pictures with comic speech bubbles -------------------------------
  let photoMode=false,photoSmall=false,photoList=[],photoIdx=0,photoFor=null,lastPhotoId=null,autoSceneId=null,sparkKey=null,photoOffFor=null,failedSceneLine=null;
  let autoAppearance=null,autoLineKey=null,staleAutoLine=null,photoObserver=null,photoRequest=0;
  const photoKey=item=>JSON.stringify([item.media_id,item.kind,item.start_at||0,item.description||'',item.composition||'photo',!!autoSceneId]);
  function hidePhoto(){
    photoMode=false;jointPhotoFor=null;photoRequest++;photoObserver?.disconnect();photoObserver=null;
    $('.vn')?.classList.remove('vn-photo-mode','vn-photo-small');
    $('.vn-photo')?.remove();
  }
  // A manually opened picture survives a reload. Revalidate a continued
  // catalogue or generated match against the latest committed turn.
  const photoMomentKey=()=>JSON.stringify([talk?.id,talk?.location_id,talk?.moved_at,talk?.lines?.findLast(l=>l.id&&!l.pending)?.id,
    talk?.body?.updated_at,talk?.clothing?.turn,talk?.participants?.map(p=>p.id),talk?.guests?.map(g=>g.id)]);
  function continuingSnapshot(item){
    if(!item?.current_for||talk?.status!=='open')return null;
    const shot=conversationSceneLine(talk.lines,{movedAt:talk.moved_at})?.scene;
    return shot?.current_for&&shot.media_id===item.media_id?shot:null;
  }
  const keptPhotoKey='lu-play-photo';
  function keepPhoto(item){
    if(!talk?.id||typeof item?.media_id!=='string')return;
    const kept={media_id:item.media_id,...(item.composition==='cutout'?{composition:'cutout'}:{}),kind:item.kind==='video'?'video':'image',at_place:item.at_place!==false,intimate:!!item.intimate,description:typeof item.description==='string'?item.description:null,start_at:Number(item.start_at)||0};
    if(photoFor&&item.current_for)kept.current_for=item.current_for;
    try{localStorage.setItem(keptPhotoKey,JSON.stringify({conversation_id:talk.id,moment:photoFor,item:kept}));}catch{}
  }
  function keptPhoto(){
    try{
      const saved=JSON.parse(localStorage.getItem(keptPhotoKey)||'null');
      if(saved?.conversation_id!==talk?.id||typeof saved?.item?.media_id!=='string')return null;
      if(saved.item.current_for){
        const shot=continuingSnapshot(saved.item);
        if(!shot){forgetPhoto();return null;}
        return {moment:photoMomentKey(),item:{...saved.item,...shot}};
      }
      if(saved.moment&&saved.moment!==photoMomentKey()){forgetPhoto();return null;}
      return saved;
    }catch{return null;}
  }
  function forgetPhoto(){try{localStorage.removeItem(keptPhotoKey);}catch{}}
  // Owner 2026-12-07: pictures and figures used organically. A shared act between two people in the
  // scene (the tracked body has contact, or the reply's beat is sex) belongs to a joint scene picture;
  // when it ends (Palor only watches, they talk again) the figures come back by themselves.
  let jointPhotoFor=null;
  const jointNow=()=>!!(talk?.body?.acts?.length||shownBeat(talk?.lines)==='sex');
  function syncScene(){
    if(photoMode&&photoFor&&photoFor!==photoMomentKey()){
      const current=continuingSnapshot(photoList[photoIdx]);
      if(current){
        // Keep the decoded picture and drop the previous turn's alternatives.
        photoList=[{...photoList[photoIdx],...current}];photoIdx=0;photoFor=photoMomentKey();
      }else{
        forgetPhoto();hidePhoto();photoFor=null;photoList=[];
      }
    }
    const joint=jointNow();
    if(photoMode&&!autoSceneId&&photoList.length&&jointPhotoFor===talk?.id&&!joint){
      jointPhotoFor=null;forgetPhoto();hidePhoto();photoList=[];placeBubbles();
      return;
    }
    if(photoMode&&!autoSceneId&&photoList.length){
      if(joint)jointPhotoFor=talk?.id||null;
      if($('.vn-photo')?.dataset.photoKey!==photoKey(photoList[photoIdx])){showPhoto();placeBubbles();}
      return;
    }
    const kept=!photoMode&&talk?.id&&photoOffFor!==talk.id?keptPhoto():null;
    if(kept){
      autoSceneId=null;photoList=[kept.item];photoIdx=0;photoFor=kept.moment||null;photoMode=true;showPhoto();placeBubbles();
      return;
    }
    const enabled=settings.auto_scene!==false&&talk&&talkChannel==='in_person'&&photoOffFor!==talk.id;
    // A matching scene picture or video wins over the paired cutout too (owner, 2026-11-30).
    const candidate=enabled?conversationSceneLine(talk.lines||[],{movedAt:talk.moved_at}):null;
    const line=photoRoleFit(talk?.body?.role_acts,candidate?.scene?.participant_roles)<0?null:candidate;
    const key=line?JSON.stringify([talk.id,line.id||line.created_at||talk.lines.indexOf(line),line.scene.media_id,line.scene.start_at||0]):null;
    if(!key||key===failedSceneLine){
      if(autoSceneId){hidePhoto();autoSceneId=null;photoList=[];}
      return;
    }
    const appearance=JSON.stringify(stagePeople().map(person=>[person.id,outfitOf(person),poseFor(person)?.expression||null]));
    // A prior matching picture must not conceal a newly changed outfit or posture.
    if(!line.scene.current_for&&key===autoLineKey&&autoAppearance!==appearance)staleAutoLine=key;
    if(key===staleAutoLine){if(autoSceneId){hidePhoto();autoSceneId=null;photoList=[];}return;}
    autoAppearance=appearance;autoLineKey=key;
    if(line.scene.media_id===autoSceneId&&$('.vn-photo')?.dataset.photoKey===photoKey(line.scene))return;
    // The old action no longer fits. Keep the figures on stage during decode.
    if(autoSceneId&&$('.vn-photo'))hidePhoto();
    autoSceneId=line.scene.media_id;photoList=[line.scene];photoIdx=0;photoFor=null;photoMode=true;
    showPhoto();
  }
  // The moment the conversation is at (the last reply's beat).
  const beatOf=lines=>[...(lines||[])].reverse().find(l=>l.beat)?.beat||null;
  const shownBeat=lines=>beatOf((lines||[]).filter(l=>!talk?.moved_at||!l.created_at||l.created_at>talk.moved_at));
  const shownSceneLabel=lines=>{
    if(talk&&Object.hasOwn(talk,'scene_label'))return talk.scene_label;
    const beat=shownBeat(lines);
    return beat&&beat!=='talk'?t('play.beat.'+beat):null;
  };
  // How his last reply landed: a heart or a crack floats up once per new reply.
  function sparkPop(last){
    if(!last||last.speaker!=='character'||!last.spark)return;const key=(talk?.id||'')+':'+(talk?.lines?.length||0);if(key===sparkKey)return;sparkKey=key;
    const box=$('.vn-box');if(!box)return;const el=document.createElement('span');el.className='vn-spark '+(last.spark>0?'vn-spark-up':'vn-spark-down');el.textContent=last.spark>0?'♥':'💔';el.setAttribute('aria-hidden','true');box.appendChild(el);setTimeout(()=>el.remove(),1600);
  }
  async function togglePhoto(){
    if(photoMode){photoOffFor=talk?.id||null;forgetPhoto();hidePhoto();return renderTalk();}
    if(busy)return;
    const lineId=talk?.lines?.at(-1)?.id;
    if(!talk?.id||!lineId||talk.status!=='open')return toast(t('play.noPhotos'));
    const moment=photoMomentKey(),personId=talkCharacter.id,version=++photoRequest;
    const query=new URLSearchParams({conversation_id:talk.id,line_id:lineId,...(lastPhotoId?{after:lastPhotoId}:{})});
    const r=await api('/api/play/photos/'+personId+'?'+query);
    if(version!==photoRequest||busy||moment!==photoMomentKey()||talkCharacter?.id!==personId)return;
    photoList=r.photos.filter(item=>photoRoleFit(talk?.body?.role_acts,item.participant_roles)>=0);
    if(!photoList.length)return toast(t('play.noPhotos'));
    photoOffFor=null;photoIdx=0;photoFor=moment;autoSceneId=null;photoMode=true;showPhoto();renderTalk();
  }
  let pendingPhoto=null;
  async function showPhoto(){
    const scene=$('.vn'),item=photoList[photoIdx],person=talkCharacter;
    if(!scene||!photoMode||!item||!person)return;
    const key=photoKey(item),cid=talk?.id;
    if($('.vn-photo')?.dataset.photoKey===key){fitPhoto();return;}
    if(pendingPhoto?.scene===scene&&pendingPhoto.key===key&&pendingPhoto.request===photoRequest)return;
    const request=++photoRequest,tag=item.kind==='video'?'VIDEO':'IMG';
    const current=()=>request===photoRequest&&photoMode&&scene.isConnected&&scene===$('.vn')&&
      cid===talk?.id&&photoList[photoIdx]&&photoKey(photoList[photoIdx])===key;
    const unavailable=()=>{
      if(!current())return;
      if(autoSceneId){failedSceneLine=autoLineKey;renderTalk();placeBubbles();return;}
      forgetPhoto();hidePhoto();photoOffFor=talk?.id;photoFor=null;photoList=[];renderTalk();toast(t('play.photoUnavailable'),true);
    };
    pendingPhoto={key,scene,request};
    let im;
    try{im=await preparePhoto(item,tag==='VIDEO'||item.composition==='cutout'?img(item.media_id):pic(item.media_id,1600));}
    catch{return unavailable();}
    finally{if(pendingPhoto?.request===request)pendingPhoto=null;}
    if(!current())return;
    scene.classList.add('vn-photo-mode');scene.classList.toggle('vn-photo-small',photoSmall);
    let box=$('.vn-photo');if(!box){box=document.createElement('div');box.className='vn-photo';box.innerHTML=`<div class="vn-photo-media"><div class="vn-photo-backdrop" aria-hidden="true"></div><img class="vn-photo-subject" alt=""></div>`;scene.insertBefore(box,$('#vn-dialog'));
      photoObserver?.disconnect();photoObserver=new ResizeObserver(fitPhoto);photoObserver.observe(box.querySelector('.vn-photo-media'));photoObserver.observe(scene);const dialog=$('#vn-dialog');if(dialog)photoObserver.observe(dialog);
    }
    const media=box.querySelector('.vn-photo-media');
    box.dataset.photoKey=key;box.classList.toggle('vn-actor-cutout',item.composition==='cutout');
    media.querySelector('img,video').replaceWith(im);
    if(!autoSceneId)keepPhoto(item);
    lastPhotoId=item.media_id;
    im.className='vn-photo-subject';im.alt=tag==='IMG'?(item.description||talkCharacter.name):'';media.querySelector('.vn-caption')?.remove();
    media.querySelector('.vn-photo-dismiss')?.remove();
    if(autoSceneId){
      const close=document.createElement('button');close.type='button';close.className='vn-photo-dismiss';close.textContent='×';close.setAttribute('aria-label',t('play.photoOff'));
      close.onclick=()=>{photoOffFor=talk?.id||null;hidePhoto();renderTalk();};
      media.appendChild(close);
    }
    // Reuse the same local preview as a soft backdrop; no second video decoder.
    media.querySelector('.vn-photo-backdrop').style.backgroundImage=tag==='IMG'&&item.composition!=='cutout'?`url("${pic(item.media_id,1600)}")`:'none';
    if(item.description){const cap=document.createElement('button');cap.type='button';cap.className='vn-caption';cap.textContent='ⓘ';cap.title=item.description;cap.onclick=()=>cap.classList.toggle('vn-caption-open');cap.dataset.text=item.description;media.appendChild(cap);}
    im.onerror=()=>{if(im.isConnected)unavailable();};
    if(tag==='VIDEO')im.play().catch(()=>{});
    if(autoSceneId){box.classList.remove('vn-scene-in');void box.offsetWidth;box.classList.add('vn-scene-in');}
    fitPhoto();placeBubbles();
    const acknowledge=()=>{
      if(!im.isConnected||!current())return;
      if(document.hidden){document.addEventListener('visibilitychange',acknowledge,{once:true});return;}
      const rect=im.getBoundingClientRect();
        if(rect.width>0&&rect.height>0&&rect.right>0&&rect.bottom>0&&rect.left<innerWidth&&rect.top<innerHeight){
          if(item.run_id)visiblePicture(item.run_id);
        api('/api/play/photos/seen',{character_id:person.id,conversation_id:cid,media_id:item.media_id}).catch(()=>{});
        }
    };
    requestAnimationFrame(()=>requestAnimationFrame(acknowledge));
  }
  // Fit the actual image box, so the fade follows its edges instead of the letterbox.
  // Without a verified person region, keep the full frame rather than guessing a crop.
  function fitPhoto(){
    const scene=$('.vn'),box=$('.vn-photo'),media=box?.querySelector('.vn-photo-media'),im=media?.querySelector('.vn-photo-subject');if(!scene||!im)return;
    const dialog=$('#vn-dialog');if(dialog)box.style.setProperty('--photo-dialog-height',`${Math.ceil(dialog.getBoundingClientRect().height)}px`);
    const w=im.naturalWidth||im.videoWidth,h=im.naturalHeight||im.videoHeight;if(!w||!h)return;
    const scale=Math.min(media.clientWidth/w,media.clientHeight/h);im.style.width=`${w*scale}px`;im.style.height=`${h*scale}px`;
  }
  // Live chat beside the picture: the recent lines as named bubbles (his on the left,
  // Palor's on the right), newest at the bottom, like a messenger thread.
  function placeBubbles(){fitPhoto();}
  // The history opens at the newest lines (owner audit 2026-12-01: it opened at the first line).
  function scrollHistoryEnd(){const h=$('.vn-history');if(h)h.scrollTop=h.scrollHeight;}
  // 2026-11-30: the bubble strip is scrollable; like a messenger it shows the newest line, so a
  // long reply is never cut at its end. During the typewriter it follows the text unless the
  // owner scrolled up to read (keep=true only pins when it was already at the bottom).
  function pinExchange(keep=false){
    const ex=$('.vn-exchange');if(!ex)return;
    if(keep&&ex.scrollHeight-ex.clientHeight-ex.scrollTop>40)return;
    const reply=[...ex.querySelectorAll('.vn-reply-bubble')].pop();
    ex.scrollTop=reply&&reply.offsetHeight>ex.clientHeight?reply.offsetTop-ex.offsetTop:ex.scrollHeight;
  }
  // Visual-novel typewriter for a character's new line; a click on it shows it all.
  let typedKey=null,typer=null;
  function typeOut(last,waiting){
    clearInterval(typer);
    const el=$('.vn-say');if(!el||waiting||!last||last.speaker!=='character')return;
    const key=(talk?.id||'')+':'+(talk?.lines?.length||0);if(key===typedKey)return;typedKey=key;
    if(liveShown){liveShown=false;return;}
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const full=last.text;let n=0;el.textContent='';
    const finish=()=>{clearInterval(typer);el.innerHTML=act(full);pinExchange(true);};
    el.onclick=finish;
    const step={slow:1,normal:2,fast:5}[settings.text_speed]||2;if(settings.text_speed==='instant')return finish();
    typer=setInterval(()=>{n+=step;if(!el.isConnected)return clearInterval(typer);el.innerHTML=act(full.slice(0,n));pinExchange(true);if(n>=full.length)finish();},18);
  }
  // Ends the open in-person talk: saves it (when there was a real exchange) and clears the
  // dialogue, the photo scene and its chat.
  function leaveTalk(){
    // Any open talk is ended on leaving: one with only his opening line is closed quietly by the
    // server (no AI call). Before, such a talk stayed open unseen and blocked waiting (2026-11-15).
    let closing;
    groupTalk=false;rememberScene(null);if(talk&&talk.status==='open'&&(talk.lines.length>=1||talk.from_group)){const id=talk.id,name=talkCharacter?.name||'';
      // Saved in the background; a failure stays on screen with "Újra" instead of vanishing.
      const save=()=>api(`/api/play/conversations/${id}/end`,{}).then(r=>{clearNotice('end:'+id);toast(r.summary?.milestone?'★ '+r.summary.milestone:t('play.savedToast'));}).catch(()=>showNotice('end:'+id,t('play.endFailed',{name}),save));
      closing=save();}
    talkCharacter=null;talk=null;showHistory=false;autoSceneId=null;forgetPhoto();
    hidePhoto();photoSmall=false;photoFor=null;photoList=[];photoIdx=0;lastPhotoId=null;
    return closing;
  }
  // Scene guests (2026-11-18): a new man joins the scene; his profile picture is made by OpenAI
  // (paid, only when the owner says yes). While it is being made, the talk is re-read every 8 s.
  let guestPoll=0;
  // Click a character picture in the talk (speaker portrait, guest picture) to see it large;
  // a click anywhere, the ✕ or Esc closes it (owner, 2026-11-18).
  function openZoom(src,alt){
    $('.vn-zoom')?.remove();
    const box=document.createElement('div');box.className='vn-zoom';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',alt||t('play.inspectPerson',{name:''}));
    box.innerHTML=`<img src="${esc(src)}" alt="${esc(alt||'')}"><button type="button" class="vn-zoom-close" aria-label="${esc(t('common.closeDialog'))}">✕</button>`;
    const close=()=>{box.remove();document.removeEventListener('keydown',onKey);};
    const onKey=e=>{if(e.key==='Escape')close();};
    box.onclick=close;document.addEventListener('keydown',onKey);document.body.appendChild(box);focusOverlay(box,close);
  }
  function bindZoom(){
    for(const im of $$('.vn-box img.vn-speaker,img.vn-guest-pic')){
      let button=im.closest('.vn-portrait-button');if(!button){button=document.createElement('button');button.type='button';button.className='vn-portrait-button';im.replaceWith(button);button.append(im);}
      button.setAttribute('aria-label',t('play.inspectPerson',{name:im.alt||''}));button.onclick=()=>openZoom(im.src.replace(/([?&]w=)\d+/,'$11600'),im.alt);im.onclick=null;
    }
  }
  function bindGuests(guests){
    bindZoom();
    if($('#vn-guest-add'))$('#vn-guest-add').onclick=wrap(async()=>{
      const guest=await ask({title:t('modal.guestTitle'),fields:[{name:'hint',label:t('play.guestHintPrompt'),multiline:true,maxLength:2000},{name:'portrait',label:t(settings.guest_image_provider==='sogni'?'modal.guestSogniPortrait':'modal.guestPortrait'),type:'checkbox',value:false}],accept:t('modal.continue')});if(!guest)return;const {hint,portrait}=guest;
      busy=true;renderTalk();
      try{talk=await api('/api/play/guests',{conversation_id:talk.id,hint:hint.trim(),portrait});const g=talk.guests?.at(-1);if(g)toast(t('play.guestJoined',{name:g.name}));if(g&&portrait&&settings.guest_image_provider==='sogni')await openAssetGeneration({kind:'guest',targetId:g.id,api,onSaved:async()=>{talk=await api('/api/play/conversations/'+talk.id);renderTalk();}});}
      finally{busy=false;renderTalk();}
    });
    for(const b of $$('[data-guest-intimate]'))b.onclick=wrap(async()=>{if(!await confirmBox(t('play.guestIntimateConfirm')))return;talk=await api(`/api/play/guests/${b.dataset.guestIntimate}/intimate`,{});renderTalk();});
    for(const b of $$('[data-guest-bare]'))b.onclick=wrap(async()=>{if(!await confirmBox(t('play.guestBareConfirm')))return;talk=await api(`/api/play/guests/${b.dataset.guestBare}/shirtless`,{});renderTalk();});
    for(const b of $$('[data-guest-renew]'))b.onclick=wrap(async()=>{if(settings.guest_image_provider==='sogni'){await openAssetGeneration({kind:'guest',targetId:b.dataset.guestRenew,api,onSaved:async()=>{talk=await api('/api/play/conversations/'+talk.id);renderTalk();}});return;}if(!await confirmBox(t('play.guestRenewConfirm')))return;talk=await api(`/api/play/guests/${b.dataset.guestRenew}/pictures`,{});renderTalk();});
    for(const b of $$('[data-guest-leave]'))b.onclick=wrap(async()=>{talk=await api(`/api/play/guests/${b.dataset.guestLeave}/leave`,{});renderTalk();});
    for(const b of $$('[data-guest-save]'))b.onclick=wrap(async()=>{const r=await api(`/api/play/guests/${b.dataset.guestSave}/save`,{});talk=r;toast(t(r.saved?.picture?'play.guestSavedToastPic':'play.guestSavedToast',{name:r.saved?.name||''}));renderTalk();});
    clearTimeout(guestPoll);
    if(talk?.id&&guests.some(g=>g.image==='pending'||g.bare==='pending'||g.intimate==='pending')){const id=talk.id;guestPoll=setTimeout(()=>{if(talk?.id!==id||busy)return;api('/api/play/conversations/'+id).then(v=>{if(talk?.id===id&&!busy){talk={...talk,guests:v.guests,intimate_now:v.intimate_now};renderTalk();}}).catch(()=>{});},8000);}
  }
  // Places Palor can name with "@" or pick in "Menjünk" (2026-11-23): his own town first.
  const mentionPicked=new Map();
  // here: Palor's own place too (on the phone: "gyere ide, a @Kocsmába").
  function mentionPlaces({here=false}={}){
    const mine=townOf(data.node_id)?.id;
    return data.nodes.filter(n=>n.location_id&&n.placed!==false&&(here||n.id!==data.node_id)).map(n=>{const tw=townOf(n.id),par=n.parent_id&&n.parent_id!==tw?.id?node(n.parent_id):null;
      return {id:n.id,label:label(n),town:[tw&&tw.id!==n.id?label(tw):'',par?label(par):''].filter(Boolean).join(' · '),near:!!mine&&tw?.id===mine};})
      .sort((a,b)=>(b.near-a.near)||a.town.localeCompare(b.town,'hu')||a.label.localeCompare(b.label,'hu'));
  }
  function bindMentions(sel,opts={}){attachMentions($(sel),()=>mentionPlaces(opts),{esc,picked:mentionPicked});}
  // "@place" that names nothing: say so, and keep the line in the field.
  function mentionProblem(m){toast(t(m.error==='ambiguous'?'play.mentionAmbiguous':'play.mentionUnknown',{name:m.token}),true);}
  // Face to face: Palor suggests going there together; on yes a short transition plays, both
  // travel, and the same talk goes on at the new place.
  async function chooseTogetherDestination(event,companion=null,{initial,separate=false,phone=false}={}){
    const origin=phone?phoneTalk:talk,group=!phone&&groupTalk;
    const allowMeeting=!group&&origin?.mode==='normal'&&!origin.guests?.length;
    if(!group&&$(phone?'#phone-input':'#play-input')?.value?.trim())return toast(t('play.meeting.draft'));
    const publicStop=n=>!n.passage&&!n.region&&!n.street_section&&!['area','home','room','work','vehicle'].includes(n.place_kind);
    const places=mentionPlaces({here:phone}).filter(p=>!node(p.id).archived&&(!phone||publicStop(node(p.id))));
    if(!places.length)return toast(t('play.meeting.unavailable'),true);
    const title=phone?t('play.meeting.phoneTitle'):group?t('play.groupGoTitle'):t('play.goTogetherTitle',{name:talkCharacter.name});
    const plan=meetingPlan(origin,data.node_id),options=meetingOptions(data.clock).slice(phone?1:0);
    const first=places.find(p=>p.id===(initial||plan?.node_id))||places[0];
    const r=await ask({title,message:allowMeeting?t(phone?'play.meeting.phoneNote':'play.meeting.choose'):'',accept:t(group?'play.groupNext':'play.goTogetherSend'),fields:[
      {name:'node_id',label:t('play.goTogetherPlace'),required:true,value:first.id,options:places.map(p=>[p.id,(p.town?p.town+' · ':'')+p.label])},
      ...(allowMeeting?[{name:'when',label:t('play.meeting.mode'),required:true,value:options[separate&&!phone?1:0][0],options}]:[]),
      {name:'text',label:t('play.goTogetherText'),maxLength:2000}]});
    if(!r?.node_id||(phone?phoneBusy||phoneTalk!==origin:busy||talk!==origin))return;
    if(!phone&&(!r.when||r.when==='together'))return goTogetherTo(r.node_id,r.text.trim(),companion);
    const place=places.find(p=>p.id===r.node_id);
    if(!place)return;
    if(!publicStop(node(place.id)))return toast(t('play.meeting.publicOnly'),true);
    const text=meetingLine(r.when,[place.town,place.label].filter(Boolean).join(' · '),r.text);
    if(text.length>2000)return toast(t('play.meeting.tooLong'),true);
    // A proposed time goes through a real spoken turn. Only his reply can
    // make an appointment. Do not send a second, independent invitation.
    if(phone)return submitWith('#phone-input','#phone-form',text);
    const result=await sendLine(text,()=>talkApi({conversation_id:origin.id,text}));
    if(result?.mood&&talkCharacter)moodBy.set(talkCharacter.id,result.mood);
    refreshStage();
  }
  function meetingNotice(before,after){
    const plan=after?.meeting;
    if(plan?.state==='booked'&&(before?.meeting?.state!=='booked'||before.meeting.appointment_id!==plan.appointment_id))
      toast(t('play.meeting.saved',{place:plan.place,when:meetingTime(plan)}));
  }
  function bindMeeting(box,plan,origin){
    const card=box.querySelector('.vn-meeting'),phone=origin.channel==='phone';
    const currentChat=()=>phone?phoneTalk===origin&&phoneWith===origin.character.id&&mode==='messages':talk===origin;
    const usable=()=>currentChat()&&card?.isConnected&&!(phone?phoneBusy:busy)&&!openingPlace&&!travelling;
    const eta=card?.querySelector('[data-meeting-eta]');
    if(eta&&plan.actions.includes('travel'))etaFor([plan.node_id]).then(minutes=>{
      if(!usable())return;
      const caption=arrivalCaption(data.clock,plan,minutes[plan.node_id]);
      if(caption){eta.textContent=caption;if(!phone)fitStage();}
    }).catch(()=>{});
    for(const button of card.querySelectorAll('[data-meeting-action]'))button.onclick=wrap(async event=>{
      const action=button.dataset.meetingAction;
      if(!usable()||!plan.actions.includes(action))return;
      if(['travel','later','together','change','plan'].includes(action)&&$(phone?'#phone-input':'#play-input')?.value?.trim())
        return toast(t('play.meeting.draft'));
      if(phone&&action==='travel'&&talk?.status==='open'&&talk.channel==='in_person')return toast(t('play.meeting.busy'));
      if(['travel','together'].includes(action)&&(!node(plan.node_id)||node(plan.node_id).archived))
        return toast(t('play.meeting.unavailable'),true);
      if(action==='together')return goTogetherTo(plan.node_id,t('play.meeting.togetherLine'));
      if(action==='plan'||action==='change')return chooseTogetherDestination(event,null,{initial:plan.node_id,separate:true,phone});
      if(action==='cancel'&&!await confirmBox(t('play.meeting.cancelAsk'),{title:t('play.meeting.cancelTitle'),accept:t('play.meeting.cancel')}))return;
      if(!usable())return;
      const leave=action==='travel'||action==='later';
      if(phone)phoneBusy=true;
      else{busy=true;renderTalk();}
      try{
        // Save a separate departure before moving. If the close fails,
        // keep this conversation on screen with the booking intact.
        const updated=leave?await api('/api/play/conversations/'+origin.id+'/end',{}):
          await api('/api/play/talk/meeting',{conversation_id:origin.id,line_id:plan.line_id,action});
        if(!currentChat())return;
        if(phone)phoneTalk=updated;
        else{talk=updated;if(leave)leaveTalk();}
        meetingNotice(origin,updated);
      }finally{
        if(phone){
          phoneBusy=false;
          if(mode==='messages'&&phoneWith===origin.character.id){
            phoneDraft=$('#phone-input')?.value||'';
            await renderMessages();
          }
        }else{busy=false;renderTalk();refreshStage();}
      }
      if(leave&&(phone?mode==='messages'&&phoneWith===origin.character.id:!talkCharacter)){
        if(action==='later')toast(t('play.meeting.saved',{place:plan.place,when:meetingTime(plan)}));
        if(action==='travel'||!phone)await openPlace(action==='travel'?plan.node_id:data.node_id);
      }
    });
  }
  async function proposeWagerDate(snapshot,stillHere){
    if(!stillHere()||groupTalk)return;
    if($('#play-input')?.value?.trim()){toast('Előbb küldd el vagy töröld a megkezdett üzenetet.');return;}
    const places=mentionPlaces({here:true}).filter(p=>{const n=node(p.id);return !n.archived&&!n.passage&&!n.region;});
    const {slots,based_on}=snapshot.side_game.date;
    if(!places.length||!slots.length)return;
    const choice=await ask({title:'Szkanderrandi · '+snapshot.character.name,
      message:'Ha igent mond erre a helyre és időre, a randi bekerül a Kapcsolatok közé.',
      accept:'Megkérdezem',fields:[
        {name:'place',label:'Hely',required:true,value:places.find(p=>p.id===data.node_id)?.id||places[0].id,
          options:places.map(p=>[p.id,(p.town?p.town+' · ':'')+p.label])},
        {name:'time',label:'Időpont',required:true,value:'0',options:slots.map((s,i)=>[String(i),s.day+' · '+s.label])}
      ]});
    if(!choice||!stillHere())return;
    const slot=slots[Number(choice.time)],text=wagerDateLine(node(choice.place),slot);
    const wager_date={based_on,node_id:choice.place,day:slot.day,slot:slot.id};
    const result=await sendLine(text,()=>talkApi({conversation_id:snapshot.id,text,wager_date}));
    if(result?.id!==snapshot.id)return;
    if(result.side_game?.result)toast(result.side_game.result);
    if(result.mood&&talkCharacter)moodBy.set(talkCharacter.id,result.mood);
    refreshStage();
  }
  function roomOfferHTML(offer){
    return `<aside class="vn-meeting" aria-label="Meghívás"><div class="vn-meeting-info">
      <div class="vn-meeting-place"><span>Meghívás</span> <strong>${esc(offer.label)}</strong></div></div>
      <div class="vn-meeting-actions"><button type="button" data-room-answer="yes">Igen, menjünk!</button>
      <button type="button" data-room-answer="no">Nem, maradjunk itt.</button></div></aside>`;
  }
  function bindRoomOffer(box,source){
    for(const button of box.querySelectorAll('[data-room-answer]'))button.onclick=()=>{
      const input=box.querySelector('#play-input');
      if(!input?.form||talk!==source||busy||savingControl.has(source))return;
      input.value=button.textContent;
      delete input.dataset.offered;
      input.form.requestSubmit();
    };
  }
  // The committed turn already moved both people. Read only the resulting
  // projections, including on undo. Retrying a failed read must never resend a turn.
  async function showRoomMove(source){
    const move=source.room_move,origin=data;
    const valid=()=>synced&&!studio&&source===talk&&origin===data&&talkChannel==='in_person';
    if(!move?.node_id||!valid())return;
    try{
      const [place,presence]=await Promise.all([
        api('/api/play/place/'+encodeURIComponent(move.node_id)+'?preview=1'),api('/api/play/map-presence')
      ]);
      if(!valid())return;
      if(place.node.id!==move.node_id||presence.node_id!==move.node_id||place.node.location_id!==source.location_id)
        throw Error('A helyszín időközben megváltozott.');
      const rows=new Map(presence.people.map(p=>[p.id,p]));
      data={...data,node_id:move.node_id,previous_id:Object.hasOwn(presence,'previous_id')?presence.previous_id:move.from_id,clock:presence.clock||data.clock,
        preview_steps:presence.preview_steps||{},people:data.people.map(p=>rows.has(p.id)?{...p,...rows.get(p.id)}:p)};
      current=place;
      talkCharacter=place.people.find(p=>p.id===talkCharacter?.id)||source.character||talkCharacter;
      clearNotice('room-move');
      const restore=openTalkPanels();
      forgetPhoto();hidePhoto();photoSmall=false;photoFor=null;photoList=[];photoIdx=0;lastPhotoId=null;
      autoSceneId=null;jointPhotoFor=null;autoAppearance=null;autoLineKey=null;staleAutoLine=null;
      await render(root,{reuse:true});
      restore();
    }catch{
      if(synced&&talk===source)showNotice('room-move','A kör mentve, de a helyszín frissítése nem sikerült.',()=>showRoomMove(source));
    }
  }
  async function goTogetherTo(nodeId,text='',companion=null){
    const invited=groupTalk?(companion?[companion]:await chooseGroupParticipants(talk?.participants||[],esc,{travel:true})):null;
    if(groupTalk&&!invited)return;
    const version=groupStopVersion;
    const who=talkCharacter;const box=$('#play-input');if(box)box.value='';talkDraft='';
    busy=true;renderTalk();let out;
    try{out=await api('/api/play/go-together',{...(talk?.id&&talk.status==='open'?{conversation_id:talk.id}:{character_id:who.id}),node_id:nodeId,...(physicalRoute(data,studio)?{neighborhood:true}:{}),...(text?{text}:{}),...(invited?{character_ids:invited.map(p=>p.id)}:{})});
      if(version!==groupStopVersion){
        if(out.together?.departure_line)await api('/api/play/go-together/cancel',{conversation_id:out.id,departure_line:out.together.departure_line});
        return;
      }
      talk=out;clearNotice('talk');}
    catch(e){if(version!==groupStopVersion)return;if(text)failedText=text;throw e;}
    finally{if(version===groupStopVersion){busy=false;renderTalk();}}
    if(out.mood){moodBy.set(who.id,out.mood);refreshStage();}
    if(out.together?.status!=='accepted'){toast(invited?t('play.groupStayed'):t('play.goTogetherNo',{name:who.name}),true);return;}
    // Let his reply be read. The confirmed trip stages the walk together.
    const id=out.id,departure={line:out.together.departure_line,used:false};
    try{
      await new Promise(res=>setTimeout(res,1400));
      if(version!==groupStopVersion||talk!==out||busy)return;
      await openPlace(nodeId,{departure});
    }finally{
      if(!departure.used&&departure.line)await api('/api/play/go-together/cancel',{conversation_id:id,departure_line:departure.line});
    }
    // The talk now knows it moved (moved_at): the earlier place's scene picture is dropped.
    if(talk?.id===id){talk=await api('/api/play/conversations/'+id);renderTalk();}
  }
  function rememberSceneTools(){
    const panels=new Map();
    for(const selector of ['.vn-scene-state','.vn-body']){
      const el=$(selector);
      if(el?.open)panels.set(selector,el.scrollTop);
    }
    const field=$('#vn-body-text'),focused=field&&document.activeElement===field;
    const start=field?.selectionStart,end=field?.selectionEnd;
    return (draft=field?.value)=>{
      for(const [selector,scroll] of panels){
        const panel=$(selector);
        if(panel){panel.open=true;panel.scrollTop=scroll;}
      }
      const input=$('#vn-body-text');
      if(input&&draft!==undefined){
        input.value=draft;
        if(focused){input.focus({preventScroll:true});input.setSelectionRange(start,end);}
      }
    };
  }
  // Only redraw the two trackers for late server updates. The composer, its
  // choices, and any half-written position correction must remain intact.
  function refreshSceneTools(){
    const tools=$('.vn-scene-tools');
    if(!tools)return;
    const restore=rememberSceneTools();
    tools.innerHTML=sceneStateHTML(talk,t,esc)+bodyPanelHTML(talk,t,esc);
    restore();
    bindSceneTools();
  }
  function bindSceneTools(){
    bindBodyCorrections($('.vn-scene-tools'),{talk,api,wrap,current:()=>busy?null:talk,saved:(kind,draft)=>{
      const scene=kind==='leader_id'||kind==='tempo_id',restore=rememberSceneTools();
      if(!scene)for(const l of talk.lines)if(l.scene){delete l.scene.current_for;delete l.scene.preview_for;}
      renderTalk();restore(draft);
      toast(scene?t('play.sceneState.saved'):kind?t('play.body.rolesSaved'):t('play.body.saved'));
    }});
  }
  function bindTalkControls(){
    // After two lines the talk shows "Elköszönök" (#play-end) instead of "Mégse" (#play-close):
    // the missing button threw here and left the send form without its handler (2026-11-13).
    if($('#play-close'))$('#play-close').onclick=wrap(async()=>{
      const place=current,changed=place?.people?.some(p=>p.id===talkCharacter?.id&&(p.personal_decision||p.room_return));
      const closing=leaveTalk();
      const refresh=(place?.initiative||changed)&&atArrival(place);
      if(refresh)place.initiative=null;
      renderTalk();refreshStage();
      if(refresh){await closing;await reloadArrivalGesture(place);}
    });
    // Testhelyzet panel (2026-11-30): the owner's correction of the tracked body position.
    const gallery=$('.vn-poses');
    if(gallery)gallery.ontoggle=wrap(async()=>{
      if(!gallery.open)return;
      const id=talk.id,list=gallery.querySelector('#vn-pose-list');
      const data=await api('/api/play/conversations/'+id+'?poses=1');
      if(talk?.id!==id||!list.isConnected)return;
      list.innerHTML='<button type="button" data-expand-poses>Nagy nézet</button><p><strong class="pose-blue">'+esc(data.names[0])+'</strong> és <strong class="pose-orange">'+esc(data.names[1])+'</strong></p>'+
        '<details class="pose-measures"><summary>Testméretek és anatómiai részletek</summary><p>A felsorolt méretek a profilból származnak. A tartományok közepét használom. A többi arány szemléltető. A testhelyzethez igazítás közelítő. A mozgáspróba a belső ívhosszt és a támaszok terhelését is becsüli. Mind a négy vázlat azonos léptékű. A bal alsó mérce 5 cm. A két állapot megtekintése nem módosítja a jelenetet.</p>'+
        data.names.map((name,i)=>'<section><b>'+esc(name)+'</b><p>'+esc(data.dimensions[i].join(' · ')||'Nincs felismert méret. A vázlat alapparányokat használ.')+'</p><div class="pose-details">'+['Nyugalmi','Merev'].map((state,j)=>'<figure><img alt="'+state+' vázlat" src="'+data.details[i*2+j]+'"><figcaption>'+state+'</figcaption></figure>').join('')+'</div></section>').join('')+'</details>'+
        '<p>Az alkalmazás módosítja a testhelyzetet és a képleírást. A többi vázlat előnézet. A jelenetben már rögzített érintkezéshez illő pózok választhatók.</p>'+
        '<div class="pose-grid">'+data.items.sort((a,b)=>Number(b.available)-Number(a.available)).map(p=>
          '<article>'+p.svg+'<b>'+esc(p.name)+'</b>'+(p.note?'<small>'+esc(p.note)+'</small>':'')+'<button type="button" data-motion="'+esc(p.key)+'">Mozgás és terhelés</button><small aria-live="polite"></small>'+(p.available?'<button type="button" data-pose="'+esc(p.key)+'" '+(p.selected?'disabled':'')+'>'+(p.selected?'Jelenlegi póz':'Póz alkalmazása')+'</button>':'<small>Előnézet</small>')+'</article>').join('')+'</div>';
      const expand=list.querySelector('[data-expand-poses]');
      expand.onclick=()=>{
        const host=list.parentElement,dialog=document.createElement('dialog');
        dialog.className='vn-poses pose-dialog';dialog.setAttribute('aria-label','Vizuális póztár');
        dialog.innerHTML='<button type="button">Bezárás</button>';
        dialog.firstElementChild.onclick=()=>dialog.close();
        host.append(dialog);dialog.append(list);expand.hidden=true;
        dialog.onclose=()=>{host.append(list);expand.hidden=false;dialog.remove();expand.focus();};
        dialog.showModal();
      };
      const motion=(key,transition=false)=>api('/api/play/conversations/'+id+'?poses=1&motion='+encodeURIComponent(key)+'&revision='+data.revision+'&transition='+(transition?'1':'0'));
      for(const button of list.querySelectorAll('[data-motion]'))button.onclick=wrap(async()=>{
        const card=button.closest('article'),note=button.nextElementSibling;
        button.disabled=true;
        try{
          note.textContent='A köztes helyzetek ellenőrzése…';
          const result=await motion(button.dataset.motion);
          if(!card.isConnected)return;
          if(result.mode==='cycle'){
            note.textContent='';
            const item=data.items.find(p=>p.key===button.dataset.motion);
            showCycle({parent:list,name:item.name,names:data.names,result,phase:item.selected?data.phase:null,
              apply:item.available?async phase=>{
                if(talk?.id!==id||busy||!list.isConnected)throw Error('A jelenet közben megváltozott.');
                const updated=await api('/api/play/conversations/'+id+'/body',{pose:item.key,phase,revision:data.revision});
                if(talk?.id!==id)return;
                talk=updated;renderTalk();$('.vn-picture-description')?.setAttribute('open','');toast('A kiválasztott mozgásfázis és a képleírás frissült.');
              }:null});
            return;
          }
          if(result.loads){
            card.querySelector('.static-load')?.remove();
            const info=document.createElement('details');info.className='static-load';info.innerHTML='<summary>Támaszok és súlyeloszlás</summary>';
            loadPanel(result.loads,data.names,info);card.append(info);
          }
          if(!result.frames.length){note.textContent='A testek ütköznének, ezért a póz mozdulatlan marad.';return;}
          const svg=card.querySelector('svg'),image=document.createElement('img');
          image.alt='Légzés és a támaszkodó felületek alakváltozása';image.style.width='100%';
          image.src=result.frames[0];svg.replaceWith(image);
          note.textContent='Légzés és enyhe terhelésváltás';
          try{
            for(let i=0;i<=32&&card.isConnected;i++){
              image.src=result.frames[8-Math.abs(8-i%16)];
              await new Promise(resolve=>setTimeout(resolve,145));
            }
          }finally{image.replaceWith(svg);}
        }finally{button.disabled=false;}
      });
      for(const button of list.querySelectorAll('[data-pose]'))button.onclick=wrap(async()=>{
        if(talk?.id!==id||busy)return;
        let cut=false;
        if(data.items.some(p=>p.selected)){
          const transition=await motion(button.dataset.pose,true);
          cut=transition.mode==='cut';
          if(transition.mode==='move'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
            const svg=button.closest('article').querySelector('svg');
            if(svg){
              const image=document.createElement('img');image.style.width='100%';svg.replaceWith(image);
              try{for(const frame of transition.frames){image.src=frame;await new Promise(resolve=>setTimeout(resolve,80));}}
              finally{image.replaceWith(svg);}
            }
          }
          if(talk?.id!==id||busy||!list.isConnected)return;
        }
        const updated=await api('/api/play/conversations/'+id+'/body',{pose:button.dataset.pose,revision:data.revision});
        if(talk?.id!==id)return;
        talk=updated;renderTalk();$('.vn-picture-description')?.setAttribute('open','');toast(cut?'A köztes mozgás nem volt biztonságosan ábrázolható. A póz és a képleírás közvetlenül váltott.':'A póz és a képleírás frissült.');
      });
    });
    if($('#vn-copy-description'))$('#vn-copy-description').onclick=wrap(async()=>{await navigator.clipboard.writeText(talk.picture_description);toast('Képleírás másolva.');});
    bindSceneTools();
    if($('#play-form')){
      const mentions=!groupTalk&&talkChannel==='in_person';if(mentions)bindMentions('#play-input');
      $('#play-form').onsubmit=wrap(async e=>{e.preventDefault();const text=($('#play-input')?.value||'').trim();if(!text||busy||savingControl.has(talk))return;
        // "Menjünk a @Rejtekhelyre!" (2026-11-23): the line itself suggests going there together.
        const m=mentions&&!narratorInput(text).requests.length?resolveMention(text,mentionPlaces(),mentionPicked):null;
        if(m?.error)return mentionProblem(m);
        if(m){await goTogetherTo(m.id,m.text);return;}
        const choice=choiceOrigin($('#play-input'),text,talk);
        const address=groupTalk&&groupAddress?.talk===talk?.id&&groupAddress?{address_id:groupAddress.id}:{};
        talk=await sendLine(text,()=>groupTalk?talkApi(talk?{conversation_id:talk.id,text,...choice,...address}:{text},'/api/play/group-talk'):talkApi(talk?{conversation_id:talk.id,text,...choice}:{character_id:talkCharacter.id,channel:talkChannel,text,...choice}));
        if(talk?.dispersed)toast(t('play.groupDispersed'));
        if(talk?.mood){moodBy.set(talkCharacter.id,talk.mood);refreshStage();}else if(groupTalk)refreshStage();
        if(!choice.selected_offer||!settings.quick_send)$('#play-input')?.focus();});
    }
    bindVenueTrial();
    if($('#play-end'))$('#play-end').onclick=wrap(async()=>{busy=true;renderTalk();try{talk=await api(`/api/play/conversations/${talk.id}/end`,{});toast(talk.summary?.milestone?'★ '+talk.summary.milestone:t('play.savedToast'));}finally{busy=false;renderTalk();}});
  }

  // ---- Palor's phone: contacts on the left, one chat thread per contact -------------------
  let phoneWith=null,phoneTalk=null,phoneBusy=false,phoneExtra=null,phoneDraft='',phoneSummon=false;
  // "Gyere ide" (2026-11-23): town, then place, like the invitation in Kapcsolatok.
  function summonRow(){
    const places=data.nodes.filter(n=>n.location_id&&n.placed!==false),ts=towns().filter(tw=>places.some(n=>under(tw.id).includes(n.id)));
    return `<div class="rel-invite phone-summon"><b>${t('play.summon')}</b><select id="ps-town" aria-label="${esc(t('play.inviteTown'))}">${ts.map(tw=>`<option value="${esc(tw.id)}">${esc(label(tw))}</option>`).join('')}</select><select id="ps-place" aria-label="${esc(t('play.invitePlace'))}"></select><button type="button" class="primary" id="ps-go" ${phoneBusy?'disabled':''}>${t('play.summonSend')}</button></div>`;
  }
  function bindSummon(who){
    const town=$('#ps-town');if(!town)return;
    const places=data.nodes.filter(n=>n.location_id&&n.placed!==false);
    const fill=()=>{const set=new Set(under(town.value));$('#ps-place').innerHTML=places.filter(n=>set.has(n.id)).sort((a,b)=>(a.path||label(a)).localeCompare(b.path||label(b),'hu')).map(n=>`<option value="${esc(n.id)}"${n.id===data.node_id?' selected':''}>${esc(label(n))}${n.parent_id&&n.parent_id!==town.value&&node(n.parent_id)?` · ${esc(label(node(n.parent_id)))}`:''}</option>`).join('');};
    const mine=townOf(data.node_id)?.id;if(mine&&[...town.options].some(o=>o.value===mine))town.value=mine;town.onchange=fill;fill();
    $('#ps-go').onclick=wrap(async()=>{const nodeId=$('#ps-place').value;if(!nodeId||phoneBusy)return;const text=($('#phone-input')?.value||'').trim();await summonTo(who,nodeId,text);});
  }
  async function summonTo(who,nodeId,text=''){
    if(phoneBusy)return;phoneBusy=true;await renderMessages();
    try{const r=await api('/api/play/summon',{...(phoneTalk?.status==='open'?{conversation_id:phoneTalk.id}:{character_id:who.id}),node_id:nodeId,...(text?{text}:{})});phoneTalk=r;phoneSummon=false;clearNotice('talk');
      toast(r.summon?.status==='accepted'?t('play.summonYes',{name:who.name,place:r.summon.place,minutes:r.summon.minutes}):t('play.inviteNo.'+r.summon?.reason,{name:who.name}),r.summon?.status!=='accepted');}
    catch(err){if(text)phoneDraft=text;throw err;}
    finally{phoneBusy=false;await renderMessages();}
  }
  const phoneMedia=m=>`<span class="phone-media${m.blur?' phone-blur':''}" data-phone-reveal title="${esc(m.blur?t('play.tapToShow'):t('play.photoFromPhone'))}">${m.kind==='video'?`<video src="${img(m.media_id)}" muted loop autoplay playsinline></video>`:`<img src="${pic(m.media_id,640)}" alt="${esc(t('play.photoFromPhone'))}" loading="lazy">`}</span>`;
  async function renderMessages(){
    const {contacts}=await api('/api/play/phone');
    // Someone opened from Kapcsolatok who has not written yet still gets a chat.
    if(phoneExtra&&phoneExtra.id===phoneWith&&!contacts.some(c=>c.id===phoneWith))contacts.unshift(phoneExtra);
    if(!phoneWith&&contacts.length)phoneWith=contacts[0].id;
    const who=contacts.find(c=>c.id===phoneWith)||null;
    const {items,morning,open_meeting_conversation_id}=who?await api('/api/play/phone/'+who.id):{items:[]};
    if(open_meeting_conversation_id&&!phoneBusy&&!phoneTalk&&phoneWith===who.id){
      const restored=await api('/api/play/conversations/'+encodeURIComponent(open_meeting_conversation_id));
      if(mode!=='messages'||phoneWith!==who.id)return;
      if(!phoneTalk&&restored.character?.id===who.id&&restored.channel==='phone')phoneTalk=restored;
    }
    const proposal=who?.can_talk&&!phoneBusy&&phoneTalk?.character?.id===who.id&&meetingPlan(phoneTalk,data.node_id);
    const datePlace=morning?.later&&data.nodes.find(n=>n.location_id===morning.later.location_id&&!n.archived&&n.placed!==false);
    const time=at=>new Date(at).toLocaleString('hu-HU',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
    $('#play-body').innerHTML=contacts.length||phoneWith?`<div class="phone">
      <aside class="phone-list">${contacts.map(c=>`<button class="phone-contact${c.id===phoneWith?' phone-active':''}${c.unread?' phone-unread':''}" data-phone="${esc(c.id)}">${portrait(c,'play-portrait small')}<span><b>${esc(c.name)}</b><small>${esc(time(c.last_at))}</small></span>${c.unread?`<em>${c.unread}</em>`:''}</button>`).join('')}</aside>
      <section class="phone-chat">${who?`<header>${portrait(who,'play-portrait small')}<b>${esc(who.name)}</b></header>
        <div class="phone-thread" id="phone-thread">${items.map(i=>`<p class="phone-msg phone-${i.who}"><span>${esc(i.text)}</span>${i.media?phoneMedia(i.media):''}${i.invitation?invitationBox(i.invitation):''}<small>${esc(time(i.at))}</small></p>`).join('')||`<p class="muted">${t('play.noMessages')}</p>`}${phoneBusy?`<p class="phone-msg phone-them"><span class="vn-typing">…</span></p>`:''}</div>
        ${meetingHTML(proposal,esc)}
        ${who.can_talk&&!phoneBusy?'<div class="reply-panel" data-reply-panel="phone"></div>':''}
        ${phoneTalk?.status==='open'?agreementsHTML(phoneTalk.agreements,esc,{disabled:phoneBusy}):''}
        ${who.can_talk&&!phoneBusy?morningHTML(morning,datePlace,esc):''}
        ${who.can_talk&&phoneSummon?summonRow():''}
        ${who.can_talk?`<form class="phone-form" id="phone-form"><button type="button" class="subtle" id="phone-ask-photo" title="${esc(t('play.askPhoto'))}" aria-label="${esc(t('play.askPhotoBtn'))}">📷<span class="phone-ask-label"> ${t('play.askPhotoBtn')}</span></button><button type="button" class="subtle${phoneSummon?' active':''}" id="phone-summon" title="${esc(t('play.summonHint'))}" aria-label="${esc(t('play.summon'))}" aria-expanded="${phoneSummon}">📍</button><input id="phone-input" aria-label="${esc(t('play.inputLabel'))}" maxlength="2000" autocomplete="off" placeholder="${esc(t('play.placeholder'))}"><button class="primary" ${phoneBusy?'disabled':''}>${t('play.send')}</button>${phoneTalk&&phoneTalk.status==='open'?`<button type="button" class="subtle" id="phone-end">${t('play.end')}</button>`:''}</form>`:`<p class="muted">${t('play.noProfileYet')}</p>`}`:''}</section></div>`:`<div class="play-empty-guide"><h3>${t('play.phoneEmptyTitle')}</h3><p class="muted">${t('play.phoneEmptyText')}</p></div>`;
    const thread=$('#phone-thread');if(thread)thread.scrollTop=thread.scrollHeight;
    if(proposal)bindMeeting($('.phone-chat'),proposal,phoneTalk);
    const invite=$('[data-morning-invite]');
    if(invite)invite.onclick=wrap(async()=>{
      if(phoneBusy||phoneWith!==who.id||!invite.isConnected)return;
      invite.disabled=true;
      try{
        const r=await api('/api/play/invite',{character_id:who.id,node_id:datePlace.id,slot_index:morning.later.slot_index});
        toast(t(r.status==='accepted'?'play.inviteYes':r.status==='counteroffer'?'play.inviteCounter':'play.inviteNo.'+r.reason,{name:who.name,place:r.place,day:r.day,slot:r.slot}),r.status==='declined');
        if(phoneWith===who.id){phoneDraft=$('#phone-input')?.value||'';await renderMessages();}
      }finally{invite.disabled=false;}
    });
    bindAgreementActions($('#play-body'),wrap,async agreement=>{
      if(!phoneTalk?.id||phoneBusy)return;
      const conversation_id=phoneTalk.id;
      phoneDraft=$('#phone-input')?.value||'';
      phoneBusy=true;
      try{await renderMessages();phoneTalk=await api('/api/play/talk',{conversation_id,agreement});}
      finally{phoneBusy=false;await renderMessages();}
    });
    for(const b of $$('[data-phone]'))b.onclick=wrap(async()=>{phoneWith=b.dataset.phone;phoneTalk=null;phoneSummon=false;await renderMessages();});
    if($('#phone-input')&&phoneDraft){$('#phone-input').value=phoneDraft;phoneDraft='';}
    if($('#phone-input'))bindMentions('#phone-input',{here:true});
    if($('#phone-form'))$('#phone-form').onsubmit=wrap(async e=>{e.preventDefault();const text=($('#phone-input')?.value||'').trim();if(!text||phoneBusy)return;const choice=$('#phone-input')?.dataset.offered===text?{selected_offer:true}:{};
      // "Gyere a @Pihenőhelyre!" (2026-11-23): the line itself asks him to come there.
      const m=narratorInput(text).requests.length?null:resolveMention(text,mentionPlaces({here:true}),mentionPicked);
      if(m?.error)return mentionProblem(m);
      if(m){$('#phone-input').value='';await summonTo(who,m.id,m.text);return;}
      phoneBusy=true;await renderMessages();
      try{
        const result=await talkApi(phoneTalk&&phoneTalk.status==='open'?{conversation_id:phoneTalk.id,text,...choice}:{character_id:who.id,channel:'phone',text,...choice});
        showNarration(result);
        if(!result.narration_only){meetingNotice(phoneTalk,result);phoneTalk=result;}
        clearNotice('talk');
      }
      catch(err){phoneDraft=text;if([502,503,504].includes(err.status))showNotice('talk',t('play.grokDown'),()=>$('#phone-form')?.requestSubmit());throw err;}
      finally{phoneBusy=false;await renderMessages();if(!choice.selected_offer||!settings.quick_send)$('#phone-input')?.focus();}});
    if(who?.can_talk&&!phoneBusy){
      const context=phoneTalk?.status==='open'?phoneTalk:{lines:items.slice(-6).map(i=>({speaker:i.who==='me'?'palor':'character',text:i.text}))};
      showReplies($('[data-reply-panel="phone"]'),context,{phone:true,thread:who.id,bind:()=>bindQuickChoices(null,true)});
    }
    if($('#phone-ask-photo'))$('#phone-ask-photo').onclick=()=>submitWith('#phone-input','#phone-form',t('play.askPhoto'));
    if($('#phone-summon'))$('#phone-summon').onclick=wrap(async()=>{phoneDraft=($('#phone-input')?.value||'');phoneSummon=!phoneSummon;await renderMessages();});
    if(who)bindSummon(who);
    // Pictures he sent: intimate ones stay blurred until tapped; videos play muted in a loop.
    for(const el of $$('[data-phone-reveal]'))el.onclick=()=>el.classList.remove('phone-blur');
    if($('#phone-end'))$('#phone-end').onclick=wrap(async()=>{phoneTalk=await api(`/api/play/conversations/${phoneTalk.id}/end`,{});toast(t('play.savedToast'));await renderMessages();});
    for(const b of $$('[data-invite-answer]'))b.onclick=wrap(async()=>{const r=await api('/api/play/invitations/'+b.dataset.inviteAnswer,{accept:b.dataset.accept==='1'});toast(r.status==='accepted'?t('play.invitationAccepted',{place:r.place,day:r.day,slot:r.slot}):t('play.invitationDeclined'));await renderMessages();});
  }
  // His invitation inside a phone message: where and when, and the answer buttons while it is open.
  function invitationBox(v){
    const state=v.status==='invited'?(v.passed?t('play.invitationPassed'):''):t('play.appt.'+v.status);
    return `<span class="phone-invite"><b>📅 ${esc(v.place)}</b> ${esc(v.day)} ${esc(v.slot)}${state?` <em>(${esc(state)})</em>`:''}${v.status==='invited'&&!v.passed?`<span class="phone-invite-actions"><button type="button" class="primary" data-invite-answer="${esc(v.id)}" data-accept="1">${t('play.invitationAccept')}</button><button type="button" class="subtle" data-invite-answer="${esc(v.id)}" data-accept="0">${t('play.invitationDecline')}</button></span>`:''}</span>`;
  }

  // Walking up to someone: he notices Palor and speaks first (one short AI reply).
  let showShared=false,sharedFor=[];
  const participantDetails=memoizedRead(id=>api('/api/play/known-character/'+encodeURIComponent(id)),{ttl:30000});
  function resumeTalk(){talkMinimized=false;if(talkChannel==='in_person'&&current?.node){mode='place';return render(root,{reuse:true});}renderTalk();focusComposer();}
  function observe(box,person){
    observePerson(box,{esc,load:()=>api('/api/play/observe/'+encodeURIComponent(person.id)),
      picture:v=>openPictureOrder({target:{target:'observation',character_id:v.character_id,observation_id:v.observation_id},api})});
  }
  function decisionReady(place){
    return !!place&&atArrival(place)&&!busy&&!travelling&&!soloActivityPending&&!photoMode&&
      !($('#play-input')?.value||talkDraft||failedText);
  }
  async function answerPersonal(place,id,expected,line){
    if(!decisionReady(place)||!personalChoice(place,id,expected,line))return;
    const fresh=await api('/api/play/place/'+encodeURIComponent(place.node.id)+'?preview=1');
    if(!decisionReady(place))return;
    const actor=fresh.node?.id===place.node.id&&personalChoice(fresh,id,expected,line);
    if(!actor){
      toast(t('play.personalChanged'),true);
      return reloadArrivalGesture(place);
    }
    return startTalk(actor,'in_person',line);
  }
  function inspectPerson(person,reachable=true){
    if(!person)return;
    const place=current,actor=reachable&&decisionReady(place)&&personalChoice(place,person.id);
    if(actor)person=actor;
    const same=talkCharacter&&(talkCharacter.id===person.id||(groupTalk&&talk?.participants?.some(p=>p.id===person.id)));
    // Owner 2026-12-10: someone elsewhere (the "Ki hol van?" map) can be addressed too: Palor goes
    // to him first. Only an open talk with someone else still holds the button back.
    const far=!reachable&&!talkCharacter&&!!placeOf(person);
    openPersonCard({person,esc,portrait,observe,load:()=>participantDetails(person.id),canTalk:(reachable||far)&&(!talkCharacter||!!same),talkLabel:same?t('play.backToTalk'):far?t('play.goAndAddress'):t('play.addressPerson'),
      quick:settings.quick_send,onPersonal:actor?wrap((offer,line)=>answerPersonal(place,actor.id,offer,line)):null,
      onTalk:wrap(()=>talkCharacter?resumeTalk():far?goAndAddress(person):data.node_id&&(laptop()||node(data.node_id)?.street_stop)?addressAt(person,data.node_id):startTalk(person,'in_person')),
      onMessage:wrap(async()=>{phoneWith=person.id;phoneExtra={id:person.id,name:person.name,cover_id:person.cover_id,can_talk:true,unread:0};phoneTalk=null;mode='messages';await render(root,{reuse:true});}),
      onAlbum:wrap(()=>openAlbum(person)),
      // E4: an activity straight from the place – it opens the talk first.
      onActivity:reachable&&(!talkCharacter||(!groupTalk&&talkCharacter.id===person.id))?wrap(async()=>{if(!talkCharacter)await startTalk(person,'in_person');if(talkCharacter?.id===person.id&&talk?.id)await chooseActivity();}):null});
  }
  // Where someone stands now, as a place Palor can travel to.
  function placeOf(person){
    return roadLocation(person)?.id||null;
  }
  async function goAndAddress(person){
    // Keep an interruption on the street actionable on every screen. Never
    // retry travel to somebody who may already have reached his next stop.
    const target=placeOf(person);
    if(!target)return toast('A szereplő helye nem egyértelmű.',true);
    if(target!==data.node_id){
      await openPlace(target);
      if(talkCharacter||data.node_id!==target)return;
    }
    neighborhood?.close({forget:true});
    return addressAt(person,target);
  }
  // Shared activities (A3): only what fits here and now (the server checks again); his yes or no comes back with the reply.
  async function chooseActivity(offer=null){
    if(!talkCharacter||busy)return;
    const who=talkCharacter,{activities=[]}=await api('/api/play/activities?character_id='+encodeURIComponent(who.id));
    if(!activities.length){toast(t('play.activityNone',{name:who.name}),true);return;}
    const invited=offer?.id&&activities.some(a=>a.id===offer.id&&a.minutes===offer.minutes);
    if(offer?.id&&!invited)return toast(t('play.activityNone',{name:who.name}),true);
    const r=invited?{activity_id:offer.id,text:offer.breakfast?'Reggelizzünk együtt!':'Benne vagyok, csináljuk!'}:await ask({title:t('play.activityTitle',{name:who.name}),accept:t('play.activitySend'),fields:[
      {name:'activity_id',label:t('play.activityPick'),value:activities[0].id,required:true,options:activities.map(a=>[a.id,a.label+' · '+t('play.activityMinutes',{minutes:a.minutes})])},
      {name:'text',label:t('play.activityText'),maxLength:400}]});
    if(!r?.activity_id||busy||talkCharacter?.id!==who.id)return;
    busy=true;renderTalk();
    try{talk=await talkApi({...(talk?.id&&talk.status==='open'?{conversation_id:talk.id}:{character_id:who.id,channel:'in_person'}),activity_id:r.activity_id,...(offer?.invited?{accept_activity:true}:{}),...(r.text?.trim()?{text:r.text.trim()}:{})});
      if(talk.mood){moodBy.set(who.id,talk.mood);refreshStage();}
      if(talk.activity)toast(t(talk.activity.accepted?'play.activityYes':'play.activityNo',{name:who.name,minutes:talk.activity.minutes}));
      // The top bar shows the moved game clock at once (it is otherwise redrawn on the next screen).
      if(talk.clock&&data)refreshClock(talk.clock);}
    finally{busy=false;renderTalk();}
  }
  function bindTalkInput(){
    const input=$('#play-input'),form=$('#play-form');if(!input||!form)return;
    input.title=t('play.inputHelp');
    input.setAttribute('aria-describedby','play-input-help');
    bindGrowingInput(input,{submit:()=>form.requestSubmit(),lastLine:()=>[...(talk?.lines||[])].reverse().find(line=>line.speaker==='palor')?.text||''});
    if(!$('#play-input-help'))form.insertAdjacentHTML('afterend',`<small id="play-input-help" class="play-sr">${t('play.inputHelp')}</small>`);
  }
  function bindQuickChoices(game=null,phone=false){for(const button of $$(phone?'[data-phone-choice]':'[data-quick]')){
    if(game?.myTurn&&game.myTurn===button.dataset.quick){
      button.title='Válassz titokban, mielőtt ő tippel.';
      button.onclick=wrap(async()=>{
        const before=talk.id,text=button.dataset.quick;
        const r=await ask({title:'Mondd vagy mutasd · a titkos válaszod',accept:'Tippelhet',fields:[
          {name:'answer',label:'Mit választanál?',required:true,options:[['1','Összebújunk a többiek előtt'],['2','Félrehúzódunk kettesben']]}]});
        if(!r?.answer||busy||talk?.id!==before||talk?.encounter?.game?.myTurn!==text)return;
        talk=await sendLine(text,()=>talkApi({conversation_id:before,text,wager_secret:Number(r.answer),selected_offer:true}));
      });
      continue;
    }
    const text=phone?button.dataset.phoneChoice:button.dataset.quick;
    const field=phone?'#phone-input':'#play-input',form=phone?'#phone-form':'#play-form';
    const choose=send=>{
      const input=$(field);
      if(!input||button.isConnected===false)return;
      if(input.value.trim()&&input.value!==input.dataset.offered&&input.value!==text){
        toast(t('play.replyDraft'));input.focus();return;
      }
      if(send){submitWith(field,form,text,true);return;}
      input.value=text;input.dataset.offered=text;
      input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();input.setSelectionRange(text.length,text.length);
    };
    button.dataset.modeHint='1';
    button.title=t(settings.quick_send?'play.quickImmediate':'play.quickEdit');
    button.onclick=e=>{if(e.detail<=1)choose(settings.quick_send);};
    button.ondblclick=e=>{if(!settings.quick_send){e.preventDefault();choose(true);}};
  }}
  async function startTalk(person,channel,objectLine=''){
    hidePhoto();photoSmall=false;photoList=[];photoFor=null;lastPhotoId=null;
    talkMinimized=false;talkDraft='';const oldInput=$('#play-input');if(oldInput)oldInput.value='';
    talk=null;groupTalk=false;talkCharacter=person;talkChannel=channel;showHistory=false;showShared=false;sharedFor=[];autoSceneId=null;
    api('/api/play/shared-photos/'+person.id).then(r=>{if(talkCharacter?.id===person.id){sharedFor=r.photos;renderTalk();}}).catch(()=>{});
    if(channel!=='in_person'){renderTalk();refreshStage();focusComposer();return;}
    // The chosen observation is Palor's opening line. Don't send another
    // opener or start a conversation while he is still editing the draft.
    if(objectLine){
      renderTalk();refreshStage();paintDoors();
      if(settings.quick_send){submitWith('#play-input','#play-form',objectLine,true);return;}
      const input=$('#play-input');
      if(input){
        input.value=objectLine;input.dataset.offered=objectLine;
        input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();
      }
      return;
    }
    busy=true;renderTalk();refreshStage();
    try{talk=await talkApi({character_id:person.id,channel,opener:true});if(talk.mood){moodBy.set(person.id,talk.mood);refreshStage();}}
    catch(e){toast(e.message,true);}
    finally{busy=false;renderTalk();focusComposer();}
  }
  // Redrawing the talk never loses what Palor is typing (2026-11-13): the draft and the focus are
  // carried over; a line that could not be sent comes back into the box (failedText).
  let failedText='',talkDraft='',talkMinimized=false;
  const savingControl=new WeakSet();
  function setGroupAddress(id){
    groupAddress=id?{id,talk:talk.id}:null;
    for(const button of $$('[data-group-address]'))button.setAttribute('aria-pressed',String(id===button.dataset.groupAddress));
  }
  function chosenLeader(addressOnly=false){
    if(!groupTalk||!talk)return null;
    const picked=groupAddress?.talk===talk.id&&talk.participants?.find(p=>p.id===groupAddress.id&&talk.scene_state?.individual?.[p.id]?.phase!=='left');
    if(picked||addressOnly||talk.control_mode!=='partner')return picked||null;
    return talk.participants?.find(p=>p.id===talk.control_leader_id)||null;
  }
  function updateLeadButton(){
    const button=$('[data-initiative="lead"]');
    if(!button)return;
    const leader=chosenLeader();
    const select=$('[data-scene-control]');
    if(select){
      select.innerHTML=controlOptions(talk,chosenLeader(true),esc);
      select.title=select.selectedOptions[0].text+' · '+t('play.controlHint')+(groupTalk?' '+t('play.controlGroupHint'):'');
      select.disabled=savingControl.has(talk);
    }
    if(talk.control_mode==='partner'){
      button.textContent=leader?t('play.controlNextNamed',{name:leader.name}):t(groupTalk?'play.controlNextGroup':'play.controlNext');
      button.title=t('play.controlNextHint');
      return;
    }
    if(talk.control_mode==='player'){
      button.textContent=leader?t('play.controlOnceNamed',{name:leader.name}):t('play.controlOnce');
      button.title=t('play.controlNextHint');
      return;
    }
    button.textContent=leader?t('play.initiativeNamed',{name:leader.name}):t(groupTalk?'play.initiativeGroup':'play.initiativeLead');
    button.title=t(groupTalk?'play.initiativeGroupHint':'play.initiativeLeadHint');
  }
  // This is a local setting for one conversation. It never submits a line,
  // starts a sequence or replaces an unsent draft in the composer.
  async function changeControl(snapshot,select){
    const key=select.value,address=groupAddress,focused=select.matches?.(':focus');
    const change=controlChange(snapshot,key,chosenLeader(true));
    if(!change||savingControl.has(snapshot))return;
    const version=groupStopVersion,path='/api/play/conversations/'+encodeURIComponent(snapshot.id);
    const current=()=>talk===snapshot&&version===groupStopVersion&&!busy;
    savingControl.add(snapshot);
    select.disabled=true;
    try{
      const result=await api(path+'/control',change);
      if(!current())return;
      snapshot.control_mode=result.control_mode;
      snapshot.control_leader_id=result.control_leader_id??null;
      if(key==='all'&&groupAddress===address)setGroupAddress(null);
    }catch(error){
      if(!current())return;
      // Another tab may already have changed leader, spoken or ended the scene.
      if(error.status===409||error.uncertain){
        const fresh=await api(path).catch(()=>null);
        if(fresh?.id===snapshot.id&&current()){
          talk=fresh;groupAddress=null;
          if(groupTalk&&fresh.participants?.length)talkCharacter=groupSpeaker(fresh.participants);
          refreshStage();renderTalk();
        }
      }
      throw error;
    }finally{
      savingControl.delete(snapshot);
      if(current()){
        updateLeadButton();
        if(focused&&select.isConnected&&document.activeElement===document.body)select.focus({preventScroll:true});
      }
    }
  }
  // A silent turn has no pending Palor line. Leave even a partly typed draft
  // in the composer, including edits made while the next action is streaming.
  async function advanceScene(initiative,scene_step){
    const snapshot=talk,version=groupStopVersion,address=groupAddress;
    const leader=initiative==='lead'&&chosenLeader();
    const body={conversation_id:snapshot.id,initiative,...(scene_step?{scene_step}:{}),...(leader?{leader_id:leader.id}:{})};
    silentTurn=snapshot;busy=true;
    try{
      renderTalk();
      const next=await talkApi(body,groupTalk?'/api/play/group-talk':'/api/play/talk');
      if(version!==groupStopVersion||talk!==snapshot)return;
      clearNotice('talk');sceneNarration=null;
      // Only a successful handoff uses up this temporary choice. The next
      // turn (also in a sequence) follows the saved scene preference again.
      if(leader&&address===groupAddress&&address?.id===leader.id)groupAddress=null;
      talk=next;
      if(groupTalk&&next.participants?.length)talkCharacter=groupSpeaker(next.participants);
      if(next.dispersed)toast(t('play.groupDispersed'));
      if(next.mood&&talkCharacter)moodBy.set(talkCharacter.id,next.mood);
      refreshStage();
    }catch(error){
      if(version===groupStopVersion)throw error;
    }finally{
      if(silentTurn===snapshot){
        silentTurn=null;
        if(version===groupStopVersion){busy=false;renderTalk();}
      }
    }
    return talk;
  }
  // Contextual actions are ordinary witnessed turns. The form remains
  // available for free text and all controls are rebuilt from the saved turn.
  function sceneActions(){
    const sceneForm=$('#vn-dialog #play-form'),form=sceneForm||$('#play-talk #play-form'),snapshot=talk;
    if(!form||studio||busy||showHistory||talkMinimized||!snapshot?.id||snapshot.status!=='open'||talkChannel!=='in_person'){
      bindCloseness({talk:null});return;
    }
    const games=sceneForm?sideGameHTML(snapshot.side_game,esc):'',moves=sceneForm?closenessHTML(snapshot,esc):'';
    const bar=document.createElement('div');bar.className='vn-scene-actions';
    const control=snapshot.control_mode?`<select data-scene-control aria-label="${esc(t('play.controlLabel'))}"></select>`:'';
    bar.innerHTML=`${control}<button type="button" class="subtle" data-initiative="observe" title="${esc(t('play.initiativeObserveHint'))}">${t('play.initiativeObserve')}</button>
      <button type="button" class="subtle" data-initiative="lead"></button>${games}${moves}`;
    if(snapshot.lines?.at(-1)?.id){
      bar.insertAdjacentHTML('beforeend',sequenceMenu(groupTalk));
      if(groupTalk){
        const members=snapshot.participants||[];
        const initial=chosenLeader()?.id||members[0]?.id;
        bar.insertAdjacentHTML('beforeend','<details class="vn-sequence"><summary>Négyszemközt</summary><div>'+
          '<label>Kihez fordulsz? <select data-aside-to>'+members.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===initial?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label>'+
          '<div data-aside-history aria-live="polite"></div><textarea rows="2" data-aside-input maxlength="500" aria-label="Bizalmas mondat" placeholder="Csak ő hallja…"></textarea>'+
          '<button type="button" class="subtle" data-aside-send>A fülébe súgom</button> <button type="button" class="subtle" data-aside-leave>Félrehívom…</button>'+
          '<p>A súgás egy xAI-kérést indít, legfeljebb 0,10 USD becsült díjjal. A félrehíváskor közös úti célt választasz. Az indulási javaslatot a többiek is hallják.</p></div></details>');
        const to=bar.querySelector('[data-aside-to]'),input=bar.querySelector('[data-aside-input]'),send=bar.querySelector('[data-aside-send]');
        const recipient=()=>members.find(p=>p.id===to.value);
        const show=()=>{
          bar.querySelector('[data-aside-history]').innerHTML=(snapshot.asides||[]).filter(r=>r.recipient===to.value).slice(-4)
            .map(r=>'<p><b>Palor</b> '+esc(r.words)+'<br><b>'+esc(recipient()?.name||'')+'</b> '+esc(r.reply)+'</p>').join('');
          fitStage();
        };
        to.onchange=()=>{input.value='';show();};show();
        const leave=bar.querySelector('[data-aside-leave]');
        leave.onclick=wrap(async e=>{if(stillHere()&&recipient())await chooseTogetherDestination(e,recipient());});
        send.onclick=wrap(async()=>{
          const words=input.value.trim(),person=recipient();
          if(!stillHere()||!words||!person||send.disabled)return;
          leave.disabled=send.disabled=to.disabled=input.disabled=true;
          try{
            const r=await api('/api/play/aside',{conversation_id:snapshot.id,recipient:person.id,anchor:snapshot.lines.at(-1).id,words,request_id:crypto.randomUUID()});
            if(!stillHere())return;
            snapshot.asides=[...(snapshot.asides||[]),{...r,words}];input.value='';show();
          }finally{leave.disabled=send.disabled=to.disabled=input.disabled=false;}
        });
      }
      for(const b of bar.querySelectorAll('[data-count]'))b.onclick=wrap(async()=>{
        if(!stillHere())return;
        await playSequence({total:Number(b.dataset.count),direction:bar.querySelector('[data-direction]').value,
          current:()=>!busy&&!talkMinimized&&talk?.id===snapshot.id&&$('#play-input')?talk:null,advance:advanceScene});
      });
    }
    form.before(bar);
    updateLeadButton();
    const stillHere=()=>form.isConnected&&!busy&&snapshot===talk&&!talkMinimized&&(!control||!savingControl.has(snapshot));
    if(control){
      const select=bar.querySelector('[data-scene-control]');
      select.onchange=wrap(async()=>{if(stillHere())await changeControl(snapshot,select);});
    }
    for(const b of bar.querySelectorAll('[data-initiative]'))b.onclick=wrap(async()=>{
      if(stillHere())await advanceScene(b.dataset.initiative);
    });
    if(!games&&!moves&&!snapshot.lines?.at(-1)?.id){bindCloseness({talk:null});return;}
    for(const panel of bar.querySelectorAll(':scope > details'))panel.addEventListener('toggle',()=>{
      if(!bar.isConnected)return;
      if(panel.open)for(const other of bar.querySelectorAll(':scope > details'))if(other!==panel)other.open=false;
      fitStage();
    });
    bindSideGame(bar,snapshot.side_game,text=>{
      if(stillHere())submitWith('#play-input','#play-form',text,true);
    },wrap(async(id,text)=>{if(stillHere())await goTogetherTo(id,text);}));
    const date=bar.querySelector('[data-game-date]');
    if(date)date.onclick=wrap(()=>proposeWagerDate(snapshot,stillHere));
    bindCloseness({talk:snapshot,send:wrap(async({text,closeness,address_id})=>{
      if(!stillHere())return;
      const draft=$('#play-input')?.value||'',id=snapshot.id;
      const route=groupTalk?'/api/play/group-talk':'/api/play/talk';
      try{
        await sendLine(text,()=>talkApi({conversation_id:id,text,closeness,...(groupTalk&&address_id?{address_id}:{})},route));
        if(talk?.id!==id)return;
        if(talk.dispersed)toast(t('play.groupDispersed'));
        if(talk.mood&&talkCharacter)moodBy.set(talkCharacter.id,talk.mood);
        refreshStage();
      }finally{
        const input=$('#play-input');
        if(draft&&input&&talk?.id===id&&(!input.value||input.value===text)){
          input.value=draft;talkDraft=draft;input.dispatchEvent(new Event('input',{bubbles:true}));
        }
      }
    })});
  }
  function openTalkPanels(){
    const open=['.vn-picture-description','.vn-scene-state','.vn-body','.vn-wardrobe'].filter(selector=>$(selector)?.open);
    return ()=>{for(const selector of open)$(selector)?.setAttribute('open','');};
  }
  function renderTalk(){
    if(!busy)resumeSnapshots();
    neighborhood?.sync();
    if(talkChannel==='in_person'&&talk?.id)rememberScene(talk.status==='open'?talk.id:null);
    const input=document.getElementById('play-input'),draft=input?.value||'',focused=document.activeElement===input,caret=input?.selectionStart,end=input?.selectionEnd;
    if(input&&talkCharacter)talkDraft=draft;if(!talkCharacter){talkDraft='';failedText='';}
    const restore=openTalkPanels();
    renderTalkInner();
    restore();
    if(!studio&&mode==='place'&&current?.people.length){
      const figures=$$('.vn-stage [data-play-talk]');
      const expected=stagePeople();
      if(figures.length!==expected.length||figures.some(f=>!expected.some(p=>p.id===f.dataset.playTalk))||figures.some(f=>{
        const person=current.people.find(p=>p.id===f.dataset.playTalk);
        if(person&&needsInset(person,poseFor(person))){
          if(outfitOf(person)==='sleep')return !f.querySelector('.vn-sleep-card');
          if(f.querySelector('.vn-sleep-card'))return true;
          const head=reactionPortrait(person,moodFor(person),outfitOf(person),{stage:true});
          return !f.classList.contains('vn-reaction')||(f.querySelector('[data-portrait-sprite]')?.dataset.portraitSprite||null)!==(head?.id||null);
        }
        return f.classList.contains('vn-reaction')||person&&((f.dataset.closeup==='1')!==closeupActive()||(f.querySelector('[data-sprite]')?.dataset.sprite||null)!==((poseFor(person)||spriteFor(person))?.id||null));
      }))refreshStage();
    }
    const next=document.getElementById('play-input');
    // When the other tab has already closed the scene there is no composer.
    // Keep unsent text available to copy, never as a line in the transcript.
    if(!next&&talk?.status==='closed'&&(talkDraft||failedText)){
      const exchange=$('#vn-dialog .vn-exchange');
      if(exchange)exchange.insertAdjacentHTML('beforeend','<label class="vn-unsent">El nem küldött piszkozat<textarea readonly>'+esc(failedText||talkDraft)+'</textarea></label>');
    }
    if(next&&(talkDraft||failedText)){next.value=talkDraft||failedText;talkDraft=next.value;if(input?.dataset.offered&&input.value===next.value)next.dataset.offered=input.dataset.offered;if(failedText)failedText='';}
    if(next)bindTalkInput();
    sceneActions();
    const snapshot=talk;
    if(!busy&&!talkMinimized&&!showHistory&&snapshot?.weekend&&next){
      attachWeekend(next.closest('form'),snapshot.weekend,esc,wrap(async(action,weekend)=>{
        if(talk!==snapshot||busy)return;
        if(next.value.trim()){toast('Küldd el vagy tedd félre előbb a piszkozatodat.');return;}
        const body={conversation_id:snapshot.id,text:action.text,weekend,
          ...(groupTalk&&action.partner_id?{address_id:action.partner_id}:{})};
        await sendLine(action.text,()=>talkApi(body,groupTalk?'/api/play/group-talk':'/api/play/talk'));
        refreshStage();
      }));
    }
    if(mode==='place')fitStage();else closeupObserver.stop();
    pinExchange();
    if(next&&focused){next.focus();if(Number.isFinite(caret))try{next.setSelectionRange(caret,Number.isFinite(end)?end:caret);}catch{}}
  }
  // The narrator ("Rendszer") answers outside the story. In a face-to-face scene (owner 2026-12-06)
  // the answer shows in the reply bubble, like the partner's line, with the question as Palor's
  // bubble, until the next line is sent; elsewhere it is a box over the screen until closed.
  let sceneNarration=null;
  function paintNarration(box){
    if(!sceneNarration||busy||sceneNarration.talk!==(talk?.id||null))return;
    const exchange=box.querySelector('.vn-exchange');if(!exchange)return;
    // Only a narrator answer: it takes the reply bubble. With a line to the partner too, his reply
    // stays and the narrator's answer comes before it (Palor's bubble already shows the question).
    const bubble=n=>`<div class="vn-reply-bubble vn-narration"><b class="vn-who">${esc(t(n.kind==='description'?'play.description':'play.narrator'))}</b><p class="vn-say">${esc(n.answer)}</p></div>`;
    if(sceneNarration.only)exchange.innerHTML=sceneNarration.items.map(n=>`<p class="vn-player-bubble">${esc(n.question)}</p>${bubble(n)}`).join('');
    else if(!exchange.querySelector('.vn-narration'))exchange.querySelector('.vn-reply-bubble, .vn-say')?.insertAdjacentHTML('beforebegin',sceneNarration.items.map(bubble).join(''));
  }
  function showNarration(result){
    if(!result?.narration)return;
    if(talkCharacter&&talkChannel==='in_person'&&!talkMinimized&&$('#vn-dialog')){
      $('.play-narration')?.remove();
      sceneNarration={talk:result.id||talk?.id||null,only:!!result.narration_only,items:result.narrations||[result.narration]};return;
    }
    $('.play-narration')?.remove();
    const box=document.createElement('div');box.className='play-narration';box.setAttribute('role','status');
    box.innerHTML=(result.narrations||[result.narration]).map((n,i)=>`<header><b>${esc(t(n.kind==='description'?'play.description':'play.narrator'))}</b>${i===0?`<button type="button" class="subtle" aria-label="${esc(t('common.close'))}">✕</button>`:''}</header><p class="muted"><em>${esc(n.question)}</em></p><p>${esc(n.answer)}</p>`).join('');
    box.querySelector('button').onclick=()=>box.remove();
    document.body.appendChild(box);
  }
  // Sends one line; on failure the text returns to the box and the notice offers another try.
  // The answer is stored in `talk` here, before the final redraw: with the caller assigning it
  // after the await, the redraw still showed the previous line and the talk seemed stuck (2026-11-14).
  async function sendLine(text,send){
    const box=document.getElementById('play-input');if(box)box.value='';
    talkDraft='';
    // The request is built from the current talk first; then Palor's own line shows at once
    // (owner 2026-11-30), not only when the whole reply is back. The reply replaces it.
    sceneNarration=null;
    const before=talk,pending=send(),version=groupStopVersion;
    if(talk?.lines)talk={...talk,lines:[...talk.lines,{speaker:'palor',text,pending:true}]};
    busy=true;renderTalk();
    try{const r=await pending;if(version!==groupStopVersion)return talk;clearNotice('talk');
      showNarration(r);
      if(r?.narration_only){talk=before;return before;}
      meetingNotice(before,r);
      if(groupTalk&&r?.participants?.length){groupAddress=null;talkCharacter=groupSpeaker(r.participants);}
      talk=r;return r;}
    catch(e){if(version!==groupStopVersion)return talk;if(!e.refreshed)talk=before;failedText=text;if([502,503,504].includes(e.status)||/Grok/i.test(e.message||''))showNotice('talk',t('play.grokDown'),()=>{const b=document.getElementById('play-input');if(b&&b.value.trim())document.getElementById('play-form')?.requestSubmit();});throw e;}
    finally{if(version===groupStopVersion){busy=false;renderTalk();}}
  }
  function showPoseReactions(scene){
    if(busy||photoMode||!talkCharacter||talk?.status!=='open'||talk.channel!=='in_person'||talk.location_id!==current?.node?.location_id)return;
    const lines=currentExchange(talk.lines||[]).turn;
    const bubbles=groupTalk?[...scene.querySelectorAll('.vn-exchange .vn-group-line')]:[scene.querySelector('.vn-exchange .vn-reply-bubble:not(.vn-narration)')];
    const shown=new Set();
    for(let i=bubbles.length-1;i>=0;i--){
      const id=groupTalk?lines[i]?.speaker_id:talk.character?.id,bubble=bubbles[i];
      if(!id||!bubble||shown.has(id))continue;
      const line=groupTalk?lines[i]:lines.findLast(l=>l.speaker==='character'&&(!l.speaker_id||l.speaker_id===id));
      if(line?.speaker!=='character'||line.pending||talk.moved_at&&line.created_at<=talk.moved_at)continue;
      shown.add(id);
      const person=current.people.find(p=>p.id===id);
      if(!person||!inScene(person))continue;
      const face=poseReaction(person,poseFor(person),moodFor(person),outfitOf(person));
      if(!face)continue;
      const frame=document.createElement('span'),image=new Image();
      frame.className='vn-expression';frame.dataset.speaker=id;frame.dataset.expression=face.id;
      if(faceOnly(face)){frame.dataset.faceOnly='1';frame.dataset.outfit=face.outfit;}
      image.alt=person.name||'';image.onerror=()=>frame.remove();frame.append(image);bubble.prepend(frame);
      cutout('/api/sprites/'+encodeURIComponent(face.id)+(face.updated_at?'?v='+encodeURIComponent(face.updated_at):''))
        .then(url=>{if(!frame.isConnected)return;if(url)image.src=url;else frame.remove();}).catch(()=>frame.remove());
    }
  }
  function renderTalkInner(){
    const scene=$('#vn-dialog');
    if(talkCharacter&&talkMinimized){
      if(scene){renderSceneDialog(scene);fitStage();paintDoors();}
      const box=$('#play-talk');if(box)paintTalkPill(box);return;
    }
    if(scene&&(!talkCharacter||talkChannel==='in_person')){$('#play-talk').innerHTML='';renderSceneDialog(scene);showPoseReactions(scene);paintNarration(scene);fitStage();paintDoors();return;}
    const box=$('#play-talk');if(!box)return;
    if(!talkCharacter){box.innerHTML='';return;}
    // A face-to-face talk while another screen is open (journal, map…): one small reminder that
    // leads back to it, instead of a second chat window (2026-11-13).
    if(talkChannel==='in_person'&&current?.node){
      paintTalkPill(box);
      return;
    }
    const lines=talk?.lines||[],ended=talk?.status==='closed';
    const canChoose=talk?.id&&talkChannel==='in_person'&&!groupTalk&&!ended&&!busy&&!studio;
    const offer=canChoose&&talk.room_offer;
    const proposal=!offer&&canChoose&&meetingPlan(talk,data.node_id);
    box.innerHTML=`<div class="play-talk"><div class="play-talk-head">${portrait(talkCharacter,'play-portrait small')}<b>${esc(talkCharacter.name)}</b><small>${talkChannel==='phone'?t('play.phone'):''}</small><button class="subtle" id="play-close" aria-label="${esc(t('common.closeDialog'))}">✕</button></div>
      <div class="play-log" id="play-log">${lines.map(l=>`<p class="play-line ${l.speaker==='palor'?'play-me':'play-them'}"><b>${l.speaker==='palor'?'Palor':esc(talkCharacter.name)}</b> ${act(l.text)}</p>`).join('')}${busy?`<p class="play-line play-them"><b>${esc(talkCharacter.name)}</b> <span class="vn-typing">${t(silentTurn?'play.initiativePending':'play.waiting')}</span></p>`:''}
      ${ended&&talk.summary?summaryCard(talk.summary):''}</div>
      ${offer?roomOfferHTML(offer):meetingHTML(proposal,esc)}
      ${!ended&&talk?.leaving?`<p class="vn-leaving" role="status">🚪 ${esc(t('play.leaving',{text:talk.leaving}))}</p>`:''}
      ${ended?'':`${busy?'':'<div class="reply-panel" data-reply-panel="talk"></div>'}<form id="play-form" class="play-form"><textarea id="play-input" aria-label="${esc(t('play.inputLabel'))}" rows="2" maxlength="2000" placeholder="${esc(t('play.placeholder'))}"></textarea><button class="primary" ${busy?'disabled':''}>${busy?t('play.waiting'):t('play.send')}</button>${talk?`<button type="button" id="play-end" class="subtle">${t('play.end')}</button>`:''}</form>`}</div>`;
    const log=$('#play-log');log.scrollTop=log.scrollHeight;
    if(offer)bindRoomOffer(box,talk);
    if(proposal)bindMeeting(box,proposal,talk);
    if(canChoose){
      const choose=document.createElement('button');
      choose.type='button';choose.className='subtle';choose.id='vn-go-together';
      choose.textContent=t('play.goTogether');choose.title=t('play.goTogetherHint');
      choose.onclick=wrap(chooseTogetherDestination);
      $('#play-close')?.before(choose);
    }
    showTalkReplies();
    if($('#play-close'))$('#play-close').onclick=()=>{talkCharacter=null;talk=null;renderTalk();};
    if($('#play-form')){
      $('#play-form').onsubmit=wrap(async e=>{e.preventDefault();const text=($('#play-input')?.value||'').trim();if(!text||busy||savingControl.has(talk))return;
        const choice=choiceOrigin($('#play-input'),text,talk);
        talk=await sendLine(text,()=>talkApi(talk?{conversation_id:talk.id,text,...choice}:{character_id:talkCharacter.id,channel:talkChannel,text,...choice}));
      });
      if($('#play-input'))$('#play-input').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('#play-form')?.requestSubmit();}};
    }
    bindVenueTrial();
    if($('#play-end'))$('#play-end').onclick=wrap(async()=>{busy=true;renderTalk();try{talk=await api(`/api/play/conversations/${talk.id}/end`,{});toast(talk.summary?.milestone?'★ '+talk.summary.milestone:t('play.savedToast'));}finally{busy=false;renderTalk();}});
  }
  function paintTalkPill(box){
    box.innerHTML=`<div class="play-talk-pill" role="status">${portrait(talkCharacter,'play-chip')}<span>${esc(t('play.talkOngoing',{name:talkCharacter.name}))}</span><button type="button" class="primary" id="play-talk-back">${t('play.backToTalk')}</button></div>`;
    $('#play-talk-back').onclick=wrap(resumeTalk);
    placeNotices();
  }
  // The desktop panel reads the same positions and uses the same travel,
  // conversation and invitation actions as the scene. The creator's door editor skips it.
  function roadLocation(p){
    const n=roster().exact(p);
    if(n?.passage)return /^(utca|street)$/iu.test(label(n))?node(n.parent_id):null;
    return n;
  }
  async function addressAt(p,id){
    if(talk?.status==='closed')leaveTalk();
    if(data.node_id!==id||busy||travelling||talkCharacter)return;
    const place=await api('/api/play/place/'+encodeURIComponent(id)+'?preview=1');
    if(!synced||data.node_id!==id||busy||travelling||talkCharacter)return;
    const person=place.people.find(x=>x.id===p.id);
    if(!person){
      const fresh=await api('/api/play/map-presence');
      if(!synced||data.node_id!==id)return;
      const update=fresh.people.find(x=>x.id===p.id);
      data.people=data.people.map(x=>x.id===p.id?{...x,location_id:null,street_node_id:null,street_section_id:null,...update}:x);
      toast(t('play.goneFromPlace',{name:p.name}),true);
      return neighborhood?.open(id,p.id);
    }
    if(mode!=='place'||current?.node?.id!==id)await openPlace(id);
    if(!synced||data.node_id!==id||talkCharacter)return;
    return startTalk(person,'in_person');
  }
  const neighborhood=createNeighborhood?.({
    api,esc,observe,enabled:laptop,lookup:id=>index.stopById.get(id),townOf,locate:p=>index.stopById.get(roadLocation(p)?.id),portrait:mapPortrait,paint:paintMapPortraits,
    view:()=>({
      from:data.node_id,previous:data.previous_id,people:data.people,nodes:index.stops,clock:data.clock.time,mode,towns:towns(),
      car:drive&&carHere()?.id,locked:busy||travelling||soloActivityPending,
      active:!!talkCharacter&&talkChannel==='in_person'&&talk?.status!=='closed',
      canInvite:!!talkCharacter&&talkChannel==='in_person'&&!groupUnavailable&&talk?.status==='open'&&talk.mode!=='intimate'
    }),
    peopleAt:id=>data.people.filter(p=>roadLocation(p)?.id===id),
    fit:()=>{if(!synced||!root?.isConnected)return;fitMaps();if(mode==='place'){fitStage();paintDoors();}},
    error:e=>toast(e.message,true),
    card:p=>inspectPerson(p,roadLocation(p)?.id===data.node_id&&mode==='place'&&current?.people?.some(x=>x.id===p.id)),
    canGroup:()=>mode==='place'&&current?.node?.id===data.node_id&&!!$('#vn-group-start'),
    group:()=>$('#vn-group-start')?.click(),address:addressAt,here:()=>openPlace(data.node_id),
    message:async(p,invite)=>{
      if(phoneWith!==p.id)phoneDraft='';
      phoneWith=p.id;phoneExtra={id:p.id,name:p.name,cover_id:p.cover_id,can_talk:true,last_at:new Date().toISOString(),unread:0};
      phoneTalk=null;phoneSummon=invite;mode='messages';await render(root,{reuse:true});
    },
    together:async id=>{
      const draft=$('#play-input')?.value||talkDraft;
      try{await goTogetherTo(id);}
      finally{if(draft&&talkCharacter&&!$('#play-input')?.value){talkDraft=draft;if($('#play-input'))$('#play-input').value=draft;}}
    },
    move:async id=>{
      if(talkCharacter&&talkChannel==='in_person'&&talk?.status!=='closed'&&
        !(talk?.mode==='intimate'&&(mode==='map'||mode==='town'))&&
        !await confirmBox('Elindulsz egyedül? Ezzel véget ér a mostani beszélgetés.'))return false;
      const from=data.node_id;
      await openPlace(id);
      return synced&&data.node_id!==from;
    }
  });
  return {render,commands,travelToPlace:id=>openPlace(id),leave:()=>{sound?.scene(null);neighborhood?.close({forget:true});closeupObserver.stop();photoObserver?.disconnect();photoRequest++;travelHints.hide();if(!studio)document.body.classList.remove('play-mode');synced=false;resumeSnapshots();if(studio){root=null;data=null;clearTimeout(guestPoll);}}};
}

// Delegated hints survive map/scene updates. A long press consumes only its own
// click; short taps keep the existing navigation and travel behavior.
export function installTravelHints({active=()=>true,describe,preview,doc=document,delay=430,selector='.lu-map [data-play-town], [data-town-pin], [data-door]'}){
  let hint=null,target=null,timer=null,press=null,blocked=null,blockedUntil=0,observer=null,previewTimer=null;
  const cancel=()=>{clearTimeout(timer);timer=null;press=null;};
  function hide(){
    clearTimeout(previewTimer);previewTimer=null;
    observer?.disconnect();observer=null;
    if(target&&hint){const ids=(target.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==hint.id);if(ids.length)target.setAttribute('aria-describedby',ids.join(' '));else target.removeAttribute('aria-describedby');}
    hint?.remove();hint=null;target=null;
  }
  function show(el){
    if(!active()||!el?.isConnected)return;
    hide();target=el;hint=doc.createElement('div');hint.className='play-travel-hint';hint.id='play-travel-hint';hint.setAttribute('role','tooltip');
    const owner=hint;let photo=null;
    const update=()=>{
      if(owner!==hint)return;
      if(!el.isConnected||!active()){hide();return;}
      hint.textContent=describe(el);if(photo)hint.prepend(photo);
      const r=el.getBoundingClientRect(),view=doc.defaultView;
      const box=hint.getBoundingClientRect(),w=view.innerWidth,h=view.innerHeight;
      hint.style.left=Math.max(8,Math.min(w-box.width-8,r.left+(r.width-box.width)/2))+'px';
      const above=photo&&r.bottom+8+box.height>h&&r.top>=box.height+16;
      hint.style.top=Math.max(8,Math.min(h-box.height-8,above?r.top-box.height-8:r.bottom+8))+'px';
    };
    doc.body.appendChild(hint);el.setAttribute('aria-describedby',[(el.getAttribute('aria-describedby')||''),hint.id].filter(Boolean).join(' '));update();
    observer=new MutationObserver(update);observer.observe(el,{attributes:true,attributeFilter:['title','aria-label'],childList:true,characterData:true,subtree:true});
    if(preview&&el.dataset?.door&&!el.matches?.('.walk-tile'))previewTimer=setTimeout(async()=>{
      try{
        const url=await preview(el);if(!url||owner!==hint)return;
        const image=doc.createElement('img');image.alt='';image.className='vn-door-preview';
        image.onload=()=>{if(owner===hint){photo=image;update();}};
        image.src=url;
      }catch{/* A preview must never interfere with navigation. */}
    },110);
  }
  const match=e=>e.target.closest?.(selector);
  doc.addEventListener('pointerover',e=>{if(e.pointerType!=='touch'){const el=match(e);if(el&&el!==target)show(el);}});
  doc.addEventListener('pointerout',e=>{if(target&&!target.contains(e.relatedTarget))hide();});
  doc.addEventListener('focusin',e=>{const el=match(e);if(el)show(el);});
  doc.addEventListener('focusout',hide);
  doc.addEventListener('pointerdown',e=>{
    cancel();blocked=null;const el=match(e);if(!el||e.pointerType!=='touch'||!active())return;
    press={x:e.clientX,y:e.clientY};timer=setTimeout(()=>{timer=null;show(el);blocked=el;blockedUntil=Date.now()+30000;},delay);
  },true);
  doc.addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10){cancel();hide();}},true);
  doc.addEventListener('pointerup',()=>{cancel();if(blocked)blockedUntil=Date.now()+1500;},true);
  doc.addEventListener('pointercancel',()=>{cancel();hide();blocked=null;},true);
  doc.addEventListener('contextmenu',e=>{if(blocked&&blocked.contains(e.target)&&Date.now()<blockedUntil)e.preventDefault();},true);
  doc.addEventListener('click',e=>{if(blocked&&blocked.contains(e.target)&&Date.now()<blockedUntil){e.preventDefault();e.stopImmediatePropagation();blocked=null;}},true);
  doc.addEventListener('scroll',()=>{cancel();hide();},true);
  doc.addEventListener('keydown',e=>{if(e.key==='Escape'){cancel();hide();}},true);
  doc.defaultView.addEventListener('resize',hide);
  return {hide:()=>{cancel();hide();}};
}

// A12: opening and cancelling this chooser are entirely local. The opener is sent
// only after a valid explicit selection is returned to startGroup.
export function chooseGroupParticipants(people,esc,{travel=false}={}){
  const available=[...new Map(people.map(p=>[p.id,p])).values()];
  const minimum=travel?1:2;
  if(available.length<minimum)return Promise.resolve(null);
  const previous=document.activeElement;
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');dialog.className='play-group-picker';
    dialog.setAttribute('aria-labelledby','play-group-picker-title');dialog.setAttribute('aria-describedby','play-group-picker-hint');
    dialog.innerHTML=`<form><header><h2 id="play-group-picker-title">${travel?t('play.groupInvite'):t('play.groupChoose')}</h2><button type="button" data-group-cancel aria-label="${esc(t('common.closeDialog'))}">✕</button></header>
      <p id="play-group-picker-hint">${travel?t('play.groupInviteHint'):t('play.groupChooseHint')}</p><fieldset><legend>${t('play.groupPeople')}</legend>${available.map((p,i)=>`<label><input type="checkbox" value="${esc(p.id)}" ${!travel&&i<4?'checked':''}><span>${esc(p.name)}</span></label>`).join('')}</fieldset>
      <p data-group-count role="status" aria-live="polite"></p><div class="dialog-footer"><button type="button" class="subtle" data-group-cancel>${t('common.cancel')}</button><button type="submit" class="primary" data-group-confirm>${travel?t('play.goTogetherSend'):t('play.groupBegin')}</button></div></form>`;
    let result=null;
    const boxes=[...dialog.querySelectorAll('input[type="checkbox"]')],submit=dialog.querySelector('[data-group-confirm]');
    const selected=()=>available.filter((p,i)=>boxes[i].checked);
    const update=()=>{const count=selected().length;submit.disabled=count<minimum||count>4;dialog.querySelector('[data-group-count]').textContent=t('play.groupSelected',{count});};
    for(const box of boxes)box.onchange=update;
    for(const button of dialog.querySelectorAll('[data-group-cancel]'))button.onclick=()=>dialog.close();
    dialog.querySelector('form').onsubmit=event=>{event.preventDefault();update();if(submit.disabled)return;result=selected();dialog.close();};
    dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus({preventScroll:true});resolve(result);},{once:true});
    update();document.body.appendChild(dialog);dialog.showModal();boxes[0]?.focus();
  });
}
