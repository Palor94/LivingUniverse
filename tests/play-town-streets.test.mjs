import test from 'node:test';
import assert from 'node:assert/strict';
import {regionPositions,streetPlan,routeBetween,townMapSvg} from '../app/public/play-town-map.js';

const town={id:'town',name:'Town'};
const pinsFor=ids=>ids.map(id=>({id,name:id,kind:'home'}));
const planFor=positions=>streetPlan(town,pinsFor(Object.keys(positions)),{positions});

test('street points match rendered pins with mixed saved and automatic placement',()=>{
  const pins=pinsFor(['a','b','c']);
  for(const extra of [{},{image:'day',night_image:'night',height:440},
    {night_image:'night',slot:3,height:900}]){
    const input={...extra,positions:{a:[110,77],hidden:[500,340]}};
    const plan=streetPlan(town,pins,input);
    const svg=townMapSvg({town,pins,saved:input.positions,image:plan.image,nightImage:plan.nightImage,
      height:extra.height,slot:extra.slot??1,esc:String,ariaLabel:'Town'});
    assert.equal(plan.height,extra.height||720);
    assert.equal(plan.image,extra.image||null);
    assert.equal(plan.nightImage,extra.night_image||null);
    assert.deepEqual(plan.points.get('a'),[110,77]);
    assert.equal(plan.points.has('hidden'),false);
    for(const [id,[x,y]] of plan.points)
      assert.ok(svg.includes('data-town-pin="'+id+'" transform="translate('+x+','+y+')"'));
  }
});

test('unpainted countryside defaults keep saved edits and leave the source untouched',()=>{
  const region={...town,region:true},pins=pinsFor(['Tó','Erdei parkoló','Erdő','Hegy','Kiránduló hely']);
  const positions=Object.freeze({'Erdő':[120,75]});
  const saved=regionPositions(region,pins,{positions});
  assert.deepEqual(saved,{'Tó':[864,403],'Erdei parkoló':[720,288],'Erdő':[120,75],'Hegy':[288,144],'Kiránduló hely':[168,274]});
  assert.deepEqual(Object.fromEntries(streetPlan(region,pins,{positions}).points),saved);
  saved['Erdő'][0]=999;
  assert.deepEqual(positions['Erdő'],[120,75]);
  assert.deepEqual(regionPositions(region,pins,{positions,image:'painted'}),positions);
  assert.deepEqual(regionPositions(town,pins,{positions}),positions);
});

test('relative neighbours retain a square loop, omit diagonals and break ties reproducibly',()=>{
  const positions={d:[0,10],a:[0,0],c:[10,10],b:[10,0]};
  const plan=planFor(positions);
  assert.deepEqual(plan.near.get('a'),['b','d']);
  assert.deepEqual(plan.near.get('b'),['a','c']);
  assert.deepEqual(planFor(Object.fromEntries(Object.entries(positions).reverse())).near,plan.near);
  assert.deepEqual(routeBetween(plan,'a','c'),['a','b','c']);
  assert.deepEqual(routeBetween(plan,'c','a'),['c','b','a']);
});

test('walks minimize distance even when a shorter walk has more stops',()=>{
  const points=new Map(Object.entries({a:[0,0],b:[1,0],c:[2,0],d:[3,0],e:[1,4]}));
  const near=new Map(Object.entries({a:['e','b'],b:['a','c'],c:['b','d'],d:['c','e'],e:['a','d']}));
  assert.deepEqual(routeBetween({points,near},'a','d'),['a','b','c','d']);
  near.set('a',[]);
  assert.deepEqual(routeBetween({points,near},'a','d'),[]);
});

test('empty, isolated and coincident sites stay sparse and reversible',()=>{
  assert.deepEqual(routeBetween(planFor({}),'a','a'),[]);
  const one=planFor({a:[2,2]});
  assert.deepEqual(one.near.get('a'),[]);
  assert.deepEqual(routeBetween(one,'a','a'),['a']);
  assert.deepEqual(routeBetween(one,'a','missing'),[]);
  const positions=Object.fromEntries(Array.from({length:40},(_,i)=>['p'+i,[i%4*10,i%5*10]]));
  const plan=planFor(positions);
  let edges=0;
  for(const [a,neighbours] of plan.near){
    edges+=neighbours.length;
    assert.equal(new Set(neighbours).size,neighbours.length);
    for(const b of neighbours)assert.ok(a!==b&&plan.near.get(b).includes(a));
    for(const b of plan.points.keys()){
      const path=routeBetween(plan,a,b);
      assert.equal(path[0],a);assert.equal(path.at(-1),b);
      assert.deepEqual(routeBetween(plan,b,a),path.reverse());
    }
  }
  assert.ok(edges<plan.points.size*4);
});

test('street routes stay in their own district and unknown photos have no invented entrance',async()=>{
  const {streetSite,bearing,frontage}=await import('../app/public/play-street-paths.js');
  const nodes=[['home','town'],['hall','home'],['other','away'],['loop','loop']].map(([id,parent_id])=>({id,parent_id}));
  const area={town:{id:'town'},places:nodes,lookup:id=>nodes.find(n=>n.id===id)};
  assert.equal(streetSite(area,'hall'),'home');
  for(const id of ['other','loop','unknown'])assert.equal(streetSite(area,id),null);
  assert.equal(frontage({image_id:'new-photo'}),undefined);
  assert.deepEqual([[1,0],[0,1],[-1,0],[0,-1]].map(p=>bearing([0,0],p)),['→','↓','←','↑']);
});
