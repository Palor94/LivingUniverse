export function overlaps(a,b,gap=0){return a.x<b.x+b.width+gap&&a.x+a.width+gap>b.x&&a.y<b.y+b.height+gap&&a.y+a.height+gap>b.y;}

// Nearby screen-space markers share a control until zooming separates them. A cluster's
// maximum diameter is bounded so a chain of places cannot turn into one distant group.
export function clusterMapPresence(items,distance=72){
  const groups=[];
  for(const item of [...items].sort((a,b)=>a.y-b.y||a.x-b.x||String(a.id).localeCompare(String(b.id)))){
    let group=groups.find(g=>g.items.every(other=>Math.hypot(item.x-other.x,item.y-other.y)<=distance));
    if(!group){group={items:[]};groups.push(group);}
    group.items.push(item);
  }
  return groups.map(({items})=>({items,x:items.reduce((s,p)=>s+p.x,0)/items.length,y:items.reduce((s,p)=>s+p.y,0)/items.length}));
}

// Keep portraits out from under map controls and each other. The caller draws a leader back to
// the actual location when a marker has to move, so the displacement never invents a position.
export function layoutMapPresence(groups,width,height,reserved=[]){
  const placed=[],offsets=[0,-40,40,-80,80,-120,120,-160,160,-200,200,-240,240];
  for(const group of groups){
    const w=group.width,h=group.height,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));let best=null;
    const occupied=reserved.concat(placed);
    for(const dy of offsets)for(const dx of offsets){
      const x=clamp(group.x+dx,w/2+3,Math.max(w/2+3,width-w/2-3)),y=clamp(group.y+dy,h+3,Math.max(h+3,height-3));
      const box={x:x-w/2,y:y-h,width:w,height:h};
      // This runs every camera frame. Stop testing a candidate as soon as
      // it cannot improve the placement, without allocating collision lists.
      let score=Math.hypot(x-group.x,y-group.y);
      for(const other of occupied){
        if(best&&score>=best.score)break;
        if(overlaps(box,other,4))score+=1e6;
      }
      if(!best||score<best.score)best={x,y,box,score};
    }
    placed.push(best.box);group.placedX=best.x;group.placedY=best.y;
  }
  return groups;
}

// Cover crops are presentation choices, not identity recognition or canon changes.
export function mapCoverCrop(value,mediaId){
  let crop=value;try{if(typeof value==='string')crop=JSON.parse(value);}catch{return null;}
  if(!crop||crop.media_id!==mediaId||!['x','y','w','h'].every(k=>typeof crop[k]==='number'&&Number.isFinite(crop[k]))||crop.x<0||crop.y<0||crop.w<.01||crop.h<.01||crop.x+crop.w>1.001||crop.y+crop.h>1.001)return null;
  return {x:crop.x,y:crop.y,w:crop.w,h:crop.h};
}

// A map shortcut goes to an actual visible place, never straight into a nested room.
export function mapPersonEntry(exact,visiblePins,lookup,townOf){
  if(!exact)return null;if(!visiblePins.size)return townOf(exact.id)||null;
  let current=exact;const seen=new Set();
  while(current&&!visiblePins.has(current.id)){if(seen.has(current.id))return null;seen.add(current.id);current=current.parent_id?lookup(current.parent_id):null;}
  return current||null;
}

