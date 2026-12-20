import {labelledPoseSVG,poseSVG,renderPose} from './pose-render.mjs';
import {poseSurface} from './pose-surface.mjs';

// The gallery's standing and seated rigs include contact. A conversation
// without contact needs two independent figures on the same ground plane.
// As in the gallery, defaults here only affect the drawing.
function actor(id,seated,beside,spacing,m){
  const scale=(m.height??180)/180,sign=id?-1:1;
  const ratio=(n,base)=>n?Math.min(1.45,Math.max(.65,n/base)):scale;
  const shoulder=19*ratio(m.shoulder,52),hip=13*ratio(m.hip,96);
  const width={chest:ratio(m.chest,101),waist:ratio(m.waist,84),hip:hip/13,thigh:ratio(m.thigh,59),arm:ratio(m.arm,39)};
  const arm=Math.max(shoulder+4*scale,hip+9*scale,17*width.waist+6*scale);
  const origin=sign*-spacing/2,seat=seated?54:92;
  const point=(forward,side,z)=>beside?[origin+side,forward*scale,z*scale]:[origin+sign*forward*scale,sign*side,z*scale];
  const points=[point(2,0,seat+76),null,null,null,null];
  for(const s of [-1,1]){
    const j=s===-1?0:1;
    points[5+j]=point(0,s*shoulder,seat+52);
    points[7+j]=point(seated?4:-2,s*arm,seat+22);
    points[9+j]=point(seated?28:6,s*(seated?hip:arm),seated?seat+13:seat-4);
    points[11+j]=point(0,s*hip,seat);
    points[13+j]=point(seated?42:3,s*(hip+2*scale),49);
    points[15+j]=point(seated?45:0,s*(hip+3*scale),6);
    points[17+j]=point(seated?62:17,s*(hip+5*scale),4);
  }
  const face=beside?[0,1,0]:[sign,0,0];
  return Object.values(poseSurface({points,scale,width,face})).map(part=>({
    balls:part.map(([x,y,z,r])=>({id,c:[x,y,z],r,cuts:[]}))
  }));
}

export function conversationGuide(body,ids,names,measures){
  if(body?.owner?.text||body?.template||ids.length!==2||ids.some(id=>!names[id]))return null;
  const people=ids.map(id=>{
    const p=body?.people?.find(person=>person.id===id);
    return {...p,...body?.spatial?.[id]};
  });
  if(people.some(p=>p.to&&!ids.includes(p.to)||p.orientation==='háttal'||p.distance==='távol'))return null;
  const relations=new Set(people.flatMap(p=>[p.relative,p.orientation]).filter(Boolean));
  if(relations.size!==1||!['szemben','mellette'].some(r=>relations.has(r)))return null;
  const beside=relations.has('mellette');
  const labels=ids.map(id=>names[id]),sizes=ids.map(id=>measures[id]||{});
  const acts=body?.acts||[];
  const same=pose=>people.every(p=>p.posture===pose);
  let key,svg;
  if(acts.length){
    if(beside||acts.some(a=>a.by===a.to))return null;
    if(same('áll')&&acts.every(a=>a.act==='csókol'&&(!a.target||a.target==='száj')))key='standing_close';
    else if(same('ül')&&acts.every(a=>a.act==='simogat'&&a.target==='kéz'))key='seated_close';
    else return null;
  }else if(same('oldalt fekszik')&&beside)key='side_rest';
  else{
    if(people.some(p=>!['ül','áll'].includes(p.posture)||p.left_id||p.right_id))return null;
    const seated=people.map(p=>p.posture==='ül'),meanScale=sizes.reduce((a,m)=>a+(m.height??180),0)/360;
    // Keep neutral feet clear even for a seated/standing pair.
    const gap=people.some(p=>p.distance==='közel')?22:47;
    const spacing=beside?2*Math.max(...sizes.map(m=>Math.max(32,(m.shoulder??52)*.65)))*meanScale+gap:
      sizes.reduce((n,m,i)=>n+(seated[i]?67:22)*(m.height??180)/180,gap);
    const model=sizes.flatMap((m,i)=>actor(i,seated[i],beside,spacing,m));
    key=['conversation',beside?'beside':'facing',...seated.map(s=>s?'seated':'standing')].join('_');
    const view=(_, [x,y,z])=>[.94*x+.34*y,.16*y-z,.94*y-.34*x+.16*z];
    svg=labelledPoseSVG(renderPose(key,720,460,null,view,model).bytes.toString('base64'),labels);
  }
  return {labels,svg:svg||poseSVG(key,labels,sizes),
    position:{key,manual:false,group:null,method:'conversation-staging-v1',name:'Beszélgetés',named:false}};
}
