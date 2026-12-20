// 2026-12-07: A single metre-scale scene from the crossroads to the front door.
import * as T from './vendor/three/three.module.min.js';
import {buildHouse,houseDoor,houseSight} from './play-walk-house.js';
import {buildLane} from './play-walk-lane.js';
import {buildJunction,junctionSight,pubDoor,garageDoor} from './play-walk-junction.js';
import {surroundings,gardenLight} from './play-walk-sky.js';
import {distance,nearest,route,slide,gardenRoute,villageGround as ground,villageBends as bends} from './play-walk-path.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
const facing=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1]);
const housePoint=([x,z])=>[5-z,-18+x];
// Walkers cross the paving at the junction, in metres. Only mutual, present
// partners stop together. Their midpoint stays fixed until the pair disperses.
export function walkerLayout(list){
  const cast=new Map(list.map(p=>[p.id,p])),pairs=new Map(),occupied=[],placed=new Map();
  const lane=id=>[...id].reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,7)%4;
  // Allocate both halves first. Otherwise a single walker could separate a
  // couple, or two identical progress values could hide one another.
  const ordered=[...list].sort((a,b)=>a.id.localeCompare(b.id));
  for(const p of ordered){
    const other=cast.get(p.street_walk?.partner_id);
    if(!other||other.id===p.id||other.street_walk?.partner_id!==p.id||pairs.has(p.id))continue;
    const i=pairs.size/2,x=[-2.7,2.7,-6.8,6.8][i%4],z=20.9+Math.floor(i/4)*1.25;
    pairs.set(p.id,{at:[x-.65,z],partner:other.id,left:true});
    pairs.set(other.id,{at:[x+.65,z],partner:p.id,left:false});
    occupied.push(pairs.get(p.id).at,pairs.get(other.id).at);
  }
  function vacant(x,z){
    for(let i=0;i<8;i++){
      const row=[x,20+((z-20+i*1.25)%10)];
      if(occupied.every(pt=>distance(row,pt)>=1))return row;
    }
    // A dense cluster can use an adjacent position on the same paving.
    for(let y=20;y<=31;y++)for(let dx=1;dx<=18;dx++)for(const px of [x+dx,x-dx])
      if(Math.abs(px)<=9&&occupied.every(pt=>distance([px,y],pt)>=1))return [px,y];
    return [x,z];
  }
  for(const p of ordered){
    const walk=p.street_walk;
    const direction=walk?.direction===-1?-1:1;
    const progress=Number.isFinite(walk?.progress)?clamp(walk.progress,0,1):null;
    const height=Number.isFinite(p.height_cm)&&p.height_cm>0?p.height_cm/100:1.78;
    if(pairs.has(p.id)){placed.set(p.id,{...pairs.get(p.id),height});continue;}
    const i=lane(p.id);
    const at=progress===null?vacant([-4.7,4.7,-7.2,7.2][i],20+i*.65):vacant(direction*(progress*16-8),20.5+i*.8);
    occupied.push(at);
    placed.set(p.id,{at,height,...(progress===null?{}:{direction})});
  }
  return list.map(p=>placed.get(p.id));
}
async function image(src){const img=new Image();img.src=src;await img.decode();return img;}
function add(parent,tag,cls,text){
  const el=document.createElement(tag);el.className=cls;if(text)el.textContent=text;
  if(tag==='button')el.type='button';
  parent.append(el);return el;
}
function free(root){
  const resources=new Set();
  root.traverse(o=>{
    if(o.geometry)resources.add(o.geometry);
    for(const m of [o.material].flat().filter(Boolean)){
      resources.add(m);
      for(const value of Object.values(m))if(value?.isTexture)resources.add(value);
    }
  });
  for(const item of resources)item.dispose();
}
export async function mountWalk(host,opts){
  const [street,lane,house,cross,room]=await Promise.all([
    image('/corner-street.jpg'),image('/corner-lane.jpg'),image(opts.house),
    opts.cross?image(opts.cross).catch(()=>null):null,opts.room?image(opts.room).catch(()=>null):null
  ]);
  if(!host.isConnected)return;
  const canvas=add(host,'canvas','roam-view');canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Séta. WASD vagy nyilak, húzás a körülnézéshez, kattintás az útra, E a bejárathoz, Escape a visszatéréshez.');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.045,240);
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events=new AbortController(),on=(el,key,fn,extra)=>el.addEventListener(key,fn,{...extra,signal:events.signal});
  let dead=false,raf=0,resize,poll,loading=false;
  function dispose(){
    if(dead)return;dead=true;events.abort();cancelAnimationFrame(raf);clearInterval(poll);resize?.disconnect();
    free(scene);renderer.dispose();renderer.forceContextLoss();
  }
  try{
    scene.background=new T.Color(0xb6d7ef);scene.fog=new T.FogExp2(0xe4e4ce,.007);
    scene.add(new T.HemisphereLight(0xfffaff,0xa09580,1.8));
    const sun=new T.DirectionalLight(0xfff2db,1.5);sun.position.set(-6,9,4);scene.add(sun);
    const road=buildLane(T,lane);
    scene.add(surroundings(T,street,cross),buildJunction(T,street,lane),road);
    const home=buildHouse(T,house,room);home.rotation.y=-Math.PI/2;home.position.set(5,0,-18);scene.add(home);gardenLight(T,[road,home]);
    const start=[junctionSight[0],junctionSight[2]],gate=housePoint([houseSight[0],houseSight[2]]);
    const door=housePoint([houseDoor[0]+.23,houseDoor[1]-.16]);
    const stops={
      corner:{pos:start,yaw:.07,pitch:-.087},
      outside:{pos:[11.95,-19.36],yaw:-1.39,pitch:-.08},
      gate:{pos:gate,yaw:Math.PI/2,pitch:-.052},
      home:{pos:[11.96,-19.36],yaw:1.64,pitch:-.12},
      pub:{pos:[pubDoor[0],pubDoor[1]+1.5],yaw:0,pitch:-.08},
      garage:{pos:[garageDoor[0],garageDoor[1]+1.65],yaw:0,pitch:-.08}
    };
    const memory=opts.memory,initial=memory.pos?memory:stops[opts.start]||stops.corner;
    let pos=[...initial.pos],yaw=initial.yaw,pitch=initial.pitch,aim=yaw,tilt=pitch;
    let path=[],finish=null,drag=null,last=0,pace=0,stride=0,rolling=0,velocity=[0,0],fov=initial.fov||82;
    const keys=new Set(),pins=[],people=new Map(),ray=new T.Raycaster(),v=new T.Vector3();
    const nav=add(host,'div','walk-nav'),back=add(nav,'button','walk-back','←');
    back.title='Vissza';back.setAttribute('aria-label',back.title);back.onclick=opts.back;
    const heading=add(nav,'div','walk-heading');add(heading,'small','',opts.here?'Káloz · Séta':'Káloz · Előnézet');
    const name=add(heading,'strong','');
    if(opts.travel)add(nav,'button','walk-enter','Utazás Kálozra').onclick=opts.travel;
    const exits=add(nav,'button','walk-enter','További utcák');
    exits.onclick=opts.photos;
    const help=add(host,'details','walk-tools roam-help');add(help,'summary','','?').title='A séta irányítása';
    const menu=add(help,'div','walk-menu');
    add(menu,'p','','Kattints az útra, vagy lépj a görgővel. Húzással körülnézhetsz. A WASD és a nyilak is mozgatnak. A Shift gyorsít, az E a közeli ajtót nyitja.');
    add(menu,'p','','Ezen a szakaszon a kocsma, a szerelőműhely és a családi ház között sétálhatsz. A többi helyet a térképen éred el.');

    add(menu,'button','','Vissza a térképre').onclick=opts.map;
    const guide=add(host,'button','roam-guide'),hint=add(host,'div','roam-hint','Kattints az útra a sétához · Húzd az egeret a körülnézéshez');
    if(memory.pos||opts.start==='outside')hint.hidden=true;
    const quiet=()=>{hint.hidden=true;help.open=false;};
    function schedule(){if(!dead&&!raf)raf=requestAnimationFrame(frame);}
    function stop(){path=[];finish=null;rolling=0;velocity=[0,0];pace=0;}
    function walk(target,face){
      quiet();stop();
      path=face===stops.home?gardenRoute(pos,target,true):
        pos[0]>4.7&&pos[1]<0&&target===gate?gardenRoute(pos,target,false):route(ground,bends,pos,target);
      finish=face;
      if(!path.length)return;
      if(still){pos=target;path=[];if(face){yaw=aim=face.yaw;pitch=tilt=face.pitch;}finish=null;}
      canvas.focus({preventScroll:true});schedule();
    }
    const visit=key=>walk(stops[key].pos,stops[key]);
    function marker(key,label,at,height,action){
      const el=add(host,'button','roam-pin',label);el.dataset.place=key;el.onclick=action;
      const pin={el,at,height,key,label};pins.push(pin);return pin;
    }
    for(const [key,label,at] of [['pub','Kocsma',[pubDoor[0],pubDoor[1]-1]],['garage','Szerelőműhely',[garageDoor[0],garageDoor[1]-1.2]],['home','Családi ház',door]]){
      marker(key,label,at,key==='home'?1.85:1.6,()=>distance(pos,stops[key].pos)<1.45?opts.enter(key):visit(key));
    }
    const visitors=add(menu,'div','walk-visitors');
    let pairs=[];
    function removePin(pin){pin.el.remove();pins.splice(pins.indexOf(pin),1);}
    let generation=0;
    async function updatePeople(){
      if(dead||loading||document.hidden)return;
      loading=true;const revision=++generation;
      try{
        const list=await opts.people();
        if(dead||revision!==generation)return;
        const live=new Set(list.map(p=>p.id));
        for(const [id,p] of people)if(!live.has(id)){
          scene.remove(p.group);free(p.group);removePin(p.pin);people.delete(id);
        }
        const layout=walkerLayout(list);
        for(const pin of pairs)removePin(pin);
        pairs=[];visitors.replaceChildren();
        for(const [index,person] of list.entries()){
          const {at,height:h,partner,left}=layout[index];
          const other=partner&&list.find(q=>q.id===partner);
          const title=other?person.name+' · Beszélget vele: '+other.name:person.name;
          add(visitors,'button','',title).onclick=person.open;
          if(left&&other&&person.join&&other.join){
            const join=()=>person.join(other.id);
            const pin=marker('pair','Csatlakozom',[at[0]+.65,at[1]],Math.max(h,layout[list.indexOf(other)].height)+.88,join);
            pin.el.classList.add('roam-person');pin.el.title=person.name+' és '+other.name;pairs.push(pin);
            add(visitors,'button','','Csatlakozom · '+pin.el.title).onclick=join;
          }
          const existing=people.get(person.id);
          if(existing){
            existing.pin.el.onclick=person.open;existing.pin.el.title=title;
            existing.pin.height=h+(left ? .5 : .14);existing.goal=at;
            continue;
          }
          // A missing figure still has a named, actionable street marker.
          const begin=[...at];
          if(!still&&layout[index].direction)begin[0]=clamp(at[0]-layout[index].direction*1.6,-8,8);
          const pin=marker('person',person.name,begin,h+(left ? .5 : .14),person.open);
          pin.el.classList.add('roam-person');pin.el.title=title;
          const group=new T.Group();
          const actor={group,pin,body:null,goal:at};people.set(person.id,actor);
          group.position.set(begin[0],.015,begin[1]);scene.add(group);schedule();
          const src=await person.src().catch(()=>null);if(!src||dead)continue;
          const img=await image(src).catch(()=>null);if(dead)return;
          if(!img)continue;
          const map=new T.Texture(img);map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
          const body=new T.Mesh(new T.PlaneGeometry(h*img.width/img.height,h),new T.MeshBasicMaterial({map,alphaTest:.36,side:T.DoubleSide}));
          body.position.y=h/2;group.add(body);
          const shade=new T.Mesh(new T.CircleGeometry(.35,32),new T.MeshBasicMaterial({color:0x1b130a,transparent:true,opacity:.28,depthWrite:false}));
          shade.rotation.x=-Math.PI/2;shade.scale.y=.46;shade.position.y=.028;group.add(shade);
          actor.body=body;schedule();
        }
      }catch{/* Keep the last known street cast if a portrait is unavailable. */}
      finally{loading=false;schedule();}
    }
    function project(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      const inside=pos[0]>4.7&&pos[1]<0,nearGate=distance(pos,gate)<8;
      const title=inside?'Családi ház · Udvar':nearGate?'Családi ház előtt':pos[1]>14?'Utcasarok':'Utca';
      if(name.textContent!==title)name.textContent=title;
      const destination=inside?'gate':nearGate?'corner':pos[1]<0&&Math.cos(yaw)<-.4?'corner':'gate';
      const label=path.length?'Megállok':destination==='corner'?'Vissza az utcasarokra':inside?'Ki a kapun':'Séta a családi házhoz';
      if(guide.textContent!==label)guide.textContent=label;
      guide.onclick=()=>{
        if(path.length){stop();schedule();return;}
        if(inside)walk(gate,{yaw:Math.PI,pitch:-.06});
        else visit(destination);
        if(path.length)guide.textContent='Megállok';
      };
      for(const p of pins){
        const d=distance(pos,p.at);
        const visible=p.key==='home'?(nearGate||inside):pos[1]>11&&d<21;
        v.set(p.at[0],p.height,p.at[1]).project(camera);
        p.el.hidden=!visible||Math.abs(v.z)>1||Math.abs(v.x)>.92||Math.abs(v.y)>.88||d<.44;
        if(p.el.hidden)continue;
        const close=stops[p.key]&&distance(pos,stops[p.key].pos)<1.45;
        const caption=close?(opts.here?'Belépés · ':'Megnézem · ')+(p.key==='home'?'Nappali':p.label):
          p.key==='home'?(inside?'Bejárati ajtó':'Be a kapun'):p.label;
        if(p.el.textContent!==caption)p.el.textContent=caption;
        p.el.style.left=(1+v.x)*w/2+'px';p.el.style.top=(1-v.y)*h/2+'px';
      }
    }
    function frame(now){
      raf=0;if(dead||!host.isConnected||document.hidden)return;
      const dt=Math.min(.06,Math.max(.001,(now-last)/1000));last=now;
      const k=still?1:1-Math.exp(-dt*9),before=pos;
      const held=(...codes)=>Number(codes.some(c=>keys.has(c)));
      const forward=held('KeyW','ArrowUp')-held('KeyS','ArrowDown'),side=held('KeyD')-held('KeyA');
      aim+=(held('ArrowRight')-held('ArrowLeft'))*dt*1.8;
      if(path.length){
        const next=path[0],d=distance(pos,next),angle=facing(pos,next);
        if(d>.03){
          aim=yaw+turn(angle-yaw);tilt=-.065;
          if(path.length===1&&finish){
            const t=clamp(1-d/3,0,1);aim+=turn(finish.yaw-aim)*t;tilt+=(finish.pitch-tilt)*t;
          }
        }
        const cruise=pos[0]>3&&pos[1]<0?2.2:4.8;
        const speed=Math.min(cruise,path.length===1?Math.max(.6,d*2.6):cruise)*clamp(1-Math.abs(turn(aim-yaw))/2,.08,1);
        pace+=(speed-pace)*k;
        if(d<=pace*dt+.002){pos=path.shift();if(!path.length&&finish){aim=finish.yaw;tilt=finish.pitch;finish=null;}}
        else pos=[pos[0]+Math.sin(angle)*pace*dt,pos[1]-Math.cos(angle)*pace*dt];
      }else{
        const speed=(held('ShiftLeft','ShiftRight')?5.1:2.45)/Math.max(1,Math.hypot(forward,side));
        const roll=rolling*(still?1:1-Math.exp(-dt*10));rolling-=roll;
        const dx=side*Math.cos(yaw)+forward*Math.sin(yaw),dz=side*Math.sin(yaw)-forward*Math.cos(yaw);
        velocity[0]+=(dx*speed-velocity[0])*k;velocity[1]+=(dz*speed-velocity[1])*k;
        pos=slide(ground,pos,[velocity[0]*dt+roll*Math.sin(yaw),velocity[1]*dt-roll*Math.cos(yaw)]);
      }
      const step=distance(pos,before);stride+=step;
      const look=still?1:1-Math.exp(-dt*(drag?16:4.6));
      yaw+=turn(aim-yaw)*look;pitch+=(tilt-pitch)*look;
      const bob=still?0:Math.sin(stride*5.1)*Math.min(.012,step*.14);
      const rise=pos[1]<-18.6 ? .285*clamp((pos[0]-11.55)/.66,0,1):0;
      camera.position.set(pos[0],1.66+rise+bob,pos[1]);camera.rotation.set(pitch,-yaw,0,'YXZ');
      for(const p of people.values()){
        const at=p.pin.at,d=distance(at,p.goal);
        if(d>0){
          const step=still||d<.005?1:Math.min(1,dt*1.25/d);
          at[0]+=(p.goal[0]-at[0])*step;at[1]+=(p.goal[1]-at[1])*step;
          p.group.position.set(at[0],.015,at[1]);
          if(step<1)schedule();
        }
        p.group.rotation.y=Math.atan2(pos[0]-p.group.position.x,pos[1]-p.group.position.z);
      }
      renderer.render(scene,camera);project();Object.assign(memory,{pos:[...pos],yaw,pitch,fov});
      if(path.length||keys.size||Math.hypot(...velocity)>.004||Math.abs(rolling)>.001||Math.abs(turn(aim-yaw))+Math.abs(tilt-pitch)>.0003)schedule();
      else if(step>.0001)schedule();
    }
    function size(){
      const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
      renderer.setPixelRatio(Math.min(1.45,devicePixelRatio,2100/w));renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.fov=clamp(2*Math.atan(Math.tan(fov*Math.PI/360)/camera.aspect)*180/Math.PI,44,83);
      camera.updateProjectionMatrix();schedule();
    }
    resize=new ResizeObserver(size);resize.observe(host);size();
    on(canvas,'webglcontextlost',opts.failed);
    on(host,'focusout',e=>{if(!host.contains(e.relatedTarget))keys.clear();});
    on(canvas,'pointerdown',e=>{
      quiet();stop();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId,moved:false};aim=yaw;tilt=pitch;schedule();
    });
    on(canvas,'pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const x=e.clientX-drag.x,y=e.clientY-drag.y;
      if(Math.hypot(x,y)>4)drag.moved=true;
      aim=drag.yaw-x*.004;tilt=clamp(drag.pitch+y*.003,-1.05,.85);schedule();
    });
    on(canvas,'lostpointercapture',()=>{drag=null;});
    on(canvas,'pointerup',e=>{
      if(!drag||drag.moved||drag.id!==e.pointerId)return;
      const r=canvas.getBoundingClientRect();
      ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
      const person=ray.intersectObjects([...people.values()].map(p=>p.body).filter(Boolean),false)[0];
      if(person&&person.distance<17){[...people.values()].find(p=>p.body===person.object)?.pin.el.click();return;}
      // A click on the visible doorway also works below its label.
      for(const pin of pins){
        if(pin.el.hidden||!stops[pin.key])continue;
        const [x,z]=pin.at;
        const normal=new T.Vector3(pin.key==='home'?1:0,0,pin.key==='home'?0:1);
        const wall=new T.Plane().setFromNormalAndCoplanarPoint(normal,v.set(x,0,z));
        const point=ray.ray.intersectPlane(wall,v);
        if(point&&point.y>.25&&point.y<2.4&&Math.hypot(point.x-x,point.z-z)<(pin.key==='garage'?1.8:.48)){
          pin.el.click();return;
        }
      }
      const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),v);
      if(!hit)return;
      const target=nearest(ground,[v.x,v.z]);if(distance(target,[v.x,v.z])<2.3)walk(target);
    });
    on(canvas,'wheel',e=>{
      e.preventDefault();quiet();path=[];finish=null;
      const delta=e.deltaY*(e.deltaMode?16:1);
      if(e.ctrlKey){fov=clamp(fov*Math.exp(delta*.0015),42,100);size();}
      else rolling=clamp(rolling-delta*.012,-5,5);
      schedule();
    },{passive:false});
    on(host,'keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(help.open)help.open=false;else opts.back();return;}
      if(!/^(Key[WASDE]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space)$/.test(e.code))return;
      if(e.target.closest('button,summary')&&e.code==='Space')return;
      e.preventDefault();e.stopPropagation();quiet();
      if(e.code==='KeyE'){pins.find(p=>!p.el.hidden&&stops[p.key]&&distance(pos,stops[p.key].pos)<1.45)?.el.click();return;}
      if(e.code==='Space'){stop();schedule();return;}
      path=[];finish=null;keys.add(e.code);schedule();
    });
    on(window,'keyup',e=>{keys.delete(e.code);schedule();});
    on(window,'blur',()=>{keys.clear();stop();drag=null;});
    on(document,'visibilitychange',()=>{keys.clear();schedule();});
    on(host,'click',e=>{if(!help.contains(e.target))help.open=false;});
    on(canvas,'contextmenu',e=>e.preventDefault());
    cancelAnimationFrame(raf);frame(performance.now());canvas.focus({preventScroll:true});
    void updatePeople();poll=setInterval(updatePeople,30000);
    return dispose;
  }catch(error){dispose();throw error;}
}
