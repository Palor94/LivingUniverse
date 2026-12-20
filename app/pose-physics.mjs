import {along,depthModel} from './pose-internal.mjs';
import {loads} from './pose-load.mjs';
import {fittedRig} from './pose-fit.mjs';
import {parts,joined} from './pose-surface.mjs';
import {add,sub,mul,dot,unit,mix,pelvis,anatomyModel} from './pose-anatomy.mjs';

const bases=new WeakMap(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const xyz=p=>p.slice(0,3);
const soft=name=>/^(hip|waist|chest|thigh)/.test(name)?.42:/^(hand|arm|fore|mouth)/.test(name)?.16:.06;
function base(key){
  if(bases.has(key))return bases.get(key);
  const ps=parts(key);
  for(const a of ps)a.room=a.balls.map(()=>40);
  // The same bound works throughout a linear movement, even if the nearest
  // opposing surface changes. Each side may spend less than half the gap.
  for(let i=0;i<ps.length;i++)for(const b of ps.slice(i+1)){
    const a=ps[i];if(joined(a,b)||a.low.some((v,k)=>v>b.high[k]+40||b.low[k]>a.high[k]+40))continue;
    for(let j=0;j<a.balls.length;j++){
      const p=a.balls[j];
      for(let k=0;k<b.balls.length;k++){
        const q=b.balls[k],x=p[0]-q[0],y=p[1]-q[1],z=p[2]-q[2];
        const d=Math.sqrt(x*x+y*y+z*z)-p[3]-q[3];
        if(d<a.room[j])a.room[j]=d;
        if(d<b.room[k])b.room[k]=d;
      }
    }
  }
  bases.set(key,ps);return ps;
}
function fitted(a,man,phase,pressure){
  const p=man.points,neck=mix(p[5],p[6],.5),front=pelvis(man,1).front;
  return a.balls.map((b,i)=>{
    const point=xyz(b),room=a.room[i];
    const weight=clamp(1-Math.hypot(...sub(point,neck))/58,0,1);
    const rigid=['head','mouth','neck'].includes(a.name);
    const travel=rigid?0:Math.min(Math.max(0,room)*.43,Math.max(0,b[2]-b[3]),weight*1.9)*phase;
    const c=add(point,mul(front,travel*.72)),dr=a.name==='chest'?travel*.25:0;
    const load=clamp(1-room/2.4,0,1),pad=soft(a.name)*load*(.8+.2*phase+pressure);
    // Reserve compression already present in the fitted rest position.
    const core=Math.max(.01,b[3]+dr+Math.min(0,room)*.51);
    return {c,r:b[3]+dr+pad,core,id:a.id,name:a.name,cuts:[],pad:pad+Math.max(0,-room)*.51};
  });
}
// Planes retain dot(normal, point) <= limit. Normalized power distances
// give paired soft surfaces the same boundary, with more yield in softer parts.
function cut(a,n,limit){a.cuts.push([n,limit]);}
function resolve(a,b){
  const x=b.c[0]-a.c[0],y=b.c[1]-a.c[1],z=b.c[2]-a.c[2],sum=a.r+b.r;
  if(x*x+y*y+z*z>=sum*sum)return;
  const d=Math.hypot(x,y,z),n=d?[x/d,y/d,z/d]:[1,0,0];
  if(a.detail||b.detail){
    // The internal part is occluded at the partner's surface. Never carve
    // a channel through a torso or expose a concealed segment in the guide.
    const detail=a.detail?a:b,other=a.detail?b:a,dir=a.detail?n:mul(n,-1);
    cut(detail,dir,dot(dir,other.c)-other.r);return;
  }
  const share=a.pad/(a.pad+b.pad||1),h=dot(n,a.c)+a.r-(sum-d)*share;
  cut(a,n,h);cut(b,mul(n,-1),-h);
}
export function contactPlanes(groups){
  for(const a of groups){
    a.low=[Infinity,Infinity,Infinity];a.high=a.low.map(()=>-Infinity);
    for(const b of a.balls){
      if(b.c[2]<b.r)cut(b,[0,0,-1],0);
      for(let k=0;k<3;k++){a.low[k]=Math.min(a.low[k],b.c[k]-b.r);a.high[k]=Math.max(a.high[k],b.c[k]+b.r);}
    }
  }
  for(let i=0;i<groups.length;i++)for(const b of groups.slice(i+1)){
    const a=groups[i];
    if(a.id===b.id&&(joined(a,b)||((a.detail||b.detail)&&[a,b].every(g=>g.detail||['hip','waist','thigh0','thigh1'].includes(g.name)))))continue;
    if(a.low.some((v,k)=>v>b.high[k]||b.low[k]>a.high[k]))continue;
    for(const p of a.balls)for(const q of b.balls)resolve(p,q);
  }
  return groups;
}
export function pairedModel(key,measures=[{},{}],phase=0){
  return rigModel(key,measures,fittedRig(key,measures),phase);
}
export function rigModel(key,measures,pair,phase=0,weights=loads(key,pair,measures),connections=depthModel(key,pair,measures)){
  const ps=base(pair);
  const groups=ps.map(a=>({name:a.name,id:a.id,balls:fitted(a,pair[a.id],clamp(phase,0,1),Math.min(.9,((weights[a.id].distribution.Partner||0)+weights[a.id].total-weights[a.id].mass)/100))}));

  if(connections.length){
    for(const id of [0,1]){
      const link=connections.find(c=>c.id===id),target=link?.target??null,active=!!link;
      const frame=pelvis(pair[id],1);
      const centerline=link?(s=>s<=link.external?along(link.outside,s):along(link.path,s-link.external)):null;
      const shapes=anatomyModel(frame,measures[id],active,target,centerline,link?.external);
      for(const [name,list] of Object.entries(shapes)){
        const balls=list.map(b=>({id,name,c:xyz(b),r:b[3],cuts:[],detail:true}));
        if(target!==null&&['shaft','glans','fold'].includes(name)){
          const n=unit(sub(target,frame.root));
          for(const b of balls){cut(b,n,dot(n,target));b.fixed=b.cuts.slice();}
        }
        groups.push({name,id,detail:true,balls});
      }
    }
  }
  return contactPlanes(groups);
}

// Exact continuous test for two linearly moving balls, including a change
// of radius. Endpoint-only checks miss a fast crossing between frames.
export function swept(a,b,c,d){
  const p=sub(a.c,c.c),v=sub(sub(b.c,d.c),p),r=a.r+c.r,dr=b.r+d.r-r;
  const A=dot(v,v)-dr*dr,B=2*(dot(p,v)-r*dr),C=dot(p,p)-r*r;
  const t=A>0?clamp(-B/(2*A),0,1):0;
  return Math.min(C,A+B+C,A*t*t+B*t+C)<-1e-8;
}
