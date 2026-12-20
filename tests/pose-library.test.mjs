import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pairOf,pairFeatures,kmeans,proposeName} from '../app/pose-library.mjs';

// Owner 2026-12-01: positions learned from skeletons only. Synthetic skeletons, no models or pictures.
// A body as 17 COCO keypoints from its neck, pelvis, head and knee positions.
function body({neck,pelvis,head,knee}){
  const k=Array.from({length:17},()=>null),at=(i,p)=>{k[i]=[p[0],p[1],.9];};
  at(0,head);at(5,[neck[0]-6,neck[1]]);at(6,[neck[0]+6,neck[1]]);at(11,[pelvis[0]-5,pelvis[1]]);at(12,[pelvis[0]+5,pelvis[1]]);at(13,knee);at(14,knee);
  for(const i of [1,2,3,4,7,8,9,10,15,16])k[i]=[0,0,0];
  const xs=k.filter(p=>p[2]).map(p=>p[0]),ys=k.filter(p=>p[2]).map(p=>p[1]);
  return {score:.9,box:[Math.min(...xs)-5,Math.min(...ys)-5,Math.max(...xs)+5,Math.max(...ys)+5],keypoints:k};
}
// Lying on his back on a bed (face up), and another man lying on top of him (face down).
const bottom=body({head:[40,95],neck:[60,100],pelvis:[110,100],knee:[150,90]});
const top=body({head:[45,93],neck:[65,88],pelvis:[112,88],knee:[150,95]});
// One kneeling upright behind the other, who is on all fours.
const fours=body({head:[40,80],neck:[55,85],pelvis:[105,85],knee:[110,120]});
const behind=body({head:[120,30],neck:[120,45],pelvis:[118,90],knee:[130,120]});

test('two touching people become one pair; far apart people do not',()=>{
  assert.ok(pairOf({people:[bottom,top]}));
  const far=body({head:[900,100],neck:[920,100],pelvis:[970,100],knee:[1010,90]});
  assert.equal(pairOf({people:[bottom,far]}),null);
});

test('the description ignores where the pair is, how big it is and which way it faces',()=>{
  const a=pairFeatures(pairOf({people:[bottom,top]})).vector;
  const move=(p,dx,s)=>({...p,box:p.box.map((v,i)=>i%2?v*s:v*s+dx),keypoints:p.keypoints.map(k=>k&&[k[0]*s+dx,k[1]*s,k[2]])});
  const b=pairFeatures(pairOf({people:[move(bottom,300,2),move(top,300,2)]})).vector;
  a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<1e-3,'index '+i));
  const mirror=p=>({...p,box:[1000-p.box[2],p.box[1],1000-p.box[0],p.box[3]],keypoints:p.keypoints.map(k=>k&&[1000-k[0],k[1],k[2]])});
  const c=pairFeatures(pairOf({people:[mirror(bottom),mirror(top)]})).vector;
  a.forEach((x,i)=>assert.ok(Math.abs(x-c[i])<1e-3,'mirrored index '+i));
});

test('grouping separates different arrangements, and first-guess names are sensible',()=>{
  const lying=pairFeatures(pairOf({people:[bottom,top]})).vector,kneel=pairFeatures(pairOf({people:[fours,behind]})).vector;
  const jitter=(v,j)=>v.map((x,i)=>x+((i*7+j*3)%5-2)*.01);
  const vectors=[...[0,1,2,3].map(j=>jitter(lying,j)),...[0,1,2,3].map(j=>jitter(kneel,j))];
  const {labels}=kmeans(vectors,2);
  assert.equal(new Set(labels.slice(0,4)).size,1);assert.equal(new Set(labels.slice(4)).size,1);assert.notEqual(labels[0],labels[4]);
  assert.equal(proposeName(lying),'misszionárius / egymáson');
  assert.deepEqual(kmeans(vectors,2).labels,kmeans(vectors,2).labels,'the same data gives the same groups');
});

test('stored stick figures rebuild the same description (no picture needs reading again)',async()=>{
  const {pairFromSketch}=await import('../app/pose-library.mjs');
  const f=pairFeatures(pairOf({people:[bottom,top]}));
  const again=pairFeatures(pairFromSketch(f.sketch)).vector;
  f.vector.forEach((x,i)=>assert.ok(Math.abs(x-again[i])<.02,'index '+i+': '+x+' vs '+again[i]));
});

