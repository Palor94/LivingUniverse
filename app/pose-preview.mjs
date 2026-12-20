import {renderPose} from './pose-render.mjs';
import {project} from './pose-space.mjs';
import {cycleFrame} from './pose-cycle.mjs';
import {loads} from './pose-load.mjs';
import {movement} from './pose-motion.mjs';
import {parts,gap,violations} from './pose-surface.mjs';
import {contacts as required,floorGroups} from './pose-contacts.mjs';
import {fittedRig} from './pose-fit.mjs';
import {links,anatomyModel} from './pose-anatomy.mjs';

const labels={mouthLength:'Szájüreg hossza',throatLength:'Garat hossza',canalLength:'Anális csatorna hossza',rectalLength:'Végbél hossza',height:'Magasság',shoulder:'Vállszélesség',chest:'Mellkas',waist:'Derék',hip:'Csípő',arm:'Felkar',thigh:'Comb',
  resting:'Nyugalmi hossz',erect:'Merev hossz',restingGirth:'Nyugalmi kerület',restingDiameter:'Nyugalmi átmérő',girth:'Kerület',diameter:'Átmérő',glans:'Makkátmérő',testis:'Herehossz',scrotum:'Herezacskó hossza'};
export function fitNote(key,measures){
  const contacts=links(key,fittedRig(key,measures),measures);
  if(contacts.some(c=>c.distance>c.length+.1))return 'A megadott vagy szemléltető méretekkel az érintkezés nem igazolható.';
  const ps=parts(fittedRig(key,measures)),select=(id,s)=>ps.filter(a=>a.id===id&&s.split(' ').includes(a.name));
  const loose=required[key].some(([id,x,y])=>x!=='mouth'&&!select(id,x).some(a=>select(1-id,y).some(b=>gap(a,b,.55))));
  const unsupported=[0,1].some(id=>floorGroups(key,id).some(s=>{
    if(s.startsWith('knee')){
      const p=select(id,'thigh'+s.at(-1))[0].balls.at(-1);
      return Math.abs(p[2]-p[3])>.6;
    }
    return Math.abs(Math.min(...select(id,s).map(a=>a.low[2])))>.6;
  }));
  if(loose||unsupported||violations(ps,1).length)return 'Ennél a méretpárnál a támasz vagy az érintkezés csak közelítő.';
  return contacts.some(c=>c.estimated)?'Az intim méretezés részben szemléltető.':'';
}
export function dimensions(m){
  const lines=Object.entries(labels).filter(([k])=>m[k]!=null&&!(k==='diameter'&&m.girth)&&!(k==='restingDiameter'&&m.restingGirth))
    .map(([k,label])=>label+' '+m[k].toLocaleString('hu-HU',{maximumFractionDigits:2})+' cm');
  if(m.weight!==undefined)lines.unshift('Testtömeg '+m.weight.toLocaleString('hu-HU')+' kg');
  if(m.cut!=null)lines.push(m.cut?'Körülmetélt':'Körülmetéletlen');
  if(m.curve)lines.push(({balra:'Balra',jobbra:'Jobbra',felfele:'Felfelé',lefele:'Lefelé'})[m.curve]+' ívelt');
  return lines;
}
const url=result=>'data:image/png;base64,'+result.bytes.toString('base64');
function bounds(models,view){
  const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
  for(const model of models)for(const g of model)for(const b of g.balls){
    const p=view(null,b.c);
    for(let i=0;i<2;i++){lo[i]=Math.min(lo[i],p[i]-b.r);hi[i]=Math.max(hi[i],p[i]+b.r);}
  }
  return [lo,hi];
}
export function detailViews(measures){
  const frame={root:[0,0,0],up:[0,0,1],right:[0,1,0],front:[1,0,0]};
  const view=(_, [x,y,z])=>[.8*x+.6*y,.24*x-.32*y-.9165*z,-.55*x+.7332*y-.4*z];
  const models=measures.flatMap((m,id)=>[false,true].map(active=>
    Object.entries(anatomyModel(frame,m,active)).map(([name,list])=>({id,name,balls:list.map(p=>({id,c:p.slice(0,3),r:p[3],cuts:[]}))}))));
  const box=bounds(models,view);
  box[1][1]+=(box[1][1]-box[0][1])*.12;
  return models.map(model=>url(renderPose('standing_close',320,220,null,view,model,box,true)));
}
export function motionPreview(key,measures,from){
  const path=movement(key,measures,from);
  if(['cut','still'].includes(path.mode))return {mode:path.mode,frames:[]};
  const models=Array.from({length:9},(_,i)=>path.frame(i/8)),view=(_,p)=>project(key,p),box=bounds(models,view);
  return {mode:path.mode,loads:loads(key,fittedRig(key,measures),measures),frames:models.map(model=>url(renderPose(key,480,310,null,view,model,box)))};
}

// Render incrementally. Only the compact images and measurements survive
// each iteration. A fixed camera makes a centimetre comparable across frames.
export async function sequencePreview(key,measures){
  const view=(_,p)=>project(key,p);
  const box=bounds([0,.29,.79].map(t=>cycleFrame(key,measures,t).model),view);
  const frames=[],samples=[];
  for(let i=0;i<24;i++){
    const phase=i/24,{model,depth,loads}=cycleFrame(key,measures,phase);
    frames.push(url(renderPose(key,560,358,null,view,model,box)));
    samples.push({phase,loads,depth:depth.map(({id,oral,length,estimated,estimatedPath,section,regions,region,total,depth,external,gap,excess,wall})=>
      ({id,oral,length,estimated,estimatedPath,section,regions,region,total,depth,external,gap,excess,wall:wall.map(({s,r,rest})=>[s,r,rest])}))});
    await new Promise(resolve=>setImmediate(resolve));
  }
  return {mode:'cycle',frames,samples};
}
