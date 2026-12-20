import {projected} from './pose-space.mjs';
const rows=[
  ['standing_close','Szemben állva','close','áll','áll'],
  ['seated_close','Egymás felé fordulva, ülve','close','ül','ül'],
  ['side_rest','Egymás mellett pihenve','rest','oldalt fekszik','oldalt fekszik'],
  ['missionary','Misszionárius','penetration','térdel','hanyatt fekszik'],
  ['doggy','Térdelve hátulról','penetration','térdel','négykézláb'],
  ['standing_behind','Állva hátulról','penetration','áll','előrehajol'],
  ['spooning','Oldalt, kanálban','penetration','oldalt fekszik','oldalt fekszik'],
  ['riding','Lovaglás szemben','penetration','hanyatt fekszik','ül'],
  ['reverse_riding','Fordított lovaglás','penetration','hanyatt fekszik','ül'],
  ['seated_lap','Ölben, szemben','penetration','ül','ül'],
  ['prone','Hason fekve, egymáson','penetration','hason fekszik','hason fekszik'],
  ['oral_standing','Állva és térdelve','oral','térdel','áll'],
  ['oral_seated','Ülve és térdelve','oral','térdel','ül'],
  ['oral_lying','Fekve és föléhajolva','oral','térdel','hanyatt fekszik'],
  ['sixty_nine','Kölcsönösen, fejjel egymás lábánál','mutual','hason fekszik','hanyatt fekszik']
];
export const poses=rows.map(([key,name,kind,first,second])=>({key,name,kind,postures:[first,second],sketch:projected(key)}));
export function posePair(body,ids){
  if(ids.length!==2||ids[0]===ids[1]||body?.owner?.text)return null;
  const acts=body?.acts||[];
  if(acts.some(a=>!ids.includes(a.by)||!ids.includes(a.to)))return null;
  const main=acts.filter(a=>['behatol','szop'].includes(a.act));
  if(!main.length)return acts.every(a=>['csókol','simogat'].includes(a.act))?{ids,kind:acts.length?'close':'rest'}:null;
  const a=main[0];
  if(a.by===a.to)return null;
  if(main.length===2&&main.every(x=>x.act==='szop')&&main[1].by===a.to&&main[1].to===a.by)return {ids:[a.by,a.to],kind:'mutual'};
  if(main.length!==1||a.act==='behatol'&&((a.with&&a.with!=='pénisz')||(a.target&&!/^(ánusz|végbél|segg(lyuk)?|fenék|lyuk)$/iu.test(a.target.trim()))))return null;
  return {ids:[a.by,a.to],kind:a.act==='szop'?'oral':'penetration'};
}
export const compatible=(pose,pair)=>!!pair&&(pose.kind===pair.kind||pair.kind==='rest'&&pose.kind==='close');
export function applyPose(body,cast,key,at){
  const pair=posePair(body,cast.map(c=>c.id)),pose=poses.find(p=>p.key===key);
  if(!pose||!compatible(pose,pair))throw Object.assign(Error('Ez a póz nem illik a most rögzített helyzethez.'),{status:409});
  const people=pair.ids.map((id,i)=>({id,name:cast.find(c=>c.id===id).name,posture:pose.postures[i],relative:'',where:'',legs:'',hands:''}));
  return {v:1,position:pose.name,template:key,people,acts:body?.acts||[],owner:null,updated_at:at};
}
