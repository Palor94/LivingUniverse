import {fittedRig} from './pose-fit.mjs';
import {add,sub,mul,unit,mix,dot,links} from './pose-anatomy.mjs';
import {parts,joined} from './pose-surface.mjs';
import {depthModel} from './pose-internal.mjs';
import {loads} from './pose-load.mjs';
import {rigModel} from './pose-physics.mjs';

const cache=new Map();
const blend=(a,b,t)=>a.map((man,i)=>({...man,fixedSamples:true,points:man.points.map((p,j)=>p&&mix(p,b[i].points[j],t))}));
const norm=v=>Math.hypot(...v);
const shift=(p,ids,d)=>{for(const i of ids)p[i]=add(p[i],d);};
// Keep the bend on its original side while the two anchors move.
function hinge(p,o,a,b,c){
  const u=sub(p[c],p[a]),d=norm(u),axis=unit(u);
  const l=norm(sub(o[b],o[a])),r=norm(sub(o[c],o[b]));
  if(d<1||d<Math.abs(l-r))return;
  const x=(d*d+l*l-r*r)/(2*d),v=sub(o[b],o[a]),side=unit(sub(v,mul(axis,dot(v,axis))));
  const target=add(add(p[a],mul(axis,x)),mul(side,Math.sqrt(Math.max(0,l*l-x*x))));
  p[b]=mix(p[b],target,.72);
}
function excursion(key,base,measures,cm){
  const pair=structuredClone(base),contacts=links(key,base,measures);
  const lap=['riding','reverse_riding','seated_lap'].includes(key);
  for(const {id,oral,root,target} of contacts){
    const mover=oral||lap?1-id:id,p=pair[mover].points,other=pair[1-mover].points;
    let axis=unit(sub(target,root));
    if(lap)axis=unit(add(mul(axis,.45),[0,0,.8]));
    if(key==='prone')axis=unit(add(axis,[-.7,0,.45]));
    if(key==='spooning')axis=[0,1,0];
    const d=mul(axis,cm*(oral||lap?1:-1));
    if(oral){
      shift(p,[0],d);shift(p,[5,6],mul(d,.55));
      if(key!=='sixty_nine')shift(p,[11,12],mul(d,.12));
      if(['oral_seated','oral_standing'].includes(key))shift(other,[9,10],d);
    }else{
      shift(p,[11,12],d);
      shift(p,[5,6],mul(d,lap?.68:.28));shift(p,[0],mul(d,lap?.53:.18));
      if(lap)shift(other,[9,10],mul(d,.8));
      if(key==='seated_lap')shift(p,[13,14,15,16,17,18],mul(d,.8));
    }
  }
  for(let id=0;id<2;id++){
    const p=pair[id].points,o=base[id].points;
    for(let j=0;j<2;j++){
      hinge(p,o,5+j,7+j,9+j);
      if(['standing_behind','prone','spooning'].includes(key))hinge(p,o,11+j,13+j,15+j);
    }
  }
  return pair;
}
// Earliest contact of two linearly swept solids. The sample count is fixed
// along each bone, so every centre moves linearly throughout this interval.
export function firstHit(p,v,r){
  const a=dot(v,v),b=dot(p,v),c=dot(p,p)-r*r;
  if(a<1e-12||b>=0||b*b<=a*c)return 1;
  return Math.max(0,Math.min(1,(-b-Math.sqrt(b*b-a*c))/a));
}
function allowed(start,end){
  let limit=1;
  const groups=start.map((g,i)=>{
    const dest=end[i];
    if(g.balls.length!==dest.balls.length)throw Error('Inconsistent motion topology');
    const balls=g.balls.map((p,j)=>{
      const q=dest.balls[j],v=sub(q,p).slice(0,3);
      if(v[2]<0)limit=Math.min(limit,(Math.max(0,p[2]-p[3])+.18)/-v[2]);
      return {p,v,travel:norm(v)};
    });
    return {...g,balls,low:g.low.map((x,j)=>Math.min(x,dest.low[j])),high:g.high.map((x,j)=>Math.max(x,dest.high[j]))};
  });
  for(let i=0;i<groups.length;i++)for(const b of groups.slice(i+1)){
    const a=groups[i];if(joined(a,b)||a.low.some((x,j)=>x>b.high[j]||b.low[j]>a.high[j]))continue;
    const yieldCM=[a,b].some(g=>['head','neck'].includes(g.name))?.35:1.05;
    for(const x of a.balls)for(const y of b.balls){
      const r=x.p[3]+y.p[3],reach=r+(x.travel+y.travel)*limit;
      const dx=x.p[0]-y.p[0],dy=x.p[1]-y.p[1],dz=x.p[2]-y.p[2],d2=dx*dx+dy*dy+dz*dz;
      if(d2>reach*reach)continue;
      const minDistance=Math.min(r,Math.sqrt(d2))-yieldCM;
      limit=Math.min(limit,firstHit([dx,dy,dz],sub(x.v,y.v),minDistance));
    }
  }
  return limit;
}
// Limit changes of segment length throughout the interval. A straight
// interpolation can shorten a limb in the middle even if both ends fit.
function lengthLimit(base,end){
  let limit=1;
  for(const [id,man] of base.entries()){
    const vectors=p=>[sub(p[0],mix(p[5],p[6],.5)),sub(mix(p[5],p[6],.5),mix(p[11],p[12],.5)),
      ...[5,6,7,8,11,12,13,14,15,16].map(i=>sub(p[i+2],p[i]))];
    const dest=vectors(end[id].points);
    vectors(man.points).forEach((p,i)=>{
      const v=sub(dest[i],p),length=norm(p),a=dot(v,v),b=dot(p,v);
      if(a<1e-12)return;
      const upper=(-b+Math.sqrt(b*b+a*length*length*(1.025**2-1)))/a;
      limit=Math.min(limit,upper,firstHit(p,v,length*.975));
    });
  }
  return limit;
}
function endpoints(key,m){
  const tag=JSON.stringify([key,m]);
  if(cache.has(tag))return cache.get(tag);
  const base=fittedRig(key,m).map(x=>({...x,fixedSamples:true})),start=parts(base);
  const ends=[-3,7].map(cm=>{
    const candidate=excursion(key,base,m,cm);
    let f=Math.min(lengthLimit(base,candidate),allowed(start,parts(candidate)));
    const initial=depthModel(key,base,m);
    const ok=t=>depthModel(key,blend(base,candidate,t),m).every((c,i)=>
      c.depth>=Math.min(.25,initial[i].depth*.25)&&c.gap<=initial[i].gap+.02&&c.excess<=initial[i].excess+.02&&
      dot(sub(c.target,c.root),unit(sub(initial[i].target,initial[i].root)))>=Math.min(.15,initial[i].distance*.5));
    if(!ok(f)){
      let lo=0,hi=f;
      for(let i=0;i<15;i++){const mid=(lo+hi)/2;if(ok(mid))lo=mid;else hi=mid;}
      f=lo;
    }
    return blend(base,candidate,f);
  });
  const result={base,ends};
  if(cache.size>=24)cache.delete(cache.keys().next().value);
  cache.set(tag,result);return result;
}
// One cycle starts in the selected pose, draws back, returns through the
// starting pose and settles there again. The render and measurements share it.
export function cycleRig(key,m,phase){
  const {base,ends}=endpoints(key,m),t=Math.max(0,Math.min(1,phase));
  if(t===0||t===1||t===.58)return blend(base,base,0);
  const s=t<.58?Math.sin(Math.PI*t/.58)**2:-(Math.sin(Math.PI*(t-.58)/.42)**2);
  return blend(base,ends[s>=0?1:0],Math.abs(s));
}
export function cycleFrame(key,m,phase){
  const pair=cycleRig(key,m,phase);
  const depth=depthModel(key,pair,m),weights=loads(key,pair,m);
  return {pair,model:rigModel(key,m,pair,0,weights,depth),depth,loads:weights};
}