test('the tracked act picks the learned position, and the guide names who gives and who receives',async()=>{
  const {wantedPosition,rolesOf,guideFor,positionKey}=await import('../app/pose-library.mjs');
  const body={people:[{id:'p',posture:'négykézláb'},{id:'t',posture:'térdel'}],acts:[{by:'t',to:'p',act:'behatol'}]};
  assert.deepEqual(wantedPosition(body),{key:'doggy',kind:'penetration',giver:'t',receiver:'p'});
  assert.equal(wantedPosition({people:[{id:'p',posture:'hanyatt fekszik'}],acts:[{by:'t',to:'p',act:'behatol'}]}).key,'missionary');
  assert.equal(wantedPosition({people:[{id:'p',posture:'áll'},{id:'t',posture:'térdel'}],acts:[{by:'t',to:'p',act:'szop'}]}).key,'oral_standing');
  assert.equal(wantedPosition({acts:[]}),null);
  // 2026-12-06: the tracker wrote "végbél"; the doggy guide must still be found.
  assert.equal(wantedPosition({...body,acts:[{by:'t',to:'p',act:'behatol',with:'pénisz',target:'végbél'}]})?.key,'doggy');
  assert.equal(wantedPosition({...body,acts:[{by:'t',to:'p',act:'behatol',with:'pénisz',target:'száj'}]}),null);
  assert.equal(positionKey('Kutyapóz'),'doggy');assert.equal(positionKey('lovaglás'),'riding');assert.equal(positionKey('orális, állva / térdelve'),'oral_standing');
  // The man on all fours receives; the one kneeling behind him gives.
  const sketch=pairFeatures(pairOf({people:[fours,behind]})).sketch,roles=rolesOf(sketch,'penetration');
  const lower=sketch[0][0][1]>sketch[1][0][1]?0:1;assert.equal(roles[1],lower,'the receiver is the lower man');
  const g=guideFor({key:'doggy',kind:'penetration',giver:'t',receiver:'p'},[{id:1,size:5,proposed_name:'állva',examples:[{sketch}]},{id:2,size:4,owner_name:'kutyapóz',examples:[null,{sketch:[[null],[null]]},{sketch}]}],{t:'Teszt',p:'Palor'});
  assert.equal(g.position.group,2);assert.equal(g.labels[roles[1]],'Palor');assert.equal(g.labels[roles[0]],'Teszt');assert.match(g.svg,/<svg[^]*Palor[^]*<\/svg>|<svg[^]*Teszt[^]*<\/svg>/);
  assert.equal(guideFor({key:'riding',kind:'penetration',giver:'t',receiver:'p'},[{id:2,size:4,owner_name:'kutyapóz',examples:[{sketch}]}],{}),null,'nothing learned fits: no guide');
});

test('pose guides honor reciprocal actions, corrections and relative standing direction',async()=>{
  const {wantedPosition,guideFor}=await import('../app/pose-library.mjs');
  const act={act:'behatol',by:'one',to:'two'};
  const people=[{id:'one',posture:'áll'},{id:'two',posture:'áll'}];
  assert.equal(wantedPosition({acts:[act],people}),null);
  const behind=people.map((p,i)=>i===0?{...p,relative:'mögötte'}:p);
  assert.equal(wantedPosition({acts:[act],people:behind}).key,'standing_behind');
  for(const tool of ['ujj','játékszer'])assert.equal(wantedPosition({acts:[{...act,with:tool}],people:behind}),null);
  assert.equal(wantedPosition({acts:[act],people:behind,owner:{text:'A helyzet megváltozott.'}}),null);
  const both=wantedPosition({acts:[{...act,act:'szop'},{act:'szop',by:'two',to:'one'}],people});
  assert.equal(both.key,'sixty_nine');
  assert.equal(guideFor(both,[],{one:'Egy'}),null);
});

test('a standing label does not turn a kneeling skeleton into a standing guide',async()=>{
  const {guideFor}=await import('../app/pose-library.mjs');
  const legs=(person,left,right)=>({...person,keypoints:person.keypoints.map((k,i)=>i===15?[...left,.9]:i===16?[...right,.9]:k)});
  const upright=body({head:[85,28],neck:[90,42],pelvis:[92,82],knee:[90,104]});
  const leaning=body({head:[140,52],neck:[129,63],pelvis:[108,85],knee:[104,106]});
  const sketch=(a,b)=>pairFeatures(pairOf({people:[a,b]})).sketch;
  const kneeling=sketch(legs(upright,[68,107],[66,108]),legs(leaning,[83,109],[81,108]));
  const standing=sketch(legs(upright,[88,135],[95,134]),legs(leaning,[102,133],[108,133]));
  const want={key:'standing_behind',kind:'penetration',giver:'a',receiver:'b'};
  const select=examples=>guideFor(want,[{id:1,size:2,proposed_name:'állva hátulról',examples:examples.map(sketch=>({sketch}))}],{a:'A',b:'B'});
  assert.equal(select([kneeling]),null);
  assert.deepEqual(select([kneeling,standing]).sketch,standing);
});

test('name labels fit the guide when a long name is near the edge',async()=>{
  const {guideSVG}=await import('../app/pose-library.mjs');
  const sketch=pairFeatures(pairOf({people:[bottom,top]})).sketch;
  const svg=guideSVG(sketch,{width:480,height:240,labels:['Hosszú többtagú szereplőnév','B']});
  assert.match(svg,/viewBox="0 0 480 240"/);
  const boxes=[...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="middle" textLength="([\d.]+)"/g)].map(m=>m.slice(1).map(Number));
  assert.equal(boxes.length,2);
  for(const [x,y,length] of boxes){assert.ok(x-length/2>=9.9&&x+length/2<=470.1);assert.ok(y>=32&&y<=232);}
});
