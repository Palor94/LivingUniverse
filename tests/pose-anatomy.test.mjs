import test from 'node:test';
import assert from 'node:assert/strict';
import {spaces} from '../app/pose-space.mjs';
import {poses} from '../app/pose-templates.mjs';
import {parts,gap,violations} from './helpers/pose-geometry.mjs';
import {contacts,floorGroups} from './helpers/pose-contacts.mjs';

const delta=(p,q)=>p.map((x,i)=>x-q[i]);
const length=v=>Math.hypot(...v);
function angle(a,b,c){
  const u=delta(a,b),v=delta(c,b);
  return Math.acos(u.reduce((s,x,i)=>s+x*v[i],0)/(length(u)*length(v)))*180/Math.PI;
}
const within=(v,lo,hi,label)=>assert.ok(v>=lo&&v<=hi,label+' = '+v);
// One millimetre is below drawing resolution. It applies only to gaps.
// Overlaps between distinct surfaces are always rejected.
const contactCM=.1;
for(const {key} of poses)test(key+' — volume, contacts, support and joint ranges',()=>{
  const pair=spaces[key],ps=parts(pair);
  const select=(id,names)=>ps.filter(a=>a.id===id&&names.split(' ').includes(a.name));
  const hits=violations(ps);
  assert.deepEqual(hits.map(({a,b,d})=>[a.id,a.name,b.id,b.name,d]),[]);
  for(const a of ps)assert.ok(a.low[2]>=0,a.name+' below support plane');
  for(const [id,x,y] of contacts[key]){
    const distances=select(id,x).flatMap(a=>select(1-id,y).map(b=>gap(a,b).d));
    within(Math.min(...distances),0,contactCM,x+' / '+y);
  }
  if(key==='side_rest')for(const a of ps.filter(p=>!p.id))for(const b of ps.filter(p=>p.id))
    assert.equal(gap(a,b,contactCM),null,'independent resting positions');
  for(const [id,{points:p}] of pair.entries()){
    for(const group of floorGroups(key,id)){
      const z=group.startsWith('knee')?select(id,'thigh'+group.at(-1))[0].balls.at(-1):null;
      const height=z?z[2]-z[3]:Math.min(...select(id,group).map(a=>a.low[2]));
      within(height,0,contactCM,'support '+id+' '+group);
    }
    for(const i of [0,1]){
      for(const [a,b,lo,hi] of [[5,7,27,34],[7,9,24,32],[11,13,38,47],[13,15,38,47],[15,17,14,20]])
        within(length(delta(p[a+i],p[b+i])),lo,hi,'segment '+(a+i));
      within(angle(p[5+i],p[7+i],p[9+i]),25,180,'elbow');
      within(angle(p[11+i],p[13+i],p[15+i]),30,180,'knee');
      within(angle(p[13+i],p[15+i],p[17+i]),65,180,'ankle');
    }
  }
});

