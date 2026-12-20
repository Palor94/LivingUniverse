import {nose,mouth} from './pose-space.mjs';
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
export function poseSurface(man,coarse=false){
  const scale=man.scale||1;
  const groups={};
  let part;
  const ball=(p,r)=>{(groups[part]??=[]).push([...p,r*(man.width?.[part.replace(/\d$/,'')]??scale)]);};
  const bone=(a,b,r,q)=>{
    const steps=man.fixedSamples?({neck:20,chest:30,waist:23,hip:22,arm:28,fore:27,thigh:38,shin:38,foot:18}[part.replace(/\d$/,'')]):Math.max(1,Math.ceil(Math.hypot(...a.map((v,k)=>v-b[k]))/(coarse?6:1.3)));
    for(let j=0;j<=steps;j++)ball(mix(a,b,j/steps),r+(q-r)*j/steps);
  };
  part='head';
  const p=man.points,neck=mix(p[5],p[6],.5),hip=mix(p[11],p[12],.5);
  ball(p[0],11.5);ball(mix(p[0],nose(man),scale),man.brow?2.3:3.3);
  if(man.brow){
    const lip=mix(p[0],mouth(man),scale);
    ball(mix(p[0],lip,.68),6.4);
    part='mouth';ball(lip,3.3);
  }
  part="neck";bone(neck,p[0],7,7);
  // Elliptical cross sections taper at the waist. The torso has actual
  // thickness, so an arm passing behind it can reappear on the other side.
  const sections=[[0,17,9],[.14,13,12],[.3,11,12],[.48,9,11],[.65,7,10],[.82,7,11],[1,8,12]];
  const slices=coarse?9:44;
  for(let j=0;j<=slices;j++){
    const t=j/slices,k=sections.findIndex(([end],i)=>i>0&&end>=t);
    const [,span,r]=mix(sections[k-1],sections[k],(t-sections[k-1][0])/(sections[k][0]-sections[k-1][0]));
    const center=mix(neck,hip,t),axis=p[5].map((v,i)=>(v-p[6][i])/38);
    const side=d=>center.map((v,i)=>v+d*axis[i]);
    part=t>.79?"hip":t>.39?"waist":"chest";
    bone(side(-span),side(span),r,r);
  }
  for(let i=0;i<2;i++){
    part="arm"+i;bone(p[5+i],p[7+i],7.8,5.3);part="fore"+i;bone(p[7+i],p[9+i],5.7,3.6);part="hand"+i;ball(p[9+i],4.7);
    part="thigh"+i;bone(p[11+i],p[13+i],10,6.7);part="shin"+i;bone(p[13+i],p[15+i],6.6,4);
    part="foot"+i;bone(p[15+i],p[17+i],4.6,3.8);
  }
  return groups;
}

// Signed distance in cm between the actual solids used by the renderer.
export function parts(pair,coarse=false){
  return pair.flatMap((m,id)=>Object.entries(poseSurface(m,coarse)).map(([name,balls])=>{
    const low=[Infinity,Infinity,Infinity],high=low.map(()=>-Infinity);
    for(const p of balls)for(let i=0;i<3;i++){
      low[i]=Math.min(low[i],p[i]-p[3]);high[i]=Math.max(high[i],p[i]+p[3]);
    }
    return {id,name,balls,low,high};
  }));
}
export function gap(a,b,limit=Infinity){
  for(let i=0;i<3;i++)if(a.low[i]>b.high[i]+limit||b.low[i]>a.high[i]+limit)return null;
  let best=limit,result=null;
  for(const p of a.balls)for(const q of b.balls){
    const x=p[0]-q[0],y=p[1]-q[1],z=p[2]-q[2],r=p[3]+q[3],d2=x*x+y*y+z*z;
    if(best+r<=0||d2>=(best+r)**2)continue;
    const d=Math.sqrt(d2);
    best=d-r;result={d:best,p,q,n:d?[x/d,y/d,z/d]:[1,0,0]};
  }
  return result;
}
// Adjacent solids deliberately blend at a joint.
export function joined(a,b){
  if(a.id!==b.id)return false;
  const x=a.name,y=b.name;
  if(['neck','chest','waist','hip'].includes(x)&&['neck','chest','waist','hip'].includes(y))return true;
  if(x==='head'&&y==='mouth'||x==='mouth'&&y==='neck'||x==='head'&&y==='neck'||x==='chest'&&y.startsWith('arm')||['hip','waist'].includes(x)&&y.startsWith('thigh'))return true;
  return x.at(-1)===y.at(-1)&&['armfore','forehand','thighshin','shinfoot'].includes(x.slice(0,-1)+y.slice(0,-1));
}
export function violations(ps,tolerance=0){
  const out=[];
  for(let i=0;i<ps.length;i++)for(const b of ps.slice(i+1)){
    const a=ps[i];if(joined(a,b))continue;
    const hit=gap(a,b,-tolerance);
    if(hit)out.push({a,b,...hit});
  }
  return out.sort((a,b)=>a.d-b.d);
}
