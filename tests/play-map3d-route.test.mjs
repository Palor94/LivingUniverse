// 2026-12-07: Check visual routes against Play's direct services and painted geometry.
import test from 'node:test';
import assert from 'node:assert/strict';
import {trainBetween} from '../app/place-network.mjs';
import {anchors,curve,railLines,roads} from '../app/public/play-map3d-art.js';
import {buildRoute,pointAt,vehicleIcon} from '../app/public/play-map3d-route.js';

test('every direct rail service traces its own painted track in both directions',()=>{
  for(const [a,start] of Object.entries(anchors))for(const [b,end] of Object.entries(anchors)){
    const line=trainBetween({name:a},{name:b});
    const route=buildRoute({mode:'train',line:line?.name,road:{from_town:a,to_town:b}});
    if(!line){assert.equal(route,null);continue;}
    const track=curve(railLines.find(p=>p.includes(start)&&p.includes(end)));
    const i=track.findIndex(p=>String(p)===String(start)),j=track.findIndex(p=>String(p)===String(end));
    assert.deepEqual(route.points,i<j?track.slice(i,j+1):track.slice(j,i+1).reverse());
    assert.ok(route.label.includes(line.name));
  }
  const {points}=buildRoute({mode:'train'},'Budapest','Pécs');
  assert.ok(points.some(p=>String(p)===String(anchors['sárbogárd'])));
  assert.ok(points.every(([x])=>x>=anchors['sárbogárd'][0]-1),'the eastern line bypasses Fehérvár');
});

test('road trips join real anchors, with a separate local road for bikes and walkers',()=>{
  for(const mode of ['car','bike','foot'])for(const [a,start] of Object.entries(anchors))for(const [b,end] of Object.entries(anchors)){
    const route=buildRoute({mode},a,b);
    if(a===b){assert.equal(route,null);continue;}
    assert.deepEqual(route.points[0],start);
    assert.deepEqual(route.points.at(-1),end);
    assert.ok(route.points.flat().every(Number.isFinite));
  }
  const road={from_town:'Budapest',to_town:'M7-es autópálya'};
  assert.deepEqual(buildRoute({mode:'bike',road}).points,curve(roads.at(-2)));
  assert.notDeepEqual(buildRoute({mode:'car',road}).points,buildRoute({mode:'bike',road}).points);
  assert.deepEqual(buildRoute({mode:'foot'},'Kaloz','Káloz határa').points.at(-1),anchors.region);
});

test('missing or local trips stay off the world map and route results cannot mutate landmarks',()=>{
  for(const trip of [null,{}, {mode:'car'}, {mode:'constructor',road:{from_town:'Budapest',to_town:'Pécs'}}])assert.equal(buildRoute(trip),null);
  const route=buildRoute({mode:'train'},'Budapest','Gárdony'),x=anchors.budapest[0];
  route.points[0][0]=-10;assert.equal(anchors.budapest[0],x);
});

test('marker progress follows distance, clamps endpoints and tolerates repeated points',()=>{
  const path=[[0,0],[0,0],[3,0],[3,7]];
  assert.deepEqual(pointAt(path,-1),[0,0]);
  assert.deepEqual(pointAt(path,.5),[3,2]);
  assert.deepEqual(pointAt(path,2),[3,7]);
  assert.equal(pointAt([],0),null);
});

test('all four travel markers are distinct offline SVGs with no caller markup',()=>{
  const icons=['bike','car','train','foot'].map(vehicleIcon);
  assert.equal(new Set(icons).size,4);
  for(const icon of icons){assert.match(icon,/^<svg .*aria-hidden="true"/);assert.doesNotMatch(icon,/href=|style=|<script/);}
  assert.equal(vehicleIcon('<script>'),vehicleIcon('foot'));
});
