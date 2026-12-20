import {test} from 'node:test';
import assert from 'node:assert/strict';
import {originChild,originIndex,arrivalOf} from '../app/place-network.mjs';
test('hospital enters its corridor even when other rooms come first',()=>{
 const nodes=[{id:'town',name:'Székesfehérvár'},{id:'hospital',name:'Kórház',parent_id:'town'},
  {id:'doctor',name:'Orvosi szoba',parent_id:'hospital',location_id:'doctor'},
  {id:'foyer',name:'Előtér',parent_id:'hospital',location_id:'foyer'},
  {id:'corridor',name:'Kórház folyosó',short_name:'Folyosó',parent_id:'hospital',location_id:'corridor'},
  {id:'home',name:'Teszt lakása',parent_id:'town'},
  {id:'hall',name:'Folyosó',parent_id:'home',location_id:'hall'},
  {id:'living',name:'Nappali',parent_id:'home',location_id:'living'}];
 const index=originIndex(nodes),byId=new Map(nodes.map(n=>[n.id,n]));
 for(const cache of [null,index]){
  assert.equal(originChild(nodes,'hospital',cache)?.id,'corridor');
  assert.equal(arrivalOf(nodes,byId,'town','hospital',cache),'corridor');
  assert.equal(originChild(nodes,'home',cache)?.id,'living');
 }
 nodes[4].archived=true;assert.equal(originChild(nodes,'hospital')?.id,'foyer');assert.equal(originIndex(nodes).get('hospital')?.id,'foyer');
});
