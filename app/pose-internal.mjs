import {add,sub,mul,unit,dot,mix,pelvis,links} from './pose-anatomy.mjs';

const length=(a,b)=>Math.hypot(...sub(a,b));
export function along(points,d){
  let left=Math.max(0,d);
  for(let i=1;i<points.length;i++){
    const span=length(points[i],points[i-1]);
    if(span>0&&left<=span)return mix(points[i-1],points[i],left/span);
    left-=span;
  }
  return points.at(-1);
}
export const arc=points=>points.slice(1).reduce((s,p,i)=>s+length(p,points[i]),0);

// A local centreline follows the receiving head or pelvis. Segment lengths
// are drawing parameters. No clinical limits or inferred character facts.
export function passageLengths(man,m,oral){
  const scale=man.scale??1;
  return oral?[m.mouthLength??8*scale,m.throatLength??6*scale]:[m.canalLength??3.6*scale,m.rectalLength??13*scale];
}
export function internalPath(man,m,entry,oral){
  const {front,up}=pelvis(man,1),[first,second]=passageLengths(man,m,oral);
  const inward=oral?unit(mul(man.face,-1)):up;
  const bend=oral?unit(sub(mix(man.points[5],man.points[6],.5),man.points[0])):mul(front,-1);
  const sections=oral?
    [['Szájüreg',first,-.08,.18,1.3],['Garat',second,.18,1.24,.85]]:
    [['Anális csatorna',first,.34,.58,.55],['Végbél',second,.58,-.36,1.65]];
  const path=[entry],section=[[0,0]],regions=[];
  const transverse=unit(sub(bend,mul(inward,dot(inward,bend))));
  let total=0;
  for(const [name,size,a,b,radius] of sections){
    regions.push({name,start:total,end:total+size,radius});
    for(let i=0;i<32;i++){
      const t=(i+.5)/32,angle=a+(b-a)*t*t*(3-2*t);
      const direction=unit(add(mul(inward,Math.cos(angle)),mul(bend,Math.sin(angle))));
      path.push(add(path.at(-1),mul(direction,size/32)));
      section.push(add(section.at(-1),mul([dot(direction,inward),dot(direction,transverse)],size/32)));
    }
    total+=size;
  }
  return {path,section,regions,total};
}
export function depthModel(key,pair,measures){
  return links(key,pair,measures).map(link=>{
    const {id,root,target,oral,length:available}=link,other=1-id,m=measures[id];
    const {right,up}=pelvis(pair[id],1),axis=unit(sub(target,root));
    const curve=({balra:mul(right,-1),jobbra:right,felfele:up,lefele:mul(up,-1)})[m.curve]||[0,0,0];
    const lateral=sub(curve,mul(axis,dot(axis,curve)));
    const outside=Array.from({length:33},(_,i)=>{
      const t=i/32;
      return add(mix(root,target,t),mul(lateral,.32*link.distance*t*(1-t)));
    });
    const route=internalPath(pair[other],measures[other],target,oral);
    const external=arc(outside),remaining=available-external;
    const depth=Math.min(route.total,Math.max(0,remaining));
    const excess=Math.max(0,remaining-route.total),gap=Math.max(0,-remaining);
    const tip=gap?along(outside,available):depth===route.total?route.path.at(-1):along(route.path,depth);
    const radius=(m.diameter??3.6)/2,head=(m.glans??radius*2.1)/2;
    // Distension is local to the occupied portion. Taper at the tip.
    const wall=route.path.map((_,i)=>{
      const s=i<=32?i*route.regions[0].end/32:route.regions[1].start+(i-32)*(route.total-route.regions[1].start)/32;
      const rest=route.regions[i<32?0:1].radius,d=depth-s;
      const occupied=d<=0?0:d<head?head*Math.sqrt(1-(1-d/head)**2):d<2*head?head:radius;
      return {s,rest,r:Math.max(rest,occupied)};
    });
    const receiver=measures[other],estimatedPath=oral?!(receiver.mouthLength&&receiver.throatLength):!(receiver.canalLength&&receiver.rectalLength);
    return {...link,...route,estimatedPath,outside,external,depth,excess,gap,tip,wall,radius,
      region:depth?route.regions.find(r=>depth<=r.end)?.name:null};
  });
}
