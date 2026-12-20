import {add,mul,mix} from './pose-anatomy.mjs';
import {parts,gap} from './pose-surface.mjs';
import {floorGroups} from './pose-contacts.mjs';

const mid=(p,i)=>mix(p[i],p[i+1],.5);
export function massCenter(man){
  const p=man.points,hip=mid(p,11),neck=mid(p,5);
  // Normalized segment fractions for the mannequin. Both limbs contribute.
  let sum=add(mul(p[0],.08),mul(mix(hip,neck,.47),.50));
  for(let i=0;i<2;i++)for(const [a,b,f,t] of [[5,7,.028,.44],[7,9,.022,.54],[11,13,.10,.44],[13,15,.045,.43],[15,17,.015,.5]])
    sum=add(sum,mul(mix(p[a+i],p[b+i],t),f));
  return sum;
}
// Nonnegative vertical reactions with conserved total load. Project the
// centre onto the support polygon. A residual flags an unsupported lean.
export function reactions(center,points){
  if(!points.length)return {shares:[],error:null};
  const v=points.map(p=>[p[0]-center[0],p[1]-center[1]]);
  const norm=Math.max(1,...v.map(([x,y])=>x*x+y*y));
  const w=v.map(()=>1/v.length);
  let x=0,y=0;
  for(let step=0;step<300;step++){
    x=0;y=0;
    for(let i=0;i<w.length;i++){x+=w[i]*v[i][0];y+=w[i]*v[i][1];}
    if(x*x+y*y<1e-6||step===299)break;
    const next=w.map((s,i)=>s-(x*v[i][0]+y*v[i][1])/(norm*w.length));
    const sorted=[...next].sort((a,b)=>b-a);
    let threshold=0,sum=-1;
    for(let i=0;i<sorted.length;i++){sum+=sorted[i];threshold=sum/(i+1);if(!(sorted[i+1]>threshold))break;}
    for(let i=0;i<w.length;i++)w[i]=Math.max(0,next[i]-threshold);
  }
  return {shares:w,error:Math.hypot(x,y)};
}
const top={missionary:1,oral_seated:0,oral_standing:0,riding:1,reverse_riding:1,seated_lap:1,prone:0,sixty_nine:0,oral_lying:0};
const names={foot:'lábfej',knee:'térd',hand:'kéz',chest:'mellkas vagy hát',hip:'medence',arm:'kar',head:'fej',thigh:'comb',shin:'lábszár',fore:'alkar'};
function ground(key,id,pair,ps){
  const out=[],seen=new Set(),p=pair[id].points;
  const push=(name,point)=>{if(!seen.has(name)){seen.add(name);out.push({name,point});}};
  for(const group of floorGroups(key,id)){
    if(group.startsWith('knee')){
      const side=+group.at(-1),q=p[13+side];
      if(Math.abs(q[2]-6.7*(pair[id].width?.thigh??pair[id].scale??1))<1.5)push((side?'Jobb ':'Bal ')+'térd',q);
    }
  }
  for(const a of ps.filter(x=>x.id===id&&x.low[2]<1.2)){
    const part=a.name.replace(/\d$/,''),side=a.name.at(-1);
    if(!names[part]||part==='shin')continue;
    const q=a.balls.find(b=>b[2]-b[3]===a.low[2]);
    const label=(side==='0'?'Bal ':side==='1'?'Jobb ':'')+names[part];
    if(part==='thigh'&&seen.has((+side?'Jobb ':'Bal ')+'térd'))continue;
    if(['chest','hip','thigh'].includes(part)){
      // A broad contact patch can carry load on either side of its centre.
      const patch=a.balls.filter(b=>b[2]-b[3]<1.2);
      const extremes=new Set();
      for(const axis of [0,1])for(const sign of [-1,1])
        extremes.add(patch.reduce((u,v)=>sign*u[axis]>sign*v[axis]?u:v));
      for(const b of extremes)out.push({name:label,point:b.slice(0,3)});
    }else push(label,q.slice(0,3));
    if(part==='foot'&&p[15+(+side)][2]<8&&p[17+(+side)][2]<8)push((+side?'Jobb ':'Bal ')+'sarok',p[15+(+side)]);
  }
  if(key==='seated_close'||key==='seated_lap'&&id===0||key==='oral_seated'&&id===1)push('Ülőfelület',mid(p,11));
  return out;
}
function partnerSupports(id,ps){
  const out=[];
  for(const a of ps.filter(x=>x.id===id&&/^(hip|thigh|hand|chest|fore)/.test(x.name))){
    let best;
    for(const b of ps.filter(x=>x.id!==id)){
      const hit=gap(a,b,1.2);
      if(hit&&hit.n[2]>.12&&(!best||hit.d<best.d))best=hit;
    }
    if(best)out.push({name:'Partner',partner:true,point:add(best.p.slice(0,3),mul(best.n,-best.p[3]))});
  }
  return out;
}
export function loads(key,pair,measures){
  const ps=parts(pair),upper=top[key],result=[],incoming=[];
  for(const id of upper===1?[1,0]:[0,1]){
    const m=measures[id],mass=m.weight??75,center=massCenter(pair[id]);
    const supports=ground(key,id,pair,ps);
    if(id===upper)supports.push(...partnerSupports(id,ps));
    const received=id===upper?[]:incoming,total=mass+received.reduce((s,x)=>s+x.kg,0);
    const combined=mul(received.reduce((s,x)=>add(s,mul(x.point,x.kg)),mul(center,mass)),1/total);
    const {shares,error}=reactions(combined,supports.map(x=>x.point));
    const distribution={};
    supports.forEach((x,i)=>{
      const kg=shares[i]*total;
      if(x.partner)incoming.push({point:x.point,kg});
      distribution[x.name]=(distribution[x.name]||0)+kg;
    });
    result[id]={mass,estimated:m.weight==null,total,center,combined,error,distribution};
  }
  return result;
}
