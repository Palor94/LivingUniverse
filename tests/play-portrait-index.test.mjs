import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {choosePortraitPack,portraitKey,PORTRAIT_METHOD,PORTRAIT_FILE,loadPortraitIndex} from '../app/play/portrait-index.mjs';
import {inspectPortrait} from '../ops/measure-play-portraits.mjs';
import {auditRows,localReport,summary} from '../ops/report-play-portraits.mjs';

const ref=(letter,role='face')=>({media_id:letter,role,sha256:letter.repeat(64)});
const figure=(letter,expression='alap',outfit='dressed')=>({sprite_id:letter,expression,outfit,sha256:letter.repeat(64)});
const key=r=>portraitKey('cid','rev',r);
function example(refs,pool=[]){
  const entries={};
  const mark=(r,data={})=>entries[key(r)]={state:'clear',confidence:.92,px:155,side:.04,scores:{},...data};
  for(const r of [...refs,...pool])mark(r);
  const tie=(a,b,n)=>{entries[key(a)].scores[key(b)]=n;entries[key(b)].scores[key(a)]=n;};
  const choose=(patch={})=>choosePortraitPack({cid:'cid',revision:'rev',refs,pool,entries,
    face:refs.find(r=>r.role==='face'),body:refs.find(r=>r.role==='body'),sprite:pool[0],...patch});
  return {entries,mark,tie,choose};
}
test('distinct agreeing portraits beat outliers and shared frames, never changing the source arrays',()=>{
  const [a,b,c]=['a','b','c'].map(k=>ref(k)),refs=Object.freeze([a,b,c]);
  const {choose,tie,mark}=example(refs);
  mark(b,{px:210});tie(a,b,.12);tie(a,c,.14);tie(b,c,.74);
  const p=choose();assert.equal(p.face,b);assert.equal(p.guidance.state,'supported');assert.equal(p.guidance.changed,true);
  assert.equal(choose({shared:new Set([b])}).face,a);
  assert.equal(choose({shared:new Set([b])}).guidance.state,'ambiguous');
  mark(b,{state:'multiple'});mark(a,{state:'none'});
  assert.equal(choose().face,c);assert.equal(choose().guidance.checked,1);
});
test('ties, lookalikes and conflicting parts do not count as corroboration',()=>{
  const a=ref('a'),b=ref('b'),s=figure('c');
  const {mark,tie,choose}=example([a,b],[s]);
  mark(b,{px:300});tie(a,b,.08);tie(b,s,.82);
  assert.equal(choose().face,a);assert.equal(choose().guidance.state,'ambiguous');
  mark(a,{other:.68});mark(b,{other:.7});tie(a,b,.71);
  assert.equal(choose().guidance.state,'ambiguous');
  mark(a,{state:'weak'});mark(b,{state:'none'});
  assert.equal(choose().guidance.state,'uncertain');
  mark(a,{state:'offline'});mark(b,{state:'unavailable'});
  assert.equal(choose().guidance.state,'unmeasured');
});
test('new crop, revision, owner, role, digest and sprite expression invalidate measurements',()=>{
  const a=ref('a'),s=figure('b'),{choose,tie}=example([a],[s]);
  tie(a,s,.78);assert.equal(choose().guidance.sprite,'matched');
  for(const patch of [{cid:'x'},{revision:'x'},{entries:null}])assert.equal(choose(patch).guidance.state,'unmeasured');
  for(const change of [{crop:{x:.5,y:0,w:.5,h:1}},{sha256:'f'.repeat(64)},{role:'body'},{reference_id:'crop2'}])
    assert.notEqual(key(a),key({...a,...change}));
  assert.notEqual(key(s),key({...s,expression:'mosoly'}));
  assert.equal(choose({pool:[],sprite:undefined}).guidance.state,'single');
});
test('only conflicting optional inputs are omitted and a faceless body stays eligible',()=>{
  const a=ref('a'),b=ref('b','body'),s=figure('c'),d=ref('d','body');
  const {mark,tie,choose}=example([a,b,d],[s]);
  mark(s,{other:.61});mark(b,{other:.54});mark(d,{state:'none'});tie(s,a,.09);tie(b,a,.1);
  const p=choose();assert.equal(p.body,d);assert.equal(p.sprite,null);
  assert.equal(p.guidance.sprite,'omitted');assert.equal(choose({refs:[a,b]}).guidance.body,'omitted');
  mark(b,{side:.8,other:.52});tie(b,a,.12);assert.equal(choose().body,b);
  mark(b,{state:'multiple'});assert.equal(choose().body,d);
});
test('a same-expression figure can improve the pack but never supplies an approved portrait or changes wardrobe',()=>{
  const a=figure('a'),b=figure('b'),c=figure('c','mosoly'),d=figure('d','nevet'),e=figure('e','alap','swimwear');
  const {choose,tie}=example([],[a,b,c,d,e]);
  tie(a,c,.15);tie(a,d,.22);tie(b,c,.72);tie(b,d,.8);tie(e,c,.99);tie(e,d,.99);
  const p=choose();assert.equal(p.sprite,b);assert.equal(p.guidance.state,'missing');assert.ok(!p.face);
  assert.equal(p.guidance.sprite,'consistent');assert.equal(p.guidance.figure_change,true);
  assert.equal(choose({pool:[a,b,c,e]}).sprite,a);
  assert.equal(choose({sprite:null}).sprite,null);
});
test('a default figure can veto a cosmetic change but cannot overrule agreeing portraits',()=>{
  const a=ref('a'),b=ref('b'),c=ref('c'),s=figure('d');
  const {tie,choose,mark}=example([a,b,c],[s]);
  mark(a,{px:120});mark(b,{px:350});tie(a,b,.62);tie(s,a,.71);tie(s,b,.51);
  assert.equal(choose().face,a);
  tie(c,b,.84);tie(c,a,.37);
  assert.equal(choose().face,b);
});
test('measured crowds are omitted if an eligible individual figure is present',()=>{
  const a=ref('a'),b=ref('b','body'),s=figure('c'),{mark,choose}=example([a,b],[s]);
  mark(a,{state:'multiple'});mark(b,{state:'multiple'});
  const p=choose();assert.equal(p.face,null);assert.equal(p.body,null);assert.equal(p.sprite,s);
  assert.equal(p.guidance.omitted_face,true);assert.equal(p.guidance.state,'ambiguous');
  assert.equal(choose({sprite:null}).face,a);
});
test('a second copy or crop of the same original is not an independent vote',()=>{
  const a=ref('a'),b={...a,reference_id:'crop2',crop:{x:0,y:0,w:.5,h:1}};
  const {tie,choose}=example([a,b]);tie(a,b,.97);assert.equal(choose().guidance.state,'single');
});

