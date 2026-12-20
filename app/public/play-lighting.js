// Local, display-only lighting for photographed Play locations. Reduce the
// already decoded background to a tiny luminance map. No files are modified
// and no image data, statistics or coordinates leave this page.
const maps=new WeakMap(),updates=new WeakMap();
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));

export function lightMap(pixels,width,height){
  if(!(width>0&&height>0)||pixels.length!==width*height*4)return null;
  const cells=[];
  let l=0,r=0,b=0,c=0,weight=0,left=0,right=0,wl=0,wr=0;
  for(let i=0;i<width*height;i++){
    const [red,green,blue,a]=pixels.subarray(i*4,i*4+4);
    if(a<160)continue;
    const x=(i%width+.5)/width,y=(Math.floor(i/width)+.5)/height;
    const value=(red*.2126+green*.7152+blue*.0722)/255;
    // Highlights and the darkest pixels carry little diffuse colour.
    const diffuse=.18+Math.min(1,value*6,(1-value)*6);
    const colour=(red-blue)/255;
    cells.push({x,y,value,colour,diffuse});
    l+=value*diffuse;r+=colour*diffuse;
    b+=(Math.max(red,green,blue)-Math.min(red,green,blue))/255*diffuse;
    c+=value*value*diffuse;weight+=diffuse;
    left+=value*(1-x);right+=value*x;wl+=1-x;wr+=x;
  }
  if(!weight)return null;
  return {cells,light:l/weight,warmth:r/weight,chroma:b/weight,
    spread:Math.sqrt(Math.max(0,c/weight-(l/weight)**2)),direction:clamp((left/wl-right/wr)*4,-1,1)};
}

function sample(image){
  const url=image?.currentSrc||image?.src;
  if(!url||!image.naturalWidth||!image.complete)return null;
  const saved=maps.get(image);
  if(saved?.url===url)return saved.map;
  let map=null;
  try{
    const canvas=image.ownerDocument.createElement('canvas');
    canvas.width=32;canvas.height=24;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(ctx){
      ctx.drawImage(image,0,0,32,24);
      map=lightMap(ctx.getImageData(0,0,32,24).data,32,24);
    }
  }catch{/* Unreadable pictures keep the ungraded figure. */}
  maps.set(image,{url,map});
  return map;
}

export function lightAt(map,x,y){
  if(!map)return null;
  let l=0,r=0,w=0;
  for(const p of map.cells){
    const distance=((p.x-x)/.24)**2+((p.y-y)/.32)**2;
    if(distance>=1)continue;
    const weight=(1-distance)**2*p.diffuse;
    l+=p.value*weight;r+=p.colour*weight;w+=weight;
  }
  const light=w?map.light*.55+l/w*.45:map.light;
  const warmth=clamp(w?map.warmth*.65+r/w*.35:map.warmth,-.26,.26);
  return {
    brightness:clamp(.84+light*.32,.84,1.08),
    contrast:clamp(.955+.22*map.spread,.96,1.035),
    saturation:clamp(.89+.41*map.chroma,.92,1.03),
    tint:Math.max(0,warmth)*.42,cool:warmth<0,
    direction:map.direction,opacity:clamp(.54-light*.23,.32,.5)
  };
}

function paint(element,light){
  if(!light){
    if(!element.dataset.light)return;
    element.removeAttribute('data-light');
    delete element.dataset.contact;
    for(const key of ['--lu-grade','--lu-shadow-x','--lu-contact-x','--lu-contact-alpha'])element.style.removeProperty(key);
    return;
  }
  const n=v=>v.toFixed(3);
  const values={
    '--lu-grade':`brightness(${n(light.brightness)}) contrast(${n(light.contrast)}) saturate(${n(light.saturation)}) sepia(${n(light.tint)})`,
    '--lu-shadow-x':n(light.direction*2.7)+'px',
    '--lu-contact-x':n(50+light.direction*8)+'%',
    '--lu-contact-alpha':n(light.opacity)
  };
  // Avoid rotating the original colours in cool light. A light-blue edge
  // picks up the ambient blue without changing anyone's skin or outfit hue.
  const tint=light.cool?'cool':'warm';
  if(element.dataset.light!==tint)element.dataset.light=tint;
  for(const [key,value] of Object.entries(values)){
    if(element.style.getPropertyValue(key)!==value)element.style.setProperty(key,value);
  }
}

export function lightPreview(figure,bg,pose){
  const light=lightAt(sample(bg),pose.x+pose.width*.5,pose.y+.2);
  paint(figure,light);
}

export function lightStage(stage,{room,close=false,skip=false}={}){
  if(!stage?.ownerDocument?.defaultView?.requestAnimationFrame)return;
  if(updates.has(stage))updates.get(stage).options={room,close,skip};
  else{
    const pending={options:{room,close,skip}};
    updates.set(stage,pending);
    stage.ownerDocument.defaultView.requestAnimationFrame(()=>{
      updates.delete(stage);
      if(stage.isConnected)applyStage(stage,pending.options);
    });
  }
}

function applyStage(stage,{room,close,skip}){
  const vn=stage.closest('.vn');
  const bg=vn?.querySelector(':scope > img.vn-bg-current:not([hidden])');
  const map=!skip&&bg&&!bg.classList.contains('vn-bg-busy')?sample(bg):null;
  const photos=stage.querySelectorAll('.vn-figure,.vn-palor-figure');
  if(!map){
    for(const f of photos)if(f.dataset.light)paint(f,null);
    return;
  }
  // Read final geometry from the room transform rather than the animated
  // transition. The area behind a man should not depend on frame rate.
  const number=(node,key)=>Number.parseFloat(node.style.getPropertyValue(key));
  const rect=bg.getBoundingClientRect();
  const roomView=!close&&room&&stage.classList.contains('vn-room-stage');
  const entries=[...photos].map(f=>{
    const sprite=f.querySelector(':scope > .vn-sprite');
    if(!sprite||f.hidden||sprite.dataset.roomPose?.startsWith('jelenet-'))return {f};
    const fixed=f.classList.contains('vn-furniture-pose')||f.classList.contains('vn-palor-figure');
    let x,y;
    if(roomView){
      x=(number(f,'--room-actor-x')-number(vn,'--room-camera-x'))/number(vn,'--room-camera-width');
      y=(number(f,'--room-actor-y')+number(f,'--room-actor-height')*(fixed ? .36 : -.64)-number(vn,'--room-camera-y'))/number(vn,'--room-camera-height');
    }else{
      const box=f.getBoundingClientRect();
      x=(box.left+box.width*.5-rect.left)/rect.width;y=(box.top+box.height*.35-rect.top)/rect.height;
    }
    const light=lightAt(map,Number.isFinite(x)?x:.5,Number.isFinite(y)?y:.5);
    let contact='none';
    if(!close&&!sprite.classList.contains('vn-fade')&&!sprite.dataset.reclining){
      if(!fixed||/^(?:allo-|napi-(?:szobanoveny|barkacsol-|focilabda|halozati-kabel|reggeli|piritos|edzes-utan-nyujt))/.test(sprite.dataset.roomPose))contact='floor';
      else if(/^(?:fekvo-|napi-ejszakai-pihenes$|napi-alvas-takaroval(?:-ferden)?$)/.test(sprite.dataset.roomPose))contact='bed';
    }
    return {f,contact,light};
  });
  for(const {f,contact,light} of entries){
    if(contact&&f.dataset.contact!==contact)f.dataset.contact=contact;
    paint(f,light);
  }
}
