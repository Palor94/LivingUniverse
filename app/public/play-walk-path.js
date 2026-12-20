// 2026-12-07: Walkable ground in metres. Each rectangle is [west,east,north,south].
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function nearest(ground,p){
  let best=null,d=Infinity;
  for(const [l,r,n,s] of ground){
    const q=[clamp(p[0],l,r),clamp(p[1],n,s)],v=distance(p,q);
    if(v<d){d=v;best=q;}
  }
  return best;
}
// Clip a segment to every patch. The union must cover the entire step.
export function clear(ground,a,b){
  const spans=[];
  for(const rect of ground){
    let lo=0,hi=1;
    for(let i=0;i<2;i++){
      const d=b[i]-a[i],l=rect[2*i]-a[i],r=rect[2*i+1]-a[i];
      if(Math.abs(d)<1e-9){if(l>1e-7||r< -1e-7)hi=-1;continue;}
      lo=Math.max(lo,Math.min(l/d,r/d));hi=Math.min(hi,Math.max(l/d,r/d));
    }
    if(lo<=hi+1e-7)spans.push([lo,hi]);
  }
  let end=0;
  for(const [l,r] of spans.sort((a,b)=>a[0]-b[0])){
    if(l>end+1e-7)break;
    end=Math.max(end,r);
  }
  return end>=1-1e-7;
}
export function slide(ground,p,delta){
  const q=nearest(ground,[p[0]+delta[0],p[1]+delta[1]]);
  if(clear(ground,p,q))return q;
  for(const step of [[q[0],p[1]],[p[0],q[1]]])if(distance(step,p)>1e-7&&clear(ground,p,step))return step;
  return p;
}
// Shortest unobstructed path via authored bends, including narrow gates.
export function route(ground,bends,start,end){
  const nodes=[start,...bends,end],cost=nodes.map(()=>Infinity),prev=[],seen=new Set();
  cost[0]=0;
  while(true){
    let i=-1;
    for(let j=0;j<nodes.length;j++)if(!seen.has(j)&&cost[j]<(cost[i]??Infinity))i=j;
    if(i<0)return [];
    if(i===nodes.length-1){
      const path=[];
      for(;i>0;i=prev[i])path.unshift(nodes[i]);
      return path;
    }
    seen.add(i);
    nodes.forEach((p,j)=>{
      const d=cost[i]+distance(nodes[i],p);
      if(!seen.has(j)&&d<cost[j]&&clear(ground,nodes[i],p)){cost[j]=d;prev[j]=i;}
    });
  }
}
export const villageGround=[
  [-10,10,20,33],[-8,1.65,16.65,23],[1,10,19.55,23],
  [-1.65,1.65,-28,24],[-2.55,2.55,-28,1],
  [-2.55,4.55,-25,-11],[3.9,6.8,-18.85,-17.15],
  [6.65,9.6,-20.3,-16.55],[9.3,11.59,-21,-17.9],[11.5,12.15,-19.94,-19.13]
];
export const villageBends=[[0,21],[0,17],[0,0],[0,-18],[4.55,-18],[6.7,-18],[9.5,-18.8],[11.52,-19.55]];


// 2026-12-07: Follow the paving through the open gate. Manual movement can use the lawn.
export const gardenPath=[[4.55,-17.56],[6.45,-17.47],[7.85,-17.72],[9.05,-18.31],[10.34,-19.13],[11.52,-19.55]];
export function gardenRoute(start,end,entering){
  const path=entering?gardenPath:[...gardenPath].reverse();
  const via=path.filter(p=>entering?p[0]>start[0]&&p[0]<end[0]:p[0]<start[0]&&p[0]>end[0]);
  const result=[];let a=start;
  for(const b of [...via,end]){
    const steps=route(villageGround,villageBends,a,b);
    if(!steps.length)return [];
    result.push(...steps);a=b;
  }
  return result;
}
