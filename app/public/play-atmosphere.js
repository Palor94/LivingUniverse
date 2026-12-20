// Calibrated rooms. No world writes, timers driving game time, or generated frames.
import {projectRoomPose,roomFigures,visibleOutfit} from './play-scene.js';
import {cutout} from './sprite-cutout.js';
import {ROOM as dorm,JIWAN as jiwan,KORNEL as kornel} from './play-dorm.js';
import {featuredKey} from './play-featured-cast.js';
import {visitGesture} from './play-visit-expression.js';

// calibratedRoom only passes the scene through for its exact background.
function residents(place,room){
  if(place?.image_busy||room?.backdrop&&room.backdrop!==place?.image_id||
      room?.fingerprint&&room.fingerprint!==place?.image_sha256||
      room?.location_id&&room.location_id!==place?.node?.location_id)return [];
  if(room?.featured){
    const scene=room.featured;
    return scene===place?.room_scene&&scene.owner&&scene.location_id===place.node?.location_id&&
      scene.image_id===place.image_id&&scene.image_sha256===place.image_sha256?[scene.owner]:[];
  }
  return room?.dorm&&place?.node?.location_id===dorm?[kornel,jiwan]:[];
}
const sessions=new WeakMap(),approaches=new WeakMap();
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));

// Keep the cast and all hotspots in pictureBox's coordinate system. Never
// animate people independently of their furniture. Reserve the top margin
// for the toolbar and preserve the original frame for special authored poses.
export function dormCamera(frame,{place,room,talking,speaker,people,poseFor,approach=approaches.get(place)}){
  const target=talking?speaker:approach;
  if(!residents(place,room).includes(target)||!room.floor?.length||!people?.some(p=>p.id===target)||
      frame.W<900||frame.W<frame.H||room.panorama||room.gardony)return null;
  const {W,H,iw,ih,s,dx,dy}=frame;
  const points=roomFigures(frame,room,people.map(p=>p.id),new Map(people.map(p=>[p.id,p.height_cm])));
  const boxes=[];
  for(const person of people){
    const sprite=poseFor(person),p=points.get(person.id);
    if(sprite){
      if(!sprite.placement||sprite.placement.scene||sprite.outdoor||!(sprite.width>0&&sprite.height>0))return null;
      const box=projectRoomPose(frame,sprite.placement,sprite);
      boxes.push({...box,id:person.id});
    }else if(p)boxes.push({x:p.x,y:p.y-p.height,width:p.maxWidth,height:p.height,id:person.id});
  }
  const actor=boxes.find(b=>b.id===target);
  if(!actor)return null;
  // An approach pivots around the actor, keeping the pointer on him. In
  // conversation ease closer, leaving the listener in frame as well.
  for(let zoom=talking?1.24:1.07;zoom>1.015;zoom-=.025){
    let minX=W-(dx+iw*s)*zoom,maxX=-dx*zoom,minY=H-(dy+ih*s)*zoom,maxY=-dy*zoom;
    for(const b of boxes){
      minX=Math.max(minX,W*.025-(b.x-b.width/2)*zoom);
      maxX=Math.min(maxX,W*.975-(b.x+b.width/2)*zoom);
      minY=Math.max(minY,H*.07-b.y*zoom);
      maxY=Math.min(maxY,H*(talking ? .80 : .995)-(b.y+b.height*(talking ? .75 : 1))*zoom);
    }
    if(minX>maxX||minY>maxY)continue;
    const offsetX=clamp(actor.x*(1-zoom)+(talking?(W*.5-actor.x)*.55:0),minX,maxX);
    const offsetY=clamp((actor.y+actor.height*.35)*(1-zoom),minY,maxY);
    return {...frame,zoom,s:s*zoom,dx:dx*zoom+offsetX,dy:dy*zoom+offsetY,offsetX,offsetY,conversationFloor:points};
  }
  return null;
}

// Match the actual standing base, even after an outfit change. A room pose
// has its own body position and must never be swapped for a standing take.
export function dormGesture(person,visibleId,scene){
  if(!person?.id||(scene?person.id!==scene.owner:![jiwan,kornel].includes(person.id)))return null;
  return visitGesture(person,visibleId,{scene,dorm:!scene,baseOnly:true,wardrobe:scene?null:'dressed'});
}

// A visit can animate a standing guest, even outside his own home. This
// never enables a resident's camera or indoor lighting at another venue.
export function visitingActors(place,room,people){
  if(!place?.node?.location_id||place.image_busy||!place.image_id||!place.image_sha256||
      room?.panorama||room?.gardony||room?.backdrop&&room.backdrop!==place.image_id||
      room?.fingerprint&&room.fingerprint!==place.image_sha256||
      room?.location_id&&room.location_id!==place.node.location_id||
      (place.room_scene||room?.featured)&&!residents(place,room).length||
      place.node.location_id===dorm&&!room?.dorm)return [];
  return people.filter(p=>featuredKey(p.id)&&p.posture!=='sleep'&&!p.street_walk&&
    (p.personal_decision||p.room_return||place.initiative?.actor_id===p.id)).map(p=>p.id);
}

