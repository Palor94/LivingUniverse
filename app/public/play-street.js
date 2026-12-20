import {attachPhotoCamera} from './play-photo-camera.js';
import {bearing,edgeLink,frontage,glide,nearestSite,streetSite} from './play-street-paths.js';
// A photographic close-up is a camera operation. Only the explicit travel
// button calls Play. The underlying map keeps its exact pan and zoom.
export function streetCast(town,street,here=true){
  const found=new Map();
  for(const person of street?.people||[])found.set(person.id,{person,near:false});
  for(const person of town?.people||[])found.set(person.id,{person,near:here});
  return [...found.values()].sort((a,b)=>Number(b.near)-Number(a.near));
}
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
export function photoFrame(w,h,iw,ih,z,x,y){
  const scale=Math.max(w/iw,h/ih)*clamp(z,1,4);
  const width=iw*scale,height=ih*scale;
  return {width,height,x:clamp(x,w-width,0),y:clamp(y,h-height,0)};
}
function photoCamera(view,plane,img,close,initial=1.13,memory={}){
  const pointers=new Map(),still=matchMedia('(prefers-reduced-motion: reduce)');
  let z=memory.z||initial,f,raf=0,speed=[0,0],time=0,old=null,back=0;
  const bounds=()=>view.getBoundingClientRect();
  function set(x,y){
    f=photoFrame(view.clientWidth,view.clientHeight,img.naturalWidth,img.naturalHeight,z,x,y);
    Object.assign(memory,{z,x:(view.clientWidth/2-f.x)/f.width,y:(view.clientHeight/2-f.y)/f.height});
    // Foreground people move a little faster than the distant facades.
    // Keep feet on the same ground line and door targets fixed to the photo.
    const shift=still.matches?0:clamp((.5-memory.x)*f.width*.055,-24,24);
    plane.style.setProperty('--walk-parallax',shift+'px');
    plane.depthZoom?.(z);
    plane.style.width=f.width+'px';plane.style.height=f.height+'px';
    plane.style.transform='translate3d('+f.x+'px,'+f.y+'px,0)';
  }
  function fit(){
    if(!img.naturalWidth||!view.clientWidth)return;
    const w=view.clientWidth,h=view.clientHeight;
    const next=photoFrame(w,h,img.naturalWidth,img.naturalHeight,z,0,0);
    set(w/2-next.width*(memory.x??.5),h/2-next.height*(memory.y??.5));
  }
  function zoom(factor,x=view.clientWidth/2,y=view.clientHeight/2){
    if(!f)return;
    const before=z;z=clamp(z*factor,1,4);
    set(x-(x-f.x)*z/before,y-(y-f.y)*z/before);
  }
  let target=z;
  function easeZoom(factor,x=view.clientWidth/2,y=view.clientHeight/2){
    if(!f)return;
    if(still.matches)return zoom(factor,x,y);
    target=clamp((raf?target:z)*factor,1,4);
    cancelAnimationFrame(raf);
    const start=z,time=performance.now();
    function tick(now){
      const t=clamp((now-time)/190,0,1);
      zoom(start*Math.pow(target/start,1-(1-t)**3)/z,x,y);
      raf=t<1?requestAnimationFrame(tick):0;
    }
    raf=requestAnimationFrame(tick);
  }
  function point(){
    const [a,b]=pointers.values();if(!a)return null;
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:a;
  }
  const coords=e=>{const r=bounds();return {x:e.clientX-r.left,y:e.clientY-r.top};};
  let suppress=false,origin;
  view.addEventListener('click',e=>{
    if(suppress&&e.detail&&e.target.closest('.walk-door,.walk-figure')){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  view.onpointerdown=e=>{
    if(e.target.closest('.walk-foot,.walk-places,.walk-tools,.walk-nav,.walk-toggle,.walk-retrace,.walk-side,.walk-outside'))return;
    const button=e.target.closest('button');
    if(!f||e.button!==0||(button&&!button.matches('.walk-door,.walk-figure')))return;
    origin=coords(e);suppress=pointers.size>0;
    cancelAnimationFrame(raf);raf=0;target=z;(button||view).setPointerCapture(e.pointerId);pointers.set(e.pointerId,coords(e));old=point();time=e.timeStamp;speed=[0,0];
  };
  view.onpointermove=e=>{
    if(!pointers.has(e.pointerId)||!old)return;
    pointers.set(e.pointerId,coords(e));const p=point(),dt=Math.max(8,e.timeStamp-time);
    if(Math.hypot(p.x-origin.x,p.y-origin.y)>6)suppress=true;
    if(p.d&&old.d){
      if(z===1&&p.d<old.d)back+=old.d-p.d;else back=0;
      if(back>34){close();return;}
      if(dive(p.d/old.d,p))return;
      zoom(p.d/old.d,old.x,old.y);
    }
    const dx=p.x-old.x,dy=p.y-old.y;set(f.x+dx,f.y+dy);
    speed=[dx/dt,dy/dt];old=p;time=e.timeStamp;
  };
  view.onpointerup=view.onpointercancel=e=>{
    if(!pointers.delete(e.pointerId))return;old=point();
    if(old||still.matches||e.timeStamp-time>85||e.type==='pointercancel')return;
    let last=performance.now();
    const coast=now=>{
      if(!view.isConnected)return;
      const dt=Math.min(35,now-last);last=now;
      speed=speed.map(v=>clamp(v,-2,2)*Math.exp(-dt/155));
      set(f.x+speed[0]*dt,f.y+speed[1]*dt);
      raf=Math.hypot(...speed)>.018?requestAnimationFrame(coast):0;
    };
    target=z;raf=requestAnimationFrame(coast);
  };
  let pressure=0,lastZoom=0;
  function dive(factor,p){
    const now=performance.now();
    if(now-lastZoom>420||z<2.6||factor<=1)pressure=0;
    lastZoom=now;
    if(z<2.6||factor<=1)return false;
    pressure+=Math.log(factor);
    if(pressure<.16)return false;
    // A zoom may open a closer view, never travel or start a conversation.
    const x=(p.x-f.x)/f.width,y=(p.y-f.y)/f.height;
    for(const door of plane.querySelectorAll('[data-look]')){
      if(Math.abs(x-parseFloat(door.style.left)/100)<.11&&Math.abs(y-parseFloat(door.style.top)/100)<.15){
        pressure=0;(door.preview||door.onclick)();return true;
      }
    }
    return false;
  }
  view.onwheel=e=>{
    if(e.target.closest('.walk-foot,.walk-places,.walk-tools,.walk-nav,.walk-toggle,.walk-retrace,.walk-side,.walk-outside'))return;
    e.preventDefault();e.stopPropagation();
    const p=coords(e),dy=e.deltaY*(e.deltaMode?16:1);
    back=z===1&&dy>0?back+dy:0;if(back>100)return close();
    const factor=Math.exp(-clamp(dy,-240,240)*.002);
    if(!dive(factor,p))easeZoom(factor,p.x,p.y);
  };
  view.ondblclick=e=>{if(e.target.closest('button'))return;const p=coords(e);easeZoom(z>1.8?1/z:1.9,p.x,p.y);};
  view.onkeydown=e=>{
    const delta={ArrowLeft:[55,0],ArrowRight:[-55,0],ArrowUp:[0,55],ArrowDown:[0,-55]}[e.key];
    if(e.key==='Escape')close();
    else if(delta&&f)set(f.x+delta[0],f.y+delta[1]);
    else if(['+','='].includes(e.key))easeZoom(1.35);
    else if(e.key==='-')z===1?close():easeZoom(1/1.35);
    else return;
    e.preventDefault();e.stopPropagation();
  };
  view.querySelector('[data-closer]').onclick=()=>easeZoom(1.35);
  view.querySelector('[data-wider]').onclick=()=>z===1?close():easeZoom(1/1.35);
  const ro=new ResizeObserver(fit);ro.observe(view);fit();
  return ()=>{ro.disconnect();cancelAnimationFrame(raf);};
}

export function installMapLabels(box,svg){
  const labels=document.createElement('button');
  labels.type='button';labels.setAttribute('aria-label','Térképjelölések');labels.setAttribute('aria-pressed','true');
  labels.title='Jelölések elrejtése';
  labels.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="map-eye-slash" d="M3 3L21 21"/></svg>';
  labels.onclick=()=>{
    const hidden=box.classList.toggle('map-landscape');
    labels.title=hidden?'Jelölések megjelenítése':'Jelölések elrejtése';
    labels.setAttribute('aria-pressed',String(!hidden));
    svg.updateMapPresence?.();
  };
  box.querySelector('.map-zoom-controls').append(labels);
}
export function installPhotoMap(box,svg,o){
  const dock=document.createElement('div');dock.className='map-photo-open';
  dock.innerHTML='<button type="button" data-nearest title="A kép közepéhez legközelebbi hely megtekintése"><span>Közelről</span><strong></strong></button>';
  const nearest=dock.firstElementChild;
  let selected=null;
  box.append(dock);
  installMapLabels(box,svg);
  function refresh(){
    if(!box.isConnected)return;
    const r=svg.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    let best=Infinity,next=null;
    for(const pin of svg.querySelectorAll('[data-town-pin],[data-play-town],[data-play-region]')){
      const dot=pin.querySelector('.lm-ground,.tm-dot')||pin;
      const p=dot.getBoundingClientRect(),x=p.left+p.width/2,y=p.top+p.height/2;
      if(x<r.left||x>r.right||y<r.top||y>r.bottom)continue;
      const d=Math.hypot(x-cx,y-cy);
      if(d<best){best=d;next=pin;}
    }
    selected=next;nearest.hidden=!next;
    const name=next?o.title(next):'';
    if(nearest.lastChild.textContent!==name)nearest.lastChild.textContent=name;
  }
  const walk=o.town?installWalk(box,dock,o):null;
  svg.openStreetView=(id,from)=>{
    if(!id||o.town?.id===id)return walk?.street();
    if(box.classList.contains('map-looking'))return;
    const area=o.forTown(id);if(!area?.town)return;
    return installWalk(box,document.createElement('div'),area).street(from);
  };
  // 2026-12-07: Open the selected photograph without changing physical position.
  svg.hasStreetModel=id=>villageLane(o.forTown(id));
  svg.inspectLocal=(areaId,id)=>{
    if(box.classList.contains('map-looking'))return;
    if(id===areaId)return svg.openStreetView(areaId);
    const area=o.forTown(areaId);
    if(!area?.town||(!area.lookup(id)&&id!=='walk:corner')||(id==='walk:corner'&&!villageLane(area)))return;
    const walk=installWalk(box,document.createElement('div'),area);
    if(villageLane(area)){
      const start=id==='walk:corner'?'corner':id===corner.house?'gate':id===corner.pub?'pub':id===area.lookup(corner.yard)?.parent_id?'garage':null;
      if(start)return walk.roam(start);
    }
    return streetSite(area,id)===id?walk.approach(id):walk.pin({dataset:{townPin:id}});
  };
  svg.openMapPhoto=svg.openPhotoPin=pin=>walk?walk.pin(pin):svg.openStreetView(pin.dataset.playTown||pin.dataset.playRegion);
  svg.onMapDive=svg.openMapPhoto;
  nearest.onclick=()=>{if(selected)void svg.onMapDive?.(selected);};
  svg.refreshPhotoTarget=refresh;refresh();
}

// These three empty exterior plates illustrate a single daytime junction.
// Keep the catalogue's original interiors, travel graph and people authoritative.
let walkedFrom=null,pendingWalk=null;
const corner={
  town:'proposal:9938aa0d03dea83f',
  house:'4332e020-e62f-4ff7-8c1a-3707c52cfe75',
  pub:'3598fe57-8e91-4e76-be13-b22bea334381',
  yard:'8c3c2307-9b71-49b4-a6e8-72ce5323428f'
};
export function cornerAvailable(o){
  return !o.night&&o.town?.id===corner.town&&[corner.pub,corner.yard].every(id=>{
    let n=o.lookup(id);const seen=new Set();
    while(n&&n.placed!==false&&!seen.has(n.id)){
      if(n.id===corner.town)return true;
      seen.add(n.id);n=o.lookup(n.parent_id);
    }
    return false;
  });
}
// 2026-12-07: The lane is a camera stop, never a new simulation location.
export function villageLane(area){
  return cornerAvailable(area)&&area.places.some(n=>n.id===corner.house&&n.placed!==false&&!n.archived&&n.image_id==='f4a3612e-c77b-4fd1-9948-d941e9f9f661');
}
export function leavingLaneHome(from,town,lookup,night){
  const house=lookup(corner.house);
  return !night&&town===corner.town&&house?.parent_id===town&&house.placed!==false&&!house.archived&&
    house.image_id==='f4a3612e-c77b-4fd1-9948-d941e9f9f661'&&(from===corner.house||lookup(from)?.parent_id===corner.house);
}
export function standingSprite(p){
  const eligible=(p.sprites||[]).filter(s=>!s.torso_only&&(!s.outfit||s.outfit==='dressed'));
  return eligible.find(s=>s.expression==='alap')||eligible[0];
}
// Illustrative views are tied to stable map IDs. They have no invented
// doorway coordinates. Venue images and marked doors come from Play.
const vistas=new Map([
  ['draft:127867e1-ae14-47b6-b157-39fdd32e88fe','budapest'],
  ['draft:38f4a8ba-89bf-4745-8e9e-f884b604e367','m7'],
  ['draft:53e51bbe-20bc-4864-ba06-1ec506f442c6','pecs'],
  ['draft:c31e4998-823d-4536-be70-fa2cccb9915e','sarbogard'],
  ['draft:f0f0d887-5418-4233-9145-7d5eefac0e3a','balaton'],
  ['draft:fc463f3b-8cbf-45bb-9126-8839120c0764','fehervar'],
  ['proposal:9052ec2c2ca3a3c0','gardony'],
  ['a6f77b9a-9f8d-4728-80c2-a04347c29afb','countryside']
]);
// 2026-12-07: These indicate directions along pictured paths, not surveyed doors.
const approaches={
  balaton:[['8cb55449-9c4d-4062-bbdf-b96c2ef74878',43,56]],
  budapest:[['2c2da675-51aa-407b-ac77-50e0340e3b46',48,58],['df540c0c-4278-4106-b87f-a03422e44d51',19,49]],
  countryside:[['cac24330-aabb-4b34-8fe3-a43b1d88c6fc',17,52],['a8fcfb21-bea5-4e63-bd3f-dd4583b6dc2d',55,56]],
  fehervar:[['2609fdc8-f9b6-4c5d-8073-00d59470eb51',44,58],['a8557c2e-d414-4fb3-b9c5-dcf0978856d2',69,55]],
  gardony:[['6f7d92ea-4a9c-457b-948b-d06f15288828',47,52]],
  m7:[['7bedb5e4-00ec-470b-8f56-b610cd886ce1',48,52]],
  pecs:[['proposal:2466d48890342c9b',76,50]],
  sarbogard:[['bfcca206-f8b8-415d-ac4a-dad462e367fb',73,49],['ee7bbc87-e702-4f41-8428-992fcb9e2334',39,56]],
  crossroads:[['217ea40d-38ad-40df-b7a0-1b42988b1190',25,59],['a6f77b9a-9f8d-4728-80c2-a04347c29afb',72,61]]
};
export function streetApproaches(town,illustration,image){
  const key=illustration?vistas.get(town):town===corner.town&&image==='bebbab0c-f3ee-45cd-b716-5eef3bc1155b'?'crossroads':null;
  return approaches[key]||[];
}
export function streetPhoto(town,night){
  if(town===corner.town)return night?null:'/corner-street.jpg';
  return vistas.has(town)?'/vista-'+vistas.get(town)+'.jpg':null;
}
// A destination tile is an action in Palor's own surroundings. Scrolling
// deeper and exploring a distant photograph always remain camera operations.
export function routeIntent(here,street,local,arrival,cameraOnly=false){
  if(cameraOnly)return 'preview';
  if(arrival.exact&&arrival.go&&!local)return 'resume';
  if(here&&(street||arrival.direct)&&!arrival.here&&arrival.go)return 'travel';
  return 'preview';
}
// A confirmed street arrival must show the street cast and routes. The
// nearest site's photograph may be an interior Palor has just left.
const single=area=>!area.town.region&&!streetPhoto(area.town.id,false)&&area.places.length===1?area.places[0]:null;
const first=area=>area.neighborhood?'street':single(area)?.id||'street';
export function streetLanding(area,from){
  if(area.neighborhood)return 'street';
  const leaving=villageLane(area)&&leavingLaneHome(from,area.town.id,area.lookup,area.night);
  const site=streetSite(area,from);
  if(area.spatial&&villageLane(area)){
    if(leaving)return 'walk:outside';
    if(!site)return 'walk:corner';
  }
  return leaving?'lane':site?'@'+site:first(area);
}
export function photoExits(info,lookup){
  return (info.physical_exits||[]).flatMap(edge=>{
    const node=lookup(edge.id),m=info.room_exits?.[edge.id];
    if(!node||node.placed===false)return [];
    const marked=[m?.x,m?.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1);
    const arrow={left:'←',right:'→',forward:'↑',up:'↑',back:'↓',down:'↓'}[m?.dir];
    const direction=arrow||(['back','street'].includes(edge.relation)?'↩':'');
    return [{node,name:edge.name,mark:marked?m:null,direction}];
  });
}

// One physical position per walker. The camera looks along the road towards
// the pub. Reverse journeys cross the same stretch in the opposite order.
export function streetMark(person,index,overview){
  const walk=person.street_walk;
  const part=Number.isFinite(walk?.progress)?clamp(walk.progress,0,1):.5;
  const u=walk?.direction===-1?1-part:part;
  if(!overview)return {x:[41,59,25,75][index],y:index%2?71:75,h:index%2?42:47};
  if(walk?.partner_id)return {x:47+(index%2)*5+Math.floor(index/2)*11,y:61+(index%2),h:12};
  const side=index%2?4:-2;
  return {x:31+u*36+side,y:51+u*19+(index%2?1:0),h:9+u*5};
}
function installWalk(box,dock,o){
  const initial=o,world=!dock.isConnected;
  const make=(parent,name,css,caption)=>{
    const el=document.createElement(name);el.className=css;
    if(caption)el.textContent=caption;
    if(name==='button')el.type='button';
    parent.append(el);return el;
  };
  const sole=!o.neighborhood&&single(o);
  const launch=make(dock,'button','walk-launch',cornerAvailable(o)?'Utcasarok':sole?o.label(sole):'Utcakép');
  dock.prepend(launch);
  if(dock.isConnected&&!o.here&&o.arrival(o.town.id).go){
    const visit=make(dock,'button','walk-visit','Indulás · '+o.arrival(o.town.id).target);
    visit.title=o.label(o.town);visit.onclick=o.visitTown;launch.after(visit);
  }
  let layer,outgoing,release,serial=0,stack=[],watch,timer,changed=false;
  const frames=new Map(),plans=new WeakMap();
  const planFor=area=>{
    if(!plans.has(area))plans.set(area,area.geography());
    return plans.get(area);
  };
  const stopKey=id=>id===corner.house&&villageLane(o)?'lane':'@'+id;
  const anchor=(key,plan)=>key?.startsWith('@')?key.slice(1):key==='lane'?corner.house:
    plan.points.has(corner.pub)?corner.pub:nearestSite(plan);
  let crossing=false,bridge=null;
  async function along(id){
    if(crossing||!layer||layer.inert)return;
    crossing=true;
    const source=layer,area=o;
    try{
      const plan=await planFor(area),from=anchor(stack.at(-1)?.key,plan);
      if(layer!==source||!plan.points.has(id))return;
      bridge=await glide(box,plan,from,id,o.night);
      if(layer!==source)return;
      const key=stopKey(id);
      if(stack.at(-2)?.key===key&&stack.at(-2).area===area)await back();
      else await go(key);
    }finally{
      const cover=bridge;bridge=null;
      if(cover){
        if(motion())await cover.animate([{opacity:1},{opacity:0}],{duration:350,fill:'forwards'}).finished.catch(()=>{});
        cover.remove();
      }
      crossing=false;
    }
  }
  let restored=false;
  function restore(){
    if(!restored)initial.restoreCamera?.();
    restored=true;
  }
  function close(){
    restore();
    bridge?.remove();serial++;clearTimeout(timer);release?.();release=null;watch?.disconnect();outgoing?.remove();outgoing=null;layer?.remove();layer=null;stack=[];
    for(const child of box.querySelectorAll(':scope > [data-walk-inert]')){
      child.removeAttribute('inert');delete child.dataset.walkInert;
    }
    box.classList.remove('map-looking');
    (launch.isConnected?launch:box.querySelector(':scope > svg'))?.focus({preventScroll:true});
  }
  async function returnToMap(){
    if(!layer||layer.inert)return;
    restore();
    const token=++serial;
    layer.inert=true;
    // 2026-12-07: Reveal a painted frame when returning to the 3D map.
    if(world&&box.prepareWorld)try{await box.prepareWorld();}catch{/* 2026-12-07: The SVG remains available. */}
    if(token!==serial)return;
    if(motion()&&layer.classList.contains('has-photo')){
      const exit=layer.animate([{opacity:1,scale:1},{opacity:0,scale:.94}],
        {duration:440,easing:'ease-in-out',fill:'forwards'});
      await exit.finished.catch(()=>{});
      if(token!==serial)return;
    }
    close();initial.closed?.();
    if(changed&&box.isConnected)void initial.redraw();
  }
  function back(){
    if(!layer||layer.inert)return;
    if(stack.length<2)return returnToMap();
    stack.pop();const previous=stack.at(-1);o=previous.area;return show(previous.key,true);
  }
  function streetControls(scene,preview){
    if(!initial.neighborhood)return;
    scene.classList.add('walk-neighborhood');
    const nav=scene.querySelector('.walk-nav'),button=nav.querySelector('.walk-back');
    const nested=stack.length>1;
    if(nested){
      button.textContent='← Vissza';
      button.title='Előző nézet';
      button.setAttribute('aria-label','Vissza az előző nézethez');
    }
    const dismiss=nested?make(nav,'button','walk-back'):button;
    dismiss.textContent=preview?'× Bezárás':'← Térkép';
    dismiss.title=preview?'Előnézet bezárása és vissza a térképre':'Vissza a térképre';
    dismiss.setAttribute('aria-label',dismiss.title);
    dismiss.onclick=returnToMap;
    scene.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&(e.defaultPrevented||document.querySelector('.lu-neighborhood:not([hidden])')))e.stopImmediatePropagation();
    },true);
  }
  const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function go(key,point,area=o){
    if(!layer||layer.inert)return;
    if(layer.getAttribute('aria-busy')==='true')return;
    if(point&&motion()&&layer.querySelector('.map-photo-plane')){
      const plane=layer.querySelector('.map-photo-plane');
      plane.depthApproach?.(point);
      for(const photo of plane.querySelectorAll(':scope > img,.walk-depth')){
        photo.style.transformOrigin=point;
        photo.animate([{scale:1},{scale:1.82}],{duration:950,easing:'cubic-bezier(.32,.06,.18,1)',fill:'forwards'});
      }
      plane.querySelectorAll('button').forEach(b=>b.animate([{opacity:1},{opacity:0}],{duration:180,fill:'forwards'}));
    }
    if(stack.length)stack.at(-1).scroll=layer.querySelector('.walk-places')?.scrollLeft||0;
    o=area;stack.push({key,area});return show(key,false,!!point);
  }
  function roster(parent){
    const list=make(parent,'div','walk-list');
    for(const item of o.occupied){
      const button=make(list,'button','walk-row');
      button.innerHTML=o.portrait(item.people[0],'map-photo-face');o.paint(button);
      const text=make(button,'span','');
      make(text,'strong','',item.people.map(p=>p.name).join(', '));
      make(text,'small','',item.name);
      button.onclick=()=>go(item.id);
    }
    list.scrollTop=0;
  }
  function person(parent,p,near){
    const b=make(parent,'button','walk-face');
    b.innerHTML=o.portrait(p,'map-photo-face');o.paint(b);make(b,'span','',p.name);
    const action=(o.neighborhood?(near?'Adatlap · ':'Útvonal · '):(near?'Megszólítom · ':'Adatlap · '))+p.name;
    b.title=p.activity?action+' — '+p.activity:action;
    b.setAttribute('aria-label',b.title);
    b.onclick=()=>{if(!near&&!o.neighborhood)close();o.person(p,near);};return b;
  }
  const prepared=new WeakMap();
  function prepare(sprite){
    if(!prepared.has(sprite)){
      const url='/api/sprites/'+encodeURIComponent(sprite.id)+'?v='+encodeURIComponent(sprite.updated_at||'');
      prepared.set(sprite,Promise.resolve().then(()=>o.cutout(url)).catch(()=>null));
    }
    return prepared.get(sprite);
  }
  async function stand(plane,b,p,x,y,h,sprite=standingSprite(p)){
    if(!sprite||sprite.torso_only)return;
    try{
      const src=await prepare(sprite);
      if(!src||!plane.isConnected||!b.isConnected)return;
      const img=new Image();img.src=src;img.alt=p.name;await img.decode();
      if(!plane.isConnected||!b.isConnected)return;
      const actor=make(plane,'button','walk-figure');actor.title=b.title||p.name;actor.setAttribute('aria-label',b.getAttribute('aria-label')||b.textContent||p.name);actor.onclick=b.onclick;
      make(actor,'span','walk-name',p.name);
      actor.append(img);
      actor.style.setProperty('--walk-depth',String(clamp(h/50,.3,1.3)));
      plane.mountActor({actor,button:b,x,y,h,ratio:img.naturalWidth/img.naturalHeight});
      if(motion())actor.animate([{opacity:0},{opacity:1}],{duration:420,easing:'ease-out'});
    }catch{/* The real cover remains available. */}
  }
  function destinations(next,tools,plane,choices,street,loaded,here){
    if(!choices.length)return;
    const rail=make(next,'div','walk-places');rail.setAttribute('role','navigation');
    const label=street?'Helyek':'Kijáratok';
    rail.setAttribute('aria-label',label);
    const toggle=make(next,'button','walk-toggle');
    toggle.textContent=street?'Merre tovább?':'Kijáratok';
    const desktop=matchMedia('(min-width:900px)').matches;
    next.classList.toggle('walk-direct',desktop);
    if(!desktop)tools.append(toggle);
    function expand(open){
      rail.hidden=desktop&&!open;
      rail.classList.toggle('walk-expanded',open);
      toggle.setAttribute('aria-expanded',String(open));
      toggle.textContent=open?'Bezárás ×':desktop?(street?'Merre tovább?':'Kijáratok'):label+' · '+choices.length+' ▴';
    }
    expand(false);
    if(!desktop&&choices.length<=3)toggle.remove();
    toggle.onclick=()=>{
      const open=!rail.classList.contains('walk-expanded');expand(open);
      if(open)rail.querySelector('button')?.focus();
    };
    next.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&rail.classList.contains('walk-expanded')){
        e.preventDefault();e.stopImmediatePropagation();expand(false);toggle.focus();
      }
    },true);
    next.addEventListener('click',e=>{
      if(desktop&&!toggle.contains(e.target)&&!rail.contains(e.target))expand(false);
    });
    // Pinching a named destination works even when its position in a
    // street illustration is unknown. One finger still scrolls the strip.
    let pinch=null;
    const span=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    rail.addEventListener('touchstart',e=>{
      if(e.touches.length===2)pinch={start:span(e.touches),target:e.target.closest('button')};
    },{passive:true});
    rail.addEventListener('touchmove',e=>{
      if(!pinch||e.touches.length!==2)return;
      e.preventDefault();const delta=span(e.touches)-pinch.start;
      if(Math.abs(delta)<36)return;
      const target=pinch.target;pinch=null;
      if(delta>0)target?.preview?.();else back();
    },{passive:false});
    rail.addEventListener('touchend',()=>{pinch=null;},{passive:true});
    rail.onwheel=e=>{
      if(e.ctrlKey){
        e.preventDefault();
        if(e.deltaY<0)e.target.closest('button')?.preview?.();else if(e.deltaY>0)back();
        return;
      }
      if(rail.classList.contains('walk-expanded'))return;
      if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){rail.scrollLeft+=e.deltaY;e.preventDefault();}
    };
    for(const {node,name:label,mark,direction} of choices){
      const local=node.id===o.town.id;
      const fromWalk=local&&stack.at(-2)?.key.startsWith('walk:');
      const homeExit=local&&villageLane(o)&&o.lookup(stack.at(-1)?.key)?.parent_id===corner.house;
      const name=homeExit?'Ki a ház elé':label;
      const open=()=>{
        if(street&&node.id===corner.house&&villageLane(o)){
          return next.dataset.lane?go(node.id,'63% 61%'):go('lane','46% 53%');
        }
        const origin=tile.dataset.origin;
        if(fromWalk)return back();
        if(local&&!stack.at(-1)?.key.startsWith('@')&&stack.at(-2)?.key.startsWith('@'))return back();
        if(local&&single(o)){
          const parent=o.forTown(o.town.parent_id);
          return parent?.town?go(first(parent),null,parent):back();
        }
        if(homeExit)return stack.at(-2)?.key===corner.house?back():go(corner.house);
        if(local&&stack.at(-1)?.key.startsWith('@'))return go('street');
        if(local){
          const site=streetSite(o,stack.at(-1)?.key);
          return go(site?stopKey(site):'street');
        }
        if(o.isMap(node)){
          const area=o.forTown(node.id);
          if(area?.town)return go(first(area),origin,area);
          return;
        }
        return go(node.image_id?node.id:node.origin_id||node.id,mark?mark.x*100+'% '+mark.y*100+'%':origin);
      };
      const arrival=o.arrival(node.id);
      // On Palor's own street, choosing a reachable destination starts the
      // named journey. Remote browsing and camera zoom remain read-only.
      const atGate=stack.at(-1)?.key===corner.house&&o.arrival(o.town.id).exact&&arrival.go;
      const site=street&&streetSite(o,node.id);
      const lane=street&&node.id===corner.house&&villageLane(o);
      const byRoad=site===node.id&&!lane;
      const cameraOnly=o.neighborhood&&(byRoad||lane||fromWalk);
      const intent=atGate?'travel':routeIntent(here,street,local,arrival,cameraOnly);
      const move=!fromWalk&&intent==='travel',resume=!fromWalk&&intent==='resume';
      const tile=make(rail,'button','walk-tile');
      tile.dataset.destination=node.id;
      tile.preview=open;
      tile.onclick=fromWalk?open:byRoad?()=>along(site):lane?open:move||resume?arrival.go:open;
      if(move)tile.dataset.trip=node.id;
      const action=fromWalk?'Vissza az utcára':cameraOnly?'Előnézet · '+name:byRoad?'Megközelítés · '+name:lane?'Családi ház felé':move?'Tovább ide · '+arrival.target:resume?'Vissza a játékhoz · '+name:'Megnézem · '+name;
      const src=local?streetPhoto(node.id,o.night):o.thumb(node)||streetPhoto(node.id,o.night);
      if(src){
        const img=make(tile,'img','');img.alt='';img.loading=rail.children.length<=4?'eager':'lazy';img.onerror=()=>img.remove();img.src=src;
      }
      const caption=make(tile,'span','walk-caption');
      if(move&&arrival.target!==name)make(caption,'small','','Első megálló · '+arrival.target);
      else if(resume)make(caption,'small','','Itt vagy');
      else if((here||o.neighborhood)&&!move)make(caption,'small','','Előnézet');
      make(caption,'strong','',direction?direction+' '+name:name);
      tile.setAttribute('aria-label',action);
      if(!loaded||!mark){
        if(desktop&&!street){
          const edge=edgeLink(next,name,direction,tile.onclick,src,node.id);
          if(o.neighborhood){
            edge.dataset.intent=intent;
            edge.setAttribute('aria-label',action);
          }
        }
        continue;
      }
      const door=make(plane,'button','walk-door walk-mark');
      if(desktop){
        door.classList.add('walk-visible');
        if(o.neighborhood)door.dataset.intent=intent;
        door.setAttribute('aria-label',action);
        make(door,'span','walk-name',name);
        if(choices.length===1)door.dataset.forward='';
      }else{door.tabIndex=-1;door.setAttribute('aria-hidden','true');}
      const highlight=()=>door.classList.toggle('walk-show-mark',tile.matches(':hover,:focus-visible'));
      for(const event of ['pointerenter','pointerleave','focus','blur'])tile.addEventListener(event,highlight);
      door.dataset.look=node.id;door.title=action;door.preview=open;door.onclick=tile.onclick;
      door.style.left=mark.x*100+'%';door.style.top=mark.y*100+'%';
    }
    const trips=[...rail.querySelectorAll('[data-trip]')];
    if(trips.length)o.etaFor(trips.map(b=>b.dataset.trip)).then(eta=>{
      for(const b of trips){
        const minutes=eta[b.dataset.trip],caption=b.querySelector('.walk-caption');
        if(!Number.isFinite(minutes)||minutes<=1||caption.querySelector('small'))continue;
        const time=make(caption,'small','','~'+minutes+' perc');caption.prepend(time);
        b.setAttribute('aria-label',b.getAttribute('aria-label')+' · '+time.textContent);
      }
    }).catch(()=>{});
  }
  // 2026-12-07: Camera steps stay local. Only the actual threshold uses Play travel.
  async function showWalk(key,token){
    const area=o,entry=stack.at(-1),start=key.slice(5);
    if(layer.classList.contains('walk-loading')){
      const cover=make(layer,'img','roam-loading-photo');
      cover.alt='';cover.src=start==='corner'?'/corner-street.jpg':start==='pub'?'/corner-pub.jpg':start==='garage'?'/corner-garage.jpg':area.largePhoto(area.lookup(corner.house));
    }
    const next=make(box,'section','map-photo-layer walk-scene roam-scene');
    next.style.visibility='hidden';next.setAttribute('aria-label','Káloz · Utcai séta');
    const fallback=()=>{
      if(token!==serial||!box.isConnected)return;
      const target=start==='pub'?'pub':start==='garage'?'yard':['gate','outside'].includes(start)?corner.house:'street';
      entry.key=target;void show(target,true);
    };
    const enter=key=>{
      if(token!==serial)return;
      const id=key==='home'?corner.house:key==='pub'?corner.pub:corner.yard;
      const arrival=area.arrival(id),room=area.lookup(id)?.origin_id||id;
      if(area.here&&arrival.go){
        next.dataset.threshold=id;walkedFrom=id;
        return arrival.go();
      }
      Object.assign(entry.camera,{yaw:key==='home'?-1.39:Math.PI,pitch:-.08});
      return go(room);
    };
    let dispose;
    try{
      const {mountWalk}=await import('./play-walk.js');
      if(token!==serial||!box.isConnected){next.remove();return;}
      const street=await area.readStreet();
      const cross=street.streetImage==='bebbab0c-f3ee-45cd-b716-5eef3bc1155b'?street.url:null;
      let firstCast=street;
      dispose=await mountWalk(next,{
        start,memory:entry.camera??={},house:area.largePhoto(area.lookup(corner.house)),cross,
        room:area.largePhoto(area.lookup(area.lookup(corner.house)?.origin_id)),
        here:area.here,travel:area.here||!area.arrival(area.town.id).go?null:async()=>{
          const pending={camera:{...entry.camera},town:area.town.id};
          pendingWalk=pending;
          try{await area.arrival(area.town.id).go();}
          finally{if(pendingWalk===pending)pendingWalk=null;}
        },
        back,map:returnToMap,photos:()=>go('street'),failed:fallback,enter,
        people:async()=>{
          if(!firstCast)changed=await area.refresh()||changed;
          const view=firstCast||await area.readStreet();firstCast=null;
          return (view.people||[]).flatMap(({person:p,near})=>{
            const sprite=standingSprite(p);
            return [{id:p.id,name:p.name,street_walk:p.street_walk,height_cm:p.height_cm,
              src:async()=>sprite?prepare(sprite):null,
              join:near&&area.joinPair?other=>area.joinPair(p.id,other):null,open:()=>{
              if(!near&&!area.neighborhood)close();area.person(p,near);
            }}];
          });
        }
      });
      if(token!==serial||!box.isConnected){dispose?.();next.remove();return;}
      if(!dispose)throw Error('Street view detached');
      streetControls(next,!area.here);
      release?.();outgoing?.remove();outgoing=null;
      const old=layer;layer=next;
      if(motion()&&old.classList.contains('has-photo')){
        old.inert=true;outgoing=old;setTimeout(()=>{old.remove();if(outgoing===old)outgoing=null;},360);
      }else old.remove();
      release=dispose;next.style.visibility='';next.classList.add('has-photo');
      if(motion())next.animate([{opacity:.1},{opacity:1}],{duration:340,easing:'ease-out'});
      next.querySelector('canvas')?.focus({preventScroll:true});
    }catch(error){
      dispose?.();next.remove();console.warn('Utcai séta',error);fallback();
    }
  }
  async function show(key,returning=false,approach=false){
    clearTimeout(timer);
    // A slow photograph must not leave the previous destination actionable.
    layer.setAttribute('aria-busy','true');
    for(const child of layer.children)if(!child.matches('.walk-nav,.walk-loading>button'))child.inert=true;
    layer.focus({preventScroll:true});
    const token=++serial,overview=key==='square',native=key==='native',lane=key==='lane',street=key==='street'||native||lane,pub=key==='pub',yard=key==='yard',list=key==='list';
    if(key.startsWith('walk:'))return showWalk(key,token);
    const junction=cornerAvailable(o),frameKey=o.town.id+'/'+key;
    const stop=key.startsWith('@'),id=stop?key.slice(1):pub?corner.pub:yard?corner.yard:key;
    const plan=street||stop?await planFor(o):null;
    if(token!==serial)return;
    const site=stop?o.lookup(id):null;
    const tavern=stop&&junction&&id===corner.pub;
    const garage=stop&&junction&&id===o.lookup(corner.yard)?.parent_id;
    const front=tavern?[67,42]:garage?[54,49]:frontage(site);
    // 2026-12-07: A site's own photograph takes precedence over its aerial pin.
    const room=stop&&!front&&!o.isMap(site)?o.lookup(site.image_id?id:site.origin_id||id):null;
    const roomView=!!room?.image_id;
    const aerial=stop&&!front&&!roomView&&(o.night&&plan.nightImage||plan.image);
    const sitePhoto=tavern?'/corner-pub.jpg':garage?'/corner-garage.jpg':front?o.largePhoto(site):aerial||streetPhoto(o.town.id,o.night);
    const next=document.createElement('section');next.className='map-photo-layer walk-scene';next.tabIndex=-1;
    if(roomView)next.classList.add('walk-interior');
    if(lane)next.dataset.lane='yes';
    if(stop)next.dataset.site=id;
    const title=overview?'Káloz':lane?'Káloz · Családi ház előtt':street?o.label(o.town):list?'Ki hol van?':pub?'Kocsma':yard?'Szerelőműhely':o.lookup(id)?.short_name||o.lookup(id)?.name||'';
    next.setAttribute('aria-label',title);
    const plane=make(next,'div','map-photo-plane'),img=make(plane,'img','');img.alt=title;img.draggable=false;
    const nav=make(next,'div','walk-nav');
    const backButton=make(nav,'button','walk-back','←');
    backButton.setAttribute('aria-label',stack.length>1?'Vissza':'Térkép');
    backButton.title=backButton.getAttribute('aria-label');backButton.onclick=back;
    const arrival=list?null:o.arrival(street||overview?o.town.id:id);
    const heading=make(nav,'div','walk-heading');
    if(arrival){
      const state=arrival.exact?'Itt vagy':'Előnézet';
      const area=roomView||stop?' · '+o.label(o.town):'';
      make(heading,'small','',o.neighborhood?state+area:roomView?'Helyszín'+area:stop?'Környék'+area:state);
    }
    const placeName=make(heading,'strong','',title);
    if(o.neighborhood)placeName.title=title;
    if(arrival?.go&&!arrival.exact){
      const text=arrival.here?'Vissza · '+arrival.current:'Indulás · '+arrival.target;
      const short=o.neighborhood&&!arrival.here&&arrival.target===title;
      const action=make(nav,'button','walk-enter',short?'Indulás':text);
      if(o.neighborhood){
        if(!arrival.here)action.dataset.intent='travel';
        action.setAttribute('aria-label',text);action.title=text;
      }
      action.onclick=arrival.go;
    }
    if(villageLane(o)&&(street||overview||id===corner.house||pub||yard)){
      const start=lane||id===corner.house?'gate':pub?'pub':yard?'garage':'corner';
      make(nav,'button','walk-enter','Utcai séta · 3D').onclick=()=>go('walk:'+start);
    }
    streetControls(next,!arrival?.exact);
    const tools=make(next,'details','walk-tools');
    const summary=make(tools,'summary','','•••');
    summary.title='Térképek, emberek és nagyítás';summary.setAttribute('aria-label',summary.title);
    const menu=make(tools,'div','walk-menu');
    if(world&&o.plan)make(menu,'button','walk-plan','Helyi térkép').onclick=()=>{close();o.plan();};
    if(stack.length>1)make(menu,'button','',world?'Világtérkép':'Térkép').onclick=returnToMap;
    if(arrival?.exact&&arrival.go)make(menu,'button','','Vissza a játékhoz').onclick=()=>{close();arrival.go();};
    const zoom=make(menu,'div','map-photo-zoom');
    next.addEventListener('click',e=>{if(!summary.contains(e.target))tools.open=false;});
    next.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&tools.open){e.stopImmediatePropagation();tools.open=false;summary.focus();}
    },true);
    for(const [name,label,symbol] of [['closer','Közelebb','+'],['wider','Távolabb','−']]){
      const b=make(zoom,'button','',symbol);b.dataset[name]='';b.setAttribute('aria-label',label);
    }
    const foot=make(next,'div','walk-foot'),people=make(foot,'div','walk-people'),bar=make(foot,'div','walk-bar');

    const delay=approach&&motion()?new Promise(r=>setTimeout(r,420)):null;
    let info={},failed=false;
    try{if(list||overview)changed=await o.refresh()||changed;}catch{/* The last roster is still usable offline. */}
    try{if(roomView)info=await o.readPlace(room.id);else if(!list&&!stop)info=overview||street?await o.readStreet():await o.readPlace(id);}catch{failed=true;}
    if(token!==serial)return;
    // Prepare only the visible street cast while the backdrop decodes.
    if(street||overview)for(const {person} of (info.people||[]).slice(0,4)){
      const sprite=standingSprite(person);
      if(sprite&&!sprite.torso_only)void prepare(sprite);
    }
    const plate=streetPhoto(o.town.id,o.night);
    const borrowed=!o.lookup(id)?.image_id&&info.image_id&&info.children?.some(n=>o.lookup(n.id)?.image_id===info.image_id);
    const actual=street?info.url:info.image_busy||borrowed?'':o.backdrop(info);
    const urls=roomView?[o.backdrop(info),o.largePhoto(room)]:stop?[sitePhoto]:lane?['/corner-lane.jpg']:native?[actual]:overview?['/corner-aerial.jpg']:street?(junction&&!o.night?[plate,actual]:[actual,plate]):
      pub?['/corner-pub.jpg']:yard?['/corner-garage.jpg']:[actual];
    let loaded=false,illustration=false;
    for(const url of new Set(urls.filter(Boolean))){
      img.src=url;
      try{await img.decode();loaded=true;illustration=street&&!lane&&url===plate;break;}catch{}
      if(token!==serial)return;
    }
    if(token!==serial)return;
    // Keep the previous view as context for a missing room. Never pin
    // doors or place people on somebody else's photograph.
    if(!loaded&&!list){
      const previous=layer.querySelector('.map-photo-plane>img');
      const context=previous?.src||plate||streetPhoto(o.town.id,false);
      if(context){
        img.src=context;img.alt='';
        try{
          await img.decode();loaded=true;next.classList.add('walk-context');
          make(bar,'small','','Ehhez a helyhez nincs saját kép.');
        }catch{}
      }
    }
    const exactPhoto=loaded&&!next.classList.contains('walk-context');
    if((illustration||stop&&!info.night_image&&(!aerial||!plan.nightImage))&&o.night)next.classList.add('walk-night');
    await delay;
    if(token!==serial||!box.isConnected)return;
    const previousRelease=release;release=null;
    if(layer.classList.contains('roam-scene')&&loaded&&motion())setTimeout(()=>previousRelease?.(),360);
    else previousRelease?.();
    const old=layer;layer=next;outgoing?.remove();outgoing=null;
    // Keep the previous photograph underneath until the new one is opaque.
    // Otherwise a quick change of doors exposes the world map between rooms.
    if(loaded&&motion()&&old?.classList.contains('has-photo')){
      old.inert=true;old.classList.add('walk-outgoing');outgoing=old;
      setTimeout(()=>{old.remove();if(outgoing===old)outgoing=null;},360);
    }else old?.remove();
    box.append(next);
    if(loaded){
      next.classList.add('has-photo');
      if(!frames.has(frameKey)){
        const [x,y]=aerial?plan.points.get(id):[];
        frames.set(frameKey,aerial?{x:x/1200,y:y/plan.height,z:2.15}:{});
      }
      const flat=photoCamera(next,plane,img,back,1,frames.get(frameKey));
      const source=img.getAttribute('src');
      const keyForDepth=source?.startsWith('/corner-')||source?.startsWith('/vista-')?source:
        street?info.streetImage:stop&&!roomView?site?.image_id:info.image_id;
      const alternateNight=o.night&&(street?info.nativeNight:info.night_image)&&!source?.startsWith('/corner-')&&!source?.startsWith('/vista-');
      const depth=exactPhoto&&!aerial&&!alternateNight?attachPhotoCamera(next,plane,img,keyForDepth):()=>{};
      release=()=>{flat();depth();};
      if(motion()){
        if(stack.length===1&&!returning)next.classList.add('walk-arrive');
        else next.animate([{opacity:.2,scale:returning?'1.03':'.99'},{opacity:1,scale:'1'}],{duration:340,easing:'ease-out'});
      }
    }else{
      plane.remove();zoom.remove();
      next.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();back();}};
      if(!list)make(bar,'small','',street&&o.places.length?'Válassz helyet.':'A kép nem elérhető.');
    }
    if(failed)make(bar,'small','','A jelenlétet nem sikerült betölteni.');
    if(list)roster(next);
    else if(overview){
      
      const road=make(plane,'button','walk-door walk-road');
      make(road,'span','walk-name','Az utcán');road.dataset.look='street';road.title='Az utcán';road.setAttribute('aria-label',road.title);
      road.style.left='50%';road.style.top='60%';road.onclick=()=>go('street','50% 60%');
      const nearby=o.occupied.find(item=>[corner.pub,corner.yard].includes(item.id));
      if(nearby){
        const peek=make(next,'button','walk-nearby');
        peek.innerHTML=nearby.people.slice(0,2).map(p=>o.portrait(p,'map-photo-face')).join('');
        o.paint(peek);
        const text=make(peek,'span','');
        make(text,'small','',nearby.name);
        make(text,'strong','',nearby.people.map(p=>p.name).join(', '));
        peek.onclick=()=>go(nearby.id);
      }
    }
    // 2026-12-07: Walk along the road, through the gate and back along the same route.
    const road=(name,x,y,fn,forward=false)=>{
      const b=make(plane,'button','walk-door walk-step');
      make(b,'span','walk-name',name);b.setAttribute('aria-label',name);
      b.style.left=x+'%';b.style.top=y+'%';b.dataset.look=name;
      if(forward)b.dataset.forward='';
      b.onclick=fn;return b;
    };
    if(exactPhoto&&villageLane(o)){
      if(street&&illustration)road('Családi ház felé',46,54,()=>go('lane','46% 52%'),true);
      if(lane){
        road('Be a kapun',63,64,()=>go(corner.house,'63% 55%'),true);
        road('Tovább a faluba',14,56,()=>go('native','14% 51%'));
      }
      if(id===corner.house&&o.arrival(o.town.id).exact)next.dataset.threshold=corner.house;
      if(lane||id===corner.house){
        const undo=make(next,'button','walk-retrace',lane?'↓ Utcasarok':'↓ Vissza az utcára');
        undo.onclick=()=>stack.length>1&&stack.at(-2).key===(lane?'street':'lane')?back():go(lane?'street':'lane');
      }
    }
    if(exactPhoto&&junction&&(overview||street&&illustration)){
      const doors=overview?[['pub','Kocsma',38,38],['yard','Szerelőműhely',83,53]]:
        [['pub','Kocsma',21,43],['yard','Szerelőműhely',86,44]];
      for(const [dest,name,x,y] of doors){
        const origin=x+'% '+y+'%',open=()=>go(dest,origin);
        const target=make(plane,'button','walk-door');make(target,'span','walk-name',name);target.dataset.look=dest;target.title=name;target.setAttribute('aria-label',name);
        target.style.left=x+'%';target.style.top=y+'%';target.onclick=open;

      }
    }
    if(junction&&street)make(menu,'button','','Utcasarok').onclick=()=>go('square');
    if(street&&illustration&&actual)make(menu,'button','','Másik nézet').onclick=()=>go('native');
    if(pub||yard){
      const door=make(plane,'button','walk-door');
      door.title=pub?'Kocsma belülről':'Udvar';door.setAttribute('aria-label',door.title);
      make(door,'span','walk-name',door.title);door.dataset.look=id;
      door.style.left=pub?'67%':'54%';door.style.top=pub?'42%':'49%';
      door.onclick=()=>go(id,door.style.left+' '+door.style.top);
    }
    if(!list&&!overview&&!pub&&!yard&&!stop){
      const choices=street?o.places.map(node=>({node,name:o.label(node)})):photoExits(info,o.lookup);
      // Only the catalogue image may carry its own surveyed door positions.
      // A town vista links to places by labelled photos, without guessing gates.
      if(street&&!lane&&!illustration&&o.town.image_id===info.image_id){
        for(const exit of photoExits(info,o.lookup)){
          const choice=choices.find(c=>c.node.id===exit.node.id);
          if(choice)choice.mark=exit.mark;else choices.push(exit);
        }
      }
      const garage=o.lookup(corner.yard)?.parent_id;
      const visible=choices.filter(c=>!(junction&&street&&illustration&&[corner.pub,corner.yard,garage].includes(c.node.id)));
      destinations(next,menu,plane,visible,street,exactPhoto,arrival.exact);
      if(street&&exactPhoto&&!lane){
        const paths=streetApproaches(o.town.id,illustration,info.streetImage);
        for(const [target,x,y] of paths){
          const choice=visible.find(c=>c.node.id===target);
          const tile=Array.from(next.querySelectorAll('[data-destination]')).find(b=>b.dataset.destination===target);
          if(!choice||!tile)continue;
          tile.dataset.origin=x+'% '+y+'%';
          const sign=road(choice.name+' felé',x,y,tile.onclick,paths.length===1);sign.dataset.path=target;
          sign.preview=tile.preview;sign.title=tile.getAttribute('aria-label');
          if(o.neighborhood&&tile.dataset.trip)sign.dataset.intent='travel';
        }
      }
      if(native&&junction&&stack.at(-2)?.key==='lane'){
        make(next,'button','walk-retrace','↓ Családi ház felé').onclick=back;
      }
    }
    if(plan){
      const center=anchor(key,plan),point=plan.points.get(center);
      if(stop){
        const enter=()=>{
          if(tavern)return go(corner.pub,'67% 42%');
          if(garage)return go(corner.yard,'54% 49%');
          if(o.isMap(site)){
            const area=o.forTown(id);return go(first(area),null,area);
          }
          const target=site.origin_id||id;
          return go(target,front?front[0]+'% '+front[1]+'%':null);
        };
        const name=o.label(site);
        const [x,y]=aerial?[point[0]/12,point[1]*100/plan.height]:front||[50,50];
        if(roomView){
          destinations(next,menu,plane,photoExits(info,o.lookup),false,exactPhoto,arrival.exact);
        }else{
        const entry=road(name,x,y,enter,true);
        entry.classList.add('walk-entrance');
        entry.title='Megnézem · '+name;
        if(!loaded){next.append(entry);entry.style.left='50%';entry.style.top='50%';}
        }
        if(!roomView||!photoExits(info,o.lookup).some(e=>e.node.id===o.town.id))make(next,'button','walk-retrace','↓ '+o.label(o.town)).onclick=()=>stack.at(-2)?.key==='street'?back():go('street');
      }
      const shown=new Set(Array.from(next.querySelectorAll('[data-path]'),b=>b.dataset.path));
      for(const door of next.querySelectorAll('.walk-mark[data-look]'))shown.add(door.dataset.look);
      if(junction&&street&&illustration){
        shown.add(corner.pub);shown.add(o.lookup(corner.yard)?.parent_id);
        if(villageLane(o))shown.add(corner.house);
      }
      const neighbours=[...plan.near.get(center)||[]];
      if(!stop&&!lane&&center)neighbours.unshift(center);
      for(const target of neighbours){
        if(shown.has(target)||target===id)continue;
        const n=o.lookup(target),arrow=target===center?'↑':bearing(point,plan.points.get(target));
        const link=edgeLink(next,o.label(n),arrow,()=>along(target),o.thumb(n),target);
        if(roomView&&!o.neighborhood){
          const hint=make(link.querySelector('span'),'small','','Az utcán');
          link.querySelector('span').prepend(hint);
        }
      }
      if(street&&!lane&&!native){
        if(plan.parent&&!shown.has(plan.parent.id)&&o.forTown(plan.parent.id)?.town){
          const parent=plan.parent;
          edgeLink(next,o.label(parent),'↓',()=>go('street',null,o.forTown(parent.id)),o.thumb(parent),parent.id);
        }
        if(plan.outside.length){
          const routes=make(next,'details','walk-outside');
          make(routes,'summary','',o.neighborhood?'Kivezető utak · Előnézet':'Kivezető utak');
          for(const link of plan.outside){
            const n=o.lookup(link.id);
            make(routes,'button','',bearing(link.from,link.to)+' '+o.label(n)).onclick=()=>go('street',null,o.forTown(n.id));
          }
        }
      }
    }else if(!list&&!overview&&!stack.at(-2)?.key.startsWith('walk:')){
      const target=streetSite(o,id);
      if(target&&id!==corner.house&&(id===target||stack.at(-2)?.key==='@'+target)&&!next.querySelector('.walk-retrace')){
        make(next,'button','walk-retrace','↓ Vissza az utcára').onclick=()=>{
          const previous=stack.at(-2);
          if(previous?.key==='@'+target||previous?.key==='street')return back();
          return go(stopKey(target));
        };
      }
    }
    if(o.neighborhood){
      // Edge bearings and camera stops can point at exactly the same venue
      // as a physical door. Mark the action, independently of its position.
      for(const b of next.querySelectorAll('.walk-edge,.walk-door')){
        const intent=b.dataset.intent||'preview';
        const name=b.querySelector('.walk-name,span')?.textContent;
        const label=intent==='travel'?'Indulás':intent==='resume'?'Vissza a játékhoz':'Előnézet';
        b.dataset.intent=intent;
        b.title=label+' · '+name;b.setAttribute('aria-label',b.title);
      }
    }
    if(!list&&o.occupied.length&&!stack.some(frame=>frame.key==='list'))make(menu,'button','','Ki hol van?').onclick=()=>go('list');
    // Occupants stay in their room. The directory is available in the menu.
    if(street&&o.note)make(foot,'small','walk-note',o.note);
    if(returning&&next.querySelector('.walk-places'))next.querySelector('.walk-places').scrollLeft=stack.at(-1).scroll||0;
    function placePeople(cast){
      for(const el of next.querySelectorAll('.walk-face,.walk-figure,.walk-activity'))el.remove();
      // Fit the original floor marks once at the widest camera setting.
      // Store the result on the photograph, so panning never drags a person
      // along with the camera or pins him to the screen edge.
      if(exactPhoto){
        // An off-camera portrait goes below the heading, clear of the feet
        // and the destination strip. Keep it outside the footer's transform.
        if(people.parentElement!==next)next.append(people);
        if(!plane.disposeActors){
          const cameraRelease=release;
          release=()=>{plane.disposeActors?.();cameraRelease?.();};
        }else plane.disposeActors();
        const figures=new Map();
        let visibility;
        function fit(){
          const w=next.clientWidth,h=next.clientHeight;
          if(!w||!h)return;
          const bottom=w<=650?86:108,top=cast.length>4&&h>400?136:68;
          const frame=photoFrame(w,h,img.naturalWidth,img.naturalHeight,1,0,0);
          const dx=(w-frame.width)/2,dy=(h-frame.height)/2;
          const ordered=[...figures.values()].sort((a,b)=>a.x-b.x||a.button.title.localeCompare(b.button.title));
          const floor=h-bottom;
          for(const f of ordered){
            const tag=f.actor.querySelector('.walk-name');
            const rawFoot=dy+frame.height*f.y/100;
            f.foot=Math.min(floor,Math.max(top+tag.offsetHeight+52,rawFoot));
            const depth=rawFoot>floor?clamp((floor-h*.35)/Math.max(1,rawFoot-h*.35),.55,1):1;
            f.height=Math.max(1,Math.min(frame.height*f.h/100*depth,f.foot-top-tag.offsetHeight-8));
            f.cx=dx+frame.width*f.x/100;
            f.label=tag.offsetWidth;
          }
          // Keep large calibrated crowds on their authored ground. On narrow
          // screens an off-camera person remains reachable by portrait.
          const group=ordered.length<=4?ordered:ordered.filter(f=>f.cx>=0&&f.cx<=w);
          const width=f=>Math.max(f.label,f.height*f.ratio)+16;
          const total=group.reduce((n,f)=>n+width(f),0);
          if(total>w){
            const scale=Math.max(.48,(w-group.length*16)/Math.max(1,total-group.length*16));
            for(const f of group)f.height*=scale;
          }
          // Project overlapping neighbours apart in both directions. Free
          // marks keep their exact x coordinate, including asymmetric scenes.
          let right=w;
          for(let i=group.length-1;i>=0;i--){
            const f=group[i];f.cx=Math.min(f.cx,right-width(f)/2);right=f.cx-width(f)/2;
          }
          let left=0;
          for(const f of group){
            f.cx=Math.max(f.cx,left+width(f)/2);left=f.cx+width(f)/2;
          }
          // 2026-12-07: Keep faces and bodies clear of photographed doorways.
          const doors=Array.from(plane.querySelectorAll('.walk-door'),el=>({
            x:dx+frame.width*parseFloat(el.style.left)/100,
            y:dy+frame.height*parseFloat(el.style.top)/100,
            half:Math.max(24,(el.querySelector('.walk-name')?.offsetWidth||0)/2)
          }));
          group.forEach((f,i)=>{
            const half=width(f)/2,prev=group[i-1],after=group[i+1];
            const lo=half+(prev?prev.cx+width(prev)/2:0);
            const hi=(after?after.cx-width(after)/2:w)-half;
            const gaps=doors.filter(d=>d.y+24>f.foot-f.height-36&&d.y-48<f.foot)
              .map(d=>[d.x-d.half-half,d.x+d.half+half]);
            const free=[f.cx,...gaps.flat()].filter(x=>x>=lo&&x<=hi&&!gaps.some(([a,b])=>x>a&&x<b));
            if(free.length)f.cx=free.sort((a,b)=>Math.abs(a-f.cx)-Math.abs(b-f.cx))[0];
          });
          for(const f of ordered){
            f.actor.style.left=(f.cx-dx)/frame.width*100+'%';
            f.actor.style.top=(f.foot-dy)/frame.height*100+'%';
            f.actor.style.height=f.height/frame.height*100+'%';
            f.actor.style.zIndex=String(Math.round(f.foot));
          }
        }
        function observe(){
          fit();visibility?.disconnect();
          const bottom=next.clientWidth<=650?78:96;
          visibility=new IntersectionObserver(entries=>{
            for(const entry of entries){
              const b=figures.get(entry.target)?.button;if(!b)continue;
              const visible=entry.intersectionRatio>=.99;
              if(visible&&document.activeElement===b)entry.target.focus({preventScroll:true});
              b.hidden=visible;
              entry.target.tabIndex=visible?0:-1;
            }
          },{root:next,rootMargin:'-64px 0px -'+bottom+'px',threshold:[0,.99,1]});
          for(const actor of figures.keys())visibility.observe(actor);
        }
        const resize=new ResizeObserver(observe);resize.observe(next);
        plane.mountActor=f=>{figures.set(f.actor,f);fit();visibility?.observe(f.actor);};
        plane.disposeActors=()=>{resize.disconnect();visibility?.disconnect();figures.clear();};
      }
      // Put both members of a street conversation beside each other.
      const ordered=[],seen=new Set();
      for(const item of cast){
        if(seen.has(item.person.id))continue;
        ordered.push(item);seen.add(item.person.id);
        const partner=cast.find(x=>x.person.id===item.person.street_walk?.partner_id);
        if(partner&&!seen.has(partner.person.id)){ordered.push(partner);seen.add(partner.person.id);}
      }
      const stage=(!stop||roomView)&&!overview&&!street&&!list&&!pub&&!yard?o.stage(info):null;
      ordered.forEach(({person:p,near},i)=>{
        const b=person(people,p,near);
        if(overview){b.title='Az utcán · '+p.name;b.setAttribute('aria-label',b.title);b.onclick=()=>go('street','50% 59%');}
        if(street){
          const caption=b.lastChild;
          if(near&&!o.neighborhood){
            caption.textContent='Megszólítom · '+p.name;
          }
          const partner=cast.find(x=>x.person.id===p.street_walk?.partner_id)?.person;
          const activity=partner?'Megállt beszélgetni · '+partner.name:p.activity;
          if(activity)make(caption,'small','walk-activity',activity);
          if(partner)b.setAttribute('aria-label',b.title+' — '+activity);
          b.classList.add('walk-greet');
        }
        // A pub occupant stays indoors. The exterior lists him at the entrance.
        if(!exactPhoto||pub||i>=4&&!stage?.marks?.has(p.id)&&!stage?.floor?.[i])return;
        if(overview||street){
          const {x,y,h}=streetMark(p,i,overview);
          const side=junction&&illustration?[32,62,13,82][i]:null;
          void stand(plane,b,p,side??(!overview&&ordered.length===1?50:x),y,h);
        }else{
          const x=yard?[32,68,21,79][i]:cast.length===1?50:[42,58,25,75][i];
          const floor=stage?.floor?.[i],mark=stage?.marks?.get(p.id);
          const sprite=yard?standingSprite(p):stage?.sprites.get(p.id);
          if(!sprite) return;
          if(mark)void stand(plane,b,p,mark.x,mark.y,mark.height*(sprite.pose_scale||1),sprite);
          else if(floor)void stand(plane,b,p,100*floor[0],100*floor[1],100*floor[2],sprite);
          else void stand(plane,b,p,x,78,50,sprite);
        }
      });
    }
    const signature=cast=>JSON.stringify(cast.map(({person:p,near})=>[p.id,near,p.activity,Math.floor((p.street_walk?.progress||0)*12)]));
    const cast=lane?[]:overview||street?info.people||[]:(info.people||[]).map(person=>({person,near:!!arrival?.exact&&!pub&&!yard}));
    placePeople(cast);
    if(!lane&&(overview||street)){
      let previous=signature(cast);
      const poll=async()=>{
        if(token!==serial||!next.isConnected)return;
        if(!document.hidden)try{
          const moved=await o.refresh();changed=moved||changed;
          if(token!==serial||!next.isConnected)return;

          if(moved&&overview){void show(key,true);return;}
          const fresh=(await o.readStreet()).people||[],value=signature(fresh);
          if(token!==serial||!next.isConnected)return;
          if(value!==previous){placePeople(fresh);previous=value;}
        }catch{/* Keep the last known view during a temporary outage. */}
        if(token===serial)timer=setTimeout(poll,60000);
      };
      timer=setTimeout(poll,60000);
    }
    next.addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey||next.querySelector('.walk-expanded,details[open]'))return;
      const target=e.key==='ArrowUp'?next.querySelector('[data-forward]'):e.key==='ArrowDown'?next.querySelector('.walk-retrace'):null;
      if(target){e.preventDefault();e.stopImmediatePropagation();(target.preview||target.onclick)();}
    },true);
    next.focus({preventScroll:true});
  }
  function launchAt(key,area=initial,camera=null){
    if(layer)return;
    o=area;restored=false;
    for(const child of box.children)if(!child.hasAttribute('inert')){child.setAttribute('inert','');child.dataset.walkInert='';}
    box.classList.add('map-looking');
    layer=make(box,'section','map-photo-layer walk-scene walk-loading');
    make(layer,'button','','← Térkép').onclick=returnToMap;
    watch=new MutationObserver(()=>{if(!box.isConnected)close();});watch.observe(document.body,{subtree:true,childList:true});
    layer.tabIndex=-1;layer.onkeydown=e=>{if(e.key==='Escape')returnToMap();};layer.focus({preventScroll:true});
    if(camera){stack.push({key,area,camera});return show(key);}
    return go(key);
  }
  launch.onclick=()=>launchAt(cornerAvailable(initial)?'square':first(initial));
  box.openStreet=from=>{
    if(!layer){
      if(pendingWalk?.town===initial.town.id&&initial.here&&villageLane(initial)){
        const camera=pendingWalk.camera;pendingWalk=null;
        return launchAt('walk:corner',initial,camera);
      }
      if(from&&walkedFrom&&villageLane(initial)){
        const leaving=leavingLaneHome(from,initial.town.id,initial.lookup,initial.night);
        const exit=leaving&&walkedFrom===corner.house?'outside':from===walkedFrom&&from===corner.pub?'pub':from===walkedFrom&&from===corner.yard?'garage':null;
        walkedFrom=null;
        if(exit)return launchAt('walk:'+exit);
      }
      return launchAt(streetLanding(initial,from));
    }
    if(stack.at(-1)?.key!=='street')return go(first(initial),null,initial);
  };
  return {street:box.openStreet,roam:start=>launchAt('walk:'+start),approach:id=>launchAt(id===corner.house&&villageLane(initial)?id:stopKey(id)),pin:pin=>{
    const n=o.lookup(pin.dataset.townPin);
    if(!n)return;
    if(o.isMap(n)){const area=o.forTown(n.id);return launchAt(first(area),area);}
    return launchAt(n.image_id?n.id:n.origin_id||n.id);
  }};
}
