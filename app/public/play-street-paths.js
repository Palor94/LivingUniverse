import {routeBetween} from './play-town-map.js';

// 2026-12-07: Outdoor views only. A changed photograph falls back to the plan.
const fronts=new Map([
  ['e64938a5-9a67-4e60-ad58-805156617b2a',[32,47]],
  ['f65cbb9e-7005-47e0-aac5-b6ac3d96cdc0',[30,48]],
  ['312fdfbb-f019-4385-a042-cb81373ab035',[50,50]],
  ['986fe16f-c8a9-4c04-a34f-c2a5c432a328',[40,54]],
  ['34e5e9a3-c2a5-477a-bbf3-9a17cc4ba981',[57,46]],
  ['a8505d0f-ff54-4a9f-8cfa-38be0061fa02',[36,49]],
  ['f113e54b-f45d-4480-a5d8-6cea4e350a57',[53,54]],
  ['2a2ae6bf-f6d1-425c-9e2f-91848b8d2580',[51,54]],
  ['a110c18e-e56e-4bca-b6ab-b80acb76b1d2',[49,58]],
  ['6caedb45-fe52-45c2-9fb3-39f3f3638254',[35,53]],
  ['d9d781f4-575b-4f19-9352-8ca89bb2508a',[47,52]],
  ['d32b643e-82f6-406a-967a-f1402306329b',[49,48]],
  ['8cc72589-96d1-4b34-bac0-35b855e4eeaa',[48,50]],
  ['5df588e2-1223-47f1-8f91-2832824eb331',[51,50]],
  ['8720653e-7daa-47c7-846e-e6d72cf46e85',[51,51]],
  ['52cd299b-290f-4e15-95d8-06e709dcb939',[49,52]],
  ['ecd432de-9a5a-4213-9922-ea7b0bb541c8',[45,52]],
  ['2f257eb1-3317-4f1a-86b6-67498aaf2d94',[52,50]],
  ['0f5e1ee3-812f-44a1-a070-52f6c056f380',[29,50]],
  ['8f0e2328-5f16-441d-9a0e-3f9bf28e3be8',[47,54]],
  ['375bb23d-1ac3-4531-a21a-17c05564eae0',[62,48]],
  ['fe618610-a684-4fe3-99ac-caabf2cb94f1',[39,50]],
  ['8b48e764-2243-4353-87dd-9660b1d1b5b7',[45,48]],
  ['a3ffbd20-2d4d-4528-bf8a-0d60bd5f10d8',[51,53]],
  ['2b3be1aa-e7d3-4f44-a3cd-dc4f7cf68a82',[46,55]],
  ['533e9454-cbcf-4a3a-9cac-3e52cefa67d2',[49,52]],
  ['f6c62b50-3b81-4d7a-acae-2649435560da',[37,50]],
  ['313b59bd-3748-4c2d-a4d0-012ea18f27d1',[43,51]],
  ['ce6f5329-fc6a-473f-872c-c2693c282f5b',[27,48]],
  ['14ccf623-576c-4946-8562-97f711b97ee9',[48,52]],
  ['216f62dc-1c7d-4331-986a-5781acaf8a87',[34,48]],
  ['18699add-a7ec-4aef-8944-6aa8bb24c309',[48,50]],
  ['c8b091a2-45c4-473f-a1f5-1d1c59839375',[46,53]]
]);
export const frontage=node=>fronts.get(node?.image_id);
export function streetSite(area,id){
  const seen=new Set();
  for(let n=area.lookup(id);n&&!seen.has(n.id);n=area.lookup(n.parent_id)){
    if(n.parent_id===area.town.id&&area.places.some(p=>p.id===n.id))return n.id;
    seen.add(n.id);
  }
  return null;
}
export function nearestSite(plan){
  let best=null,d=Infinity;
  for(const [id,[x,y]] of plan.points){
    const r=Math.hypot(x-600,y-plan.height/2);
    if(r<d){best=id;d=r;}
  }
  return best;
}
export function bearing([x,y],[u,v]){
  return ['→','↘','↓','↙','←','↖','↑','↗'][(Math.round(Math.atan2(v-y,u-x)*4/Math.PI)+8)%8];
}
export function edgeLink(scene,name,arrow,action,photo,id){
  const side=['←','↖','↙','↓'].includes(arrow)?'west':'east';
  let group=scene.querySelector('.walk-side.'+side);
  if(!group){
    group=document.createElement('div');group.setAttribute('role','navigation');group.className='walk-side '+side;
    group.setAttribute('aria-label',side==='west'?'Bal oldali irányok':'Jobb oldali irányok');scene.append(group);
  }
  const b=document.createElement('button');b.type='button';b.className='walk-edge';b.onclick=action;
  if(id)b.dataset.path=id;
  if(photo){
    const img=new Image();img.alt='';img.onerror=()=>img.remove();img.src=photo;b.append(img);
  }
  const text=document.createElement('span');text.textContent=name;b.append(text);
  if(arrow){
    const a=document.createElement('b');a.textContent=arrow;a.setAttribute('aria-hidden','true');b.prepend(a);
  }
  group.append(b);return b;
}

// 2026-12-07: Follow the same pin sequence in both directions, without drawing lines.
export async function glide(box,plan,from,to,night){
  const ids=routeBetween(plan,from,to),src=night&&plan.nightImage||plan.image;
  if(ids.length<2||!src||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const img=new Image();img.src=src;
  try{await img.decode();}catch{return;}
  if(!box.isConnected)return;
  const w=box.clientWidth,h=box.clientHeight;
  const frame=document.createElement('div');frame.className='walk-glide';
  frame.setAttribute('aria-hidden','true');frame.append(img);
  const scale=Math.max(w/1200,h/plan.height);
  img.style.width=1200*scale+'px';img.style.height=plan.height*scale+'px';
  const steps=ids.map((id,i)=>{
    const [x,y]=plan.points.get(id),z=i===0||i===ids.length-1?2.35:1.65;
    const dx=Math.min(0,Math.max(w-1200*scale*z,w/2-x*scale*z));
    const dy=Math.min(0,Math.max(h-plan.height*scale*z,h/2-y*scale*z));
    return {transform:'translate3d('+dx+'px,'+dy+'px,0) scale('+z+')'};
  });
  box.append(frame);
  const duration=Math.min(2100,740+ids.length*115);
  try{
    img.animate(steps,{duration,easing:'ease-in-out',fill:'both'});
    await frame.animate([{opacity:0},{opacity:1,offset:.24},{opacity:1}],{duration,fill:'both'}).finished;
    return frame;
  }catch{frame.remove();}
}