function createSession(stage,place,owners,featured,actors){
  const doc=stage.ownerDocument,vn=stage.closest('.vn');
  const abort=new AbortController();
  const session={place,featured,actors},previous=new Map();
  let approachTimer,restTimer,endTimer,next=0,active=null,focused=null;
  const eligible=()=>stage.isConnected&&!doc.hidden&&sessions.get(stage)===session&&
    !doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches&&
    !vn.matches('.vn-conversation,.vn-closeup,.vn-photo-mode');
  function finish(){
    clearTimeout(endTimer);
    if(active){
      active.image.remove();
      delete active.figure.dataset.gesture;
      active=null;
    }
  }
  function take(id){
    const figure=stage.querySelector('.vn-figure[data-play-talk="'+id+'"]:not(.vn-furniture-pose,.vn-reaction,.vn-dim,[hidden])');
    const base=figure?.querySelector(':scope > .vn-sprite[data-sprite]:not(.vn-fade,[data-room-pose],[data-reclining],[data-oral])');
    const person=session.people.find(p=>p.id===id);
    if(!base?.naturalWidth||!person)return null;
    const sprite=visitGesture(person,base.dataset.sprite,{scene:featured,previous:previous.get(id),
      wardrobe:visibleOutfit(person,place.node,null),dorm:place.node?.location_id===dorm&&owners.includes(id)});
    return sprite?{figure,base,sprite}:null;
  }
  async function gesture(id){
    if(active||!eligible())return;
    const scene=take(id);
    if(!scene)return;
    const {figure,base,sprite}=scene,image=doc.createElement('img');
    const token=active={figure,image,id,base,sprite};
    try{
      image.className='vn-dorm-gesture';
      image.alt='';
      const url='/api/sprites/'+encodeURIComponent(sprite.id)+(sprite.updated_at?'?v='+encodeURIComponent(sprite.updated_at):'');
      // Use the same transparent-margin trim as the standing sprite.
      // Comparing the original canvas to a trimmed body rejects real art.
      const src=await cutout(url);
      if(!src||active!==token)return;
      image.src=src;
      await image.decode();
      const current=take(id);
      if(active!==token||!eligible()||current?.base!==base||current.sprite.id!==sprite.id||!image.naturalWidth)return;
      // Match the visible body height even for a width-constrained cutout.
      const height=Math.min(base.clientHeight,base.clientWidth*base.naturalHeight/base.naturalWidth);
      if(!height||!figure.clientHeight||height*image.naturalWidth/image.naturalHeight>figure.clientWidth*1.35)return;
      // Percentage height tracks the camera while the figure eases into place.
      image.style.height=100*height/figure.clientHeight+'%';
      base.after(image);
      figure.dataset.gesture=sprite.expression;
      endTimer=setTimeout(()=>{
        previous.set(id,sprite.id);
        finish();
      },id===jiwan?2100:1600);
    }catch{/* Missing alternate art always leaves the original visible. */}
    finally{if(active===token&&!image.isConnected)finish();}
  }
  function idle(){
    if(!stage.isConnected)return session.stop();
    if(eligible()&&!approaches.has(place)){
      const ids=actors.filter(id=>take(id));
      if(ids.length)void gesture(ids[next++%ids.length]);
    }
    restTimer=setTimeout(idle,15000+Math.random()*8000);
  }
  function focus(event){
    const figure=event.target.closest('.vn-figure'),id=figure?.dataset.playTalk;
    if(!actors.includes(id)||figure.contains(event.relatedTarget)||!eligible())return;
    clearTimeout(approachTimer);
    const enter=['pointerover','focusin'].includes(event.type);
    approachTimer=setTimeout(()=>{
      if(!eligible()||!figure.isConnected)return;
      if(!owners.includes(id)){
        if(enter){
          if(approaches.has(place)){
            focused=null;
            approaches.delete(place);
            delete vn.dataset.dormApproach;
            session.refresh?.();
          }
          void gesture(id);
        }
        return;
      }
      if(enter){
        focused=figure;
        approaches.set(place,id);
        vn.dataset.dormApproach=id;
        void gesture(id);
      }else if(approaches.get(place)===id){
        focused=null;
        approaches.delete(place);
        delete vn.dataset.dormApproach;
      }else return;
      session.refresh?.();
    },enter?480:300);
  }
  for(const type of ['pointerover','pointerout','focusin','focusout'])stage.addEventListener(type,focus,{signal:abort.signal});
  restTimer=setTimeout(idle,place.initiative?.actor_id===kornel?900:6200);
  session.stop=()=>{
    clearTimeout(restTimer);
    clearTimeout(approachTimer);
    abort.abort();
    finish();
    sessions.delete(stage);
    approaches.delete(place);
    delete vn.dataset.dormApproach;
  };
  session.check=()=>{
    if(active){
      const current=take(active.id);
      if(current?.base!==active.base||current.sprite.id!==active.sprite.id)finish();
    }
    if(focused&&!focused.isConnected){
      focused=null;
      approaches.delete(place);
      delete vn.dataset.dormApproach;
    }
  };
  return session;
}

export function syncAtmosphere(stage,{place,room,skip,close,talking,people=[],refresh}){
  const vn=stage.closest('.vn');
  if(!vn)return;
  const owners=residents(place,room);
  const enabled=owners.length>0&&!skip;
  const actors=skip||close||talking?[]:[...new Set([...owners,...visitingActors(place,room,people)])];
  const animate=people.some(p=>actors.includes(p.id))&&
    !stage.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let session=sessions.get(stage);
  if(session&&(!animate||session.place!==place||session.featured!==room?.featured||
      session.actors.length!==actors.length||session.actors.some((id,i)=>id!==actors[i]))){session.stop();session=null;}
  if(!enabled){
    if(vn.dataset.dormLight)delete vn.dataset.dormLight;
  }else{
    const phase=typeof room.dorm==='string'?room.dorm:vn.classList.contains('vn-sky-3')?'night':vn.classList.contains('vn-sky-2')?'evening':'day';
    if(vn.dataset.dormLight!==phase)vn.dataset.dormLight=phase;
  }
  if(!animate)return;
  if(!session){session=createSession(stage,place,owners,room?.featured,actors);sessions.set(stage,session);}
  Object.assign(session,{people,refresh});
  session.check();
}
