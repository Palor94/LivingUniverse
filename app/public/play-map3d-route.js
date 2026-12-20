// 2026-12-07: Follow the painted paths after Play confirms a trip.
import {anchors,curve,railLines,roads} from './play-map3d-art.js';

const fold=s=>String(s??'').trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const keys=new Map(Object.keys(anchors).map(k=>[fold(k),k]));
keys.set('kaloz hatara','region');
const distance=([x,z],[a,b])=>Math.hypot(x-a,z-b);
const size=p=>p.slice(1).reduce((n,b,i)=>n+distance(p[i],b),0);
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const stations=Object.values(anchors);

function direct(from,to){
  for(const line of railLines){
    if(!line.includes(from)||!line.includes(to))continue;
    const p=curve(line),a=p.findIndex(v=>same(v,from)),b=p.findIndex(v=>same(v,to));
    return a<b?p.slice(a,b+1):p.slice(b,a+1).reverse();
  }
  return null;
}

// 2026-12-07: Only town junctions connect roads. The first road is the motorway.
function byRoad(from,to,car){
  const edges=[];
  for(const line of car?roads:roads.slice(1)){
    let last=null,start=0;
    const p=curve(line);
    p.forEach((v,i)=>{
      const stop=stations.find(a=>same(a,v));
      if(!stop)return;
      if(last){
        const part=p.slice(start,i+1),cost=size(part)*(car&&line===roads[0] ? .68 : 1);
        edges.push([last,stop,part,cost],[stop,last,part.slice().reverse(),cost]);
      }
      last=stop;start=i;
    });
  }
  const best=new Map([[from,{cost:0,path:[from]}]]);
  for(let i=1;i<stations.length;i++){
    let changed=false;
    for(const [a,b,part,cost] of edges){
      const prev=best.get(a);
      if(!prev||prev.cost+cost>=(best.get(b)?.cost??Infinity))continue;
      best.set(b,{cost:prev.cost+cost,path:prev.path.concat(part.slice(1))});changed=true;
    }
    if(!changed)break;
  }
  return best.get(to)?.path;
}

const names={bike:'Kerékpárral',car:'Autóval',train:'Vonattal',foot:'Gyalog'};
export function buildRoute(trip,fromKey,toKey){
  const mode=trip?.mode,road=trip?.road;
  if(!Object.hasOwn(names,mode))return null;
  const from=anchors[keys.get(fold(fromKey??road?.from_town))],to=anchors[keys.get(fold(toKey??road?.to_town))];
  if(!from||!to||from===to)return null;
  const path=mode==='train'?direct(from,to):byRoad(from,to,mode==='car');
  if(!path)return null;
  const label=mode==='train'&&trip.line?names.train+' · '+trip.line:names[mode];
  return {points:path.map(p=>p.slice()),mode,label};
}

// 2026-12-07: Equal distances take equal time, including the short bends.
export function pointAt(points,fraction){
  if(!points?.length)return null;
  let left=Math.max(0,Math.min(1,fraction||0))*size(points);
  if(fraction>=1)return points.at(-1).slice();
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=distance(a,b);
    if(d&&left<=d)return a.map((v,k)=>v+(b[k]-v)*left/d);
    left-=d;
  }
  return points.at(-1).slice();
}

// 2026-12-07: Fixed shapes and contrasting rims stay legible on fields and night water.
const badges={
  bike:['#126455','<circle cx="13" cy="26" r="5.4"/><circle cx="31" cy="26" r="5.4"/><path d="m13 26 5.5-9 4 9H13m9.5 0 5.5-9H18m-2-4h4m-3 0 1.5 4M31 26l-4-13h4"/>'],
  car:['#983b29','<path d="m11 21 3-7q1-2 3-2h10q2 0 3 2l3 7v9H11zM12 20h20M14 30v3m16-3v3M9 19h2m22 0h2"/><path stroke-width="3" d="M15 25h2m10 0h2"/>'],
  train:['#204e78','<rect x="13" y="9" width="18" height="20" rx="4"/><path d="M14 14h16m-16 7h16m-8-7v7m-5 8-4 6m14-6 4 6m-16-2h14"/><path stroke-width="2.8" d="M17 25h.5m9 0h.5"/>'],
  foot:['#75451e','<circle cx="24" cy="11.5" r="2.3" fill="#fff5da"/><path stroke-width="2.8" d="m14 22 4-5 4-1 4 6 5 1m-9-7-2 9-6 8m6-8 6 3 2 6"/>']
};
export function vehicleIcon(mode){
  const [fill,shape]=badges[Object.hasOwn(badges,mode)?mode:'foot'];
  return '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle cx="22" cy="22" r="21.5" fill="#242119"/><circle cx="22" cy="22" r="20" fill="'+fill+'" stroke="#fff5da" stroke-width="2"/><g fill="none" stroke="#fff5da" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+shape+'</g></svg>';
}
