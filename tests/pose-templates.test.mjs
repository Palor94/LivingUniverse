import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {poses,applyPose,posePair} from '../app/pose-templates.mjs';
import {wantedPosition} from '../app/pose-library.mjs';
import {createPoseGuides} from '../app/pose-guides.mjs';
import {commitBody} from '../app/play/body-tracker.mjs';
import {livingWorld} from './helpers/living-world.mjs';

const cast=[{id:'a',name:'Teszt Ábel'},{id:'b',name:'Teszt Béla'}];
const act={by:'b',to:'a',act:'behatol'};
test('diagrams have distinct keys, two skeletons and anatomically assigned roles',()=>{
  assert.equal(new Set(poses.map(p=>p.key)).size,poses.length);
  for(const p of poses){
    assert.equal(p.sketch.length,2);
    for(const s of p.sketch){assert.equal(s.length,17);assert.ok(s.every(j=>!j||j.every(Number.isFinite)));}
  }
  const body=applyPose({acts:[act]},cast,'reverse_riding','now');
  assert.deepEqual(body.acts,[act]);
  assert.deepEqual(wantedPosition(body),{key:'reverse_riding',kind:'penetration',giver:'b',receiver:'a',manual:true});
  const unchanged=commitBody(body,{people:[{name:'Teszt Ábel',hands:'ölben',quote:'az ölembe'}]},{cast,evidence:['az ölembe']});
  assert.equal(unchanged.template,'reverse_riding');
  assert.equal(commitBody(unchanged,{acts:[]},{cast}).template,undefined);
  assert.throws(()=>applyPose({acts:[act]},cast,'oral_seated','now'));
  assert.equal(posePair({acts:[{...act,target:'száj'}]},['a','b']),null);
  assert.equal(posePair({owner:{text:'kézi javítás'}},['a','b']),null);
});
test('an explicitly selected guide works without a learned library and labels the right men',async t=>{
  const dir=await mkdtemp(path.join(os.tmpdir(),'lu-pose-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const guides=createPoseGuides({dataDir:dir,file:path.join(dir,'missing'),render:async svg=>Buffer.from(svg)});
  const g=await guides.guide(applyPose({acts:[act]},cast,'prone','now'),{a:'Ábel',b:'Béla'});
  assert.deepEqual(g.labels,['Béla','Ábel']);assert.equal(g.position.method,'articulated-cycle-v5');
  assert.equal(g.position.library,null);
});
test('gallery selection changes the picture and rejects a stale selection',async t=>{
  const w=await livingWorld(t),v=await w.start('in_person','Szia!');
  const url='/api/play/conversations/'+v.id,menu=await w.call(url+'?poses=1');
  assert.ok(menu.items.some(p=>p.key==='seated_close'&&p.available));
  assert.ok(!menu.items.find(p=>p.key==='prone').available);
  const result=await w.call(url+'/body',{pose:'seated_close',revision:menu.revision});
  assert.match(result.picture_description,/Egymás felé fordulva/);
  assert.equal(result.body.people.length,2);
  await assert.rejects(w.call(url+'/body',{pose:'standing_close',revision:menu.revision}));
});
import {renderPose} from '../app/pose-render.mjs';
import {spaces} from '../app/pose-space.mjs';

test('paired figures resolve overlapping limbs by depth across the entire gallery',()=>{
  for(const {key} of poses){
    const [a,b,both]=[0,1,null].map(i=>renderPose(key,240,160,i));
    const front=new Set();
    assert.ok(both.owner.includes(0)&&both.owner.includes(1),key);
    for(let i=0;i<both.owner.length;i++){
      if(a.owner[i]<0||b.owner[i]<0||a.depth[i]===b.depth[i])continue;
      assert.equal(both.owner[i],a.depth[i]>b.depth[i]?0:1,key);
      front.add(both.owner[i]);
    }
    if(['standing_close','missionary','spooning','riding','reverse_riding','seated_lap'].includes(key))
      assert.equal(front.size,2,key);
    if(['riding','reverse_riding','seated_lap'].includes(key)){
      const [base,upper]=spaces[key].map(m=>m.points);
      const sides=[base[11][1],base[12][1]].sort((x,y)=>x-y);
      const knees=[upper[13][1],upper[14][1]].sort((x,y)=>x-y);
      assert.ok(knees[0]<sides[0]&&knees[1]>sides[1],key);
    }
  }
});
