import {passageLengths} from './pose-internal.mjs';
import {spaces} from './pose-space.mjs';
import {parts,gap,violations} from './pose-surface.mjs';
import {contacts,floorGroups} from './pose-contacts.mjs';
import {add,sub,mul,dot,mix,unit,links} from './pose-anatomy.mjs';

const cache=new Map(),clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const mid=(p,i)=>mix(p[i],p[i+1],.5);
function scaled(man,m,common){
  const scale=(m.height??180)/180;
  const ratio=(n,ref)=>n?clamp(n/ref,.65,1.45):scale;
  const width={chest:ratio(m.chest,101),waist:ratio(m.waist,84),hip:ratio(m.hip,96),
    thigh:ratio(m.thigh,59),arm:ratio(m.arm,39)};
  const anchor=mid(man.points,11);anchor[2]=0;
  const points=man.points.map(p=>p&&add(mul(anchor,common),mul(sub(p,anchor),scale)));
  for(const [i,s] of [[5,ratio(m.shoulder,52)],[11,width.hip]]){
    const center=mid(points,i);
    for(const j of [i,i+1])points[j]=mix(center,points[j],s/scale);
  }
  return {...man,scale,width,points};
}
// A shoulder pair or hip pair moves as one joint. Transfer a surface
// correction to its two endpoints in proportion to the lever arms.
const joint=i=>[5,6].includes(i)?1:[11,12].includes(i)?2:i;
function influence(pair,a,point){
  const p=pair[a.id].points,side=+a.name.at(-1),name=a.name.replace(/\d$/,'');
  const ends={head:[0],mouth:[0],neck:[1,0],arm:[5+side,7+side],fore:[7+side,9+side],
    hand:[9+side],thigh:[11+side,13+side],shin:[13+side,15+side],foot:[15+side,17+side]};
  const [u,v]=ends[name]||[1,2],id=j=>a.id*30+joint(j);
  if(v===undefined)return [[id(u),1]];
  const at=j=>j===1?mid(p,5):j===2?mid(p,11):p[j],start=at(u),axis=sub(at(v),start);
  const t=clamp(dot(sub(point.slice(0,3),start),axis)/(dot(axis,axis)||1),0,1);
  return [[id(u),1-t],[id(v),t]];
}
function move(pair,weights,delta){
  const map=new Map();
  for(const [i,w] of weights)map.set(i,(map.get(i)||0)+w);
  const mobility=i=>[1,2].includes(i%30)?.26:1;
  let norm=0;
  for(const [i,w] of map)norm+=mobility(i)*w*w;
  for(const [i,w] of map){
    const p=pair[Math.floor(i/30)].points,j=i%30,d=mul(delta,w*mobility(i)/Math.max(.12,norm));
    for(const k of j===1?[5,6]:j===2?[11,12]:[j])p[k]=add(p[k],d);
  }
}
function separate(pair,{a,b,p,q,n,d},rate){
  move(pair,[...influence(pair,a,p),...influence(pair,b,q).map(([i,w])=>[i,-w])],mul(n,(.01-d)*rate));
}
function lengths(pair,original,id){
  const p=pair[id].points,o=original[id].points;
  const axis=unit(sub(p[5],p[6])),d=sub(mid(p,5),mid(p,11)),target=Math.hypot(...sub(mid(o,5),mid(o,11)));
  const aligned=mul(unit(sub(d,mul(axis,dot(d,axis)))),target);
  move(pair,[[30*id+1,1],[30*id+2,-1]],mul(sub(aligned,d),.65));
  const at=(ps,j)=>j===1?mid(ps,5):ps[j];
  for(const [u,v] of [[0,1],[7,5],[8,6],[9,7],[10,8],[13,11],[14,12],[15,13],[16,14],[17,15],[18,16]]){
    const vec=sub(at(p,u),at(p,v)),goal=Math.hypot(...sub(at(o,u),at(o,v))),len=Math.hypot(...vec);
    move(pair,[[30*id+joint(u),1],[30*id+joint(v),-1]],mul(unit(vec),.65*(clamp(len,goal*.96,goal*1.04)-len)));
  }
}
function fit(key,pair,measures){
  const original=structuredClone(pair);
  for(let step=0;step<82;step++){
    if(step<70)for(const id of [0,1])lengths(pair,original,id);
    for(const {id,oral,root,target,distance,length} of links(key,pair,measures)){
      // Bias the initial fit towards contact, then release that preference
      // so the joint and support constraints determine the actual depth.
      const capacity=passageLengths(pair[1-id],measures[1-id],oral).reduce((a,b)=>a+b,0);
      const minimum=Math.max(0,length-capacity+.45);
      const reach=clamp(distance,minimum,Math.max(minimum,step<58?length*.65:length));
      if(distance===reach)continue;
      move(pair,[[id*30+2,1],[(1-id)*30+(oral?0:2),-1]],mul(unit(sub(target,root)),(distance-reach)*.34));
    }
    const ps=parts(pair,step<64),select=(id,s)=>ps.filter(a=>a.id===id&&s.split(' ').includes(a.name));
    for(const [id,x,y] of contacts[key]){
      // The shaft bridges this distance. A separate mouth-to-hip constraint
      // would force excess length into the end of the represented path.
      if(x==='mouth')continue;
      let best;
      for(const a of select(id,x))for(const b of select(1-id,y)){
        const hit=gap(a,b,best?.d);if(hit)best={a,b,...hit};
      }
      if(best.d>.025)separate(pair,best,.32);
    }
    for(const id of [0,1])for(const names of floorGroups(key,id)){
      const knee=names.startsWith('knee');
      const a=select(id,knee?'thigh'+names.at(-1):names).sort((a,b)=>a.low[2]-b.low[2])[0];
      const p=knee?a.balls.at(-1):a.balls.find(b=>b[2]-b[3]===a.low[2]);
      move(pair,influence(pair,a,p),[0,0,(.01-p[2]+p[3])*.32]);
    }
    for(const a of ps)if(a.low[2]<0){
      const p=a.balls.find(b=>b[2]-b[3]===a.low[2]);
      move(pair,influence(pair,a,p),[0,0,(.01-a.low[2])*.36]);
    }
    for(const hit of violations(ps).reverse())separate(pair,hit,.29);
  }
  return pair;
}
export function fittedRig(key,measures){
  const tag=JSON.stringify([key,measures]);
  if(cache.has(tag))return cache.get(tag);
  const common=measures.reduce((s,m)=>s+(m.height??180)/360,0);
  const scaledPair=spaces[key].map((man,i)=>scaled(man,measures[i],common));
  const changed=measures.some(m=>['height','shoulder','chest','waist','hip','arm','thigh'].some(k=>m[k]!=null));
  const adjust=links(key,scaledPair,measures).some(x=>x.distance>x.length*.65||
    x.length-x.distance>passageLengths(scaledPair[1-x.id],measures[1-x.id],x.oral).reduce((a,b)=>a+b,0)-.45);
  const pair=changed||adjust?fit(key,scaledPair,measures):spaces[key];
  if(cache.size>=48)cache.delete(cache.keys().next().value);
  cache.set(tag,pair);return pair;
}