// A map viewport is presentation only: it never changes place positions or world state.
export function mapViewport(base,view,scale,anchor={x:.5,y:.5},home=base){
  const minZoom=Math.min(home.width/base.width,home.height/base.height);
  const z=Math.max(minZoom,Math.min(5,scale)),w=home.width/z,h=home.height/z;
  const ax=Math.max(0,Math.min(1,anchor.x)),ay=Math.max(0,Math.min(1,anchor.y));
  return clampMapViewport(base,{x:view.x+view.width*ax-w*ax,y:view.y+view.height*ay-h*ay,width:w,height:h},home);
}
export function clampMapViewport(base,view,home=base){
  const minZoom=Math.min(home.width/base.width,home.height/base.height);
  const width=Math.max(home.width/5,Math.min(home.width/minZoom,view.width)),height=width*home.height/home.width;
  const x=width>=base.width?base.x+(base.width-width)/2:Math.max(base.x,Math.min(base.x+base.width-width,view.x));
  const y=height>=base.height?base.y+(base.height-height)/2:Math.max(base.y,Math.min(base.y+base.height-height,view.y));
  return {x,y,width,height};
}
export function installMapNavigation(svg,controls,remembered,onChange=()=>{},{fill=false}={}){
  const vb=svg.viewBox.baseVal,base={x:vb.x,y:vb.y,width:vb.width,height:vb.height};
  if(svg.dataset)svg.dataset.mapAspect=String(base.width/base.height);
  const surface=svg.parentElement||svg,win=svg.ownerDocument?.defaultView;
  const motion=()=>!!win?.requestAnimationFrame&&!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const centre=v=>({x:v.x+v.width/2,y:v.y+v.height/2});
  const pinPoint=pin=>{
    if(!pin)return null;
    // Ground coordinates stay stable when labels move out of each other's way.
    const marker=pin.querySelector?.('.lm-ground')||pin;
    const matrix=marker.getScreenCTM?.(),root=svg.getScreenCTM?.();
    if(matrix&&root){
      const p=svg.createSVGPoint();p.x=Number(marker.getAttribute('cx'));p.y=Number(marker.getAttribute('cy'));
      return p.matrixTransform(matrix).matrixTransform(root.inverse());
    }
    return null;
  };
  const makeHome=()=>{
    const rect=svg.getBoundingClientRect(),aspect=rect.width/rect.height,crop=typeof fill==='function'?fill():fill;
    if(!crop||!(aspect>0&&Number.isFinite(aspect)))return {...base};
    // Start partway into the picture so either axis can travel immediately.
    // Zooming out still reaches the entire plate, including on a tall phone.
    const width=Math.min(base.width,base.height*aspect)/1.19,height=width/aspect;
    if(rect.width>=760&&svg.classList?.contains('lu-map')){
      const points=[...svg.querySelectorAll('[data-play-town],[data-play-region]')].map(pinPoint).filter(Boolean);
      if(points.length){
        // Keep all settlements visible on desktop, with room for their labels.
        // On unusually wide displays this can require showing the plate edges.
        const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
        const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
        const w=Math.min(Math.max(base.width,base.height*aspect),Math.max(width,(r-l)/.89,(b-t)*aspect/.85)),h=w/aspect;
        return {width:w,height:h,
          x:base.x+(w>=base.width?(base.width-w)/2:clamp((l+r-w)/2-base.x,0,base.width-w)),
          y:base.y+(h>=base.height?(base.height-h)/2:clamp((t+b-h)/2-base.y,0,base.height-h))};
      }
    }
    const point=pinPoint(svg.querySelector?.('.tm-here'));
    const fx=point?.x??Number(svg.dataset?.focus)*base.width+base.x;
    const fy=point?.y??Number(svg.dataset?.focusY)*base.height+base.y;
    return {x:clamp((Number.isFinite(fx)?fx:centre(base).x)-width/2,base.x,base.x+base.width-width),
      y:clamp((Number.isFinite(fy)?fy:centre(base).y)-height/2,base.y,base.y+base.height-height),width,height};
  };
  let home=makeHome();
  const bound=v=>clampMapViewport(base,v,home);
  const around=(p,width)=>bound({x:p.x-width/2,y:p.y-width*home.height/home.width/2,width});
  let view=remembered?around(centre(remembered),remembered.width):{...home},goal=view;
  let frame=0,lastFrame=0,finish=null,returnView=null,restoring=null,gesture=null,suppressClick=false,lastTap=null;
  const pointers=new Map();
  const publish=()=>{
    svg.setAttribute('viewBox',[view.x,view.y,view.width,view.height].join(' '));
    const scale=svg.clientWidth/view.width;
    if(scale>0){
      // Town plans now open fitted to the screen. Keep their tap targets
      // usable on a narrow window before the first zoom.
      const maxSymbolScale=svg.classList?.contains('tm-map')?2.3:1.3;
      svg.style.setProperty('--atlas-symbol-scale',String(Math.min(maxSymbolScale,clamp(scale,.94,1.09)/scale)));
      svg.style.setProperty('--atlas-text-scale',String(Math.min(1.3,1/scale)));
    }
    // Keep screen-space overlays aligned during the approach without saving
    // that temporary close-up as the player's next view of the map.
    onChange({...(returnView||restoring||view)},{...view});
  };
  const moving=active=>surface.classList?.toggle('atlas-moving',active);
  function interrupt(){
    if(frame)win.cancelAnimationFrame(frame);
    moving(false);frame=0;goal=view;finish?.(false);finish=null;returnView=null;restoring=null;
  }
  function glide(next,duration=240,flight=false,coast=false){
    const before=returnView||view,retarget=!!frame,goingBack=next===returnView;
    interrupt();goal=next;
    if(flight)returnView=before;
    if(!motion()){view=next;publish();return Promise.resolve(true);}
    // The optional plan or a trip may replace this SVG halfway through the
    // retreat. Remember the destination framing throughout that animation.
    if(goingBack)restoring=next;
    moving(true);
    const start=view,now=win.performance.now();
    // A trackpad may retarget before every animation frame. Count time since
    // the last painted frame instead of restarting at zero on each wheel event.
    const begin=retarget?Math.max(now-40,lastFrame):now;
    return new Promise(resolve=>{
      finish=resolve;
      const tick=now=>{
        if(svg.isConnected===false||svg.ownerDocument?.hidden){interrupt();return;}
        lastFrame=now;
        const t=clamp((now-begin)/duration,0,1);
        // Interpolate the logarithm of scale. The centre follows the same
        // fraction as width, so the point under the cursor never drifts.
        const u=flight?t*t*(3-2*t):coast?(1-Math.exp(-4*t))/(1-Math.exp(-4)):1-(1-t)**3;
        const width=start.width*(next.width/start.width)**u;
        const f=Math.abs(next.width-start.width)<1e-6?u:(width-start.width)/(next.width-start.width);
        view=t>=1?next:{x:start.x+(next.x-start.x)*f,y:start.y+(next.y-start.y)*f,width,height:width*home.height/home.width};
        publish();
        if(t<1)frame=win.requestAnimationFrame(tick);
        else{moving(false);frame=0;finish=null;restoring=null;resolve(true);}
      };
      frame=win.requestAnimationFrame(tick);
    });
  }
  const anchor=e=>{const r=svg.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};};
  let diveAmount=0,diveTime=-Infinity,lastDive=-Infinity,pull=0,pullTime=-Infinity;
  function rise(factor){
    const fullWidth=Math.max(base.width,base.height*home.width/home.height);
    if(typeof svg.onMapRise!=='function'||factor>=1||view.width<fullWidth*.998){pull=0;return false;}
    const now=Date.now();
    if(now-pullTime>400)pull=0;
    pullTime=now;pull-=Math.log(factor);
    if(pull<.14||now-lastDive<650)return true;
    lastDive=now;pull=0;interrupt();pointers.clear();gesture=null;lastTap=null;suppressClick=true;
    svg.onMapRise();
    return true;
  }
  function dive(factor,at){
    if(typeof svg.onMapDive!=='function'||view.width>home.width/5*1.002||factor<=1){diveAmount=0;return false;}
    const now=Date.now();
    if(now-lastDive<750)return true;
    if(now-diveTime>380)diveAmount=0;
    diveTime=now;diveAmount+=Math.log(factor);
    if(diveAmount<.105)return true;
    // Only offer a close-up near the actual ground point. A distant label or
    // a shifted portrait cluster must never select a neighbouring building.
    const r=svg.getBoundingClientRect();
    let best=null,distance=clamp(Math.min(r.width,r.height)*.21,84,165);
    for(const pin of svg.querySelectorAll('[data-town-pin],[data-play-town],[data-play-region]')){
      const p=pinPoint(pin);
      if(!p)continue;
      const x=(p.x-view.x)/view.width,y=(p.y-view.y)/view.height;
      if(x<0||x>1||y<0||y>1)continue;
      const d=Math.hypot((x-at.x)*r.width,(y-at.y)*r.height);
      if(d<distance){best=pin;distance=d;}
    }
    if(!best)return false;
    lastDive=now;diveAmount=0;interrupt();pointers.clear();gesture=null;lastTap=null;
    suppressClick=true;
    surface.querySelector?.('.atlas-preview')?.dispatchEvent(new Event('dismiss'));
    svg.onMapDive(best,{zoom:true});
    return true;
  }
  const zoom=(factor,at={x:.5,y:.5},duration=240)=>{
    if(!rise(factor)&&!dive(factor,at))return glide(mapViewport(base,view,home.width/goal.width*factor,at,home),duration);
  };
  const reset=()=>glide({...home},340);
  controls.querySelector('[data-map-zoom="in"]').onclick=()=>zoom(1.45);
  controls.querySelector('[data-map-zoom="out"]').onclick=()=>zoom(1/1.45);
  controls.querySelector('[data-map-zoom="reset"]').onclick=reset;
  svg.flyToPin=(pin,duration=510)=>{
    const p=pinPoint(pin);
    if(!p||svg.isConnected===false)return Promise.resolve(false);
    surface.querySelector?.('.atlas-preview')?.dispatchEvent(new Event('dismiss'));
    const next=around(p,Math.min(home.width/2.25,view.width/1.72));
    return glide(next,duration,true);
  };
  svg.restoreMapCamera=(duration=330)=>returnView?glide(returnView,duration):Promise.resolve(true);
  svg.setAttribute('tabindex','0');
  svg.setAttribute('aria-description','Húzással vagy a nyilakkal mozoghatsz. A görgővel, két ujjal vagy a plusz és mínusz billentyűkkel nagyíthatsz és kicsinyíthetsz. A Home visszaállítja a nézetet.');
  const eventPin=e=>e.target?.closest?.('[data-town-pin],[data-play-town],[data-play-region]');
  const groundAnchor=pin=>{
    const p=pinPoint(pin);
    return p?{x:clamp((p.x-view.x)/view.width,0,1),y:clamp((p.y-view.y)/view.height,0,1)}:undefined;
  };
  svg.addEventListener('keydown',e=>{
    if(interactive(e)||e.altKey||e.metaKey||e.ctrlKey)return;
    const pin=eventPin(e);
    if(e.target!==svg&&!pin)return;
    const at=groundAnchor(pin);
    const delta={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,-.18],ArrowDown:[0,.18]}[e.key];
    if(delta){e.preventDefault();glide(bound({...goal,x:goal.x+delta[0]*goal.width,y:goal.y+delta[1]*goal.height}));}
    else if(e.key==='+'||e.key==='='){e.preventDefault();zoom(1.45,at);}
    else if(e.key==='-'||e.key==='_'){e.preventDefault();zoom(1/1.45,at);}
    else if(e.key==='Home'){e.preventDefault();reset();}
    else if(e.key==='0'){e.preventDefault();glide(around(centre(base),Math.max(base.width,base.height*home.width/home.height)),320);}
    else if(e.key==='Escape'&&(frame||svg.onMapRise)){e.preventDefault();if(frame){interrupt();publish();}else svg.onMapRise();}
  });
  const interactive=e=>surface.classList?.contains('map-photo-open')||e.target?.closest?.('.map-photo-open,.map-photo-layer,.map-zoom-controls,.map-people-panel,.map-search-float,.map-overview-control,.tm-corner,input,select,textarea,[data-map-control]');
  const plain=e=>!interactive(e)&&!e.target?.closest?.('button,[role="button"],a');
  surface.addEventListener('dragstart',e=>{if(!interactive(e))e.preventDefault();});
  svg.addEventListener('focusin',e=>{
    const pin=e.target.closest?.('[data-town-pin],[data-play-town],[data-play-region]');
    if(!pin||!pin.matches(':focus-visible'))return;
    const p=pinPoint(pin);
    if(!p)return;
    const x=(p.x-view.x)/view.width,y=(p.y-view.y)/view.height;
    if(x>.06&&x<.94&&y>.08&&y<.92)return;
    // Put keyboard focus visibly on the plate before the preview measures it.
    interrupt();view=goal=around(p,view.width);publish();
  });
  surface.addEventListener('wheel',e=>{
    if(interactive(e)||!e.deltaY)return;
    e.preventDefault();
    if(returnView)return;
    const px=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?400:1);
    // Three deliberate wheel notches reach the close view. Fine trackpad
    // movement retains its precision when lining up a doorway.
    const rate=e.ctrlKey ? .008 : Math.abs(px)>=80 ? .0055 : .0031;
    // A place name can sit beside its marker. Keep the actual place under
    // that label as the terrain magnifies, even if the text changes size.
    zoom(Math.exp(clamp(-px*rate,-.7,.7)),groundAnchor(eventPin(e))||anchor(e),175);
  },{passive:false});
  surface.addEventListener('dblclick',e=>{
    if(!plain(e)||lastTap&&e.timeStamp-lastTap.time<400)return;
    e.preventDefault();zoom(e.shiftKey?1/1.85:1.85,anchor(e),310);
  });
  const snapshot=()=>{
    const [a,b]=pointers.values();
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}:a||null;
  };
  surface.addEventListener('pointerdown',e=>{
    if(interactive(e)||e.pointerType==='mouse'&&e.button!==0)return;
    interrupt();suppressClick=false;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const start=snapshot(),multi=pointers.size>1;
    gesture={start,last:start,time:e.timeStamp,moved:multi,multi,vx:0,vy:0};
    if(multi)lastTap=null;
    // Capture on the original element to preserve normal pin activation
    // while receiving the release even when the cursor exits the map.
    e.target?.setPointerCapture?.(e.pointerId);
  });
  surface.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)||!gesture)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const now=snapshot(),g=gesture,last=g.last;
    if(!g.moved&&Math.hypot(now.x-g.start.x,now.y-g.start.y)<=5)return;
    if(!g.moved){g.moved=true;surface.setPointerCapture?.(e.pointerId);}
    e.preventDefault();lastTap=null;
    const r=svg.getBoundingClientRect(),dx=now.x-last.x,dy=now.y-last.y;
    const dt=Math.max(8,e.timeStamp-g.time||16),blend=1-Math.exp(-dt/30);
    g.vx+=(dx/dt-g.vx)*blend;g.vy+=(dy/dt-g.vy)*blend;
    // Move the old midpoint to the new one at the new scale. Clamp only
    // after the combined pinch and translation to avoid sticking at edges.
    const scale=now.d&&last.d?now.d/last.d:1;
    if(now.d&&(rise(scale)||dive(scale,{x:(now.x-r.left)/r.width,y:(now.y-r.top)/r.height}))){g.last=now;g.time=e.timeStamp;return;}
    moving(true);
    const {width,height}=bound({...view,width:view.width/scale});
    view=goal=bound({x:view.x+((last.x-r.left)*view.width-(now.x-r.left)*width)/r.width,
      y:view.y+((last.y-r.top)*view.height-(now.y-r.top)*height)/r.height,width,height});
    g.last=now;g.time=e.timeStamp;publish();
  });
  const end=e=>{
    if(!pointers.has(e.pointerId))return;
    const g=gesture;pointers.delete(e.pointerId);moving(false);
    if(g?.moved){
      suppressClick=true;
      if(!pointers.size&&!g.multi&&motion()&&e.type==='pointerup'&&e.timeStamp-g.time<80){
        const r=svg.getBoundingClientRect(),vx=clamp(g.vx*145/r.width,-.55,.55),vy=clamp(g.vy*145/r.height,-.55,.55);
        if(Math.hypot(vx,vy)>.012)glide(bound({...view,x:view.x-vx*view.width,y:view.y-vy*view.height}),580,false,true);
      }
    }else if(e.pointerType==='touch'&&e.type==='pointerup'&&plain(e)&&e.timeStamp-g.time<330){
      if(lastTap&&e.timeStamp-lastTap.time<330&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<32){
        e.preventDefault();zoom(1.85,anchor(e),310);
      }
      lastTap={x:e.clientX,y:e.clientY,time:e.timeStamp};
    }
    const last=snapshot();gesture=last?{start:last,last,time:e.timeStamp,moved:true,multi:true,vx:0,vy:0}:null;
  };
  surface.addEventListener('pointerup',end);surface.addEventListener('pointercancel',end);
  surface.addEventListener('click',e=>{if(suppressClick&&e.detail!==0&&!interactive(e)){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);
  svg.mapNavigationResize=()=>{
    const next=makeHome();
    if(Math.abs(next.width-home.width)<.01&&Math.abs(next.height-home.height)<.01)return;
    const z=home.width/view.width,p=centre(view),atHome=Math.abs(z-1)<.001&&Math.abs(view.x-home.x)<.1&&Math.abs(view.y-home.y)<.1;
    interrupt();home=next;
    view=goal=atHome?{...home}:around(p,home.width/z);publish();
  };
  publish();
}
export function crowdLayout(labels,{width=1500,height=880}={}){
  const placed=[],result=new Map();
  for(const label of labels){
    if(!label.count)continue;
    const w=28+24*(Math.min(4,label.count)-1),h=28;
    let chosen=null;
    for(let row=0;row<8&&!chosen;row++)for(const dx of [0,32,64,96,128,160,192,224,-32,-64,-96,-128,-160,-192,-224]){
      const box={x:Math.max(8,Math.min(width-w-8,label.x+(label.width-w)/2+dx)),y:Math.max(8,Math.min(height-h-8,label.y-h-9-row*34)),width:w,height:h};
      if(![...labels,...placed].some(other=>overlaps(box,other,6))){chosen=box;break;}
    }
    chosen??={x:Math.max(8,Math.min(width-w-8,label.x)),y:8,width:w,height:h};placed.push(chosen);result.set(label.id,chosen);
  }
  return result;
}
// A label must read as belonging to its own pin (owner, 2026-11-20, "Karakterek, cimkék és
// helyszínek viszonya"): labels pushed up to 216 units sideways sat beside the neighbouring house.
// Now a label stays touching its pin (below, above, right or left, nudged a little), the avatar
// badges count as taken space, and if nothing near is free it goes straight under its own pin.
export function townLabelLayout(pins,positions,{width=1200,height=720}={}){
  const occupied=[],result=new Map();
  // The pin disc (r 22) and the people badge at its upper right (translate 21,-19, r 13 + count).
  const markers=pins.flatMap(p=>{const [x,y]=positions.get(p.id);return [{x:x-24,y:y-24,width:48,height:48},...(p.count?[{x:x+6,y:y-36,width:36,height:32}]:[])];});
  for(const pin of pins){
    const [x,y]=positions.get(pin.id),name=pin.name.length>20?pin.name.slice(0,19)+'…':pin.name,w=Math.max(64,name.length*7.4+22),h=21;
    const below={dx:-w/2,dy:27},candidates=[below,{dx:-w/2,dy:-48},{dx:30,dy:-h/2},{dx:-30-w,dy:-h/2}];
    for(const nudge of [12,24,36])candidates.push({dx:-w/2+nudge,dy:27},{dx:-w/2-nudge,dy:27},{dx:-w/2+nudge,dy:-48},{dx:-w/2-nudge,dy:-48},{dx:30,dy:-h/2-nudge},{dx:30,dy:-h/2+nudge},{dx:-30-w,dy:-h/2-nudge},{dx:-30-w,dy:-h/2+nudge});
    const place=({dx,dy})=>({x:Math.max(8,Math.min(width-w-8,x+dx)),y:Math.max(8,Math.min(height-h-8,y+dy)),width:w,height:h,name});
    const chosen=candidates.map(place).find(box=>![...markers,...occupied].some(other=>overlaps(box,other,3)))||place(below);
    occupied.push(chosen);result.set(pin.id,chosen);
  }
  return result;
}
