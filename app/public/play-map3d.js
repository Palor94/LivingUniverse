// 2026-12-07: The camera owns only the view. Play owns travel and presence.
import {PLACES} from './play-map.js';

const preference='lu-world-3d';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function prefers3D(){try{return localStorage.getItem(preference)==='1';}catch{return false;}}
export function destinations({towns,region,label,peopleIn,here}){
  const result=towns.map(n=>[n,n.name.toLocaleLowerCase('hu')]).filter(([,key])=>Object.hasOwn(PLACES,key));
  if(region)result.push([region,'region']);
  return result.map(([n,key])=>({id:n.id,key,name:label(n),here:n.id===here,people:peopleIn(n.id)}));
}
export function webGL(canvas){
  try{return canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});}
  catch{return null;}
}
function element(parent,tag,cls,text){
  const el=document.createElement(tag);el.className=cls;
  if(text)el.textContent=text;
  if(tag==='button')el.type='button';
  parent.append(el);return el;
}
export function installWorld3D(box,options){
  const toggle=element(box,'button','world-switch','3D');
  const svg=box.querySelector('.lu-map');
  let wanted=prefers3D(),session=null,serial=0,loading=false,dead=false,returning=false;
  function stop(){
    serial++;loading=false;toggle.removeAttribute('aria-busy');session?.dispose();session=null;
    box.classList.remove('world-spatial');svg.inert=false;
    toggle.textContent='3D';toggle.setAttribute('aria-pressed','false');
    toggle.title='Térbeli térkép';
  }
  function fail(error){
    stop();wanted=false;
    if(dead)return;
    toggle.title='A 3D nézethez WebGL 2 szükséges. Újrapróbálás';
    console.warn('3D térkép',error);
    options.notice?.('A 3D nézet nem érhető el. A sík térkép használható.');
    options.flat?.();
  }
  async function sync(){
    if(dead)return;
    if(!box.isConnected){dead=true;watch.disconnect();stop();return;}
    if(!box.classList.contains('map-looking'))returning=false;
    else if(!returning){if(session||loading)stop();return;}
    if(!wanted||session||loading)return;
    const token=++serial;loading=true;toggle.setAttribute('aria-busy','true');toggle.textContent='3D …';
    try{
      const image=new Image();image.src='/atlas-valley.jpg';
      const [T,art,atlas]=await Promise.all([import('./vendor/three/three.module.min.js'),
        import('./play-map3d-art.js'),image.decode().then(()=>image,()=>null)]);
      if(token!==serial||!box.isConnected)return;
      const canvas=document.createElement('canvas'),context=webGL(canvas);
      if(!context)throw Error('WebGL 2');
      session=createView(box,canvas,context,T,art,atlas,options,fail);
      box.classList.add('world-spatial');svg.inert=true;
      svg.stopTerrain?.();
      toggle.removeAttribute('aria-busy');toggle.textContent='2D';toggle.title='Sík térkép';toggle.setAttribute('aria-pressed','true');
      loading=false;
    }catch(e){if(token===serial)fail(e);}
  }
  box.traceWorld=route=>session?.trace(route);
  box.prepareWorld=async()=>{
    if(!wanted||dead)return;
    returning=true;
    await sync();
    if(session)await Promise.race([session.ready,new Promise(resolve=>setTimeout(resolve,1800))]);
  };
  const watch=new MutationObserver(sync);
  watch.observe(document.body,{subtree:true,childList:true});
  watch.observe(box,{attributes:true,attributeFilter:['class']});
  toggle.dataset.mapControl='';toggle.onclick=()=>{
    wanted=!wanted;
    try{localStorage.setItem(preference,wanted?'1':'0');}catch{}
    if(!wanted){stop();options.flat?.();}else void sync();
  };
  stop();void sync();
}

// 2026-12-07: A feathered front follows the valleys across the previous light.
let lastSlot=null;
export function washField(w,h){
  const field=new Float32Array(w*h);
  const hash=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
  const mix=(a,b,k)=>a+(b-a)*k;
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b);
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=i/w,y=j/h;
    field[j*w+i]=.44*x+.23*(1-y)+.19*noise(5*x,4*y)+.09*noise(15*x,10*y)+.05*noise(60*x,38*y);
  }
  return field;
}
function wash(root,source,opening){
  const old=document.createElement('canvas'),mask=document.createElement('canvas');
  const layer=element(root,'canvas','world-wash');
  layer.setAttribute('aria-hidden','true');
  old.width=layer.width=Math.min(source.width,1280);
  old.height=layer.height=Math.round(old.width*source.height/source.width);
  const picture=old.getContext('2d'),out=layer.getContext('2d'),brush=mask.getContext('2d');
  if(opening)picture.filter='blur(9px) saturate(.28) brightness(1.24)';
  picture.drawImage(source,0,0,old.width,old.height);
  const w=mask.width=192,h=mask.height=112,field=washField(w,h),alpha=brush.createImageData(w,h);
  const start=performance.now();
  return now=>{
    const t=clamp((now-start)/(opening?1100:1850),0,1);
    if(t>=1){layer.remove();return null;}
    for(let i=0;i<field.length;i++){
      const k=clamp((field[i]-t*1.32+.32)/.32,0,1);
      alpha.data[4*i+3]=255*k*k*(3-2*k);
    }
    brush.putImageData(alpha,0,0);
    out.globalCompositeOperation='copy';out.drawImage(old,0,0);
    out.globalCompositeOperation='destination-in';out.drawImage(mask,0,0,layer.width,layer.height);
    return true;
  };
}

