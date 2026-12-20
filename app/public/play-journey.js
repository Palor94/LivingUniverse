import {cutout} from './sprite-cutout.js';

const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const thumb=id=>id?'/thumb/'+encodeURIComponent(id)+'?w=1600':'';
const visual=v=>!!(v?.night_image||v?.image_id||v?.video_id);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// The server may interrupt a walk. Never show the intended destination
// before it actually returns that location. Street choices have their own shot.
export function journeyFrames(trip){
  const via=trip.via||[],split=trip.departure_count||0,stop=trip.encounter?.street_meet;
  const frames=[...via.slice(0,split),...(trip.scenes||[]),...via.slice(split)]
    .filter(v=>visual(v)&&(!stop?.view||v.id!==stop.view.id)).map(v=>({...v}));
  if(trip.encounter?.text&&!stop){
    if(!frames.length)frames.push({name:''});
    frames.at(-1).text=trip.encounter.text;
  }
  return frames;
}

export function approachDoor(id){
  if(reduced())return;
  const door=Array.from(document.querySelectorAll('#vn-doors [data-door]')).find(b=>b.dataset.door===id);
  const room=door?.closest('.vn');
  if(!room?.animate)return;
  const r=room.getBoundingClientRect(),d=door.getBoundingClientRect();
  const x=Number(door.dataset.left),y=Number(door.dataset.top);
  const origin=(Number.isFinite(x)?x:d.left+d.width/2-r.left)+'px '+(Number.isFinite(y)?y:d.top+d.height/2-r.top)+'px';
  return room.animate([{transformOrigin:origin,transform:'scale(1)'},{transformOrigin:origin,transform:'scale(1.36)'}],
    {duration:480,easing:'cubic-bezier(.32,.03,.35,1)',fill:'forwards'});
}

function scenery(view){
  const layer=document.createElement('div');layer.className='journey-view';layer.setAttribute('aria-hidden','true');
  const still=view?.night_image||view?.street_photo||thumb(view?.image_id);
  if(still){
    const image=new Image();image.alt='';image.onerror=()=>image.remove();image.src=still;layer.append(image);
    layer.ready=image.decode().catch(()=>{});
  }
  if(view?.video_id&&!view.night_image&&!reduced()&&!navigator.connection?.saveData){
    const video=document.createElement('video');
    video.muted=true;video.playsInline=true;video.loop=true;video.hidden=true;
    video.onplaying=()=>{video.hidden=false;};video.onerror=()=>video.remove();
    video.src='/media/'+encodeURIComponent(view.video_id)+'?journey=1';layer.append(video);
    layer.playing=video.play().catch(()=>video.remove());
  }
  return layer;
}

function release(root){
  for(const v of root.querySelectorAll('video')){v.pause();v.removeAttribute('src');v.load();}
  root.remove();
}

// Portrait crops and character sprites use the same stable-ID resolution as Play.
// A missing cutout leaves the selected cover visible, never a substitute actor.
export function stageEncounter(root,view,actor){
  if(view)root.prepend(scenery(view));
  if(!actor)return;
  const figure=document.createElement('div');figure.className='journey-actor';figure.setAttribute('aria-hidden','true');
  figure.innerHTML=actor.portrait;root.append(figure);actor.paint(figure);
  const s=actor.sprite;
  if(!s)return;
  void cutout('/api/sprites/'+encodeURIComponent(s.id)+(s.updated_at?'?v='+encodeURIComponent(s.updated_at):'')).then(async src=>{
    if(!src||!figure.isConnected)return;
    const img=new Image();img.alt='';img.src=src;
    try{await img.decode();}catch{return;}
    if(figure.isConnected){figure.classList.add('has-cutout');figure.replaceChildren(img);}
  });
}

export function streetStage(dialog,view,actor){
  stageEncounter(dialog,view,actor);
  dialog.addEventListener('close',()=>release(dialog),{once:true});
}

// One skip dismisses the entire non-interactive sequence. No story or
// encounter choice is ever auto-answered by that click or key.
export async function playJourney(frames,{route='',detail='',actor,skip,lastView}){
  if(!frames.length||document.hidden)return;
  const dialog=document.createElement('dialog');dialog.className='journey-film';
  dialog.innerHTML='<div class="journey-caption" aria-live="polite"><small></small><strong></strong><p></p></div><button type="button" autofocus></button>';
  const caption=dialog.querySelector('.journey-caption');
  dialog.querySelector('button').textContent=skip;
  dialog.setAttribute('aria-label',route||frames[0].name||skip);
  document.body.append(dialog);dialog.showModal();
  let stop,ended=false;
  const skipped=new Promise(resolve=>{stop=()=>{ended=true;resolve();};});
  dialog.onclick=stop;
  dialog.oncancel=e=>{e.preventDefault();stop();};
  dialog.onkeydown=e=>{if(['Enter',' ','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();stop();}};
  const hide=()=>{if(document.hidden)stop();};
  document.addEventListener('visibilitychange',hide);
  try{
    let previous;
    for(const [i,frame] of frames.entries()){
      const layer=scenery(frame);
      await Promise.race([layer.ready,wait(650),skipped]);
      if(ended){release(layer);break;}
      dialog.insertBefore(layer,caption);
      if(previous){const old=previous;setTimeout(()=>release(old),300);}
      previous=layer;
      caption.querySelector('small').textContent=[route,detail].filter(Boolean).join('   /   ');
      caption.querySelector('strong').textContent=frame.name;
      caption.querySelector('p').textContent=frame.text||'';
      if(i===frames.length-1&&actor)stageEncounter(dialog,null,actor);
      if(layer.playing)await Promise.race([layer.playing,wait(2500),skipped]);
      await Promise.race([wait(frame.text?2800:reduced()?450:layer.playing?2200:1250),skipped]);
      if(ended)break;
    }
  }finally{
    // 2026-12-07: Preserve the visible road before releasing its video.
    if(lastView){
      const view=[...dialog.querySelectorAll('.journey-view')].at(-1);
      lastView(view?.querySelector('video:not([hidden])')||view?.querySelector('img'));
    }
    document.removeEventListener('visibilitychange',hide);dialog.close();release(dialog);
  }
}
