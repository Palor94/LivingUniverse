import test from 'node:test';
import assert from 'node:assert/strict';
import {spaces} from '../app/pose-space.mjs';
import {arc,along,depthModel} from '../app/pose-internal.mjs';
import {firstHit,cycleRig} from '../app/pose-cycle.mjs';
import {loads,reactions} from '../app/pose-load.mjs';
import {measurements} from '../app/pose-measures.mjs';
import {sequencePreview} from '../app/pose-preview.mjs';
import {poseSVG} from '../app/pose-render.mjs';
import {livingWorld} from './helpers/living-world.mjs';
const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
const sizes=[{height:166,weight:64,erect:16,curve:'balra'},{height:198,weight:102,erect:18}];
test('profile dimensions and mass use separate units and explicit labels',()=>{
  assert.deepEqual(measurements(['Testtömeg 78–82 kg. Anális csatorna hossza 38 mm. Végbél hossza 14 cm. Szájüreg hossza 8 cm.']),
    {weight:80,canalLength:3.8,rectalLength:14,mouthLength:8});
});
test('length follows the curved centreline and clips at both boundaries',()=>{
  const p=[[0,0,0],[3,0,0],[3,4,0]];
  near(arc(p),7);assert.deepEqual(along(p,5),[3,2,0]);
  const pair=spaces.riding;
  const [short]=depthModel('riding',pair,[{erect:2},{}]);
  assert.equal(short.depth,0);assert.ok(short.gap>0);
  const [long]=depthModel('riding',pair,[{erect:40},{canalLength:4,rectalLength:11}]);
  near(long.depth,15);near(arc(long.path),15);assert.ok(long.excess>0);
  assert.deepEqual(long.tip,long.path.at(-1));
  assert.ok(long.wall.some(x=>x.r>x.rest));
});
test('mutual contact uses separate lengths, receiver paths and tips',()=>{
  const d=depthModel('sixty_nine',spaces.sixty_nine,[{erect:11,mouthLength:6},{erect:17,mouthLength:9}]);
  assert.deepEqual(d.map(x=>x.regions[0].end),[9,6]);
  assert.deepEqual(d.map(x=>x.length),[11,17]);assert.notDeepEqual(d[0].tip,d[1].tip);
});
test('sweep stops at first crossing even with disjoint endpoints',()=>{
  near(firstHit([-10,0,0],[20,0,0],2),.4);
  near(firstHit([-10,3,0],[20,0,0],2),1);
});
test('support reactions conserve mass, report imbalance and transfer partner load exactly once',()=>{
  const r=reactions([2,0,0],[[0,0,0],[8,0,0]]);
  near(r.shares[0],.75,.001);assert.ok(reactions([12,0,0],[[0,0,0],[8,0,0]]).error>3.9);
  const w=loads('seated_lap',cycleRig('seated_lap',sizes,0),sizes);
  assert.ok(w[1].distribution.Partner>0);near(w[0].total,64+w[1].distribution.Partner);
});
test('all cycles close without drift, maintain length accounting and conserve external reactions',()=>{
  for(const key of Object.keys(spaces)){
    if(!depthModel(key,spaces[key],sizes).length)continue;
    assert.deepEqual(cycleRig(key,sizes,0),cycleRig(key,sizes,1),key);
    const depths=[];
    for(const t of [0,.12,.29,.46,.58,.79,.93]){
      const pair=cycleRig(key,sizes,t),d=depthModel(key,pair,sizes);
      const rest=cycleRig(key,sizes,0);
      for(const [id,man] of pair.entries())for(const j of [5,6,7,8,11,12,13,14,15,16]){
        const len=p=>Math.hypot(...p[j].map((x,i)=>x-p[j+2][i]));
        assert.ok(Math.abs(len(man.points)/len(rest[id].points)-1)<=.025001,key);
      }
      for(const x of d){
        near(x.external-x.gap+x.depth+x.excess,x.length);
        assert.ok(x.depth>=0&&x.depth<=x.total);
      }
      depths.push(d[0].depth);
      const w=loads(key,pair,sizes);
      const ground=w.flatMap(x=>Object.entries(x.distribution)).reduce((s,[k,n])=>s+(k==='Partner'?0:n),0);
      near(ground,166);
    }
    assert.ok(Math.max(...depths)-Math.min(...depths)>.05,key);
  }
});
test('motion preview and picture guide change with the selected phase',async()=>{
  const r=await sequencePreview('riding',sizes);
  assert.equal(r.frames.length,24);assert.equal(r.samples.length,24);
  assert.notEqual(r.frames[0],r.frames[7]);assert.notEqual(r.samples[0].depth[0].depth,r.samples[7].depth[0].depth);
  assert.notEqual(poseSVG('riding',[],sizes,0),poseSVG('riding',[],sizes,7/24));
});
test('a phase is saved only for a compatible live pose and can be reopened',async t=>{
  const w=await livingWorld(t),v=await w.start('in_person','Szia!');
  const url='/api/play/conversations/'+v.id;
  w.app.db.prepare("UPDATE play_conversations SET memo_json=json_set(coalesce(memo_json,'{}'),'$.body',json(?)) WHERE id=?")
    .run(JSON.stringify({acts:[{by:w.palor.id,to:w.a.id,act:'behatol'}]}),v.id);
  const menu=await w.call(url+'?poses=1'),revision=menu.revision;
  await assert.rejects(w.call(url+'/body',{pose:'riding',phase:2,revision}));
  const saved=await w.call(url+'/body',{pose:'riding',phase:7/24,revision});
  near(saved.body.phase,7/24);near((await w.call(url+'?poses=1')).phase,7/24);
  await assert.rejects(w.call(url+'/body',{pose:'riding',phase:0,revision}));
});