function createView(box,canvas,context,T,art,atlas,options,fail){
  const root=element(box,'div','world-space');root.dataset.mapControl='';
  const abort=new AbortController(),on=(el,name,fn,opts={})=>el.addEventListener(name,fn,{...opts,signal:abort.signal});
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  let renderer,land,resize,visibility,poll,visible=true,raf=0,dead=false,flight=null,busy=false,last=0;
  let painted;
  const ready=new Promise(resolve=>{painted=resolve;});
  let journey=null,detail=null;
  function dispose(){
    if(dead)return;dead=true;journey?.finish();painted();abort.abort();resize?.disconnect();visibility?.disconnect();clearInterval(poll);cancelAnimationFrame(raf);
    detail?.dispose();root.remove();land?.dispose();renderer?.dispose();context.getExtension('WEBGL_lose_context')?.loseContext();
  }
  try{
    const {width:W,height:H}=art.bounds,slot=options.slot;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,1,8000);
    scene.background=new T.Color(art.paper(slot));
    renderer=new T.WebGLRenderer({canvas,context,antialias:true});
    let shaderError=false;
    renderer.debug.onShaderError=()=>{shaderError=true;};
    land=art.buildLandscape(T,slot,atlas);scene.add(land.group);
    root.append(canvas);canvas.tabIndex=0;
    canvas.title='Húzás · forgatás   |   Jobb gomb · mozgatás   |   Görgő · közelítés';
    canvas.setAttribute('aria-label','Világtérkép. Húzás forgat, jobb gombbal húzás mozgat. Görgővel nagyíthatsz. A nyilak mozgatnak, Q és E forgat, Home alaphelyzetbe állít.');
    const tags=element(root,'div','world-tags');
    const marks=destinations(options).map(item=>{
      const [x,z]=art.anchors[item.key],y=land.height(x,z);
      const el=element(tags,'div','world-tag'),button=element(el,'button','world-ribbon');
      el.dataset.worldId=item.id;el.classList.toggle('is-here',item.here);
      element(button,'span','world-name',item.name);
      const star=element(button,'small','world-here','★ itt vagy');star.hidden=!item.here;
      const count=element(el,'button','world-count');
      count.dataset.mapPeople=item.id;
      // Only a deliberate departure action can move Palor, on every screen.
      button.onclick=()=>inspect(item.id,item.id,button);
      button.title='Településtérkép · '+item.name;
      const lens=element(el,'button','world-lens','+');
      lens.title='Közelkép · '+item.name;
      lens.setAttribute('aria-label',lens.title);
      lens.onclick=()=>fly(item,x,y,z,true);
      return {...item,el,button,count,star,x,z,point:new T.Vector3(x,y+12,z)};
    });
    // 2026-12-07: Each person belongs to one visible destination.
    const positions=new Map();
    function cast(state){
      const changes=[];
      for(const m of marks){
        const people=state?state.onPin(m.id):m.people;
        const moved=people.filter(p=>positions.has(p.id)&&positions.get(p.id)!==m);
        const shown=moved[0]||people.find(p=>p.id===m.face)||people.find(p=>p.cover_id)||people[0];
        m.face=shown?.id;
        if(state)m.here=state.here===m.id;
        m.star.hidden=!m.here;m.el.classList.toggle('is-here',m.here);
        m.button.setAttribute('aria-label',(options.neighborhood?'Előnézet · ':'')+m.name+(m.here?' · itt vagy':''));
        m.count.setAttribute('aria-label',m.name+' · '+people.length+' ember · Ki hol van?');
        m.count.title=people.map(p=>p.name).join(', ')||'Most nincs itt senki';
        const signature=[m.face,shown?.cover_id,people.length].join('|');
        if(signature!==m.signature){
          m.signature=signature;
          m.count.innerHTML=shown?options.portrait(shown,'world-face'):'';
          element(m.count,'span','world-total',String(people.length));
          options.paint(m.count);
        }
        for(const p of moved)changes.push({p,from:positions.get(p.id),to:m});
        m.people=people;
      }
      positions.clear();
      for(const m of marks)for(const p of m.people)positions.set(p.id,m);
      if(!state)return;
      size();position();labels();if(district)updateLocal(district);
      if(still.matches||busy||flight||detail)return;
      for(const {p,from,to} of changes){
        if(from.el.hidden||to.el.hidden)continue;
        const a=from.count.getBoundingClientRect(),b=to.count.getBoundingClientRect(),r=root.getBoundingClientRect();
        const dot=element(root,'span','world-traveller');
        dot.innerHTML=options.portrait(p,'world-face');options.paint(dot);
        dot.setAttribute('aria-hidden','true');
        const face=to.face===p.id?to.count.querySelector('.world-face'):null;
        if(face)face.style.visibility='hidden';
        const move=dot.animate([{transform:'translate('+(a.left-r.left)+'px,'+(a.top-r.top)+'px)'},
          {transform:'translate('+(b.left-r.left)+'px,'+(b.top-r.top)+'px)'}],{duration:1450,easing:'ease-in-out'});
        move.finished.catch(()=>{}).finally(()=>{dot.remove();if(face)face.style.visibility='';});
      }
    }
    cast(null);
    const heading=element(root,'div','world-approach');
    heading.hidden=true;
    const tools=element(root,'div','world-tools');
    const control=(symbol,label,fn)=>{const b=element(tools,'button','',symbol);b.title=label;b.setAttribute('aria-label',label);b.onclick=fn;};
    let width=1,height=1,home=1300,light=slot,previousLight=lastSlot,blend=null,first=true,dirty=true;
    function clearWash(){blend=null;root.querySelector('.world-wash')?.remove();}
    function illuminate(value){
      land.setSlot?.(value);scene.background.set(art.paper(value));
    }
    function changeLight(value){
      if(!Number.isInteger(value)||value<0||value>3||light===value)return;
      if(detail){
        options.detail={id:detail.m.id,view:{...view}};
        const m=detail.m;detail.dispose();detail=null;root.classList.remove('is-detail');
        view={x:m.x,z:m.z,y:12,pitch:1,yaw:0,d:260};goal={...view};
      }
      previousLight=light;light=value;first=true;dirty=true;clearWash();schedule();
    }
    let reading=false;
    async function refresh(){
      if(dead||reading||!visible||document.hidden||!options.read)return;
      reading=true;
      try{
        const state=await options.read();
        if(!dead){
          changeLight(state.slot_index);
          if(state.onPin){
            Object.assign(options,{peopleIn:state.onPin,here:state.here,slot:state.slot_index});
            cast(state);
          }
        }
      }catch{/* Keep the last complete projection offline. */}
      finally{reading=false;}
    }
    const start=()=>({x:W/2,z:H*.51,y:8,yaw:0,pitch:.98,d:home});
    let view=start(),goal={...view};
    const keys=Object.keys(view);
    function schedule(){if(!dead&&visible&&!raf&&!document.hidden)raf=requestAnimationFrame(frame);}
    function steer(change){
      if(busy)return;
      if(detail&&change.d===home&&change.x===W/2)leaveDetail();
      opening=null;
      clearWash();dirty=true;flight=null;heading.hidden=true;root.classList.remove('is-flying');Object.assign(goal,change);
      if(detail){
        goal.pitch=clamp(goal.pitch,.86,1.52);goal.d=clamp(goal.d,138,1560);
        goal.x=clamp(goal.x,0,1200);goal.z=clamp(goal.z,0,detail.plan.height);
        goal.y=detail.mesh.heightAt(goal.x,goal.z);schedule();return;
      }
      goal.pitch=clamp(goal.pitch,.55,1.44);goal.d=clamp(goal.d,88,home*1.22);
      goal.x=clamp(goal.x,35,W-35);goal.z=clamp(goal.z,35,H-35);
      goal.y=Math.max(0,land.height(goal.x,goal.z))*(1-clamp(goal.d/home,0,1))+8;
      schedule();
    }
    // 2026-12-07: Keep the ground beneath the cursor during a dolly.
    const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3();
    function zoom(f,clientX,clientY){
      if(opening)return;
      if(detail&&f>1&&goal.d*f>1560){leaveDetail();return;}
      if(detail&&f<1&&view.d<460&&goal.d*f<=340){
        const r=canvas.getBoundingClientRect(),x=clientX==null?width/2:clientX-r.left,y=clientY==null?height/2:clientY-r.top;
        const pin=detail.pins.filter(p=>!p.el.hidden&&Math.hypot(p.x-x,p.y-y)<95).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
        if(pin)return approachFeature(pin);
      }
      const d=detail?clamp(goal.d*f,138,1560):clamp(goal.d*f,88,home*1.22);
      if(clientX==null)return steer({d});
      const r=canvas.getBoundingClientRect();
      ray.setFromCamera({x:(clientX-r.left)*2/r.width-1,y:1-(clientY-r.top)*2/r.height},camera);
      ground.constant=-view.y;
      if(!ray.ray.intersectPlane(ground,hit))return steer({d});
      const k=1-d/goal.d;
      steer({d,x:goal.x+(hit.x-view.x)*k,z:goal.z+(hit.z-view.z)*k});
    }
    function pan(dx,dy){
      const c=Math.cos(goal.yaw),s=Math.sin(goal.yaw),k=goal.d*.7/height;
      steer({x:goal.x-k*(dx*c+dy*s),z:goal.z-k*(dy*c-dx*s)});
    }
    control('+','Közelebb',()=>zoom(.72));control('−','Távolabb',()=>zoom(1.39));
    control('⌂','Teljes táj',()=>steer(start()));
    control('↶','Forgatás balra',()=>steer({yaw:goal.yaw-.35}));
    control('↷','Forgatás jobbra',()=>steer({yaw:goal.yaw+.35}));
    function fly(item,x,y,z,inspect=false){
      if(busy)return;
      if(detail)leaveDetail();
      const end={...view,x,z,y:y+7,pitch:.78,d:inspect?(item.key==='region'?290:215):Math.min(215,view.d)};
      clearWash();heading.textContent=item.name;heading.hidden=false;root.classList.add('is-flying');
      flight={item,inspect,from:{...view},end,time:performance.now()};goal=end;
      schedule();
    }
    function position(){
      const {x,y,z,pitch,yaw,d}=view,h=d*Math.cos(pitch);
      camera.position.set(x+h*Math.sin(yaw),y+d*Math.sin(pitch),z+h*Math.cos(yaw));
      camera.position.y=Math.max(camera.position.y,(detail?detail.mesh.heightAt(camera.position.x,camera.position.z):land.height(camera.position.x,camera.position.z))+36);
      camera.lookAt(x,y,z);camera.updateMatrixWorld();
    }
    // 2026-12-07: Close inspection keeps travel separate from place photos.
    const local=element(root,'div','world-local'),places=element(root,'div','world-places');
    local.hidden=true;places.hidden=true;
    const enter=element(local,'button','world-local-enter'),list=element(local,'button','world-local-list','Helyek ▾');
    const nearby=element(local,'button','world-nearby');
    let district=null;
    function updateLocal(m){
      enter.textContent=options.neighborhood?'Indulás · '+m.name:m.name+(m.here?' · Itt vagy':' · Indulás');
      nearby.dataset.mapPeople=m.id;
      nearby.textContent='Jelenlévők · '+m.people.length;
    }
    list.onclick=()=>{places.hidden=!places.hidden;list.setAttribute('aria-expanded',String(!places.hidden));};
    on(places,'wheel',e=>{e.stopPropagation();if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();places.scrollLeft+=e.deltaY;}},{passive:false});
    // 2026-12-07: Keep the final terrain frame while the street photograph decodes.
    async function inspect(area,id,target){
      if(still.matches)return options.inspect(area,id);
      const frame=document.createElement('canvas');
      frame.className='world-photo-bridge';frame.setAttribute('aria-hidden','true');
      frame.width=canvas.width;frame.height=canvas.height;
      renderer.render(detail?.scene||scene,camera);
      frame.getContext('2d').drawImage(canvas,0,0);
      if(target){
        const a=target.getBoundingClientRect(),b=root.getBoundingClientRect();
        frame.style.transformOrigin=(a.left+a.width/2-b.left)+'px '+(a.top+a.height/2-b.top)+'px';
      }
      box.append(frame);
      try{
        const glide=frame.animate([{scale:1},{scale:1.42}],{duration:1050,easing:'ease-out',fill:'forwards'});
        await options.inspect(area,id);
        if(!box.isConnected||!box.classList.contains('map-looking'))return;
        await frame.animate([{opacity:1},{opacity:0}],{duration:560,easing:'ease-in-out'}).finished;
        glide.cancel();
      }finally{frame.remove();}
    }
    // 2026-12-07: Exchange scales at the same camera heading. Only one district stays resident.
    let loadingArea=null,opening=null;
    const failedAreas=new Set();
    function soften(inward){
      if(still.matches||!canvas.width)return;
      renderer.render(detail?.scene||scene,camera);
      const image=element(root,'canvas','world-scale-fade');
      image.width=canvas.width;image.height=canvas.height;
      image.getContext('2d').drawImage(canvas,0,0);
      image.animate([{opacity:1,scale:1},{opacity:0,scale:inward?1.25:.88}],
        {duration:620,easing:'ease-in-out'}).finished.catch(()=>{}).finally(()=>image.remove());
    }
    function leaveDetail(animate=true){
      loadingArea=null;opening=null;
      if(!detail)return;
      if(animate)soften(false);
      const m=detail.m,yaw=view.yaw;
      detail.dispose();detail=null;options.detail=null;
      root.classList.remove('is-detail');
      view={x:m.x,z:m.z,y:12,pitch:1.05,yaw,d:340};goal={...view,d:550};
      dirty=true;schedule();
    }
    function approachFeature(pin){
      if(!detail||busy||opening)return;
      places.hidden=true;list.setAttribute('aria-expanded','false');
      steer({x:pin.point.x,z:pin.point.z,d:Math.min(310,view.d),pitch:1.14});
      opening={pin,time:performance.now()};
    }
    async function loadArea(m){
      if(!options.relief||failedAreas.has(m.id)||loadingArea===m||detail||dead)return;
      loadingArea=m;
      try{
        const [plan,mod]=await Promise.all([options.relief(m.id),import('./play-map3d-relief.js')]);
        const image=new Image();image.src=light===3&&plan.nightImage||plan.image;
        await image.decode();
        let daylight=image;
        if(light===3&&plan.image&&plan.nightImage){
          const day=new Image();day.src=plan.image;
          try{await day.decode();daylight=day;}catch{}
        }
        if(dead||loadingArea!==m||journey||flight||district!==m)return;
        const mesh=mod.buildRelief(T,image,m.name,plan.points,plan.height,daylight);
        const localScene=new T.Scene();localScene.background=new T.Color(art.paper(light));localScene.add(mesh.group);
        const group=element(root,'div','world-sites'),pins=[];
        for(const row of options.places(m.id)){
          const xy=plan.points.get(row.id);if(!xy)continue;
          const [x,z]=xy,el=element(group,'button','world-site');
          const pin={id:row.id,el,point:new T.Vector3(x,mesh.heightAt(x,z)+2,z)};
          el.dataset.site=row.id;el.title=row.name;el.setAttribute('aria-label',row.name);
          const caption=element(el,'span','',row.name);
          if(row.photo){
            const thumb=element(caption,'img','');
            thumb.alt='';thumb.loading='lazy';thumb.onerror=()=>thumb.remove();thumb.src=row.photo;
          }
          el.onclick=()=>approachFeature(pin);pins.push(pin);
        }
        soften(true);
        detail={m,scene:localScene,mesh,plan,pins,dispose(){group.remove();mesh.dispose();}};
        root.classList.add('is-detail');
        const saved=options.detail?.id===m.id?options.detail.view:null;
        const d=Math.min(1450,Math.max(1010,1800*height/width));
        view=saved?{...saved}:{x:600,z:plan.height/2,y:9,d:d*1.12,pitch:1.24,yaw:view.yaw};
        goal={...view,d:saved?view.d:d};dirty=true;schedule();
      }catch(error){
        failedAreas.add(m.id);console.warn('Helyi domborzat',error);
      }finally{if(loadingArea===m)loadingArea=null;if(!detail)painted();}
    }
    function projectSites(){
      options.detail={id:detail.m.id,view:{...view}};
      const taken=[{x:width/2-210,y:0,w:420,h:66},{x:0,y:height-250,w:70,h:250}];
      for(const pin of detail.pins){
        point.copy(pin.point).project(camera);
        const x=(point.x+1)*width/2,y=(1-point.y)*height/2;
        pin.x=x;pin.y=y;
        const el=pin.el;
        el.hidden=Math.abs(point.z)>1||x<18||x>width-18||y<48||y>height-18;
        if(el.hidden)continue;
        el.style.transform='translate3d('+Math.round(x-18)+'px,'+Math.round(y-18)+'px,0)';
        const w=Math.min(178,el.title.length*8+20),a=x-w/2,b=y-43;
        const quiet=a<0||a+w>width||taken.some(r=>a<r.x+r.w&&a+w>r.x&&b<r.y+r.h&&b+40>r.y);
        el.classList.toggle('is-quiet',quiet);el.classList.toggle('is-low',y<178);
        if(!quiet)taken.push({x:a-4,y:b-2,w:w+8,h:46});
      }
    }
    const signs=(art.landmarks||[]).map(item=>{
      const m=marks.find(mark=>mark.key===item.key);
      if(!m)return null;
      const matches=(options.features?.(m.id)||[]).filter(p=>p.name===item.name||p.name.startsWith(item.name+' – '));
      const el=element(root,matches.length===1?'button':'span','world-feature',item.name);
      if(matches.length===1){el.title='Megnézem · '+item.name;el.onclick=()=>inspect(m.id,matches[0].id,el);}
      el.hidden=true;
      return {...item,el,point:new T.Vector3(item.x,land.height(item.x,item.z)+4,item.z)};
    }).filter(Boolean);
    function nearArea(m){
      if(district===m)return;
      district=m;local.hidden=!m;places.hidden=true;places.replaceChildren();
      list.setAttribute('aria-expanded','false');
      if(!m)return;
      updateLocal(m);
      if(root.contains(document.activeElement)&&document.activeElement.matches(".world-lens:focus-visible"))enter.focus({preventScroll:true});
      enter.onclick=()=>fly(m,m.x,land.height(m.x,m.z),m.z);
      if(!options.places){
        list.textContent='Településtérkép';
        list.removeAttribute('aria-expanded');
        list.onclick=()=>options.inspect(m.id,m.id);
        return;
      }
      const rows=options.places(m.id);list.hidden=!rows.length;
      for(const [index,p] of rows.entries()){
        const tile=element(places,'button','walk-tile');tile.title='Megnézem · '+p.name;
        if(p.photo){const img=element(tile,'img','');img.alt='';img.loading=index<7?'eager':'lazy';img.onerror=()=>img.remove();img.src=p.photo;}
        element(element(tile,'span','walk-caption'),'strong','',p.name);
        tile.onclick=()=>{
          const pin=detail?.pins.find(q=>q.id===p.id);
          return pin?approachFeature(pin):inspect(m.id,p.id);
        };
      }
    }
    const point=new T.Vector3();
    function labels(){
      if(detail){projectSites();return;}
      const distance=m=>Math.hypot(m.x-view.x,m.z-view.z);
      const nearest=marks.reduce((a,b)=>!a||distance(b)<distance(a)?b:a,null);
      nearArea(!flight&&view.d<510&&nearest&&distance(nearest)<Math.max(105,view.d*.55)?nearest:null);
      if(district&&view.d<325&&!journey)void loadArea(district);
      else loadingArea=null;
      options.camera=flight?flight.from:{...view};
      const occupied=[{x:0,y:0,w:88,h:66},{x:width-260,y:0,w:260,h:68},{x:0,y:height-255,w:74,h:255}];
      if(district)occupied.push({x:width/2-180,y:0,w:360,h:68});
      // 2026-12-07: Reserve every zoom target before placing any town name.
      for(const m of marks){
        if(m===district)continue;
        point.copy(m.point).project(camera);
        if(Math.abs(point.z)<=1)occupied.push({x:(point.x+1)*width/2-12,y:(1-point.y)*height/2-12,w:24,h:24});
      }
      for(const m of marks){
        point.copy(m.point).project(camera);
        const x=(point.x+1)*width/2,y=(1-point.y)*height/2;
        const hide=m===district||point.z>1||point.z< -1||x<12||x>width-12||y<12||y>height-12||!!flight&&flight.item.id!==m.id;
        m.el.hidden=hide;if(hide)continue;
        const w=m.w,h=m.h;
        let best,score=Infinity;
        for(const [dx,dy] of [[0,18],[0,-h-18],[w/2+19,0],[-w/2-19,0],[0,52],[0,-h-58],[w*.65,42],[-w*.65,-h-32]]){
          const a=clamp(x+dx-w/2,5,width-w-5),b=clamp(y+dy,6,height-h-6);
          const hits=occupied.filter(r=>a<r.x+r.w+5&&a+w+5>r.x&&b<r.y+r.h+5&&b+h+5>r.y).length;
          const cost=hits*10000+Math.hypot(a+w/2-x,b-y-15);
          if(cost<score){score=cost;best={x:a,y:b,w,h};}
        }
        occupied.push(best);
        m.el.style.transform='translate3d('+Math.round(best.x)+'px,'+Math.round(best.y)+'px,0)';
        m.el.style.setProperty('--pin-x',(x-best.x)+'px');m.el.style.setProperty('--pin-y',(y-best.y)+'px');
      }
      for(const sign of signs){
        if(!district||sign.key!==district.key){sign.el.hidden=true;continue;}
        point.copy(sign.point).project(camera);
        const x=(point.x+1)*width/2,y=(1-point.y)*height/2;
        sign.el.hidden=point.z>1||point.z< -1||x<25||x>width-25||y<78||y>height-32;
        if(sign.el.hidden)continue;
        const w=sign.el.offsetWidth,h=sign.el.offsetHeight,a=clamp(x-w/2,8,width-w-8);
        let b=y-h-6;
        while(occupied.some(r=>a<r.x+r.w+4&&a+w+4>r.x&&b<r.y+r.h+4&&b+h+4>r.y))b+=h+5;
        sign.el.hidden=b+h>height;
        sign.el.style.transform='translate('+Math.round(a)+'px,'+Math.round(b)+'px)';
        occupied.push({x:a,y:b,w,h});
      }
    }
    // 2026-12-07: Project the travelled path through the same terrain camera.
    function trace(route){
      if(dead||still.matches||document.hidden||journey)return Promise.resolve();
      clearWash();
      if(detail)leaveDetail(false);
      const saved={...view},overlay=element(root,'div','world-trip');
      root.classList.add('is-routing');
      const ns='http://www.w3.org/2000/svg';
      const line=document.createElementNS(ns,'svg');overlay.append(line);
      const paths=['world-track-shadow','world-track'].map(cls=>{
        const p=document.createElementNS(ns,'path');p.setAttribute('class',cls);line.append(p);return p;
      });
      const marker=element(overlay,'span','world-vehicle');marker.innerHTML=route.icon;
      element(overlay,'div','world-trip-title',route.title);
      const skip=element(overlay,'button','',route.label+' · Kihagyás');
      const at=performance.now(),points=route.points;
      const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
      const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
      const wide={x:(minX+maxX)/2,z:(minZ+maxZ)/2,y:4,yaw:0,pitch:1.13,
        d:Math.max(400,(maxZ-minZ+110)*1.95,(maxX-minX+110)*height/width*1.9)};
      const length=[0];
      for(let i=1;i<points.length;i++)length.push(length[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
      const project=([x,z])=>{
        point.set(x,Math.max(2,land.height(x,z))+4,z).project(camera);
        return [(point.x+1)*width/2,(1-point.y)*height/2];
      };
      return new Promise(resolve=>{
        const finish=()=>{
          if(!journey)return;
          journey=null;overlay.remove();root.classList.remove('is-routing');
          view={...saved};goal={...saved};dirty=true;schedule();resolve();
        };
        journey={finish,draw(now){
          const t=clamp((now-at)/2900,0,1),u=clamp(t/.22,0,1),ease=u*u*(3-2*u);
          for(const key of keys)view[key]=saved[key]+(wide[key]-saved[key])*ease;
          position();
          const progress=clamp((t-.16)/.77,0,1),cursor=route.pointAt(points,progress),xy=project(cursor);
          const partial=points.filter((_,i)=>length[i]<=length.at(-1)*progress);
          const d='M'+[...partial,cursor].map(p=>project(p).join(',')).join('L');
          for(const path of paths)path.setAttribute('d',d);
          marker.style.transform='translate('+(xy[0]-22)+'px,'+(xy[1]-22)+'px)';
          if(t>=1)finish();
        }};
        overlay.onclick=finish;skip.focus({preventScroll:true});schedule();
      });
    }
    function frame(now){
      raf=0;if(dead||!box.isConnected||document.hidden)return;
      try{
        if(!visible)return;
        if(!journey&&!dirty&&!flight&&!blend&&now-last<65){schedule();return;}
        const dt=Math.min(.08,Math.max(0,(now-last)/1000));last=now;
        let more=false,arrive=null;
        if(journey){journey.draw(now);more=true;}else if(flight){
          const t=still.matches?1:clamp((now-flight.time)/1250,0,1),u=t*t*(3-2*t);
          for(const key of keys)view[key]=flight.from[key]+(flight.end[key]-flight.from[key])*u;
          view.d=Math.exp(Math.log(flight.from.d)*(1-u)+Math.log(flight.end.d)*u);
          if(t===1&&flight.inspect){
            flight=null;dirty=true;heading.hidden=true;root.classList.remove('is-flying');
          }else if(t===1)arrive=flight.item;else more=true;
        }else{
          const k=still.matches?1:1-Math.exp(-dt*12);
          for(const key of keys){
            view[key]+=(goal[key]-view[key])*k;
            if(Math.abs(view[key]-goal[key])>.0001)more=true;else view[key]=goal[key];
          }
        }
        position();
        if(dirty||flight||more)labels();
        dirty=more;
        land.setTime?.(still.matches?0:now/1000);
        if(first){
          const changing=previousLight!==null&&previousLight!==light;
          illuminate(changing&&!still.matches?previousLight:light);
          renderer.render(detail?.scene||scene,camera);
          if(!still.matches)blend=wash(root,canvas,!changing);
          illuminate(light);lastSlot=light;first=false;
        }
        renderer.render(detail?.scene||scene,camera);
        if(blend&&!blend(now))blend=null;
        if(shaderError)throw Error('WebGL shader');
        if(!loadingArea||!options.detail)painted();
        if(opening&&(still.matches||now-opening.time>540)){
          const pin=opening.pin;opening=null;
          if(detail)void inspect(detail.m.id,pin.id,pin.el);
        }
        if(arrive){
          busy=true;flight=null;
          const snapshot=document.createElement('canvas');
          snapshot.width=canvas.width;snapshot.height=canvas.height;
          snapshot.getContext('2d').drawImage(canvas,0,0);
          Promise.resolve().then(()=>options.enter(arrive.id,snapshot)).catch(e=>options.notice?.(e.message)).finally(()=>{
            busy=false;if(!dead)steer(start());
          });
        }
        if(more||blend||opening||!still.matches&&!detail)schedule();
      }catch(e){dispose();fail(e);}
    }
    function size(){
      if(dead)return;
      dirty=true;
      width=Math.max(1,root.clientWidth);height=Math.max(1,root.clientHeight);
      const initial=Math.abs(goal.d-home)<.1;
      home=Math.max(H*1.55,W*.98*height/width);
      if(!root.dataset.fittedWidth&&options.camera){goal={...options.camera};view={...goal};}
      else if(!detail&&initial&&width!==root.dataset.fittedWidth*1){goal=start();view={...goal};}
      root.dataset.fittedWidth=String(width);
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5,Math.sqrt(2100000/(width*height))));
      renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();
      for(const m of marks){m.el.hidden=false;m.w=m.el.offsetWidth;m.h=m.el.offsetHeight;}
      schedule();
    }
    const pointers=new Map();
    function gesture(){
      const [a,b]=pointers.values();if(!a)return null;
      if(!b)return {...a,d:0,angle:0};
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y),angle:Math.atan2(b.y-a.y,b.x-a.x)};
    }
    let previous=null;
    on(root,'pointerdown',()=>{if(flight&&!busy)steer({...view});},{capture:true});
    on(canvas,'contextmenu',e=>e.preventDefault());
    on(canvas,'pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});previous=gesture();});
    on(canvas,'pointermove',e=>{
      if(!pointers.has(e.pointerId))return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const p=gesture(),dx=p.x-previous.x,dy=p.y-previous.y;
      if(p.d&&previous.d){
        pan(dx,dy);zoom(previous.d/p.d,p.x,p.y);steer({yaw:goal.yaw+previous.angle-p.angle});
      }else if(e.shiftKey||e.buttons===2)pan(dx,dy);
      else steer({yaw:goal.yaw-dx*.005,pitch:goal.pitch+dy*.004});
      previous=p;
    });
    on(canvas,'lostpointercapture',e=>{pointers.delete(e.pointerId);previous=gesture();});
    on(root,'wheel',e=>{
      if(!e.target.closest('.world-site,.world-feature,.world-tag'))return;
      e.preventDefault();e.stopPropagation();
      const pin=detail?.pins.find(p=>p.el===e.target.closest('.world-site'));
      if(pin&&e.deltaY<0&&goal.d<600)return approachFeature(pin);
      zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1),-220,220)*.0016),e.clientX,e.clientY);
    },{passive:false});
    on(canvas,'wheel',e=>{e.preventDefault();e.stopPropagation();zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?16:1),-220,220)*.0016),e.clientX,e.clientY);},{passive:false});
    on(root,'keydown',e=>{
      if(journey){if(e.key==='Escape'){e.stopPropagation();journey.finish();}return;}
      const actions={ArrowLeft:()=>pan(65,0),ArrowRight:()=>pan(-65,0),ArrowUp:()=>pan(0,65),ArrowDown:()=>pan(0,-65),
        q:()=>steer({yaw:goal.yaw-.18}),e:()=>steer({yaw:goal.yaw+.18}),Home:()=>steer(start()),Escape:()=>steer(start()),'+':()=>zoom(.8),'-':()=>zoom(1.25)};
      if(actions[e.key]){e.preventDefault();e.stopPropagation();actions[e.key]();}
    });
    on(canvas,'webglcontextlost',e=>{e.preventDefault();dispose();fail(Error('WebGL context lost'));});
    on(document,'visibilitychange',()=>{if(document.hidden){journey?.finish();cancelAnimationFrame(raf);raf=0;}else{schedule();void refresh();}});
    on(still,'change',()=>{clearWash();dirty=true;schedule();});
    visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule();});
    visibility.observe(root);
    poll=setInterval(refresh,30000);
    resize=new ResizeObserver(size);resize.observe(root);size();
    return {dispose,ready,trace};
  }catch(e){dispose();throw e;}
}