test('local report keeps held-out expression comparisons separate from portrait selection and escapes names',()=>{
  const a=ref('a'),b=ref('b'),s=figure('c','mosoly');
  const {tie,entries,mark}=example([a,b],[s]);
  mark(a,{px:64});mark(b,{px:251});tie(a,b,.72);tie(s,a,.69);tie(s,b,.45);
  const rows=auditRows([{id:'cid',revision:'rev',name:'A<script>unsafe()</script>',items:[a,b,s].map(ref=>({ref,solo:true}))}],entries);
  const counters=summary(rows);
  assert.equal(counters.changed,1);assert.equal(counters.changedOnly.worse,1);
  assert.equal(counters.checksWithoutPortrait.count,0);
  assert.ok(localReport(rows).includes('A&lt;script&gt;unsafe()&lt;/script&gt;'));
});
test('local scanner measures the crop alone, abstaining for absent, weak and multiple faces',async()=>{
  const f={score:.9,box:[0,0,50,62],kps:[[0,0],[4,0],[2,1],[0,2],[4,2]]};
  let faces=[];
  const engine={load:()=>({width:200,height:100,data:Buffer.alloc(60000)}),
    faces:({width,height})=>{assert.equal(width,100);assert.equal(height,100);return faces;},
    faceEmbedding:()=>[.1,.2]};
  const scan=()=>inspectPortrait(engine,null,{x:.5,y:0,w:.5,h:1});
  assert.equal((await scan()).state,'none');
  faces=[{...f,score:.51}];assert.equal((await scan()).state,'weak');
  faces=[f,f];assert.equal((await scan()).state,'multiple');
  faces=[f];assert.equal((await scan()).side,0);
});
test('missing, old, malformed or invalid index falls back with no ranking',async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),'lu-evidence-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const folder=path.join(dir,'portrait-audit');await mkdir(folder);
  const read=()=>loadPortraitIndex(dir);
  const write=obj=>writeFile(path.join(folder,PORTRAIT_FILE),JSON.stringify(obj));
  const {entries}=example([ref('a')]);
  assert.equal(await read(),null);
  await write({method:'old',entries});assert.equal(await read(),null);
  await write({method:PORTRAIT_METHOD,entries});assert.deepEqual(await read(),entries);
  entries[key(ref('a'))].confidence=1.1;await write({method:PORTRAIT_METHOD,entries});assert.equal(await read(),null);
  await writeFile(path.join(folder,PORTRAIT_FILE),'{');assert.equal(await read(),null);
});
