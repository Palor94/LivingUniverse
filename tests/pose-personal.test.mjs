import test from 'node:test';
import assert from 'node:assert/strict';
import {measurements,poseMeasures} from '../app/pose-measures.mjs';
import {spaces} from '../app/pose-space.mjs';
import {fittedRig} from '../app/pose-fit.mjs';
import {swept,contactPlanes} from '../app/pose-physics.mjs';
import {movement} from '../app/pose-motion.mjs';
import {motionPreview,detailViews,dimensions,fitNote} from '../app/pose-preview.mjs';
import {anatomyModel,links} from '../app/pose-anatomy.mjs';
import {livingWorld} from './helpers/living-world.mjs';

const sizes=[{height:166,shoulder:43,waist:74,erect:16},{height:198,chest:115,waist:101,shoulder:55}];
test('local profile dimensions use creator facts, units, ranges and stable IDs without leaking prose',()=>{
  const values={anatomy:{kind:'fact',visibility:'creator',value:'Titkos. Magasság 1,82 m. Pénisz mereven 17–19 cm, ernyedten 8 cm. Pénisz kerülete 13 cm. Makk átmérője 41 mm. Körülmetéletlen, balra ívelt. [Javaslat] Herehossz 7 cm.'},
    appearance_summary:{kind:'fact',visibility:'public',value:'175 cm magas. Derék 86 cm.'},
    appearance_detail:{kind:'hypothesis',visibility:'creator',value:'Vállszélesség 65 cm.'},
    secrets:{kind:'fact',visibility:'creator',value:'Másik férfi herehossza 8 cm.'}};
  const one=(sql,id)=>sql.includes('application_settings')?(id==='ghost:character:a'?{value:JSON.stringify({values})}:null):{appearance:'180 cm'};
  const m=poseMeasures(one,'a');
  assert.deepEqual(m,{height:182,erect:18,resting:8,girth:13,diameter:13/Math.PI,glans:4.1,cut:false,curve:'balra',waist:86});
  assert.equal(poseMeasures(one,'b').height,180);
  assert.ok(!dimensions(m).join('').includes('Titkos'));
  assert.deepEqual(measurements(['Ismeretlen.']),{});
});
test('the rig changes stature while the authored template remains immutable',()=>{
  const old=JSON.stringify(spaces.standing_close);
  const pair=fittedRig('standing_close',sizes);
  assert.ok(pair[1].points[0][2]-pair[0].points[0][2]>20);
  assert.equal(JSON.stringify(spaces.standing_close),old);
  assert.equal(links('sixty_nine',spaces.sixty_nine,sizes).length,2);
  assert.ok(fitNote('spooning',[{erect:2},{}]));
});
test('separate local anatomy states, curvature, foreskin and testis dimensions',()=>{
  const f={root:[0,0,0],front:[1,0,0],right:[0,1,0],up:[0,0,1]};
  const a=anatomyModel(f,{erect:19,cut:false,curve:'balra',testis:5},true);
  const b=anatomyModel(f,{resting:7,cut:true,testis:3},false);
  assert.ok(a.shaft.length>b.shaft.length&&a.shaft.some(p=>p[1]<0));
  assert.ok(a.fold.length&&!b.fold.length&&a.testes[0][3]>b.testes[0][3]);
  assert.equal(detailViews(sizes).length,4);
});
test('moving solids detect a between-frame crossing and changing radii',()=>{
  const b=(x,y=0,r=1)=>({c:[x,y,0],r});
  assert.ok(swept(b(-10),b(10),b(0),b(0)));
  assert.ok(!swept(b(-10,3),b(10,3),b(0),b(0)));
  assert.ok(swept(b(-10,3),b(10,3,5),b(0),b(0)));
});
test('compressed surfaces share a separating plane and the softer side yields more',()=>{
  const a={c:[0,0,4],r:3,pad:.8,cuts:[]},b={c:[5,0,4],r:3,pad:.2,cuts:[]};
  contactPlanes([{id:0,name:'hip',balls:[a]},{id:1,name:'hand0',balls:[b]}]);
  assert.equal(a.cuts[0][1],-b.cuts[0][1]);assert.equal(a.cuts[0][1],2.2);
});
test('all fitted pairs retain finite clipped surfaces during movement',()=>{
  for(const key of Object.keys(spaces)){
    const path=movement(key,sizes);
    assert.equal(path.mode,'breath',key);
    const model=path.frame(.5);
    for(const g of model)for(const b of g.balls){
      assert.ok(b.c.every(Number.isFinite)&&b.r>0);
      assert.ok(b.cuts.every(([n,h])=>n.every(Number.isFinite)&&Number.isFinite(h)));
    }
    if(key==='riding')assert.ok(model.some(g=>g.name==='shaft'&&g.balls.length));
  }
  assert.equal(movement('reverse_riding',sizes,'riding').mode,'cut');
  const result=motionPreview('standing_close',sizes);
  assert.equal(result.frames.length,9);assert.notEqual(result.frames[0],result.frames[8]);
});
test('Play serves the motion preview locally and rejects stale requests',async t=>{
  const w=await livingWorld(t),v=await w.start('in_person','Szia!');
  const url='/api/play/conversations/'+v.id+'?poses=1',menu=await w.call(url);
  assert.equal(menu.details.length,4);
  const motion=url+'&motion=seated_close&revision=';
  await assert.rejects(w.call(motion+'old'));
  assert.equal((await w.call(motion+menu.revision)).frames.length,9);
});