// 2026-12-07: Reuse the open world, or mount a short-lived travel view.
export async function showWorldTrip(trip,from,to,slot){
  if(!from||!to||from===to||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  let stage,session;
  try{
    const {buildRoute,vehicleIcon,pointAt}=await import('./play-map3d-route.js');
    const route=buildRoute(trip,from,to);
    if(!route?.points?.length)return;
    const name=k=>k==='region'?'Káloz határa':k.charAt(0).toLocaleUpperCase('hu')+k.slice(1);
    route.title=name(from)+' → '+name(to);
    route.icon=vehicleIcon(route.mode);route.pointAt=pointAt;
    const active=document.querySelector('.lu-map-wrap.world-spatial')?.traceWorld?.(route);
    if(active)return await active;
    const canvas=document.createElement('canvas'),context=webGL(canvas);
    if(!context)return;
    const image=new Image();image.src='/atlas-valley.jpg';
    const [T,art,atlas]=await Promise.all([import('./vendor/three/three.module.min.js'),
      import('./play-map3d-art.js'),image.decode().then(()=>image,()=>null)]);
    stage=element(document.body,'div','world-trip-stage');
    session=createView(stage,canvas,context,T,art,atlas,{slot,towns:[]},()=>session?.dispose());
    await session.trace(route);
  }catch(e){console.warn('Útvonal',e);}
  finally{session?.dispose();stage?.remove();}
}
