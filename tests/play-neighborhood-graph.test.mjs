import {test} from 'node:test';
import assert from 'node:assert/strict';
import {neighborhoodGraph} from '../app/public/play-neighborhood-graph.js';

const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const ids=html=>[...html.matchAll(/data-neighbor-id="([^"]+)"/g)].map(m=>m[1]);
function draw(pairs,route=['a'],extra={}){
  return neighborhoodGraph({
    fromId:route[0],goalId:route.at(-1),steps:route.map(id=>({id})),
    edges:pairs.map(([from,to,minutes=1])=>({from,to,minutes})),
    lookup:id=>({id,name:id}),peopleAt:()=>[],esc,...extra
  });
}

test('forest route keeps branches and the previous stop in place while changing goal and cast',()=>{
  const tree=[['a','b',25],['a','c',110],['a','d'],['d','e'],['e','f']];
  const links=tree.flatMap(([a,b,m])=>[[a,b,m],[b,a,m]]);
  const initial=draw(links,['a'],{previousId:'b'});
  const plan=draw(links.toReversed(),['a','d','e'],{
    previousId:'b',peopleAt:id=>id==='e'?[{name:'Ábel'},{name:'Béla'}]:[]
  });
  assert.deepEqual(ids(plan),ids(initial));
  assert.deepEqual(new Set(ids(plan)),new Set('abcdef'));
  assert.match(plan,/data-neighbor-id="a"[^>]+aria-current="location"/);
  assert.match(plan,/ng-goal" data-neighbor-id="e"/);
  assert.match(plan,/ng-via" data-neighbor-id="d"/);
  assert.equal((plan.match(/class="ng-trail"/g)||[]).length,2);
  assert.match(plan,/↩ Előző/);
  assert.match(plan,/25 perc/);
  assert.match(plan,/1 ó 50 p/);
  assert.match(plan,/\+1 perc/);
  assert.match(plan,/Ábel<\/span> \+1/);
  assert.match(plan,/Ábel · Béla/);
});

test('walking through the forest and returning moves Palor rather than rotating the diagram',()=>{
  const tree=[['a','b'],['b','c'],['b','d'],['d','e'],['e','f']];
  const links=tree.flatMap(([a,b])=>[[a,b],[b,a]]);
  const layout=new Map();
  const route=Array.from('abdef');
  const initial=draw(links,route,{layout});
  const original=new Map(layout);
  for(const trip of [route,route.toReversed()]){
    trip.forEach((id,i)=>{
      const html=draw(links,trip.slice(i),{layout,previousId:trip[i-1]});
      assert.deepEqual(layout,original);
      assert.deepEqual(ids(html),ids(initial));
      assert.match(html,new RegExp('ng-here" data-neighbor-id="'+id+'"'));
      assert.equal((html.match(/class="ng-trail"/g)||[]).length,trip.length-i-1);
    });
  }
});

test('the last visible layout preserves shared stops without carrying old routes or people forward',()=>{
  const layout=new Map();
  draw([['a','b']],['a','b'],{layout,peopleAt:()=>[{name:'Ábel'}]});
  const reversed=draw([['b','a']],['b'],{layout,previousId:'a'});
  assert.deepEqual(ids(reversed),['a','b']);
  assert.doesNotMatch(reversed,/Ábel|ng-trail/);
  const isolated=draw([['b','a']],['b'],{layout:new Map()});
  assert.deepEqual(ids(isolated),['b','a']);
  draw([['c','d']],['c'],{layout});
  assert.deepEqual([...layout.keys()],['c','d']);
});

test('a busy hub reserves room for the route and previous stop, and keeps all direct exits accessible',()=>{
  const direct=Array.from({length:80},(_,i)=>['a','b'+i]);
  const html=draw([...direct,['b79','c'],['b79','c'],['z','a']],['a','b79','c'],{previousId:'b78'});
  const [board,extra]=html.split('<details');
  assert.equal(ids(board).length,6);
  for(const id of ['a','b79','c','b78'])assert.ok(ids(board).includes(id));
  assert.equal(ids(extra).length,76);
  assert.equal(ids(html).length,82);
  assert.deepEqual(new Set(ids(html)),new Set(['a','c',...direct.map(([,id])=>id)]));
});

test('all six-stop branching trees fit in distinct cells with no crossed or obscured edges',()=>{
  function verify(pairs){
    if(pairs.length<5){
      for(let i=0;i<=pairs.length;i++)verify([...pairs,['abcdef'[i],'abcdef'[pairs.length+1]]]);
      return;
    }
    const html=draw(pairs);
    assert.deepEqual(new Set(ids(html)),new Set('abcdef'));
    const segments=[...html.matchAll(/d="M(\d+) (\d+) [^"]*? (\d+) (\d+)"/g)];
    assert.equal(segments.length,5);
    const diagonals=new Set();
    for(const segment of segments){
      const [x,y,u,v]=segment.slice(1).map(Number);
      assert.ok(Math.abs(y-v)<=100);
      if(x!==u&&y!==v){assert.ok(!diagonals.has(y+v));diagonals.add(y+v);}
    }
  }
  verify([]);
});

test('a long route continues in pairs without cutting across intervening stops',()=>{
  const route=Array.from({length:17},(_,i)=>'stop'+i);
  const pairs=route.slice(1).map((id,i)=>[route[i],id]);
  const html=draw([...pairs,['stop0','other']],route);
  assert.deepEqual(new Set(ids(html)),new Set([...route,'other']));
  const segments=[...html.matchAll(/ng-trail" d="M(\d+) (\d+) L (\d+) (\d+)"/g)];
  assert.equal(segments.length,16);
  for(const segment of segments){
    const [x,y,u,v]=segment.slice(1).map(Number);
    assert.equal(Math.abs(x-u)/50+Math.abs(y-v)/100,1);
  }
  const layout=new Map();
  draw(pairs,route,{layout});
  const old=new Map(layout);
  draw(pairs,route.slice(1),{layout});
  old.delete(route[0]);
  assert.deepEqual(layout,old);
});

test('unreachable, unknown and self links do not invent a path or a destination',()=>{
  const html=draw([['z','a'],['a','a'],['a','b']],['a','z'],{lookup:id=>id==='b'?null:{id,name:id}});
  assert.deepEqual(ids(html),['a']);
  assert.doesNotMatch(html,/<path |ng-goal/);
  assert.equal(draw([],['a'],{lookup:()=>null}),'');
});

test('names, paths, people, IDs and invalid durations cannot introduce markup into the diagram',()=>{
  const unsafe='"><img src=x onerror=alert(1)>';
  const html=draw([['a',unsafe,unsafe]],['a',unsafe],{
    lookup:id=>({id,name:unsafe,path:unsafe}),peopleAt:()=>[{name:unsafe}]
  });
  assert.match(html,/&quot;&gt;&lt;img/);
  assert.doesNotMatch(html,/<img|style=|<script|onclick=|NaN|undefined/);
});
