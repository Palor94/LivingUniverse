// The atlas only reads the current Play projection. Hovering must never fetch a
// place (that endpoint can advance private life), choose a route or start travel.
export function atlasDestination(place,lookup,peopleIn){
  if(!place)return null;
  const entry=place.origin_id?lookup(place.origin_id):place;
  return {entry,imageId:entry&&!entry.image_busy?entry.image_id:null,people:peopleIn(place.id)};
}

// Named and virtual streets share the town's travel ID. Its photo and head
// count are specific to the street, never the town's aggregate.
export function streetTitle(town){
  if(town.street_section)return (town.short_name||town.name)+' · '+town.street_town;
  return (town.region?'Séta a környéken':'Utca')+' · '+(town.short_name||town.name);
}
export function townStopButton({place,street=false,here=false,count=0,photo,esc}){
  const name=street?streetTitle(place):place.short_name||place.name;
  const action=here?'Megnyitom':'Odamegyek';
  return `<button type="button" class="tm-stop" data-town-stop="${esc(place.id)}"${street?' data-street-stop':''}${here?' aria-current="location"':''}>
    ${photo?`<img alt="" src="${esc(photo)}">`:''}
    <span><strong>${esc(name)}</strong><small>${here?'Itt vagy · ':''}<span data-stop-count>${count}</span> fő<span data-stop-eta></span></small></span>
    <b>${action}</b></button>`;
}

const selector='[data-town-pin],[data-play-town],[data-play-region]';
// A pointer preview can be open while keyboard focus is outside the map.
// Delegate once so replacing a map never retains its DOM or Play projection.
if(typeof document!=='undefined')document.addEventListener('keydown',e=>{
  if(e.key==='Escape')document.querySelectorAll('.atlas-preview').forEach(panel=>panel.dispatchEvent(new Event('dismiss')));
});
export function installAtlasPreview(box,{lookup,label,peopleIn,pic,mapPortrait,paintMapPortraits,esc}){
  const panel=document.createElement('aside');
  panel.className='atlas-preview';panel.hidden=true;panel.setAttribute('aria-hidden','true');box.append(panel);
  const world=box.querySelector('svg.lu-map');
  let current,timer;
  const close=()=>{
    world?.revealLandscape?.(null);
    world?.classList.remove('lm-exploring');
    current?.classList.remove('lm-selected');
    clearTimeout(timer);current=null;panel.hidden=true;panel.replaceChildren();};
  const show=pin=>{
    if(!box.isConnected||current!==pin)return;
    if(box.classList.contains('atlas-moving')){timer=setTimeout(()=>show(pin),90);return;}
    const place=lookup(pin.dataset.townPin||pin.dataset.playTown||pin.dataset.playRegion);
    const details=atlasDestination(place,lookup,peopleIn);
    if(!details)return;
    const {entry,imageId,people}=details;

    if(world){
      pin.classList.add('lm-selected');world.classList.add('lm-exploring');
      const detail=pin.querySelector('.lm-detail');
      if(detail)detail.textContent=[pin.dataset.eta,people.length?people.length+' ember':''].filter(Boolean).join('  ·  ');
      world.revealLandscape?.(pin);panel.hidden=false;return;
    }
    const entrance=entry&&entry!==place&&label(entry)!==label(place)?label(entry):'';
    const names=people.slice(0,2).map(p=>p.name).join(', ')+(people.length>2?' +'+(people.length-2):'');
    panel.innerHTML=`${imageId?`<img class="atlas-view" alt="" src="${esc(pic(imageId,640))}">`:''}
      <div class="atlas-caption"><strong>${esc(label(place))}</strong>${pin.dataset.eta?`<span>${esc(pin.dataset.eta)}</span>`:''}</div>
      ${entrance?`<small>Bejárat – ${esc(entrance)}</small>`:''}
      ${people.length?`<div class="atlas-visitors">${people.slice(0,2).map(p=>mapPortrait(p,'atlas-face')).join('')}<span>${esc(names)}</span></div>`:''}`;
    const image=panel.querySelector('.atlas-view');
    image?.addEventListener('error',()=>image.remove(),{once:true});
    panel.hidden=false;paintMapPortraits(panel);
    // Keep the preview beside the pointer, away from the open people panel.
    const bounds=box.getBoundingClientRect(),anchor=(pin.querySelector('.lm-plate,.tm-dot')||pin).getBoundingClientRect();
    const w=panel.offsetWidth,h=panel.offsetHeight,clamp=(v,max)=>Math.max(8,Math.min(max-8,v));
    const left=anchor.left-bounds.left-w-18,right=anchor.right-bounds.left+18;
    const limit=box.querySelector('.map-people-panel:not([hidden])')?.getBoundingClientRect().left??bounds.right;
    panel.style.left=clamp(right+w<limit-bounds.left||left<8?right:left,bounds.width-w)+'px';
    panel.style.top=clamp((anchor.top+anchor.bottom)/2-bounds.top-h/2,bounds.height-h)+'px';
  };
  const queue=(pin,delay)=>{if(!pin||current===pin)return;close();current=pin;timer=setTimeout(()=>show(pin),delay);};
  box.addEventListener('pointerover',e=>{if(e.pointerType!=='touch'&&!e.buttons&&!box.classList.contains('atlas-moving'))queue(e.target.closest(selector),170);});
  box.addEventListener('pointerout',e=>{if(e.pointerType!=='touch'&&current&&!current.contains(e.relatedTarget))close();});
  box.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))queue(e.target.closest(selector),0);});
  box.addEventListener('focusout',()=>{if(!hold&&!skipTap)close();});
  panel.addEventListener('dismiss',close);
  // A short tap still travels immediately. A deliberate hold previews the
  // entrance and consumes just its release, leaving drag and pinch to the map.
  let hold=null,skipTap=null;
  box.addEventListener('pointerdown',e=>{
    close();hold=null;skipTap=null;
    const pin=e.target.closest(selector);
    if(e.pointerType!=='touch'||!e.isPrimary||!pin)return;
    hold={id:e.pointerId,x:e.clientX,y:e.clientY,pin};queue(pin,460);
  });
  box.addEventListener('pointermove',e=>{
    if(hold?.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>6){hold=null;close();}
  });
  box.addEventListener('contextmenu',e=>{if(hold&&hold.pin.contains(e.target))e.preventDefault();});
  box.addEventListener('pointercancel',()=>{hold=null;close();});
  box.addEventListener('pointerup',e=>{
    if(hold?.id!==e.pointerId)return;
    if(panel.hidden)close();else skipTap=hold.pin;
    hold=null;
  });
  box.addEventListener('wheel',close,{passive:true});
  box.addEventListener('click',e=>{
    if(e.detail&&skipTap?.contains(e.target)){skipTap=null;e.preventDefault();e.stopImmediatePropagation();return;}
    close();
  },true);
}
