import {joined} from './pose-surface.mjs';
import {pairedModel,swept,contactPlanes} from './pose-physics.mjs';
import {mix} from './pose-anatomy.mjs';

// Match ordered samples along each part. Duplicating a sample on the shorter
// side preserves both endpoints. A change of topology requires a cut.
function tracks(start,end){
  if(start.length!==end.length)return null;
  const groups=[];
  for(let i=0;i<start.length;i++){
    const a=start[i],b=end[i];
    if(a.name!==b.name||a.id!==b.id||a.balls.length*b.balls.length===0&&a.balls.length!==b.balls.length)return null;
    const n=Math.max(a.balls.length,b.balls.length),balls=[];
    const low=[Infinity,Infinity,Infinity],high=low.map(()=>-Infinity);
    for(let j=0;j<n;j++){
      const p=a.balls[Math.floor(j*a.balls.length/n)],q=b.balls[Math.floor(j*b.balls.length/n)];
      for(const s of [p,q])for(let k=0;k<3;k++){
        low[k]=Math.min(low[k],s.c[k]-s.r);high[k]=Math.max(high[k],s.c[k]+s.r);
      }
      balls.push([p,q]);
    }
    groups.push({id:a.id,name:a.name,detail:a.detail,low,high,balls});
  }
  return groups;
}
const core=b=>({c:b.c,r:b.core??b.r});
function safe(groups,changing){
  if(!groups)return false;
  for(let i=0;i<groups.length;i++)for(const b of groups.slice(i+1)){
    const a=groups[i];
    if(joined(a,b)||a.low.some((x,k)=>x>b.high[k]||b.low[k]>a.high[k]))continue;
    // Within a pose the pelvic detail stays anchored. Its exposed portion
    // is clipped to the moving partner every frame. Never interpolate a
    // change of intimate contact or tunnel a limb through another body.
    if(a.detail||b.detail){
      if(changing)return false;
      // Existing contacts are clipped on every frame. Reject a new crossing
      // between two clear endpoints even for the smaller external parts.
      for(const [p,q] of a.balls)for(const [x,y] of b.balls){
        if(!swept(p,p,x,x)&&!swept(q,q,y,y)&&swept(p,q,x,y))return false;
      }
      continue;
    }
    const other=b.balls.map(([p,q])=>[core(p),core(q)]);
    for(const [p,q] of a.balls){
      const u=core(p),v=core(q);
      for(const [x,y] of other)if(swept(u,v,x,y))return false;
    }
  }
  return true;
}
function interpolate(groups,t){
  return contactPlanes(groups.map(g=>({id:g.id,name:g.name,detail:g.detail,balls:g.balls.map(([a,b])=>({
    ...a,c:mix(a.c,b.c,t),r:a.r+(b.r-a.r)*t,core:a.core==null?undefined:a.core+(b.core-a.core)*t,
    pad:a.pad==null?undefined:a.pad+(b.pad-a.pad)*t,cuts:a.fixed?.slice()||[]
  }))})));
}
export function movement(key,measures,from=null){
  const start=pairedModel(from||key,measures),changing=!!from&&from!==key;
  for(const amount of changing?[1]:[1,.5,.25]){
    const end=pairedModel(key,measures,changing?0:amount),path=tracks(start,end);
    if(safe(path,changing))return {mode:changing?'move':'breath',frame:t=>interpolate(path,Math.max(0,Math.min(1,t)))};
  }
  return {mode:changing?'cut':'still',frame:()=>pairedModel(key,measures)};
}
